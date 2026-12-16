package org.fitme.backend.fitting;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.Map;
import java.util.UUID;
import org.fitme.backend.TestcontainersConfiguration;
import org.fitme.backend.auth.AuthUser;
import org.fitme.backend.auth.UserStore;
import org.fitme.backend.common.ApiException;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.simple.JdbcClient;

/** 화면이 작업을 물어보지 않아도(화면을 떠나도) 서버가 결과를 저장하는지 본다. 자동 실행은 끄고 직접 부른다. */
@Import(TestcontainersConfiguration.class)
@SpringBootTest(properties = {
        "fitme.fitting.provider=fake", "fitme.fitting.fake-delay-ms=700",
        "fitme.fitting.poll-interval-ms=0", "fitme.fitting.background-poll-ms=3600000"})
class FittingBackgroundTest {

    @Autowired FittingService service;
    @Autowired UserStore users;
    @Autowired JdbcClient jdbc;

    @Test
    @SuppressWarnings("unchecked")
    void 화면을_떠나도_서버가_결과를_저장하고_만드는_중에는_또_시작하지_않는다() throws Exception {
        String email = "bg-" + UUID.randomUUID() + "@test.fitme";
        AuthUser me = new AuthUser(users.create(email, "EMAIL", null, "테스트", "x", true), email, "USER");
        jdbc.sql("INSERT INTO avatar (user_id, gender, build) VALUES (?, 'FEMALE', 'REGULAR')").param(me.userId()).update();
        assertThat(service.status(me).get("personJob")).isNull();

        Map<String, Object> job = service.createPersonModel(me, Map.of());
        assertThat(job).containsEntry("status", "RUNNING");
        assertThat((Map<String, Object>) service.status(me).get("personJob"))
                .containsEntry("jobId", job.get("jobId")).containsEntry("status", "RUNNING");
        assertThatThrownBy(() -> service.createPersonModel(me, Map.of()))
                .isInstanceOfSatisfying(ApiException.class, e -> assertThat(e.code()).isEqualTo("MODEL_IN_PROGRESS"));

        Thread.sleep(800);
        assertThat(service.status(me).get("model")).isNull();
        service.pollRunning(); // 작업 조회(GET)는 한 번도 하지 않는다

        Map<String, Object> status = service.status(me);
        assertThat((Map<String, Object>) status.get("personJob")).containsEntry("status", "SUCCEEDED");
        assertThat((Map<String, Object>) status.get("model")).containsEntry("source", "GENERATED");
        assertThat(service.createPersonModel(me, Map.of())).containsEntry("status", "RUNNING");
    }
}
