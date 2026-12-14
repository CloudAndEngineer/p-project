package org.fitme.backend.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties("fitme")
public record FitmeProperties(
        String frontendUrl,
        String mailFrom,
        String storageDir,
        Admin admin,
        boolean seedDemo,
        Weather weather,
        int eventRetentionDays) {

    public record Admin(String email, String password) {}

    public record Weather(String forecastUrl, String archiveUrl, String geocodingUrl, int timeoutMs) {}
}
