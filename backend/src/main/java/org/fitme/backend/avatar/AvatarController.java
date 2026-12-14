package org.fitme.backend.avatar;

import java.time.OffsetDateTime;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.fitme.backend.auth.AuthUser;
import org.fitme.backend.common.ApiException;
import org.fitme.backend.common.Body;
import org.fitme.backend.common.Json;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * 아바타는 이미지가 아니라 선택값이다(사진 · 랜드마크는 받지 않는다, N-01).
 * 요청 · 응답 모양은 화면의 toPayload()(features/avatar/model/draft.js)와 같다.
 */
@RestController
@RequestMapping("/api/me/avatar")
public class AvatarController {

    static final Set<String> FACE_SHAPES = Set.of("OVAL", "ROUND", "LONG", "SQUARE", "INVERTED_TRIANGLE");

    private final JdbcClient jdbc;

    public AvatarController(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    @GetMapping
    Map<String, Object> get(@AuthenticationPrincipal AuthUser me) {
        Map<String, Object> view = load(jdbc, me.userId());
        if (view == null) throw ApiException.notFound("아바타가 없어요");
        return view;
    }

    @PutMapping
    Map<String, Object> put(@AuthenticationPrincipal AuthUser me, @RequestBody Map<String, Object> body) {
        Map<String, Object> parts = orEmpty(Body.obj(body, "parts"));
        Map<String, Object> hair = orEmpty(Body.obj(parts, "hair"));
        Map<String, Object> colors = orEmpty(Body.obj(body, "colors"));
        Map<String, Object> b = orEmpty(Body.obj(body, "body"));
        Map<String, Object> adjustments = orEmpty(Body.obj(b, "adjustments"));

        // avatar.md 1-7(v5): 키 140~200, 보정값 −1 · 0 · +1, 모르는 얼굴형이면 400
        Map<String, String> fieldErrors = new LinkedHashMap<>();
        Integer height = Body.integer(b, "heightCm");
        if (b.get("heightCm") != null && (height == null || height < 140 || height > 200))
            fieldErrors.put("body.heightCm", "키는 140~200cm로 입력해 주세요");
        adjustments.forEach((k, v) -> {
            Integer n = Body.integer(adjustments, k);
            if (v != null && (n == null || n < -1 || n > 1)) fieldErrors.put("body.adjustments." + k, "보정값은 −1~+1이에요");
        });
        String faceShape = Body.str(parts, "faceShape");
        if (faceShape == null || !FACE_SHAPES.contains(faceShape)) fieldErrors.put("parts.faceShape", "모르는 얼굴형이에요");
        if (!fieldErrors.isEmpty()) throw ApiException.fields(fieldErrors);

        String lid = Body.str(parts, "lid");
        jdbc.sql("""
                INSERT INTO avatar (user_id, gender, face_shape, skin_tone, personal_color, eyes, double_eyelid, eyebrows, mouth,
                    glasses, glasses_color, hair_length, hair_cut, hair_perm, hair_tie, bangs, hair_color, height_cm, build,
                    body_type, body_adjustments, value_sources, asset_version, updated_at)
                VALUES (:id, :gender, :face, :skin, :pc, :eyes, :lid, :brows, :mouth, :glasses, :gcolor, :hlen, :hcut, :hperm,
                    :htie, :bangs, :hcolor, :height, :build, :bone, CAST(:adj AS jsonb), CAST(:vs AS jsonb), :asset, now())
                ON CONFLICT (user_id) DO UPDATE SET gender = EXCLUDED.gender, face_shape = EXCLUDED.face_shape,
                    skin_tone = EXCLUDED.skin_tone, personal_color = EXCLUDED.personal_color, eyes = EXCLUDED.eyes,
                    double_eyelid = EXCLUDED.double_eyelid, eyebrows = EXCLUDED.eyebrows, mouth = EXCLUDED.mouth,
                    glasses = EXCLUDED.glasses, glasses_color = EXCLUDED.glasses_color, hair_length = EXCLUDED.hair_length,
                    hair_cut = EXCLUDED.hair_cut, hair_perm = EXCLUDED.hair_perm, hair_tie = EXCLUDED.hair_tie,
                    bangs = EXCLUDED.bangs, hair_color = EXCLUDED.hair_color, height_cm = EXCLUDED.height_cm,
                    build = EXCLUDED.build, body_type = EXCLUDED.body_type, body_adjustments = EXCLUDED.body_adjustments,
                    value_sources = EXCLUDED.value_sources, asset_version = EXCLUDED.asset_version, updated_at = now()
                """)
                .param("id", me.userId())
                .param("gender", Body.str(body, "gender"))
                .param("face", faceShape)
                .param("skin", Body.str(colors, "skinTone"))
                .param("pc", Body.str(body, "personalColor"))
                .param("eyes", Body.str(parts, "eyes"))
                .param("lid", lid == null ? null : "DOUBLE".equals(lid))
                .param("brows", Body.str(parts, "eyebrows"))
                .param("mouth", Body.str(parts, "mouth"))
                .param("glasses", Body.str(parts, "glasses"))
                .param("gcolor", Body.str(colors, "glassesColor"))
                .param("hlen", Body.str(hair, "length"))
                .param("hcut", Body.str(hair, "cut"))
                .param("hperm", Body.str(hair, "perm"))
                .param("htie", Body.str(hair, "tie"))
                .param("bangs", Body.str(hair, "bangs"))
                .param("hcolor", Body.str(colors, "hairColor"))
                .param("height", height)
                .param("build", Body.str(b, "buildLevel"))
                .param("bone", Body.str(b, "boneType"))
                .param("adj", Json.write(adjustments))
                .param("vs", Json.write(orEmpty(Body.obj(body, "valueSources"))))
                .param("asset", Body.str(body, "assetVersion"))
                .update();
        return load(jdbc, me.userId());
    }

    private static Map<String, Object> orEmpty(Map<String, Object> m) {
        return m == null ? new LinkedHashMap<>() : m;
    }

    /** 저장된 아바타 → 화면 모양. 없으면 null. 추천 엔진도 체형(boneType)을 읽으려고 쓴다. */
    public static Map<String, Object> load(JdbcClient jdbc, UUID userId) {
        return jdbc.sql("SELECT * FROM avatar WHERE user_id = ?").param(userId).query((rs, i) -> {
            Map<String, Object> hair = new LinkedHashMap<>();
            hair.put("length", rs.getString("hair_length"));
            hair.put("cut", rs.getString("hair_cut"));
            hair.put("perm", rs.getString("hair_perm"));
            hair.put("tie", rs.getString("hair_tie"));
            hair.put("bangs", rs.getString("bangs"));
            Map<String, Object> parts = new LinkedHashMap<>();
            parts.put("faceShape", rs.getString("face_shape"));
            parts.put("eyes", rs.getString("eyes"));
            Object lid = rs.getObject("double_eyelid");
            parts.put("lid", lid == null ? null : ((Boolean) lid ? "DOUBLE" : "SINGLE"));
            parts.put("eyebrows", rs.getString("eyebrows"));
            parts.put("mouth", rs.getString("mouth"));
            parts.put("glasses", rs.getString("glasses"));
            parts.put("hair", hair);
            Map<String, Object> colors = new LinkedHashMap<>();
            colors.put("skinTone", rs.getString("skin_tone"));
            colors.put("hairColor", rs.getString("hair_color"));
            colors.put("glassesColor", rs.getString("glasses_color"));
            Map<String, Object> body = new LinkedHashMap<>();
            Object h = rs.getObject("height_cm");
            body.put("heightCm", h == null ? null : ((Number) h).intValue());
            body.put("buildLevel", rs.getString("build"));
            body.put("boneType", rs.getString("body_type"));
            body.put("adjustments", Json.map(rs.getString("body_adjustments")));
            Map<String, Object> view = new LinkedHashMap<>();
            view.put("parts", parts);
            view.put("colors", colors);
            view.put("personalColor", rs.getString("personal_color"));
            view.put("gender", rs.getString("gender"));
            view.put("body", body);
            view.put("valueSources", Json.map(rs.getString("value_sources")));
            view.put("assetVersion", rs.getString("asset_version"));
            view.put("status", "READY");
            view.put("updatedAt", rs.getObject("updated_at", OffsetDateTime.class).toInstant().toString());
            return view;
        }).optional().orElse(null);
    }
}
