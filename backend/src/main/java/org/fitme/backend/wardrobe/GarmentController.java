package org.fitme.backend.wardrobe;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.fitme.backend.auth.AuthUser;
import org.fitme.backend.common.ApiException;
import org.fitme.backend.common.Body;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * 옷장(F-04 · F-05)과 구매 후보(F-11). 사진 분석은 브라우저에서 끝나고 서버는 잘라 낸 PNG와 속성만 받는다(N-07).
 * kind=REGISTER: 옷장 등록(바로 저장) · kind=CANDIDATE: 갖고 싶은 옷 후보, 예전 구매 고민 화면이 쓰던 등록(태깅 작업을 만든다)
 */
@RestController
@RequestMapping("/api/me/garments")
public class GarmentController {

    private final GarmentStore store;
    private final ImageStore images;
    private final TaggingService tagging;

    public GarmentController(GarmentStore store, ImageStore images, TaggingService tagging) {
        this.store = store;
        this.images = images;
        this.tagging = tagging;
    }

    @GetMapping
    Map<String, Object> list(@AuthenticationPrincipal AuthUser me, @RequestParam(required = false) String kind) {
        String owner = kind == null ? null : "CANDIDATE".equals(kind) ? "WISH" : "MINE";
        return Map.of("items", store.list(me.userId(), owner));
    }

    @GetMapping("/{id}")
    Map<String, Object> get(@AuthenticationPrincipal AuthUser me, @PathVariable long id) {
        return store.find(me.userId(), id).orElseThrow(() -> ApiException.notFound("옷을 찾을 수 없어요"));
    }

    @PostMapping
    @Transactional
    ResponseEntity<Map<String, Object>> create(@AuthenticationPrincipal AuthUser me, @RequestBody Map<String, Object> body) {
        String kind = Body.str(body, "kind");
        if ("REGISTER".equals(kind)) return register(me.userId(), body);
        if ("CANDIDATE".equals(kind)) return candidate(me.userId(), body);
        throw ApiException.badRequest("등록 종류를 확인해 주세요");
    }

    @SuppressWarnings("unchecked")
    private ResponseEntity<Map<String, Object>> register(UUID me, Map<String, Object> body) {
        List<Object> raw = Body.list(body, "items");
        if (raw == null || raw.isEmpty() || raw.size() > 30) throw ApiException.badRequest("넣을 옷을 골라 주세요");
        List<Map<String, Object>> items = new ArrayList<>();
        for (int i = 0; i < raw.size(); i++) {
            if (!(raw.get(i) instanceof Map<?, ?> m)) throw ApiException.badRequest("넣을 옷을 확인해 주세요");
            Map<String, Object> it = (Map<String, Object>) m;
            String error = GarmentRules.validateRegistered(it);
            if (error != null)
                throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", error, Map.of("fieldErrors", Map.of("items[" + i + "]", error)));
            items.add(it);
        }
        List<Map<String, Object>> again = new ArrayList<>();
        List<Map<String, Object>> saved = new ArrayList<>();
        for (Map<String, Object> it : items) {
            // 같은 clientRef로 이미 저장한 옷은 다시 만들지 않는다(응답을 못 받고 다시 보낸 경우)
            var done = store.byClientRef(me, Body.str(it, "clientRef"));
            if (done.isPresent()) {
                again.add(done.get());
                continue;
            }
            String imageKey = it.get("image") == null ? null : images.save(me, ImageStore.decode(Body.str(it, "image")));
            long id = store.insert(me, GarmentRules.registeredColumns(it, imageKey));
            if ("wish".equals(Body.str(it, "owner")))
                store.upsertCandidate(id, blankToNull(Body.str(it, "productUrl")), Body.integer(it, "priceKrw"), blankToNull(Body.str(it, "memo")));
            saved.add(store.find(me, id).orElseThrow());
        }
        List<Map<String, Object>> all = new ArrayList<>(again);
        all.addAll(saved);
        return ResponseEntity.status(HttpStatus.CREATED).body(Map.of("items", all));
    }

    private ResponseEntity<Map<String, Object>> candidate(UUID me, Map<String, Object> body) {
        ImageStore.Decoded image = ImageStore.decode(Body.str(body, "image"));
        if (image == null)
            throw new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", "상품 사진을 올려 주세요",
                    Map.of("fieldErrors", Map.of("image", "상품 사진을 올려 주세요")));
        if (image.bytes().length > ImageStore.MAX_CANDIDATE_BYTES)
            throw new ApiException(HttpStatus.PAYLOAD_TOO_LARGE, "PAYLOAD_TOO_LARGE", "사진이 너무 커요");
        Map<String, String> fieldErrors = GarmentRules.candidateFieldErrors(body);
        if (!fieldErrors.isEmpty()) throw ApiException.fields(fieldErrors);
        String key = images.save(me, image);
        Map<String, Object> cols = new LinkedHashMap<>();
        cols.put("owner", "WISH");
        cols.put("source", "PHOTO");
        cols.put("tag_status", "PENDING");
        cols.put("image_key", key);
        long id = store.insert(me, cols);
        store.upsertCandidate(id, blankToNull(Body.str(body, "productUrl")), Body.integer(body, "priceKrw"), blankToNull(Body.str(body, "memo")));
        UUID jobId = tagging.createJob(me, id);
        runAfterCommit(() -> tagging.run(jobId));
        return ResponseEntity.status(HttpStatus.ACCEPTED)
                .body(Map.of("items", List.of(Map.of("garmentId", id, "jobId", jobId.toString(), "tagStatus", "PENDING"))));
    }

    @PatchMapping("/{id}")
    @Transactional
    Map<String, Object> patch(@AuthenticationPrincipal AuthUser me, @PathVariable long id, @RequestBody Map<String, Object> body) {
        Map<String, Object> g = store.find(me.userId(), id).orElseThrow(() -> ApiException.notFound("옷을 찾을 수 없어요"));
        Map<String, String> fieldErrors = GarmentRules.editFieldErrors(g, body);
        if (!fieldErrors.isEmpty()) throw ApiException.fields(fieldErrors);
        String newKey = body.get("image") == null ? null : images.save(me.userId(), ImageStore.decode(Body.str(body, "image")));
        String oldKey = newKey == null ? null : keyOf((String) g.get("imageUrl"));
        store.update(id, GarmentRules.editColumns(g, body, newKey));
        if (oldKey != null) runAfterCommit(() -> images.deleteQuietly(oldKey));
        return store.find(me.userId(), id).orElseThrow();
    }

    /**
     * 옷 지우기(R6). 지운 표시(deleted_at)만 한다: 옷장 · 코디 추천에서는 빠지고,
     * 이미 저장한 코디 · 투표에서는 "지운 옷"으로 남아야 해서 행과 사진은 지우지 않는다(architecture.md 데이터 규칙).
     */
    @DeleteMapping("/{id}")
    @Transactional
    ResponseEntity<Void> delete(@AuthenticationPrincipal AuthUser me, @PathVariable long id) {
        store.find(me.userId(), id).orElseThrow(() -> ApiException.notFound("옷을 찾을 수 없어요"));
        store.markDeleted(id);
        return ResponseEntity.noContent().build();
    }

    /** 구매 판단(F-11). BOUGHT면 내 옷으로 옮겨 일반 추천 후보가 된다. */
    @PatchMapping("/{id}/purchase")
    @Transactional
    Map<String, Object> purchase(@AuthenticationPrincipal AuthUser me, @PathVariable long id, @RequestBody Map<String, Object> body) {
        Map<String, Object> g = store.find(me.userId(), id).filter(x -> "CANDIDATE".equals(x.get("source")))
                .orElseThrow(() -> ApiException.notFound("구매 후보를 찾을 수 없어요"));
        String decision = Body.str(body, "decision");
        if (decision == null || !List.of("BUY", "HOLD", "SKIP", "BOUGHT").contains(decision)) throw ApiException.badRequest("판단을 골라 주세요");
        if (g.get("candidate") == null) store.upsertCandidate(id, null, null, null);
        store.decide(id, decision);
        return store.find(me.userId(), id).orElseThrow();
    }

    static String keyOf(String url) {
        return url == null ? null : url.replaceFirst("^/api/images/", "");
    }

    static String blankToNull(String s) {
        return s == null || s.isBlank() ? null : s;
    }

    static void runAfterCommit(Runnable task) {
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    task.run();
                }
            });
        } else {
            task.run();
        }
    }
}
