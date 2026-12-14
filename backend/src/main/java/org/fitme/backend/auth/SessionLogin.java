package org.fitme.backend.auth;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.stereotype.Component;

/** 로그인 상태를 서버 세션에 넣고 뺀다. 로그인할 때 세션 ID를 바꿔 세션 고정 공격을 막는다. */
@Component
public class SessionLogin {

    private final SecurityContextRepository repository;

    public SessionLogin(SecurityContextRepository repository) {
        this.repository = repository;
    }

    public void login(AuthUser user, HttpServletRequest req, HttpServletResponse res) {
        HttpSession existing = req.getSession(false);
        if (existing != null) req.changeSessionId();
        else req.getSession(true);
        SecurityContext ctx = SecurityContextHolder.createEmptyContext();
        ctx.setAuthentication(user.toAuthentication());
        SecurityContextHolder.setContext(ctx);
        repository.saveContext(ctx, req, res);
    }

    public void logout(HttpServletRequest req) {
        SecurityContextHolder.clearContext();
        HttpSession session = req.getSession(false);
        if (session != null) session.invalidate();
    }
}
