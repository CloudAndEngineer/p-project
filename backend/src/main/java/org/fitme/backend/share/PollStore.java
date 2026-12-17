package org.fitme.backend.share;

import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.fitme.backend.fitting.FittingService;
import org.fitme.backend.session.SessionStore;
import org.fitme.backend.wardrobe.Catalog;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

/**
 * 친구 투표(F-10 · result-sharing.md 4-1 · 시안 v6). 화면 모양은 가짜 API(mockPolls.js)와 같다.
 * 득표: 소유자는 마감 뒤에만, 방문자는 자기가 투표한 뒤나 마감 뒤에. 이유 칩 집계 · 한마디는 소유자만.
 */
@Repository
public class PollStore {

    public static final List<String> REASON_CODES = List.of("NEATER", "MORE_CASUAL", "COLOR", "OTHER_STYLE");
    public static final String NEITHER = "NEITHER";
    public static final int QUESTION_MAX = 40;
    public static final int NOTE_MAX = 80;
    public static final int NOTES_PER_VOTER = 3;

    public record Poll(long pollId, UUID sessionId, UUID owner, String ownerNickname, UUID shareToken, String question,
            String status, OffsetDateTime createdAt, OffsetDateTime closesAt, OffsetDateTime closedAt) {}

    record Candidate(String letter, long outfitId, int rankOrder) {}

    record Vote(String voterTokenHash, String choice, String[] reasonCodes) {}

    record Note(long noteId, String voterTokenHash, String body, OffsetDateTime createdAt, OffsetDateTime deletedAt) {}

    private static final String SELECT = """
            SELECT p.poll_id, p.session_id, s.owner_user_id AS owner, u.display_name AS owner_nickname, s.share_token, p.question,
                   p.status, p.created_at, p.closes_at, p.closed_at
            FROM poll p JOIN style_session s ON s.session_id = p.session_id JOIN app_user u ON u.user_id = s.owner_user_id
            """;

    private final JdbcClient jdbc;
    private final SessionStore sessions;
    private final FittingService fitting;

    public PollStore(JdbcClient jdbc, SessionStore sessions, FittingService fitting) {
        this.jdbc = jdbc;
        this.sessions = sessions;
        this.fitting = fitting;
    }

    /** 후보 코디를 주인 모델에 입힌 사진의 키(없으면 empty). 공유 화면은 이 사진이 있는 후보만 입은 아바타로 보인다(2026-12-17). */
    public Optional<String> tryOnKey(Poll p, String letter) {
        if (!"OPEN".equals(p.status())) return Optional.empty(); // 마감되면 사진 주소를 막는다(2026-12-17)
        return candidates(p.pollId()).stream().filter(c -> c.letter().equals(letter)).findFirst()
                .flatMap(c -> fitting.outfitTryOnKey(p.owner(), garmentIdsOf(p.owner(), c.outfitId())));
    }

    /** 투표가 열려 있을 때 주인의 내 모델 사진 키. 입혀 보지 않은 코디는 이 사진과 옷 사진을 따로 보인다(2026-12-17). */
    public Optional<String> personKey(Poll p) {
        if (!"OPEN".equals(p.status())) return Optional.empty();
        return fitting.personModelKey(p.owner());
    }

    public byte[] readImage(String key) {
        return fitting.readImage(key);
    }

    private List<Long> garmentIdsOf(UUID owner, long outfitId) {
        return sessions.outfitItems(owner, outfitId).stream().map(m -> (Long) m.get("garmentId")).toList();
    }

    /** 마감 시각이 지난 투표를 닫는다(자동 마감). 읽기 전과 1분마다 */
    public int closeDue() {
        return jdbc.sql("UPDATE poll SET status = 'CLOSED', closed_at = closes_at WHERE status = 'OPEN' AND closes_at <= now()").update();
    }

    public boolean exists(UUID sessionId) {
        return jdbc.sql("SELECT count(*) FROM poll WHERE session_id = ?").param(sessionId).query(Long.class).single() > 0;
    }

    public Optional<Poll> ofSession(UUID sessionId) {
        closeDue();
        return jdbc.sql(SELECT + " WHERE p.session_id = ?").param(sessionId).query(Poll.class).optional();
    }

    public Optional<Poll> ofShare(String token) {
        UUID t = SessionStore.parse(token);
        if (t == null) return Optional.empty();
        closeDue();
        return jdbc.sql(SELECT + " WHERE s.share_token = ?").param(t).query(Poll.class).optional();
    }

    /** 세션 목록 · 홈 카드용 요약 */
    public Map<String, Object> summary(UUID sessionId) {
        return ofSession(sessionId).map(p -> {
            Map<String, Object> v = new LinkedHashMap<>();
            v.put("pollId", String.valueOf(p.pollId()));
            v.put("status", p.status());
            v.put("closesAt", iso(p.closesAt()));
            v.put("closedAt", iso(p.closedAt()));
            return v;
        }).orElse(null);
    }

    public long create(UUID sessionId, String question, OffsetDateTime closesAt, List<Long> outfitIds) {
        jdbc.sql("UPDATE style_session SET share_token = coalesce(share_token, ?) WHERE session_id = ?").params(UUID.randomUUID(), sessionId).update();
        long id = jdbc.sql("INSERT INTO poll (session_id, question, closes_at) VALUES (?, ?, ?) RETURNING poll_id")
                .params(sessionId, question, closesAt).query(Long.class).single();
        for (int i = 0; i < outfitIds.size(); i++)
            jdbc.sql("INSERT INTO poll_candidate (poll_id, letter, outfit_id) VALUES (?, ?, ?)").params(id, "ABC".substring(i, i + 1), outfitIds.get(i)).update();
        return id;
    }

    public void closeNow(long pollId) {
        jdbc.sql("UPDATE poll SET status = 'CLOSED', closed_at = now(), close_mode = 'MANUAL' WHERE poll_id = ? AND status = 'OPEN'").param(pollId).update();
    }

    public void vote(long pollId, String voterHash, String choice, List<String> reasons) {
        jdbc.sql("""
                INSERT INTO vote (poll_id, voter_token_hash, choice, reason_codes) VALUES (?, ?, ?, CAST(? AS text[]))
                ON CONFLICT (poll_id, voter_token_hash) DO UPDATE SET choice = EXCLUDED.choice, reason_codes = EXCLUDED.reason_codes, updated_at = now()
                """).params(pollId, voterHash, choice, "{" + String.join(",", reasons) + "}").update();
    }

    public boolean hasVoted(long pollId, String voterHash) {
        return jdbc.sql("SELECT count(*) FROM vote WHERE poll_id = ? AND voter_token_hash = ?").params(pollId, voterHash).query(Long.class).single() > 0;
    }

    /** 보낸 한마디 수(지운 것도 센다: 지워도 횟수는 돌아오지 않는다) */
    public long notesSent(long pollId, String voterHash) {
        return jdbc.sql("SELECT count(*) FROM poll_note WHERE poll_id = ? AND voter_token_hash = ?").params(pollId, voterHash).query(Long.class).single();
    }

    public void addNote(long pollId, String voterHash, String text) {
        jdbc.sql("INSERT INTO poll_note (poll_id, voter_token_hash, body) VALUES (?, ?, ?)").params(pollId, voterHash, text).update();
    }

    public boolean deleteNote(long pollId, String voterHash, long noteId) {
        return jdbc.sql("UPDATE poll_note SET deleted_at = now() WHERE note_id = ? AND poll_id = ? AND voter_token_hash = ? AND deleted_at IS NULL")
                .params(noteId, pollId, voterHash).update() > 0;
    }

    List<Candidate> candidates(long pollId) {
        return jdbc.sql("SELECT pc.letter, pc.outfit_id, o.rank_order FROM poll_candidate pc JOIN outfit o ON o.outfit_id = pc.outfit_id "
                + "WHERE pc.poll_id = ? ORDER BY pc.letter").param(pollId).query(Candidate.class).list();
    }

    List<Vote> votes(long pollId) {
        return jdbc.sql("SELECT voter_token_hash, choice, reason_codes FROM vote WHERE poll_id = ?").param(pollId)
                .query((rs, i) -> new Vote(rs.getString(1), rs.getString(2), (String[]) rs.getArray(3).getArray())).list();
    }

    List<Note> notes(long pollId) {
        return jdbc.sql("SELECT note_id, voter_token_hash, body, created_at, deleted_at FROM poll_note WHERE poll_id = ? ORDER BY note_id")
                .param(pollId).query(Note.class).list();
    }

    /**
     * 후보 착장. 방문자: 화면이 그리는 모양(outfit)만(옷 ID · 옷장 정보 없음).
     * 소유자: 옷 목록(garments)도 준다. 그 코디를 내 모델에 입힌 사진을 찾아 보이는 데 쓴다(2026-12-16).
     */
    private List<Map<String, Object>> candidateViews(Poll p, boolean owner) {
        List<Map<String, Object>> list = new ArrayList<>();
        for (Candidate c : candidates(p.pollId())) {
            Map<String, Object> v = new LinkedHashMap<>();
            v.put("letter", c.letter());
            List<Map<String, Object>> items = sessions.outfitItems(p.owner(), c.outfitId());
            if (owner) {
                v.put("fitId", "F" + c.rankOrder());
                v.put("best", c.rankOrder() == 1);
                v.put("garments", items);
            }
            v.put("outfit", Catalog.outfitOf(items));
            boolean dressed = !owner && "OPEN".equals(p.status()) && fitting.outfitTryOnKey(p.owner(), garmentIdsOf(p.owner(), c.outfitId())).isPresent();
            v.put("tryOnImageUrl", dressed ? "/api/share/" + p.shareToken() + "/polls/" + p.pollId() + "/candidates/" + c.letter() + "/image" : null);
            boolean person = !owner && !dressed && personKey(p).isPresent();
            v.put("personImageUrl", person ? "/api/share/" + p.shareToken() + "/polls/" + p.pollId() + "/model-image" : null);
            list.add(v);
        }
        return list;
    }

    private Map<String, Object> tally(Poll p, List<Map<String, Object>> candidates, List<Vote> votes) {
        Map<String, Object> counts = new LinkedHashMap<>();
        candidates.forEach(c -> counts.put((String) c.get("letter"), 0));
        counts.put(NEITHER, 0);
        Map<String, Object> reasons = new LinkedHashMap<>();
        REASON_CODES.forEach(r -> reasons.put(r, 0));
        for (Vote v : votes) {
            counts.merge(v.choice(), 1, (a, b) -> (Integer) a + (Integer) b);
            for (String r : v.reasonCodes()) reasons.merge(r, 1, (a, b) -> (Integer) a + (Integer) b);
        }
        Map<String, Object> t = new LinkedHashMap<>();
        t.put("total", votes.size());
        t.put("counts", counts);
        t.put("reasons", reasons);
        return t;
    }

    private static Map<String, Object> noteView(Note n) {
        Map<String, Object> v = new LinkedHashMap<>();
        v.put("noteId", String.valueOf(n.noteId()));
        v.put("text", n.body());
        v.put("createdAt", iso(n.createdAt()));
        return v;
    }

    public Map<String, Object> ownerView(Poll p) {
        List<Map<String, Object>> candidates = candidateViews(p, true);
        List<Vote> votes = votes(p.pollId());
        Map<String, Object> v = new LinkedHashMap<>();
        v.put("pollId", String.valueOf(p.pollId()));
        v.put("shareToken", p.shareToken().toString());
        v.put("question", p.question());
        v.put("status", p.status());
        v.put("closesAt", iso(p.closesAt()));
        v.put("closedAt", iso(p.closedAt()));
        v.put("candidates", candidates);
        v.put("participantCount", votes.size());
        v.put("result", "CLOSED".equals(p.status()) ? tally(p, candidates, votes) : null);
        v.put("notes", notes(p.pollId()).stream().filter(n -> n.deletedAt() == null)
                .sorted((a, b) -> Long.compare(b.noteId(), a.noteId())).map(PollStore::noteView).toList());
        return v;
    }

    public Map<String, Object> visitorView(Poll p, String voterHash) {
        List<Map<String, Object>> candidates = candidateViews(p, false);
        List<Vote> votes = votes(p.pollId());
        Vote mine = voterHash == null ? null : votes.stream().filter(x -> x.voterTokenHash().equals(voterHash)).findFirst().orElse(null);
        List<Note> notes = voterHash == null ? List.of() : notes(p.pollId()).stream().filter(n -> n.voterTokenHash().equals(voterHash)).toList();
        Map<String, Object> v = new LinkedHashMap<>();
        v.put("pollId", String.valueOf(p.pollId()));
        v.put("ownerNickname", p.ownerNickname());
        v.put("question", p.question());
        v.put("status", p.status());
        v.put("closesAt", iso(p.closesAt()));
        v.put("candidates", candidates);
        v.put("myVote", mine == null ? null : Map.of("choice", mine.choice(), "reasonCodes", List.of(mine.reasonCodes())));
        if ("CLOSED".equals(p.status()) || mine != null) {
            Map<String, Object> t = tally(p, candidates, votes);
            t.remove("reasons");
            v.put("result", t);
        } else {
            v.put("result", null);
        }
        v.put("myNotes", notes.stream().filter(n -> n.deletedAt() == null).map(PollStore::noteView).toList());
        v.put("notesSent", notes.size());
        return v;
    }

    static String iso(OffsetDateTime t) {
        return t == null ? null : t.toInstant().toString();
    }
}
