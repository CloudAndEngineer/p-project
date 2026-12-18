package org.fitme.backend.account;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.UUID;
import org.fitme.backend.TestcontainersConfiguration;
import org.fitme.backend.auth.UserStore;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.mock.web.MockHttpServletRequest;

/** 계정을 삭제하면 이용 기록에서 계정 번호만 지우고 기록은 남긴다(PRD v5 N-14). */
@Import(TestcontainersConfiguration.class)
@SpringBootTest
class AccountDeleteEventTest {

    @Autowired AccountController controller;
    @Autowired UserStore users;
    @Autowired JdbcClient jdbc;

    UUID userWithEvent(String key) {
        UUID id = users.create(key + "@test.fitme", "EMAIL", null, "테스트", "x", true);
        jdbc.sql("INSERT INTO event_log (name, occurred_at, visit_key, user_id, screen_id) VALUES ('screen_viewed', now(), ?, ?, 'H1')").params(key, id).update();
        return id;
    }

    List<UUID> owners(String key) {
        return jdbc.sql("SELECT user_id FROM event_log WHERE visit_key = ?").param(key).query((rs, i) -> rs.getObject(1, UUID.class)).list();
    }

    @Test
    void 탈퇴하면_이용_기록의_계정_번호만_지운다() {
        String gone = "gone-" + UUID.randomUUID(), stay = "stay-" + UUID.randomUUID();
        UUID goneId = userWithEvent(gone), stayId = userWithEvent(stay);

        controller.delete(users.byId(goneId).orElseThrow().principal(), new MockHttpServletRequest());

        assertThat(users.byId(goneId)).isEmpty();
        assertThat(owners(gone)).hasSize(1).containsOnlyNulls();
        assertThat(owners(stay)).containsExactly(stayId);
    }
}
