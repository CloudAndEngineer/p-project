package org.fitme.backend.event;

import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.time.format.DateTimeParseException;
import java.util.Map;
import org.fitme.backend.auth.AuthUser;
import org.fitme.backend.common.ApiException;
import org.fitme.backend.common.Body;
import org.fitme.backend.common.Json;
import org.fitme.backend.config.FitmeProperties;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

/**
 * 이벤트 로그(PRD v5 F-13 · 11-2). 로그인 전에도 받는다. 이름은 대상_동작 snake_case.
 * user_id는 화면이 보낸 값이 아니라 로그인한 사용자로 남긴다. 90일이 지나면 지운다(3.5 삭제 규칙).
 */
@RestController
public class EventController {

    private final JdbcClient jdbc;
    private final FitmeProperties props;

    public EventController(JdbcClient jdbc, FitmeProperties props) {
        this.jdbc = jdbc;
        this.props = props;
    }

    @PostMapping("/api/events")
    ResponseEntity<Map<String, Object>> log(@AuthenticationPrincipal AuthUser me, @RequestBody Map<String, Object> body) {
        String name = Body.str(body, "name");
        if (name == null || name.length() > 60 || !name.matches("^[a-z]+(_[a-z]+)+$"))
            throw ApiException.badRequest("이벤트 이름은 대상_동작 snake_case예요");
        String visitKey = Body.str(body, "visit_key");
        if (visitKey == null || visitKey.isBlank() || visitKey.length() > 80) throw ApiException.badRequest("visit_key가 없어요");
        OffsetDateTime at;
        try {
            at = Instant.parse(String.valueOf(body.get("occurred_at"))).atOffset(ZoneOffset.UTC);
        } catch (DateTimeParseException e) {
            at = OffsetDateTime.now(ZoneOffset.UTC);
        }
        String screen = Body.str(body, "screen_id");
        Map<String, Object> p = Body.obj(body, "props");
        String json = Json.write(p == null ? Map.of() : p);
        if (json.length() > 4000) throw ApiException.badRequest("props가 너무 커요");
        jdbc.sql("INSERT INTO event_log (name, occurred_at, visit_key, user_id, screen_id, props) VALUES (?, ?, ?, ?, ?, CAST(? AS jsonb))")
                .params(name, at, visitKey, me == null ? null : me.userId(), screen == null || screen.length() > 40 ? null : screen, json).update();
        return ResponseEntity.status(HttpStatus.CREATED).body(Map.of("ok", true));
    }

    @Scheduled(cron = "0 30 4 * * *", zone = "Asia/Seoul")
    void purge() {
        jdbc.sql("DELETE FROM event_log WHERE received_at < now() - make_interval(days => ?)").param(props.eventRetentionDays()).update();
    }
}
