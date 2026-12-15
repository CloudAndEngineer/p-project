package org.fitme.backend.fitting;

import org.fitme.backend.fitting.adapter.FakeFittingProvider;
import org.fitme.backend.fitting.adapter.FashnFittingProvider;
import org.fitme.backend.fitting.port.FittingProvider;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
class FittingConfig {

    private static final Logger log = LoggerFactory.getLogger(FittingConfig.class);

    @Bean
    FittingProvider fittingProvider(FittingProperties props) {
        boolean hasKey = props.fashnApiKey() != null && !props.fashnApiKey().isBlank();
        boolean useFashn = switch (props.provider() == null ? "auto" : props.provider()) {
            case "fashn" -> {
                if (!hasKey) throw new IllegalStateException("FITTING_PROVIDER=fashn인데 FASHN_API_KEY가 비어 있어요");
                yield true;
            }
            case "fake" -> false;
            default -> hasKey;
        };
        log.info("가상 피팅 제공자: {}", useFashn ? "fashn" : "fake(크레딧 0, 겹친 그림)");
        return useFashn ? new FashnFittingProvider(props.fashnBaseUrl(), props.fashnApiKey()) : new FakeFittingProvider(props.fakeDelayMs());
    }
}
