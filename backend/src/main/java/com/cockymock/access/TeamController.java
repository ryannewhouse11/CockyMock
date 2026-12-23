package com.cockymock.access;

import java.util.Locale;
import java.util.UUID;
import jakarta.validation.Valid;
import org.springframework.context.annotation.Profile;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@Profile("hosted")
@RequestMapping("/api/v1/workspace/{team}")
class TeamController {
    private final Access access;
    private final JdbcTemplate db;
    private final LoginDelivery delivery;

    TeamController(Access access, JdbcTemplate db, LoginDelivery delivery) {
        this.access = access;
        this.db = db;
        this.delivery = delivery;
    }

    @Transactional
    @PostMapping("/invitations")
    @ResponseStatus(HttpStatus.ACCEPTED)
    public void invite(@AuthenticationPrincipal UUID captain, @PathVariable UUID team,
            @RequestBody @Valid SessionController.EmailRequest input) {
        if (!access.captain(captain,team) && !Boolean.TRUE.equals(db.queryForObject("SELECT EXISTS(SELECT FROM appointments WHERE user_id=? AND now()>=starts_at AND now()<ends_at)",Boolean.class,captain))) throw Access.denied();
        String email=input.email().toLowerCase(Locale.ROOT);
        db.update("""
            INSERT INTO app_users(first_name,last_name,email) VALUES ('','',?)
            ON CONFLICT (lower(email)) DO NOTHING
            """,email);
        UUID user=db.queryForList("""
            SELECT id FROM app_users WHERE lower(email)=? AND disabled_at IS NULL FOR UPDATE
            """,UUID.class,email).stream().findFirst().orElseThrow(Access::denied);
        if (db.queryForObject("SELECT EXISTS(SELECT FROM memberships WHERE user_id=? AND team_id=?)",
                Boolean.class,user,team)) throw new ResponseStatusException(HttpStatus.CONFLICT);
        db.update("""
            UPDATE invitations SET revoked_at=now() WHERE team_id=? AND lower(email)=?
            AND accepted_at IS NULL AND revoked_at IS NULL
            """,team,email);
        db.update("""
            INSERT INTO invitations(email,team_id,invited_by_id,token_hash) VALUES (?,?,?,?)
            """,email,team,captain,Access.digest(access.token()));
        delivery.request(email);
    }
}
