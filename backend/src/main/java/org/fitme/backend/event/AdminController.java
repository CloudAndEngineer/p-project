package org.fitme.backend.event;

import java.time.Instant;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.IdentityHashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.function.Predicate;
import org.fitme.backend.common.ApiException;
import org.fitme.backend.common.Json;
import org.fitme.backend.common.Kst;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * 관리자 A-1 집계(PRD v5 7-7 · F-14 · 11-3 퍼널 · 11-4 제품 KPI · 11-5). 가짜 API(mockAdmin.js)와 같은 규칙:
 * 사람 = 계정(로그인 전은 visit_key, peopleOf), 방문 = 같은 visit_key에서 30분 넘게 이벤트가 없으면 끝. ROLE ADMIN만(SecurityConfig).
 * 운영자 계정은 숫자에서 뺀다(PRD 11-4 · docs/design/kpi-benchmark 2-1): 운영자 user_id가 한 번이라도 찍힌 visit_key의 이벤트(로그인 전 포함),
 * 운영자의 옷장 · 투표. KPI는 12개를 모두 세고 stage(mvp 5개 · next 7개)로 나눈다. 화면은 next를 접어 둔다(PRD 11-4).
 */
@RestController
public class AdminController {

    private static final long MIN = 60_000, DAY = 24 * 60 * MIN, VISIT_GAP = 30 * MIN;

    /** 관리자 화면에 숫자 카드로 펼치는 MVP KPI 5개(PRD 11-4). 나머지는 "다음 단계"로 접는다 */
    static final Set<String> MVP_KPIS = Set.of("entry_bounce", "avatar_done", "closet_ready", "first_coordi", "reuse_7d");

    /**
     * [제안] 접어 둔 지표를 카드로 올리는 기준(PRD 11-4). candidate = 올릴 후보(기준 4가지 중 표본만 남음), quality = 기능 품질이라 올리지 않음,
     * 나머지는 watch = 지켜보는 지표. 올리기로 정하면 MVP_KPIS에서 하나를 빼고 하나를 넣는다(카드는 5개 유지).
     */
    static final Map<String, String> NEXT_GROUPS = Map.of("poll_joined", "candidate", "color_yes", "quality", "three_results", "quality");

    /** 운영자 계정이 한 번이라도 쓴 브라우저 키. 로그인 전 이벤트까지 함께 뺀다 */
    private static final String NOT_ADMIN_VISIT = "visit_key NOT IN (SELECT e.visit_key FROM event_log e JOIN app_user u ON u.user_id = e.user_id "
            + "WHERE u.role = 'ADMIN')";

    private final JdbcClient jdbc;

    public AdminController(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    record Ev(String name, long t, String visitKey, UUID userId, String screenId, Map<String, Object> props) {
        String prop(String key) {
            Object v = props.get(key);
            return v == null ? null : String.valueOf(v);
        }
    }

    record Visit(String key, List<Ev> events) {}

    @GetMapping("/api/admin/summary")
    Map<String, Object> summary(@RequestParam(defaultValue = "today") String period) {
        if (!List.of("today", "7d", "30d").contains(period)) throw ApiException.badRequest("기간을 확인해 주세요");
        long now = System.currentTimeMillis();
        long start = switch (period) {
            case "7d" -> now - 7 * DAY;
            case "30d" -> now - 30 * DAY;
            default -> Kst.today().atStartOfDay(Kst.ZONE).toInstant().toEpochMilli();
        };
        // 기간 안 이벤트를 모두 메모리로 읽어 센다. 파일럿 규모용이고, 사용자가 늘면 DB 집계로 옮긴다(PRD 부록 B)
        List<Ev> events = jdbc.sql("SELECT name, occurred_at, visit_key, user_id, screen_id, props::text AS props FROM event_log "
                        + "WHERE occurred_at >= ? AND occurred_at <= ? AND " + NOT_ADMIN_VISIT + " ORDER BY occurred_at, event_id")
                .params(OffsetDateTime.ofInstant(Instant.ofEpochMilli(start), Kst.ZONE), OffsetDateTime.ofInstant(Instant.ofEpochMilli(now), Kst.ZONE))
                .query((rs, i) -> new Ev(rs.getString(1), rs.getObject(2, OffsetDateTime.class).toInstant().toEpochMilli(), rs.getString(3),
                        rs.getObject(4, UUID.class), rs.getString(5), Json.map(rs.getString(6))))
                .list();
        List<Visit> visits = visitsOf(events);
        Map<String, List<Ev>> people = peopleOf(events);
        Set<UUID> ready = closetReadyUsers();
        Predicate<Ev> closetReady = e -> "garment_saved".equals(e.name()) && e.userId() != null && ready.contains(e.userId());

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("period", period);
        out.put("from", Instant.ofEpochMilli(start).toString());
        out.put("to", Instant.ofEpochMilli(now).toString());
        out.put("eventCount", events.size());
        out.put("visitCount", visits.size());
        out.put("kpis", kpis(events, visits, people, closetReady, start, now));
        List<Step> steps = funnelSteps(closetReady);
        out.put("funnel", funnel(steps, people));
        out.put("loop", loop(steps, people));
        out.put("lastScreens", lastScreens(visits));
        return out;
    }

    /** 옷장 최소 조건: 상의 + 하의(또는 원피스) + 신발. 기간 안 이벤트가 아니라 지금 옷장 상태로 본다(옷을 지우면 지난 기간 숫자도 바뀜, MVP에서 받아들임) */
    private Set<UUID> closetReadyUsers() {
        Map<UUID, Set<String>> slots = new HashMap<>();
        jdbc.sql("SELECT DISTINCT g.owner_user_id, g.slot FROM garment g JOIN app_user u ON u.user_id = g.owner_user_id "
                        + "WHERE g.owner = 'MINE' AND g.deleted_at IS NULL AND g.tag_status = 'DONE' AND u.role <> 'ADMIN'")
                .query((rs, i) -> slots.computeIfAbsent(rs.getObject(1, UUID.class), k -> new HashSet<>()).add(rs.getString(2))).list();
        Set<UUID> ready = new HashSet<>();
        slots.forEach((u, s) -> {
            if (s.contains("SHOES") && (s.contains("ONEPIECE") || (s.contains("TOP") && s.contains("BOTTOM")))) ready.add(u);
        });
        return ready;
    }

    static List<Visit> visitsOf(List<Ev> events) {
        List<Visit> visits = new ArrayList<>();
        for (var e : browsersOf(events).entrySet()) {
            Visit cur = null;
            long end = 0;
            for (Ev ev : e.getValue()) {
                if (cur == null || ev.t() - end > VISIT_GAP) {
                    cur = new Visit(e.getKey(), new ArrayList<>());
                    visits.add(cur);
                }
                cur.events().add(ev);
                end = ev.t();
            }
        }
        return visits;
    }

    /**
     * 사람별 이벤트(시간순). 로그인한 이벤트는 계정으로 묶어 기기가 달라도 한 사람으로 센다.
     * 로그인 전 이벤트는 그 브라우저에서 다음에 로그인한(또는 가입을 신청한) 계정의 것으로 보고, 뒤에 없으면 바로 앞 계정의 것으로 본다.
     * 계정이 한 번도 없던 브라우저는 visit_key 하나가 한 사람이다.
     */
    static Map<String, List<Ev>> peopleOf(List<Ev> events) {
        Map<Ev, String> owner = new IdentityHashMap<>();
        for (List<Ev> list : browsersOf(events).values()) {
            UUID account = null;
            for (Ev e : list.reversed()) {
                if (e.userId() != null) account = e.userId();
                if (account != null) owner.put(e, "user:" + account);
            }
            UUID last = null;
            for (Ev e : list) {
                if (e.userId() != null) last = e.userId();
                owner.putIfAbsent(e, last != null ? "user:" + last : "visit:" + e.visitKey());
            }
        }
        return groupBy(events, owner::get);
    }

    static Map<String, List<Ev>> browsersOf(List<Ev> events) {
        return groupBy(events, Ev::visitKey);
    }

    private static Map<String, List<Ev>> groupBy(List<Ev> events, Function<Ev, String> key) {
        Map<String, List<Ev>> map = new LinkedHashMap<>();
        events.stream().sorted(Comparator.comparingLong(Ev::t)).forEach(e -> map.computeIfAbsent(key.apply(e), k -> new ArrayList<>()).add(e));
        return map;
    }

    static Double ratio(double num, double den) {
        return den > 0 ? num / den : null;
    }

    static Predicate<Ev> screen(String id) {
        return e -> "screen_viewed".equals(e.name()) && id.equals(e.screenId());
    }

    static Predicate<Ev> named(String name) {
        return e -> name.equals(e.name());
    }

    /** 로그인하지 않고 첫 화면을 봄. 로그인한 사람이 주소를 열면 바로 홈으로 가므로 첫 화면을 본 것으로 세지 않는다 */
    static final Predicate<Ev> ENTRY_SEEN = screen("entry").and(e -> e.userId() == null);

    /** 아바타 처음 만들기를 시작함. 다시 만들기(mode = edit)는 완성 이벤트를 남기지 않아, 세면 완성률이 낮게 나온다 */
    static final Predicate<Ev> AVATAR_STARTED = screen("1-1").and(e -> !"edit".equals(e.prop("mode")));

    /** 코디를 1개 이상 봄. 옷이 모자라 0개가 나온 화면("코디를 만들 수 없어요")은 코디 결과로 세지 않는다 */
    static final Predicate<Ev> COORDI_SHOWN = named("recommendation_viewed").and(e -> !"0".equals(e.prop("count")));

    /** 색 확인에서 [맞아요](ok) 또는 [모두 사진 색 그대로 맞아요](all_same)를 누름 */
    static final Predicate<Ev> COLOR_YES = named("color_check_answered").and(e -> "ok".equals(e.prop("answer")) || "all_same".equals(e.prop("answer")));

    /** 이어 하기 시트에 답함. 만드는 중에 [저장 없이 나가기]를 누른 것(by = quit)과 다시 만들기는 빼고 센다 */
    static final Predicate<Ev> AVATAR_RESUME_ANSWERED = named("avatar_draft_resumed").or(named("avatar_draft_discarded").and(e -> !"quit".equals(e.prop("by"))))
            .and(e -> !"edit".equals(e.prop("mode")));

    static Predicate<List<Ev>> has(Predicate<Ev> test) {
        return list -> list.stream().anyMatch(test);
    }

    static Map<String, Object> row(String key, String label, String define, String target, Double value, Integer num, Integer den) {
        Map<String, Object> r = new LinkedHashMap<>();
        r.put("unit", "ratio");
        r.put("key", key);
        r.put("label", label);
        r.put("define", define);
        r.put("target", target);
        r.put("value", value);
        r.put("num", num);
        r.put("den", den);
        return r;
    }

    static Map<String, Object> personRow(String key, String label, String define, String target, Map<String, List<Ev>> people,
            Predicate<List<Ev>> a, Predicate<List<Ev>> b) {
        int den = 0, num = 0;
        for (List<Ev> list : people.values()) {
            if (!a.test(list)) continue;
            den++;
            if (b.test(list)) num++;
        }
        return row(key, label, define, target, ratio(num, den), num, den);
    }

    static Long firstTime(List<Ev> list, Predicate<Ev> test) {
        return list.stream().filter(test).findFirst().map(Ev::t).orElse(null);
    }

    private List<Map<String, Object>> kpis(List<Ev> events, List<Visit> visits, Map<String, List<Ev>> people, Predicate<Ev> closetReady,
            long start, long now) {
        List<Visit> entryVisits = visits.stream().filter(v -> v.events().stream().anyMatch(ENTRY_SEEN)).toList();
        long bounced = entryVisits.stream().filter(v -> v.events().stream().filter(named("screen_viewed"))
                .allMatch(e -> "entry".equals(e.screenId()))).count();

        List<Double> firstWeek = new ArrayList<>();
        for (List<Ev> list : people.values()) {
            Long t = firstTime(list, named("signup_completed"));
            if (t == null) continue;
            double n = 0;
            for (Ev e : list) {
                String to = e.prop("to") == null || e.prop("to").isEmpty() ? "mine" : e.prop("to").toLowerCase();
                if ("garment_saved".equals(e.name()) && "mine".equals(to) && e.t() >= t && e.t() <= t + 7 * DAY) {
                    double c = 1;
                    try {
                        c = Double.parseDouble(e.prop("count"));
                    } catch (RuntimeException ignored) {
                        c = 1;
                    }
                    n += c > 0 ? c : 1;
                }
            }
            firstWeek.add(n);
        }
        Double median = null;
        if (!firstWeek.isEmpty()) {
            List<Double> s = firstWeek.stream().sorted().toList();
            int m = s.size() / 2;
            median = s.size() % 2 == 1 ? s.get(m) : (s.get(m - 1) + s.get(m)) / 2;
        }

        List<Ev> answers = events.stream().filter(named("color_check_answered")).toList();
        long yes = answers.stream().filter(COLOR_YES).count();

        List<Ev> recos = firstViewPerSession(events);
        long three = recos.stream().filter(e -> {
            String c = e.prop("count") != null ? e.prop("count") : e.prop("result_count") != null ? e.prop("result_count") : e.prop("results");
            try {
                return c != null && Double.parseDouble(c) == 3;
            } catch (NumberFormatException ex) {
                return false;
            }
        }).count();

        // 공유 참여율: 이 기간에 마감된 투표 중 방문자 투표가 1건 이상(docs/design/kpi-benchmark 3장). 아직 열려 있는 투표는 표를 받을 시간이
        // 남아 있어 세지 않는다. 마감 시각이 지났는데 아직 OPEN인 투표(마감 작업 전)는 closes_at으로 본다
        record PollCount(long total, long voted) {}
        PollCount pc = jdbc.sql("SELECT count(*), count(*) FILTER (WHERE EXISTS (SELECT 1 FROM vote v WHERE v.poll_id = p.poll_id)) "
                        + "FROM poll p JOIN style_session s ON s.session_id = p.session_id JOIN app_user u ON u.user_id = s.owner_user_id "
                        + "WHERE COALESCE(CASE WHEN p.status = 'CLOSED' THEN p.closed_at END, p.closes_at) BETWEEN ? AND ? AND u.role <> 'ADMIN'")
                .params(OffsetDateTime.ofInstant(Instant.ofEpochMilli(start), Kst.ZONE), OffsetDateTime.ofInstant(Instant.ofEpochMilli(now), Kst.ZONE))
                .query((rs, i) -> new PollCount(rs.getLong(1), rs.getLong(2))).single();

        Predicate<List<Ev>> savedReopened = list -> list.stream().filter(named("outfit_saved")).anyMatch(a -> list.stream()
                .anyMatch(b -> b != a && "saved_outfit_opened".equals(b.name()) && b.t() > a.t() && b.t() <= a.t() + 7 * DAY));
        Predicate<List<Ev>> reused = list -> reusedWithin7Days(list);
        Predicate<List<Ev>> resumedThenDone = list -> {
            Long t = firstTime(list, named("avatar_draft_resumed").and(AVATAR_RESUME_ANSWERED));
            return t != null && list.stream().anyMatch(e -> "avatar_completed".equals(e.name()) && e.t() > t);
        };

        List<Map<String, Object>> rows = new ArrayList<>();
        rows.add(row("entry_bounce", "첫 화면 이탈률", "첫 화면만 보고 나간 방문 비율", "50% 이하", ratio(bounced, entryVisits.size()), (int) bounced, entryVisits.size()));
        rows.add(personRow("avatar_done", "아바타 입력 완료율", "아바타 만들기를 시작한 사람 중 마지막 [아바타 만들기]까지 누른 비율", "70% 이상", people, has(AVATAR_STARTED), has(named("avatar_completed"))));
        rows.add(personRow("closet_ready", "상의 · 하의 · 신발 등록률", "옷 넣기를 연 사람 중 상의 · 하의(또는 원피스) · 신발을 채운 비율", "70% 이상", people,
                has(screen("R0")), has(closetReady)));
        Map<String, Object> fw = row("first_week", "첫 주 옷장 수", "가입 7일 안에 넣은 내 옷 수 중앙값", "10벌 이상", median, null, firstWeek.size());
        fw.put("unit", "count");
        rows.add(fw);
        // 아바타 없이도 코디를 받을 수 있어 분모는 아바타 완성이 아니라 가입 완료다. 목표는 파일럿 뒤에 정한다(null = 화면에 "목표 미정")
        rows.add(personRow("first_coordi", "첫 코디 도달률", "가입한 사람 중 코디 결과를 본 비율", null, people, has(named("signup_completed")),
                has(COORDI_SHOWN)));
        rows.add(row("color_yes", "색 확인 [맞아요] 비율", "색 확인에서 [맞아요]를 누른 비율", "70% 이상", ratio(yes, answers.size()), (int) yes, answers.size()));
        rows.add(row("three_results", "추천 3개 충족률", "코디 세션 중 코디가 3개 나온 비율", "90% 이상", ratio(three, recos.size()), (int) three, recos.size()));
        rows.add(personRow("drop_used", "이번엔 빼기 사용 비율", "코디 결과를 본 사람 중 이번엔 빼기를 한 번 이상 쓴 비율", "30% 이하", people,
                has(COORDI_SHOWN), has(named("outfit_item_dropped"))));
        rows.add(row("poll_joined", "공유 참여율", "마감된 투표 중 방문자 투표가 1건 이상인 비율", "50% 이상", ratio(pc.voted(), pc.total()), (int) pc.voted(), (int) pc.total()));
        rows.add(personRow("saved_reopened", "저장한 코디 다시 보기 비율", "코디를 저장한 사람 중 7일 안에 저장한 코디를 연 비율", "30% 이상", people,
                has(named("outfit_saved")), savedReopened));
        rows.add(personRow("avatar_resume", "아바타 이어 하기 비율", "이어 하기 시트에 답한 사람 중 [이어서 만들기] 뒤 입력을 마친 비율", "50% 이상", people,
                has(AVATAR_RESUME_ANSWERED), resumedThenDone));
        rows.add(personRow("reuse_7d", "7일 재사용률", "코디 결과를 처음 본 뒤 24시간 ~ 7일 사이에 새 코디를 받은 비율", "30% 이상", people,
                has(COORDI_SHOWN), reused));
        rows.forEach(r -> {
            String key = (String) r.get("key");
            boolean mvp = MVP_KPIS.contains(key);
            r.put("stage", mvp ? "mvp" : "next");
            r.put("group", mvp ? null : NEXT_GROUPS.getOrDefault(key, "watch"));
        });
        return rows;
    }

    /**
     * 코디 결과 기록(recommendation_viewed)을 세션마다 처음 한 번만 남긴다. 화면은 입어 보기에서 돌아오거나 예전 결과를 다시 열 때도 남긴다.
     * session_id가 없는 예전 기록은 기록 하나를 세션 하나로 본다.
     */
    static List<Ev> firstViewPerSession(List<Ev> list) {
        Set<String> seen = new HashSet<>();
        return list.stream().filter(named("recommendation_viewed"))
                .filter(e -> e.prop("session_id") == null || seen.add(e.prop("session_id"))).toList();
    }

    /**
     * 7일 재사용: 첫 C3 뒤 24시간 ~ 7일 사이에 다른 코디 세션의 결과를 처음 봄(docs/design/kpi-benchmark 3장).
     * 같은 날 다시 보기와 예전 결과를 다시 연 것은 재사용으로 세지 않는다.
     */
    static boolean reusedWithin7Days(List<Ev> list) {
        List<Ev> shown = firstViewPerSession(list).stream().filter(COORDI_SHOWN).toList();
        if (shown.isEmpty()) return false;
        long first = shown.get(0).t();
        return shown.stream().anyMatch(e -> e.t() >= first + DAY && e.t() <= first + 7 * DAY);
    }

    record Step(String key, String label, Predicate<Ev> test) {}

    static List<Step> funnelSteps(Predicate<Ev> closetReady) {
        return List.of(
                new Step("entry", "첫 화면", ENTRY_SEEN),
                new Step("signup", "가입 완료", named("signup_completed")),
                new Step("1-1", "아바타 만들기 시작", AVATAR_STARTED),
                new Step("1-10", "아바타 입력 완료", named("avatar_completed")),
                new Step("closet", "상의 · 하의 · 신발 등록", closetReady),
                new Step("2-1", "코디 추천 시작", screen("2-1")),
                new Step("C3", "코디 결과 보기", COORDI_SHOWN),
                new Step("done", "코디 저장 · 투표 열기", named("outfit_saved").or(named("poll_opened"))));
    }

    /** from 단계에 온 사람 중 to 단계에도 온 사람 수 */
    static int reachedBoth(Map<String, List<Ev>> people, Step from, Step to) {
        return (int) people.values().stream().filter(has(from.test()).and(has(to.test()))).count();
    }

    /** 이 단계에 온 사람 중 그 뒤 단계에 한 번이라도 온 사람 수. 바로 다음 단계를 건너뛴 사람을 빠진 사람으로 세지 않는다 */
    static int reachedAfter(Map<String, List<Ev>> people, Step from, List<Step> later) {
        Predicate<Ev> any = e -> later.stream().anyMatch(s -> s.test().test(e));
        return (int) people.values().stream().filter(has(from.test()).and(has(any))).count();
    }

    /** 처음 한 바퀴 완료율: 첫 단계에 온 사람 중 마지막 단계에도 온 사람 */
    static Map<String, Object> loop(List<Step> steps, Map<String, List<Ev>> people) {
        Step first = steps.get(0);
        int den = reachedBoth(people, first, first);
        int num = reachedBoth(people, first, steps.get(steps.size() - 1));
        Map<String, Object> r = new LinkedHashMap<>();
        r.put("value", ratio(num, den));
        r.put("num", num);
        r.put("den", den);
        return r;
    }

    /**
     * 단계를 건너뛰는 사람이 있어(기존 계정은 가입 완료가 기간 안에 없고, 아바타 없이도 코디 추천을 쓴다) 다음 단계 사람 수가 더 많을 수 있다.
     * 그래서 다음 단계 비율은 두 단계의 사람 수를 나누지 않고, 이 단계에 온 사람 중 그 뒤 단계에 온 사람(nextCount)으로 센다(0~100%).
     */
    static List<Map<String, Object>> funnel(List<Step> steps, Map<String, List<Ev>> people) {
        List<Map<String, Object>> rows = new ArrayList<>();
        for (int i = 0; i < steps.size(); i++) {
            Step step = steps.get(i);
            int entered = reachedBoth(people, step, step);
            Integer next = i < steps.size() - 1 ? reachedAfter(people, step, steps.subList(i + 1, steps.size())) : null;
            Map<String, Object> r = new LinkedHashMap<>();
            r.put("key", step.key());
            r.put("label", step.label());
            r.put("entered", entered);
            r.put("nextCount", next);
            r.put("nextRate", next == null ? null : ratio(next, entered));
            rows.add(r);
        }
        return rows;
    }

    private List<Map<String, Object>> lastScreens(List<Visit> visits) {
        Map<String, Integer> counts = new LinkedHashMap<>();
        int total = 0;
        for (Visit v : visits) {
            Ev last = null;
            for (Ev e : v.events()) if ("screen_viewed".equals(e.name())) last = e;
            if (last == null || last.screenId() == null) continue;
            total++;
            counts.merge(last.screenId(), 1, Integer::sum);
        }
        int all = total;
        return counts.entrySet().stream().sorted((a, b) -> b.getValue() - a.getValue()).limit(5).map(e -> {
            Map<String, Object> r = new LinkedHashMap<>();
            r.put("screenId", e.getKey());
            r.put("visits", e.getValue());
            r.put("total", all);
            r.put("share", ratio(e.getValue(), all));
            return r;
        }).toList();
    }
}
