package org.fitme.backend.weather;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.net.http.HttpClient;
import java.time.Duration;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import org.fitme.backend.common.Kst;
import org.fitme.backend.config.FitmeProperties;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.web.util.UriComponentsBuilder;

/**
 * 날씨(weather.md 1장 · PRD v5 F-08 · N-06).
 * D+0~14: Open-Meteo 예보(최저 · 최고 · 강수 확률 · 강수량 · 적설) → FORECAST
 * D+15~ 또는 예보 장애: 평년 기온(최저 · 최고만) → NORMAL
 * 지역 없음: 날짜의 월로 계절 레이어링만 → SEASON
 * 평년값은 기상청 평년값 대신 Open-Meteo 과거 자료 최근 10년 평균을 처음 쓸 때 계산해 climate_normal에 둔다(임시).
 */
@Service
public class WeatherService {

    private static final Logger log = LoggerFactory.getLogger(WeatherService.class);
    public static final String ATTRIBUTION = "Weather data by Open-Meteo.com";
    /** 지오코딩이 안 될 때 쓰는 시 · 도청 근처 좌표 */
    private static final Map<String, double[]> PROVINCE = new HashMap<>();
    /** 평년값을 못 구할 때 쓰는 월 평균(서울 근사) */
    private static final int[] NORM = {-2, 0, 6, 13, 18, 22, 25, 26, 21, 14, 7, 0};

    static {
        PROVINCE.put("서울특별시", new double[] {37.5665, 126.9780});
        PROVINCE.put("부산광역시", new double[] {35.1796, 129.0756});
        PROVINCE.put("대구광역시", new double[] {35.8714, 128.6014});
        PROVINCE.put("인천광역시", new double[] {37.4563, 126.7052});
        PROVINCE.put("광주광역시", new double[] {35.1595, 126.8526});
        PROVINCE.put("대전광역시", new double[] {36.3504, 127.3845});
        PROVINCE.put("울산광역시", new double[] {35.5384, 129.3114});
        PROVINCE.put("세종특별자치시", new double[] {36.4800, 127.2890});
        PROVINCE.put("경기도", new double[] {37.2750, 127.0095});
        PROVINCE.put("강원특별자치도", new double[] {37.8813, 127.7298});
        PROVINCE.put("충청북도", new double[] {36.6357, 127.4917});
        PROVINCE.put("충청남도", new double[] {36.6588, 126.6728});
        PROVINCE.put("전북특별자치도", new double[] {35.8203, 127.1088});
        PROVINCE.put("전라남도", new double[] {34.8161, 126.4629});
        PROVINCE.put("경상북도", new double[] {36.5760, 128.5056});
        PROVINCE.put("경상남도", new double[] {35.2383, 128.6925});
        PROVINCE.put("제주특별자치도", new double[] {33.4996, 126.5312});
    }

    private record CacheEntry(Map<String, Object> value, long at) {}

    private final JdbcClient jdbc;
    private final FitmeProperties.Weather cfg;
    private final RestClient http;
    private final Map<String, CacheEntry> forecastCache = new ConcurrentHashMap<>();

    public WeatherService(JdbcClient jdbc, FitmeProperties props) {
        this.jdbc = jdbc;
        this.cfg = props.weather();
        var client = HttpClient.newBuilder().connectTimeout(Duration.ofMillis(cfg.timeoutMs())).build();
        var factory = new JdkClientHttpRequestFactory(client);
        factory.setReadTimeout(Duration.ofMillis(cfg.timeoutMs()));
        this.http = RestClient.builder().requestFactory(factory).build();
    }

    public static boolean validRegionCode(String code) {
        if (code == null || code.isBlank() || code.length() > 40) return false;
        String province = code.split(" ")[0];
        return PROVINCE.containsKey(province) && code.matches("^[가-힣]+( [가-힣]+)?$");
    }

    /** 날짜 · 지역의 날씨. 날짜가 오늘~1년 뒤가 아니면 null */
    public Map<String, Object> forDate(LocalDate date, String regionCode) {
        long off = ChronoUnit.DAYS.between(Kst.today(), date);
        if (off < 0 || off > 365) return null;
        if (regionCode == null || regionCode.isBlank()) return season(date.getMonthValue());
        double[] at = coordinates(regionCode);
        if (at == null) return season(date.getMonthValue());
        if (off < 15) {
            Map<String, Object> f = forecast(regionCode, at, date);
            if (f != null) return f;
            return normal(regionCode, at, date, "FORECAST_UNAVAILABLE");
        }
        return normal(regionCode, at, date, "BEYOND_FORECAST");
    }

    public static Map<String, Object> season(int month) {
        String season;
        int layers;
        if (month >= 3 && month <= 5) {
            season = "봄";
            layers = 2;
        } else if (month >= 6 && month <= 8) {
            season = "여름";
            layers = 1;
        } else if (month >= 9 && month <= 11) {
            season = "가을";
            layers = 2;
        } else {
            season = "겨울";
            layers = 3;
        }
        Map<String, Object> w = new LinkedHashMap<>();
        w.put("source", "SEASON");
        w.put("season", season);
        w.put("layers", layers);
        return w;
    }

    @SuppressWarnings("unchecked")
    private Map<String, Object> forecast(String region, double[] at, LocalDate date) {
        String key = region + "|" + date;
        CacheEntry hit = forecastCache.get(key);
        if (hit != null && System.currentTimeMillis() - hit.at() < 30 * 60_000) return hit.value();
        try {
            var uri = UriComponentsBuilder.fromUriString(cfg.forecastUrl())
                    .queryParam("latitude", at[0]).queryParam("longitude", at[1])
                    .queryParam("daily", "temperature_2m_max,temperature_2m_min,precipitation_probability_max,snowfall_sum")
                    .queryParam("hourly", "precipitation")
                    .queryParam("timezone", "Asia/Seoul")
                    .queryParam("start_date", date).queryParam("end_date", date)
                    .build().toUri();
            Map<String, Object> res = http.get().uri(uri).retrieve().body(Map.class);
            Map<String, Object> daily = (Map<String, Object>) res.get("daily");
            Double max = first(daily, "temperature_2m_max");
            Double min = first(daily, "temperature_2m_min");
            if (max == null || min == null) return null;
            Map<String, Object> w = new LinkedHashMap<>();
            w.put("source", "FORECAST");
            w.put("region", region);
            w.put("minC", round1(min));
            w.put("maxC", round1(max));
            Double prob = first(daily, "precipitation_probability_max");
            Double peak = peakHourly(res);
            Double snow = first(daily, "snowfall_sum");
            w.put("precipitationProbability", prob == null ? null : (int) Math.round(prob));
            // 하루 중 가장 많이 내린 시간의 강수량(mm/h). 기상청 시간당 구간(약한 비 1mm/h · 강한 비 15mm/h)과 맞춘다
            w.put("precipitationMm", peak == null ? null : round1(peak));
            w.put("snowfallCm", snow == null ? 0 : round1(snow));
            w.put("attribution", ATTRIBUTION);
            forecastCache.put(key, new CacheEntry(w, System.currentTimeMillis()));
            return w;
        } catch (RuntimeException e) {
            log.info("예보를 받지 못했어요: {} {} ({})", region, date, e.getMessage());
            return null;
        }
    }

    /** hourly.precipitation(시간당 mm) 중 가장 큰 값. 값이 없으면 null */
    @SuppressWarnings("unchecked")
    private static Double peakHourly(Map<String, Object> res) {
        if (res == null || !(res.get("hourly") instanceof Map<?, ?> h) || !(((Map<String, Object>) h).get("precipitation") instanceof List<?> l)) return null;
        Double peak = null;
        for (Object o : l) {
            if (o instanceof Number n && (peak == null || n.doubleValue() > peak)) peak = n.doubleValue();
        }
        return peak;
    }

    @SuppressWarnings("unchecked")
    private static Double first(Map<String, Object> daily, String key) {
        if (daily == null || !(daily.get(key) instanceof List<?> l) || l.isEmpty() || !(l.get(0) instanceof Number n)) return null;
        return n.doubleValue();
    }

    private static Number round1(double v) {
        BigDecimal d = BigDecimal.valueOf(v).setScale(1, RoundingMode.HALF_UP).stripTrailingZeros();
        return d.scale() <= 0 ? d.intValue() : d.doubleValue();
    }

    private Map<String, Object> normal(String region, double[] at, LocalDate date, String reason) {
        int md = date.getMonthValue() * 100 + date.getDayOfMonth();
        ensureNormals(region, at);
        var row = jdbc.sql("SELECT temp_min, temp_max FROM climate_normal WHERE station_id = ? AND month_day = ?")
                .params(region, md).query((rs, i) -> new double[] {rs.getDouble(1), rs.getDouble(2)}).optional();
        double min, max;
        if (row.isPresent()) {
            min = row.get()[0];
            max = row.get()[1];
        } else {
            int m = date.getMonthValue() - 1;
            min = NORM[m] - 4;
            max = NORM[m] + 5;
        }
        Map<String, Object> w = new LinkedHashMap<>();
        w.put("source", "NORMAL");
        w.put("region", region);
        w.put("minC", round1(min));
        w.put("maxC", round1(max));
        w.put("reason", reason);
        w.put("attribution", ATTRIBUTION);
        return w;
    }

    /** 지역의 평년값이 없으면 최근 10년 일별 자료를 한 번 받아 날짜(MMDD)별 평균을 넣는다 */
    @SuppressWarnings("unchecked")
    private void ensureNormals(String region, double[] at) {
        int count = jdbc.sql("SELECT count(*) FROM climate_normal WHERE station_id = ?").param(region).query(Integer.class).single();
        if (count > 0) return;
        int lastYear = Kst.today().getYear() - 1;
        try {
            var uri = UriComponentsBuilder.fromUriString(cfg.archiveUrl())
                    .queryParam("latitude", at[0]).queryParam("longitude", at[1])
                    .queryParam("daily", "temperature_2m_max,temperature_2m_min")
                    .queryParam("timezone", "Asia/Seoul")
                    .queryParam("start_date", (lastYear - 9) + "-01-01").queryParam("end_date", lastYear + "-12-31")
                    .build().toUri();
            Map<String, Object> res = http.get().uri(uri).retrieve().body(Map.class);
            Map<String, Object> daily = (Map<String, Object>) res.get("daily");
            List<String> days = (List<String>) daily.get("time");
            List<Number> maxs = (List<Number>) daily.get("temperature_2m_max");
            List<Number> mins = (List<Number>) daily.get("temperature_2m_min");
            Map<Integer, double[]> sum = new HashMap<>(); // md → {minSum, maxSum, n}
            for (int i = 0; i < days.size(); i++) {
                if (maxs.get(i) == null || mins.get(i) == null) continue;
                int md = Integer.parseInt(days.get(i).substring(5, 7)) * 100 + Integer.parseInt(days.get(i).substring(8, 10));
                double[] s = sum.computeIfAbsent(md, k -> new double[3]);
                s[0] += mins.get(i).doubleValue();
                s[1] += maxs.get(i).doubleValue();
                s[2] += 1;
            }
            jdbc.sql("INSERT INTO climate_station (station_id, name) VALUES (?, ?) ON CONFLICT DO NOTHING").params(region, region).update();
            for (var e : sum.entrySet()) {
                double[] s = e.getValue();
                jdbc.sql("INSERT INTO climate_normal (station_id, month_day, temp_min, temp_max) VALUES (?, ?, ?, ?) ON CONFLICT DO NOTHING")
                        .params(region, e.getKey(), Math.round(s[0] / s[2] * 10) / 10.0, Math.round(s[1] / s[2] * 10) / 10.0).update();
            }
            jdbc.sql("UPDATE region SET station_id = ? WHERE region_code = ?").params(region, region).update();
        } catch (RuntimeException e) {
            log.info("평년값을 받지 못했어요: {} ({})", region, e.getMessage());
        }
    }

    /** 지역 좌표. 처음이면 지오코딩해 region 표에 둔다. 모르는 지역이면 null */
    @SuppressWarnings("unchecked")
    public double[] coordinates(String regionCode) {
        if (!validRegionCode(regionCode)) return null;
        var saved = jdbc.sql("SELECT latitude, longitude FROM region WHERE region_code = ? AND latitude IS NOT NULL")
                .param(regionCode).query((rs, i) -> new double[] {rs.getDouble(1), rs.getDouble(2)}).optional();
        if (saved.isPresent()) return saved.get();
        String[] parts = regionCode.split(" ");
        String province = parts[0];
        double[] at = PROVINCE.get(province);
        if (parts.length > 1) {
            try {
                var uri = UriComponentsBuilder.fromUriString(cfg.geocodingUrl())
                        .queryParam("name", parts[1]).queryParam("count", 10).queryParam("language", "ko").queryParam("countryCode", "KR")
                        .encode().build().toUri();
                Map<String, Object> res = http.get().uri(uri).retrieve().body(Map.class);
                List<Map<String, Object>> results = res == null ? null : (List<Map<String, Object>>) res.get("results");
                if (results != null && !results.isEmpty()) {
                    Map<String, Object> pick = results.stream()
                            .filter(r -> r.get("admin1") instanceof String a && province.startsWith(a.substring(0, Math.min(2, a.length()))))
                            .findFirst().orElse(results.get(0));
                    at = new double[] {((Number) pick.get("latitude")).doubleValue(), ((Number) pick.get("longitude")).doubleValue()};
                }
            } catch (RuntimeException e) {
                log.info("지역 좌표를 찾지 못해 시 · 도 좌표를 씁니다: {} ({})", regionCode, e.getMessage());
            }
        }
        if (at == null) return null;
        jdbc.sql("INSERT INTO region (region_code, parent_code, level, name, latitude, longitude) VALUES (?, NULL, ?, ?, ?, ?) "
                + "ON CONFLICT (region_code) DO UPDATE SET latitude = EXCLUDED.latitude, longitude = EXCLUDED.longitude")
                .params(regionCode, parts.length > 1 ? "SIGUNGU" : "SIDO", parts[parts.length - 1], at[0], at[1]).update();
        return at;
    }

    /** 세션 저장 전에 region 행이 있게 한다(외래 키). 모르는 지역이면 false */
    public boolean ensureRegion(String regionCode) {
        return coordinates(regionCode) != null;
    }
}
