package org.fitme.backend.share;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.OffsetDateTime;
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

/** 투표를 연 사람은 자기 공유 링크로 표를 낼 수 없다(PRD v5 F-10). 주인의 표는 공유 참여율도 부풀린다 */
@Import(TestcontainersConfiguration.class)
@SpringBootTest
class OwnVoteTest {

    @Autowired PollController controller;
    @Autowired UserStore users;
    @Autowired JdbcClient jdbc;

    record Opened(UUID owner, UUID session, String token, String pollId) {}

    Opened openPoll() {
        UUID owner = users.create("own-vote-" + UUID.randomUUID() + "@test.fitme", "EMAIL", null, "주인", "x", true);
        UUID session = UUID.randomUUID(), token = UUID.randomUUID();
        jdbc.sql("INSERT INTO style_session (session_id, owner_user_id, purpose, share_token) VALUES (?, ?, 'RECOMMEND', ?)")
                .params(session, owner, token).update();
        long id = jdbc.sql("INSERT INTO poll (session_id, question, closes_at) VALUES (?, '뭐 입을까', ?) RETURNING poll_id")
                .params(session, OffsetDateTime.now().plusDays(1)).query(Long.class).single();
        return new Opened(owner, session, token.toString(), String.valueOf(id));
    }

    static AuthUser user(UUID id) {
        return new AuthUser(id, "x@test.fitme", "USER");
    }

    long votes(String pollId) {
        return jdbc.sql("SELECT count(*) FROM vote WHERE poll_id = ?").param(Long.parseLong(pollId)).query(Long.class).single();
    }

    @Test
    void 주인은_자기_투표에_표를_낼_수_없다() {
        Opened p = openPoll();
        assertThatThrownBy(() -> controller.vote(user(p.owner()), p.token(), p.pollId(), "owner-browser", Map.of("choice", "NEITHER")))
                .isInstanceOfSatisfying(ApiException.class, e -> assertThat(e.code()).isEqualTo("OWN_POLL"));
        assertThat(votes(p.pollId())).isZero();
    }

    @Test
    void 로그인하지_않았거나_다른_계정이면_표를_낸다() {
        Opened p = openPoll();
        controller.vote(null, p.token(), p.pollId(), "friend-1", Map.of("choice", "NEITHER"));
        controller.vote(user(UUID.randomUUID()), p.token(), p.pollId(), "friend-2", Map.of("choice", "NEITHER"));
        assertThat(votes(p.pollId())).isEqualTo(2);
    }

    @Test
    void 주인이_링크를_열면_내_투표라고_알려_준다() {
        Opened p = openPoll();
        Map<String, Object> asOwner = controller.visit(user(p.owner()), p.token(), null);
        assertThat(asOwner).containsEntry("mine", true).containsEntry("sessionId", p.session().toString());

        Map<String, Object> asFriend = controller.visit(null, p.token(), null);
        assertThat(asFriend).doesNotContainKeys("mine", "sessionId");
    }
}
