package org.fitme.backend.common;

import java.util.List;
import java.util.Map;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.json.JsonMapper;

/** jsonb 컬럼을 읽고 쓰는 도우미. Spring Boot 4 기본(Jackson 3)을 쓴다. */
public final class Json {

    private static final JsonMapper MAPPER = JsonMapper.builder().build();

    private Json() {}

    public static String write(Object value) {
        return MAPPER.writeValueAsString(value);
    }

    public static Map<String, Object> map(String json) {
        if (json == null || json.isBlank()) return new java.util.LinkedHashMap<>();
        return MAPPER.readValue(json, new TypeReference<>() {});
    }

    public static List<Object> list(String json) {
        if (json == null || json.isBlank()) return new java.util.ArrayList<>();
        return MAPPER.readValue(json, new TypeReference<>() {});
    }

    public static <T> T read(String json, Class<T> type) {
        return MAPPER.readValue(json, type);
    }

    public static <T> T convert(Object value, TypeReference<T> type) {
        return MAPPER.convertValue(value, type);
    }
}
