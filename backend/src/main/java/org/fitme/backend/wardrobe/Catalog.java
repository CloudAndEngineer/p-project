package org.fitme.backend.wardrobe;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * 옷 종류 · 색 60칸 · 속성 · 템플릿(렌더러 조각). 화면의 shared/model/garments.js와 같은 표다.
 * 표를 바꿀 때는 두 곳을 함께 고친다(시안 "옷장 등록 설계 규칙" 2 · 5 · 8 · 9번).
 */
public final class Catalog {

    private Catalog() {}

    public static final List<String> SEASONS = List.of("SPRING", "SUMMER", "FALL", "WINTER");
    public static final List<String> SLOT_ORDER = List.of("OUTER", "TOP", "ONEPIECE", "BOTTOM", "SHOES");

    /**
     * 옷 종류 한 줄. group: 화면 2단계 그룹(8개). formality: 격식 1~5. warmth: 보온 등급 0~5(엔진이 쓴다).
     * sourceClo: 논문 원본 clo(2018 서울대, 한국의류학회지 42(1), 표 2 평균). 보관용이며 엔진은 쓰지 않는다. 없으면 null.
     */
    public record Type(String code, String slot, String group, String label, String kind, boolean denim, boolean longPiece,
            int formality, int warmth, Double sourceClo, List<String> seasons) {}

    private static Type t(String code, String slot, String group, String label, String kind, int formality, int warmth,
            Double sourceClo, String... seasons) {
        return new Type(code, slot, group, label, kind, false, false, formality, warmth, sourceClo, List.of(seasons));
    }

    public static final Map<String, Type> TYPES = new LinkedHashMap<>();

    /** 화면 작은 종류 9개(코드 → 이름). 순서가 화면 순서다. 니트 · 후드는 따로 둔다(2026-12-19). */
    public static final Map<String, String> GROUPS = new LinkedHashMap<>();

    static {
        GROUPS.put("TEE", "티");
        GROUPS.put("SHIRT", "셔츠");
        GROUPS.put("KNIT", "니트");
        GROUPS.put("HOODIE", "후드");
        GROUPS.put("PANTS", "바지");
        GROUPS.put("SKIRT", "스커트");
        GROUPS.put("DRESS", "원피스");
        GROUPS.put("OUTER", "겉옷");
        GROUPS.put("SHOES", "신발");
    }

    // 25종(2026-12-17 결정). 보온 · 격식 · 그림 중 하나라도 다르면 종류를 나눈다.
    static {
        for (Type x : List.of(
                // TOP
                t("TEE", "TOP", "TEE", "반팔 티셔츠", "tee", 2, 0, 0.22, "SPRING", "SUMMER", "FALL"),
                t("LONGTEE", "TOP", "TEE", "긴팔 티셔츠·맨투맨", "longtee", 2, 1, 0.22, "SPRING", "FALL", "WINTER"),
                t("SHORT_SHIRT", "TOP", "SHIRT", "반팔 셔츠", "shirt", 3, 0, 0.21, "SPRING", "SUMMER", "FALL"), // 격식 3은 임시값
                t("SHIRT", "TOP", "SHIRT", "긴팔 셔츠", "shirt", 4, 1, 0.21, "SPRING", "SUMMER", "FALL"),
                t("KNIT", "TOP", "KNIT", "니트", "knit", 3, 2, 0.22, "FALL", "WINTER"), // clo 0.22는 추정
                t("HOODIE", "TOP", "HOODIE", "후드", "hoodie", 1, 2, null, "SPRING", "FALL", "WINTER"),
                // BOTTOM
                new Type("DENIM", "BOTTOM", "PANTS", "청바지", "straight", true, false, 2, 2, 0.21,
                        List.of("SPRING", "FALL", "WINTER")),
                t("SLACKS", "BOTTOM", "PANTS", "슬랙스", "straight", 4, 2, 0.21, "SPRING", "FALL", "WINTER"),
                t("COTTON", "BOTTOM", "PANTS", "면바지", "straight", 3, 2, 0.21, "SPRING", "FALL", "WINTER"), // 격식 3은 임시값
                t("TRAINING", "BOTTOM", "PANTS", "트레이닝 팬츠", "straight", 1, 2, 0.21, "SPRING", "FALL", "WINTER"), // clo는 추정
                t("SHORTS", "BOTTOM", "PANTS", "반바지", "shorts", 1, 0, null, "SUMMER"),
                t("LONG_SKIRT", "BOTTOM", "SKIRT", "긴 스커트", "skirt", 3, 2, 0.18, "SPRING", "FALL", "WINTER"),
                t("SHORT_SKIRT", "BOTTOM", "SKIRT", "짧은 스커트", "skirt", 3, 1, 0.18, "SPRING", "SUMMER", "FALL"),
                // OUTER
                t("JACKET", "OUTER", "OUTER", "자켓", "jacket", 3, 2, 0.40, "SPRING", "FALL"),
                t("CARDIGAN", "OUTER", "OUTER", "카디건", "jacket", 3, 1, 0.23, "SPRING", "FALL"),
                t("COAT", "OUTER", "OUTER", "코트", "coat", 4, 3, 0.40, "FALL", "WINTER"),
                t("PADDING", "OUTER", "OUTER", "패딩", "padding", 2, 4, 0.49, "WINTER"),
                new Type("LONG_PADDING", "OUTER", "OUTER", "롱패딩", "padding", false, true, 1, 5, 0.49, List.of("WINTER")),
                // ONEPIECE
                t("SUMMER_DRESS", "ONEPIECE", "DRESS", "여름 원피스", "dress", 3, 0, 0.34, "SUMMER"),
                t("WINTER_DRESS", "ONEPIECE", "DRESS", "겨울 원피스", "dress", 3, 2, 0.34, "FALL", "WINTER"),
                // SHOES (보온은 0. 엔진이 신발 보온을 쓰지 않는다)
                t("SNEAKERS", "SHOES", "SHOES", "스니커즈", "sneaker", 2, 0, null, "SPRING", "SUMMER", "FALL", "WINTER"),
                t("RUNNING", "SHOES", "SHOES", "러닝화", "sneaker", 1, 0, null, "SPRING", "SUMMER", "FALL", "WINTER"),
                t("LOAFERS", "SHOES", "SHOES", "로퍼·구두", "loafer", 4, 0, null, "SPRING", "FALL", "WINTER"),
                t("BOOTS", "SHOES", "SHOES", "부츠", "boots", 3, 0, null, "FALL", "WINTER"),
                t("RAIN_BOOTS", "SHOES", "SHOES", "레인부츠", "boots", 1, 0, null, "SPRING", "SUMMER", "FALL"))) {
            TYPES.put(x.code(), x);
        }
    }

    public static Type type(String code) {
        return code == null ? null : TYPES.get(code);
    }

    public static String typeLabel(String code) {
        Type x = type(code);
        return x == null ? "옷" : x.label();
    }

    /** 화면에 보이는 옷 이름: "흰색 스니커즈" */
    public static String garmentName(String colorName, String typeCode) {
        // 청바지의 기본 색(기본 청)은 종류 이름과 겹치므로 "청바지"로만 부른다(옷장 화면 garmentTitle과 같음, 2026-12-17)
        if ("DENIM".equals(typeCode) && "기본 청".equals(colorName)) return typeLabel(typeCode).split("·")[0];
        return ((colorName == null ? "" : colorName) + " " + typeLabel(typeCode).split("·")[0]).trim();
    }

    /** 보온 등급 0~5(엔진이 쓴다). 종류 표에 없는 코드만 1로 본다. 옷마다 따로 저장된 값이 있으면 그 값이 먼저다. */
    public static int defaultWarmth(String type) {
        Type x = type(type);
        return x == null ? 1 : x.warmth();
    }

    // ── 색: 기본색 12 × 밝기 5(-2~+2) = 60칸 ──
    public record Cell(String base, String baseLabel, int step, String name, String hex, boolean neutral) {}

    public static final List<Cell> PALETTE = new ArrayList<>();

    private static void base(String base, String label, Object... cells) {
        for (int i = 0; i < 5; i++) {
            PALETTE.add(new Cell(base, label, i - 2, (String) cells[i * 3], (String) cells[i * 3 + 1], (Integer) cells[i * 3 + 2] == 1));
        }
    }

    static {
        base("NEUTRAL", "무채", "검정", "#222120", 1, "진회색", "#45464A", 1, "회색", "#9A9A98", 1, "연회색", "#C9C8C4", 1, "흰색", "#F4F2EC", 1);
        base("BEIGE", "베이지", "진베이지", "#8C7556", 1, "샌드", "#A99273", 1, "베이지", "#C9B99A", 1, "연베이지", "#DCCFB6", 1, "아이보리", "#EDE6D6", 1);
        base("BROWN", "갈색", "짙은 갈색", "#3E2616", 0, "초콜릿", "#5A3A22", 0, "갈색", "#7A4E2D", 0, "카멜", "#A87648", 0, "연갈색", "#C9A27A", 0);
        base("RED", "빨강", "와인", "#5E1A24", 0, "버건디", "#8A2630", 0, "빨강", "#B5352F", 0, "연빨강", "#D9655E", 0, "코랄", "#EBA9A2", 0);
        base("PINK", "분홍", "자주", "#7A2F4F", 0, "진분홍", "#B14F74", 0, "분홍", "#E08AA6", 0, "연분홍", "#EDB4C4", 0, "베이비핑크", "#F6DCE3", 0);
        base("ORANGE", "주황", "벽돌", "#8A3F12", 0, "진주황", "#C25E1E", 0, "주황", "#E58A3A", 0, "살구", "#F0B07A", 0, "연살구", "#F7D6B8", 0);
        base("YELLOW", "노랑", "머스터드", "#8A6D14", 0, "겨자", "#C2A02A", 0, "노랑", "#E9C85A", 0, "연노랑", "#F1DC8E", 0, "크림옐로", "#F8EEC4", 0);
        base("GREEN", "초록", "짙은 초록", "#1F3D2A", 0, "진초록", "#2F5A3B", 0, "초록", "#4F7A55", 0, "연초록", "#8DB08F", 0, "연두", "#C7DCC2", 0);
        base("KHAKI", "카키", "짙은 카키", "#33331F", 0, "국방색", "#4B4A2E", 0, "카키", "#6F6A45", 0, "연카키", "#9A9470", 0, "세이지", "#C6C2A2", 0);
        base("BLUE", "파랑", "남색", "#1E2B4A", 1, "진파랑", "#2C4A86", 0, "파랑", "#3F6FC0", 0, "연파랑", "#7FA3D8", 0, "하늘색", "#A9C4E2", 0);
        base("DENIM", "데님", "진청", "#1F2D45", 0, "중청", "#33496B", 0, "기본 청", "#4E6C93", 0, "연청", "#7E98B8", 0, "아주 연청", "#B3C4D8", 0);
        base("PURPLE", "보라", "진보라", "#3A2350", 0, "짙은 보라", "#5A3B7A", 0, "보라", "#8466A8", 0, "연보라", "#B5A0CF", 0, "라벤더", "#DCD0EA", 0);
    }

    public static Cell cellByName(String name) {
        for (Cell c : PALETTE) if (c.name().equals(name)) return c;
        return null;
    }

    public static Cell cellOf(String base, Integer step) {
        if (base == null || step == null) return null;
        for (Cell c : PALETTE) if (c.base().equals(base) && c.step() == step) return c;
        return null;
    }

    public static boolean isHex(String hex) {
        return hex != null && hex.matches("^#[0-9A-Fa-f]{6}$");
    }

    public static int[] rgb(String hex) {
        String h = isHex(hex) ? hex : "#808080";
        return new int[] {Integer.parseInt(h.substring(1, 3), 16), Integer.parseInt(h.substring(3, 5), 16),
                Integer.parseInt(h.substring(5, 7), 16)};
    }

    private static double[] lab(String hex) {
        int[] c = rgb(hex);
        double[] v = new double[3];
        for (int i = 0; i < 3; i++) {
            double x = c[i] / 255.0;
            v[i] = x <= 0.04045 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4);
        }
        double X = f((v[0] * 0.4124 + v[1] * 0.3576 + v[2] * 0.1805) / 0.95047);
        double Y = f(v[0] * 0.2126 + v[1] * 0.7152 + v[2] * 0.0722);
        double Z = f((v[0] * 0.0193 + v[1] * 0.1192 + v[2] * 0.9505) / 1.08883);
        return new double[] {116 * Y - 16, 500 * (X - Y), 200 * (Y - Z)};
    }

    private static double f(double v) {
        return v > 0.008856 ? Math.cbrt(v) : 7.787 * v + 16.0 / 116;
    }

    /** 가장 가까운 칸(Lab ΔE76. 설계 규칙은 CIEDE2000 — 화면과 같은 간단한 식을 쓴다) */
    public static Cell nearestCell(String hex) {
        double[] a = lab(hex);
        Cell best = PALETTE.get(0);
        double bestD = Double.MAX_VALUE;
        for (Cell c : PALETTE) {
            double[] b = lab(c.hex());
            double d = Math.sqrt(Math.pow(a[0] - b[0], 2) + Math.pow(a[1] - b[1], 2) + Math.pow(a[2] - b[2], 2));
            if (d < bestD) {
                best = c;
                bestD = d;
            }
        }
        return best;
    }

    public static double luminance(String hex) {
        int[] c = rgb(hex);
        return (0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]) / 255.0;
    }

    // ── 속성. 첫 값이 기본 모양 ──
    public static final Map<String, List<String>> ATTRS = new LinkedHashMap<>();
    /** 화면 속성 키 → garment 컬럼 */
    public static final Map<String, String> ATTR_COLUMNS = new LinkedHashMap<>();

    // 추천 엔진(recommend/Engine.java)이 점수에 쓰는 속성만 둔다(2026-12-16). 상의 · 원피스: 넥라인 · 기장,
    // 하의: 핏 · 허리 높이(바지 기장은 점수에 쓰지 않아 묻지 않는다). 소매 · 카라 · 여밈 · 무늬 · 프린트 · 소재는 없앴다(V4 마이그레이션에서 컬럼 삭제).
    static {
        ATTRS.put("neck", List.of("ROUND", "V", "TURTLE", "BOAT"));
        ATTRS.put("length", List.of("REGULAR", "CROP", "LONG", "MINI", "KNEE", "MIDI"));
        ATTRS.put("fit", List.of("REGULAR", "SLIM", "OVER", "WIDE"));
        ATTRS.put("rise", List.of("MID", "HIGH", "LOW"));
        ATTR_COLUMNS.put("neck", "neckline");
        ATTR_COLUMNS.put("length", "length");
        ATTR_COLUMNS.put("fit", "fit");
        ATTR_COLUMNS.put("rise", "waist_rise");
    }

    private static Map<String, List<String>> spec(Object... kv) {
        Map<String, List<String>> m = new LinkedHashMap<>();
        for (int i = 0; i < kv.length; i += 2) m.put((String) kv[i], kv[i + 1] == null ? null : Arrays.asList((String[]) kv[i + 1]));
        return m;
    }

    private static String[] v(String... values) {
        return values;
    }

    private static final Map<String, Map<String, List<String>>> ATTRS_BY_TYPE = new LinkedHashMap<>();

    // 슬림 팬츠는 종류가 아니라 DENIM · SLACKS의 핏 값 SLIM이다(2026-12-17). 스커트 · 원피스 길이는 종류가 정하므로 속성에서 뺐다.
    static {
        var topBase = spec("neck", null, "length", v("REGULAR", "CROP", "LONG"));
        var pants = spec("fit", v("REGULAR", "SLIM", "WIDE"), "rise", null);
        ATTRS_BY_TYPE.put("TEE", topBase);
        ATTRS_BY_TYPE.put("LONGTEE", topBase);
        ATTRS_BY_TYPE.put("SHORT_SHIRT", spec("length", v("REGULAR", "CROP", "LONG")));
        ATTRS_BY_TYPE.put("SHIRT", spec("length", v("REGULAR", "CROP", "LONG")));
        ATTRS_BY_TYPE.put("KNIT", spec("neck", null));
        ATTRS_BY_TYPE.put("DENIM", pants);
        ATTRS_BY_TYPE.put("SLACKS", pants);
        ATTRS_BY_TYPE.put("COTTON", pants);
        ATTRS_BY_TYPE.put("TRAINING", pants);
        ATTRS_BY_TYPE.put("SHORTS", spec("fit", v("REGULAR", "WIDE"), "rise", null));
        ATTRS_BY_TYPE.put("LONG_SKIRT", spec("rise", null));
        ATTRS_BY_TYPE.put("SHORT_SKIRT", spec("rise", null));
        ATTRS_BY_TYPE.put("SUMMER_DRESS", spec("neck", null));
        ATTRS_BY_TYPE.put("WINTER_DRESS", spec("neck", null));
    }

    /** 이 종류의 속성별 고를 수 있는 값(첫 값 = 기본 모양) */
    public static Map<String, List<String>> attrsOfType(String type) {
        Map<String, List<String>> out = new LinkedHashMap<>();
        ATTRS_BY_TYPE.getOrDefault(type, Map.of()).forEach((k, values) -> out.put(k, values == null ? ATTRS.get(k) : values));
        return out;
    }

    public static boolean isAttrValue(String type, String key, Object value) {
        List<String> options = attrsOfType(type).get(key);
        return options != null && value instanceof String s && options.contains(s);
    }

    public static Map<String, String> resolvedAttrs(String type, Map<String, ?> attrs) {
        Map<String, String> out = new LinkedHashMap<>();
        attrsOfType(type).forEach((k, options) -> {
            Object v = attrs == null ? null : attrs.get(k);
            out.put(k, v instanceof String s ? s : options.get(0));
        });
        return out;
    }

    /** 치마 · 원피스 길이는 종류가 정한다(짧은 스커트 · 원피스는 무릎, 긴 스커트는 미디) */
    private static final Map<String, String> TYPE_LENGTH = Map.of("SHORT_SKIRT", "knee", "LONG_SKIRT", "midi",
            "SUMMER_DRESS", "knee", "WINTER_DRESS", "knee");

    /** 템플릿(렌더러 조각): { kind, color, denim?, long?, length? }. color2는 예전 호출과 맞추려고 받기만 한다 */
    public static Map<String, Object> templateOf(String typeCode, String colorHex, Map<String, ?> attrs, String color2) {
        Type x = type(typeCode);
        if (x == null) return null;
        Map<String, String> a = resolvedAttrs(typeCode, attrs);
        Map<String, Object> piece = new LinkedHashMap<>();
        piece.put("kind", x.kind());
        piece.put("color", colorHex);
        if (x.denim()) piece.put("denim", true);
        if (x.longPiece()) piece.put("long", true);
        if (x.slot().equals("ONEPIECE")) piece.put("length", TYPE_LENGTH.getOrDefault(typeCode, "knee"));
        if (x.slot().equals("BOTTOM")) {
            if (x.kind().equals("skirt")) piece.put("length", TYPE_LENGTH.getOrDefault(typeCode, "midi"));
            if ("WIDE".equals(a.get("fit")) && !x.kind().equals("skirt") && !x.kind().equals("shorts")) piece.put("kind", "wide");
            // 핏 SLIM인 데님 · 슬랙스는 예전 슬림 팬츠 모양(slim)으로 그린다
            if ("SLIM".equals(a.get("fit")) && x.kind().equals("straight")) piece.put("kind", "slim");
        }
        return piece;
    }

    /** 옷 목록 → 아바타 착장 { top, bottom, shoes, outer }. 원피스는 상의 · 하의 자리를 함께 차지한다(투표 후보). */
    @SuppressWarnings("unchecked")
    public static Map<String, Object> outfitOf(List<Map<String, Object>> items) {
        Map<String, Object> outfit = new LinkedHashMap<>();
        outfit.put("top", null);
        outfit.put("bottom", null);
        outfit.put("shoes", null);
        outfit.put("outer", null);
        for (Map<String, Object> g : items) {
            Map<String, Object> tpl = (Map<String, Object>) g.get("template");
            if (tpl == null) continue;
            String slot = (String) g.get("slot");
            if ("ONEPIECE".equals(slot)) {
                Map<String, Object> rest = new LinkedHashMap<>(tpl);
                Object length = rest.remove("length");
                Object sleeve = rest.remove("sleeve");
                rest.put("kind", "LONG".equals(sleeve) || "THREE_QUARTER".equals(sleeve) ? "longtee" : "tee");
                rest.put("dress", true);
                outfit.put("top", rest);
                Map<String, Object> bottom = new LinkedHashMap<>();
                bottom.put("kind", "skirt");
                bottom.put("color", tpl.get("color"));
                bottom.put("length", length);
                bottom.put("dress", true);
                if (rest.get("pattern") != null) {
                    bottom.put("pattern", rest.get("pattern"));
                    bottom.put("color2", rest.get("color2"));
                }
                outfit.put("bottom", bottom);
            } else if (slot != null) {
                outfit.put(slot.toLowerCase(), tpl);
            }
        }
        return outfit;
    }
}
