package org.fitme.backend.recommend;

import java.util.Map;

/** 날씨 판단(recommendation.md 2-1 · weather.md 1장). 화면의 shared/model/weather.js와 같은 규칙. */
public final class WeatherRules {
    public static final int RAIN_PROB = 60;
    /** 시간당 강수량 기준(mm/h). 기상청 예보용어: 약한 비 1~3mm/h, 강한 비 15~30mm/h */
    public static final double RAIN_MM = 1;
    public static final double HEAVY_MM = 15;

    private WeatherRules() {}

    /** A 예보 · B 평년 · C 계절 */
    public static char weatherCase(Map<String, Object> w) {
        Object s = w == null ? null : w.get("source");
        return "FORECAST".equals(s) ? 'A' : "NORMAL".equals(s) ? 'B' : 'C';
    }

    static Double num(Map<String, Object> w, String key) {
        return w != null && w.get(key) instanceof Number n ? n.doubleValue() : null;
    }

    static double numOr(Map<String, Object> w, String key, double fallback) {
        Double v = num(w, key);
        return v == null ? fallback : v;
    }

    public static boolean isRainDay(Map<String, Object> w) {
        if (weatherCase(w) != 'A') return false;
        double p = numOr(w, "precipitationProbability", 0);
        Double mm = num(w, "precipitationMm");
        return mm != null ? p >= RAIN_PROB && mm >= RAIN_MM : p >= RAIN_PROB;
    }

    public static boolean isHeavyRain(Map<String, Object> w) {
        Double mm = num(w, "precipitationMm");
        return isRainDay(w) && mm != null && mm >= HEAVY_MM;
    }

    public static boolean needsUmbrella(Map<String, Object> w) {
        if (weatherCase(w) != 'A') return false;
        return numOr(w, "precipitationProbability", 0) >= RAIN_PROB || numOr(w, "precipitationMm", 0) >= RAIN_MM;
    }

    public static boolean isSnow(Map<String, Object> w) {
        return numOr(w, "snowfallCm", 0) > 0;
    }

    /** "비 70% · 3mm" / "눈 70% · 2mm". 강수량이 없으면 확률만 */
    public static String rainText(Map<String, Object> w) {
        if (weatherCase(w) != 'A') return "";
        Double mm = num(w, "precipitationMm");
        String mmText = mm == null ? "" : " · 최대 " + fmt(mm) + "mm/h";
        return (isSnow(w) ? "눈" : "비") + " " + (int) numOr(w, "precipitationProbability", 0) + "%" + mmText;
    }

    /** 하루 평균 = (최저 + 최고) ÷ 2 */
    public static Double dayAverage(Map<String, Object> w) {
        Double min = num(w, "minC"), max = num(w, "maxC");
        return min == null || max == null ? null : (min + max) / 2;
    }

    static String fmt(Object n) {
        if (n instanceof Number x) {
            double d = x.doubleValue();
            return d == Math.rint(d) ? String.valueOf((long) d) : String.format("%.1f", d);
        }
        return String.valueOf(n);
    }
}
