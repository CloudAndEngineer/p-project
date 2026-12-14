package org.fitme.backend.auth;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.stereotype.Component;

/**
 * 같은 이메일로 15분 안에 5번 틀리면 5분 동안 이메일 로그인을 막는다(화면 시안 규칙).
 * 서버 한 대 기준으로 메모리에 둔다. 서버를 여러 대로 늘리면 DB나 Redis로 옮긴다.
 */
@Component
public class LoginLimiter {
    static final Duration WINDOW = Duration.ofMinutes(15);
    static final int LIMIT = 5;
    static final Duration LOCK = Duration.ofMinutes(5);

    private final Map<String, Deque<Instant>> fails = new ConcurrentHashMap<>();
    private final Map<String, Instant> locks = new ConcurrentHashMap<>();

    public Instant lockedUntil(String email) {
        Instant until = locks.get(email);
        if (until != null && until.isAfter(Instant.now())) return until;
        locks.remove(email);
        return null;
    }

    /** 틀린 시도를 기록한다. 이번 시도로 잠기면 잠금 끝 시각 */
    public synchronized Instant fail(String email) {
        Instant now = Instant.now();
        Deque<Instant> list = fails.computeIfAbsent(email, k -> new ArrayDeque<>());
        while (!list.isEmpty() && list.peekFirst().isBefore(now.minus(WINDOW))) list.pollFirst();
        list.addLast(now);
        if (list.size() >= LIMIT) {
            list.clear();
            Instant until = now.plus(LOCK);
            locks.put(email, until);
            return until;
        }
        return null;
    }

    public void reset(String email) {
        fails.remove(email);
        locks.remove(email);
    }
}
