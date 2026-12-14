package org.fitme.backend.auth;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import org.fitme.backend.config.FitmeProperties;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.oauth2.core.oidc.user.OidcUser;
import org.springframework.security.web.authentication.AuthenticationFailureHandler;
import org.springframework.security.web.authentication.AuthenticationSuccessHandler;
import org.springframework.stereotype.Component;

/**
 * Google 로그인이 끝나면 우리 계정(AuthUser)으로 바꿔 세션에 넣고 화면으로 돌려보낸다.
 * 실패 · 취소면 /login?oauthError=cancelled&provider=google (authApi.js 전제).
 */
@Component
public class OAuthLoginHandler implements AuthenticationSuccessHandler, AuthenticationFailureHandler {

    private static final Logger log = LoggerFactory.getLogger(OAuthLoginHandler.class);

    private final AuthService auth;
    private final SessionLogin session;
    private final FitmeProperties props;

    public OAuthLoginHandler(AuthService auth, SessionLogin session, FitmeProperties props) {
        this.auth = auth;
        this.session = session;
        this.props = props;
    }

    @Override
    public void onAuthenticationSuccess(HttpServletRequest req, HttpServletResponse res, Authentication authentication)
            throws IOException {
        try {
            if (!(authentication.getPrincipal() instanceof OidcUser oidc)) throw new IllegalStateException("OIDC 사용자가 아니에요");
            AuthUser user = auth.googleLogin(oidc.getSubject(), oidc.getEmail(),
                    Boolean.TRUE.equals(oidc.getEmailVerified()), oidc.getFullName());
            session.login(user, req, res);
            res.sendRedirect(props.frontendUrl() + "/");
        } catch (RuntimeException e) {
            log.warn("Google 로그인 처리 실패: {}", e.getMessage());
            session.logout(req);
            res.sendRedirect(props.frontendUrl() + "/login?oauthError=failed&provider=google");
        }
    }

    @Override
    public void onAuthenticationFailure(HttpServletRequest req, HttpServletResponse res, AuthenticationException e)
            throws IOException {
        res.sendRedirect(props.frontendUrl() + "/login?oauthError=cancelled&provider=google");
    }
}
