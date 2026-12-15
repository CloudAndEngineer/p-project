package org.fitme.backend.wardrobe;

import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;
import org.fitme.backend.auth.AuthUser;
import org.fitme.backend.common.ApiException;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** 작업 상태(화면이 1.5초 간격으로 읽는다). */
@RestController
@RequestMapping("/api/jobs")
public class JobController {

    private final JdbcClient jdbc;
    private final TaggingService tagging;

    public JobController(JdbcClient jdbc, TaggingService tagging) {
        this.jdbc = jdbc;
        this.tagging = tagging;
    }

    record Job(UUID jobId, long garmentId, String status, String errorCode) {}

    private Job job(AuthUser me, String id) {
        UUID jobId;
        try {
            jobId = UUID.fromString(id);
        } catch (IllegalArgumentException e) {
            throw ApiException.notFound("작업을 찾을 수 없어요");
        }
        return jdbc.sql("SELECT job_id, garment_id, status, error_code FROM ai_job WHERE job_id = ? AND user_id = ? AND kind = 'TAGGING'")
                .params(jobId, me.userId()).query(Job.class).optional()
                .orElseThrow(() -> ApiException.notFound("작업을 찾을 수 없어요"));
    }

    @GetMapping("/{id}")
    Map<String, Object> get(@AuthenticationPrincipal AuthUser me, @PathVariable String id) {
        return view(job(me, id));
    }

    @PostMapping("/{id}/retry")
    Map<String, Object> retry(@AuthenticationPrincipal AuthUser me, @PathVariable String id) {
        Job j = job(me, id);
        tagging.requeue(j.jobId());
        tagging.run(j.jobId());
        return view(new Job(j.jobId(), j.garmentId(), "QUEUED", null));
    }

    private static Map<String, Object> view(Job j) {
        Map<String, Object> v = new LinkedHashMap<>();
        v.put("jobId", j.jobId().toString());
        v.put("garmentId", j.garmentId());
        v.put("status", j.status());
        v.put("step", "SUCCEEDED".equals(j.status()) ? "DONE" : "TAGGING");
        v.put("error", "FAILED".equals(j.status()) ? Map.of("code", j.errorCode(), "message", "옷을 읽지 못했어요") : null);
        return v;
    }
}
