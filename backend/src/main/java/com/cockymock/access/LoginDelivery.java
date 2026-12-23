package com.cockymock.access;

import com.cockymock.infrastructure.ResendMail;
import java.io.IOException;
import java.util.UUID;
import org.springframework.context.annotation.Profile;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.EnableScheduling;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Profile("hosted")
@EnableScheduling
public class LoginDelivery {
    private final JdbcTemplate db;
    // Stop polling idle databases. A new request wakes the worker. A restart drains pending mail.
    private volatile long pollUntil = System.nanoTime() + java.time.Duration.ofMinutes(11).toNanos();
    private final Access access;
    private final ResendMail mail;

    private final org.springframework.transaction.support.TransactionTemplate tx;

    LoginDelivery(JdbcTemplate db, Access access, ResendMail mail,
            org.springframework.transaction.support.TransactionTemplate tx) {
        this.tx = tx;
        this.db = db;
        this.access = access;
        this.mail = mail;
    }

    @Transactional
    public void request(String email) {
        // Serialize the small pilot's quota check. Anonymous requests cannot create accounts.
        db.execute("SELECT pg_advisory_xact_lock(741013)");
        int queued = db.update("""
            INSERT INTO access_mail(user_id)
            SELECT u.id FROM app_users u WHERE lower(u.email)=? AND u.disabled_at IS NULL
            AND (EXISTS (SELECT 1 FROM active_memberships WHERE user_id=u.id)
                 OR EXISTS (SELECT 1 FROM eligible_invitations WHERE user_id=u.id))
            AND NOT EXISTS (SELECT 1 FROM access_mail WHERE user_id=u.id AND created_at>now()-interval '1 minute')
            AND (SELECT count(*) FROM access_mail WHERE user_id=u.id AND created_at>now()-interval '1 hour')<5
            AND (SELECT count(*) FROM access_mail WHERE created_at>now()-interval '1 minute')<30
            """, email);
        if (queued != 0) pollUntil = System.nanoTime() + java.time.Duration.ofMinutes(11).toNanos();
    }

    private record Job(UUID id, UUID user, String email, int attempts) {}

    @Scheduled(fixedDelayString = "${cockymock.delivery.delay:3000}", initialDelayString = "${cockymock.delivery.delay:3000}")
    public void tick() {
        if (System.nanoTime() < pollUntil) tx.executeWithoutResult(status -> deliver());
    }

    void deliver() {
        db.update("DELETE FROM login_links WHERE expires_at<=now()");
        db.update("DELETE FROM access_mail WHERE created_at<now()-interval '1 day'");
        var jobs = db.query("""
            SELECT q.id,q.user_id,u.email,q.attempts FROM access_mail q JOIN app_users u ON u.id=q.user_id
            WHERE q.sent_at IS NULL AND q.next_attempt<=now() AND q.attempts<4
            AND q.created_at>now()-interval '10 minutes'
            AND (EXISTS (SELECT 1 FROM active_memberships WHERE user_id=u.id)
                 OR EXISTS (SELECT 1 FROM eligible_invitations WHERE user_id=u.id))
            ORDER BY q.created_at LIMIT 1 FOR UPDATE OF q SKIP LOCKED
            """, (r,i) -> new Job(r.getObject(1,UUID.class),r.getObject(2,UUID.class),r.getString(3),r.getInt(4)));
        if (jobs.isEmpty()) return;
        Job job = jobs.getFirst();
        String token = access.token();
        try {
            mail.send(UUID.nameUUIDFromBytes((job.id() + "/" + job.attempts()).getBytes(java.nio.charset.StandardCharsets.UTF_8)),
                    job.email(), "Sign in to CockyMock",
                    "Open this single-use link within 15 minutes.\nhttps://cockymock.newhouseportfolio.com/#login="
                    + token + "\n\nIf you didn't request this email, ignore it.");
        } catch (IOException | InterruptedException ex) {
            if (ex instanceof InterruptedException) Thread.currentThread().interrupt();
            db.update("""
                UPDATE access_mail SET attempts=attempts+1,
                next_attempt=now()+make_interval(secs => 15*power(2,attempts)+random()*5) WHERE id=?
                """, job.id());
            return;
        }
        db.update("INSERT INTO login_links (user_id,token_hash) VALUES (?,?)", job.user(), Access.digest(token));
        db.update("UPDATE access_mail SET sent_at=now() WHERE id=?", job.id());
    }
}
