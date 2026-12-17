package org.fitme.backend.wardrobe;

import java.sql.Array;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.StringJoiner;
import java.util.UUID;
import org.fitme.backend.common.Json;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

/**
 * garment 읽기 · 쓰기. 화면에 주는 모양(garmentView)은 가짜 API와 같다:
 * source = OWNED(내 옷, owner MINE) | CANDIDATE(갖고 싶은 옷 · 구매 후보, owner WISH), entry = PHOTO | QUICK.
 */
@Repository
public class GarmentStore {

    static final String SELECT = """
            SELECT g.*, pc.garment_id AS pc_id, pc.product_url, pc.price_krw, pc.memo, pc.decision, pc.decided_at,
                   pc.created_at AS pc_created_at
            FROM garment g LEFT JOIN purchase_candidate pc ON pc.garment_id = g.garment_id
            """;

    private final JdbcClient jdbc;

    public GarmentStore(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    public Optional<Map<String, Object>> find(UUID owner, long id) {
        return jdbc.sql(SELECT + " WHERE g.garment_id = ? AND g.owner_user_id = ? AND g.deleted_at IS NULL")
                .params(id, owner).query((rs, i) -> view(rs)).optional();
    }

    /** 지운 옷까지(저장한 코디에서 "지운 옷"으로 보이려고) */
    public Optional<Map<String, Object>> findAny(UUID owner, long id) {
        return jdbc.sql(SELECT + " WHERE g.garment_id = ? AND g.owner_user_id = ?").params(id, owner).query((rs, i) -> view(rs)).optional();
    }

    /** owner: MINE | WISH | null(둘 다). 태깅이 끝난 옷만, 최근 넣은 순 */
    public List<Map<String, Object>> list(UUID owner, String ownerKind) {
        String where = " WHERE g.owner_user_id = ? AND g.deleted_at IS NULL AND g.tag_status = 'DONE'"
                + (ownerKind == null ? "" : " AND g.owner = '" + ("WISH".equals(ownerKind) ? "WISH" : "MINE") + "'");
        return jdbc.sql(SELECT + where + " ORDER BY g.garment_id DESC").param(owner).query((rs, i) -> view(rs)).list();
    }

    public Optional<Map<String, Object>> byClientRef(UUID owner, String clientRef) {
        if (clientRef == null) return Optional.empty();
        return jdbc.sql(SELECT + " WHERE g.owner_user_id = ? AND g.client_ref = ?").params(owner, clientRef)
                .query((rs, i) -> view(rs)).optional();
    }

    public long countMine(UUID owner) {
        return jdbc.sql("SELECT count(*) FROM garment WHERE owner_user_id = ? AND owner = 'MINE' AND deleted_at IS NULL AND tag_status = 'DONE'")
                .param(owner).query(Long.class).single();
    }

    /** 컬럼 값으로 옷을 넣는다. jsonb · text[] 컬럼은 알아서 바꾼다. 새 garment_id */
    public long insert(UUID owner, Map<String, Object> cols) {
        Map<String, Object> all = new LinkedHashMap<>(cols);
        all.put("owner_user_id", owner);
        StringJoiner names = new StringJoiner(", ");
        StringJoiner values = new StringJoiner(", ");
        all.keySet().forEach(k -> {
            names.add(k);
            values.add(placeholder(k));
        });
        var spec = jdbc.sql("INSERT INTO garment (" + names + ") VALUES (" + values + ") RETURNING garment_id");
        for (var e : all.entrySet()) spec = spec.param(e.getKey(), convert(e.getKey(), e.getValue()));
        return spec.query(Long.class).single();
    }

    public void markDeleted(long id) {
        jdbc.sql("UPDATE garment SET deleted_at = now() WHERE garment_id = ? AND deleted_at IS NULL").param(id).update();
    }

    public void update(long id, Map<String, Object> cols) {
        if (cols.isEmpty()) return;
        StringJoiner sets = new StringJoiner(", ");
        cols.keySet().forEach(k -> sets.add(k + " = " + placeholder(k)));
        var spec = jdbc.sql("UPDATE garment SET " + sets + " WHERE garment_id = :garment_id").param("garment_id", id);
        for (var e : cols.entrySet()) spec = spec.param(e.getKey(), convert(e.getKey(), e.getValue()));
        spec.update();
    }

    private static String placeholder(String col) {
        return switch (col) {
            case "attr_sources", "value_sources" -> "CAST(:" + col + " AS jsonb)";
            case "seasons" -> "CAST(:" + col + " AS text[])";
            default -> ":" + col;
        };
    }

    @SuppressWarnings("unchecked")
    private static Object convert(String col, Object value) {
        return switch (col) {
            case "attr_sources", "value_sources" -> Json.write(value == null ? Map.of() : value);
            case "seasons" -> "{" + String.join(",", value == null ? List.of() : (List<String>) value) + "}";
            default -> value;
        };
    }

    public void upsertCandidate(long garmentId, String productUrl, Integer priceKrw, String memo) {
        jdbc.sql("""
                INSERT INTO purchase_candidate (garment_id, product_url, price_krw, memo) VALUES (?, ?, ?, ?)
                ON CONFLICT (garment_id) DO UPDATE SET product_url = EXCLUDED.product_url, price_krw = EXCLUDED.price_krw, memo = EXCLUDED.memo
                """).params(garmentId, productUrl, priceKrw, memo).update();
    }

    public void decide(long garmentId, String decision) {
        jdbc.sql("UPDATE purchase_candidate SET decision = ?, decided_at = now() WHERE garment_id = ?").params(decision, garmentId).update();
        if ("BOUGHT".equals(decision)) jdbc.sql("UPDATE garment SET owner = 'MINE' WHERE garment_id = ?").param(garmentId).update();
    }

    // ── 화면 모양 ──
    static String text(ResultSet rs, String col) throws SQLException {
        return rs.getString(col);
    }

    static Map<String, Object> view(ResultSet rs) throws SQLException {
        Map<String, Object> g = new LinkedHashMap<>();
        String type = rs.getString("type");
        String hex = rs.getString("color_hex");
        Catalog.Cell cell = Catalog.cellOf(rs.getString("color_base"), (Integer) rs.getObject("color_step", Integer.class));
        Map<String, Object> attrs = new LinkedHashMap<>();
        for (var e : Catalog.ATTR_COLUMNS.entrySet()) {
            String v = rs.getString(e.getValue());
            if (v != null) attrs.put(e.getKey(), v);
        }
        String color2 = rs.getString("color2_hex");
        g.put("garmentId", rs.getLong("garment_id"));
        g.put("source", "WISH".equals(rs.getString("owner")) ? "CANDIDATE" : "OWNED");
        g.put("slot", rs.getString("slot"));
        g.put("type", type);
        g.put("colorName", cell == null ? null : cell.name());
        g.put("colorHex", hex);
        g.put("colorNeutral", cell != null && cell.neutral());
        if (cell != null) {
            Map<String, Object> color = new LinkedHashMap<>();
            color.put("name", cell.name());
            color.put("hex", hex);
            color.put("base", cell.base());
            color.put("step", cell.step());
            color.put("neutral", cell.neutral());
            color.put("source", rs.getString("color_source"));
            g.put("color", color);
        }
        g.put("color2", color2);
        g.put("seasons", strings(rs.getArray("seasons")));
        g.put("formality", rs.getObject("formality", Integer.class));
        Integer warmth = rs.getObject("warmth", Integer.class);
        g.put("warmth", warmth != null ? warmth : type == null ? null : Catalog.defaultWarmth(type));
        g.put("attrs", attrs);
        g.put("attrSources", Json.map(rs.getString("attr_sources")));
        g.put("needsCheck", rs.getBoolean("needs_check"));
        g.put("clientRef", rs.getString("client_ref"));
        g.put("template", type == null || hex == null ? null : Catalog.templateOf(type, hex, attrs, color2));
        g.put("tagStatus", rs.getString("tag_status"));
        g.put("valueSources", Json.map(rs.getString("value_sources")));
        g.put("entry", rs.getString("source"));
        g.put("imageUrl", ImageStore.url(rs.getString("image_key")));
        g.put("registeredAt", rs.getObject("created_at", OffsetDateTime.class).toInstant().toString());
        if (rs.getObject("pc_id") != null) {
            Map<String, Object> c = new LinkedHashMap<>();
            c.put("productUrl", rs.getString("product_url"));
            c.put("priceKrw", rs.getObject("price_krw", Integer.class));
            c.put("memo", rs.getString("memo"));
            c.put("decision", rs.getString("decision"));
            OffsetDateTime decided = rs.getObject("decided_at", OffsetDateTime.class);
            c.put("decidedAt", decided == null ? null : decided.toInstant().toString());
            c.put("createdAt", rs.getObject("pc_created_at", OffsetDateTime.class).toInstant().toString());
            g.put("candidate", c);
        }
        g.put("deleted", rs.getObject("deleted_at") != null);
        return g;
    }

    static List<String> strings(Array array) throws SQLException {
        if (array == null) return new ArrayList<>();
        return new ArrayList<>(Arrays.asList((String[]) array.getArray()));
    }
}
