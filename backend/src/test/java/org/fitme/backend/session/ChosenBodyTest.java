package org.fitme.backend.session;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.UUID;
import org.fitme.backend.TestcontainersConfiguration;
import org.fitme.backend.auth.UserStore;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.simple.JdbcClient;

/** 추천에는 사용자가 고른 체격 · 체형만 들어간다(avatar.md 1-2-2). */
@Import(TestcontainersConfiguration.class)
@SpringBootTest
class ChosenBodyTest {

    @Autowired SessionController sessions;
    @Autowired UserStore users;
    @Autowired JdbcClient jdbc;

    UUID avatar(String build, String bone, String source) {
        UUID id = users.create("body-" + UUID.randomUUID() + "@test.fitme", "EMAIL", null, "테스트", "x", true);
        jdbc.sql("INSERT INTO avatar (user_id, gender, build, body_type, value_sources) VALUES (?, 'FEMALE', ?, ?, CAST(? AS jsonb))")
                .params(id, build, bone, "{\"buildLevel\":\"" + source + "\",\"boneType\":\"" + source + "\"}").update();
        return id;
    }

    @Test
    void 직접_고른_값만_쓴다() {
        UUID chosen = avatar("SLIM", "WAVE", "EDITED");
        assertThat(sessions.buildLevel(chosen)).isEqualTo("SLIM");
        assertThat(sessions.boneType(chosen)).isEqualTo("WAVE");
        for (String source : new String[] {"AI", "CHECK", "DEFAULT"}) {
            UUID old = avatar("VOLUME", "WAVE", source);
            assertThat(sessions.buildLevel(old)).isNull();
            assertThat(sessions.boneType(old)).isNull();
        }
        assertThat(sessions.boneType(avatar("SLIM", "UNKNOWN", "EDITED"))).isNull();
    }

    @Test
    void 고르지_않았으면_비어_있다() {
        UUID none = avatar(null, null, "NONE");
        assertThat(sessions.buildLevel(none)).isNull();
        assertThat(sessions.boneType(none)).isNull();
    }
}
