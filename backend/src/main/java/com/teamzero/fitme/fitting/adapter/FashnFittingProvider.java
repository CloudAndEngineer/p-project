package com.teamzero.fitme.fitting.adapter;

import com.teamzero.fitme.fitting.port.FittingProvider;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.MediaType;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * FASHN API 제공자(docs.fashn.ai, 2026-12-14 확인).
 * 제출: POST {base}/run { model_name, inputs } → { id }
 * 결과: GET {base}/status/{id} → { status: starting|in_queue|processing|completed|failed, output: [url], error: {name, message} }
 * 키는 환경 변수 FASHN_API_KEY에서만 읽는다(설계 문서 7장 "외부 키").
 */
public class FashnFittingProvider implements FittingProvider {
    private static final Logger log = LoggerFactory.getLogger(FashnFittingProvider.class);

    private final RestClient http;
    private final String tryOnModel;
    private final String tryOnMode;

    public FashnFittingProvider(String baseUrl, String apiKey, String tryOnModel, String tryOnMode) {
        this.http = RestClient.builder()
            .baseUrl(baseUrl)
            .defaultHeader("Authorization", "Bearer " + apiKey)
            .build();
        this.tryOnModel = tryOnModel;
        this.tryOnMode = tryOnMode;
    }

    @Override
    public String name() { return "fashn"; }

    @Override
    public String submitPersonModel(String prompt) {
        Map<String, Object> inputs = new LinkedHashMap<>();
        inputs.put("prompt", prompt);
        inputs.put("aspect_ratio", "2:3"); // 전신이 들어가는 세로 비율(입혀 보기 입력 864×1296과 같은 비율)
        inputs.put("resolution", "1k");
        inputs.put("generation_mode", "fast");
        inputs.put("output_format", "jpeg");
        return run("model-create", inputs);
    }

    @Override
    public String submitTryOn(String personImage, String garmentImage, String category) {
        Map<String, Object> inputs = new LinkedHashMap<>();
        inputs.put("model_image", personImage);
        inputs.put("garment_image", garmentImage);
        inputs.put("category", switch (category) {
            case "TOP" -> "tops";
            case "BOTTOM" -> "bottoms";
            case "ONEPIECE" -> "one-pieces";
            default -> "auto";
        });
        inputs.put("mode", tryOnMode);
        inputs.put("output_format", "jpeg");
        return run(tryOnModel, inputs);
    }

    @SuppressWarnings("unchecked")
    private String run(String modelName, Map<String, Object> inputs) {
        try {
            Map<String, Object> res = http.post().uri("/run")
                .contentType(MediaType.APPLICATION_JSON)
                .body(Map.of("model_name", modelName, "inputs", inputs))
                .retrieve()
                .body(Map.class);
            Object id = res == null ? null : res.get("id");
            if (id == null) throw new IllegalStateException("FASHN 응답에 id가 없어요: " + res);
            return id.toString();
        } catch (RestClientResponseException e) {
            // 응답 본문에 입력 이미지가 되돌아올 수 있어 앞부분만 남긴다
            String body = e.getResponseBodyAsString();
            log.warn("FASHN 제출 실패 model={} status={} body={}", modelName, e.getStatusCode(), body.substring(0, Math.min(300, body.length())));
            throw new ProviderRejected(e.getStatusCode().value(), body);
        }
    }

    @Override
    @SuppressWarnings("unchecked")
    public ProviderPoll poll(String providerJobId) {
        Map<String, Object> res;
        try {
            res = http.get().uri("/status/{id}", providerJobId).retrieve().body(Map.class);
        } catch (RestClientResponseException e) {
            log.warn("FASHN 상태 조회 실패 id={} status={}", providerJobId, e.getStatusCode());
            return ProviderPoll.failed("AI_FAILED", "결과를 가져오지 못했어요");
        }
        if (res == null) return ProviderPoll.running();
        String status = String.valueOf(res.get("status"));
        return switch (status) {
            case "completed" -> {
                List<String> output = (List<String>) res.get("output");
                yield output == null || output.isEmpty()
                    ? ProviderPoll.failed("AI_FAILED", "결과 이미지가 없어요")
                    : ProviderPoll.succeeded(output.getFirst());
            }
            case "failed" -> {
                Map<String, Object> err = (Map<String, Object>) res.get("error");
                String name = err == null ? "" : String.valueOf(err.get("name"));
                String message = err == null ? "" : String.valueOf(err.get("message"));
                yield ProviderPoll.failed(errorCode(name), name + ": " + message);
            }
            default -> ProviderPoll.running(); // starting · in_queue · processing
        };
    }

    /** 설계 문서 6.1: 외부 AI 실패는 작업 상태 FAILED + error_code로 보인다 */
    private static String errorCode(String fashnErrorName) {
        String n = fashnErrorName.toLowerCase();
        if (n.contains("load") || n.contains("image") || n.contains("pose")) return "IMAGE_UNREADABLE";
        if (n.contains("moderation") || n.contains("content")) return "AI_REJECTED";
        return "AI_FAILED";
    }

    /** 제출 자체가 거절됨(키 오류 401, 크레딧 부족 402/429 등) */
    public static class ProviderRejected extends RuntimeException {
        public final int status;
        public ProviderRejected(int status, String body) {
            super("FASHN 제출 거절 " + status);
            this.status = status;
        }
    }
}
