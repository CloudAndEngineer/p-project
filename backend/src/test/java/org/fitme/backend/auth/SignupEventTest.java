package org.fitme.backend.auth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;

import java.util.Map;
import java.util.UUID;
import org.fitme.backend.TestcontainersConfiguration;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

/** 가입 신청 · 가입 완료가 브라우저 키와 계정을 잇는 이벤트를 남기는지(PRD v5 11-2 signup_requested · signup_completed). */
@Import(TestcontainersConfiguration.class)
@SpringBootTest
class SignupEventTest {

    @Autowired AuthController controller;
    @Autowired UserStore users;
    @Autowired JdbcClient jdbc;
    @MockitoBean MailService mail;

    @Test
    void 가입을_신청하면_브라우저와_계정을_잇고_키가_없어도_가입된다() {
        String key = "signup-" + UUID.randomUUID();
        String email = key + "@test.fitme";
        controller.signup(Map.of("email", email, "password", "password-1", "nickname", "테스트", "visitKey", key));
        UUID userId = users.byEmail(email).orElseThrow().userId();
        assertThat(jdbc.sql("SELECT user_id FROM event_log WHERE name = 'signup_requested' AND visit_key = ?").param(key).query(UUID.class).list())
                .containsExactly(userId);

        String other = "nokey-" + UUID.randomUUID() + "@test.fitme";
        controller.signup(Map.of("email", other, "password", "password-1", "nickname", "테스트"));
        assertThat(users.byEmail(other)).isPresent();
    }

    @Test
    void 이메일을_인증하면_로그인하지_않고_서버가_가입_완료를_남긴다() {
        String key = "verify-" + UUID.randomUUID();
        String email = key + "@test.fitme";
        controller.signup(Map.of("email", email, "password", "password-1", "nickname", "인증", "visitKey", key));
        ArgumentCaptor<String> token = ArgumentCaptor.forClass(String.class);
        verify(mail).sendVerify(eq(email), token.capture());

        Map<String, Object> res = controller.verify(Map.of("token", token.getValue(), "visitKey", key, "from", "vote"));
        // 로그인 화면에 채울 이메일만 돌려준다(내 정보 · 세션 없음)
        assertThat(res).containsEntry("email", email).containsEntry("nickname", "인증").doesNotContainKey("userId");
        UUID userId = users.byEmail(email).orElseThrow().userId();
        assertThat(jdbc.sql("SELECT user_id FROM event_log WHERE name = 'signup_completed' AND visit_key = ?").param(key).query(UUID.class).list())
                .containsExactly(userId);
        assertThat(jdbc.sql("SELECT props->>'from' FROM event_log WHERE name = 'signup_completed' AND visit_key = ?").param(key).query(String.class).single())
                .isEqualTo("vote");
    }
}
