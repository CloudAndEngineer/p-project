package com.teamzero.fitme.fitting;

/**
 * 작업 상태 응답. 설계 문서 GET /api/jobs/{jobId}와 같은 모양(jobId · status · error)에 결과 이미지를 더했다.
 * status: RUNNING · SUCCEEDED · FAILED. error.code: IMAGE_UNREADABLE · AI_REJECTED · AI_TIMEOUT · AI_FAILED
 */
public record FittingJob(String jobId, String kind, String status, String provider, String imageUrl, Long elapsedMs, JobError error) {
    public record JobError(String code, String message) {}
}
