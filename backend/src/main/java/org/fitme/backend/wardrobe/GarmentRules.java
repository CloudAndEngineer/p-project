package org.fitme.backend.wardrobe;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.fitme.backend.common.Body;

/** 옷 입력 검사와 컬럼 값 만들기. 가짜 API(mockGarments.js)의 validateRegistered · newRegistered · applyTagEdit와 같은 규칙. */
final class GarmentRules {

    private GarmentRules() {}

    static boolean validSeasons(List<String> seasons) {
        return seasons != null && !seasons.isEmpty() && Catalog.SEASONS.containsAll(seasons);
    }

    static boolean validUrl(String url) {
        return url == null || url.isEmpty() || url.matches("^https?://\\S+$");
    }

    static boolean validPrice(Map<String, Object> m) {
        if (m.get("priceKrw") == null) return true;
        Integer p = Body.integer(m, "priceKrw");
        return p != null && p >= 0 && p <= 100_000_000;
    }

    static String validateRegistered(Map<String, Object> it) {
        String type = Body.str(it, "type");
        if (Catalog.type(type) == null) return "종류를 골라 주세요";
        Map<String, Object> color = Body.obj(it, "color");
        if (color == null || !Catalog.isHex(Body.str(color, "hex")) || Body.str(color, "name") == null) return "색을 확인해 주세요";
        String owner = Body.str(it, "owner");
        if (!"mine".equals(owner) && !"wish".equals(owner)) return "옷의 주인을 확인해 주세요";
        if (it.get("image") != null && !ImageStore.isCropImage(Body.str(it, "image"))) return "옷 사진을 확인해 주세요";
        if ("wish".equals(owner) && it.get("image") == null) return "갖고 싶은 옷은 사진이 있어야 넣을 수 있어요";
        if (it.get("seasons") != null && !validSeasons(Body.strings(it, "seasons"))) return "계절을 하나 이상 골라 주세요";
        if (it.get("formality") != null) {
            Integer f = Body.integer(it, "formality");
            if (f == null || f < 1 || f > 5) return "격식은 1~5예요";
        }
        if ("wish".equals(owner)) {
            if (!validUrl(Body.str(it, "productUrl"))) return "http로 시작하는 상품 링크를 넣어 주세요";
            if (!validPrice(it)) return "가격을 확인해 주세요";
            String memo = Body.str(it, "memo");
            if (memo != null && memo.length() > 200) return "메모는 200자까지 쓸 수 있어요";
        }
        Map<String, Object> attrs = Body.obj(it, "attrs");
        if (attrs != null) for (var e : attrs.entrySet())
            if (e.getValue() != null && !Catalog.isAttrValue(type, e.getKey(), e.getValue())) return "속성 값을 확인해 주세요";
        if (it.get("color2") != null && !Catalog.isHex(Body.str(it, "color2"))) return "보조색을 확인해 주세요";
        return null;
    }

    /** 사진 · 이름으로 받은 색 → 칸. 이름이 칸 이름이면 그 칸, 아니면 hex에서 가장 가까운 칸 */
    static Catalog.Cell cellOf(String name, String hex) {
        Catalog.Cell byName = name == null ? null : Catalog.cellByName(name);
        return byName != null ? byName : Catalog.nearestCell(hex);
    }

    static String colorSource(Map<String, Object> color) {
        String s = Body.str(color, "source");
        return "photo".equals(s) ? "AI" : "default".equals(s) ? "DEFAULT" : "USER";
    }

    static Map<String, Object> registeredColumns(Map<String, Object> it, String imageKey) {
        String type = Body.str(it, "type");
        Catalog.Type t = Catalog.type(type);
        Map<String, Object> color = Body.obj(it, "color");
        String hex = Body.str(color, "hex").toUpperCase();
        Catalog.Cell cell = cellOf(Body.str(color, "name"), hex);
        Map<String, Object> cols = new LinkedHashMap<>();
        cols.put("owner", "wish".equals(Body.str(it, "owner")) ? "WISH" : "MINE");
        cols.put("source", "QUICK".equals(Body.str(it, "entry")) ? "QUICK" : "PHOTO");
        cols.put("slot", t.slot());
        cols.put("type", type);
        cols.put("color_base", cell.base());
        cols.put("color_step", cell.step());
        cols.put("color_hex", hex);
        cols.put("color_source", Body.str(color, "source"));
        cols.put("color2_hex", Body.str(it, "color2"));
        List<String> seasons = Body.strings(it, "seasons");
        cols.put("seasons", seasons != null ? seasons : t.seasons());
        Integer formality = Body.integer(it, "formality");
        cols.put("formality", formality != null ? formality : t.formality());
        Map<String, Object> attrs = Body.obj(it, "attrs");
        if (attrs != null) attrs.forEach((k, v) -> {
            if (v != null && Catalog.ATTR_COLUMNS.containsKey(k)) cols.put(Catalog.ATTR_COLUMNS.get(k), v);
        });
        Map<String, Object> attrSources = Body.obj(it, "attrSources");
        cols.put("attr_sources", attrSources == null ? Map.of() : attrSources);
        cols.put("needs_check", Boolean.TRUE.equals(Body.bool(it, "needsCheck")));
        cols.put("image_key", imageKey);
        cols.put("client_ref", Body.str(it, "clientRef"));
        Map<String, Object> vs = new LinkedHashMap<>();
        vs.put("type", orDefault(Body.str(it, "typeSource"), "USER"));
        vs.put("color", colorSource(color));
        vs.put("seasons", orDefault(Body.str(it, "seasonsSource"), "AI"));
        vs.put("formality", orDefault(Body.str(it, "formalitySource"), "AI"));
        cols.put("value_sources", vs);
        return cols;
    }

    static Map<String, String> candidateFieldErrors(Map<String, Object> body) {
        Map<String, String> e = new LinkedHashMap<>();
        if (!validUrl(Body.str(body, "productUrl"))) e.put("productUrl", "http로 시작하는 주소를 넣어 주세요");
        if (!validPrice(body)) e.put("priceKrw", "가격을 확인해 주세요");
        String memo = Body.str(body, "memo");
        if (memo != null && memo.length() > 200) e.put("memo", "메모는 200자까지 쓸 수 있어요");
        return e;
    }

    static Map<String, String> editFieldErrors(Map<String, Object> g, Map<String, Object> body) {
        Map<String, String> e = new LinkedHashMap<>();
        if (body.get("type") != null && Catalog.type(Body.str(body, "type")) == null) e.put("type", "모르는 종류예요");
        if (body.get("colorName") != null && Catalog.cellByName(Body.str(body, "colorName")) == null) e.put("colorName", "모르는 색이에요");
        if (body.get("seasons") != null && !validSeasons(Body.strings(body, "seasons"))) e.put("seasons", "계절을 하나 이상 골라 주세요");
        if (body.get("formality") != null) {
            Integer f = Body.integer(body, "formality");
            if (f == null || f < 1 || f > 5) e.put("formality", "격식은 1~5예요");
        }
        if (body.get("color") != null) {
            Map<String, Object> c = Body.obj(body, "color");
            if (c == null || !Catalog.isHex(Body.str(c, "hex")) || Body.str(c, "name") == null) e.put("color", "색을 확인해 주세요");
        }
        String type = body.get("type") != null ? Body.str(body, "type") : (String) g.get("type");
        Map<String, Object> attrs = Body.obj(body, "attrs");
        if (body.get("attrs") != null && attrs == null) e.put("attrs", "속성 값을 확인해 주세요");
        if (attrs != null && attrs.entrySet().stream().anyMatch(x -> x.getValue() != null && !Catalog.isAttrValue(type, x.getKey(), x.getValue())))
            e.put("attrs", "속성 값을 확인해 주세요");
        if (body.get("image") != null && !ImageStore.isCropImage(Body.str(body, "image"))) e.put("image", "옷 사진을 확인해 주세요");
        return e;
    }

    /** 확인 화면 · 수정 · [사진 추가]에서 고친 값 반영(mockGarments.js applyTagEdit) */
    @SuppressWarnings("unchecked")
    static Map<String, Object> editColumns(Map<String, Object> g, Map<String, Object> body, String newImageKey) {
        Map<String, Object> cols = new LinkedHashMap<>();
        Map<String, Object> vs = new LinkedHashMap<>((Map<String, Object>) g.get("valueSources"));
        String type = Body.str(body, "type");
        if (type != null && !type.equals(g.get("type"))) {
            cols.put("type", type);
            cols.put("slot", Catalog.type(type).slot());
            vs.put("type", "USER");
        } else if (type != null) {
            vs.put("type", "AI_CHECK".equals(vs.get("type")) ? "AI" : vs.get("type"));
        }
        String colorName = Body.str(body, "colorName");
        if (colorName != null && !colorName.equals(g.get("colorName"))) {
            Catalog.Cell c = Catalog.cellByName(colorName);
            cols.put("color_base", c.base());
            cols.put("color_step", c.step());
            cols.put("color_hex", c.hex());
            cols.put("color_source", "user");
            vs.put("color", "USER");
        } else if (colorName != null) {
            vs.put("color", "AI_CHECK".equals(vs.get("color")) ? "AI" : vs.get("color"));
        }
        List<String> seasons = Body.strings(body, "seasons");
        if (seasons != null && !seasons.equals(g.get("seasons"))) {
            cols.put("seasons", seasons);
            vs.put("seasons", "USER");
        }
        Integer formality = Body.integer(body, "formality");
        if (formality != null && !formality.equals(g.get("formality"))) {
            cols.put("formality", formality);
            vs.put("formality", "USER");
        }
        Map<String, Object> color = Body.obj(body, "color");
        if (color != null) {
            String hex = Body.str(color, "hex").toUpperCase();
            Catalog.Cell c = cellOf(Body.str(color, "name"), hex);
            cols.put("color_base", c.base());
            cols.put("color_step", c.step());
            cols.put("color_hex", hex);
            cols.put("color_source", Body.str(color, "source"));
            vs.put("color", "photo".equals(Body.str(color, "source")) ? "AI" : "USER");
        }
        if (Body.has(body, "color2")) cols.put("color2_hex", Body.str(body, "color2"));
        if (newImageKey != null) {
            cols.put("image_key", newImageKey);
            cols.put("source", "PHOTO");
        }
        Map<String, Object> attrs = Body.obj(body, "attrs");
        Map<String, Object> attrSources = new LinkedHashMap<>((Map<String, Object>) g.get("attrSources"));
        if (newImageKey != null && attrs != null) {
            // [사진 추가] · 갖고 싶은 옷 [옮기기]: 사진과 함께 온 속성은 모양을 통째로 덮어쓴다(wardrobe.md 1-5 · 1-11)
            Catalog.ATTR_COLUMNS.forEach((k, col) -> cols.put(col, attrs.get(k)));
            Map<String, Object> src = Body.obj(body, "attrSources");
            cols.put("attr_sources", src == null ? Map.of() : src);
            cols.put("needs_check", Boolean.TRUE.equals(Body.bool(body, "needsCheck")));
        } else if (attrs != null) {
            attrs.forEach((k, v) -> {
                if (!Catalog.ATTR_COLUMNS.containsKey(k)) return;
                cols.put(Catalog.ATTR_COLUMNS.get(k), v);
                attrSources.put(k, "USER");
            });
            cols.put("attr_sources", attrSources);
            cols.put("needs_check", false);
        }
        if (Body.has(body, "warmth")) {
            Integer w = Body.integer(body, "warmth");
            if (w != null && w >= 0 && w <= 5) cols.put("warmth", w);
        }
        cols.put("value_sources", vs);
        return cols;
    }

    private static String orDefault(String v, String d) {
        return v == null ? d : v;
    }

    static List<String> list(List<String> l) {
        return l == null ? new ArrayList<>() : l;
    }
}
