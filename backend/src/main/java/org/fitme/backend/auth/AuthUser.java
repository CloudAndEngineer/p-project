package org.fitme.backend.auth;

import java.io.Serializable;
import java.util.List;
import java.util.UUID;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.authority.SimpleGrantedAuthority;

/** 로그인한 사용자. 세션(HttpSession)에 들어가므로 Serializable. */
public record AuthUser(UUID userId, String email, String role) implements Serializable {

    public boolean admin() {
        return "ADMIN".equals(role);
    }

    public Authentication toAuthentication() {
        return UsernamePasswordAuthenticationToken.authenticated(this, null,
                List.of(new SimpleGrantedAuthority("ROLE_" + role)));
    }
}
