package org.fitme.backend.auth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.clearInvocations;
import static org.mockito.Mockito.verify;

import java.util.UUID;
import org.fitme.backend.TestcontainersConfiguration;
import org.fitme.backend.common.ApiException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

/** 비밀번호 재설정 링크(F-21): 다시 요청하면 이전 링크는 못 쓰고, 비밀번호를 바꾸면 남은 링크도 못 쓴다. */
@Import(TestcontainersConfiguration.class)
@SpringBootTest
class ResetLinkTest {

    @Autowired AuthService auth;
    @Autowired UserStore users;
    @Autowired PasswordEncoder encoder;
    @MockitoBean MailService mail;

    String email;

    @BeforeEach
    void user() {
        email = "reset-" + UUID.randomUUID() + "@test.fitme";
        users.create(email, "EMAIL", null, "테스트", encoder.encode("old-password"), true);
    }

    String requestReset() {
        clearInvocations(mail);
        auth.forgot(email);
        ArgumentCaptor<String> token = ArgumentCaptor.forClass(String.class);
        verify(mail).sendReset(eq(email), token.capture());
        return token.getValue();
    }

    @Test
    void 다시_요청하면_이전_링크는_쓸_수_없다() {
        String first = requestReset();
        String second = requestReset();

        assertThatThrownBy(() -> auth.checkReset(first)).isInstanceOf(ApiException.class);
        assertThat(auth.checkReset(second)).isEqualTo(email);
    }

    @Test
    void 비밀번호를_바꾸면_그_링크는_다시_쓸_수_없다() {
        String token = requestReset();

        auth.reset(token, "new-password-1");

        assertThatThrownBy(() -> auth.reset(token, "new-password-2")).isInstanceOf(ApiException.class);
        assertThat(auth.login(email, "new-password-1").email()).isEqualTo(email);
    }
}
