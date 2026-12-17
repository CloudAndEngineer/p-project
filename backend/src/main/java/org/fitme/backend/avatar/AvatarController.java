package org.fitme.backend.avatar;

import java.time.OffsetDateTime;
import java.util.LinkedHashMap;
import java.util.Map;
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

        // avatar.md 1-7(v5): 키 140~200. 얼굴형 · 눈 · 눈썹 · 입 · 컷 · 펌 · 묶음 · 테 색 · 부위 보정은 2026-12-16에 지웠다(V5).
        // 예전 화면이 그 값을 보내도 무시한다.
        Map<String, String> fieldErrors = new LinkedHashMap<>();
        Integer height = Body.integer(b, "heightCm");
        if (b.get("heightCm") != null && (height == null || height < 140 || height > 200))
            fieldErrors.put("body.heightCm", "키는 140~200cm로 입력해 주세요");
        // MVP 성별은 여성 · 남성 둘 중 하나(2026-12-17). "입력하지 않음"은 post-MVP라 새로 저장하지 않는다(예전 값은 그대로 읽는다).
        String gender = Body.str(body, "gender");
        if (!"FEMALE".equals(gender) && !"MALE".equals(gender)) fieldErrors.put("gender", "성별을 골라 주세요");
        if (!fieldErrors.isEmpty()) throw ApiException.fields(fieldErrors);

        jdbc.sql("""
                INSERT INTO avatar (user_id, gender, skin_tone, personal_color, glasses, hair_length, bangs, hair_color,
                    height_cm, build, body_type, value_sources, asset_version, updated_at)
                VALUES (:id, :gender, :skin, :pc, :glasses, :hlen, :bangs, :hcolor, :height, :build, :bone,
                    CAST(:vs AS jsonb), :asset, now())
                ON CONFLICT (user_id) DO UPDATE SET gender = EXCLUDED.gender, skin_tone = EXCLUDED.skin_tone,
                    personal_color = EXCLUDED.personal_color, glasses = EXCLUDED.glasses, hair_length = EXCLUDED.hair_length,
                    bangs = EXCLUDED.bangs, hair_color = EXCLUDED.hair_color, height_cm = EXCLUDED.height_cm,
                    build = EXCLUDED.build, body_type = EXCLUDED.body_type,
                    value_sources = EXCLUDED.value_sources, asset_version = EXCLUDED.asset_version, updated_at = now()
                """)
                .param("id", me.userId())
                .param("gender", gender)
                .param("skin", Body.str(colors, "skinTone"))
                .param("pc", Body.str(body, "personalColor"))
                .param("glasses", Body.str(parts, "glasses"))
                .param("hlen", Body.str(hair, "length"))
                .param("bangs", Body.str(hair, "bangs"))
                .param("hcolor", Body.str(colors, "hairColor"))
                .param("height", height)
                .param("build", Body.str(b, "buildLevel"))
                .param("bone", Body.str(b, "boneType"))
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
            hair.put("bangs", rs.getString("bangs"));
            Map<String, Object> parts = new LinkedHashMap<>();
            parts.put("glasses", rs.getString("glasses"));
            parts.put("hair", hair);
            Map<String, Object> colors = new LinkedHashMap<>();
            colors.put("skinTone", rs.getString("skin_tone"));
            colors.put("hairColor", rs.getString("hair_color"));
            Map<String, Object> body = new LinkedHashMap<>();
            Object h = rs.getObject("height_cm");
            body.put("heightCm", h == null ? null : ((Number) h).intValue());
            body.put("buildLevel", rs.getString("build"));
            body.put("boneType", rs.getString("body_type"));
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
