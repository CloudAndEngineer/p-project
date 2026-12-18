package org.fitme.backend.session;

import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import org.fitme.backend.auth.AuthUser;
import org.fitme.backend.common.ApiException;
import org.fitme.backend.common.Body;
import org.fitme.backend.common.Kst;
import org.fitme.backend.recommend.Engine;
import org.fitme.backend.share.PollStore;
import org.fitme.backend.wardrobe.GarmentStore;
import org.fitme.backend.weather.WeatherService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

/**
 * 코디 세션(F-06 · F-07), 추천(F-08 · F-09), 구매 고민 비교(F-11), 저장한 코디(F-15).
 * 계약은 화면의 가짜 API(mockServer.js)와 같다.
 */
@RestController
public class SessionController {

    private final SessionStore sessions;
    private final GarmentStore garments;
    private final WeatherService weather;
    private final PollStore polls;
    private final JdbcClient jdbc;

    public SessionController(SessionStore sessions, GarmentStore garments, WeatherService weather, PollStore polls, JdbcClient jdbc) {
        this.sessions = sessions;
        this.garments = garments;
        this.weather = weather;
        this.polls = polls;
        this.jdbc = jdbc;
    }

    private SessionStore.Row mine(AuthUser me, String id) {
        return sessions.find(me.userId(), id).orElseThrow(() -> ApiException.notFound("세션을 찾을 수 없어요"));
    }

    @PostMapping("/api/sessions")
    ResponseEntity<Map<String, Object>> create(@AuthenticationPrincipal AuthUser me, @RequestBody Map<String, Object> body) {
        String purpose = Body.str(body, "purpose");
        if (!"RECOMMEND".equals(purpose) && !"PURCHASE".equals(purpose)) throw ApiException.badRequest("세션 목적을 골라 주세요");
        UUID id = sessions.create(me.userId(), purpose);
        SessionStore.Row s = sessions.find(me.userId(), id.toString()).orElseThrow();
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(Map.of("sessionId", id.toString(), "purpose", purpose, "createdAt", SessionStore.iso(s.createdAt())));
    }

    /** 추천을 받은 코디 세션만, 추천받은 시각 최신순(코디 탭 "최근 코디" · 홈 마감 투표 카드) */
    @GetMapping("/api/sessions")
    Map<String, Object> list(@AuthenticationPrincipal AuthUser me) {
        List<Map<String, Object>> items = new ArrayList<>();
        for (SessionStore.Row s : sessions.recommended(me.userId())) {
            List<Map<String, Object>> fits = sessions.fits(me.userId(), s.sessionId());
            if (fits.isEmpty()) continue;
            Map<String, Object> v = new LinkedHashMap<>();
            v.put("sessionId", s.sessionId().toString());
            v.put("situationCode", s.situationCode());
            v.put("targetDate", s.targetDate() == null ? null : s.targetDate().toString());
            v.put("recommendedAt", SessionStore.iso(s.recommendedAt()));
            v.put("bestFit", fits.stream().filter(f -> Objects.equals(f.get("rank"), 1)).findFirst().orElse(fits.get(0)));
            v.put("poll", polls.summary(s.sessionId()));
            items.add(v);
        }
        return Map.of("items", items);
    }

    @GetMapping("/api/sessions/{id}")
    Map<String, Object> get(@AuthenticationPrincipal AuthUser me, @PathVariable String id) {
        return sessions.view(me.userId(), mine(me, id));
    }

    /** 설계 문서 4.2: 모든 필드 생략 · NULL 가능, 날짜는 오늘(KST) ~ +1년 */
    @PatchMapping("/api/sessions/{id}")
    @Transactional
    Map<String, Object> patch(@AuthenticationPrincipal AuthUser me, @PathVariable String id, @RequestBody Map<String, Object> body) {
        SessionStore.Row s = mine(me, id);
        Map<String, String> fieldErrors = new LinkedHashMap<>();
        Map<String, Object> cols = new LinkedHashMap<>();
        if (body.containsKey("targetDate")) {
            String raw = Body.str(body, "targetDate");
            LocalDate d = null;
            if (raw != null) {
                try {
                    d = LocalDate.parse(raw);
                } catch (DateTimeParseException e) {
                    d = null;
                }
                long off = d == null ? -1 : ChronoUnit.DAYS.between(Kst.today(), d);
                if (off < 0 || off > 365) fieldErrors.put("targetDate", "오늘부터 1년 뒤까지 고를 수 있어요");
            }
            cols.put("target_date", d);
        }
        if (body.containsKey("situationCode")) {
            String code = Body.str(body, "situationCode");
            if (code != null && !Engine.knownSituation(code)) fieldErrors.put("situationCode", "모르는 상황이에요");
            cols.put("situation_code", code);
        }
        if (body.containsKey("regionCode")) {
            String region = Body.str(body, "regionCode");
            if (region != null && !region.isBlank() && !weather.ensureRegion(region)) fieldErrors.put("regionCode", "모르는 지역이에요");
            cols.put("region_code", region == null || region.isBlank() ? null : region);
        }
        if (body.containsKey("regionSource")) {
            String src = Body.str(body, "regionSource");
            if (src != null && !List.of("PICKED", "RECENT", "NONE").contains(src)) fieldErrors.put("regionSource", "지역 출처를 확인해 주세요");
            cols.put("region_source", src);
        }
        if (body.containsKey("concernChips")) {
            List<Object> raw = Body.list(body, "concernChips");
            List<Map<String, Object>> chips = new ArrayList<>();
            boolean bad = body.get("concernChips") != null && raw == null;
            if (raw != null) for (Object o : raw) {
                if (o instanceof Map<?, ?> old && Engine.retiredChip(old.get("part"), old.get("direction"))) continue;
                if (o instanceof Map<?, ?> m && Engine.knownChip(m.get("part"), m.get("direction")))
                    chips.add(Map.of("part", m.get("part"), "direction", m.get("direction")));
                else bad = true;
            }
            if (bad) fieldErrors.put("concernChips", "보완 칩을 확인해 주세요");
            cols.put("concern_chips", chips);
        }
        if (body.containsKey("candidateGarmentId")) {
            Integer gid = Body.integer(body, "candidateGarmentId");
            if (gid != null && garments.find(me.userId(), gid).filter(g -> "CANDIDATE".equals(g.get("source"))).isEmpty())
                fieldErrors.put("candidateGarmentId", "구매 후보를 찾을 수 없어요");
            cols.put("candidate_garment_id", gid == null ? null : gid.longValue());
        }
        if (!fieldErrors.isEmpty()) throw ApiException.fields(fieldErrors);
        // 입력이 바뀌면 추천을 다시 만든다. 투표를 연 세션은 투표 후보가 핏을 가리키므로 그대로 둔다.
        boolean changed = changed(s, cols);
        sessions.updateInputs(s.sessionId(), cols);
        if (changed && s.recommendedAt() != null && !polls.exists(s.sessionId())) sessions.clearRecommendation(s.sessionId());
        return sessions.view(me.userId(), sessions.find(me.userId(), id).orElseThrow());
    }

    private static boolean changed(SessionStore.Row s, Map<String, Object> cols) {
        if (cols.containsKey("situation_code") && !Objects.equals(cols.get("situation_code"), s.situationCode())) return true;
        if (cols.containsKey("target_date") && !Objects.equals(cols.get("target_date"), s.targetDate())) return true;
        if (cols.containsKey("region_code") && !Objects.equals(cols.get("region_code"), s.regionCode())) return true;
        return cols.containsKey("concern_chips") && !Objects.equals(cols.get("concern_chips"), s.chips());
    }

    /** 세션의 날씨: 날짜가 없으면 오늘. 지난 날짜면 계절 기준으로 */
    private Map<String, Object> sessionWeather(SessionStore.Row s) {
        LocalDate date = s.targetDate() != null ? s.targetDate() : Kst.today();
        Map<String, Object> w = weather.forDate(date, s.regionCode());
        return w != null ? w : WeatherService.season(Kst.today().getMonthValue());
    }

    /** 체형은 1-8 화면에 보인 값을 쓴다(2026-12-17): 고르거나 고친 값, 그대로 넘긴 사진 분석값 모두. "잘 모르겠어요"(UNKNOWN)와 기본값(DEFAULT)은 쓰지 않는다. */
    private String boneType(UUID me) {
        return jdbc.sql("SELECT body_type FROM avatar WHERE user_id = ? AND body_type IS NOT NULL AND body_type <> 'UNKNOWN' "
                + "AND COALESCE(value_sources->>'boneType', '') <> 'DEFAULT'")
                .param(me).query(String.class).optional().orElse(null);
    }

    private Integer heightCm(UUID me) {
        return jdbc.sql("SELECT height_cm FROM avatar WHERE user_id = ?").param(me).query(Integer.class).optional().orElse(null);
    }

    private String buildLevel(UUID me) {
        return jdbc.sql("SELECT build FROM avatar WHERE user_id = ?").param(me).query(String.class).optional().orElse(null);
    }

    /**
     * 코디 추천. body.excludedIds = 이번엔 뺀 옷(F-09, 최대 2벌). 보내면 그 조건으로 다시 고르고, 안 보내면 저장된 결과를 준다.
     * 구매 고민 세션이면 후보를 고정한 비교(9-4)를 준다.
     */
    @PostMapping("/api/sessions/{id}/recommendations")
    @Transactional
    Map<String, Object> recommend(@AuthenticationPrincipal AuthUser me, @PathVariable String id, @RequestBody(required = false) Map<String, Object> body) {
        SessionStore.Row s = mine(me, id);
        if ("PURCHASE".equals(s.purpose())) return purchase(me, s);
        List<Long> asked = null;
        if (body != null && body.get("excludedIds") instanceof List<?> raw) {
            LinkedHashSet<Long> set = new LinkedHashSet<>();
            for (Object o : raw) if (o instanceof Number n) set.add(n.longValue());
            else if (o instanceof String str && str.matches("\\d+")) set.add(Long.parseLong(str));
            asked = new ArrayList<>(set);
            if (asked.size() > 2) throw ApiException.badRequest("이번 추천에선 2벌까지 뺄 수 있어요");
        }
        List<Long> current = sessions.excluded(s.sessionId());
        List<Long> want = asked != null ? asked : current;
        if (s.recommendedAt() == null || s.advice() == null || !want.equals(current)) {
            List<Map<String, Object>> owned = garments.list(me.userId(), "MINE");
            Map<String, Object> w = sessionWeather(s);
            Map<String, Object> result = Engine.recommend(s.situationCode(), s.targetDate(), s.chips(), owned, w, want,
                    boneType(me.userId()), heightCm(me.userId()), buildLevel(me.userId()));
            @SuppressWarnings("unchecked")
            List<Map<String, Object>> fits = (List<Map<String, Object>>) result.get("fits");
            // 빼고 나서 3개가 안 되면 빼지 않는다(2-2). 화면은 dropOk로 미리 막는다.
            if (asked != null && !asked.isEmpty() && asked.size() > current.size() && fits.size() < 3)
                throw new ApiException(HttpStatus.CONFLICT, "DROP_TOO_FEW", "이 옷을 빼면 코디를 3개 만들 수 없어요");
            Map<String, Object> wr = new LinkedHashMap<>(w);
            if ("SEASON".equals(w.get("source")) || w.get("season") == null) {
                @SuppressWarnings("unchecked")
                Map<String, Object> rw = (Map<String, Object>) result.get("weather");
                if (rw != null) {
                    wr.putIfAbsent("season", rw.get("season"));
                    wr.putIfAbsent("layers", rw.get("layers"));
                }
            }
            sessions.saveRecommendation(s.sessionId(), result, want, wr);
            s = sessions.find(me.userId(), id).orElseThrow();
        }
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("fits", sessions.fits(me.userId(), s.sessionId()));
        Map<String, Object> reco = s.reco();
        if (reco != null) out.putAll(reco);
        out.put("excludedIds", sessions.excluded(s.sessionId()));
        return out;
    }

    private Map<String, Object> purchase(AuthUser me, SessionStore.Row s) {
        Map<String, Object> cand = s.candidateGarmentId() == null ? null : garments.find(me.userId(), s.candidateGarmentId()).orElse(null);
        if (cand == null || !"DONE".equals(cand.get("tagStatus")))
            throw ApiException.conflict("CONFLICT", "구매 후보를 먼저 확인해 주세요");
        List<Map<String, Object>> owned = garments.list(me.userId(), "MINE").stream()
                .filter(g -> !Objects.equals(g.get("garmentId"), cand.get("garmentId"))).toList();
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("candidate", cand);
        out.putAll(Engine.forCandidate(cand, owned));
        return out;
    }

    // ── 저장한 코디(F-15) ──
    @GetMapping("/api/me/saved-outfits")
    Map<String, Object> saved(@AuthenticationPrincipal AuthUser me) {
        return Map.of("items", sessions.savedOutfits(me.userId()));
    }

    @PutMapping("/api/sessions/{id}/fits/{rank}/save")
    @Transactional
    Map<String, Object> save(@AuthenticationPrincipal AuthUser me, @PathVariable String id, @PathVariable int rank) {
        SessionStore.Row s = mine(me, id);
        long outfitId = sessions.activeOutfitId(s.sessionId(), rank).orElseThrow(() -> ApiException.notFound("코디를 찾을 수 없어요"));
        boolean first = sessions.save(me.userId(), s.sessionId(), outfitId, rank);
        String savedAt = jdbc.sql("SELECT saved_at FROM outfit WHERE outfit_id = ?").param(outfitId)
                .query(java.time.OffsetDateTime.class).single().toInstant().toString();
        return Map.of("saved", true, "savedAt", savedAt, "firstSave", first);
    }

    @DeleteMapping("/api/sessions/{id}/fits/{rank}/save")
    @Transactional
    Map<String, Object> unsave(@AuthenticationPrincipal AuthUser me, @PathVariable String id, @PathVariable int rank) {
        sessions.find(me.userId(), id).ifPresent(s -> sessions.unsave(s.sessionId(), rank));
        return Map.of("saved", false);
    }
}
