package org.fitme.backend.event;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.fitme.backend.TestcontainersConfiguration;
import org.fitme.backend.auth.UserStore;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.simple.JdbcClient;

/**
 * 관리자 A-1 집계(GET /api/admin/summary, 이슈 #68): 운영자 계정의 이벤트는 로그인 전 이벤트까지 빼고,
 * KPI는 MVP 5개와 다음 단계 7개로 나누며, 7일 재사용은 첫 C3 뒤 24시간 ~ 7일 사이에 다시 본 것만 센다.
 * 같은 DB를 다른 테스트와 함께 쓰므로 숫자는 절대값이 아니라 이벤트를 넣기 전과 비교한다.
 */
@Import(TestcontainersConfiguration.class)
@SpringBootTest
class AdminSummaryTest {

    private static final long HOUR = 60 * 60_000L, DAY = 24 * HOUR;

    @Autowired AdminController controller;
    @Autowired UserStore users;
    @Autowired JdbcClient jdbc;

    UUID newUser(boolean admin) {
        UUID id = users.create("admin-test-" + UUID.randomUUID() + "@test.fitme", "EMAIL", null, "테스트", "x", true);
        if (admin) users.setRole(id, "ADMIN");
        return id;
    }

    void event(String name, String visitKey, UUID userId, String screenId, int minutesAgo) {
        jdbc.sql("INSERT INTO event_log (name, occurred_at, visit_key, user_id, screen_id) VALUES (?, ?, ?, ?, ?)")
                .params(name, OffsetDateTime.now().minusMinutes(minutesAgo), visitKey, userId, screenId).update();
    }

    @SuppressWarnings("unchecked")
    static Map<String, Object> funnelStep(Map<String, Object> summary, String key) {
        return ((List<Map<String, Object>>) summary.get("funnel")).stream().filter(s -> key.equals(s.get("key"))).findFirst().orElseThrow();
    }

    @Test
    void 운영자_이벤트는_로그인_전_이벤트까지_세지_않는다() {
        Map<String, Object> before = controller.summary("7d");

        // 운영자가 로그인 전에 첫 화면을 보고(user_id 없음), 같은 브라우저에서 로그인해 아바타 화면을 연다
        UUID admin = newUser(true);
        String adminKey = "admin-" + UUID.randomUUID();
        event("screen_viewed", adminKey, null, "entry", 20);
        event("screen_viewed", adminKey, admin, "1-1", 10);
        Map<String, Object> afterAdmin = controller.summary("7d");

        assertThat(afterAdmin.get("eventCount")).isEqualTo(before.get("eventCount"));
        assertThat(afterAdmin.get("visitCount")).isEqualTo(before.get("visitCount"));
        assertThat(funnelStep(afterAdmin, "entry").get("entered")).isEqualTo(funnelStep(before, "entry").get("entered"));
        assertThat(funnelStep(afterAdmin, "1-1").get("entered")).isEqualTo(funnelStep(before, "1-1").get("entered"));

        // 일반 사용자의 같은 동작은 센다
        UUID user = newUser(false);
        String userKey = "user-" + UUID.randomUUID();
        event("screen_viewed", userKey, null, "entry", 20);
        event("screen_viewed", userKey, user, "1-1", 10);
        Map<String, Object> afterUser = controller.summary("7d");

        assertThat((int) afterUser.get("eventCount")).isEqualTo((int) before.get("eventCount") + 2);
        assertThat((int) funnelStep(afterUser, "entry").get("entered")).isEqualTo((int) funnelStep(before, "entry").get("entered") + 1);
        assertThat((int) funnelStep(afterUser, "1-1").get("entered")).isEqualTo((int) funnelStep(before, "1-1").get("entered") + 1);
    }

    @Test
    @SuppressWarnings("unchecked")
    void KPI는_MVP_5개와_다음_단계_7개로_나뉜다() {
        List<Map<String, Object>> kpis = (List<Map<String, Object>>) controller.summary("today").get("kpis");

        assertThat(kpis).hasSize(12);
        assertThat(kpis.stream().filter(k -> "mvp".equals(k.get("stage"))).map(k -> k.get("key")))
                .containsExactlyInAnyOrder("entry_bounce", "avatar_done", "closet_ready", "coordi_entry", "reuse_7d");
        assertThat(kpis.stream().filter(k -> "next".equals(k.get("stage")))).hasSize(7);
    }

    static AdminController.Ev c3(long t) {
        return new AdminController.Ev("recommendation_viewed", t, "k", null, "C3", Map.of());
    }

    @Test
    void 일곱일_재사용은_첫_C3_뒤_24시간부터_7일까지만_센다() {
        long t0 = 1_000 * DAY;

        assertThat(AdminController.reusedWithin7Days(List.of(c3(t0)))).isFalse();
        assertThat(AdminController.reusedWithin7Days(List.of(c3(t0), c3(t0 + 2 * HOUR)))).as("같은 날 다시 보기").isFalse();
        assertThat(AdminController.reusedWithin7Days(List.of(c3(t0), c3(t0 + DAY)))).as("정확히 24시간").isTrue();
        assertThat(AdminController.reusedWithin7Days(List.of(c3(t0), c3(t0 + 3 * DAY)))).isTrue();
        assertThat(AdminController.reusedWithin7Days(List.of(c3(t0), c3(t0 + 7 * DAY)))).as("정확히 7일").isTrue();
        assertThat(AdminController.reusedWithin7Days(List.of(c3(t0), c3(t0 + 8 * DAY)))).as("7일 넘음").isFalse();
    }

    @Test
    void 분모가_0이면_값은_null이다() {
        assertThat(AdminController.ratio(0, 0)).isNull();
        assertThat(AdminController.ratio(1, 4)).isEqualTo(0.25);
    }
}
