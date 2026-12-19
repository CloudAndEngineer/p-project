package org.fitme.backend.fitting;

import java.util.List;
import java.util.Map;
import org.fitme.backend.auth.AuthUser;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/**
 * 가상 피팅 API [제안]. 계약: docs/research/virtual-fitting.md 4-2 · 5장. 로그인 필요(SecurityConfig의 /api/**).
 * 작업 조회는 1.5초 간격으로 읽는다(GET /api/jobs/{id}와 같은 방식).
 */
@RestController
class FittingController {

    private final FittingService service;

    FittingController(FittingService service) {
        this.service = service;
    }

    /** 제공자(fake · fashn) · 오늘 쓴 횟수 · 내 모델 · 최근 내 모델 만들기 작업(personJob) */
    @GetMapping("/api/fitting/status")
    Map<String, Object> status(@AuthenticationPrincipal AuthUser me) {
        return service.status(me);
    }

    /** 값 설명문 + 동의한 얼굴 · 전신 참조로 내 모델 만들기 */
    @PostMapping("/api/fitting/person-models")
    @ResponseStatus(HttpStatus.ACCEPTED)
    Map<String, Object> createPersonModel(@AuthenticationPrincipal AuthUser me, @RequestBody(required = false) Map<String, Object> body) {
        return service.createPersonModel(me, body == null ? Map.of() : body);
    }

    @DeleteMapping("/api/fitting/model")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void deleteModel(@AuthenticationPrincipal AuthUser me) {
        service.deleteModel(me);
    }

    @PostMapping("/api/fitting/try-ons")
    @ResponseStatus(HttpStatus.ACCEPTED)
    Map<String, Object> createTryOn(@AuthenticationPrincipal AuthUser me, @RequestBody Map<String, Object> body) {
        return service.createTryOn(me, body);
    }

    /**
     * 코디 한 벌을 내 모델에 한 번에 입히기(C3). 본문 {garmentIds: [...], sampleImages?: {옷 ID: data URI}, sampleModel?: FEMALE | MALE, precise?}.
     * 내 모델이 없으면 예시 모델(sampleModel)에 입힌다. 이미 입힌 조합이면 그 작업을 돌려준다
     */
    @PostMapping("/api/fitting/outfit-try-ons")
    @ResponseStatus(HttpStatus.ACCEPTED)
    Map<String, Object> createOutfitTryOn(@AuthenticationPrincipal AuthUser me, @RequestBody Map<String, Object> body) {
        return service.createOutfitTryOn(me, body);
    }

    /** 이 코디(옷 ID 쉼표 목록)를 지금 내 모델(없으면 예시 모델 sampleModel)에 입힌 결과. {job: 작업 | null}. 크레딧을 쓰지 않는다 */
    @GetMapping("/api/fitting/outfit-try-ons")
    Map<String, Object> findOutfitTryOn(@AuthenticationPrincipal AuthUser me, @RequestParam List<Long> garmentIds,
                                        @RequestParam(required = false) String sampleModel) {
        return service.findOutfitTryOn(me, garmentIds, sampleModel);
    }

    @GetMapping("/api/fitting/jobs/{id}")
    Map<String, Object> job(@AuthenticationPrincipal AuthUser me, @PathVariable String id) {
        return service.get(me, id);
    }

    /** 남은 크레딧(운영자만, SecurityConfig의 /api/admin/**) */
    @GetMapping("/api/admin/fitting/credits")
    Map<String, Object> credits() {
        Object c = service.credits();
        return c == null ? Map.of() : Map.of("credits", c);
    }
}
