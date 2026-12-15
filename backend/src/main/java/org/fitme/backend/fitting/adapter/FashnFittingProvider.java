package org.fitme.backend.fitting.adapter;

import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.fitme.backend.fitting.port.FittingProvider;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.MediaType;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestClientResponseException;

/**
 * FASHN API(docs.fashn.ai, 2026-12-15 확인).
 * 제출: POST {base}/run { model_name, inputs } → { id }
 * 결과: GET {base}/status/{id} → { status: starting|in_queue|processing|completed|failed, output: [url], error: {name, message} }
 * 결과 CDN은 3일 뒤 지워진다 → 서비스가 끝나자마자 우리 저장소로 복사한다.
 * 키는 FASHN_API_KEY(backend/.env)에서만 읽는다.
 */
public class FashnFittingProvider implements FittingProvider {

    private static final Logger log = LoggerFactory.getLogger(FashnFittingProvider.class);

    private final RestClient api;
    private final RestClient cdn;

    public FashnFittingProvider(String baseUrl, String apiKey) {
        this.api = RestClient.builder().baseUrl(baseUrl).defaultHeader("Authorization", "Bearer " + apiKey).build();
        // 결과 CDN은 User-Agent가 없는 서버 요청을 403으로 막는다(2026-12-14 실측)
        this.cdn = RestClient.builder().defaultHeader("User-Agent", "Mozilla/5.0 (FitMe server)").build();
    }

    @Override
    public String name() { return "fashn"; }

    @Override
    public String submitPersonModel(PersonSpec spec) {
        // fast 1k만 쓴다. 얼굴 참조 추가 비용은 현재 요금표 기준 +2 크레딧이며, 전신 참조 비용은 별도 확인한다.
        Map<String, Object> inputs = new LinkedHashMap<>();
        String prompt = spec.prompt();
        if (spec.imageReference() != null) {
            prompt += ", use the full-body reference to guide body silhouette and proportions while following the stated build and frame; generate a new studio image and do not copy the reference clothing or background";
        }
        inputs.put("prompt", prompt);
        inputs.put("aspect_ratio", "2:3");
        inputs.put("resolution", "1k");
        inputs.put("generation_mode", "fast");
        if (spec.imageReference() != null) inputs.put("image_reference", spec.imageReference());
        if (spec.faceReference() != null) {
            inputs.put("face_reference", spec.faceReference());
            inputs.put("face_reference_mode", "match_base"); // 자세는 설명문대로(정면 전신), 얼굴만 참고
        }
        inputs.put("output_format", "jpeg");
        return run("model-create", inputs);
    }

    @Override
    public String submitTryOn(TryOnSpec spec) {
        Map<String, Object> inputs = new LinkedHashMap<>();
        if ("V16".equals(spec.engine())) {
            inputs.put("model_image", spec.personImage());
            inputs.put("garment_image", spec.garmentImage());
            inputs.put("category", switch (spec.category()) {
                case "TOP" -> "tops";
                case "BOTTOM" -> "bottoms";
                case "ONEPIECE" -> "one-pieces";
                default -> throw new IllegalArgumentException("v1.6은 " + spec.category() + "를 입히지 못해요");
            });
            inputs.put("mode", switch (spec.quality()) { case "FAST" -> "performance"; case "QUALITY" -> "quality"; default -> "balanced"; });
            inputs.put("output_format", "jpeg");
            return run("tryon-v1.6", inputs);
        }
        // tryon-max(2026-01 Preview): 신발 · 가방 · 모자도 된다. 크레딧 balanced 1k = 2
        inputs.put("model_image", spec.personImage());
        inputs.put("product_image", spec.garmentImage());
        if (spec.prompt() != null && !spec.prompt().isBlank()) inputs.put("prompt", spec.prompt());
        inputs.put("resolution", "QUALITY".equals(spec.quality()) ? "2k" : "1k");
        inputs.put("generation_mode", switch (spec.quality()) { case "FAST" -> "fast"; case "QUALITY" -> "quality"; default -> "balanced"; });
        inputs.put("output_format", "jpeg");
        return run("tryon-max", inputs);
    }

    @SuppressWarnings("unchecked")
    private String run(String modelName, Map<String, Object> inputs) {
        try {
            Map<String, Object> res = api.post().uri("/run").contentType(MediaType.APPLICATION_JSON)
                    .body(Map.of("model_name", modelName, "inputs", inputs)).retrieve().body(Map.class);
            Object id = res == null ? null : res.get("id");
            if (id == null) throw new ProviderRejected(502, "FASHN 응답에 id가 없어요");
            return id.toString();
        } catch (RestClientResponseException e) {
            // 응답 본문에 입력 이미지가 되돌아올 수 있어 앞부분만 남긴다
            String body = e.getResponseBodyAsString();
            log.warn("FASHN 제출 실패 model={} status={} body={}", modelName, e.getStatusCode(), body.substring(0, Math.min(300, body.length())));
            throw new ProviderRejected(e.getStatusCode().value(), "FASHN 제출 거절");
        } catch (RestClientException e) {
            log.warn("FASHN 연결 실패 model={} ({})", modelName, e.getMessage());
            throw new ProviderRejected(503, "FASHN 연결 실패");
        }
    }

    @Override
    @SuppressWarnings("unchecked")
    public ProviderPoll poll(String providerJobId) {
        Map<String, Object> res;
        try {
            res = api.get().uri("/status/{id}", providerJobId).retrieve().body(Map.class);
        } catch (RestClientException e) {
            log.warn("FASHN 상태 조회 실패 id={} ({})", providerJobId, e.getMessage());
            return ProviderPoll.running(); // 잠깐의 네트워크 오류는 다음 조회에서 다시 묻는다. 오래 걸리면 시간 초과로 끝난다
        }
        if (res == null) return ProviderPoll.running();
        return switch (String.valueOf(res.get("status"))) {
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

    @Override
    public byte[] download(String imageUrl) {
        if (imageUrl == null) return null;
        if (imageUrl.startsWith("data:")) {
            int comma = imageUrl.indexOf(',');
            return comma < 0 ? null : Base64.getDecoder().decode(imageUrl.substring(comma + 1));
        }
        try {
            return cdn.get().uri(imageUrl).retrieve().body(byte[].class);
        } catch (RestClientException e) {
            log.warn("FASHN 결과 받기 실패 ({})", e.getMessage());
            return null;
        }
    }

    @Override
    public Object credits() {
        try {
            return api.get().uri("/credits").retrieve().body(Map.class);
        } catch (RestClientException e) {
            log.warn("FASHN 크레딧 조회 실패 ({})", e.getMessage());
            return null;
        }
    }

    /** 설계 문서 6.1: 외부 AI 실패는 작업 상태 FAILED + error_code로 보인다 */
    static String errorCode(String fashnErrorName) {
        String n = fashnErrorName.toLowerCase();
        if (n.contains("load") || n.contains("image") || n.contains("pose")) return "IMAGE_UNREADABLE";
        if (n.contains("moderation") || n.contains("content")) return "AI_REJECTED";
        return "AI_FAILED";
    }
}
