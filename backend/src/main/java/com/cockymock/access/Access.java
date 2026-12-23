package com.cockymock.access;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.util.Base64;
import java.util.HexFormat;
import java.util.List;
import java.util.UUID;
import org.springframework.context.annotation.Profile;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
@Profile("hosted")
public class Access {
    static final String COOKIE = "__Host-cockymock";
    private final SecureRandom random = new SecureRandom();
    private final JdbcTemplate db;

    Access(JdbcTemplate db) { this.db = db; }

    public String token() {
        byte[] bytes = new byte[32];
        random.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    public static String digest(String value) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256")
                    .digest(value.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }

    static ResponseStatusException denied() { return new ResponseStatusException(HttpStatus.FORBIDDEN); }

    public UUID session(String cookie) {
        if (cookie == null || !cookie.matches("[A-Za-z0-9_-]{43}")) return null;
        return db.queryForList("""
            SELECT user_id FROM sessions s WHERE s.token_hash=? AND s.revoked_at IS NULL
            AND s.expires_at > now() AND EXISTS (SELECT 1 FROM active_memberships a WHERE a.user_id=s.user_id)
            """, UUID.class, digest(cookie)).stream().findFirst().orElse(null);
    }

    public boolean captain(UUID user, UUID team) {
        return db.queryForList("SELECT role FROM active_memberships WHERE user_id=? AND team_id=?",
                String.class, user, team).stream().findFirst().orElseThrow(Access::denied).equals("CAPTAIN");
    }

    record Team(UUID id, String name, String role) {}
    record Account(String email, String firstName, String lastName, boolean onboarded, List<Team> teams) {}

    Account account(UUID user) {
        var teams = db.query("SELECT team_id,name,role FROM active_memberships WHERE user_id=? ORDER BY name",
                (r, i) -> new Team(r.getObject(1, UUID.class), r.getString(2), r.getString(3)), user);
        if (teams.isEmpty()) throw denied();
        return db.queryForObject("""
                SELECT email,first_name,last_name,onboarded_at IS NOT NULL FROM app_users WHERE id=?
                """, (r, i) -> new Account(r.getString(1), r.getString(2), r.getString(3), r.getBoolean(4), teams), user);
    }

    @Transactional
    public String redeem(String raw) {
        var user = db.queryForList("""
            UPDATE login_links SET consumed_at=now() WHERE token_hash=? AND consumed_at IS NULL
            AND expires_at>now() RETURNING user_id
            """, UUID.class, digest(raw)).stream().findFirst().orElseThrow(Access::denied);
        db.update("""
            WITH accepted AS (
                UPDATE invitations i SET accepted_at=now() FROM eligible_invitations e
                WHERE e.id=i.id AND e.user_id=? AND e.created_at<=
                (SELECT created_at FROM login_links WHERE token_hash=?)
                AND i.revoked_at IS NULL AND i.accepted_at IS NULL RETURNING i.team_id
            )
            INSERT INTO memberships(user_id,team_id) SELECT ?,team_id FROM accepted ON CONFLICT DO NOTHING
            """,user,digest(raw),user);
        if (db.update("""
            UPDATE app_users SET email_verified=true WHERE id=? AND disabled_at IS NULL
            AND EXISTS (SELECT 1 FROM active_memberships WHERE user_id=?)
            """, user, user) != 1) throw denied();
        String session = token();
        db.update("INSERT INTO sessions (token_hash,user_id) VALUES (?,?)", digest(session), user);
        return session;
    }

    void revoke(String raw) {
        db.update("UPDATE sessions SET revoked_at=now() WHERE token_hash=? AND revoked_at IS NULL", digest(raw));
    }
}
