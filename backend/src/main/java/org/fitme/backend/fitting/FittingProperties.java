package org.fitme.backend.fitting;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * 가상 피팅 설정(application.yaml fitme.fitting, backend/.env).
 * provider: auto(키가 있으면 fashn) · fashn · fake
 * dailyLimit: 입혀 보기 하루 횟수, modelDailyLimit: 내 모델 만들기 하루 횟수(따로 센다, 이슈 #56 A5)
 */
@ConfigurationProperties("fitme.fitting")
public record FittingProperties(
        String provider,
        String fashnApiKey,
        String fashnBaseUrl,
        int dailyLimit,
        int modelDailyLimit,
        long pollIntervalMs,
        long timeoutMs,
        long fakeDelayMs) {
}
