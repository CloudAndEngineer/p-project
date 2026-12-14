package com.teamzero.fitme.fitting;

import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

/**
 * 가상 피팅 시제품 API(docs/research/virtual-fitting.md 4장).
 * 로그인 없음: 시제품 전용. 본 구현에서는 auth 모듈의 CurrentUser로 소유자를 확인한다.
 */
@RestController
@RequestMapping("/api/fitting")
class FittingController {
    private final FittingService service;

    FittingController(FittingService service) {
        this.service = service;
    }

    /** 지금 쓰는 제공자(fake · fashn). 화면이 "가짜 결과" 안내를 보일지 정한다. */
    @GetMapping("/status")
    Map<String, String> status() {
        return Map.of("provider", service.providerName());
    }

    @PostMapping("/person-models")
    @ResponseStatus(HttpStatus.ACCEPTED)
    FittingJob createPersonModel(@Valid @RequestBody PersonModelRequest req) {
        return service.createPersonModel(req);
    }

    @PostMapping("/try-ons")
    @ResponseStatus(HttpStatus.ACCEPTED)
    FittingJob createTryOn(@Valid @RequestBody TryOnRequest req) {
        return service.createTryOn(req);
    }

    @GetMapping("/jobs/{jobId}")
    FittingJob job(@PathVariable String jobId) {
        return service.get(jobId);
    }
}
