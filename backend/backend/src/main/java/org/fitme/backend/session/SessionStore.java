package org.fitme.backend.session;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.fitme.backend.common.Json;
import org.fitme.backend.wardrobe.Catalog;
import org.fitme.backend.wardrobe.GarmentStore;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

/**
 * 코디 세션과 추천 결과(style_session · weather_result · excluded_garment · outfit · outfit_item) 읽고 쓰기.
 * 화면 모양은 가짜 API(mockServer.js)의 세션 · 핏과 같다: fitId = "F" + 순위, 핏의 옷은 옷 보기 + name.
 */
@Repository
public class SessionStore {

    /** 세션 행 */
    public record Row(UUID sessionId, UUID owner, String purpose, String status, String situationCode, LocalDate targetDate,
            String regionCode, String regionSource, String concernChips, Long candidateGarmentId, String advice,
            OffsetDateTime recommendedAt, OffsetDateTime createdAt, OffsetDateTime updatedAt) {

        @SuppressWarnings("unchecked")
        public List<Map<String, Object>> chips() {
            return concernChips == null ? List.of() : (List<Map<String, Object>>) (List<?>) Json.list(concernChips);
        }

        public Map<String, Object> reco() {
            return advice == null ? null : Json.map(advice);
        }
    }

    private static final String COLS = """
            session_id, owner_user_id AS owner, purpose, status, situation_code, target_date, region_code, region_source,
            concern_chips::text AS concern_chips, candidate_garment_id, advice::text AS advice, recommended_at, created_at, updated_at
            """;

    private final JdbcClient jdbc;
    private final GarmentStore garments;

    public SessionStore(JdbcClient jdbc, GarmentStore garments) {
        this.jdbc = jdbc;
        this.garments = garments;
    }

    public UUID create(UUID owner, String purpose) {
        UUID id = UUID.randomUUID();
        jdbc.sql("INSERT INTO style_session (session_id, owner_user_id, purpose) VALUES (?, ?, ?)").params(id, owner, purpose).update();
        return id;
    }

    public Optional<Row> find(UUID owner, String id) {
        UUID sid = parse(id);
        if (sid == null) return Optional.empty();
        return jdbc.sql("SELECT " + COLS + " FROM style_session WHERE session_id = ? AND owner_user_id = ?").params(sid, owner)
                .query(Row.class).optional();
    }

    public List<Row> recommended(UUID owner) {
        return jdbc.sql("SELECT " + COLS + " FROM style_session WHERE owner_user_id = ? AND purpose = 'RECOMMEND' AND recommended_at IS NOT NULL "
                + "ORDER BY recommended_at DESC").param(owner).query(Row.class).list();
    }

    public static UUID parse(String id) {
        try {
            return UUID.fromString(id);
        } catch (IllegalArgumentException | NullPointerException e) {
            return null;
        }
    }

    public void updateInputs(UUID id, Map<String, Object> cols) {
        if (cols.isEmpty()) return;
        StringBuilder sql = new StringBuilder("UPDATE style_session SET updated_at = now()");
        cols.keySet().forEach(k -> sql.append(", ").append(k).append(" = ").append("concern_chips".equals(k) ? "CAST(:" + k + " AS jsonb)" : ":" + k));
        var spec = jdbc.sql(sql + " WHERE session_id = :id").param("id", id);
        for (var e : cols.entrySet()) spec = spec.param(e.getKey(), "concern_chips".equals(e.getKey()) ? Json.write(e.getValue()) : e.getValue());
        spec.update();
    }

    /** 입력이 바뀌어 추천을 지운다. 저장했거나 투표가 가리키는 코디는 남기고 비활성으로 */
    public void clearRecommendation(UUID id) {
        deactivateOutfits(id);
        jdbc.sql("DELETE FROM excluded_garment WHERE session_id = ?").param(id).update();
        jdbc.sql("DELETE FROM weather_result WHERE session_id = ?").param(id).update();
        jdbc.sql("UPDATE style_session SET advice = NULL, recommended_at = NULL, status = 'DRAFT' WHERE session_id = ?").param(id).update();
    }

    private void deactivateOutfits(UUID id) {
        jdbc.sql("""
                DELETE FROM outfit o WHERE o.session_id = ? AND o.saved_at IS NULL
                  AND NOT EXISTS (SELECT 1 FROM poll_candidate pc WHERE pc.outfit_id = o.outfit_id)
                """).param(id).update();
        jdbc.sql("UPDATE outfit SET active = false WHERE session_id = ?").param(id).update();
    }

    public List<Long> excluded(UUID id) {
        return jdbc.sql("SELECT garment_id FROM excluded_garment WHERE session_id = ? ORDER BY created_at, garment_id").param(id).query(Long.class).list();
    }

    /** 새 추천 결과를 저장한다(이전 핏은 비활성) */
    @SuppressWarnings("unchecked")
    public void saveRecommendation(UUID id, Map<String, Object> result, List<Long> excludedIds, Map<String, Object> weather) {
        deactivateOutfits(id);
        for (Map<String, Object> fit : (List<Map<String, Object>>) result.get("fits")) {
            Map<String, Object> reasons = new LinkedHashMap<>();
            reasons.put("chips", fit.get("reasons"));
            reasons.put("why", fit.get("why"));
            long outfitId = jdbc.sql("INSERT INTO outfit (session_id, rank_order, score, reasons) VALUES (?, ?, ?, CAST(? AS jsonb)) RETURNING outfit_id")
                    .params(id, fit.get("rank"), fit.get("score"), Json.write(reasons)).query(Long.class).single();
            for (Map<String, Object> g : (List<Map<String, Object>>) fit.get("items"))
                jdbc.sql("INSERT INTO outfit_item (outfit_id, slot, garment_id) VALUES (?, ?, ?)").params(outfitId, g.get("slot"), g.get("garmentId")).update();
        }
        jdbc.sql("DELETE FROM excluded_garment WHERE session_id = ?").param(id).update();
        for (Long gid : excludedIds) jdbc.sql("INSERT INTO excluded_garment (session_id, garment_id) VALUES (?, ?)").params(id, gid).update();
        jdbc.sql("DELETE FROM weather_result WHERE session_id = ?").param(id).update();
        if (weather != null) {
            jdbc.sql("""
                    INSERT INTO weather_result (session_id, source, reason, temp_max, temp_min, precip_prob_max, precip_mm, snowfall_cm, precip_applied, season, layers)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """).params(id, weather.get("source"), weather.get("reason"), weather.get("maxC"), weather.get("minC"),
                    weather.get("precipitationProbability"), weather.get("precipitationMm"), weather.get("snowfallCm"),
                    "FORECAST".equals(weather.get("source")), weather.get("season"), weather.get("layers")).update();
        }
        Map<String, Object> advice = new LinkedHashMap<>(result);
        advice.remove("fits");
        jdbc.sql("UPDATE style_session SET advice = CAST(? AS jsonb), status = 'RECOMMENDED', recommended_at = coalesce(recommended_at, now()), "
                + "updated_at = now() WHERE session_id = ?").params(Json.write(advice), id).update();
    }

    record OutfitRow(long outfitId, int rankOrder, Double score, String reasons, OffsetDateTime savedAt) {}

    /** 지금 보이는 핏(순위순). 옷은 지금 옷장 값으로 다시 읽는다. 지운 옷은 빠진다. */
    public List<Map<String, Object>> fits(UUID owner, UUID id) {
        List<OutfitRow> rows = jdbc.sql("SELECT outfit_id, rank_order, score::float8 AS score, reasons::text AS reasons, saved_at "
                + "FROM outfit WHERE session_id = ? AND active ORDER BY rank_order").param(id).query(OutfitRow.class).list();
        List<Map<String, Object>> fits = new ArrayList<>();
        for (OutfitRow r : rows) fits.add(fitView(owner, r));
        return fits;
    }

    Map<String, Object> fitView(UUID owner, OutfitRow r) {
        Map<String, Object> reasons = Json.map(r.reasons());
        Map<String, Object> fit = new LinkedHashMap<>();
        fit.put("fitId", "F" + r.rankOrder());
        fit.put("rank", r.rankOrder());
        fit.put("items", outfitItems(owner, r.outfitId()));
        fit.put("reasons", reasons.getOrDefault("chips", List.of()));
        fit.put("why", reasons.getOrDefault("why", List.of()));
        fit.put("score", r.score());
        return fit;
    }

    public List<Map<String, Object>> outfitItems(UUID owner, long outfitId) {
        List<Long> ids = jdbc.sql("SELECT garment_id FROM outfit_item WHERE outfit_id = ?").param(outfitId).query(Long.class).list();
        List<Map<String, Object>> items = new ArrayList<>();
        for (Long gid : ids) garments.find(owner, gid).ifPresent(g -> {
            Map<String, Object> v = new LinkedHashMap<>(g);
            v.put("name", Catalog.garmentName((String) g.get("colorName"), (String) g.get("type")));
            items.add(v);
        });
        items.sort(java.util.Comparator.comparingInt(g -> Catalog.SLOT_ORDER.indexOf((String) g.get("slot"))));
        return items;
    }

    public Optional<Long> activeOutfitId(UUID id, int rank) {
        return jdbc.sql("SELECT outfit_id FROM outfit WHERE session_id = ? AND rank_order = ? AND active").params(id, rank).query(Long.class).optional();
    }

    /** 저장(F-15). 같은 세션 · 순위로 저장했던 이전 코디는 저장을 푼다. 처음 저장이면 true */
    public boolean save(UUID owner, UUID id, long outfitId, int rank) {
        boolean first = jdbc.sql("SELECT count(*) FROM outfit o JOIN style_session s ON s.session_id = o.session_id "
                + "WHERE s.owner_user_id = ? AND o.saved_at IS NOT NULL").param(owner).query(Long.class).single() == 0;
        jdbc.sql("UPDATE outfit SET saved_at = NULL WHERE session_id = ? AND rank_order = ? AND outfit_id <> ?").params(id, rank, outfitId).update();
        jdbc.sql("UPDATE outfit SET saved_at = now() WHERE outfit_id = ?").param(outfitId).update();
        return first;
    }

    public void unsave(UUID id, int rank) {
        jdbc.sql("UPDATE outfit SET saved_at = NULL WHERE session_id = ? AND rank_order = ?").params(id, rank).update();
        jdbc.sql("""
                DELETE FROM outfit o WHERE o.session_id = ? AND o.rank_order = ? AND NOT o.active
                  AND NOT EXISTS (SELECT 1 FROM poll_candidate pc WHERE pc.outfit_id = o.outfit_id)
                """).params(id, rank).update();
    }

    /** 저장한 코디 목록(옷장 "저장한 코디" 탭). 옷은 지금 값을 보이고, 지운 옷은 deleted */
    public List<Map<String, Object>> savedOutfits(UUID owner) {
        record Saved(long outfitId, UUID sessionId, int rankOrder, OffsetDateTime savedAt, String situationCode, LocalDate targetDate,
                OffsetDateTime createdAt, String source, Double tempMin, Double tempMax) {}
        List<Saved> rows = jdbc.sql("""
                SELECT o.outfit_id, o.session_id, o.rank_order, o.saved_at, s.situation_code, s.target_date, s.created_at,
                       w.source, w.temp_min::float8 AS temp_min, w.temp_max::float8 AS temp_max
                FROM outfit o JOIN style_session s ON s.session_id = o.session_id
                LEFT JOIN weather_result w ON w.session_id = s.session_id
                WHERE s.owner_user_id = ? AND o.saved_at IS NOT NULL ORDER BY o.saved_at DESC
                """).param(owner).query(Saved.class).list();
        List<Map<String, Object>> items = new ArrayList<>();
        for (Saved r : rows) {
            Map<String, Object> o = new LinkedHashMap<>();
            o.put("savedOutfitId", "so-" + r.outfitId());
            o.put("sessionId", r.sessionId().toString());
            o.put("rank", r.rankOrder());
            o.put("savedAt", r.savedAt().toInstant().toString());
            o.put("situationCode", r.situationCode() == null ? "DAILY" : r.situationCode());
            o.put("targetDate", (r.targetDate() != null ? r.targetDate() : r.createdAt().atZoneSameInstant(org.fitme.backend.common.Kst.ZONE).toLocalDate()).toString());
            Map<String, Object> w = new LinkedHashMap<>();
            boolean temps = r.source() != null && !"SEASON".equals(r.source());
            w.put("tempMin", temps ? r.tempMin() : null);
            w.put("tempMax", temps ? r.tempMax() : null);
            w.put("source", temps ? r.source() : "NONE");
            o.put("weather", w);
            o.put("garments", savedGarments(owner, r.outfitId()));
            items.add(o);
        }
        return items;
    }

    private List<Map<String, Object>> savedGarments(UUID owner, long outfitId) {
        record Item(long garmentId, String slot) {}
        List<Item> rows = jdbc.sql("SELECT garment_id, slot FROM outfit_item WHERE outfit_id = ?").param(outfitId).query(Item.class).list();
        List<Map<String, Object>> list = new ArrayList<>();
        for (Item it : rows) {
            Optional<Map<String, Object>> g = garments.findAny(owner, it.garmentId());
            if (g.isEmpty()) continue;
            Map<String, Object> v = g.get();
            Map<String, Object> s = new LinkedHashMap<>();
            s.put("garmentId", it.garmentId());
            s.put("name", Catalog.garmentName((String) v.get("colorName"), (String) v.get("type")));
            s.put("slot", v.get("slot"));
            s.put("type", v.get("type"));
            s.put("colorName", v.get("colorName"));
            s.put("colorHex", v.get("colorHex"));
            s.put("color2", v.get("color2"));
            s.put("attrs", v.get("attrs"));
            s.put("imageUrl", v.get("imageUrl"));
            s.put("template", v.get("template"));
            s.put("deleted", Boolean.TRUE.equals(v.get("deleted")));
            list.add(s);
        }
        list.sort(java.util.Comparator.comparingInt(g -> Catalog.SLOT_ORDER.indexOf((String) g.get("slot"))));
        return list;
    }

    // ── 화면 모양 ──
    public Map<String, Object> view(UUID owner, Row s) {
        Map<String, Object> v = new LinkedHashMap<>();
        v.put("sessionId", s.sessionId().toString());
        v.put("purpose", s.purpose());
        v.put("status", s.status());
        v.put("situationCode", s.situationCode());
        v.put("targetDate", s.targetDate() == null ? null : s.targetDate().toString());
        v.put("regionCode", s.regionCode());
        v.put("regionSource", s.regionSource());
        v.put("concernChips", s.chips());
        v.put("candidateGarmentId", s.candidateGarmentId());
        v.put("createdAt", iso(s.createdAt()));
        v.put("updatedAt", iso(s.updatedAt()));
        if (s.recommendedAt() != null) {
            v.put("recommendedAt", iso(s.recommendedAt()));
            v.put("fits", fits(owner, s.sessionId()));
            v.put("reco", s.reco());
            v.put("excludedIds", excluded(s.sessionId()));
        }
        return v;
    }

    public static String iso(OffsetDateTime t) {
        return t == null ? null : t.toInstant().toString();
    }

    static Integer intOrNull(ResultSet rs, String col) throws SQLException {
        int v = rs.getInt(col);
        return rs.wasNull() ? null : v;
    }
}
