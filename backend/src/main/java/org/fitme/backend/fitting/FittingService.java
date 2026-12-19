package org.fitme.backend.fitting;

import java.time.ZonedDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.function.Supplier;
import java.util.stream.Collectors;
import org.fitme.backend.auth.AuthUser;
import org.fitme.backend.common.ApiException;
import org.fitme.backend.common.Body;
import org.fitme.backend.common.Kst;
import org.fitme.backend.fitting.port.FittingProvider;
import org.fitme.backend.fitting.port.FittingProvider.ProviderPoll;
import org.fitme.backend.fitting.port.FittingProvider.ProviderRejected;
import org.fitme.backend.wardrobe.ImageStore;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

/**
 * 가상 피팅(실사 사람 모델 · 입혀 보기). [제안] docs/research/virtual-fitting.md 2장 · 4장.
 * - 작업은 ai_job 표(kind PERSON_MODEL · TRY_ON)에 둔다. 화면이 GET으로 물어볼 때, 그리고 화면을 떠나도
 *   결과가 저장되도록 pollRunning()이 몇 초마다 제공자에게 결과를 확인한다.
 * - 결과 이미지는 끝나자마자 ImageStore로 복사한다(FASHN CDN은 3일 뒤 삭제).
 * - "내 모델"(person_model 표): 만든 사람 모델 한 장. 입혀 보기의 기본 사람 이미지다.
 *   예전에 전신 사진 원본을 그대로 저장한 행(source PHOTO)은 내 모델로 쓰지 않는다. 새로 만들면 원본 파일까지 지워진다(#53).
 * - 비용: 사용자당 하루 입혀 보기 dailyLimit번 · 내 모델 만들기 modelDailyLimit번을 따로 센다(한국 시간, 실패는 세지 않음).
 *   운영자는 제한 없음. 작업마다 쓴 크레딧(요금표 기준 예상값)을 ai_job.credits에 남긴다.
 */
@Service
public class FittingService {

    private static final Logger log = LoggerFactory.getLogger(FittingService.class);
    /** FASHN base64 입력 한도 10MB */
    static final int MAX_INPUT_BYTES = 10 * 1024 * 1024;
    private static final Set<String> GENDERS = Set.of("FEMALE", "MALE");
    private static final Set<String> BUILDS = Set.of("SLIM", "REGULAR", "VOLUME", "MUSCULAR");
    /** 옷 종류(garment.slot과 같은 코드) */
    private static final Set<String> CATEGORIES = Set.of("TOP", "BOTTOM", "ONEPIECE", "OUTER", "SHOES");
    /** v1.6이 입힐 수 있는 종류. 나머지(신발 · 아우터)는 Max */
    private static final Set<String> V16_CATEGORIES = Set.of("TOP", "BOTTOM", "ONEPIECE");

    private final JdbcClient jdbc;
    private final ImageStore images;
    private final FittingProvider provider;
    private final FittingProperties props;

    public FittingService(JdbcClient jdbc, ImageStore images, FittingProvider provider, FittingProperties props) {
        this.jdbc = jdbc;
        this.images = images;
        this.provider = provider;
        this.props = props;
    }

    // ── 상태 · 내 모델 ─────────────────────────────────────────

    public Map<String, Object> status(AuthUser me) {
        Map<String, Object> v = new LinkedHashMap<>();
        v.put("provider", provider.name());
        v.put("dailyLimit", me.admin() ? null : props.dailyLimit());
        v.put("usedToday", usedToday(me.userId(), "TRY_ON"));
        v.put("modelDailyLimit", me.admin() ? null : props.modelDailyLimit());
        v.put("modelUsedToday", usedToday(me.userId(), "PERSON_MODEL"));
        v.put("model", model(me.userId()).orElse(null));
        v.put("personJob", latestPersonJob(me.userId()).orElse(null));
        return v;
    }

    /** 가장 최근의 내 모델 만들기 작업. 화면을 떠났다 돌아와도 만드는 중 · 실패를 이어서 보여 준다. 제공자에게는 묻지 않는다. */
    private Optional<Map<String, Object>> latestPersonJob(UUID userId) {
        return jdbc.sql("SELECT job_id FROM ai_job WHERE user_id = ? AND kind = 'PERSON_MODEL' ORDER BY created_at DESC LIMIT 1")
                .param(userId).query(UUID.class).optional().map(id -> view(row(userId, id)));
    }

    private Optional<Map<String, Object>> model(UUID userId) {
        return jdbc.sql("SELECT image_key, source FROM person_model WHERE user_id = ? AND source = 'GENERATED'").param(userId)
                .query((rs, i) -> {
                    Map<String, Object> m = new LinkedHashMap<>();
                    m.put("imageUrl", ImageStore.url(rs.getString("image_key")));
                    m.put("source", rs.getString("source"));
                    return m;
                }).optional();
    }

    public void deleteModel(AuthUser me) {
        jdbc.sql("SELECT image_key FROM person_model WHERE user_id = ?").param(me.userId()).query(String.class).optional()
                .ifPresent(images::deleteQuietly);
        jdbc.sql("DELETE FROM person_model WHERE user_id = ?").param(me.userId()).update();
    }

    private void replaceModel(UUID userId, String key) {
        Optional<String> old = jdbc.sql("SELECT image_key FROM person_model WHERE user_id = ?").param(userId).query(String.class).optional();
        jdbc.sql("""
                INSERT INTO person_model (user_id, image_key, source, updated_at) VALUES (?, ?, 'GENERATED', now())
                ON CONFLICT (user_id) DO UPDATE SET image_key = EXCLUDED.image_key, source = EXCLUDED.source, updated_at = now()
                """).params(userId, key).update();
        old.filter(k -> !k.equals(key)).ifPresent(images::deleteQuietly);
    }

    // ── 작업 만들기 ──────────────────────────────────────────

    /**
     * 설명문 + 동의한 얼굴 · 전신 참조로 사람 모델 만들기(fast 1k). 본문 값이 없으면 저장된 아바타 값을 쓴다.
     * 사진이 보여 주는 값은 설명문에 넣지 않는다(PRD 5-1, PersonPrompt).
     * 만드는 중이면 새로 시작하지 않는다(크레딧이 두 번 나가고, 먼저 시작한 결과가 나중 결과를 덮을 수 있다).
     * 아바타가 없으면 기본값으로 만들지 않는다(크레딧을 쓰고 나와 닮지 않은 사람이 나온다, virtual-fitting.md 4-3).
     * 사진은 화면에서 동의한 것만 받는다: photoConsent {version, photos: ["FACE", "BODY"]}에 없는 사진이 오면 거절하고,
     * 보낸 사진 종류 · 문구 판을 작업에 남긴다(PRD F-20, 이슈 #56 A3).
     */
    public Map<String, Object> createPersonModel(AuthUser me, Map<String, Object> body) {
        if (latestPersonJob(me.userId()).filter(j -> "RUNNING".equals(j.get("status"))).isPresent())
            throw ApiException.conflict("MODEL_IN_PROGRESS", "아바타를 이미 만들고 있어요. 끝나면 다시 만들 수 있어요");
        checkDailyLimit(me, "PERSON_MODEL");
        String image = Body.str(body, "imageReference");
        String face = Body.str(body, "faceReference");
        PersonPrompt.Values values = personValues(me.userId(), body, face != null);
        if (image != null) input("imageReference", image);
        if (face != null) input("faceReference", face);
        String sent = sentPhotos(body, face != null, image != null);
        String version = sent == null ? null : Body.str(Body.obj(body, "photoConsent"), "version");
        var spec = new FittingProvider.PersonSpec(PersonPrompt.build(values, face != null, image != null), image, face);
        Map<String, Object> job = start(me.userId(), "PERSON_MODEL", null, null, null, personCredits(face != null), () -> provider.submitPersonModel(spec));
        jdbc.sql("UPDATE ai_job SET sent_photos = ?, consent_version = ? WHERE job_id = ?::uuid")
                .params(sent, version, job.get("jobId")).update();
        return job;
    }

    /** 보낸 사진마다 동의가 있는지 확인하고 보낸 종류("FACE,BODY")를 돌려준다. 보낸 사진이 없으면 null */
    static String sentPhotos(Map<String, Object> body, boolean face, boolean bodyPhoto) {
        if (!face && !bodyPhoto) return null;
        Map<String, Object> consent = Body.obj(body, "photoConsent");
        String version = consent == null ? null : Body.str(consent, "version");
        List<String> agreed = consent == null ? null : Body.strings(consent, "photos");
        if (agreed == null) agreed = List.of();
        Map<String, String> errors = new LinkedHashMap<>();
        if (face && (version == null || !agreed.contains("FACE"))) errors.put("faceReference", "CONSENT_REQUIRED");
        if (bodyPhoto && (version == null || !agreed.contains("BODY"))) errors.put("imageReference", "CONSENT_REQUIRED");
        if (version != null && version.length() > 40) errors.put("photoConsent", "TOO_LONG");
        if (!errors.isEmpty()) throw ApiException.fields(errors);
        return face && bodyPhoto ? "FACE,BODY" : face ? "FACE" : "BODY";
    }

    /**
     * 입혀 보기. 사람: personImage(data URI) 또는 내 모델. 옷: garmentId(사진 있는 내 옷) 또는 garmentImage(data URI) + category.
     * 엔진은 옷 종류로 고른다(virtual-fitting.md 2장): 상의 · 하의 · 원피스는 v1.6, 신발 · 아우터는 Max.
     * precise=true([더 정확하게])면 그 옷만 Max로 다시 입힌다.
     */
    public Map<String, Object> createTryOn(AuthUser me, Map<String, Object> body) {
        String personImage = Body.str(body, "personImage");
        if (personImage != null) input("personImage", personImage);
        else personImage = modelDataUri(me.userId());

        Long garmentId = garmentId(body);
        String garmentImage;
        String category;
        if (garmentId != null) {
            Garment g = garment(me.userId(), garmentId);
            garmentImage = g.dataUri();
            category = g.slot() != null ? g.slot() : requiredCategory(body);
        } else {
            garmentImage = Body.str(body, "garmentImage");
            if (garmentImage == null) throw ApiException.fields(Map.of("garmentId", "REQUIRED"));
            input("garmentImage", garmentImage);
            category = requiredCategory(body);
        }
        String prompt = Body.str(body, "prompt");
        if (prompt != null && prompt.length() > 300) throw ApiException.fields(Map.of("prompt", "TOO_LONG"));
        var spec = new FittingProvider.TryOnSpec(
                engineFor(category, Boolean.TRUE.equals(body.get("precise"))),
                personImage, garmentImage, category,
                oneOf(body, "quality", Set.of("FAST", "BALANCED", "QUALITY"), "BALANCED"),
                prompt);
        checkDailyLimit(me, "TRY_ON");
        return start(me.userId(), "TRY_ON", garmentId, null, null, tryOnCredits(spec.engine()), () -> provider.submitTryOn(spec));
    }

    /**
     * 코디 한 벌을 내 모델에 한 번에 입힌다(C3 실제처럼 입혀 보기). 옷 사진들을 바닥에 펼친 한 장(OutfitBoard)으로 모아
     * tryon-max 한 번에 보낸다. FASHN 문서가 코디 전체는 "한 장으로 한 번에"를 권하고, 한 벌씩 이어 입히면
     * 얼굴 · 앞서 입힌 옷이 단계마다 조금씩 다시 그려진다. 하루 횟수는 1회(이슈 #56 C1).
     * 같은 슬롯은 한 벌만(코디는 슬롯마다 한 벌).
     * 사진 없이 빠르게 넣은 옷은 화면이 만든 견본 옷 사진(sampleImages: {"옷 ID": data URI})으로 대신 입힌다(2026-12-16 팀 결정).
     * 같은 내 모델 · 같은 옷 조합을 이미 입혔거나 입히는 중이면 새로 보내지 않고 그 작업을 돌려준다(크레딧 · 하루 횟수 보호).
     * [더 정확하게](precise)는 늘 새로 입힌다.
     * 내 모델이 없으면 예시 모델(sampleModel: FEMALE · MALE, 기본 FEMALE)에 입힌다(2026-12-19). 내 모델이 있으면 sampleModel은 보지 않는다.
     */
    public Map<String, Object> createOutfitTryOn(AuthUser me, Map<String, Object> body) {
        List<Long> ids = garmentIds(body);
        Map<?, ?> samples = body.get("sampleImages") instanceof Map<?, ?> m ? m : Map.of();
        List<OutfitItem> items = outfitItems(me.userId(), ids);
        Map<String, byte[]> bySlot = new LinkedHashMap<>();
        for (OutfitItem g : items) {
            byte[] bytes;
            if (g.imageKey() != null) {
                bytes = images.read(g.imageKey());
                if (bytes == null || imageExt(bytes) == null) throw ApiException.conflict("GARMENT_PHOTO_REQUIRED", "사진을 붙이면 입혀 볼 수 있어요");
            } else {
                if (!(samples.get(String.valueOf(g.garmentId())) instanceof String sample))
                    throw ApiException.conflict("GARMENT_PHOTO_REQUIRED", "사진을 붙이면 입혀 볼 수 있어요");
                bytes = input("sampleImages", sample).bytes();
            }
            bySlot.put(g.slot(), bytes);
        }
        String modelKey = outfitModelKey(me.userId(), sampleModel(body.get("sampleModel")));
        String outfitKey = outfitKey(items);
        boolean precise = Boolean.TRUE.equals(body.get("precise"));
        if (!precise) {
            Optional<UUID> reused = reusableOutfitJob(me.userId(), outfitKey, modelKey);
            if (reused.isPresent()) return get(me.userId(), reused.get());
        }
        String personImage = modelKey.startsWith(SAMPLE_MODEL_PREFIX)
                ? sampleModelDataUri(modelKey.substring(SAMPLE_MODEL_PREFIX.length()))
                : storedDataUri(modelKey, () -> ApiException.conflict("MODEL_REQUIRED", "먼저 내 모델을 만들어 주세요"));
        var spec = new FittingProvider.TryOnSpec("MAX", personImage, OutfitBoard.compose(bySlot), "OUTFIT",
                precise ? "QUALITY" : "BALANCED", outfitPrompt(bySlot.keySet()));
        checkDailyLimit(me, "TRY_ON");
        return start(me.userId(), "TRY_ON", null, outfitKey, modelKey, tryOnCredits(spec.engine()), () -> provider.submitTryOn(spec));
    }

    /**
     * 이 코디를 지금 내 모델에 입힌 결과(또는 입히는 중인 작업). 없으면 job은 null. 크레딧을 쓰지 않는다.
     * 화면(코디 결과 · 투표 결과 · 옷장)이 같은 코디를 다시 입히지 않고 이 사진을 보인다.
     * 내 모델이 없으면 그 예시 모델(sampleModel)에 입힌 결과를 찾는다.
     */
    public Map<String, Object> findOutfitTryOn(AuthUser me, List<Long> garmentIds, String sampleModel) {
        List<Long> ids = garmentIds(Map.of("garmentIds", garmentIds));
        List<OutfitItem> items = outfitItems(me.userId(), ids);
        String modelKey = outfitModelKey(me.userId(), sampleModel(sampleModel));
        Map<String, Object> v = new LinkedHashMap<>();
        v.put("job", reusableOutfitJob(me.userId(), outfitKey(items), modelKey).map(id -> get(me.userId(), id)).orElse(null));
        return v;
    }

    /** 예시 모델에 입힌 작업의 model_key 앞부분. 뒤에 FEMALE · MALE이 붙는다. 내 모델 이미지 키와 섞이지 않는다 */
    static final String SAMPLE_MODEL_PREFIX = "sample:";

    /** 입힐 사람: 내 모델이 있으면 그 이미지 키, 없으면 예시 모델(sample:FEMALE · sample:MALE) */
    private String outfitModelKey(UUID userId, String sampleModel) {
        return personModelKey(userId).orElse(SAMPLE_MODEL_PREFIX + sampleModel);
    }

    private static String sampleModel(Object v) {
        return v instanceof String s && GENDERS.contains(s) ? s : "FEMALE";
    }

    /** 예시 모델 사진(프런트 src/assets/avatar의 두 장과 같은 사진). resources/fitting/sample-model-{female|male}.jpg */
    private static String sampleModelDataUri(String gender) {
        String path = "fitting/sample-model-" + gender.toLowerCase(java.util.Locale.ROOT) + ".jpg";
        try (var in = FittingService.class.getClassLoader().getResourceAsStream(path)) {
            if (in == null) throw new IllegalStateException("예시 모델 사진이 없어요: " + path);
            return "data:image/jpeg;base64," + Base64.getEncoder().encodeToString(in.readAllBytes());
        } catch (java.io.IOException e) {
            throw new IllegalStateException("예시 모델 사진을 읽지 못했어요: " + path, e);
        }
    }

    /**
     * 공유 투표용(2026-12-17): 이 코디(옷 ID 목록)를 내 모델에 입힌 완료 사진의 키. 없으면 empty.
     * 입혀 보기를 하지 않은 코디는 empty이고, 화면은 옷과 아바타를 따로 보인다.
     */
    public Optional<String> outfitTryOnKey(UUID userId, List<Long> garmentIds) {
        if (garmentIds == null || garmentIds.isEmpty()) return Optional.empty();
        String key = outfitKey(outfitItems(userId, garmentIds));
        return jdbc.sql("SELECT image_key FROM person_model WHERE user_id = ? AND source = 'GENERATED'")
                .param(userId).query(String.class).optional()
                .flatMap(model -> jdbc.sql("""
                        SELECT result_key FROM ai_job
                        WHERE user_id = ? AND kind = 'TRY_ON' AND outfit_key = ? AND model_key = ? AND status = 'SUCCEEDED' AND result_key IS NOT NULL
                        ORDER BY created_at DESC LIMIT 1
                        """).params(userId, key, model).query(String.class).optional());
    }

    /** 공유 투표용(2026-12-17): 주인의 생성된 내 모델 사진 키. 없으면 empty. */
    public Optional<String> personModelKey(UUID userId) {
        return jdbc.sql("SELECT image_key FROM person_model WHERE user_id = ? AND source = 'GENERATED'").param(userId).query(String.class).optional();
    }

    public byte[] readImage(String key) {
        return images.read(key);
    }

    record OutfitItem(long garmentId, String imageKey, String slot) {}

    /** 내 옷인지, 슬롯을 아는지, 슬롯마다 한 벌인지 본다 */
    private List<OutfitItem> outfitItems(UUID userId, List<Long> ids) {
        List<OutfitItem> items = new ArrayList<>();
        for (long id : ids) {
            OutfitItem g = jdbc.sql("SELECT garment_id, image_key, slot FROM garment WHERE garment_id = ? AND owner_user_id = ?")
                    .params(id, userId).query((rs, i) -> new OutfitItem(rs.getLong("garment_id"), rs.getString("image_key"), rs.getString("slot")))
                    .optional().orElseThrow(() -> ApiException.notFound("옷을 찾을 수 없어요"));
            if (g.slot() == null || !CATEGORIES.contains(g.slot())) throw ApiException.fields(Map.of("garmentIds", "SLOT_UNKNOWN"));
            if (items.stream().anyMatch(x -> x.slot().equals(g.slot()))) throw ApiException.fields(Map.of("garmentIds", "SAME_SLOT"));
            items.add(g);
        }
        return items;
    }

    /** 옷 ID 오름차순 + 사진 출처(p 내 사진 · s 견본 옷 사진). 옷에 사진을 붙이면 다른 조합이 된다 */
    static String outfitKey(List<OutfitItem> items) {
        return items.stream().sorted(Comparator.comparingLong(OutfitItem::garmentId))
                .map(g -> g.garmentId() + (g.imageKey() != null ? "p" : "s")).collect(Collectors.joining("-"));
    }

    /** 같은 조합 · 같은 내 모델로 끝났거나(SUCCEEDED) 입히는 중인(RUNNING) 가장 최근 작업 */
    private Optional<UUID> reusableOutfitJob(UUID userId, String outfitKey, String modelKey) {
        return jdbc.sql("""
                SELECT job_id FROM ai_job
                WHERE user_id = ? AND kind = 'TRY_ON' AND outfit_key = ? AND model_key = ? AND status IN ('RUNNING', 'SUCCEEDED')
                ORDER BY created_at DESC LIMIT 1
                """).params(userId, outfitKey, modelKey).query(UUID.class).optional();
    }

    /**
     * 코디 한 벌용 지시문. 사진 속 옷을 모두 입히고, 아우터는 앞을 열어 안의 옷이 보이게, 사람은 그대로.
     * 사진에 없는 슬롯은 내 모델이 원래 입은 옷을 두라고 적는다(예: 신발 사진이 없으면 원래 신발).
     */
    static String outfitPrompt(Set<String> slots) {
        List<String> parts = new ArrayList<>();
        if (slots.contains("OUTER")) parts.add("the outerwear");
        if (slots.contains("ONEPIECE")) parts.add("the one-piece");
        if (slots.contains("TOP")) parts.add("the top");
        if (slots.contains("BOTTOM")) parts.add("the bottoms");
        if (slots.contains("SHOES")) parts.add("the shoes");
        StringBuilder p = new StringBuilder("Dress the person in the complete outfit laid out in the product image: ")
                .append(String.join(", ", parts)).append(". Wear every item naturally with realistic fit, folds and layering.");
        if (slots.contains("OUTER")) p.append(" Wear the outerwear open at the front over the ").append(slots.contains("ONEPIECE") ? "one-piece" : "top").append(" so it stays visible.");
        if (!slots.contains("SHOES")) p.append(" Keep the original shoes.");
        if (!slots.contains("BOTTOM") && !slots.contains("ONEPIECE")) p.append(" Keep the original bottoms.");
        p.append(" Keep the face, hair, body shape, pose and background exactly as they are.");
        return p.toString();
    }

    private static List<Long> garmentIds(Map<String, Object> body) {
        Object v = body == null ? null : body.get("garmentIds");
        if (!(v instanceof List<?> list) || list.isEmpty()) throw ApiException.fields(Map.of("garmentIds", "REQUIRED"));
        if (list.size() > CATEGORIES.size()) throw ApiException.fields(Map.of("garmentIds", "TOO_MANY"));
        List<Long> ids = new ArrayList<>();
        for (Object o : list) {
            if (!(o instanceof Number n) || n.longValue() <= 0) throw ApiException.fields(Map.of("garmentIds", "INVALID"));
            if (ids.contains(n.longValue())) throw ApiException.fields(Map.of("garmentIds", "DUPLICATE"));
            ids.add(n.longValue());
        }
        return ids;
    }

    private Map<String, Object> start(UUID userId, String kind, Long garmentId, String outfitKey, String modelKey, Integer credits,
                                      Supplier<String> submit) {
        String providerJobId;
        try {
            providerJobId = submit.get();
        } catch (ProviderRejected e) {
            // 키 오류 · 크레딧 부족 · 요청 수 초과는 작업이 아니라 요청 오류다. 크레딧 부족은 운영 문제라 사용자에게는 "잠시 뒤"
            if (e.status == 429) throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "RATE_LIMITED", "잠시 뒤에 다시 시도해 주세요");
            if (e.status == 400 || e.status == 422) throw ApiException.badRequest("사진을 확인해 주세요");
            log.warn("가상 피팅 제출 거절 status={} (키 · 크레딧 확인)", e.status);
            throw new ApiException(HttpStatus.BAD_GATEWAY, "AI_UNAVAILABLE", "가상 피팅을 잠시 쓸 수 없어요. 잠시 뒤에 다시 시도해 주세요");
        }
        UUID id = UUID.randomUUID();
        jdbc.sql("""
                INSERT INTO ai_job (job_id, user_id, garment_id, kind, status, provider, provider_job_id, outfit_key, model_key, credits)
                VALUES (?, ?, ?, ?, 'RUNNING', ?, ?, ?, ?, ?)
                """).params(id, userId, garmentId, kind, provider.name(), providerJobId, outfitKey, modelKey,
                        "fake".equals(provider.name()) ? Integer.valueOf(0) : credits).update();
        log.info("가상 피팅 시작 job={} kind={} provider={} credits={}", id, kind, provider.name(), credits);
        return get(userId, id);
    }

    // ── 작업 조회 ───────────────────────────────────────────

    record Row(UUID jobId, String kind, String status, String provider, String providerJobId, String errorCode,
               String resultKey, Integer credits, long elapsedMs, boolean timedOut) {}

    public Map<String, Object> get(AuthUser me, String id) {
        UUID jobId;
        try {
            jobId = UUID.fromString(id);
        } catch (IllegalArgumentException e) {
            throw ApiException.notFound("작업을 찾을 수 없어요");
        }
        return get(me.userId(), jobId);
    }

    private Map<String, Object> get(UUID userId, UUID jobId) {
        Row row = row(userId, jobId);
        if ("RUNNING".equals(row.status())) {
            if (row.timedOut()) finish(row, "FAILED", null, "AI_TIMEOUT");
            else if (claimPoll(jobId)) check(userId, row);
            row = row(userId, jobId);
        }
        return view(row);
    }

    private record Running(UUID userId, UUID jobId) {}

    /**
     * 끝나지 않은 작업의 결과를 서버가 스스로 확인한다. 사용자가 화면을 떠나도 크레딧을 쓴 결과가 저장된다.
     * 화면 조회와 겹쳐도 claimPoll로 한 곳만 제공자에게 묻는다. 한 작업의 오류가 다른 작업을 막지 않는다.
     */
    @Scheduled(fixedDelayString = "${fitme.fitting.background-poll-ms:5000}")
    void pollRunning() {
        List<Running> jobs = jdbc.sql("""
                SELECT user_id, job_id FROM ai_job
                WHERE status = 'RUNNING' AND kind IN ('PERSON_MODEL', 'TRY_ON') ORDER BY created_at LIMIT 50
                """).query(Running.class).list();
        for (Running j : jobs) {
            try {
                get(j.userId(), j.jobId());
            } catch (RuntimeException e) {
                log.warn("가상 피팅 결과 확인 실패 job={} ({})", j.jobId(), e.toString());
            }
        }
    }

    private Row row(UUID userId, UUID jobId) {
        return jdbc.sql("""
                SELECT job_id, kind, status, provider, provider_job_id, error_code, result_key, credits,
                       (EXTRACT(EPOCH FROM ((CASE WHEN status = 'RUNNING' THEN now() ELSE updated_at END) - created_at)) * 1000)::bigint AS elapsed_ms,
                       created_at < now() - make_interval(secs => ?) AS timed_out
                FROM ai_job WHERE job_id = ? AND user_id = ? AND kind IN ('PERSON_MODEL', 'TRY_ON')
                """).params(props.timeoutMs() / 1000.0, jobId, userId).query(Row.class).optional()
                .orElseThrow(() -> ApiException.notFound("작업을 찾을 수 없어요"));
    }

    /** 화면이 자주 물어봐도 제공자에게는 poll-interval-ms마다 한 번만 묻는다. 여러 서버 · 요청이 동시에 와도 한 곳만 통과한다. */
    private boolean claimPoll(UUID jobId) {
        return jdbc.sql("""
                UPDATE ai_job SET last_polled_at = now()
                WHERE job_id = ? AND status = 'RUNNING'
                  AND (last_polled_at IS NULL OR last_polled_at < now() - make_interval(secs => ?))
                """).params(jobId, props.pollIntervalMs() / 1000.0).update() == 1;
    }

    private void check(UUID userId, Row row) {
        if (!provider.name().equals(row.provider())) {
            // 서버를 다른 제공자로 다시 켠 경우(fake ↔ fashn): 이 작업은 더 확인할 수 없다
            finish(row, "FAILED", null, "AI_FAILED");
            return;
        }
        ProviderPoll p = provider.poll(row.providerJobId());
        switch (p.state()) {
            case RUNNING -> { }
            case FAILED -> {
                log.warn("가상 피팅 실패 job={} kind={} detail={}", row.jobId(), row.kind(), p.errorMessage());
                finish(row, "FAILED", null, p.errorCode());
            }
            case SUCCEEDED -> {
                byte[] bytes = provider.download(p.imageUrl());
                String ext = bytes == null ? null : imageExt(bytes);
                if (ext == null) {
                    finish(row, "FAILED", null, "AI_FAILED");
                    return;
                }
                String key = images.save(userId, new ImageStore.Decoded(ext, bytes));
                if (!finish(row, "SUCCEEDED", key, null)) {
                    images.deleteQuietly(key); // 다른 조회가 먼저 끝냈다. 그 결과를 그대로 쓴다
                    return;
                }
                if ("PERSON_MODEL".equals(row.kind())) replaceModel(userId, key);
            }
        }
    }

    /** 이 호출이 작업을 끝냈으면 true. 이미 끝난 작업이면 false */
    private boolean finish(Row row, String status, String resultKey, String errorCode) {
        boolean first = jdbc.sql("UPDATE ai_job SET status = ?, result_key = ?, error_code = ?, updated_at = now() WHERE job_id = ? AND status = 'RUNNING'")
                .params(status, resultKey, errorCode, row.jobId()).update() == 1;
        if (first) log.info("가상 피팅 끝 job={} kind={} status={} error={}", row.jobId(), row.kind(), status, errorCode);
        return first;
    }

    private static Map<String, Object> view(Row r) {
        Map<String, Object> v = new LinkedHashMap<>();
        v.put("jobId", r.jobId().toString());
        v.put("kind", r.kind());
        v.put("status", r.status());
        v.put("provider", r.provider());
        v.put("imageUrl", ImageStore.url(r.resultKey()));
        v.put("elapsedMs", r.elapsedMs());
        v.put("credits", r.credits());
        v.put("error", "FAILED".equals(r.status()) ? Map.of("code", r.errorCode(), "message", userMessage(r.kind(), r.errorCode())) : null);
        return v;
    }

    private static String userMessage(String kind, String code) {
        return switch (code == null ? "" : code) {
            case "IMAGE_UNREADABLE" -> "사진에서 사람이나 옷을 찾지 못했어요. 다른 사진으로 해 볼까요?";
            case "AI_REJECTED" -> "이 사진은 처리할 수 없어요";
            case "AI_TIMEOUT" -> "시간이 너무 오래 걸려요. 다시 시도해 주세요";
            default -> "PERSON_MODEL".equals(kind) ? "아바타를 만들지 못했어요. 다시 시도해 주세요" : "입혀 보기에 실패했어요. 다시 시도해 주세요";
        };
    }

    // ── 비용 ─────────────────────────────────────────────

    /** 오늘(KST) 시작한 작업 수. 실패한 작업은 크레딧이 들지 않아 세지 않는다(PRD F-19). kind: PERSON_MODEL · TRY_ON */
    private int usedToday(UUID userId, String kind) {
        ZonedDateTime start = Kst.today().atStartOfDay(Kst.ZONE);
        return jdbc.sql("SELECT count(*) FROM ai_job WHERE user_id = ? AND kind = ? AND status <> 'FAILED' AND created_at >= ?")
                .params(userId, kind, start.toOffsetDateTime()).query(Integer.class).single();
    }

    /**
     * 쓴 크레딧 예상값(FASHN 요금표, virtual-fitting.md 2장). 결과 응답에 실제 값이 없어서 제출할 때 적는다.
     * 내 모델: 기본 1, 얼굴 참조가 있으면 3. 전신 참조는 더 들지 않는다(2026-12-18 실측, 설계 문서 2.1-2).
     */
    static Integer personCredits(boolean faceReference) {
        return faceReference ? 3 : 1;
    }

    /** 입혀 보기: v1.6은 1, Max는 2(실측: 신발 · 아우터 1벌 2크레딧). 코디 한 장(Max)도 2로 적고 실측으로 맞춘다 */
    static Integer tryOnCredits(String engine) {
        return "V16".equals(engine) ? 1 : 2;
    }

    /** 엔진 원칙: v1.6으로 충분한 옷은 v1.6(1크레딧), v1.6이 못 하는 신발 · 아우터와 [더 정확하게]만 Max(2크레딧) */
    static String engineFor(String category, boolean precise) {
        return !precise && V16_CATEGORIES.contains(category) ? "V16" : "MAX";
    }

    private static String requiredCategory(Map<String, Object> body) {
        String v = Body.str(body, "category");
        if (v == null) throw ApiException.fields(Map.of("category", "REQUIRED"));
        if (!CATEGORIES.contains(v)) throw ApiException.fields(Map.of("category", "INVALID"));
        return v;
    }

    /** 입혀 보기와 내 모델 만들기는 하루 횟수를 따로 센다(이슈 #56 A5). 입혀 보기를 다 써도 아바타는 만들 수 있다. */
    private void checkDailyLimit(AuthUser me, String kind) {
        if (me.admin()) return;
        boolean model = "PERSON_MODEL".equals(kind);
        int limit = model ? props.modelDailyLimit() : props.dailyLimit();
        if (usedToday(me.userId(), kind) >= limit)
            throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "DAILY_LIMIT",
                    model ? "오늘 아바타를 만들 수 있는 횟수를 다 썼어요. 내일 다시 만들 수 있어요" : "오늘 입혀 보기를 모두 썼어요. 내일 다시 할 수 있어요",
                    Map.of("dailyLimit", limit, "kind", kind));
    }

    // ── 입력 ─────────────────────────────────────────────

    /** facePhoto면 저장된 얼굴 값으로 채우지 않는다(사진과 다른 값이 들어간다). 설명문도 얼굴 값을 넣지 않는다(PersonPrompt). */
    PersonPrompt.Values personValues(UUID userId, Map<String, Object> body, boolean facePhoto) {
        Map<String, Object> saved = jdbc.sql("""
                SELECT gender, build, skin_tone, hair_length, hair_color, body_type, bangs, glasses
                FROM avatar WHERE user_id = ?
                """).param(userId).query((rs, i) -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("gender", rs.getString("gender"));
            m.put("buildLevel", rs.getString("build"));
            m.put("skinTone", rs.getString("skin_tone"));
            m.put("hairLength", rs.getString("hair_length"));
            m.put("hairColor", rs.getString("hair_color"));
            m.put("boneType", rs.getString("body_type"));
            m.put("bangs", rs.getString("bangs"));
            m.put("glasses", rs.getString("glasses"));
            return m;
        }).optional().orElseThrow(() -> ApiException.conflict("AVATAR_REQUIRED", "먼저 아바타를 만들어 주세요"));
        String gender = pickStr(body, saved, "gender");
        if (gender == null || !GENDERS.contains(gender)) throw ApiException.fields(Map.of("gender", "REQUIRED"));
        String build = pickStr(body, saved, "buildLevel");
        if (build != null && !BUILDS.contains(build)) throw ApiException.fields(Map.of("buildLevel", "INVALID"));
        Map<String, Object> face = facePhoto ? Map.of() : saved;
        return new PersonPrompt.Values(gender, build, pickStr(body, face, "skinTone"), pickStr(body, face, "hairLength"),
                pickStr(body, face, "hairColor"), pickStr(body, saved, "boneType"), pickStr(body, face, "bangs"), pickStr(body, face, "glasses"));
    }

    private static String pickStr(Map<String, Object> body, Map<String, Object> saved, String key) {
        String v = Body.str(body, key);
        return v != null ? v : saved.get(key) instanceof String s ? s : null;
    }

    private static String oneOf(Map<String, Object> body, String key, Set<String> allowed, String fallback) {
        String v = Body.str(body, key);
        if (v == null) return fallback;
        if (!allowed.contains(v)) throw ApiException.fields(Map.of(key, "INVALID"));
        return v;
    }

    private static Long garmentId(Map<String, Object> body) {
        Object v = body == null ? null : body.get("garmentId");
        if (v == null) return null;
        if (v instanceof Number n && n.longValue() > 0) return n.longValue();
        throw ApiException.fields(Map.of("garmentId", "INVALID"));
    }

    /** data URI(jpeg · png · webp, 10MB 이하)만 받는다. 외부 주소는 받지 않는다(서버가 아무 주소나 대신 가져오지 않게). */
    private static ImageStore.Decoded input(String field, String dataUri) {
        ImageStore.Decoded d = ImageStore.decode(dataUri);
        if (d == null || imageExt(d.bytes()) == null) throw ApiException.fields(Map.of(field, "IMAGE_FORMAT"));
        if (d.bytes().length > MAX_INPUT_BYTES) throw ApiException.fields(Map.of(field, "TOO_LARGE"));
        return d;
    }

    private String modelKey(UUID userId) {
        return jdbc.sql("SELECT image_key FROM person_model WHERE user_id = ? AND source = 'GENERATED'").param(userId).query(String.class).optional()
                .orElseThrow(() -> ApiException.conflict("MODEL_REQUIRED", "먼저 내 모델을 만들어 주세요"));
    }

    private String modelDataUri(UUID userId) {
        return storedDataUri(modelKey(userId), () -> ApiException.conflict("MODEL_REQUIRED", "먼저 내 모델을 만들어 주세요"));
    }

    private record Garment(String dataUri, String slot) {}

    private Garment garment(UUID userId, long garmentId) {
        record Stored(String imageKey, String slot) {}
        Stored s = jdbc.sql("SELECT image_key, slot FROM garment WHERE garment_id = ? AND owner_user_id = ?")
                .params(garmentId, userId).query((rs, i) -> new Stored(rs.getString("image_key"), rs.getString("slot"))).optional()
                .orElseThrow(() -> ApiException.notFound("옷을 찾을 수 없어요"));
        if (s.imageKey() == null) throw ApiException.conflict("GARMENT_PHOTO_REQUIRED", "사진을 붙이면 입혀 볼 수 있어요");
        return new Garment(storedDataUri(s.imageKey(), () -> ApiException.conflict("GARMENT_PHOTO_REQUIRED", "사진을 붙이면 입혀 볼 수 있어요")), s.slot());
    }

    private String storedDataUri(String key, Supplier<ApiException> missing) {
        byte[] bytes = images.read(key);
        String ext = bytes == null ? null : imageExt(bytes);
        if (ext == null) throw missing.get();
        return "data:image/" + ext + ";base64," + Base64.getEncoder().encodeToString(bytes);
    }

    /** 앞 바이트로 형식을 본다: jpeg · png · webp. 아니면 null */
    static String imageExt(byte[] b) {
        if (b.length > 3 && (b[0] & 0xFF) == 0xFF && (b[1] & 0xFF) == 0xD8 && (b[2] & 0xFF) == 0xFF) return "jpeg";
        if (b.length > 8 && (b[0] & 0xFF) == 0x89 && b[1] == 'P' && b[2] == 'N' && b[3] == 'G') return "png";
        if (b.length > 12 && b[0] == 'R' && b[1] == 'I' && b[2] == 'F' && b[3] == 'F' && b[8] == 'W' && b[9] == 'E' && b[10] == 'B' && b[11] == 'P') return "webp";
        return null;
    }

    public Object credits() {
        return provider.credits();
    }
}
