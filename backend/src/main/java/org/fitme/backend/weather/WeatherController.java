package org.fitme.backend.weather;

import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.util.Map;
import org.fitme.backend.common.ApiException;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** 코디 준비 2-1의 날씨 미리보기. 추천을 만들 때 서버가 같은 규칙으로 다시 읽는다. */
@RestController
public class WeatherController {

    private final WeatherService weather;

    public WeatherController(WeatherService weather) {
        this.weather = weather;
    }

    @GetMapping("/api/weather")
    Map<String, Object> get(@RequestParam(required = false) String date, @RequestParam(required = false) String region) {
        LocalDate d;
        try {
            d = LocalDate.parse(date == null ? "" : date);
        } catch (DateTimeParseException e) {
            throw ApiException.badRequest("날짜를 확인해 주세요");
        }
        Map<String, Object> w = weather.forDate(d, region == null || region.isBlank() ? null : region);
        if (w == null) throw ApiException.badRequest("날짜를 확인해 주세요");
        return w;
    }
}
