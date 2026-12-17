package org.fitme.backend.auth;

import jakarta.mail.internet.MimeMessage;
import java.nio.charset.StandardCharsets;
import org.fitme.backend.config.FitmeProperties;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Service;

/** 가입 인증 · 비밀번호 재설정 메일(내용은 MailTemplates). SMTP를 설정하지 않았으면 링크를 서버 로그에 찍는다(개발용). */
@Service
public class MailService {

    private static final Logger log = LoggerFactory.getLogger(MailService.class);

    private final ObjectProvider<JavaMailSender> sender;
    private final FitmeProperties props;
    private final String host;

    public MailService(ObjectProvider<JavaMailSender> sender, FitmeProperties props, @Value("${spring.mail.host:}") String host) {
        this.sender = sender;
        this.props = props;
        this.host = host;
    }

    public void sendVerify(String to, String token) {
        send(to, MailTemplates.verify(MailTemplates.link(props.frontendUrl(), "/verify", token)));
    }

    public void sendReset(String to, String token) {
        send(to, MailTemplates.reset(MailTemplates.link(props.frontendUrl(), "/password/reset", token)));
    }

    private void send(String to, MailTemplates.Mail mail) {
        JavaMailSender smtp = host == null || host.isBlank() ? null : sender.getIfAvailable();
        if (smtp == null) {
            log.info("[메일 미설정 · 개발용 출력] to={} subject={}\n{}", to, mail.subject(), mail.text());
            return;
        }
        try {
            MimeMessage m = smtp.createMimeMessage();
            MimeMessageHelper h = new MimeMessageHelper(m, true, StandardCharsets.UTF_8.name());
            h.setFrom(props.mailFrom());
            h.setTo(to);
            h.setSubject(mail.subject());
            h.setText(mail.text(), mail.html());
            smtp.send(m);
        } catch (Exception e) {
            // 메일이 실패해도 가입 · 재설정 요청 자체는 성공으로 둔다(다시 보내기로 복구)
            log.warn("메일을 보내지 못했어요: to={} ({})", to, e.getMessage());
        }
    }
}
