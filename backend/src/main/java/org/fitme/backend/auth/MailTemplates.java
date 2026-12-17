package org.fitme.backend.auth;

/**
 * 가입 인증 · 비밀번호 재설정 메일 내용. HTML과 글자 버전을 함께 만든다(글자만 보이는 메일 앱 대비).
 * 메일 앱은 CSS를 많이 무시하므로 표로 배치하고 스타일은 태그 안에 적는다. 외부 이미지는 쓰지 않는다.
 */
final class MailTemplates {

    record Mail(String subject, String text, String html) {}

    private MailTemplates() {}

    /** 프론트 주소 끝의 `/`를 잘라 `주소//verify`가 되지 않게 한다. */
    static String link(String frontendUrl, String path, String token) {
        String base = frontendUrl == null ? "" : frontendUrl.strip().replaceAll("/+$", "");
        return base + path + "?token=" + token;
    }

    static Mail verify(String link) {
        return build("[FitMe] 이메일 인증",
                "FitMe 가입을 마쳐 주세요",
                "아래 버튼을 누르면 이메일 인증이 끝나고 로그인할 수 있어요. 버튼은 24시간 동안 쓸 수 있어요.",
                "아래 링크를 열면 이메일 인증이 끝나고 로그인할 수 있어요. 링크는 24시간 동안 쓸 수 있어요.",
                "이메일 인증하기",
                link,
                "직접 가입하지 않았다면 이 메일을 무시하세요. 인증하지 않으면 이 주소로 로그인할 수 없어요.");
    }

    static Mail reset(String link) {
        return build("[FitMe] 비밀번호 재설정",
                "새 비밀번호를 정해 주세요",
                "아래 버튼을 눌러 새 비밀번호를 정해 주세요. 버튼은 30분 동안 한 번만 쓸 수 있어요.",
                "아래 링크를 열어 새 비밀번호를 정해 주세요. 링크는 30분 동안 한 번만 쓸 수 있어요.",
                "새 비밀번호 정하기",
                link,
                "비밀번호 재설정을 요청하지 않았다면 이 메일을 무시하세요. 비밀번호는 바뀌지 않아요.");
    }

    private static final String COPY_HINT = "버튼이 눌리지 않으면 아래 주소를 복사해 브라우저 주소창에 붙여 넣으세요.";
    private static final String FOOTER = "이 메일은 발신 전용이에요. 답장해도 받을 수 없어요.";

    /** HTML은 버튼을, 글자 버전은 링크를 보여 주므로 안내 문장(htmlBody · textBody)을 따로 받는다. */
    private static Mail build(String subject, String title, String htmlBody, String textBody, String button, String link, String ignore) {
        String text = String.join("\n\n",
                title,
                textBody,
                link,
                ignore,
                "—\nFitMe · " + FOOTER);

        String l = esc(link);
        String html = """
                <!DOCTYPE html>
                <html lang="ko">
                <head>
                <meta charset="UTF-8">
                <meta name="viewport" content="width=device-width, initial-scale=1">
                <meta name="color-scheme" content="light">
                <meta name="supported-color-schemes" content="light">
                <title>%1$s</title>
                </head>
                <body style="margin:0;padding:0;background:#f4f4f4;">
                <div style="display:none;max-height:0;overflow:hidden;opacity:0;">%3$s</div>
                <table role="presentation" width="100%%" cellpadding="0" cellspacing="0" border="0" style="background:#f4f4f4;">
                <tr><td align="center" style="padding:32px 16px;">
                <table role="presentation" width="100%%" cellpadding="0" cellspacing="0" border="0" style="max-width:480px;background:#ffffff;border:1px solid #e9e9e9;border-radius:12px;">
                <tr><td style="padding:32px 28px 8px 28px;font-family:Georgia,'Times New Roman',serif;font-size:24px;line-height:1.2;color:#1f1f1f;">FitMe</td></tr>
                <tr><td style="padding:16px 28px 0 28px;font-family:-apple-system,BlinkMacSystemFont,'Apple SD Gothic Neo','Malgun Gothic',sans-serif;font-size:20px;font-weight:700;line-height:1.4;color:#1f1f1f;">%2$s</td></tr>
                <tr><td style="padding:12px 28px 0 28px;font-family:-apple-system,BlinkMacSystemFont,'Apple SD Gothic Neo','Malgun Gothic',sans-serif;font-size:15px;line-height:1.6;color:#1f1f1f;">%3$s</td></tr>
                <tr><td style="padding:24px 28px 0 28px;">
                <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
                <td align="center" bgcolor="#0a0a0a" style="border-radius:8px;">
                <a href="%5$s" target="_blank" style="display:inline-block;padding:14px 28px;font-family:-apple-system,BlinkMacSystemFont,'Apple SD Gothic Neo','Malgun Gothic',sans-serif;font-size:16px;font-weight:700;color:#ffffff;text-decoration:none;border-radius:8px;">%4$s</a>
                </td></tr></table>
                </td></tr>
                <tr><td style="padding:24px 28px 0 28px;font-family:-apple-system,BlinkMacSystemFont,'Apple SD Gothic Neo','Malgun Gothic',sans-serif;font-size:14px;line-height:1.6;color:#5f6368;">%6$s</td></tr>
                <tr><td style="padding:24px 28px 0 28px;"><div style="border-top:1px solid #e9e9e9;font-size:0;line-height:0;">&nbsp;</div></td></tr>
                <tr><td style="padding:16px 28px 0 28px;font-family:-apple-system,BlinkMacSystemFont,'Apple SD Gothic Neo','Malgun Gothic',sans-serif;font-size:13px;line-height:1.6;color:#5f6368;">%7$s<br>
                <a href="%5$s" target="_blank" style="color:#5f6368;word-break:break-all;">%5$s</a></td></tr>
                <tr><td style="padding:16px 28px 28px 28px;font-family:-apple-system,BlinkMacSystemFont,'Apple SD Gothic Neo','Malgun Gothic',sans-serif;font-size:12px;line-height:1.6;color:#757980;">%8$s</td></tr>
                </table>
                </td></tr>
                </table>
                </body>
                </html>
                """.formatted(esc(subject), esc(title), esc(htmlBody), esc(button), l, esc(ignore), esc(COPY_HINT), esc(FOOTER));
        return new Mail(subject, text, html);
    }

    static String esc(String s) {
        return s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;").replace("\"", "&quot;").replace("'", "&#39;");
    }
}
