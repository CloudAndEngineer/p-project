package org.fitme.backend.event;

import java.time.OffsetDateTime;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

/** event_log 저장. 화면이 보낸 이벤트와 서버가 직접 남기는 이벤트(가입 신청)가 함께 쓴다. */
@Component
public class EventStore {

    static final int VISIT_KEY_MAX = 80;
    private static final Logger log = LoggerFactory.getLogger(EventStore.class);

    private final JdbcClient jdbc;

    public EventStore(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    void save(String name, OffsetDateTime at, String visitKey, UUID userId, String screenId, String propsJson) {
        jdbc.sql("INSERT INTO event_log (name, occurred_at, visit_key, user_id, screen_id, props) VALUES (?, ?, ?, ?, ?, CAST(? AS jsonb))")
                .params(name, at, visitKey, userId, screenId, propsJson).update();
    }

    /** 탈퇴한 사람의 이용 기록에서 계정 번호를 지운다. 남은 기록은 누구 것인지 알 수 없고 90일 뒤 삭제된다. */
    public void forgetUser(UUID userId) {
        jdbc.sql("UPDATE event_log SET user_id = NULL WHERE user_id = ?").param(userId).update();
    }

    /**
     * 가입 신청(signup_requested): 가입을 시작한 브라우저와 계정을 잇는다. 인증 메일을 다른 기기에서 열어도
     * 관리자 집계가 한 사람으로 센다(PRD v5 11-2). 기록하지 못해도 가입은 계속한다.
     */
    public void signupRequested(String visitKey, UUID userId) {
        if (visitKey == null || visitKey.isBlank() || visitKey.length() > VISIT_KEY_MAX) return;
        try {
            save("signup_requested", OffsetDateTime.now(), visitKey, userId, "signup", "{}");
        } catch (RuntimeException e) {
            log.warn("가입 신청 이벤트를 남기지 못했어요", e);
        }
    }

    private static final java.util.Set<String> SIGNUP_FROM = java.util.Set.of("entry", "example", "vote");

    /**
     * 가입 완료(signup_completed): 이메일 인증이 끝났을 때 서버가 남긴다. 인증해도 로그인하지 않으므로(2026-12-19)
     * 화면이 보내면 user_id가 비어 관리자 집계에서 빠진다. from: 가입을 시작한 곳(entry · example · vote, 모르면 entry).
     * 기록하지 못해도 인증은 계속한다.
     */
    public void signupCompleted(String visitKey, UUID userId, String from) {
        if (visitKey == null || visitKey.isBlank() || visitKey.length() > VISIT_KEY_MAX) return;
        String f = from != null && SIGNUP_FROM.contains(from) ? from : "entry";
        try {
            save("signup_completed", OffsetDateTime.now(), visitKey, userId, "verify", "{\"from\":\"" + f + "\"}");
        } catch (RuntimeException e) {
            log.warn("가입 완료 이벤트를 남기지 못했어요", e);
        }
    }
}
