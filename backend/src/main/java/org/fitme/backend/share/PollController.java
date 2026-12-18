package org.fitme.backend.share;

import java.time.Duration;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.fitme.backend.auth.AuthUser;
import org.fitme.backend.common.ApiException;
import org.fitme.backend.common.Body;
import org.fitme.backend.common.Tokens;
import org.fitme.backend.fitting.FittingService;
import org.fitme.backend.session.SessionStore;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RestController;

/**
 * 친구 투표. 소유자: /api/sessions/{id}/poll(s) · 방문자: /api/share/{token}(로그인 없음, X-Voter-Token).
 * 투표자 토큰 원본은 저장하지 않고 SHA-256만 둔다.
 */
@RestController
public class PollController {

    private static final Map<String, String> OPPOSITE = Map.of("NEATER", "MORE_CASUAL", "MORE_CASUAL", "NEATER");

    private final PollStore polls;
    private final SessionStore sessions;

    public PollController(PollStore polls, SessionStore sessions) {
        this.polls = polls;
        this.sessions = sessions;
    }

    @Scheduled(fixedDelay = 60_000)
    void autoClose() {
        polls.closeDue();
    }

    private SessionStore.Row mine(AuthUser me, String id) {
        return sessions.find(me.userId(), id).orElseThrow(() -> ApiException.notFound("세션을 찾을 수 없어요"));
    }

    // ── 소유자 ──
    @GetMapping("/api/sessions/{id}/poll")
    Map<String, Object> get(@AuthenticationPrincipal AuthUser me, @PathVariable String id) {
        SessionStore.Row s = mine(me, id);
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("poll", polls.ofSession(s.sessionId()).map(polls::ownerView).orElse(null));
        return out;
    }

    /** 투표는 코디 세션당 한 번만(마감 뒤 다시 열 수 없음) */
    @PostMapping("/api/sessions/{id}/polls")
    @Transactional
    ResponseEntity<Map<String, Object>> open(@AuthenticationPrincipal AuthUser me, @PathVariable String id, @RequestBody Map<String, Object> body) {
        SessionStore.Row s = mine(me, id);
        List<Map<String, Object>> fits = s.recommendedAt() == null ? List.of() : sessions.fits(me.userId(), s.sessionId());
        if (fits.isEmpty()) throw ApiException.conflict("CONFLICT", "코디 추천을 먼저 받아 주세요");
        if (polls.exists(s.sessionId())) throw ApiException.conflict("POLL_EXISTS", "이 코디 세션의 투표는 이미 열었어요");
        Map<String, String> fieldErrors = new LinkedHashMap<>();
        List<String> ids = Body.strings(body, "fitIds");
        List<Long> outfitIds = new ArrayList<>();
        if (ids == null || ids.size() < 2 || ids.size() > 3 || new HashSet<>(ids).size() != ids.size()) {
            fieldErrors.put("fitIds", "후보를 2~3개 골라 주세요");
        } else {
            for (String fitId : ids) {
                Optional<Long> oid = fitId != null && fitId.matches("F[1-3]")
                        ? sessions.activeOutfitId(s.sessionId(), Integer.parseInt(fitId.substring(1))) : Optional.empty();
                if (oid.isEmpty()) {
                    fieldErrors.put("fitIds", "후보를 2~3개 골라 주세요");
                    break;
                }
                outfitIds.add(oid.get());
            }
        }
        String q = Body.str(body, "question") == null ? "" : Body.str(body, "question").trim();
        if (q.isEmpty()) fieldErrors.put("question", "질문을 입력해 주세요");
        else if (q.length() > PollStore.QUESTION_MAX) fieldErrors.put("question", "질문은 " + PollStore.QUESTION_MAX + "자까지 쓸 수 있어요");
        OffsetDateTime closesAt = null;
        try {
            closesAt = Instant.parse(String.valueOf(body.get("closesAt"))).atOffset(ZoneOffset.UTC);
        } catch (DateTimeParseException e) {
            closesAt = null;
        }
        if (closesAt == null || !closesAt.toInstant().isAfter(Instant.now())) fieldErrors.put("closesAt", "현재 시각 이후로 설정해 주세요");
        if (!fieldErrors.isEmpty()) throw ApiException.fields(fieldErrors);
        polls.create(s.sessionId(), q, closesAt, outfitIds);
        return ResponseEntity.status(HttpStatus.CREATED).body(Map.of("poll", polls.ownerView(polls.ofSession(s.sessionId()).orElseThrow())));
    }

    @PatchMapping("/api/sessions/{id}/polls/{pollId}")
    @Transactional
    Map<String, Object> close(@AuthenticationPrincipal AuthUser me, @PathVariable String id, @PathVariable String pollId, @RequestBody Map<String, Object> body) {
        SessionStore.Row s = mine(me, id);
        PollStore.Poll p = polls.ofSession(s.sessionId()).filter(x -> String.valueOf(x.pollId()).equals(pollId))
                .orElseThrow(() -> ApiException.notFound("투표를 찾을 수 없어요"));
        if (!"CLOSED".equals(Body.str(body, "status"))) throw ApiException.badRequest("투표는 마감만 할 수 있어요");
        polls.closeNow(p.pollId());
        return Map.of("poll", polls.ownerView(polls.ofSession(s.sessionId()).orElseThrow()));
    }

    // ── 방문자 ──
    private static String hash(String voter) {
        return voter == null || voter.isBlank() ? null : Tokens.sha256(voter);
    }

    private PollStore.Poll shared(String token, String pollId) {
        return polls.ofShare(token).filter(p -> pollId == null || String.valueOf(p.pollId()).equals(pollId))
                .orElseThrow(() -> ApiException.notFound(pollId == null ? "공유가 끝났거나 없는 링크예요" : "투표를 찾을 수 없어요"));
    }

    /** 후보 코디를 주인 모델에 입힌 사진(있을 때만). 투표 링크를 가진 사람이 본다. */
    @GetMapping("/api/share/{token}/polls/{pollId}/candidates/{letter}/image")
    ResponseEntity<byte[]> candidateImage(@PathVariable String token, @PathVariable String pollId, @PathVariable String letter) {
        PollStore.Poll p = shared(token, pollId);
        String key = polls.tryOnKey(p, letter).orElseThrow(() -> ApiException.notFound("사진을 찾을 수 없어요"));
        byte[] bytes = polls.readImage(key);
        if (bytes == null) throw ApiException.notFound("사진을 찾을 수 없어요");
        MediaType type = key.endsWith(".png") ? MediaType.IMAGE_PNG
                : key.endsWith(".webp") ? MediaType.parseMediaType("image/webp") : MediaType.IMAGE_JPEG;
        return ResponseEntity.ok().contentType(type).cacheControl(CacheControl.maxAge(Duration.ofMinutes(5)).cachePrivate()).body(bytes);
    }

    /** 주인의 내 모델 사진(투표가 열려 있을 때만). 입혀 보지 않은 코디를 옷 사진과 따로 보일 때 쓴다. */
    @GetMapping("/api/share/{token}/polls/{pollId}/model-image")
    ResponseEntity<byte[]> modelImage(@PathVariable String token, @PathVariable String pollId) {
        PollStore.Poll p = shared(token, pollId);
        String key = polls.personKey(p).orElseThrow(() -> ApiException.notFound("사진을 찾을 수 없어요"));
        byte[] bytes = polls.readImage(key);
        if (bytes == null) throw ApiException.notFound("사진을 찾을 수 없어요");
        MediaType type = key.endsWith(".png") ? MediaType.IMAGE_PNG
                : key.endsWith(".webp") ? MediaType.parseMediaType("image/webp") : MediaType.IMAGE_JPEG;
        return ResponseEntity.ok().contentType(type).cacheControl(CacheControl.maxAge(Duration.ofMinutes(5)).cachePrivate()).body(bytes);
    }

    /** 투표를 연 사람(이 브라우저에 로그인한 주인)인지. 로그아웃한 채 열면 알 수 없어 방문자로 본다 */
    private static boolean isOwner(AuthUser me, PollStore.Poll p) {
        return me != null && me.userId().equals(p.owner());
    }

    /** 주인이 자기 공유 링크를 열면 투표 대신 내 투표 화면으로 안내한다(mine · sessionId) */
    private static Map<String, Object> withOwner(Map<String, Object> view, AuthUser me, PollStore.Poll p) {
        if (isOwner(me, p)) {
            view.put("mine", true);
            view.put("sessionId", p.sessionId().toString());
        }
        return view;
    }

    @GetMapping("/api/share/{token}")
    Map<String, Object> visit(@AuthenticationPrincipal AuthUser me, @PathVariable String token,
            @RequestHeader(value = "X-Voter-Token", required = false) String voter) {
        PollStore.Poll p = shared(token, null);
        return withOwner(polls.visitorView(p, hash(voter)), me, p);
    }

    @PutMapping("/api/share/{token}/polls/{pollId}/vote")
    @Transactional
    Map<String, Object> vote(@AuthenticationPrincipal AuthUser me, @PathVariable String token, @PathVariable String pollId,
            @RequestHeader(value = "X-Voter-Token", required = false) String voter, @RequestBody Map<String, Object> body) {
        PollStore.Poll p = shared(token, pollId);
        // 주인의 표는 방문자 의견이 아니라 공유 참여율(관리자 KPI)도 부풀린다
        if (isOwner(me, p)) throw new ApiException(HttpStatus.FORBIDDEN, "OWN_POLL", "내가 연 투표에는 표를 낼 수 없어요");
        String h = hash(voter);
        if (h == null) throw ApiException.badRequest("투표자 토큰이 없어요");
        if (!"OPEN".equals(p.status())) throw ApiException.conflict("POLL_CLOSED", "투표가 마감됐어요");
        String choice = Body.str(body, "choice");
        List<String> letters = polls.candidates(p.pollId()).stream().map(c -> c.letter()).toList();
        List<String> reasons = body.get("reasonCodes") == null ? List.of() : Body.strings(body, "reasonCodes");
        String error = null;
        if (!PollStore.NEITHER.equals(choice) && !letters.contains(choice)) error = "후보를 다시 골라 주세요";
        else if (reasons == null || reasons.size() > 2 || new HashSet<>(reasons).size() != reasons.size()
                || !PollStore.REASON_CODES.containsAll(reasons)) error = "이유는 목록에서 2개까지 고를 수 있어요";
        else if (!PollStore.NEITHER.equals(choice) && !reasons.isEmpty()) error = "아쉬운 이유는 \"다 아쉬워요\"를 고를 때만 남길 수 있어요";
        else if (reasons.stream().anyMatch(r -> reasons.contains(OPPOSITE.get(r)))) error = "단정 · 캐주얼은 하나만 고를 수 있어요";
        if (error != null) throw ApiException.badRequest(error);
        polls.vote(p.pollId(), h, choice, reasons);
        return polls.visitorView(p, h);
    }

    /** 한마디: 투표마다 3번까지, 소유자에게만 간다. 지워도 횟수는 돌아오지 않는다. */
    @PostMapping("/api/share/{token}/polls/{pollId}/notes")
    @Transactional
    ResponseEntity<Map<String, Object>> note(@PathVariable String token, @PathVariable String pollId,
            @RequestHeader(value = "X-Voter-Token", required = false) String voter, @RequestBody Map<String, Object> body) {
        PollStore.Poll p = shared(token, pollId);
        String h = hash(voter);
        if (h == null || !polls.hasVoted(p.pollId(), h))
            throw new ApiException(HttpStatus.FORBIDDEN, "VOTE_REQUIRED", "투표한 뒤에 한마디를 보낼 수 있어요");
        if (!"OPEN".equals(p.status())) throw ApiException.conflict("POLL_CLOSED", "투표가 마감됐어요");
        String text = Body.str(body, "text") == null ? "" : Body.str(body, "text").trim();
        if (text.isEmpty() || text.length() > PollStore.NOTE_MAX) throw ApiException.badRequest("한마디는 1~" + PollStore.NOTE_MAX + "자로 써 주세요");
        if (polls.notesSent(p.pollId(), h) >= PollStore.NOTES_PER_VOTER)
            throw ApiException.conflict("NOTE_LIMIT", "한마디는 투표마다 3번까지 보낼 수 있어요");
        polls.addNote(p.pollId(), h, text);
        return ResponseEntity.status(HttpStatus.CREATED).body(polls.visitorView(p, h));
    }

    @DeleteMapping("/api/share/{token}/polls/{pollId}/notes/{noteId}")
    @Transactional
    Map<String, Object> deleteNote(@PathVariable String token, @PathVariable String pollId, @PathVariable String noteId,
            @RequestHeader(value = "X-Voter-Token", required = false) String voter) {
        PollStore.Poll p = shared(token, pollId);
        String h = hash(voter);
        if (h == null || !noteId.matches("\\d+")) throw ApiException.notFound("한마디를 찾을 수 없어요");
        boolean mineNote = polls.notes(p.pollId()).stream()
                .anyMatch(n -> n.noteId() == Long.parseLong(noteId) && n.voterTokenHash().equals(h) && n.deletedAt() == null);
        if (!mineNote) throw ApiException.notFound("한마디를 찾을 수 없어요");
        if (!"OPEN".equals(p.status())) throw ApiException.conflict("POLL_CLOSED", "마감된 투표의 한마디는 지울 수 없어요");
        polls.deleteNote(p.pollId(), h, Long.parseLong(noteId));
        return polls.visitorView(p, h);
    }
}
