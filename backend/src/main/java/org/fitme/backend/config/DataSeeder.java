package org.fitme.backend.config;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.fitme.backend.auth.UserStore;
import org.fitme.backend.common.Json;
import org.fitme.backend.wardrobe.Catalog;
import org.fitme.backend.wardrobe.GarmentStore;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * 시작할 때 넣는 계정(설계 문서 3.6).
 * 운영자: FITME_ADMIN_EMAIL · FITME_ADMIN_PASSWORD가 있을 때만(역할 ADMIN). 비밀번호를 코드에 두지 않는다.
 * 데모: fitme.seed-demo=true면 minji@fitme.app(가짜 API와 같은 계정)에 아바타와 옷 12벌. 배포에서는 끈다.
 */
@Component
public class DataSeeder implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(DataSeeder.class);
    static final String DEMO_EMAIL = "minji@fitme.app";
    static final String DEMO_PASSWORD = "fitme2026";

    /** 가짜 API의 SEED_WARDROBE를 60칸 색 이름으로 옮긴 것 */
    private static final String[][] WARDROBE = {
            {"KNIT", "아이보리"}, {"TEE", "흰색"}, {"SHIRT", "하늘색"}, {"KNIT", "남색"},
            {"DENIM", "청바지색"}, {"SLACKS", "베이지"}, {"DENIM", "검정", "SLIM"},
            {"COAT", "남색"}, {"JACKET", "카키"},
            {"SNEAKERS", "흰색"}, {"LOAFERS", "갈색"}, {"LOAFERS", "검정"},
    };
    // 세 번째 값(있으면)은 핏. 슬림 팬츠는 2026-12-17에 종류가 아니라 DENIM · SLACKS의 핏 SLIM이 되었다.

    private final FitmeProperties props;
    private final UserStore users;
    private final GarmentStore garments;
    private final PasswordEncoder encoder;
    private final JdbcClient jdbc;

    public DataSeeder(FitmeProperties props, UserStore users, GarmentStore garments, PasswordEncoder encoder, JdbcClient jdbc) {
        this.props = props;
        this.users = users;
        this.garments = garments;
        this.encoder = encoder;
        this.jdbc = jdbc;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        FitmeProperties.Admin admin = props.admin();
        if (admin != null && notBlank(admin.email()) && notBlank(admin.password())) {
            String email = admin.email().trim().toLowerCase();
            UUID id = users.byEmail(email).map(UserStore.UserRow::userId)
                    .orElseGet(() -> users.create(email, "EMAIL", null, "운영자", encoder.encode(admin.password()), true));
            users.setRole(id, "ADMIN");
            log.info("운영자 계정을 준비했어요: {}", email);
        }
        if (props.seedDemo() && users.byEmail(DEMO_EMAIL).isEmpty()) {
            UUID id = users.create(DEMO_EMAIL, "EMAIL", null, "민지", encoder.encode(DEMO_PASSWORD), true);
            seedAvatar(id);
            for (String[] g : WARDROBE) seedGarment(id, g[0], g[1], g.length > 2 ? g[2] : null);
            log.info("데모 계정을 넣었어요: {} (fitme.seed-demo=false로 끌 수 있어요)", DEMO_EMAIL);
        }
    }

    private void seedAvatar(UUID id) {
        Map<String, Object> vs = new LinkedHashMap<>();
        for (String k : List.of("skinTone", "hairLength", "heightCm", "buildLevel", "boneType")) vs.put(k, "USER");
        jdbc.sql("""
                INSERT INTO avatar (user_id, gender, skin_tone, personal_color, glasses, hair_length, bangs, hair_color,
                    height_cm, build, body_type, value_sources, asset_version)
                VALUES (?, 'FEMALE', 'SHADE_21', 'UNKNOWN', 'NONE', 'SHOULDER', 'NONE', 'BLACK', 161, 'REGULAR', 'UNKNOWN',
                    CAST(? AS jsonb), 'v5')
                """).params(id, Json.write(vs)).update();
    }

    private void seedGarment(UUID owner, String type, String colorName, String fit) {
        Catalog.Type t = Catalog.type(type);
        Catalog.Cell c = Catalog.cellByName(colorName);
        Map<String, Object> cols = new LinkedHashMap<>();
        cols.put("owner", "MINE");
        cols.put("source", "QUICK");
        cols.put("slot", t.slot());
        cols.put("type", type);
        cols.put("color_base", c.base());
        cols.put("color_step", c.step());
        cols.put("color_hex", c.hex());
        cols.put("color_source", "user");
        cols.put("seasons", t.seasons());
        cols.put("formality", t.formality());
        cols.put("warmth", t.warmth());
        if (fit != null) cols.put("fit", fit);
        cols.put("value_sources", Map.of("type", "USER", "color", "USER", "seasons", "AI", "formality", "AI"));
        garments.insert(owner, cols);
    }

    private static boolean notBlank(String s) {
        return s != null && !s.isBlank();
    }
}
