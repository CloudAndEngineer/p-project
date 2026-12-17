package org.fitme.backend.wardrobe;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.util.Base64;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import javax.imageio.ImageIO;
import org.fitme.backend.TestcontainersConfiguration;
import org.fitme.backend.auth.AuthUser;
import org.fitme.backend.auth.UserStore;
import org.fitme.backend.common.ApiException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpStatus;

/** 옷 지우기(R6, DELETE /api/me/garments/{id}): 지운 표시만 하고, 옷장 · 추천 후보에서 빠지며, 남의 옷은 못 지운다. */
@Import(TestcontainersConfiguration.class)
@SpringBootTest
class GarmentDeleteTest {

    @Autowired GarmentController controller;
    @Autowired GarmentStore store;
    @Autowired ImageStore images;
    @Autowired UserStore users;

    AuthUser me;

    @BeforeEach
    void user() {
        me = newUser();
    }

    AuthUser newUser() {
        String email = "garment-" + UUID.randomUUID() + "@test.fitme";
        return new AuthUser(users.create(email, "EMAIL", null, "테스트", "x", true), email, "USER");
    }

    static String png() throws Exception {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        ImageIO.write(new BufferedImage(8, 8, BufferedImage.TYPE_INT_RGB), "png", out);
        return "data:image/png;base64," + Base64.getEncoder().encodeToString(out.toByteArray());
    }

    /** 화면(사진으로 넣기)이 보내는 등록 요청 그대로 한 벌 넣고 garmentId를 돌려준다 */
    @SuppressWarnings("unchecked")
    long register(AuthUser who) throws Exception {
        Map<String, Object> item = Map.of(
                "owner", "mine", "clientRef", UUID.randomUUID().toString(), "type", "TEE", "typeSource", "USER",
                "color", Map.of("hex", "#1A1A1A", "name", "검정", "base", "BLACK", "step", 0, "neutral", true, "source", "photo"),
                "seasons", List.of("SUMMER"), "formality", 2, "needsCheck", false, "entry", "PHOTO", "image", png());
        var res = controller.create(who, Map.of("kind", "REGISTER", "items", List.of(item)));
        var items = (List<Map<String, Object>>) res.getBody().get("items");
        return ((Number) items.get(0).get("garmentId")).longValue();
    }

    @Test
    void 지우면_옷장과_추천_후보에서_빠지고_행과_사진은_남는다() throws Exception {
        long keep = register(me);
        long gone = register(me);
        String imageKey = store.find(me.userId(), gone).map(g -> (String) g.get("imageUrl")).orElseThrow();

        var res = controller.delete(me, gone);

        assertThat(res.getStatusCode()).isEqualTo(HttpStatus.NO_CONTENT);
        // 옷장 목록 · 코디 추천 후보(SessionController가 같은 list를 쓴다) · 옷장 수에서 빠진다
        assertThat(store.list(me.userId(), "MINE")).extracting(g -> ((Number) g.get("garmentId")).longValue())
                .containsExactly(keep);
        assertThat(store.countMine(me.userId())).isEqualTo(1);
        assertThatThrownBy(() -> controller.get(me, gone)).isInstanceOf(ApiException.class)
                .satisfies(e -> assertThat(((ApiException) e).status()).isEqualTo(HttpStatus.NOT_FOUND));
        // 저장한 코디 · 투표에서 "지운 옷"으로 보이도록 행과 사진은 남는다
        var stillThere = store.findAny(me.userId(), gone).orElseThrow();
        assertThat(stillThere.get("deleted")).isEqualTo(true);
        assertThat(stillThere.get("imageUrl")).isEqualTo(imageKey);
    }

    @Test
    void 지운_옷은_다시_지우거나_고칠_수_없다() throws Exception {
        long id = register(me);
        controller.delete(me, id);

        assertThatThrownBy(() -> controller.delete(me, id)).isInstanceOf(ApiException.class)
                .satisfies(e -> assertThat(((ApiException) e).status()).isEqualTo(HttpStatus.NOT_FOUND));
        assertThatThrownBy(() -> controller.patch(me, id, Map.of("formality", 3))).isInstanceOf(ApiException.class)
                .satisfies(e -> assertThat(((ApiException) e).status()).isEqualTo(HttpStatus.NOT_FOUND));
    }

    @Test
    void 남의_옷은_지울_수_없다() throws Exception {
        long mine = register(me);
        AuthUser other = newUser();

        assertThatThrownBy(() -> controller.delete(other, mine)).isInstanceOf(ApiException.class)
                .satisfies(e -> assertThat(((ApiException) e).status()).isEqualTo(HttpStatus.NOT_FOUND));
        assertThat(store.find(me.userId(), mine)).isPresent();
    }
}
