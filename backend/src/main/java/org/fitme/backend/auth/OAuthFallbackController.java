package org.fitme.backend.auth;

import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import org.fitme.backend.config.FitmeProperties;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;

/** Google 로그인을 설정하지 않았을 때 /oauth2/authorization/google 을 받아 로그인 화면으로 돌려보낸다. */
@RestController
public class OAuthFallbackController {

    private final FitmeProperties props;

    public OAuthFallbackController(FitmeProperties props) {
        this.props = props;
    }

    @GetMapping("/oauth2/authorization/{provider}")
    void notConfigured(@PathVariable String provider, HttpServletResponse res) throws IOException {
        res.sendRedirect(props.frontendUrl() + "/login?oauthError=unavailable&provider=" + provider.replaceAll("[^a-z]", ""));
    }
}
