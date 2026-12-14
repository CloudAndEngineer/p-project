package org.fitme.backend.config;

import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.Map;
import org.fitme.backend.auth.OAuthLoginHandler;
import org.fitme.backend.common.ApiExceptionHandler;
import org.fitme.backend.common.Json;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.oauth2.client.CommonOAuth2Provider;
import org.springframework.security.crypto.factory.PasswordEncoderFactories;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.client.registration.InMemoryClientRegistrationRepository;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.security.web.csrf.CookieCsrfTokenRepository;
import org.springframework.security.web.csrf.CsrfException;
import org.springframework.security.web.csrf.CsrfTokenRequestAttributeHandler;

/**
 * 로그인 = 서버 세션 쿠키 + CSRF 쿠키(XSRF-TOKEN → 화면이 X-XSRF-TOKEN 헤더로 돌려보냄). architecture.md 1장.
 * 공유 링크(/api/share)와 이벤트 로그는 로그인 없이 받는다. 관리자 화면은 운영자 역할만.
 */
@Configuration
public class SecurityConfig {

    @Bean
    PasswordEncoder passwordEncoder() {
        return PasswordEncoderFactories.createDelegatingPasswordEncoder();
    }

    @Bean
    SecurityContextRepository securityContextRepository() {
        return new HttpSessionSecurityContextRepository();
    }

    @Bean
    SecurityFilterChain api(HttpSecurity http, SecurityContextRepository contextRepository, FitmeProperties props,
            OAuthLoginHandler oauth) throws Exception {
        CookieCsrfTokenRepository csrfRepo = CookieCsrfTokenRepository.withHttpOnlyFalse();
        csrfRepo.setCookieCustomizer(c -> c.path("/").sameSite("Lax"));
        CsrfTokenRequestAttributeHandler csrfHandler = new CsrfTokenRequestAttributeHandler();
        csrfHandler.setCsrfRequestAttributeName(null); // 매 응답에 쿠키를 심어 첫 POST 전에 토큰이 있게 한다

        http
            .securityContext(c -> c.securityContextRepository(contextRepository))
            .csrf(c -> c.csrfTokenRepository(csrfRepo).csrfTokenRequestHandler(csrfHandler)
                    .ignoringRequestMatchers("/api/events"))
            .authorizeHttpRequests(a -> a
                    .requestMatchers("/api/auth/**", "/api/share/**", "/api/events", "/api/weather").permitAll()
                    .requestMatchers("/oauth2/**", "/login/oauth2/**", "/actuator/health").permitAll()
                    .requestMatchers(HttpMethod.GET, "/api/regions").permitAll()
                    .requestMatchers("/api/admin/**").hasRole("ADMIN")
                    .requestMatchers("/api/**").authenticated()
                    .anyRequest().denyAll())
            .exceptionHandling(e -> e
                    .authenticationEntryPoint((req, res, ex) -> write(res, 401, "UNAUTHENTICATED", "로그인이 필요해요"))
                    .accessDeniedHandler((req, res, ex) -> {
                        if (ex instanceof CsrfException) write(res, 403, "CSRF_INVALID", "페이지를 새로고침한 뒤 다시 시도해 주세요");
                        else write(res, 403, "FORBIDDEN", "권한이 없어요");
                    }))
            .formLogin(f -> f.disable())
            .httpBasic(b -> b.disable())
            .logout(l -> l.disable())
            .requestCache(r -> r.disable())
            .headers(Customizer.withDefaults());

        // Google 로그인: 클라이언트 ID · 시크릿이 있을 때만 켠다(없으면 OAuthController가 로그인 화면으로 돌려보낸다)
        if (props.google() != null && props.google().enabled()) {
            var google = CommonOAuth2Provider.GOOGLE.getBuilder("google")
                    .clientId(props.google().clientId())
                    .clientSecret(props.google().clientSecret())
                    .scope("openid", "email", "profile")
                    .build();
            http.oauth2Login(o -> o
                    .clientRegistrationRepository(new InMemoryClientRegistrationRepository(google))
                    .successHandler(oauth)
                    .failureHandler(oauth));
        }
        return http.build();
    }

    static void write(HttpServletResponse res, int status, String code, String message) throws IOException {
        res.setStatus(status);
        res.setContentType("application/json;charset=UTF-8");
        res.getWriter().write(Json.write(ApiExceptionHandler.body(code, message, Map.of())));
    }
}
