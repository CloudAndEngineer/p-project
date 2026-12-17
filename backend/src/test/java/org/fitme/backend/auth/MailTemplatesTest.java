package org.fitme.backend.auth;

import static org.assertj.core.api.Assertions.assertThat;

import jakarta.mail.Multipart;
import jakarta.mail.Part;
import jakarta.mail.internet.MimeMessage;
import java.util.ArrayList;
import java.util.List;
import org.fitme.backend.config.FitmeProperties;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.support.StaticListableBeanFactory;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.JavaMailSenderImpl;

/** 가입 인증 · 재설정 메일: 주소 끝 `/`를 잘라 내고, HTML과 글자 버전을 함께 보낸다. */
class MailTemplatesTest {

    @Test
    void 주소_끝의_슬래시는_한_번만_남는다() {
        assertThat(MailTemplates.link("https://fitme.app/", "/verify", "abc")).isEqualTo("https://fitme.app/verify?token=abc");
        assertThat(MailTemplates.link("https://fitme.app//", "/verify", "abc")).isEqualTo("https://fitme.app/verify?token=abc");
        assertThat(MailTemplates.link(" https://fitme.app ", "/password/reset", "abc")).isEqualTo("https://fitme.app/password/reset?token=abc");
    }

    @Test
    void 인증_메일은_버튼과_복사용_주소를_함께_담는다() {
        String link = "https://fitme.app/verify?token=abc";
        MailTemplates.Mail m = MailTemplates.verify(link);

        assertThat(m.subject()).isEqualTo("[FitMe] 이메일 인증");
        assertThat(m.html()).contains("이메일 인증하기", "href=\"" + link + "\"", "직접 가입하지 않았다면").doesNotContain("발신 전용", "로그인할 수 없어요");
        assertThat(m.text()).contains(link, "24시간", "직접 가입하지 않았다면").doesNotContain("<");
    }

    @Test
    void 재설정_메일은_요청하지_않았으면_무시하라고_알린다() {
        MailTemplates.Mail m = MailTemplates.reset("https://fitme.app/password/reset?token=abc");

        assertThat(m.html()).contains("새 비밀번호 정하기", "요청하지 않았다면", "비밀번호는 바뀌지 않아요");
        assertThat(m.text()).contains("30분", "요청하지 않았다면");
    }

    @Test
    void 주소의_특수문자는_HTML에서_이스케이프한다() {
        MailTemplates.Mail m = MailTemplates.verify("https://fitme.app/verify?token=a&b=\"x\"");

        assertThat(m.html()).contains("token=a&amp;b=&quot;x&quot;").doesNotContain("b=\"x\"");
    }

    @Test
    void 보낸_메일에는_글자와_HTML_두_가지가_들어간다() throws Exception {
        List<MimeMessage> sent = new ArrayList<>();
        JavaMailSenderImpl smtp = new JavaMailSenderImpl() {
            @Override
            public void send(MimeMessage... messages) {
                sent.addAll(List.of(messages));
            }
        };
        StaticListableBeanFactory beans = new StaticListableBeanFactory();
        beans.addBean("smtp", smtp);
        FitmeProperties props = new FitmeProperties("https://fitme.app/", "FitMe <sender@example.com>", null, null, false, null, 90);
        MailService service = new MailService(beans.getBeanProvider(JavaMailSender.class), props, "smtp.example.com");

        service.sendVerify("user@example.com", "abc");

        assertThat(sent).hasSize(1);
        MimeMessage m = sent.get(0);
        m.saveChanges();
        assertThat(m.getSubject()).isEqualTo("[FitMe] 이메일 인증");
        List<String> types = new ArrayList<>();
        List<String> bodies = new ArrayList<>();
        collect(m, types, bodies);
        assertThat(types).anyMatch(t -> t.startsWith("text/plain")).anyMatch(t -> t.startsWith("text/html"));
        assertThat(bodies).allMatch(b -> b.contains("https://fitme.app/verify?token=abc"));
    }

    private static void collect(Part p, List<String> types, List<String> bodies) throws Exception {
        Object c = p.getContent();
        if (c instanceof Multipart mp) {
            for (int i = 0; i < mp.getCount(); i++) collect(mp.getBodyPart(i), types, bodies);
        } else if (c instanceof String s) {
            types.add(p.getContentType().toLowerCase());
            bodies.add(s);
        }
    }
}
