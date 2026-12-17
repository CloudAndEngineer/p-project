package org.fitme.backend.auth;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

/** 가입 인증 · 재설정 메일: 주소 끝 `/`를 잘라 낸다. */
class MailTemplatesTest {

    @Test
    void 주소_끝의_슬래시는_한_번만_남는다() {
        assertThat(MailTemplates.link("https://fitme.app/", "/verify", "abc")).isEqualTo("https://fitme.app/verify?token=abc");
        assertThat(MailTemplates.link("https://fitme.app//", "/verify", "abc")).isEqualTo("https://fitme.app/verify?token=abc");
        assertThat(MailTemplates.link(" https://fitme.app ", "/password/reset", "abc")).isEqualTo("https://fitme.app/password/reset?token=abc");
    }
}
