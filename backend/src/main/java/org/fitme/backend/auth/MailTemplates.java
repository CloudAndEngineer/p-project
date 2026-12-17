package org.fitme.backend.auth;

/** 가입 인증 · 비밀번호 재설정 메일 내용. */
final class MailTemplates {

    private MailTemplates() {}

    /** 프론트 주소 끝의 `/`를 잘라 `주소//verify`가 되지 않게 한다. */
    static String link(String frontendUrl, String path, String token) {
        String base = frontendUrl == null ? "" : frontendUrl.strip().replaceAll("/+$", "");
        return base + path + "?token=" + token;
    }
}
