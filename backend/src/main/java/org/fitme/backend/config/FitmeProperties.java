package org.fitme.backend.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties("fitme")
public record FitmeProperties(
        String frontendUrl,
        String mailFrom,
        Google google,
        String storageDir,
        Admin admin,
        boolean seedDemo,
        Weather weather,
        int eventRetentionDays) {

    public record Google(String clientId, String clientSecret) {
        public boolean enabled() {
            return clientId != null && !clientId.isBlank() && clientSecret != null && !clientSecret.isBlank();
        }
    }

    public record Admin(String email, String password) {}

    public record Weather(String forecastUrl, String archiveUrl, String geocodingUrl, int timeoutMs) {}
}
