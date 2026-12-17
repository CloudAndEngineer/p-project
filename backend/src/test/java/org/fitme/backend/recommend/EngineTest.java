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

    @Test
    void 이번엔_뺀_옷은_어느_코디에도_없다() {
        List<Map<String, Object>> owned = wardrobe();
        long dropped = (Long) owned.get(0).get("garmentId");
        Map<String, Object> r = Engine.recommend("DAILY", LocalDate.of(2026, 12, 14), List.of(), owned, forecast(2, 8, 10, 0), List.of(dropped), null);
        for (Map<String, Object> f : fits(r)) assertThat(items(f)).noneMatch(g -> g.get("garmentId").equals(dropped));
    }

    @Test
    void 구매_후보는_고정하고_내_옷으로만_조합한다() {
        List<Map<String, Object>> owned = wardrobe();
        Map<String, Object> cand = garment("KNIT", "버건디");
        Map<String, Object> r = Engine.forCandidate(cand, owned);
        List<Map<String, Object>> fits = fits(r);
        assertThat(fits).isNotEmpty().hasSizeLessThanOrEqualTo(3);
        for (Map<String, Object> f : fits) assertThat(items(f)).contains(cand);
        assertThat((List<?>) r.get("similar")).isEmpty();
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
}
