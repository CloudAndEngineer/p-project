package org.fitme.backend.auth;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.Map;
import java.util.UUID;
import org.fitme.backend.TestcontainersConfiguration;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

/** 가입 신청이 브라우저 키와 계정을 잇는 이벤트를 남기는지(PRD v5 11-2 signup_requested). */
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
}
