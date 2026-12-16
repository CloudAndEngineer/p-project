package org.fitme.backend.fitting;

import java.util.Map;
import org.fitme.backend.auth.AuthUser;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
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

    /** 제공자(fake · fashn) · 오늘 쓴 횟수 · 내 모델 */
    @GetMapping("/api/fitting/status")
    Map<String, Object> status(@AuthenticationPrincipal AuthUser me) {
        return service.status(me);
    }

    /** ① 값으로 · ③ 얼굴 참고로 내 모델 만들기 */
    @PostMapping("/api/fitting/person-models")
    @ResponseStatus(HttpStatus.ACCEPTED)
    Map<String, Object> createPersonModel(@AuthenticationPrincipal AuthUser me, @RequestBody(required = false) Map<String, Object> body) {
        return service.createPersonModel(me, body == null ? Map.of() : body);
    }

    /** Legacy compatibility endpoint; current clients use person-model generation with consented references. */
    @Deprecated
    @PutMapping("/api/fitting/model/photo")
    Map<String, Object> setModelPhoto(@AuthenticationPrincipal AuthUser me, @RequestBody Map<String, Object> body) {
        return service.setModelPhoto(me, body);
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

    /** 코디 한 벌을 내 모델에 한 번에 입히기(C3). 본문 {garmentIds: [...], precise?} */
    @PostMapping("/api/fitting/outfit-try-ons")
    @ResponseStatus(HttpStatus.ACCEPTED)
    Map<String, Object> createOutfitTryOn(@AuthenticationPrincipal AuthUser me, @RequestBody Map<String, Object> body) {
        return service.createOutfitTryOn(me, body);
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
