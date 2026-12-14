package com.teamzero.fitme.fitting;

import com.teamzero.fitme.common.ApiException;
import com.teamzero.fitme.fitting.adapter.FashnFittingProvider;
import com.teamzero.fitme.fitting.port.FittingProvider;
import com.teamzero.fitme.fitting.port.FittingProvider.ProviderPoll;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.regex.Pattern;

/**
 * 가상 피팅 작업. 시제품이라 작업은 메모리에만 둔다(서버를 다시 켜면 사라짐).
 * 화면이 GET으로 물어볼 때 제공자에게 결과를 확인한다(별도 스케줄러 없음).
 * 팀원 C가 이어받을 때: 작업 표(DB) + 소유자 확인 + 결과 이미지를 우리 저장소로 복사(FASHN CDN은 3일 뒤 삭제).
 */
@Service
public class FittingService {
    private static final Logger log = LoggerFactory.getLogger(FittingService.class);
    private static final Pattern IMAGE_HEAD = Pattern.compile("^(https://\\S+|data:image/(jpeg|png|webp|svg\\+xml);base64,)");
    private static final int MAX_JOBS = 200;

    private final FittingProvider provider;
    private final long pollIntervalMs;
    private final long timeoutMs;
    private final Map<String, Job> jobs = new ConcurrentHashMap<>();

    private static final class Job {
        final String id = UUID.randomUUID().toString();
        final String kind;
        final String providerJobId;
        final long startedAt = System.currentTimeMillis();
        long lastPolledAt;
        volatile FittingJob done;

        Job(String kind, String providerJobId) {
            this.kind = kind;
            this.providerJobId = providerJobId;
        }
    }

    public FittingService(FittingProvider provider,
                          @Value("${fitme.fitting.poll-interval-ms}") long pollIntervalMs,
                          @Value("${fitme.fitting.timeout-ms}") long timeoutMs) {
        this.provider = provider;
        this.pollIntervalMs = pollIntervalMs;
        this.timeoutMs = timeoutMs;
    }

    public String providerName() { return provider.name(); }

    public FittingJob createPersonModel(PersonModelRequest req) {
        String prompt = PersonPrompt.build(req);
        return start("PERSON_MODEL", () -> provider.submitPersonModel(prompt));
    }

    public FittingJob createTryOn(TryOnRequest req) {
        checkImage("personImage", req.personImage());
        checkImage("garmentImage", req.garmentImage());
        String category = req.category() == null ? "AUTO" : req.category();
        return start("TRY_ON", () -> provider.submitTryOn(req.personImage(), req.garmentImage(), category));
    }

    public FittingJob get(String jobId) {
        Job job = jobs.get(jobId);
        if (job == null) throw new ApiException(HttpStatus.NOT_FOUND, "NOT_FOUND", "작업을 찾을 수 없어요");
        if (job.done != null) return job.done;
        long now = System.currentTimeMillis();
        if (now - job.startedAt > timeoutMs) {
            return finish(job, "FAILED", null, new FittingJob.JobError("AI_TIMEOUT", "시간이 너무 오래 걸려요"));
        }
        // 화면이 자주 물어봐도 제공자에게는 poll-interval-ms마다 한 번만 묻는다(FASHN 요청 수 제한)
        synchronized (job) {
            if (job.done == null && now - job.lastPolledAt >= pollIntervalMs) {
                job.lastPolledAt = now;
                ProviderPoll p = provider.poll(job.providerJobId);
                switch (p.state()) {
                    case SUCCEEDED -> finish(job, "SUCCEEDED", p.imageUrl(), null);
                    case FAILED -> finish(job, "FAILED", null, new FittingJob.JobError(p.errorCode(), userMessage(p.errorCode())));
                    case RUNNING -> { }
                }
                if (p.state() == FittingProvider.State.FAILED) log.warn("작업 실패 job={} kind={} detail={}", job.id, job.kind, p.errorMessage());
            }
        }
        return job.done != null ? job.done : view(job, "RUNNING", null, null);
    }

    private FittingJob start(String kind, java.util.function.Supplier<String> submit) {
        if (jobs.size() >= MAX_JOBS) jobs.values().removeIf(j -> j.done != null);
        String providerJobId;
        try {
            providerJobId = submit.get();
        } catch (FashnFittingProvider.ProviderRejected e) {
            // 키 오류 · 크레딧 부족 · 요청 수 초과는 작업이 아니라 요청 오류다
            if (e.status == 401 || e.status == 403) throw new ApiException(HttpStatus.BAD_GATEWAY, "AI_UNAVAILABLE", "가상 피팅 서비스 키를 확인해 주세요");
            if (e.status == 402) throw new ApiException(HttpStatus.BAD_GATEWAY, "AI_UNAVAILABLE", "가상 피팅 크레딧이 부족해요");
            if (e.status == 429) throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "RATE_LIMITED", "잠시 뒤에 다시 시도해 주세요");
            throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", "이미지를 확인해 주세요");
        }
        Job job = new Job(kind, providerJobId);
        jobs.put(job.id, job);
        log.info("작업 시작 job={} kind={} provider={}", job.id, kind, provider.name());
        return view(job, "RUNNING", null, null);
    }

    private FittingJob finish(Job job, String status, String imageUrl, FittingJob.JobError error) {
        job.done = view(job, status, imageUrl, error);
        log.info("작업 끝 job={} kind={} status={} elapsedMs={}", job.id, job.kind, status, job.done.elapsedMs());
        return job.done;
    }

    private FittingJob view(Job job, String status, String imageUrl, FittingJob.JobError error) {
        return new FittingJob(job.id, job.kind, status, provider.name(), imageUrl, System.currentTimeMillis() - job.startedAt, error);
    }

    private void checkImage(String field, String value) {
        String head = value.substring(0, Math.min(64, value.length()));
        // SVG는 가짜 제공자의 사람 그림 전용. FASHN은 jpeg · png · webp만 받는다.
        boolean svgOnFashn = head.startsWith("data:image/svg") && !"fake".equals(provider.name());
        if (!IMAGE_HEAD.matcher(head).find() || svgOnFashn) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", "이미지는 https 주소나 jpeg · png · webp 데이터여야 해요",
                Map.of("fieldErrors", Map.of(field, "IMAGE_FORMAT")));
        }
    }

    private static String userMessage(String code) {
        return switch (code) {
            case "IMAGE_UNREADABLE" -> "사진에서 사람이나 옷을 찾지 못했어요. 다른 사진으로 해 볼까요?";
            case "AI_REJECTED" -> "이 사진은 처리할 수 없어요";
            default -> "입혀 보기에 실패했어요. 다시 시도해 주세요";
        };
    }
}
