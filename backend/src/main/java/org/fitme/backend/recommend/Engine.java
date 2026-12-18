package org.fitme.backend.recommend;

import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.fitme.backend.common.Kst;
import org.fitme.backend.wardrobe.Catalog;
import org.fitme.backend.weather.WeatherService;

/**
 * 코디 추천 규칙 엔진(recommendation.md 2장). 가짜 API(mockGarments.js recommendForSession)와 같은 규칙을 서버로 옮겼다:
 * 경우 A · B · C와 기온 구간표(2-1), 빼기 X1~X5(5-1), 점수 P1~P4 근사(P5 새 옷 점수는 2026-12-17에 뺌)(5-2 · 5-3),
 * 서로 2자리 이상 다른 최대 3개(5-4), 챙기세요(2-1), 이번엔 빼기(2-2). 후보는 내 옷만(9-1). 점수 값은 예시값이다.
 * 옷은 화면 모양(GarmentStore.view)의 Map으로 받는다.
 */
public final class Engine {

    private Engine() {}

    record Situation(String label, int formality, String chip, String line) {}

    static final Map<String, Situation> SITUATION = Map.of(
            "DAILY", new Situation("일상", 2, "편하게", "편하게 입기 좋은 옷으로"),
            "DATE", new Situation("데이트·소개팅", 3, "깔끔하게", "깔끔해 보이는 조합으로"),
            "PRESENTATION_INTERVIEW", new Situation("발표·면접", 4, "단정하게", "셔츠 · 슬랙스처럼 단정한 옷으로"),
            "TRAVEL_FESTIVAL", new Situation("여행·축제", 1, "편한 차림", "오래 걸어도 편한 옷으로"),
            "EXERCISE", new Situation("운동", 1, "움직이기 편하게", "움직이기 편한 옷으로"),
            "CEREMONY", new Situation("하객·행사", 4, "단정하게", "단정한 자리에 맞는 옷으로"));

    static final Map<String, String> SITUATION_AVOID = Map.of(
            "PRESENTATION_INTERVIEW", "반바지 · 후드 · 러닝화",
            "CEREMONY", "흰색 옷 · 찢어진 청바지",
            "DATE", "큰 로고 · 신경 안 쓴 차림");

    /** 상황별 추천 아이템 종류(3-3). 맞는 옷마다 +2, 최대 +4 */
    static final Map<String, Set<String>> SITUATION_PICK = Map.of(
            "DAILY", Set.of("TEE", "SHIRT"),
            "DATE", Set.of("KNIT", "SHIRT", "SLACKS", "LOAFERS", "LONG_SKIRT", "SHORT_SKIRT"),
            "PRESENTATION_INTERVIEW", Set.of("SHIRT", "SLACKS", "JACKET", "LOAFERS"),
            "TRAVEL_FESTIVAL", Set.of("SHIRT", "CARDIGAN", "TEE", "HOODIE", "SNEAKERS", "DENIM", "COAT"),
            "EXERCISE", Set.of("TRAINING", "SHORTS", "RUNNING"),
            "CEREMONY", Set.of("SHIRT", "SLACKS", "LONG_SKIRT", "LOAFERS"));

    /** 상황별 피할 아이템 종류(3-3). 맞는 옷마다 −5. 일상의 격식 4 이상은 종류가 아니라 격식으로 본다. 빼기(X2 · X3)로 이미 빠진 옷은 여기까지 오지 않는다 */
    static final Map<String, Set<String>> SITUATION_SKIP = Map.of(
            "PRESENTATION_INTERVIEW", Set.of("TRAINING", "LONG_PADDING"),
            "EXERCISE", Set.of("DENIM", "SHIRT", "LOAFERS"),
            "CEREMONY", Set.of("LONG_PADDING"));

    static boolean picksSituation(String situation, Map<String, Object> g) {
        return SITUATION_PICK.getOrDefault(situation, Set.of()).contains(s(g, "type"));
    }

    static boolean skipsSituation(String situation, Map<String, Object> g) {
        if ("DAILY".equals(situation)) return formality(g) >= 4;
        return SITUATION_SKIP.getOrDefault(situation, Set.of()).contains(s(g, "type"));
    }

    /** P2 상황 점수(만점 25): 격식 차 −5/단계, 추천 옷 +2(최대 +4), 피할 옷 −5 */
    static double situationScore(String situation, Situation sit, List<Map<String, Object>> items) {
        double formal = items.stream().mapToInt(Engine::formality).sum() / (double) items.size();
        long picks = items.stream().filter(g -> picksSituation(situation, g)).count();
        long skips = items.stream().filter(g -> skipsSituation(situation, g)).count();
        return Math.max(0, Math.min(25, 25 - 5 * Math.abs(formal - sit.formality()) + Math.min(4, 2 * picks) - 5 * skips));
    }

    static final Map<String, String> CHIP_LABEL = Map.ofEntries(
            Map.entry("HEAD:SMALLER", "머리 크기 작아 보이게"), Map.entry("SHOULDER:WIDER", "어깨 넓어 보이게"),
            Map.entry("SHOULDER:NARROWER", "어깨 좁아 보이게"), Map.entry("ARM:SLIMMER", "팔뚝 가늘어 보이게"),
            Map.entry("WAIST:COVER_BELLY", "배 주변이 덜 부각되게"),
            Map.entry("LOWER:SLIMMER", "하체 가늘어 보이게"), Map.entry("LOWER:VOLUME", "하체 볼륨 있어 보이게"),
            Map.entry("CALF:SLIMMER", "종아리 가늘어 보이게"), Map.entry("LEGS:LONGER", "키·다리 길어 보이게"),
            Map.entry("BUILD:BIGGER", "체격 있어 보이게"), Map.entry("BUILD:SLIMMER", "체격 슬림해 보이게"));

    /** 점수에 쓰지 않는 칩. 팔뚝은 소매 길이 · 폭을 몰라 화면의 스타일 팁으로만 알린다(5-3) */
    static final Set<String> TIP_ONLY = Set.of("ARM:SLIMMER");

    /** 없앤 칩. 예전에 저장한 선택이 와도 오류를 내지 않고 무시한다(허리끈을 몰라 뺌, 5-3) */
    public static boolean retiredChip(Object part, Object direction) {
        return "WAIST:WAISTLINE".equals(part + ":" + direction);
    }

    public static boolean knownChip(Object part, Object direction) {
        return CHIP_LABEL.containsKey(part + ":" + direction);
    }

    public static boolean knownSituation(String code) {
        return SITUATION.containsKey(code);
    }

    static final Set<String> WHITE_NAMES = Set.of("화이트", "흰색", "아이보리", "크림", "연회색");

    /** 치마 종류(짧은 · 긴). 옛 SKIRT 한 종류는 2026-12-17에 둘로 나뉘었다 */
    static final Set<String> SKIRTS = Set.of("SHORT_SKIRT", "LONG_SKIRT");

    // ── 옷 값 읽기 ──
    static long id(Map<String, Object> g) {
        return ((Number) g.get("garmentId")).longValue();
    }

    static String s(Map<String, Object> g, String key) {
        return g == null ? null : (String) g.get(key);
    }

    @SuppressWarnings("unchecked")
    static String attr(Map<String, Object> g, String key) {
        if (g == null || !(g.get("attrs") instanceof Map<?, ?> a)) return null;
        return (String) ((Map<String, Object>) a).get(key);
    }

    static int warmth(Map<String, Object> g) {
        return g.get("warmth") instanceof Number n ? n.intValue() : Catalog.defaultWarmth(s(g, "type"));
    }

    static int formality(Map<String, Object> g) {
        return g.get("formality") instanceof Number n ? n.intValue() : 3;
    }

    static boolean neutral(Map<String, Object> g) {
        return Boolean.TRUE.equals(g.get("colorNeutral"));
    }

    static boolean isWhite(Map<String, Object> g) {
        return WHITE_NAMES.contains(s(g, "colorName")) || Catalog.luminance(s(g, "colorHex")) > 0.85;
    }

    static boolean isDark(Map<String, Object> g) {
        return Catalog.luminance(s(g, "colorHex")) < 0.25;
    }

    static String name(Map<String, Object> g) {
        return Catalog.garmentName(s(g, "colorName"), s(g, "type"));
    }

    @SuppressWarnings("unchecked")
    static boolean isNew(Map<String, Object> g, long now) {
        if (g.get("candidate") instanceof Map<?, ?> c && "BOUGHT".equals(((Map<String, Object>) c).get("decision"))) return true;
        return g.get("registeredAt") instanceof String t && now - Instant.parse(t).toEpochMilli() < 7L * 86_400_000;
    }

    /** "○○을/를" */
    static String objectParticle(String word) {
        if (word.isEmpty()) return "를";
        int code = word.charAt(word.length() - 1) - 0xAC00;
        return code >= 0 && code <= 11171 && code % 28 != 0 ? "을" : "를";
    }

    /** 기온 구간표(2-1). top = 상의 보온 목표, outer = 겉옷 보온 목표, need = 겉옷 필요 */
    record Band(String label, String chip, int top, Integer outer, String need) {}

    static Band bandOf(double avg) {
        if (avg >= 23) return new Band("반팔 · 얇은 소재, 겉옷 없이", "얇게", 0, null, "none");
        if (avg >= 17) return new Band("긴팔 한 겹, 얇은 겉옷은 골라서", "긴팔 한 겹", 1, 2, "optional");
        if (avg >= 10) return new Band("긴팔 + 가벼운 겉옷", "가벼운 겉옷", 1, 2, "required");
        if (avg >= 4) return new Band("니트 + 코트 · 두꺼운 재킷", "코트 · 니트", 2, 3, "required");
        return new Band("패딩 · 두꺼운 코트 + 보온 이너", "두꺼운 겉옷", 2, 4, "required");
    }

    /** 착장 하나: 자리별 옷 */
    static final class Fit {
        Map<String, Object> top, bottom, onepiece, outer, shoes;

        List<Map<String, Object>> items() {
            List<Map<String, Object>> l = new ArrayList<>();
            for (Map<String, Object> g : java.util.Arrays.asList(outer, top, onepiece, bottom, shoes)) if (g != null) l.add(g);
            return l;
        }
    }

    record ChipResult(List<String> plus, int minus) {}

    /** 체형 기본 규칙 문구 {맞음 → 추천, 피함}. 근거: 패션 매체 · 민간 골격진단(B안 내부 결정, avatar.md·recommendation.md 5-3) */
    static final Map<String, String[]> BODY_RULE = Map.of(
            "STRAIGHT", new String[]{"스트레이트 체형 → 정핏 하의", "스트레이트 체형 → 오버핏 피함"},
            "WAVE", new String[]{"웨이브 체형 → 적당히 슬림한 하의", "웨이브 체형 → 지나친 오버핏 피함"},
            "NATURAL", new String[]{"내추럴 체형 → 여유 있는 하의", "내추럴 체형 → 딱 붙는 슬림 하의 피함"});

    /** 체형 기본 ±2. 확인된 체형(boneType)과 하의 핏이 맞으면 +2, 피할 핏이면 −2, 그 밖이면 0 */
    static int bodyDefault(String boneType, Map<String, Object> bottom) {
        if (boneType == null || !BODY_RULE.containsKey(boneType)) return 0;
        String fit = attr(bottom, "fit");
        if (fit == null) return 0;
        return switch (boneType) {
            case "STRAIGHT" -> "REGULAR".equals(fit) ? 2 : "WIDE".equals(fit) ? -2 : 0;
            case "WAVE" -> "SLIM".equals(fit) ? 2 : "WIDE".equals(fit) ? -2 : 0;
            case "NATURAL" -> "WIDE".equals(fit) ? 2 : "SLIM".equals(fit) ? -2 : 0;
            default -> 0;
        };
    }

    /** ② 칩 규칙 일부(5-3 근사). 속성이 없는 옷은 건너뛴다. 맞으면 +3, 피하기면 −3 */
    static ChipResult chipRules(String chip, Fit f, String buildLevel, String boneType) {
        List<String> plus = new ArrayList<>();
        int minus = 0;
        Map<String, Object> top = f.top != null ? f.top : f.onepiece;
        switch (chip) {
            case "LEGS:LONGER" -> {
                if ("HIGH".equals(attr(f.bottom, "rise"))) plus.add("허리선이 높은 하의");
                if ("LOW".equals(attr(f.bottom, "rise"))) minus++;
                Map<String, Object> lower = f.bottom != null ? f.bottom : f.onepiece;
                if (lower != null && f.shoes != null
                        && (Objects.equals(s(lower, "colorName"), s(f.shoes, "colorName")) || (isDark(lower) && isDark(f.shoes))))
                    plus.add("바지와 신발 색을 이어서");
            }
            case "WAIST:COVER_BELLY", "BUILD:SLIMMER" -> {
                if (top != null && isDark(top)) plus.add("어두운 색 상의");
                if ("V".equals(attr(top, "neck"))) plus.add("V넥 상의");
                if (chip.equals("BUILD:SLIMMER") && "ROUND".equals(attr(top, "neck"))) minus++;
                if (chip.equals("BUILD:SLIMMER") && ("VOLUME".equals(buildLevel) || "MUSCULAR".equals(buildLevel))
                        && "WIDE".equals(attr(f.bottom, "fit"))) minus++;
            }
            case "HEAD:SMALLER" -> {
                if ("V".equals(attr(top, "neck"))) plus.add("V넥 상의");
                if ("TURTLE".equals(attr(top, "neck"))) minus++;
            }
            case "SHOULDER:WIDER" -> {
                if ("BOAT".equals(attr(top, "neck"))) plus.add("보트넥");
                if ("JACKET".equals(s(f.outer, "type"))) plus.add("재킷");
            }
            case "SHOULDER:NARROWER" -> {
                if ("BOAT".equals(attr(top, "neck"))) minus++;
                if ("JACKET".equals(s(f.outer, "type"))) plus.add("재킷");
            }
            case "LOWER:SLIMMER" -> {
                if ("HIGH".equals(attr(f.bottom, "rise"))) plus.add("하이웨이스트 하의");
                if ("LONG".equals(attr(top, "length")) && "WIDE".equals(attr(f.bottom, "fit"))) minus++;
            }
            case "LOWER:VOLUME" -> {
                if (SKIRTS.contains(s(f.bottom, "type")) || "WIDE".equals(attr(f.bottom, "fit"))) plus.add("볼륨 있는 하의");
                if ("SLIM".equals(attr(f.bottom, "fit"))) minus++;
                if ("BOOTS".equals(s(f.shoes, "type"))) plus.add("부츠 레이어드");
            }
            case "CALF:SLIMMER" -> {
                if ("BOOTS".equals(s(f.shoes, "type"))) plus.add("부츠");
            }
            case "BUILD:BIGGER" -> {
                if (f.outer != null && f.top != null) plus.add("레이어드로 부피를 더해");
                String lowerFit = attr(f.bottom, "fit");
                if ("STRAIGHT".equals(boneType) && "REGULAR".equals(lowerFit)) plus.add("정핏 실루엣");
                if ("WAVE".equals(boneType) && "SLIM".equals(lowerFit)) plus.add("슬림 실루엣");
                if ("NATURAL".equals(boneType) && "WIDE".equals(lowerFit)) plus.add("여유 있는 실루엣");
                if ("SLIM".equals(buildLevel) && "WIDE".equals(lowerFit)) plus.add("하의에 볼륨을 더해");
                if (bodyDefault(boneType, f.bottom) < 0) minus++; // 체형에 안 맞는 핏
            }
            default -> {
            }
        }
        return new ChipResult(plus, minus);
    }

    record ColorResult(int score, String chip, String line) {}

    static ColorResult colorOf(List<Map<String, Object>> items) {
        List<Map<String, Object>> accents = items.stream().filter(g -> !neutral(g)).toList();
        int score = switch (accents.size()) {
            case 0 -> 14;
            case 1 -> 17;
            case 2 -> 10;
            default -> 4;
        };
        String chip = accents.isEmpty() ? "무채색끼리" : accents.size() == 1 ? s(accents.get(0), "colorName") + " 포인트 하나" : "색 조합";
        String line = accents.isEmpty() ? "무채색끼리 맞춰 차분하게"
                : accents.size() == 1 ? s(accents.get(0), "colorName") + " 하나만 포인트로"
                : accents.stream().map(g -> s(g, "colorName")).collect(Collectors.joining(" · ")) + "을 함께";
        return new ColorResult(score, chip, line);
    }

    record Scored(List<Map<String, Object>> items, double score, double p2, int p3, ColorResult color,
            List<Map.Entry<String, List<String>>> chipHits, Map<String, Object> fresh, String bodyHit) {}

    record Dropped(Map<String, Object> g, String reason, int order) {}

    record Ctx(Map<String, Object> w, char wcase, Band band, int layers, boolean rainDay, boolean heavyRain, String situation,
            List<String> chips, List<Map<String, Object>> owned, long now, Integer heightCm, String buildLevel, String boneType) {}

    record Run(List<Scored> chosen, List<Dropped> dropped, boolean noOuter, boolean rainBootsWorn, Situation sit) {}

    /** 빼기 → 조합 → 점수 → 2자리 이상 다른 3개(recommendation.md 2장) */
    static Run run(Ctx ctx, List<Long> excludedIds) {
        Set<Long> excluded = new HashSet<>(excludedIds);
        List<Dropped> dropped = new ArrayList<>();
        Double avgBox = WeatherRules.dayAverage(ctx.w());
        double avg = avgBox == null ? 0 : avgBox;
        boolean cold = ctx.wcase() == 'C' ? ctx.layers() == 3 : avg < 4;
        Set<String> interviewBad = Set.of("SHORTS", "HOODIE", "RUNNING", "RAIN_BOOTS");
        Set<String> ceremonyBad = Set.of("SHORTS", "RUNNING", "RAIN_BOOTS");
        List<Map<String, Object>> pool = new ArrayList<>();
        for (Map<String, Object> g : ctx.owned()) {
            if (excluded.contains(id(g))) continue;
            String slot = s(g, "slot"), type = s(g, "type");
            if (ctx.rainDay() && "SHOES".equals(slot) && isWhite(g)) dropped.add(new Dropped(g, "비·눈 날이라 흰 신발은 젖기 쉬워요", 0)); // X1
            else if (cold && "SHORTS".equals(type)) dropped.add(new Dropped(g, "추운 날이라 반바지는 빼요", 0)); // X4
            else if (ctx.wcase() != 'C' && avg >= 23 && "OUTER".equals(slot) && warmth(g) >= 3)
                dropped.add(new Dropped(g, "더운 날이라 두꺼운 겉옷은 빼요", 0)); // X5
            else if ("PRESENTATION_INTERVIEW".equals(ctx.situation()) && interviewBad.contains(type))
                dropped.add(new Dropped(g, "발표·면접 자리에 맞지 않아요", 1)); // X2
            else if ("CEREMONY".equals(ctx.situation())
                    && (ceremonyBad.contains(type) || (("TOP".equals(slot) || "ONEPIECE".equals(slot)) && isWhite(g))))
                dropped.add(new Dropped(g, isWhite(g) ? "하객 자리에서는 흰색 옷을 피해요" : "하객·행사 자리에 맞지 않아요", 1)); // X3
            else pool.add(g);
        }
        Function<String, List<Map<String, Object>>> of = slot -> pool.stream().filter(g -> slot.equals(s(g, "slot"))).toList();
        List<Map<String, Object>> outers = of.apply("OUTER");
        // 큰비이고 레인부츠가 있으면 신긴다(2-1)
        List<Map<String, Object>> rainBoots = ctx.heavyRain()
                ? of.apply("SHOES").stream().filter(g -> "RAIN_BOOTS".equals(s(g, "type"))).toList() : List.of();
        List<Map<String, Object>> shoes = rainBoots.isEmpty() ? of.apply("SHOES") : rainBoots;
        // 겉옷: 구간표의 필요 여부. 꼭 필요한데 옷장에 없으면 겉옷 없이(모자란 정보로 알린다)
        String need = ctx.wcase() == 'C' ? (ctx.layers() == 1 ? "none" : "required") : ctx.band().need();
        List<Map<String, Object>> outerOptions = new ArrayList<>();
        if (need.equals("none")) outerOptions.add(null);
        else if (need.equals("optional")) {
            outerOptions.add(null);
            outers.stream().filter(g -> warmth(g) <= 2).forEach(outerOptions::add);
        } else outerOptions.addAll(outers);
        boolean noOuter = need.equals("required") && outers.isEmpty();
        if (outerOptions.isEmpty()) outerOptions.add(null);

        List<Fit> combos = new ArrayList<>();
        List<Fit> bases = new ArrayList<>();
        for (Map<String, Object> top : of.apply("TOP")) for (Map<String, Object> bottom : of.apply("BOTTOM")) {
            Fit f = new Fit();
            f.top = top;
            f.bottom = bottom;
            bases.add(f);
        }
        for (Map<String, Object> op : of.apply("ONEPIECE")) {
            Fit f = new Fit();
            f.onepiece = op;
            bases.add(f);
        }
        for (Fit b : bases) for (Map<String, Object> outer : outerOptions) for (Map<String, Object> sh : shoes) {
            Fit f = new Fit();
            f.top = b.top;
            f.bottom = b.bottom;
            f.onepiece = b.onepiece;
            f.outer = outer;
            f.shoes = sh;
            combos.add(f);
        }

        Situation sit = SITUATION.getOrDefault(ctx.situation(), SITUATION.get("DAILY"));
        boolean diurnal = ctx.wcase() != 'C' && WeatherRules.numOr(ctx.w(), "maxC", 0) - WeatherRules.numOr(ctx.w(), "minC", 0) >= 10;
        List<Scored> scored = new ArrayList<>();
        for (Fit f : combos) {
            List<Map<String, Object>> items = f.items();
            // P1 날씨 25
            double p1 = 20;
            if (ctx.wcase() != 'C') {
                Map<String, Object> top = f.top != null ? f.top : f.onepiece;
                p1 = 25 - 5 * Math.abs(warmth(top) - ctx.band().top())
                        - (f.outer != null && ctx.band().outer() != null ? 4 * Math.abs(warmth(f.outer) - ctx.band().outer()) : 0);
                if (diurnal && f.outer != null) p1 += 3; // 일교차 10° 이상: 벗기 쉬운 겉옷
                if ("LONG_PADDING".equals(s(f.outer, "type")) && avg >= 4) p1 -= 6;
                if (ctx.heavyRain() && "WIDE".equals(attr(f.bottom, "fit"))) p1 -= 5;
                if (ctx.heavyRain() && "RAIN_BOOTS".equals(s(f.shoes, "type"))) p1 += 2;
                p1 = Math.max(0, Math.min(25, p1));
            }
            // P2 상황 25
            double p2 = situationScore(ctx.situation(), sit, items);
            // P3 색 17
            ColorResult color = colorOf(items);
            // P4 몸 보완 20
            double p4 = 14;
            List<Map.Entry<String, List<String>>> chipHits = new ArrayList<>();
            if (!ctx.chips().isEmpty()) {
                p4 = 10;
                for (String c : ctx.chips()) {
                    ChipResult r = chipRules(c, f, ctx.buildLevel(), ctx.boneType());
                    p4 += 3 * r.plus().size() - 3 * r.minus();
                    if (!r.plus().isEmpty()) chipHits.add(Map.entry(c, r.plus()));
                }
            }
            // 체형 기본 규칙(B안, 내부 결정 2026-12-17): 확인된 체형이면 하의 핏에 ±2. 점수에 쓰는 보완 칩을 하나라도 고르면 칩이 이기고 이 규칙은 건너뛴다
            String bodyHit = null;
            if (ctx.chips().isEmpty()) {
                int d = bodyDefault(ctx.boneType(), f.bottom);
                if (d != 0) {
                    p4 += d;
                    bodyHit = BODY_RULE.get(ctx.boneType())[d > 0 ? 0 : 1];
                }
            }
            p4 = Math.max(0, Math.min(20, p4));
            // 새로 넣은 옷은 점수에 넣지 않는다(2026-12-17). 설명 줄("새로 넣은 …")에만 쓴다
            Map<String, Object> fresh = items.stream().filter(g -> isNew(g, ctx.now())).findFirst().orElse(null);
            scored.add(new Scored(items, p1 + p2 + color.score() + p4, p2, color.score(), color, chipHits, fresh, bodyHit));
        }
        scored.sort(Comparator.comparingDouble((Scored x) -> -x.score())
                .thenComparingDouble(x -> -x.p2())
                .thenComparingInt(x -> -x.p3())
                .thenComparing(Engine::idsKey, (a, b) -> {
                    for (int i = 0; i < a.length; i++) if (a[i] != b[i]) return Long.compare(a[i], b[i]);
                    return 0;
                }));
        // 서로 2자리 이상 다른 것만 3개(5-4). 1~2개면 있는 만큼
        List<Scored> chosen = new ArrayList<>();
        for (Scored x : scored) {
            if (chosen.size() >= 3) break;
            if (chosen.stream().allMatch(c -> diff(c, x) >= 2)) chosen.add(x);
        }
        return new Run(chosen, dropped, noOuter, !rainBoots.isEmpty(), sit);
    }


    static long[] idsKey(Scored x) {
        long[] k = new long[Catalog.SLOT_ORDER.size()];
        for (int i = 0; i < k.length; i++) {
            String slot = Catalog.SLOT_ORDER.get(i);
            k[i] = x.items().stream().filter(g -> slot.equals(s(g, "slot"))).mapToLong(Engine::id).findFirst().orElse(0);
        }
        return k;
    }

    static int diff(Scored a, Scored b) {
        long[] x = idsKey(a), y = idsKey(b);
        int d = 0;
        for (int i = 0; i < x.length; i++) if (x[i] != y[i]) d++;
        return d;
    }

    /**
     * 결과: { fits, notes, carry, avoid, excluded, dropOk, rainBootsWorn, weather } (가짜 API와 같은 모양).
     * w: GET /api/weather와 같은 모양(없으면 경우 C). excludedIds: 이번엔 뺀 옷(최대 2벌).
     */
    public static Map<String, Object> recommend(String situationCode, LocalDate targetDate, List<Map<String, Object>> concernChips,
            List<Map<String, Object>> owned, Map<String, Object> w, List<Long> excludedIds, String boneType) {
        return recommend(situationCode, targetDate, concernChips, owned, w, excludedIds, boneType, null);
    }

    public static Map<String, Object> recommend(String situationCode, LocalDate targetDate, List<Map<String, Object>> concernChips,
            List<Map<String, Object>> owned, Map<String, Object> w, List<Long> excludedIds, String boneType, Integer heightCm) {
        return recommend(situationCode, targetDate, concernChips, owned, w, excludedIds, boneType, heightCm, null);
    }

    public static Map<String, Object> recommend(String situationCode, LocalDate targetDate, List<Map<String, Object>> concernChips,
            List<Map<String, Object>> owned, Map<String, Object> w, List<Long> excludedIds, String boneType, Integer heightCm, String buildLevel) {
        long now = System.currentTimeMillis();
        char wcase = WeatherRules.weatherCase(w);
        int month = targetDate != null ? targetDate.getMonthValue() : Kst.today().getMonthValue();
        Map<String, Object> sw = w != null && "SEASON".equals(w.get("source")) ? w : WeatherService.season(month);
        String season = (String) sw.get("season");
        int layers = ((Number) sw.get("layers")).intValue();
        Double avgBox = WeatherRules.dayAverage(w);
        double avg = avgBox == null ? 0 : avgBox;
        Band band = wcase == 'C' ? null : bandOf(avg);
        String situation = SITUATION.containsKey(situationCode) ? situationCode : "DAILY";
        List<String> chips = new ArrayList<>();
        if (concernChips != null) for (Map<String, Object> c : concernChips) {
            String key = c.get("part") + ":" + c.get("direction");
            if (CHIP_LABEL.containsKey(key) && !TIP_ONLY.contains(key)) chips.add(key);
        }
        Ctx ctx = new Ctx(w, wcase, band, layers, WeatherRules.isRainDay(w), WeatherRules.isHeavyRain(w), situation, chips, owned, now, heightCm, buildLevel, boneType);
        Run run = run(ctx, excludedIds);
        Situation sit = run.sit();

        // 근거 칩 3개(날씨 · 상황 · 보완 또는 색)와 [왜 이 코디예요?] 줄. 숫자 점수는 넣지 않는다.
        String weatherChip = wcase == 'C' ? season + " · " + layers + "단 겹쳐 입기"
                : ctx.rainDay() ? WeatherRules.rainText(w) + " 대비" : Math.round(avg) + "° · " + band.chip();
        String weatherLine;
        if (wcase == 'C') {
            weatherLine = month + "월 " + season + " → " + layers + "단 겹쳐 입기";
        } else {
            List<String> lines = new ArrayList<>();
            double gap = WeatherRules.numOr(w, "maxC", 0) - WeatherRules.numOr(w, "minC", 0);
            lines.add((wcase == 'B' ? "평년 " : "") + "하루 평균 " + Math.round(avg) + "° → " + band.label()
                    + (gap >= 10 ? " · 일교차가 커서 벗기 쉬운 겉옷" : ""));
            if (ctx.rainDay()) lines.add(WeatherRules.rainText(w) + " → 흰 신발 · 스웨이드는 빼고 골랐어요");
            if (run.rainBootsWorn()) lines.add("큰비라 내 레인부츠를 신겼어요");
            weatherLine = String.join(" · ", lines);
        }

        List<Map<String, Object>> fits = new ArrayList<>();
        for (int i = 0; i < run.chosen().size(); i++) {
            Scored x = run.chosen().get(i);
            List<Map<String, Object>> why = new ArrayList<>();
            why.add(Map.of("kind", "날씨", "text", weatherLine));
            why.add(Map.of("kind", "상황", "text", sit.label() + " → " + sit.line()));
            for (Map.Entry<String, List<String>> h : x.chipHits())
                why.add(Map.of("kind", "보완", "text", CHIP_LABEL.get(h.getKey()) + " → " + String.join(" · ", h.getValue())));
            if (x.bodyHit() != null) why.add(Map.of("kind", "체형", "text", x.bodyHit()));
            why.add(Map.of("kind", "색", "text", x.color().line()));
            String freshName = x.fresh() == null ? null : name(x.fresh());
            why.add(Map.of("kind", "옷장", "text", freshName != null ? "새로 넣은 " + freshName + objectParticle(freshName) + " 넣었어요"
                    : "내 옷 " + owned.size() + "벌 중에서 골랐어요"));
            List<Map<String, Object>> items = x.items().stream()
                    .sorted(Comparator.comparingInt(g -> Catalog.SLOT_ORDER.indexOf(s(g, "slot"))))
                    .map(g -> {
                        Map<String, Object> v = new LinkedHashMap<>(g);
                        v.put("name", name(g));
                        return v;
                    }).toList();
            Map<String, Object> fit = new LinkedHashMap<>();
            fit.put("fitId", "F" + (i + 1));
            fit.put("rank", i + 1);
            fit.put("items", items);
            fit.put("reasons", List.of(weatherChip, sit.label() + " · " + sit.chip(),
                    x.chipHits().isEmpty() ? x.color().chip() : CHIP_LABEL.get(x.chipHits().get(0).getKey())));
            fit.put("why", why);
            fit.put("score", x.score());
            fits.add(fit);
        }

        // 모자란 정보는 숨기지 않는다(result-sharing.md 2장)
        List<String> notes = new ArrayList<>();
        if (wcase == 'C') notes.add("지역이 없어 계절 기준으로 골랐어요");
        if (!chips.isEmpty() && (boneType == null || "UNKNOWN".equals(boneType))) notes.add("체형을 몰라 공통 규칙으로 골랐어요");
        if (run.noOuter()) notes.add("옷장에 겉옷이 없어 겉옷 없이 골랐어요");

        // 챙기세요(2-1): 우산 · 장화(A) · 목도리 · 장갑(A · B). 경우 C는 카드 없음. 최대 3개
        List<Map<String, Object>> carry = new ArrayList<>();
        if (wcase != 'C') {
            double min = WeatherRules.numOr(w, "minC", 0);
            String minText = (wcase == 'B' ? "평년 " : "") + "최저 " + WeatherRules.fmt(w.get("minC")) + "°";
            if (WeatherRules.needsUmbrella(w)) carry.add(Map.of("code", "UMBRELLA", "label", "우산", "condition", WeatherRules.rainText(w)));
            if (ctx.heavyRain() && !run.rainBootsWorn())
                carry.add(Map.of("code", "RAIN_BOOTS", "label", "장화", "condition", WeatherRules.rainText(w) + " · 큰비"));
            if (min <= 5) carry.add(Map.of("code", "SCARF", "label", "목도리", "condition", minText));
            if (min <= 0) carry.add(Map.of("code", "GLOVES", "label", "장갑", "condition", minText));
        }

        // 피하는 게 좋아요(5-1): 이번에 뺀 내 옷(날씨 → 상황 순) + 상황 피할 차림. 최대 3개
        Map<String, Object> best = fits.isEmpty() ? null : fits.get(0);
        Set<Long> seen = new HashSet<>();
        List<Map<String, Object>> avoid = new ArrayList<>();
        run.dropped().stream().sorted(Comparator.comparingInt(Dropped::order)).forEach(d -> {
            if (!seen.add(id(d.g()))) return;
            Map<String, Object> a = new LinkedHashMap<>();
            a.put("garmentId", id(d.g()));
            a.put("label", name(d.g()));
            a.put("reason", d.reason());
            a.put("instead", insteadOf(best, s(d.g(), "slot")));
            avoid.add(a);
        });
        if (SITUATION_AVOID.containsKey(situation) && run.dropped().stream().noneMatch(d -> d.order() == 1)) {
            Map<String, Object> a = new LinkedHashMap<>();
            a.put("garmentId", null);
            a.put("label", SITUATION_AVOID.get(situation));
            a.put("reason", sit.label() + " 자리에서는 피하는 게 좋아요");
            a.put("instead", null);
            avoid.add(a);
        }

        // 이번엔 빼기 미리 계산(2-2): 이 옷을 빼도 3개 이상 남는지. 2벌을 이미 뺐으면 계산하지 않는다.
        Map<String, Object> dropOk = new LinkedHashMap<>();
        if (excludedIds.size() < 2) {
            Set<Long> shown = new LinkedHashSet<>();
            for (Map<String, Object> f : fits) for (Map<String, Object> g : items(f)) shown.add(id(g));
            for (Long gid : shown) {
                List<Long> more = new ArrayList<>(excludedIds);
                more.add(gid);
                dropOk.put(String.valueOf(gid), run(ctx, more).chosen().size() >= 3);
            }
        }
        Map<Long, Map<String, Object>> byId = new HashMap<>();
        owned.forEach(g -> byId.put(id(g), g));
        List<Map<String, Object>> excluded = excludedIds.stream().map(byId::get).filter(Objects::nonNull)
                .map(g -> Map.<String, Object>of("garmentId", id(g), "slot", s(g, "slot"), "name", name(g))).toList();

        Map<String, Object> weather = null;
        if (w != null) {
            weather = new LinkedHashMap<>();
            weather.put("source", w.get("source"));
            for (String k : List.of("minC", "maxC", "precipitationProbability", "precipitationMm", "snowfallCm")) weather.put(k, w.get(k));
            weather.put("season", season);
            weather.put("layers", layers);
        }

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("fits", fits);
        out.put("notes", notes);
        out.put("carry", new ArrayList<>(carry.subList(0, Math.min(3, carry.size()))));
        out.put("avoid", new ArrayList<>(avoid.subList(0, Math.min(3, avoid.size()))));
        out.put("excluded", excluded);
        out.put("dropOk", dropOk);
        out.put("rainBootsWorn", run.rainBootsWorn());
        out.put("weather", weather);
        return out;
    }

    @SuppressWarnings("unchecked")
    static List<Map<String, Object>> items(Map<String, Object> fit) {
        return (List<Map<String, Object>>) fit.get("items");
    }

    static String insteadOf(Map<String, Object> best, String slot) {
        if (best == null) return null;
        return items(best).stream().filter(g -> Objects.equals(slot, s(g, "slot"))).map(g -> (String) g.get("name")).findFirst().orElse(null);
    }

    // ── 구매 고민(recommendation.md 9-4 제안) ──
    static final Map<String, String> SEASON_LABEL = Map.of("SPRING", "봄", "SUMMER", "여름", "FALL", "가을", "WINTER", "겨울");

    @SuppressWarnings("unchecked")
    static List<String> seasons(Map<String, Object> g) {
        return g.get("seasons") instanceof List<?> l ? (List<String>) l : List.of();
    }

    record Ranked(List<Map<String, Object>> items, double score) {}

    /**
     * 후보를 자리에 고정하고 나머지는 내 옷만으로 조합한다. 후보에는 계절 거르기를 하지 않고, 나머지 옷은 후보의
     * 계절 · 격식(±1)으로 거른다. 맞는 내 옷이 없는 자리는 missingSlots로 알린다. 같은 종류 + 같은 색 이름이면 "비슷한 옷".
     */
    public static Map<String, Object> forCandidate(Map<String, Object> cand, List<Map<String, Object>> owned) {
        String cslot = s(cand, "slot");
        List<String> slots = "OUTER".equals(cslot) ? List.of("OUTER", "TOP", "BOTTOM", "SHOES")
                : "ONEPIECE".equals(cslot) ? List.of("ONEPIECE", "SHOES") : List.of("TOP", "BOTTOM", "SHOES");
        List<String> cs = seasons(cand);
        int cf = formality(cand);
        Map<String, List<Map<String, Object>>> pools = new LinkedHashMap<>();
        List<String> missing = new ArrayList<>();
        for (String slot : slots) {
            if (slot.equals(cslot)) continue;
            List<Map<String, Object>> mine = owned.stream().filter(g -> slot.equals(s(g, "slot"))
                    && seasons(g).stream().anyMatch(cs::contains) && Math.abs(formality(g) - cf) <= 1).toList();
            if (mine.isEmpty()) missing.add(slot);
            else pools.put(slot, mine);
        }
        List<List<Map<String, Object>>> combos = new ArrayList<>();
        combos.add(List.of(cand));
        for (List<Map<String, Object>> pool : pools.values()) {
            List<List<Map<String, Object>>> next = new ArrayList<>();
            for (List<Map<String, Object>> c : combos) for (Map<String, Object> g : pool) {
                List<Map<String, Object>> l = new ArrayList<>(c);
                l.add(g);
                next.add(l);
            }
            combos = next;
        }
        List<Ranked> ranked = new ArrayList<>();
        for (List<Map<String, Object>> items : combos) {
            List<String> accents = items.stream().filter(g -> !neutral(g)).map(g -> s(g, "colorName")).toList();
            double accent = accents.size() <= 1 ? 20 : new HashSet<>(accents).size() < accents.size() ? 2 : 8;
            double formal = 20 - 6 * (items.stream().mapToInt(g -> Math.abs(formality(g) - cf)).sum() / (double) items.size());
            ranked.add(new Ranked(items, accent + formal));
        }
        ranked.sort(Comparator.comparingDouble(r -> -r.score()));
        List<Ranked> chosen = new ArrayList<>();
        for (int need : new int[] {2, 1}) {
            for (Ranked r : ranked) {
                if (chosen.size() >= 3) break;
                if (chosen.contains(r)) continue;
                if (chosen.stream().allMatch(x -> otherDiff(x, r, cand) >= need)) chosen.add(r);
            }
        }
        List<Map<String, Object>> fits = new ArrayList<>();
        for (int i = 0; i < chosen.size(); i++) {
            List<Map<String, Object>> items = chosen.get(i).items().stream()
                    .sorted(Comparator.comparingInt(g -> Catalog.SLOT_ORDER.indexOf(s(g, "slot")))).toList();
            Map<String, Object> fit = new LinkedHashMap<>();
            fit.put("fitId", "F" + (i + 1));
            fit.put("items", items);
            fit.put("reasons", reasonsOf(chosen.get(i).items(), cand));
            fits.add(fit);
        }
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("ownedComboCount", missing.isEmpty() ? combos.size() : 0);
        out.put("missingSlots", missing);
        out.put("fits", fits);
        out.put("similar", owned.stream().filter(g -> Objects.equals(s(g, "type"), s(cand, "type"))
                && Objects.equals(s(g, "colorName"), s(cand, "colorName"))).toList());
        return out;
    }

    private static int otherDiff(Ranked a, Ranked b, Map<String, Object> cand) {
        List<Long> x = a.items().stream().filter(g -> g != cand).map(Engine::id).toList();
        List<Long> y = b.items().stream().filter(g -> g != cand).map(Engine::id).toList();
        int d = 0;
        for (int i = 0; i < x.size(); i++) if (i >= y.size() || !x.get(i).equals(y.get(i))) d++;
        return d;
    }

    static List<String> reasonsOf(List<Map<String, Object>> items, Map<String, Object> cand) {
        List<Map<String, Object>> rest = items.stream().filter(g -> g != cand).toList();
        List<String> reasons = new ArrayList<>();
        reasons.add(rest.stream().allMatch(Engine::neutral)
                ? "무채색 옷과 맞춰 " + s(cand, "colorName") + " 색이 돋보여요" : "색이 서로 부딪히지 않게 골랐어요");
        reasons.add(rest.stream().allMatch(g -> formality(g) == formality(cand)) ? "후보와 격식이 같은 옷이에요" : "후보와 격식이 비슷한 옷이에요");
        List<String> common = seasons(cand).stream().filter(x -> rest.stream().allMatch(g -> seasons(g).contains(x)))
                .map(SEASON_LABEL::get).toList();
        if (!common.isEmpty()) reasons.add(String.join("·", common) + "에 함께 입기 좋아요");
        return reasons;
    }
}
