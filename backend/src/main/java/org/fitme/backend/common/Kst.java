package org.fitme.backend.common;

import java.time.LocalDate;
import java.time.ZoneId;

/** 날짜는 한국 시간으로 판단한다(코디 날짜 · 오늘). */
public final class Kst {
    public static final ZoneId ZONE = ZoneId.of("Asia/Seoul");

    private Kst() {}

    public static LocalDate today() {
        return LocalDate.now(ZONE);
    }
}
