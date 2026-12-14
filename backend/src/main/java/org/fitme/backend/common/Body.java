package org.fitme.backend.common;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/** 화면이 보내는 JSON(Map)을 안전하게 읽는다. 형식이 다르면 null. */
public final class Body {
    private Body() {}

    public static String str(Map<String, ?> m, String key) {
        Object v = m == null ? null : m.get(key);
        return v instanceof String s ? s : null;
    }

    public static Integer integer(Map<String, ?> m, String key) {
        Object v = m == null ? null : m.get(key);
        if (v instanceof Integer i) return i;
        if (v instanceof Long l && l >= Integer.MIN_VALUE && l <= Integer.MAX_VALUE) return l.intValue();
        if (v instanceof Number n && n.doubleValue() == Math.rint(n.doubleValue())) return (int) n.doubleValue();
        return null;
    }

    public static Boolean bool(Map<String, ?> m, String key) {
        Object v = m == null ? null : m.get(key);
        return v instanceof Boolean b ? b : null;
    }

    @SuppressWarnings("unchecked")
    public static Map<String, Object> obj(Map<String, ?> m, String key) {
        Object v = m == null ? null : m.get(key);
        return v instanceof Map<?, ?> x ? (Map<String, Object>) x : null;
    }

    public static List<Object> list(Map<String, ?> m, String key) {
        Object v = m == null ? null : m.get(key);
        return v instanceof List<?> l ? new ArrayList<>(l) : null;
    }

    public static boolean has(Map<String, ?> m, String key) {
        return m != null && m.containsKey(key);
    }

    public static List<String> strings(Map<String, ?> m, String key) {
        List<Object> l = list(m, key);
        if (l == null) return null;
        List<String> out = new ArrayList<>();
        for (Object o : l) {
            if (!(o instanceof String s)) return null;
            out.add(s);
        }
        return out;
    }
}
