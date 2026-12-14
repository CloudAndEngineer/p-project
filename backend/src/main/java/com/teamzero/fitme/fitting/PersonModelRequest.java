package com.teamzero.fitme.fitting;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;

/** 아바타 값 중 사람 모델에 쓰는 것만. 코드 값은 프론트 features/avatar/model/options.js와 같다. */
public record PersonModelRequest(
    @NotNull @Pattern(regexp = "FEMALE|MALE|NONE") String gender,
    @NotNull @Min(140) @Max(210) Integer heightCm,
    @NotNull @Pattern(regexp = "SLIM|REGULAR|VOLUME|MUSCULAR") String buildLevel,
    @NotNull @Pattern(regexp = "SHADE_(13|15|17|19|21|23|25)") String skinTone,
    @Pattern(regexp = "ABOVE_EAR|BELOW_EAR|CHIN|SHOULDER|CHEST") String hairLength,
    @Pattern(regexp = "[A-Z_]{2,20}") String hairColor
) {}
