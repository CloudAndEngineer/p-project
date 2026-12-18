package org.fitme.backend.account;

import jakarta.servlet.http.HttpServletRequest;
import java.util.Map;
import org.fitme.backend.auth.AuthUser;
import org.fitme.backend.auth.SessionLogin;
import org.fitme.backend.auth.UserStore;
import org.fitme.backend.common.ApiException;
import org.fitme.backend.common.Body;
import org.fitme.backend.event.EventStore;
import org.fitme.backend.wardrobe.ImageStore;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** 내 계정: 로그인 상태, 사진 이용 동의(N-01), 계정 삭제(F-12) */
@RestController
@RequestMapping("/api/me")
public class AccountController {

    private final UserStore users;
    private final SessionLogin session;
    private final JdbcClient jdbc;
    private final ImageStore images;
    private final EventStore events;

    public AccountController(UserStore users, SessionLogin session, JdbcClient jdbc, ImageStore images, EventStore events) {
        this.users = users;
        this.session = session;
        this.jdbc = jdbc;
        this.images = images;
        this.events = events;
    }

    @GetMapping
    Map<String, Object> me(@AuthenticationPrincipal AuthUser me, HttpServletRequest req) {
        Map<String, Object> view = users.meView(me.userId());
        if (view == null) {
            // 다른 기기에서 계정을 지운 경우
            session.logout(req);
            throw new ApiException(HttpStatus.UNAUTHORIZED, "UNAUTHENTICATED", "로그인이 필요해요");
        }
        return view;
    }

    @PutMapping("/photo-consent")
    Map<String, Object> photoConsent(@AuthenticationPrincipal AuthUser me, @RequestBody Map<String, Object> body) {
        Boolean agreed = Body.bool(body, "agreed");
        if (agreed == null) throw ApiException.badRequest("동의 여부를 보내 주세요");
        users.setPhotoConsent(me.userId(), agreed);
        return users.meView(me.userId());
    }

    /**
     * 계정 · 아바타 · 옷장(잘라 낸 사진 포함) · 가상 피팅(내 모델 · 입혀 본 사진) · 세션 · 투표 · 저장한 코디를 모두 지운다(외래 키 CASCADE).
     * 이벤트 로그는 user_id를 지우고 남긴다(90일 뒤 삭제).
     */
    @DeleteMapping
    @Transactional
    Map<String, Object> delete(@AuthenticationPrincipal AuthUser me, HttpServletRequest req) {
        var keys = jdbc.sql("""
                SELECT image_key FROM garment WHERE owner_user_id = :id AND image_key IS NOT NULL
                UNION ALL SELECT result_key FROM ai_job WHERE user_id = :id AND result_key IS NOT NULL
                UNION ALL SELECT image_key FROM person_model WHERE user_id = :id
                """).param("id", me.userId()).query(String.class).list();
        events.forgetUser(me.userId());
        users.delete(me.userId());
        keys.forEach(images::deleteQuietly);
        session.logout(req);
        return Map.of();
    }
}
