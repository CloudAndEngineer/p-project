package org.fitme.backend.fitting;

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
import org.fitme.backend.wardrobe.ImageStore;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.simple.JdbcClient;

/** 가짜 제공자(크레딧 0)로 작업 표 · 내 모델 · 하루 제한 · 소유자 확인 · 엔진 고르기를 본다. */
@Import(TestcontainersConfiguration.class)
@SpringBootTest(properties = {
        "fitme.fitting.provider=fake", "fitme.fitting.fake-delay-ms=0",
        "fitme.fitting.poll-interval-ms=0", "fitme.fitting.background-poll-ms=3600000", "fitme.fitting.daily-limit=3", "fitme.fitting.model-daily-limit=3"})
class FittingServiceTest {

    @Autowired FittingService service;
    @Autowired UserStore users;
    @Autowired JdbcClient jdbc;
    @Autowired ImageStore images;

    AuthUser me;

    @BeforeEach
    void user() {
        String email = "fit-" + UUID.randomUUID() + "@test.fitme";
        me = new AuthUser(users.create(email, "EMAIL", null, "테스트", "x", true), email, "USER");
    }

    void avatar() {
        jdbc.sql("INSERT INTO avatar (user_id, gender, build) VALUES (?, 'FEMALE', 'REGULAR')").param(me.userId()).update();
    }

    static String png() throws Exception {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        ImageIO.write(new BufferedImage(8, 8, BufferedImage.TYPE_INT_RGB), "png", out);
        return "data:image/png;base64," + Base64.getEncoder().encodeToString(out.toByteArray());
    }

    Map<String, Object> waitDone(Map<String, Object> job) throws InterruptedException {
        for (int i = 0; i < 50 && "RUNNING".equals(job.get("status")); i++) {
            Thread.sleep(20);
            job = service.get(me, (String) job.get("jobId"));
        }
        return job;
    }

    @Test
    void 값으로_내_모델을_만들고_그_모델에_옷을_입힌다() throws Exception {
        assertThatThrownBy(() -> service.createTryOn(me, Map.of("garmentImage", png())))
                .isInstanceOfSatisfying(ApiException.class, e -> assertThat(e.code()).isEqualTo("MODEL_REQUIRED"));

        avatar();
        Map<String, Object> person = waitDone(service.createPersonModel(me, Map.of("gender", "FEMALE", "buildLevel", "SLIM")));
        assertThat(person.get("status")).isEqualTo("SUCCEEDED");
        assertThat((String) person.get("imageUrl")).startsWith("/api/images/" + me.userId() + "/");
        @SuppressWarnings("unchecked")
        Map<String, Object> model = (Map<String, Object>) service.status(me).get("model");
        assertThat(model).containsEntry("source", "GENERATED").containsEntry("imageUrl", person.get("imageUrl"));

        Map<String, Object> tryOn = waitDone(service.createTryOn(me, Map.of("garmentImage", png(), "category", "TOP", "prompt", "open jacket")));
        assertThat(tryOn).containsEntry("kind", "TRY_ON").containsEntry("status", "SUCCEEDED").containsEntry("provider", "fake");
    }

    /** 내 모델 한 장을 바로 넣는다. source PHOTO는 예전에 전신 사진 원본을 그대로 저장한 행(#53). */
    String storedModel(AuthUser who, String source) throws Exception {
        String key = images.save(who.userId(), ImageStore.decode(png()));
        jdbc.sql("INSERT INTO person_model (user_id, image_key, source) VALUES (?, ?, ?)").params(who.userId(), key, source).update();
        return key;
    }

    @Test
    void 전신_사진을_보내면_원본이_아니라_새로_만든_모델을_저장한다() throws Exception {
        avatar();
        String photo = png();
        Map<String, Object> job = waitDone(service.createPersonModel(me, Map.of("imageReference", photo, "photoConsent", Map.of("version", "send-test", "photos", List.of("BODY")))));
        assertThat(job).containsEntry("kind", "PERSON_MODEL").containsEntry("status", "SUCCEEDED");
        String key = jdbc.sql("SELECT image_key FROM person_model WHERE user_id = ? AND source = 'GENERATED'").param(me.userId()).query(String.class).single();
        assertThat(images.read(key)).isNotEqualTo(ImageStore.decode(photo).bytes());
    }

    @Test
    void 예전에_저장한_전신_사진_원본은_내_모델로_쓰지_않고_새로_만들면_지운다() throws Exception {
        avatar();
        String oldKey = storedModel(me, "PHOTO");
        assertThat(service.status(me).get("model")).isNull();
        assertThatThrownBy(() -> service.createTryOn(me, Map.of("garmentImage", png(), "category", "TOP")))
                .isInstanceOfSatisfying(ApiException.class, e -> assertThat(e.code()).isEqualTo("MODEL_REQUIRED"));

        waitDone(service.createPersonModel(me, Map.of("imageReference", png(), "photoConsent", Map.of("version", "send-test", "photos", List.of("BODY")))));
        @SuppressWarnings("unchecked")
        Map<String, Object> model = (Map<String, Object>) service.status(me).get("model");
        assertThat(model).containsEntry("source", "GENERATED");
        assertThat(images.read(oldKey)).isNull();

        service.deleteModel(me);
        assertThat(service.status(me).get("model")).isNull();
    }

    @Test
    void 하루_횟수를_넘으면_막고_잘못된_사진과_남의_작업은_거절한다() throws Exception {
        avatar();
        for (int i = 0; i < 3; i++) service.createPersonModel(me, Map.of());
        assertThat(service.status(me)).containsEntry("modelUsedToday", 3).containsEntry("usedToday", 0);
        assertThatThrownBy(() -> service.createPersonModel(me, Map.of()))
                .isInstanceOfSatisfying(ApiException.class, e -> assertThat(e.code()).isEqualTo("DAILY_LIMIT"));

        AuthUser other = new AuthUser(users.create("o-" + UUID.randomUUID() + "@test.fitme", "EMAIL", null, "남", "x", true), "o@t", "USER");
        assertThatThrownBy(() -> service.createTryOn(other, Map.of("personImage", "data:image/gif;base64,R0lGOD", "garmentImage", png())))
                .isInstanceOfSatisfying(ApiException.class, e -> assertThat(e.details().toString()).contains("IMAGE_FORMAT"));
        String myJob = jdbc.sql("SELECT job_id::text FROM ai_job WHERE user_id = ? LIMIT 1").param(me.userId()).query(String.class).single();
        assertThatThrownBy(() -> service.get(other, myJob))
                .isInstanceOfSatisfying(ApiException.class, e -> assertThat(e.code()).isEqualTo("NOT_FOUND"));
    }

    @Test
    void 아바타_만들기와_입혀_보기는_하루_횟수를_따로_세고_실패는_세지_않는다() throws Exception {
        avatar();
        Map<String, Object> made = waitDone(service.createPersonModel(me, Map.of()));
        assertThat(made).containsEntry("credits", 0); // 가짜 제공자는 크레딧 0
        assertThat(service.status(me)).containsEntry("modelUsedToday", 1).containsEntry("usedToday", 0)
                .containsEntry("modelDailyLimit", 3).containsEntry("dailyLimit", 3);

        // 입혀 보기를 다 써도 아바타는 만들 수 있다
        long top = photoGarment(me, "TOP");
        long bottom = photoGarment(me, "BOTTOM");
        long shoes = photoGarment(me, "SHOES");
        waitDone(service.createOutfitTryOn(me, Map.of("garmentIds", List.of(top))));
        waitDone(service.createOutfitTryOn(me, Map.of("garmentIds", List.of(bottom))));
        waitDone(service.createOutfitTryOn(me, Map.of("garmentIds", List.of(shoes))));
        assertThatThrownBy(() -> service.createOutfitTryOn(me, Map.of("garmentIds", List.of(top, bottom))))
                .isInstanceOfSatisfying(ApiException.class, e -> assertThat(e.code()).isEqualTo("DAILY_LIMIT"));
        waitDone(service.createPersonModel(me, Map.of()));
        assertThat(service.status(me)).containsEntry("modelUsedToday", 2).containsEntry("usedToday", 3);

        // 실패한 작업은 크레딧이 들지 않아 세지 않는다
        jdbc.sql("UPDATE ai_job SET status = 'FAILED' WHERE user_id = ? AND kind = 'TRY_ON'").param(me.userId()).update();
        assertThat(service.status(me)).containsEntry("usedToday", 0);
    }

    @Test
    void 동의하지_않은_사진은_거절하고_보낸_사진과_동의_문구_판을_서버에_남긴다() throws Exception {
        avatar();
        // 동의 없이 사진을 보내면 거절(작업도 만들지 않는다)
        assertThatThrownBy(() -> service.createPersonModel(me, Map.of("faceReference", png())))
                .isInstanceOfSatisfying(ApiException.class, e -> assertThat(e.details().toString()).contains("faceReference=CONSENT_REQUIRED"));
        assertThatThrownBy(() -> service.createPersonModel(me, Map.of("faceReference", png(), "imageReference", png(),
                "photoConsent", Map.of("version", "send-test", "photos", List.of("FACE")))))
                .isInstanceOfSatisfying(ApiException.class, e -> assertThat(e.details().toString()).contains("imageReference=CONSENT_REQUIRED"));
        assertThat(service.status(me)).containsEntry("modelUsedToday", 0);

        waitDone(service.createPersonModel(me, Map.of("faceReference", png(), "imageReference", png(),
                "photoConsent", Map.of("version", "send-test", "photos", List.of("FACE", "BODY")))));
        waitDone(service.createPersonModel(me, Map.of()));
        // 기록은 서버에만 남는다: 사진을 보낸 작업에 종류 · 문구 판, 사진 없이 만든 작업은 비어 있다
        List<String> rows = jdbc.sql("SELECT coalesce(sent_photos, '-') || '/' || coalesce(consent_version, '-') FROM ai_job WHERE user_id = ? AND kind = 'PERSON_MODEL' ORDER BY created_at")
                .param(me.userId()).query(String.class).list();
        assertThat(rows).containsExactly("FACE,BODY/send-test", "-/-");
    }

    @Test
    void 크레딧_예상값은_요금표를_따른다() {
        assertThat(FittingService.personCredits(false)).isEqualTo(1); // 사진 없음 · 전신 참조만
        assertThat(FittingService.personCredits(true)).isEqualTo(3); // 얼굴 참조(전신과 함께여도)
        assertThat(FittingService.tryOnCredits("V16")).isEqualTo(1);
        assertThat(FittingService.tryOnCredits("MAX")).isEqualTo(2);
    }

    @Test
    void 사진_없는_옷은_입혀_볼_수_없다() throws Exception {
        storedModel(me, "GENERATED");
        long garmentId = jdbc.sql("INSERT INTO garment (owner_user_id, owner, source, slot, type) VALUES (?, 'MINE', 'QUICK', 'TOP', 'TSHIRT') RETURNING garment_id")
                .param(me.userId()).query(Long.class).single();
        assertThatThrownBy(() -> service.createTryOn(me, Map.of("garmentId", garmentId)))
                .isInstanceOfSatisfying(ApiException.class, e -> assertThat(e.code()).isEqualTo("GARMENT_PHOTO_REQUIRED"));
    }

    @Test
    void 아바타가_없으면_사람_모델을_만들지_않는다() {
        assertThatThrownBy(() -> service.createPersonModel(me, Map.of("gender", "MALE")))
                .isInstanceOfSatisfying(ApiException.class, e -> assertThat(e.code()).isEqualTo("AVATAR_REQUIRED"));
        assertThat(service.status(me)).containsEntry("usedToday", 0);
    }

    @Test
    void 엔진은_옷_종류로_고르고_더_정확하게는_Max다() throws Exception {
        assertThat(FittingService.engineFor("TOP", false)).isEqualTo("V16");
        assertThat(FittingService.engineFor("BOTTOM", false)).isEqualTo("V16");
        assertThat(FittingService.engineFor("ONEPIECE", false)).isEqualTo("V16");
        assertThat(FittingService.engineFor("SHOES", false)).isEqualTo("MAX");
        assertThat(FittingService.engineFor("OUTER", false)).isEqualTo("MAX");
        assertThat(FittingService.engineFor("TOP", true)).isEqualTo("MAX");

        storedModel(me, "GENERATED");
        assertThatThrownBy(() -> service.createTryOn(me, Map.of("garmentImage", png())))
                .isInstanceOfSatisfying(ApiException.class, e -> assertThat(e.details().toString()).contains("category"));
        Map<String, Object> shoes = waitDone(service.createTryOn(me, Map.of("garmentImage", png(), "category", "SHOES")));
        assertThat(shoes).containsEntry("status", "SUCCEEDED");
    }

    long photoGarment(AuthUser who, String slot) throws Exception {
        String key = images.save(who.userId(), ImageStore.decode(png()));
        return jdbc.sql("INSERT INTO garment (owner_user_id, owner, source, slot, type, image_key) VALUES (?, 'MINE', 'PHOTO', ?, 'X', ?) RETURNING garment_id")
                .params(who.userId(), slot, key).query(Long.class).single();
    }

    @Test
    void 코디_한_벌을_한_장으로_모아_한_번에_입히고_횟수는_1회다() throws Exception {
        long top = photoGarment(me, "TOP");
        long bottom = photoGarment(me, "BOTTOM");
        long outer = photoGarment(me, "OUTER");
        storedModel(me, "GENERATED");
        Map<String, Object> job = waitDone(service.createOutfitTryOn(me, Map.of("garmentIds", List.of(top, bottom, outer))));
        assertThat(job).containsEntry("kind", "TRY_ON").containsEntry("status", "SUCCEEDED");
        assertThat(service.status(me)).containsEntry("usedToday", 1);

        long top2 = photoGarment(me, "TOP");
        assertThatThrownBy(() -> service.createOutfitTryOn(me, Map.of("garmentIds", List.of(top, top2))))
                .isInstanceOfSatisfying(ApiException.class, e -> assertThat(e.details().toString()).contains("SAME_SLOT"));
        assertThatThrownBy(() -> service.createOutfitTryOn(me, Map.of("garmentIds", List.of())))
                .isInstanceOfSatisfying(ApiException.class, e -> assertThat(e.details().toString()).contains("garmentIds"));
        long quick = jdbc.sql("INSERT INTO garment (owner_user_id, owner, source, slot, type) VALUES (?, 'MINE', 'QUICK', 'SHOES', 'SNEAKERS') RETURNING garment_id")
                .param(me.userId()).query(Long.class).single();
        assertThatThrownBy(() -> service.createOutfitTryOn(me, Map.of("garmentIds", List.of(top, quick))))
                .isInstanceOfSatisfying(ApiException.class, e -> assertThat(e.code()).isEqualTo("GARMENT_PHOTO_REQUIRED"));

        AuthUser other = new AuthUser(users.create("o-" + UUID.randomUUID() + "@test.fitme", "EMAIL", null, "남", "x", true), "o@t", "USER");
        storedModel(other, "GENERATED");
        assertThatThrownBy(() -> service.createOutfitTryOn(other, Map.of("garmentIds", List.of(top))))
                .isInstanceOfSatisfying(ApiException.class, e -> assertThat(e.code()).isEqualTo("NOT_FOUND"));
    }

    @Test
    void 사진_없는_옷은_견본_옷_사진으로_입히고_같은_코디는_다시_보내지_않는다() throws Exception {
        long top = photoGarment(me, "TOP");
        long shoes = jdbc.sql("INSERT INTO garment (owner_user_id, owner, source, slot, type) VALUES (?, 'MINE', 'QUICK', 'SHOES', 'SNEAKERS') RETURNING garment_id")
                .param(me.userId()).query(Long.class).single();
        // 내 모델이 없으면 결과도 없다(화면은 예시 모델)
        assertThat(service.findOutfitTryOn(me, List.of(top, shoes), null)).containsEntry("job", null);

        storedModel(me, "GENERATED");
        assertThat(service.findOutfitTryOn(me, List.of(top, shoes), null)).containsEntry("job", null);
        Map<String, Object> body = Map.of("garmentIds", List.of(shoes, top), "sampleImages", Map.of(String.valueOf(shoes), png()));
        Map<String, Object> job = waitDone(service.createOutfitTryOn(me, body));
        assertThat(job).containsEntry("status", "SUCCEEDED");
        assertThat(service.status(me)).containsEntry("usedToday", 1);

        // 같은 조합(순서만 다름)은 새로 보내지 않고 그 결과를 돌려준다. 하루 횟수도 그대로
        Map<String, Object> again = service.createOutfitTryOn(me, Map.of("garmentIds", List.of(top, shoes), "sampleImages", Map.of(String.valueOf(shoes), png())));
        assertThat(again).containsEntry("jobId", job.get("jobId"));
        assertThat(service.status(me)).containsEntry("usedToday", 1);
        @SuppressWarnings("unchecked")
        Map<String, Object> found = (Map<String, Object>) service.findOutfitTryOn(me, List.of(top, shoes), null).get("job");
        assertThat(found).containsEntry("jobId", job.get("jobId")).containsEntry("imageUrl", job.get("imageUrl"));
        // 다른 조합은 결과가 없다
        assertThat(service.findOutfitTryOn(me, List.of(top), null)).containsEntry("job", null);
        // 견본 사진이 이상하면 거절
        assertThatThrownBy(() -> service.createOutfitTryOn(me, Map.of("garmentIds", List.of(shoes), "sampleImages", Map.of(String.valueOf(shoes), "data:image/gif;base64,R0lGOD"))))
                .isInstanceOfSatisfying(ApiException.class, e -> assertThat(e.details().toString()).contains("sampleImages"));

        // 내 모델을 새로 만들면 예전 결과는 쓰지 않는다
        jdbc.sql("DELETE FROM person_model WHERE user_id = ?").param(me.userId()).update();
        storedModel(me, "GENERATED");
        assertThat(service.findOutfitTryOn(me, List.of(top, shoes), null)).containsEntry("job", null);
        Map<String, Object> fresh = service.createOutfitTryOn(me, body);
        assertThat(fresh.get("jobId")).isNotEqualTo(job.get("jobId"));
        assertThat(service.status(me)).containsEntry("usedToday", 2);
    }

    @Test
    void 내_모델이_없으면_고른_예시_모델에_입히고_내_모델을_만들면_따로_입힌다() throws Exception {
        long top = photoGarment(me, "TOP");
        long bottom = photoGarment(me, "BOTTOM");
        List<Long> ids = List.of(top, bottom);

        // 내 모델 없이 여성 예시 모델(기본값)에 입힌다
        Map<String, Object> female = waitDone(service.createOutfitTryOn(me, Map.of("garmentIds", ids)));
        assertThat(female).containsEntry("kind", "TRY_ON").containsEntry("status", "SUCCEEDED");
        assertThat(service.status(me)).containsEntry("usedToday", 1);
        assertThat(jdbc.sql("SELECT model_key FROM ai_job WHERE job_id = ?").param(UUID.fromString((String) female.get("jobId"))).query(String.class).single())
                .isEqualTo("sample:FEMALE");
        @SuppressWarnings("unchecked")
        Map<String, Object> found = (Map<String, Object>) service.findOutfitTryOn(me, ids, "FEMALE").get("job");
        assertThat(found).containsEntry("jobId", female.get("jobId"));
        assertThat(service.findOutfitTryOn(me, ids, null).get("job")).isNotNull(); // 고르지 않으면 여성

        // 남성 예시 모델은 다른 결과다. 같은 조합을 다시 보내면 새로 보내지 않는다
        assertThat(service.findOutfitTryOn(me, ids, "MALE")).containsEntry("job", null);
        Map<String, Object> male = waitDone(service.createOutfitTryOn(me, Map.of("garmentIds", ids, "sampleModel", "MALE")));
        assertThat(male.get("jobId")).isNotEqualTo(female.get("jobId"));
        assertThat(service.createOutfitTryOn(me, Map.of("garmentIds", ids, "sampleModel", "MALE"))).containsEntry("jobId", male.get("jobId"));
        assertThat(service.status(me)).containsEntry("usedToday", 2);

        // 내 모델을 만들면 예시 모델 결과는 쓰지 않고, sampleModel을 보내도 내 모델에 입힌다
        storedModel(me, "GENERATED");
        assertThat(service.findOutfitTryOn(me, ids, "FEMALE")).containsEntry("job", null);
        Map<String, Object> own = waitDone(service.createOutfitTryOn(me, Map.of("garmentIds", ids, "sampleModel", "FEMALE")));
        assertThat(own.get("jobId")).isNotIn(female.get("jobId"), male.get("jobId"));
        assertThat(jdbc.sql("SELECT model_key FROM ai_job WHERE job_id = ?").param(UUID.fromString((String) own.get("jobId"))).query(String.class).single())
                .doesNotStartWith("sample:");
        // 공유 투표용 사진은 내 모델에 입힌 것만
        assertThat(service.outfitTryOnKey(me.userId(), ids)).isPresent();
    }

    @Test
    void 코디_지시문은_아우터를_열어_입히고_없는_옷은_원래대로_둔다() {
        String p = FittingService.outfitPrompt(java.util.Set.of("OUTER", "TOP", "BOTTOM"));
        assertThat(p).contains("the outerwear, the top, the bottoms", "open at the front over the top", "Keep the original shoes", "Keep the face");
        assertThat(FittingService.outfitPrompt(java.util.Set.of("ONEPIECE", "SHOES"))).contains("the one-piece, the shoes").doesNotContain("original");
        String board = OutfitBoard.compose(Map.of("TOP", Base64.getDecoder().decode("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==")));
        assertThat(board).startsWith("data:image/jpeg;base64,");
    }

    static final PersonPrompt.Values ALL = new PersonPrompt.Values("FEMALE", "VOLUME", "SHADE_25", "CHEST", "CHOCO", "WAVE", "FULL", "ROUND");
    static final String[] FACE_WORDS = {"tan skin", "chocolate brown", "down to the chest", "full bangs", "round glasses"};
    static final String[] BODY_WORDS = {"plus-size", "fuller hips"};

    @Test
    void 설명문은_사진이_없으면_고른_값을_모두_넣고_빈_값만_기본값으로_채운다() {
        assertThat(PersonPrompt.build(ALL, false, false)).contains(FACE_WORDS).contains(BODY_WORDS).doesNotContain("cm tall");
        String bare = PersonPrompt.build(new PersonPrompt.Values("MALE", null, null, null, null, null, null, null), false, false);
        assertThat(bare).contains("Korean man", "black short hair above the ears", "average build").doesNotContain(", ,");
    }

    @Test
    void 설명문은_사진이_보여_주는_부분을_넣지_않는다() {
        var body = new PersonPrompt.Values("FEMALE", "VOLUME", null, null, null, "WAVE", null, null);
        assertThat(PersonPrompt.build(body, true, false)).contains(BODY_WORDS).doesNotContain("skin", "hair", "glasses");
        assertThat(PersonPrompt.build(ALL, false, true)).contains(FACE_WORDS).doesNotContain("build", "hips");
        assertThat(PersonPrompt.build(body, true, true)).contains("Korean woman").doesNotContain("build", "hips", "skin", "hair", "glasses", ", ,");
    }

    @Test
    void 얼굴_사진이_있으면_머리카락과_안경을_보내도_넣지_않는다() {
        assertThat(PersonPrompt.build(ALL, true, true)).doesNotContain(FACE_WORDS).doesNotContain("hair", "bangs", "glasses");
    }

    @Test
    void 얼굴_사진이_있으면_저장된_얼굴_값으로_채우지_않는다() {
        jdbc.sql("INSERT INTO avatar (user_id, gender, skin_tone, hair_color, glasses) VALUES (?, 'FEMALE', 'SHADE_25', 'CHOCO', 'ROUND')").param(me.userId()).update();
        assertThat(service.personValues(me.userId(), Map.of(), false)).extracting("skinTone", "hairColor", "glasses").containsExactly("SHADE_25", "CHOCO", "ROUND");
        assertThat(service.personValues(me.userId(), Map.of("hairColor", "BLACK"), true)).extracting("skinTone", "hairColor", "glasses").containsExactly(null, "BLACK", null);
    }
}
