package com.teamzero.fitme.fitting;

import com.teamzero.fitme.fitting.adapter.FakeFittingProvider;
import com.teamzero.fitme.fitting.adapter.FashnFittingProvider;
import com.teamzero.fitme.fitting.port.FittingProvider;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/** 제공자 고르기: provider=auto면 키가 있을 때 fashn, 없을 때 fake */
@Configuration
class FittingConfig {
    private static final Logger log = LoggerFactory.getLogger(FittingConfig.class);

    @Bean
    FittingProvider fittingProvider(
        @Value("${fitme.fitting.provider}") String provider,
        @Value("${fitme.fitting.fashn.api-key}") String apiKey,
        @Value("${fitme.fitting.fashn.base-url}") String baseUrl,
        @Value("${fitme.fitting.fashn.try-on-model}") String tryOnModel,
        @Value("${fitme.fitting.fashn.try-on-mode}") String tryOnMode
    ) {
        boolean hasKey = apiKey != null && !apiKey.isBlank();
        boolean useFashn = switch (provider) {
            case "fashn" -> {
                if (!hasKey) throw new IllegalStateException("FITTING_PROVIDER=fashn인데 FASHN_API_KEY가 비어 있어요");
                yield true;
            }
            case "fake" -> false;
            default -> hasKey;
        };
        log.info("가상 피팅 제공자: {}", useFashn ? "fashn" : "fake");
        return useFashn ? new FashnFittingProvider(baseUrl, apiKey, tryOnModel, tryOnMode) : new FakeFittingProvider();
    }
}
