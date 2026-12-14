package org.fitme.backend.fitting;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * 가상 피팅 설정(application.yaml fitme.fitting, backend/.env).
 * provider: auto(키가 있으면 fashn) · fashn · fake
 */
@ConfigurationProperties("fitme.fitting")
public record FittingProperties(
        String provider,
        String fashnApiKey,
        String fashnBaseUrl,
        int dailyLimit,
        long pollIntervalMs,
        long timeoutMs,
        long fakeDelayMs) {
}
