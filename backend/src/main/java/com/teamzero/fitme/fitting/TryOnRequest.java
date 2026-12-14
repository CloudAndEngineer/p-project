package com.teamzero.fitme.fitting;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/**
 * 이미지는 https 주소 또는 data URI(jpeg · png · webp).
 * FASHN base64 한도 10MB → 문자열은 약 14M자까지. 형식은 FittingService가 앞부분으로 검사한다.
 */
public record TryOnRequest(
    @NotBlank @Size(max = 14_000_000) String personImage,
    @NotBlank @Size(max = 14_000_000) String garmentImage,
    @Pattern(regexp = "TOP|BOTTOM|ONEPIECE|AUTO") String category
) {
}
