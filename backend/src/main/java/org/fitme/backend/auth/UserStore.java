package org.fitme.backend.auth;

import java.time.Instant;
import java.time.OffsetDateTime;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
public class UserStore {

    public record UserRow(UUID userId, String email, String authProvider, String displayName, String role,
            String passwordHash, OffsetDateTime emailVerifiedAt, OffsetDateTime photoConsentAt) {
        public AuthUser principal() {
            return new AuthUser(userId, email, role);
        }

        public boolean verified() {
            return emailVerifiedAt != null;
        }
    }

    private static final String COLS = "user_id, email, auth_provider, display_name, role, password_hash, email_verified_at, photo_consent_at";

    private final JdbcClient jdbc;

    public UserStore(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    public Optional<UserRow> byEmail(String email) {
        return jdbc.sql("SELECT " + COLS + " FROM app_user WHERE email = ?").param(email).query(UserRow.class).optional();
    }

    public Optional<UserRow> byId(UUID id) {
        return jdbc.sql("SELECT " + COLS + " FROM app_user WHERE user_id = ?").param(id).query(UserRow.class).optional();
    }

    public UUID create(String email, String provider, String subject, String nickname, String passwordHash, boolean verified) {
        UUID id = UUID.randomUUID();
        jdbc.sql("""
                INSERT INTO app_user (user_id, email, auth_provider, provider_subject, display_name, password_hash, email_verified_at)
                VALUES (?, ?, ?, ?, ?, ?, ?)""")
                .params(id, email, provider, subject, nickname == null ? "" : nickname, passwordHash,
                        verified ? OffsetDateTime.now() : null)
                .update();
        return id;
    }

    public void updatePending(UUID id, String nickname, String passwordHash) {
        jdbc.sql("UPDATE app_user SET display_name = ?, password_hash = ? WHERE user_id = ?")
                .params(nickname, passwordHash, id).update();
    }

    public void setPassword(UUID id, String passwordHash) {
        jdbc.sql("UPDATE app_user SET password_hash = ? WHERE user_id = ?").params(passwordHash, id).update();
    }

    public void markVerified(UUID id) {
        jdbc.sql("UPDATE app_user SET email_verified_at = coalesce(email_verified_at, now()) WHERE user_id = ?").param(id).update();
    }

    public void setRole(UUID id, String role) {
        jdbc.sql("UPDATE app_user SET role = ? WHERE user_id = ?").params(role, id).update();
    }

    public void setPhotoConsent(UUID id, boolean agreed) {
        jdbc.sql("UPDATE app_user SET photo_consent_at = CASE WHEN ? THEN now() ELSE NULL END WHERE user_id = ?")
                .params(agreed, id).update();
    }

    public void delete(UUID id) {
        jdbc.sql("DELETE FROM app_user WHERE user_id = ?").param(id).update();
    }

    /** GET /api/me 모양 */
    public Map<String, Object> meView(UUID id) {
        UserRow u = byId(id).orElse(null);
        if (u == null) return null;
        boolean hasAvatar = jdbc.sql("SELECT count(*) FROM avatar WHERE user_id = ?").param(id).query(Integer.class).single() > 0;
        int garments = jdbc.sql("SELECT count(*) FROM garment WHERE owner_user_id = ? AND owner = 'MINE' AND deleted_at IS NULL AND tag_status = 'DONE'")
                .param(id).query(Integer.class).single();
        Map<String, Object> me = new LinkedHashMap<>();
        me.put("userId", u.userId().toString());
        me.put("email", u.email());
        me.put("nickname", u.displayName());
        me.put("role", u.role());
        me.put("hasAvatar", hasAvatar);
        me.put("garmentCount", garments);
        me.put("photoConsent", u.photoConsentAt() != null);
        return me;
    }

    // ── 메일 링크 토큰 ──
    public void saveToken(String hash, UUID userId, String kind, Instant expiresAt) {
        jdbc.sql("INSERT INTO auth_token (token_hash, user_id, kind, expires_at) VALUES (?, ?, ?, ?)")
                .params(hash, userId, kind, OffsetDateTime.ofInstant(expiresAt, java.time.ZoneOffset.UTC)).update();
    }

    public record TokenRow(String tokenHash, UUID userId, String kind, OffsetDateTime expiresAt, OffsetDateTime usedAt) {}

    public Optional<TokenRow> token(String hash, String kind) {
        return jdbc.sql("SELECT token_hash, user_id, kind, expires_at, used_at FROM auth_token WHERE token_hash = ? AND kind = ?")
                .params(hash, kind).query(TokenRow.class).optional();
    }

    public void useToken(String hash) {
        jdbc.sql("UPDATE auth_token SET used_at = now() WHERE token_hash = ?").param(hash).update();
    }

    public void deleteTokens(UUID userId, String kind) {
        jdbc.sql("DELETE FROM auth_token WHERE user_id = ? AND kind = ?").params(userId, kind).update();
    }
}
