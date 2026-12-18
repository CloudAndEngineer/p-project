package org.fitme.backend.event;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.OffsetDateTime;
import java.util.ArrayList;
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
 * KPI는 MVP 5개와 다음 단계 7개로 나누며, 7일 재사용은 첫 C3 뒤 24시간 ~ 7일 사이에 다른 코디 세션의 결과를 본 것만 센다.
 * 퍼널의 다음 단계 비율은 단계를 건너뛴 사람이 있어도 0~100%다.
 * 같은 DB를 다른 테스트와 함께 쓰므로 숫자는 절대값이 아니라 이벤트를 넣기 전과 비교한다.
 */
@Import(TestcontainersConfiguration.class)
@SpringBootTest
class AdminSummaryTest {

    private static final long HOUR = 60 * 60_000L, DAY = 24 * HOUR;

    @Autowired AdminController controller;
    @Autowired UserStore users;
    @Autowired EventStore events;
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
                .containsExactlyInAnyOrder("entry_bounce", "avatar_done", "closet_ready", "first_coordi", "reuse_7d");
        assertThat(kpis.stream().filter(k -> "next".equals(k.get("stage")))).hasSize(7);
    }

    @Test
    @SuppressWarnings("unchecked")
    void 접어_둔_지표는_올릴_후보와_지켜보는_지표와_기능_품질로_나뉜다() {
        List<Map<String, Object>> kpis = (List<Map<String, Object>>) controller.summary("today").get("kpis");

        assertThat(keysOf(kpis, "candidate")).containsExactlyInAnyOrder("poll_joined");
        assertThat(keysOf(kpis, "watch")).containsExactlyInAnyOrder("first_week", "drop_used", "saved_reopened", "avatar_resume");
        assertThat(keysOf(kpis, "quality")).containsExactlyInAnyOrder("color_yes", "three_results");
        assertThat(kpis.stream().filter(k -> "mvp".equals(k.get("stage")))).allSatisfy(k -> assertThat(k.get("group")).isNull());
        // 카드는 5개를 유지하고, 기능 품질 지표는 카드로 올리지 않는다
        assertThat(AdminController.MVP_KPIS).hasSize(5).doesNotContain("color_yes", "three_results");
    }

    @SuppressWarnings("unchecked")
    static Map<String, Object> kpi(Map<String, Object> summary, String key) {
        return ((List<Map<String, Object>>) summary.get("kpis")).stream().filter(k -> key.equals(k.get("key"))).findFirst().orElseThrow();
    }

    @Test
    void 첫_코디_도달률은_아바타가_없어도_가입한_사람을_모두_센다() {
        Map<String, Object> before = kpi(controller.summary("7d"), "first_coordi");
        // 아바타 없이 코디를 본 사람, 가입만 한 사람, 이 기간에 가입하지 않은 기존 사용자
        UUID a = newUser(false), b = newUser(false), old = newUser(false);
        event("signup_completed", "first-" + a, a, "signup", 20);
        event("recommendation_viewed", "first-" + a, a, "C3", 10);
        event("signup_completed", "first-" + b, b, "signup", 20);
        event("recommendation_viewed", "first-" + old, old, "C3", 10);
        Map<String, Object> after = kpi(controller.summary("7d"), "first_coordi");

        assertThat((int) after.get("den")).isEqualTo((int) before.get("den") + 2);
        assertThat((int) after.get("num")).isEqualTo((int) before.get("num") + 1);
        assertThat(after.get("target")).as("목표 미정").isNull();
    }

    /** 투표 하나를 연다. closedHoursAgo가 null이면 아직 열려 있다 */
    void poll(UUID owner, Integer closedHoursAgo, int closesInHours, int votes) {
        UUID session = UUID.randomUUID();
        jdbc.sql("INSERT INTO style_session (session_id, owner_user_id, purpose) VALUES (?, ?, 'RECOMMEND')").params(session, owner).update();
        OffsetDateTime now = OffsetDateTime.now();
        long id = jdbc.sql("INSERT INTO poll (session_id, question, closes_at, status, closed_at, created_at) VALUES (?, '뭐 입을까', ?, ?, ?, ?) RETURNING poll_id")
                .params(session, now.plusHours(closesInHours), closedHoursAgo == null ? "OPEN" : "CLOSED",
                        closedHoursAgo == null ? null : now.minusHours(closedHoursAgo), now.minusDays(2))
                .query(Long.class).single();
        for (int i = 0; i < votes; i++)
            jdbc.sql("INSERT INTO vote (poll_id, voter_token_hash, choice) VALUES (?, ?, 'A')").params(id, "v" + i).update();
    }

    @Test
    void 공유_참여율은_이_기간에_마감된_투표만_센다() {
        Map<String, Object> before = kpi(controller.summary("7d"), "poll_joined");
        UUID owner = newUser(false);
        poll(owner, 1, -1, 2);        // 마감, 표 있음
        poll(owner, 2, 10, 0);        // [마감하기]로 일찍 마감, 표 없음
        poll(owner, null, -1, 1);     // 마감 시각이 지났지만 마감 작업 전, 표 있음
        poll(owner, null, 24, 0);     // 아직 열려 있음: 세지 않는다
        poll(owner, 10 * 24, -240, 1); // 기간 전에 마감: 세지 않는다
        Map<String, Object> after = kpi(controller.summary("7d"), "poll_joined");

        assertThat((int) after.get("den")).isEqualTo((int) before.get("den") + 3);
        assertThat((int) after.get("num")).isEqualTo((int) before.get("num") + 2);
    }

    static AdminController.Ev at(int minute, String visitKey, UUID userId, String screenId) {
        return new AdminController.Ev("screen_viewed", minute * 60_000L, visitKey, userId, screenId, Map.of());
    }

    @Test
    void 기기가_달라도_같은_계정이면_한_사람으로_센다() {
        UUID a = UUID.randomUUID();
        // PC에서 첫 화면 → 가입 신청, 휴대폰에서 인증, 다시 PC. 방문은 브라우저마다 따로 센다
        var events = List.of(at(1, "pc", null, "entry"), at(2, "pc", a, "signup"), at(3, "phone", a, "signup"), at(4, "pc", a, "C3"), at(5, "other", null, "entry"));
        var people = AdminController.peopleOf(events);
        assertThat(people).containsOnlyKeys("user:" + a, "visit:other");
        assertThat(people.get("user:" + a)).hasSize(4);
        assertThat(AdminController.visitsOf(events)).hasSize(3);
    }

    @Test
    void 한_브라우저를_두_사람이_쓰면_계정마다_따로_센다() {
        UUID a = UUID.randomUUID(), b = UUID.randomUUID();
        var people = AdminController.peopleOf(List.of(at(1, "pc", null, "entry"), at(2, "pc", a, "H1"),
                at(3, "pc", null, "login"), at(4, "pc", b, "H1"), at(5, "pc", null, "entry")));
        assertThat(people.get("user:" + a)).extracting(AdminController.Ev::t).containsExactly(60_000L, 120_000L);
        assertThat(people.get("user:" + b)).as("다음 계정의 것, 뒤에 계정이 없으면 앞 계정의 것").hasSize(3);
    }

    @Test
    void 가입을_신청한_브라우저와_인증한_브라우저가_달라도_이어진다() {
        Map<String, Object> before = controller.summary("7d");
        UUID a = newUser(false);
        String pc = "pc-" + a, phone = "phone-" + a;
        event("screen_viewed", pc, null, "entry", 20);
        events.signupRequested(pc, a);
        // 집계 끝 시각(밀리초)과 겹치지 않게 가입 신청을 조금 앞으로 옮긴다
        jdbc.sql("UPDATE event_log SET occurred_at = occurred_at - interval '15 minutes' WHERE visit_key = ?").param(pc).update();
        event("signup_completed", phone, a, "signup", 10);
        Map<String, Object> after = controller.summary("7d");
        assertThat((int) funnelStep(after, "entry").get("nextCount")).isEqualTo((int) funnelStep(before, "entry").get("nextCount") + 1);

        // 키가 없거나 너무 길어도 가입을 막지 않고 남기지 않는다
        events.signupRequested(null, a);
        events.signupRequested("x".repeat(81), a);
        assertThat(jdbc.sql("SELECT count(*) FROM event_log WHERE name = 'signup_requested' AND user_id = ?").param(a).query(Integer.class).single()).isEqualTo(1);
    }

    static List<Object> keysOf(List<Map<String, Object>> kpis, String group) {
        return kpis.stream().filter(k -> group.equals(k.get("group"))).map(k -> k.get("key")).toList();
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

    static AdminController.Ev c3(long t, String sessionId) {
        return new AdminController.Ev("recommendation_viewed", t, "k", null, "C3", Map.of("session_id", sessionId, "count", 3));
    }

    @Test
    void 같은_코디_세션의_결과는_처음_한_번만_센다() {
        long t0 = 1_000 * DAY;
        // 입어 보기에서 돌아와 같은 결과가 여러 번 남은 경우와 session_id가 없는 예전 기록
        var list = List.of(c3(t0, "1"), c3(t0 + 5_000, "1"), c3(t0 + 9_000, "1"), c3(t0 + HOUR, "2"), c3(t0 + 2 * HOUR), c3(t0 + 3 * HOUR));
        assertThat(AdminController.firstViewPerSession(list)).extracting(AdminController.Ev::t)
                .containsExactly(t0, t0 + HOUR, t0 + 2 * HOUR, t0 + 3 * HOUR);
    }

    @Test
    void 일곱일_재사용은_예전_결과를_다시_연_것을_세지_않는다() {
        long t0 = 1_000 * DAY;
        assertThat(AdminController.reusedWithin7Days(List.of(c3(t0, "1"), c3(t0 + 3 * DAY, "1")))).as("같은 결과를 다시 엶").isFalse();
        assertThat(AdminController.reusedWithin7Days(List.of(c3(t0, "1"), c3(t0 + 3 * DAY, "2")))).as("새 코디").isTrue();
        assertThat(AdminController.reusedWithin7Days(List.of(c3(t0, "1"), c3(t0 + HOUR, "2"), c3(t0 + 3 * DAY, "2"))))
                .as("같은 날 받은 코디를 사흘 뒤 다시 엶").isFalse();
    }

    static AdminController.Ev ev(String key, String name, String screenId) {
        return new AdminController.Ev(name, 1_000 * DAY, key, null, screenId, Map.of());
    }

    static final List<AdminController.Step> STEPS = AdminController.funnelSteps(e -> "garment_saved".equals(e.name()));

    static List<Map<String, Object>> funnelOf(List<AdminController.Ev> events) {
        return AdminController.funnel(STEPS, AdminController.peopleOf(events));
    }

    static Map<String, Object> stepOf(List<Map<String, Object>> funnel, String key) {
        return funnel.stream().filter(s -> key.equals(s.get("key"))).findFirst().orElseThrow();
    }

    @Test
    void 단계를_건너뛴_사람이_있어도_다음_단계_비율은_100퍼센트를_넘지_않는다() {
        List<AdminController.Ev> events = new ArrayList<>();
        // 새로 가입해 아바타를 시작한 사람 1명
        events.add(ev("new", "screen_viewed", "entry"));
        events.add(ev("new", "signup_completed", null));
        events.add(ev("new", "screen_viewed", "1-1"));
        // 기존 계정 5명: 가입 완료 이벤트 없이 아바타를 시작한다
        for (int i = 0; i < 5; i++) events.add(ev("old" + i, "screen_viewed", "1-1"));
        // 아바타 없이 코디 결과까지 보고 저장한 사람 3명
        for (int i = 0; i < 3; i++) {
            events.add(ev("skip" + i, "recommendation_viewed", "C3"));
            events.add(ev("skip" + i, "outfit_saved", "C3"));
        }
        List<Map<String, Object>> funnel = funnelOf(events);

        // 예전에는 6 / 1 = 600%로 나왔다
        assertThat(stepOf(funnel, "signup")).containsEntry("entered", 1).containsEntry("nextCount", 1).containsEntry("nextRate", 1.0);
        assertThat(stepOf(funnel, "1-1")).containsEntry("entered", 6).containsEntry("nextCount", 0).containsEntry("nextRate", 0.0);
        assertThat(stepOf(funnel, "C3")).containsEntry("entered", 3).containsEntry("nextRate", 1.0);
        assertThat(stepOf(funnel, "2-1")).as("온 사람이 없으면 계산 못 함").containsEntry("entered", 0).containsEntry("nextRate", null);
        assertThat(stepOf(funnel, "done")).as("마지막 단계").containsEntry("nextCount", null).containsEntry("nextRate", null);
        assertThat(funnel).allSatisfy(s -> {
            if (s.get("nextRate") != null) assertThat((Double) s.get("nextRate")).isBetween(0.0, 1.0);
        });

        // 첫 화면을 본 1명은 저장하지 않았다. 첫 화면 없이 저장한 3명은 완료율에 넣지 않는다(예전에는 3 / 1 = 300%)
        assertThat(AdminController.loop(STEPS, AdminController.peopleOf(events)))
                .containsEntry("den", 1).containsEntry("num", 0).containsEntry("value", 0.0);
    }

    @Test
    void 바로_다음_단계를_건너뛰고_뒤로_간_사람은_넘어간_것으로_센다() {
        // a: 아바타 입력을 마치고, 전에 채운 옷장으로 바로 코디를 받는다. b: 아바타 입력에서 멈춘다
        var funnel = funnelOf(List.of(ev("a", "avatar_completed", "1-10"), ev("a", "recommendation_viewed", "C3"), ev("b", "avatar_completed", "1-10")));
        assertThat(stepOf(funnel, "1-10")).containsEntry("entered", 2).containsEntry("nextCount", 1).containsEntry("nextRate", 0.5);
    }

    @Test
    void 처음_한_바퀴_완료율은_첫_화면을_본_사람_중_끝까지_간_사람이다() {
        List<AdminController.Ev> events = List.of(ev("a", "screen_viewed", "entry"), ev("a", "poll_opened", null),
                ev("b", "screen_viewed", "entry"), ev("c", "outfit_saved", null));

        assertThat(AdminController.loop(STEPS, AdminController.peopleOf(events)))
                .containsEntry("den", 2).containsEntry("num", 1).containsEntry("value", 0.5);
        assertThat(AdminController.loop(STEPS, Map.of())).as("기록 없음").containsEntry("den", 0).containsEntry("value", null);
    }

    static AdminController.Ev evWith(String name, String screenId, String key, Object value) {
        return new AdminController.Ev(name, 1_000 * DAY, "k", null, screenId, Map.of(key, value));
    }

    @Test
    void 로그인한_채_첫_화면_주소를_열면_첫_화면에_온_것으로_세지_않는다() {
        assertThat(AdminController.ENTRY_SEEN.test(at(1, "pc", null, "entry"))).isTrue();
        assertThat(AdminController.ENTRY_SEEN.test(at(1, "pc", UUID.randomUUID(), "entry"))).as("바로 홈으로 감").isFalse();
    }

    /** 화면이 실제로 보내는 값(RegisterPage · AvatarCreatePage · ResultPage)으로 센다 */
    @Test
    void 화면이_보내는_값_그대로_센다() {
        assertThat(AdminController.COLOR_YES.test(evWith("color_check_answered", "R3", "answer", "ok"))).as("[맞아요]").isTrue();
        assertThat(AdminController.COLOR_YES.test(evWith("color_check_answered", "R3", "answer", "all_same"))).isTrue();
        assertThat(AdminController.COLOR_YES.test(evWith("color_check_answered", "R3", "answer", "slight"))).isFalse();
        assertThat(AdminController.COLOR_YES.test(evWith("color_check_answered", "R3", "answer", "wrong"))).isFalse();

        assertThat(AdminController.AVATAR_STARTED.test(ev("k", "screen_viewed", "1-1"))).isTrue();
        assertThat(AdminController.AVATAR_STARTED.test(evWith("screen_viewed", "1-1", "mode", "edit"))).as("다시 만들기").isFalse();

        assertThat(AdminController.COORDI_SHOWN.test(evWith("recommendation_viewed", "C3", "count", 3))).isTrue();
        assertThat(AdminController.COORDI_SHOWN.test(evWith("recommendation_viewed", "C3", "count", 0))).as("코디 0개").isFalse();

        assertThat(AdminController.AVATAR_RESUME_ANSWERED.test(evWith("avatar_draft_discarded", "1-1", "from", "avatar"))).as("[처음부터 만들기]").isTrue();
        assertThat(AdminController.AVATAR_RESUME_ANSWERED.test(evWith("avatar_draft_discarded", "1-8", "by", "quit"))).as("[저장 없이 나가기]").isFalse();
        assertThat(AdminController.AVATAR_RESUME_ANSWERED.test(evWith("avatar_draft_resumed", "1-1", "mode", "edit"))).as("다시 만들기").isFalse();
    }

    @Test
    void 분모가_0이면_값은_null이다() {
        assertThat(AdminController.ratio(0, 0)).isNull();
        assertThat(AdminController.ratio(1, 4)).isEqualTo(0.25);
    }
}
