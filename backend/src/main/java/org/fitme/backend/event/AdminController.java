package org.fitme.backend.event;

import java.time.Instant;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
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
 * 사람 = visit_key, 방문 = 같은 visit_key에서 30분 넘게 이벤트가 없으면 끝. ROLE ADMIN만(SecurityConfig).
 * 운영자 계정은 숫자에서 뺀다(PRD 11-4 · docs/design/kpi-benchmark 2-1): 운영자 user_id가 한 번이라도 찍힌 visit_key의 이벤트(로그인 전 포함),
 * 운영자의 옷장 · 투표. KPI는 12개를 모두 세고 stage(mvp 5개 · next 7개)로 나눈다. 화면은 next를 접어 둔다(PRD 11-4).
 */
@RestController
public class AdminController {

    private static final long MIN = 60_000, DAY = 24 * 60 * MIN, VISIT_GAP = 30 * MIN;

    /** 관리자 화면에 숫자 카드로 펼치는 MVP KPI 5개(PRD 11-4). 나머지는 "다음 단계"로 접는다 */
    static final Set<String> MVP_KPIS = Set.of("entry_bounce", "avatar_done", "closet_ready", "coordi_entry", "reuse_7d");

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
        out.put("funnel", funnel(visits, people, closetReady));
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
        for (var e : peopleOf(events).entrySet()) {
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

    static Map<String, List<Ev>> peopleOf(List<Ev> events) {
        Map<String, List<Ev>> map = new LinkedHashMap<>();
        events.stream().sorted((a, b) -> Long.compare(a.t(), b.t())).forEach(e -> map.computeIfAbsent(e.visitKey(), k -> new ArrayList<>()).add(e));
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
        List<Visit> entryVisits = visits.stream().filter(v -> v.events().stream().anyMatch(screen("entry"))).toList();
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

        Set<String> yesWords = Set.of("yes", "correct", "match", "all_same", "맞아요");
        List<Ev> answers = events.stream().filter(named("color_check_answered")).toList();
        long yes = answers.stream().filter(e -> e.prop("answer") != null && yesWords.contains(e.prop("answer").toLowerCase())).count();

        List<Ev> recos = events.stream().filter(named("recommendation_viewed")).toList();
        long three = recos.stream().filter(e -> {
            String c = e.prop("count") != null ? e.prop("count") : e.prop("result_count") != null ? e.prop("result_count") : e.prop("results");
            try {
                return c != null && Double.parseDouble(c) == 3;
            } catch (NumberFormatException ex) {
                return false;
            }
        }).count();

        record PollCount(long total, long voted) {}
        PollCount pc = jdbc.sql("SELECT count(*), count(*) FILTER (WHERE EXISTS (SELECT 1 FROM vote v WHERE v.poll_id = p.poll_id)) "
                        + "FROM poll p JOIN style_session s ON s.session_id = p.session_id JOIN app_user u ON u.user_id = s.owner_user_id "
                        + "WHERE p.created_at >= ? AND p.created_at <= ? AND u.role <> 'ADMIN'")
                .params(OffsetDateTime.ofInstant(Instant.ofEpochMilli(start), Kst.ZONE), OffsetDateTime.ofInstant(Instant.ofEpochMilli(now), Kst.ZONE))
                .query((rs, i) -> new PollCount(rs.getLong(1), rs.getLong(2))).single();

        Predicate<List<Ev>> savedReopened = list -> list.stream().filter(named("outfit_saved")).anyMatch(a -> list.stream()
                .anyMatch(b -> b != a && "saved_outfit_opened".equals(b.name()) && b.t() > a.t() && b.t() <= a.t() + 7 * DAY));
        Predicate<List<Ev>> reused = list -> reusedWithin7Days(list);
        Predicate<List<Ev>> resumedThenDone = list -> {
            Long t = firstTime(list, named("avatar_draft_resumed"));
            return t != null && list.stream().anyMatch(e -> "avatar_completed".equals(e.name()) && e.t() > t);
        };

        List<Map<String, Object>> rows = new ArrayList<>();
        rows.add(row("entry_bounce", "첫 화면 이탈률", "첫 화면(entry)만 보고 나간 방문 비율", "50% 이하", ratio(bounced, entryVisits.size()), (int) bounced, entryVisits.size()));
        rows.add(personRow("avatar_done", "아바타 완성률", "아바타 만들기(1-1)를 시작한 사람 중 완성(1-10)까지 간 비율", "70% 이상", people, has(screen("1-1")), has(named("avatar_completed"))));
        rows.add(personRow("closet_ready", "옷장 최소 조건 달성률", "옷 넣기(R0)를 연 사람 중 상의 · 하의(또는 원피스) · 신발을 채운 비율", "70% 이상", people,
                has(screen("R0")), has(closetReady)));
        Map<String, Object> fw = row("first_week", "첫 주 옷장 수", "가입 7일 안에 넣은 내 옷 수 중앙값", "10벌 이상", median, null, firstWeek.size());
        fw.put("unit", "count");
        rows.add(fw);
        rows.add(personRow("coordi_entry", "코디 준비 진입률", "아바타를 완성(1-10)한 사람 중 코디 결과(C3)까지 간 비율", "60% 이상", people, has(named("avatar_completed")),
                has(named("recommendation_viewed"))));
        rows.add(row("color_yes", "색 확인 [맞아요] 비율", "색 확인(R3)에서 [맞아요]를 누른 비율", "70% 이상", ratio(yes, answers.size()), (int) yes, answers.size()));
        rows.add(row("three_results", "추천 3개 충족률", "코디 결과(C3) 중 코디가 3개 나온 비율", "90% 이상", ratio(three, recos.size()), (int) three, recos.size()));
        rows.add(personRow("drop_used", "이번엔 빼기 사용 비율", "코디 결과(C3)를 본 사람 중 이번엔 빼기를 한 번 이상 쓴 비율(낮을수록 좋음)", "30% 이하", people,
                has(named("recommendation_viewed")), has(named("outfit_item_dropped"))));
        rows.add(row("poll_joined", "공유 참여율", "열린 투표 중 방문자 투표가 1건 이상인 비율", "50% 이상", ratio(pc.voted(), pc.total()), (int) pc.voted(), (int) pc.total()));
        rows.add(personRow("saved_reopened", "저장한 코디 다시 보기 비율", "코디를 저장한 사람 중 7일 안에 저장한 코디를 연 비율", "30% 이상", people,
                has(named("outfit_saved")), savedReopened));
        rows.add(personRow("avatar_resume", "아바타 이어 하기 비율", "이어 하기 시트에 답한 사람 중 [이어서 만들기] 뒤 완성(1-10)까지 간 비율", "50% 이상", people,
                has(named("avatar_draft_resumed").or(named("avatar_draft_discarded"))), resumedThenDone));
        rows.add(personRow("reuse_7d", "7일 재사용률", "코디 결과(C3)를 처음 본 뒤 24시간 ~ 7일 사이에 다시 본 비율", "30% 이상", people,
                has(named("recommendation_viewed")), reused));
        rows.forEach(r -> r.put("stage", MVP_KPIS.contains(r.get("key")) ? "mvp" : "next"));
        return rows;
    }

    /** 7일 재사용: 첫 C3 뒤 24시간 ~ 7일 사이에 C3를 다시 봄(docs/design/kpi-benchmark 3장, 같은 날 다시 보기는 재사용으로 세지 않는다) */
    static boolean reusedWithin7Days(List<Ev> list) {
        Long first = firstTime(list, named("recommendation_viewed"));
        if (first == null) return false;
        return list.stream().anyMatch(e -> "recommendation_viewed".equals(e.name()) && e.t() >= first + DAY && e.t() <= first + 7 * DAY);
    }

    private List<Map<String, Object>> funnel(List<Visit> visits, Map<String, List<Ev>> people, Predicate<Ev> closetReady) {
        record Step(String key, String label, Predicate<Ev> test) {}
        List<Step> steps = List.of(
                new Step("entry", "첫 화면", screen("entry")),
                new Step("signup", "가입 완료", named("signup_completed")),
                new Step("1-1", "1-1 아바타 시작", screen("1-1")),
                new Step("1-10", "1-10 아바타 완성", named("avatar_completed")),
                new Step("closet", "옷장 최소 조건", closetReady),
                new Step("2-1", "2-1 코디 준비", screen("2-1")),
                new Step("C3", "C3 코디 결과", named("recommendation_viewed")),
                new Step("done", "저장 · 투표 열기", named("outfit_saved").or(named("poll_opened"))));
        int[] entered = new int[steps.size()];
        for (int i = 0; i < steps.size(); i++) {
            Predicate<Ev> t = steps.get(i).test();
            entered[i] = (int) people.values().stream().filter(list -> list.stream().anyMatch(t)).count();
        }
        int[] ended = new int[steps.size()];
        for (Visit v : visits) {
            int last = -1;
            for (int i = 0; i < steps.size(); i++) if (v.events().stream().anyMatch(steps.get(i).test())) last = i;
            if (last >= 0) ended[last]++;
        }
        List<Map<String, Object>> rows = new ArrayList<>();
        for (int i = 0; i < steps.size(); i++) {
            Map<String, Object> r = new LinkedHashMap<>();
            r.put("key", steps.get(i).key());
            r.put("label", steps.get(i).label());
            r.put("entered", entered[i]);
            r.put("nextRate", i < steps.size() - 1 ? ratio(entered[i + 1], entered[i]) : null);
            r.put("endedVisits", i < steps.size() - 1 ? ended[i] : null);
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
            r.put("share", ratio(e.getValue(), all));
            return r;
        }).toList();
    }
}
