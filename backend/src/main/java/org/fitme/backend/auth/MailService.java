package org.fitme.backend.auth;

import org.fitme.backend.config.FitmeProperties;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Service;

/** 가입 인증 · 비밀번호 재설정 메일. SMTP를 설정하지 않았으면 링크를 서버 로그에 찍는다(개발용). */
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
        String link = MailTemplates.link(props.frontendUrl(), "/verify", token);
        send(to, "[FitMe] 이메일 인증", "아래 링크를 눌러 가입을 마쳐 주세요. 링크는 24시간 동안 쓸 수 있어요.\n\n" + link);
    }

    public void sendReset(String to, String token) {
        String link = MailTemplates.link(props.frontendUrl(), "/password/reset", token);
        send(to, "[FitMe] 비밀번호 재설정", "아래 링크에서 새 비밀번호를 정해 주세요. 링크는 30분 동안 한 번만 쓸 수 있어요.\n\n" + link);
    }

    private void send(String to, String subject, String text) {
        JavaMailSender mail = host == null || host.isBlank() ? null : sender.getIfAvailable();
        if (mail == null) {
            log.info("[메일 미설정 · 개발용 출력] to={} subject={}\n{}", to, subject, text);
            return;
        }
        SimpleMailMessage m = new SimpleMailMessage();
        m.setFrom(props.mailFrom());
        m.setTo(to);
        m.setSubject(subject);
        m.setText(text);
        try {
            mail.send(m);
        } catch (RuntimeException e) {
            // 메일이 실패해도 가입 · 재설정 요청 자체는 성공으로 둔다(다시 보내기로 복구)
            log.warn("메일을 보내지 못했어요: to={} ({})", to, e.getMessage());
        }
    }
}
