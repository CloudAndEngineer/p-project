package org.fitme.backend.recommend;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.fitme.backend.wardrobe.Catalog;
import org.junit.jupiter.api.Test;

/** 추천 규칙(recommendation.md 2장) 확인. DB 없이 옷 보기 모양(Map)으로 돌린다. */
class EngineTest {

    private static long nextId = 1000;

    private static Map<String, Object> garment(String type, String colorName) {
        Catalog.Type t = Catalog.type(type);
        Catalog.Cell c = Catalog.cellByName(colorName);
        Map<String, Object> g = new LinkedHashMap<>();
        g.put("garmentId", ++nextId);
        g.put("slot", t.slot());
        g.put("type", type);
        g.put("colorName", c.name());
        g.put("colorHex", c.hex());
        g.put("colorNeutral", c.neutral());
        g.put("seasons", t.seasons());
        g.put("formality", t.formality());
        g.put("warmth", Catalog.defaultWarmth(type));
        g.put("attrs", Map.of());
        g.put("registeredAt", "2026-01-01T00:00:00Z");
        return g;
    }

    /** 가짜 API의 예시 옷장 12벌 */
    private static List<Map<String, Object>> wardrobe() {
        String[][] w = {{"KNIT", "아이보리"}, {"TEE", "흰색"}, {"SHIRT", "하늘색"}, {"KNIT", "남색"}, {"DENIM", "기본 청"}, {"SLACKS", "베이지"},
                {"DENIM", "검정"}, {"COAT", "남색"}, {"JACKET", "카키"}, {"SNEAKERS", "흰색"}, {"LOAFERS", "갈색"}, {"LOAFERS", "검정"}};
        List<Map<String, Object>> list = new ArrayList<>();
        for (String[] x : w) list.add(garment(x[0], x[1]));
        return list;
    }

    private static Map<String, Object> forecast(double min, double max, int prob, double mm) {
        Map<String, Object> w = new LinkedHashMap<>();
        w.put("source", "FORECAST");
        w.put("minC", min);
        w.put("maxC", max);
        w.put("precipitationProbability", prob);
        w.put("precipitationMm", mm); // 하루 중 최대 시간당 강수량(mm/h)
        w.put("snowfallCm", 0);
        return w;
    }

    @SuppressWarnings("unchecked")
    private static List<Map<String, Object>> fits(Map<String, Object> r) {
        return (List<Map<String, Object>>) r.get("fits");
    }

    @SuppressWarnings("unchecked")
    private static List<Map<String, Object>> items(Map<String, Object> fit) {
        return (List<Map<String, Object>>) fit.get("items");
    }

    @Test
    void 예시_옷장이면_서로_2자리_이상_다른_코디_3개() {
        Map<String, Object> r = Engine.recommend("DAILY", LocalDate.of(2026, 12, 14), List.of(), wardrobe(), forecast(2, 8, 10, 0), List.of(), null);
        List<Map<String, Object>> fits = fits(r);
        assertThat(fits).hasSize(3);
        assertThat(fits).extracting(f -> f.get("fitId")).containsExactly("F1", "F2", "F3");
        assertThat(fits.get(0).get("reasons")).asInstanceOf(org.assertj.core.api.InstanceOfAssertFactories.LIST).hasSize(3);
        // 겨울(하루 평균 5°)이라 겉옷이 꼭 들어간다
        for (Map<String, Object> f : fits) assertThat(items(f)).anyMatch(g -> "OUTER".equals(g.get("slot")));
    }

    @Test
    @SuppressWarnings("unchecked")
    void 비_오는_날은_흰_신발을_빼고_우산을_챙긴다() {
        Map<String, Object> r = Engine.recommend("DAILY", LocalDate.of(2026, 12, 14), List.of(), wardrobe(), forecast(2, 8, 70, 3), List.of(), null);
        for (Map<String, Object> f : fits(r)) assertThat(items(f)).noneMatch(g -> "SNEAKERS".equals(g.get("type")));
        assertThat((List<Map<String, Object>>) (List<?>) r.get("carry")).extracting(c -> c.get("code")).contains("UMBRELLA");
        assertThat((List<Map<String, Object>>) (List<?>) r.get("avoid")).isNotEmpty();
    }

    @Test
    void 시간당_15mm_이상이면_큰비로_레인부츠를_신긴다() {
        assertThat(WeatherRules.isHeavyRain(forecast(2, 8, 70, 14.9))).isFalse();
        assertThat(WeatherRules.isHeavyRain(forecast(2, 8, 70, 15))).isTrue();
    }

    @Test
    @SuppressWarnings("unchecked")
    void 지역이_없으면_계절_기준이고_챙기세요_카드는_없다() {
        Map<String, Object> season = new LinkedHashMap<>(Map.of("source", "SEASON", "season", "겨울", "layers", 3));
        Map<String, Object> r = Engine.recommend("DAILY", LocalDate.of(2026, 12, 14), List.of(), wardrobe(), season, List.of(), null);
        assertThat((List<?>) r.get("carry")).isEmpty();
        assertThat((List<String>) (List<?>) r.get("notes")).contains("지역이 없어 계절 기준으로 골랐어요");
    }

    /** 지역 없음: 날짜의 달로 평년 기온을 정한다. 옷은 앞에 넣은 것일수록 같은 점수에서 먼저 나오므로 두꺼운 옷을 먼저 넣는다 */
    private static List<Object> bestTypes(int month, List<Map<String, Object>> closet) {
        Map<String, Object> r = Engine.recommend("DAILY", LocalDate.of(2026, month, 15), List.of(), closet, null, List.of(), null);
        return items(fits(r).get(0)).stream().map(g -> g.get("type")).toList();
    }

    @Test
    void 지역이_없으면_달마다_평년_기온에_맞는_두께를_먼저_고른다() {
        List<Map<String, Object>> closet = List.of(garment("KNIT", "회색"), garment("SHORT_SHIRT", "회색"), garment("SHIRT", "회색"),
                garment("DENIM", "기본 청"), garment("PADDING", "검정"), garment("COAT", "검정"), garment("JACKET", "검정"),
                garment("SNEAKERS", "흰색"));
        List<String> outers = List.of("PADDING", "COAT", "JACKET");
        for (int m : List.of(12, 1, 2)) assertThat(bestTypes(m, closet)).as(m + "월").contains("KNIT", "PADDING");
        for (int m : List.of(3, 11)) assertThat(bestTypes(m, closet)).as(m + "월").contains("KNIT").containsAnyOf("COAT", "PADDING");
        for (int m : List.of(4, 10)) assertThat(bestTypes(m, closet)).as(m + "월").contains("SHIRT", "JACKET");
        // 겉옷은 골라서: 있어도 얇은 것만
        for (int m : List.of(5, 6, 9)) assertThat(bestTypes(m, closet)).as(m + "월").contains("SHIRT").doesNotContain("PADDING", "COAT");
        for (int m : List.of(7, 8)) assertThat(bestTypes(m, closet)).as(m + "월").contains("SHORT_SHIRT").doesNotContainAnyElementsOf(outers);
    }

    @Test
    void 지역이_없으면_그_달_평년_기온의_지역을_고른_것과_같은_옷을_고른다() {
        List<String> chips = List.of("두꺼운 겉옷", "두꺼운 겉옷", "코트 · 니트", "가벼운 겉옷", "긴팔 한 겹", "긴팔 한 겹",
                "얇게", "얇게", "긴팔 한 겹", "가벼운 겉옷", "코트 · 니트", "두꺼운 겉옷");
        for (int m = 1; m <= 12; m++) {
            double avg = Engine.monthAvg(m);
            assertThat(Engine.bandOf(avg).chip()).as(m + "월").isEqualTo(chips.get(m - 1));
            Map<String, Object> region = Engine.recommend("DAILY", LocalDate.of(2026, m, 15), List.of(), wardrobe(), forecast(avg, avg, 0, 0), List.of(), null);
            assertThat(bestTypes(m, wardrobe())).as(m + "월").isEqualTo(items(fits(region).get(0)).stream().map(g -> g.get("type")).toList());
        }
    }

    @Test
    void 지역이_없고_옷이_많아도_달에_맞는_두께가_후보에_남는다() {
        // 후보를 줄일 때 먼저 넣은 니트 40벌에 밀려 마지막 반팔 셔츠(니트와 격식이 같다)가 빠지지 않아야 한다
        List<Map<String, Object>> closet = new ArrayList<>();
        for (int i = 0; i < 40; i++) closet.add(garment("KNIT", "회색"));
        for (int i = 0; i < 20; i++) closet.add(garment("DENIM", "기본 청"));
        for (int i = 0; i < 12; i++) closet.add(garment("SNEAKERS", "흰색"));
        closet.add(garment("SHORT_SHIRT", "회색"));
        assertThat(bestTypes(7, closet)).contains("SHORT_SHIRT");
    }

    @Test
    void 이번엔_뺀_옷은_어느_코디에도_없다() {
        List<Map<String, Object>> owned = wardrobe();
        long dropped = (Long) owned.get(0).get("garmentId");
        Map<String, Object> r = Engine.recommend("DAILY", LocalDate.of(2026, 12, 14), List.of(), owned, forecast(2, 8, 10, 0), List.of(dropped), null);
        for (Map<String, Object> f : fits(r)) assertThat(items(f)).noneMatch(g -> g.get("garmentId").equals(dropped));
    }

    /** 같은 날 · 같은 자리에서 상의만 바꿨을 때 최고 코디 점수 */
    private static double topScore(String topType, String situation) {
        List<Map<String, Object>> owned = new ArrayList<>();
        owned.add(garment(topType, "흰색"));
        owned.add(garment("SLACKS", "검정"));
        owned.add(garment("SNEAKERS", "흰색"));
        owned.add(garment("COAT", "남색"));
        Map<String, Object> r = Engine.recommend(situation, LocalDate.of(2026, 12, 14), List.of(), owned, forecast(2, 8, 10, 0), List.of(), null);
        return (Double) fits(r).get(0).get("score");
    }

    @Test
    void 추운_날_반팔_셔츠는_긴팔_셔츠보다_점수가_높지_않다() {
        // 하루 평균 5°(상의 목표 보온 2). 반팔 셔츠(보온 0)가 더 멀다
        assertThat(topScore("SHORT_SHIRT", "PRESENTATION_INTERVIEW")).isLessThanOrEqualTo(topScore("SHIRT", "PRESENTATION_INTERVIEW"));
    }

    @Test
    void 보온_등급_순서는_옷의_두께_순서를_따른다() {
        assertThat(Catalog.defaultWarmth("LONG_PADDING")).isGreaterThan(Catalog.defaultWarmth("PADDING"));
        assertThat(Catalog.defaultWarmth("HOODIE")).isGreaterThan(Catalog.defaultWarmth("LONGTEE"));
        assertThat(Catalog.defaultWarmth("SUMMER_DRESS")).isLessThan(Catalog.defaultWarmth("WINTER_DRESS"));
        assertThat(Catalog.defaultWarmth("LONG_SKIRT")).isGreaterThan(Catalog.defaultWarmth("SHORT_SKIRT"));
        assertThat(Catalog.defaultWarmth("CARDIGAN")).isLessThan(Catalog.defaultWarmth("JACKET"));
    }

    @Test
    void 종류_표의_보온은_0에서_5_사이이고_신발은_0이다() {
        for (Catalog.Type t : Catalog.TYPES.values()) {
            assertThat(t.warmth()).isBetween(0, 5);
            if (t.slot().equals("SHOES")) assertThat(t.warmth()).isZero();
        }
        assertThat(Catalog.TYPES).hasSize(25);
    }

    /** P2 확인용: 종류와 격식만 있는 옷 */
    private static Map<String, Object> styled(String type, int formality) {
        Map<String, Object> g = new LinkedHashMap<>();
        g.put("type", type);
        g.put("formality", formality);
        return g;
    }

    @Test
    void P2_추천_옷은_하나당_2점_올리고_최대_4점() {
        Engine.Situation interview = Engine.SITUATION.get("PRESENTATION_INTERVIEW"); // 격식 4
        // 격식 3 옷 한 벌 → 격식 차 1 → 20점, 셔츠(추천) +2
        assertThat(Engine.situationScore("PRESENTATION_INTERVIEW", interview, List.of(styled("SHIRT", 3)))).isEqualTo(22);
        // 추천 두 벌 → +4
        assertThat(Engine.situationScore("PRESENTATION_INTERVIEW", interview,
                List.of(styled("SHIRT", 3), styled("SLACKS", 3)))).isEqualTo(24);
        // 추천 세 벌이어도 +4에서 멈춘다
        assertThat(Engine.situationScore("PRESENTATION_INTERVIEW", interview,
                List.of(styled("SHIRT", 3), styled("SLACKS", 3), styled("JACKET", 3)))).isEqualTo(24);
    }

    @Test
    void P2_피할_옷은_하나당_5점_내린다() {
        Engine.Situation exercise = Engine.SITUATION.get("EXERCISE"); // 격식 1, 데님은 운동에서 피할 옷
        // 격식 차 0 → 25, 데님(피함) −5
        assertThat(Engine.situationScore("EXERCISE", exercise, List.of(styled("DENIM", 1)))).isEqualTo(20);
        // 면접에서 롱패딩(피함)은 격식 차 0이어도 −5
        Engine.Situation interview = Engine.SITUATION.get("PRESENTATION_INTERVIEW");
        assertThat(Engine.situationScore("PRESENTATION_INTERVIEW", interview, List.of(styled("LONG_PADDING", 4)))).isEqualTo(20);
    }

    @Test
    void P2_일상의_피할_것은_격식_4_이상() {
        Engine.Situation daily = Engine.SITUATION.get("DAILY"); // 격식 2
        // 격식 4 슬랙스: 격식 차 2 → 15, 일상의 피할 것(격식 4 이상) −5 → 10
        assertThat(Engine.situationScore("DAILY", daily, List.of(styled("SLACKS", 4)))).isEqualTo(10);
        // 격식 3 슬랙스: 격식 차 1 → 20, 피할 것 아님 → 20
        assertThat(Engine.situationScore("DAILY", daily, List.of(styled("SLACKS", 3)))).isEqualTo(20);
    }

    @Test
    void P2_점수는_0과_25_사이() {
        Engine.Situation exercise = Engine.SITUATION.get("EXERCISE");
        // 추천 옷(+2)이 격식 차 0이어도 25를 넘지 않는다
        assertThat(Engine.situationScore("EXERCISE", exercise, List.of(styled("TRAINING", 1)))).isEqualTo(25);
        // 격식 차가 커도 0 아래로 내려가지 않는다
        Engine.Situation daily = Engine.SITUATION.get("DAILY");
        assertThat(Engine.situationScore("DAILY", daily, List.of(styled("LONG_PADDING", 7)))).isEqualTo(0);
    }

    @Test
    void 상황_종류_판정은_표의_추천과_피할_것을_따른다() {
        assertThat(Engine.picksSituation("PRESENTATION_INTERVIEW", styled("JACKET", 4))).isTrue();
        assertThat(Engine.picksSituation("PRESENTATION_INTERVIEW", styled("HOODIE", 2))).isFalse();
        assertThat(Engine.skipsSituation("EXERCISE", styled("SHIRT", 3))).isTrue();
        assertThat(Engine.skipsSituation("CEREMONY", styled("LONG_PADDING", 5))).isTrue();
        assertThat(Engine.skipsSituation("DATE", styled("SHIRT", 4))).isFalse();
    }

    // ── ② 보완 칩(recommendation.md 5-3) ──

    private static Map<String, Object> bottom(String fit) {
        Map<String, Object> g = garment("SLACKS", "검정");
        g.put("attrs", Map.of("fit", fit));
        return g;
    }

    private static Engine.ChipResult chip(String chip, Map<String, Object> bottom, String boneType) {
        Engine.Fit f = new Engine.Fit();
        f.top = garment("TEE", "흰색");
        f.bottom = bottom;
        f.shoes = garment("SNEAKERS", "흰색");
        return Engine.chipRules(chip, f, null, boneType);
    }

    private static Map<String, Object> bestWith(List<Map<String, Object>> chips, String boneType) {
        List<Map<String, Object>> owned = new ArrayList<>(List.of(garment("TEE", "흰색"), bottom("REGULAR"), garment("SNEAKERS", "검정"), garment("COAT", "남색")));
        return fits(Engine.recommend("DAILY", LocalDate.of(2026, 12, 14), chips, owned, forecast(2, 8, 10, 0), List.of(), boneType)).get(0);
    }

    @Test
    void 하체_볼륨_칩은_슬림핏_하의를_뒤로_미룬다() {
        assertThat(chip("LOWER:VOLUME", bottom("SLIM"), null).minus()).isEqualTo(1);
        assertThat(chip("LOWER:VOLUME", bottom("WIDE"), null).minus()).isZero();
        assertThat(chip("LOWER:VOLUME", bottom("WIDE"), null).plus()).hasSize(1);
    }

    @Test
    void 체격_있어_보이게는_체형에_안_맞는_핏을_뒤로_미룬다() {
        assertThat(chip("BUILD:BIGGER", bottom("WIDE"), "STRAIGHT").minus()).isEqualTo(1);
        assertThat(chip("BUILD:BIGGER", bottom("WIDE"), "WAVE").minus()).isEqualTo(1);
        assertThat(chip("BUILD:BIGGER", bottom("SLIM"), "NATURAL").minus()).isEqualTo(1);
        assertThat(chip("BUILD:BIGGER", bottom("REGULAR"), "STRAIGHT").minus()).isZero();
        // 체형을 고르지 않았으면 빼지 않는다
        assertThat(chip("BUILD:BIGGER", bottom("WIDE"), null).minus()).isZero();
    }

    @Test
    void 팔뚝_칩과_없앤_허리선_칩은_점수를_바꾸지_않는다() {
        Object none = bestWith(List.of(), "STRAIGHT").get("score");
        assertThat(bestWith(List.of(Map.of("part", "ARM", "direction", "SLIMMER")), "STRAIGHT").get("score")).isEqualTo(none);
        assertThat(bestWith(List.of(Map.of("part", "WAIST", "direction", "WAISTLINE")), "STRAIGHT").get("score")).isEqualTo(none);
        // 점수에 쓰는 칩은 바꾼다
        assertThat(bestWith(List.of(Map.of("part", "LEGS", "direction", "LONGER")), "STRAIGHT").get("score")).isNotEqualTo(none);
    }

    @Test
    void 허리선_칩은_새로_받지_않고_팔뚝_칩은_받는다() {
        assertThat(Engine.knownChip("WAIST", "WAISTLINE")).isFalse();
        assertThat(Engine.retiredChip("WAIST", "WAISTLINE")).isTrue();
        assertThat(Engine.knownChip("ARM", "SLIMMER")).isTrue();
        assertThat(Engine.retiredChip("ARM", "SLIMMER")).isFalse();
    }

    @Test
    void 바지는_기장을_묻지_않고_핏과_허리_높이만_받는다() {
        for (String type : List.of("DENIM", "SLACKS", "COTTON", "TRAINING"))
            assertThat(Catalog.attrsOfType(type).keySet()).containsExactly("fit", "rise");
        assertThat(Catalog.attrsOfType("TEE")).containsKey("length");
    }

    /** 상의 · 하의 · 원피스 · 겉옷 · 신발을 벌 수만큼 만든 옷장. 색은 무채색 · 유채색을 섞는다 */
    private static List<Map<String, Object>> bigCloset(int tops, int bottoms, int dresses, int outers, int shoes) {
        String[] colors = {"아이보리", "흰색", "하늘색", "남색", "기본 청", "베이지", "검정", "카키", "갈색"};
        String[] t = {"TEE", "SHIRT", "KNIT", "LONGTEE"}, b = {"SLACKS", "DENIM"}, o = {"COAT", "JACKET", "CARDIGAN"}, sh = {"SNEAKERS", "LOAFERS"};
        List<Map<String, Object>> list = new ArrayList<>();
        for (int i = 0; i < tops; i++) list.add(garment(t[i % t.length], colors[i % colors.length]));
        for (int i = 0; i < bottoms; i++) list.add(garment(b[i % b.length], colors[(i + 3) % colors.length]));
        for (int i = 0; i < dresses; i++) list.add(garment("WINTER_DRESS", colors[(i + 5) % colors.length]));
        for (int i = 0; i < outers; i++) list.add(garment(o[i % o.length], colors[(i + 1) % colors.length]));
        for (int i = 0; i < shoes; i++) list.add(garment(sh[i % sh.length], colors[(i + 6) % colors.length]));
        return list;
    }

    private static Map<String, Object> winter() {
        return new LinkedHashMap<>(Map.of("source", "SEASON", "season", "겨울", "layers", 3));
    }

    @Test
    void 옷이_많아도_추천은_빨리_끝나고_서로_다른_코디_3개를_준다() {
        // 250벌: 모든 조합은 420만 개. 자리마다 후보를 줄여 조합한다(Engine.MAX_COMBOS)
        List<Map<String, Object>> closet = bigCloset(120, 70, 15, 25, 20);
        long t0 = System.nanoTime();
        Map<String, Object> r = Engine.recommend("DAILY", LocalDate.of(2026, 12, 14), List.of(), closet, winter(), List.of(), null);
        long ms = (System.nanoTime() - t0) / 1_000_000;
        assertThat(ms).isLessThan(2_000); // PRD N-10
        List<Map<String, Object>> fits = (List<Map<String, Object>>) (List<?>) r.get("fits");
        assertThat(fits).hasSize(3);
        for (int i = 0; i < 3; i++)
            for (int j = i + 1; j < 3; j++) {
                List<Object> a = ((List<Map<String, Object>>) fits.get(i).get("items")).stream().map(g -> g.get("garmentId")).toList();
                List<Object> c = ((List<Map<String, Object>>) fits.get(j).get("items")).stream().map(g -> g.get("garmentId")).toList();
                assertThat(a.stream().filter(x -> !c.contains(x)).count()).isGreaterThanOrEqualTo(2);
            }
    }

    @Test
    void 빼기_미리_계산은_그_옷을_빼고_다시_추천한_결과와_같다() {
        // 후보를 줄이지 않는 옷장(38벌)과 줄이는 옷장(115벌) 모두
        for (List<Map<String, Object>> closet : List.of(bigCloset(15, 10, 3, 5, 5), bigCloset(50, 30, 10, 15, 10), wardrobe())) {
            Map<String, Object> r = Engine.recommend("DAILY", LocalDate.of(2026, 12, 14), List.of(), closet, winter(), List.of(), null);
            Map<String, Object> dropOk = (Map<String, Object>) r.get("dropOk");
            assertThat(dropOk).isNotEmpty();
            for (Map.Entry<String, Object> e : dropOk.entrySet()) {
                Map<String, Object> again = Engine.recommend("DAILY", LocalDate.of(2026, 12, 14), List.of(), closet, winter(),
                        List.of(Long.parseLong(e.getKey())), null);
                assertThat(((List<?>) again.get("fits")).size() >= 3).as("옷 " + e.getKey()).isEqualTo(e.getValue());
            }
        }
    }

    @Test
    void 옷이_많아도_다리_길어_보이게_칩의_바지와_신발_색_이어짐을_놓치지_않는다() {
        // 하의는 모두 베이지, 신발은 흰 운동화 11켤레 뒤에 베이지 운동화 1켤레(가장 늦게 넣음).
        // 후보를 줄이면 한 벌 점수가 같은 흰 운동화가 먼저 남지만, 색이 이어지는 베이지 운동화도 남아야 한다
        List<Map<String, Object>> closet = new ArrayList<>();
        for (int i = 0; i < 40; i++) closet.add(garment(i % 2 == 0 ? "TEE" : "LONGTEE", "흰색"));
        for (int i = 0; i < 20; i++) closet.add(garment("SLACKS", "베이지"));
        for (int i = 0; i < 5; i++) closet.add(garment("COAT", "검정"));
        for (int i = 0; i < 11; i++) closet.add(garment("SNEAKERS", "흰색"));
        Map<String, Object> beige = garment("SNEAKERS", "베이지");
        closet.add(beige);
        Map<String, Object> r = Engine.recommend("DAILY", LocalDate.of(2026, 12, 14), List.of(Map.of("part", "LEGS", "direction", "LONGER")),
                closet, winter(), List.of(), null);
        Map<String, Object> best = fits(r).get(0);
        assertThat(((List<Map<String, Object>>) best.get("items")).stream().map(g -> g.get("garmentId"))).contains(beige.get("garmentId"));
        assertThat(best.get("why").toString()).contains("바지와 신발 색을 이어서");
    }
}
