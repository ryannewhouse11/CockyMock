package com.cockymock.access;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.util.Locale;
import java.util.UUID;
import org.springframework.context.annotation.Profile;
import org.springframework.http.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.web.bind.annotation.*;

@Profile("hosted")
@RestController
@RequestMapping("/api/v1/auth")
record SessionController(Access access, LoginDelivery delivery, JdbcTemplate db) {
    record EmailRequest(@NotBlank @Email @Size(max=254)
            @Pattern(regexp="(?i)[a-z0-9._%+'-]+@(?:[a-z0-9-]+\\.)*sc\\.edu") String email) {}
    record Link(@NotNull @Pattern(regexp="[A-Za-z0-9_-]{43}") String token) {}
    record ProfileData(@NotBlank @Size(max=80) String firstName, @NotBlank @Size(max=80) String lastName,
            @NotBlank @Size(max=60) String pronouns, @Min(2000) @Max(2100) int graduationYear,
            @NotBlank @Pattern(regexp="[+0-9() .-]{7,25}") String phone, @NotBlank @Size(max=120) String major,
            @Size(max=1000) String bio, @Size(max=250) @Pattern(regexp="(?:https://(?:www\\.)?linkedin\\.com/in/[a-zA-Z0-9_%-]+/?)?") String linkedin) {}

    @GetMapping("/csrf") CsrfToken csrf(CsrfToken token) { return token; }

    @PostMapping("/request") @ResponseStatus(HttpStatus.ACCEPTED)
    void request(@RequestBody @Valid EmailRequest input) {
        delivery.request(input.email().toLowerCase(Locale.ROOT));
    }

    private ResponseEntity<Void> cookie(String value, int seconds) {
        var cookie = ResponseCookie.from(Access.COOKIE, value).httpOnly(true).secure(true)
                .sameSite("Lax").path("/").maxAge(seconds).build();
        return ResponseEntity.noContent().header(HttpHeaders.SET_COOKIE, cookie.toString()).build();
    }

    @PostMapping("/redeem")
    ResponseEntity<Void> redeem(@RequestBody @Valid Link input) {
        return cookie(access.redeem(input.token()), 86400);
    }

    @GetMapping("/me")
    Access.Account me(@AuthenticationPrincipal UUID user) { return access.account(user); }

    @PostMapping("/logout")
    ResponseEntity<Void> logout(@CookieValue(Access.COOKIE) String raw) {
        access.revoke(raw);
        return cookie("", 0);
    }

    @PostMapping("/profile")
    Access.Account profile(@AuthenticationPrincipal UUID user, @RequestBody @Valid ProfileData p) {
        db.update("""
            UPDATE app_users SET first_name=?,last_name=?,pronouns=?,graduation_year=?,phone=?,major=?,
            bio=?,linkedin=?,onboarded_at=coalesce(onboarded_at,now()),updated_at=now() WHERE id=?
            """,p.firstName().strip(),p.lastName().strip(),p.pronouns(),p.graduationYear(),p.phone(),p.major(),
                p.bio(),p.linkedin(),user);
        return access.account(user);
    }
}
