package com.teamzero.fitme.fitting;

import com.teamzero.fitme.common.ApiException;
import com.teamzero.fitme.fitting.adapter.FakeFittingProvider;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class FittingServiceTest {
    private final FittingService service = new FittingService(new FakeFittingProvider(), 0, 60_000);

    private static final PersonModelRequest PERSON = new PersonModelRequest("FEMALE", 163, "REGULAR", "SHADE_21", null, "DARK_BROWN");

    @Test
    void 사람_모델_설명문에_아바타_값이_들어간다() {
        String prompt = PersonPrompt.build(PERSON);
        assertThat(prompt).contains("Full body", "Korean woman", "163 cm", "average build", "dark brown shoulder-length hair");
    }

    @Test
    void 가짜_제공자로_사람_만들기_다음_입혀_보기가_끝난다() throws Exception {
        FittingJob person = waitDone(service.createPersonModel(PERSON).jobId());
        assertThat(person.status()).isEqualTo("SUCCEEDED");
        assertThat(person.imageUrl()).startsWith("data:image/svg+xml;base64,");

        FittingJob tryOn = waitDone(service.createTryOn(new TryOnRequest(person.imageUrl(), "data:image/png;base64,iVBORw0KGgo=", "TOP")).jobId());
        assertThat(tryOn.status()).isEqualTo("SUCCEEDED");
        assertThat(tryOn.kind()).isEqualTo("TRY_ON");
        assertThat(tryOn.provider()).isEqualTo("fake");
    }

    @Test
    void 이미지가_아니면_거절한다() {
        assertThatThrownBy(() -> service.createTryOn(new TryOnRequest("http://insecure.example/a.jpg", "data:image/png;base64,AAAA", null)))
            .isInstanceOf(ApiException.class)
            .hasMessageContaining("https");
    }

    @Test
    void 없는_작업은_404() {
        assertThatThrownBy(() -> service.get("nope")).isInstanceOf(ApiException.class);
    }

    private FittingJob waitDone(String jobId) throws InterruptedException {
        for (int i = 0; i < 40; i++) {
            FittingJob job = service.get(jobId);
            if (!"RUNNING".equals(job.status())) return job;
            Thread.sleep(100);
        }
        throw new AssertionError("작업이 끝나지 않았어요");
    }
}
