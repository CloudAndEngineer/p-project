package org.fitme.backend.auth;

import java.time.Duration;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import java.util.regex.Pattern;
import org.fitme.backend.auth.UserStore.TokenRow;
import org.fitme.backend.auth.UserStore.UserRow;
import org.fitme.backend.common.ApiException;
import org.fitme.backend.common.Tokens;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** 이메일 가입 · 인증 · 로그인 · 비밀번호 재설정. 경로와 오류 코드는 화면(authApi.js)과 맞춘다. */
@Service
public class AuthService {

    static final Duration VERIFY_TTL = Duration.ofHours(24);
    static final Duration RESET_TTL = Duration.ofMinutes(30);
    private static final Pattern EMAIL = Pattern.compile("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$");

    private final UserStore users;
    private final PasswordEncoder encoder;
    private final MailService mail;
    private final LoginLimiter limiter;

    public AuthService(UserStore users, PasswordEncoder encoder, MailService mail, LoginLimiter limiter) {
        this.users = users;
        this.encoder = encoder;
        this.mail = mail;
        this.limiter = limiter;
    }

    public static String normalize(String email) {
        return email == null ? "" : email.trim().toLowerCase(Locale.ROOT);
    }

    public AuthUser login(String rawEmail, String password) {
        String email = normalize(rawEmail);
        if (email.isEmpty() || password == null || password.isEmpty())
            throw ApiException.badRequest("이메일과 비밀번호를 입력해 주세요");
        Instant locked = limiter.lockedUntil(email);
        if (locked != null) throw lockedError(locked);
        UserRow u = users.byEmail(email).orElse(null);
        if (u != null && u.passwordHash() != null && encoder.matches(password, u.passwordHash())) {
            if (!u.verified())
                throw new ApiException(HttpStatus.FORBIDDEN, "EMAIL_NOT_VERIFIED", "이메일 인증을 먼저 마쳐 주세요");
            limiter.reset(email);
            return u.principal();
        }
        Instant until = limiter.fail(email);
        if (until != null) throw lockedError(until);
        throw new ApiException(HttpStatus.UNAUTHORIZED, "INVALID_CREDENTIALS", "이메일 또는 비밀번호를 확인해 주세요");
    }

    private static ApiException lockedError(Instant until) {
        return new ApiException(HttpStatus.TOO_MANY_REQUESTS, "LOGIN_LOCKED", "로그인 시도가 너무 많아요",
                Map.of("lockedUntil", until.toEpochMilli()));
    }

    @Transactional
    public String signup(String rawEmail, String password, String rawNickname) {
        String email = normalize(rawEmail);
        Map<String, String> fieldErrors = new LinkedHashMap<>();
        if (!EMAIL.matcher(email).matches()) fieldErrors.put("email", "FORMAT");
        if (password == null || password.length() < 8) fieldErrors.put("password", "TOO_SHORT");
        String nickname = rawNickname == null ? "" : rawNickname.trim();
        if (nickname.length() > 20) fieldErrors.put("nickname", "TOO_LONG");
        if (!fieldErrors.isEmpty()) throw ApiException.fields(fieldErrors);
        UserRow existing = users.byEmail(email).orElse(null);
        UUID id;
        if (existing != null && existing.verified())
            throw ApiException.conflict("EMAIL_TAKEN", "이미 가입된 이메일이에요");
        if (existing != null) {
            id = existing.userId();
            users.updatePending(id, nickname, encoder.encode(password));
        } else {
            id = users.create(email, "EMAIL", null, nickname, encoder.encode(password), false);
        }
        sendVerify(id, email);
        return email;
    }

    @Transactional
    public void resendVerify(String rawEmail) {
        String email = normalize(rawEmail);
        users.byEmail(email).filter(u -> !u.verified()).ifPresent(u -> sendVerify(u.userId(), email));
    }

    private void sendVerify(UUID userId, String email) {
        users.deleteTokens(userId, "VERIFY");
        String token = Tokens.random(24);
        users.saveToken(Tokens.sha256(token), userId, "VERIFY", Instant.now().plus(VERIFY_TTL));
        mail.sendVerify(email, token);
    }

    @Transactional
    public AuthUser verify(String token) {
        TokenRow t = token == null ? null : users.token(Tokens.sha256(token), "VERIFY").orElse(null);
        if (t == null || t.usedAt() != null) throw ApiException.notFound("인증 링크를 찾을 수 없어요");
        UserRow u = users.byId(t.userId()).orElseThrow(() -> ApiException.notFound("인증 링크를 찾을 수 없어요"));
        if (t.expiresAt().toInstant().isBefore(Instant.now()))
            throw new ApiException(HttpStatus.GONE, "TOKEN_EXPIRED", "인증 링크가 만료됐어요", Map.of("email", u.email()));
        users.markVerified(u.userId());
        users.deleteTokens(u.userId(), "VERIFY");
        return u.principal();
    }

    @Transactional
    public void forgot(String rawEmail) {
        String email = normalize(rawEmail);
        if (!EMAIL.matcher(email).matches())
            throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", "이메일 형식을 확인해 주세요",
                    Map.of("fieldErrors", Map.of("email", "FORMAT")));
        // 가입 여부와 관계없이 같은 응답. 비밀번호가 있는(이메일 가입) 계정에만 메일이 간다.
        users.byEmail(email).filter(u -> u.passwordHash() != null).ifPresent(u -> {
            String token = Tokens.random(24);
            users.saveToken(Tokens.sha256(token), u.userId(), "RESET", Instant.now().plus(RESET_TTL));
            mail.sendReset(email, token);
        });
    }

    private TokenRow validReset(String token) {
        TokenRow t = token == null ? null : users.token(Tokens.sha256(token), "RESET").orElse(null);
        if (t == null || t.usedAt() != null || t.expiresAt().toInstant().isBefore(Instant.now()))
            throw new ApiException(HttpStatus.GONE, "TOKEN_INVALID", "이 링크는 더 이상 사용할 수 없어요");
        return t;
    }

    public String checkReset(String token) {
        TokenRow t = validReset(token);
        return users.byId(t.userId()).map(UserRow::email).orElseThrow(() -> ApiException.notFound("계정을 찾을 수 없어요"));
    }

    @Transactional
    public String reset(String token, String password) {
        TokenRow t = validReset(token);
        if (password == null || password.length() < 8)
            throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", "비밀번호는 8자 이상으로 입력해 주세요",
                    Map.of("fieldErrors", Map.of("password", "TOO_SHORT")));
        UserRow u = users.byId(t.userId()).orElseThrow(() -> ApiException.notFound("계정을 찾을 수 없어요"));
        users.setPassword(u.userId(), encoder.encode(password));
        users.useToken(t.tokenHash());
        // 재설정 링크를 받았다는 것은 메일을 확인했다는 뜻이다
        users.markVerified(u.userId());
        limiter.reset(u.email());
        return u.email();
    }

    /** Google 로그인: 같은 이메일 계정이 있으면 그 계정으로, 없으면 새로 만든다(인증된 이메일만). */
    @Transactional
    public AuthUser googleLogin(String subject, String rawEmail, boolean emailVerified, String name) {
        String email = normalize(rawEmail);
        if (email.isEmpty() || !emailVerified) throw ApiException.badRequest("Google 계정의 이메일을 확인할 수 없어요");
        UserRow u = users.byEmail(email).orElse(null);
        if (u == null) {
            UUID id = users.create(email, "GOOGLE", subject, name == null ? "" : name, null, true);
            return new AuthUser(id, email, "USER");
        }
        users.markVerified(u.userId());
        return u.principal();
    }
}
