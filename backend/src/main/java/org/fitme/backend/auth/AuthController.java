package org.fitme.backend.auth;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.util.Map;
import org.fitme.backend.common.Body;
import org.fitme.backend.event.EventStore;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AuthService auth;
    private final SessionLogin session;
    private final UserStore users;
    private final EventStore events;

    public AuthController(AuthService auth, SessionLogin session, UserStore users, EventStore events) {
        this.auth = auth;
        this.session = session;
        this.users = users;
        this.events = events;
    }

    @PostMapping("/login")
    Map<String, Object> login(@RequestBody Map<String, Object> body, HttpServletRequest req, HttpServletResponse res) {
        AuthUser user = auth.login(Body.str(body, "email"), Body.str(body, "password"));
        session.login(user, req, res);
        return users.meView(user.userId());
    }

    @PostMapping("/logout")
    Map<String, Object> logout(HttpServletRequest req) {
        session.logout(req);
        return Map.of();
    }

    @PostMapping("/signup")
    ResponseEntity<Map<String, Object>> signup(@RequestBody Map<String, Object> body) {
        String email = auth.signup(Body.str(body, "email"), Body.str(body, "password"), Body.str(body, "nickname"));
        users.byEmail(email).ifPresent(u -> events.signupRequested(Body.str(body, "visitKey"), u.userId()));
        return ResponseEntity.status(HttpStatus.CREATED).body(Map.of("email", email));
    }

    /**
     * 이메일 인증. 인증만 하고 로그인하지 않는다(2026-12-19): 화면은 로그인 화면으로 보내 비밀번호로 로그인하게 한다.
     * 가입 완료 이벤트는 여기서 남긴다(본문 visitKey · from). 응답은 로그인 화면에 채울 이메일과 닉네임.
     */
    @PostMapping("/email/verify")
    Map<String, Object> verify(@RequestBody Map<String, Object> body) {
        AuthUser user = auth.verify(Body.str(body, "token"));
        events.signupCompleted(Body.str(body, "visitKey"), user.userId(), Body.str(body, "from"));
        Map<String, Object> me = users.meView(user.userId());
        Map<String, Object> v = new java.util.LinkedHashMap<>();
        v.put("email", user.email());
        v.put("nickname", me.get("nickname"));
        return v;
    }

    @PostMapping("/email/verify/resend")
    ResponseEntity<Map<String, Object>> resend(@RequestBody Map<String, Object> body) {
        auth.resendVerify(Body.str(body, "email"));
        return ResponseEntity.accepted().body(Map.of());
    }

    @PostMapping("/password/forgot")
    ResponseEntity<Map<String, Object>> forgot(@RequestBody Map<String, Object> body) {
        auth.forgot(Body.str(body, "email"));
        return ResponseEntity.accepted().body(Map.of());
    }

    @GetMapping("/password/reset/{token}")
    Map<String, Object> checkReset(@PathVariable String token) {
        return Map.of("email", auth.checkReset(token));
    }

    @PostMapping("/password/reset")
    Map<String, Object> reset(@RequestBody Map<String, Object> body) {
        return Map.of("email", auth.reset(Body.str(body, "token"), Body.str(body, "password")));
    }
}
