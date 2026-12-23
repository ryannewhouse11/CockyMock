package com.cockymock.membership;

import java.util.List;
import java.util.UUID;
import org.springframework.context.annotation.Profile;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@Profile("demo")
@RestController
@RequestMapping("/api/v1")
record MembershipController(MembershipService service) {
    @GetMapping("/teams/{teamId}/members")
    List<MembershipService.MemberView> roster(@PathVariable UUID teamId) {
        return service.getTeamMembers(teamId);
    }

    @GetMapping("/teams/{teamId}/members/{userId}")
    ResponseEntity<MembershipService.MemberView> member(@PathVariable UUID teamId, @PathVariable UUID userId) {
        return ResponseEntity.of(service.getMembership(teamId, userId));
    }

    @GetMapping("/users/{userId}/teams")
    List<MembershipService.TeamView> teams(@PathVariable UUID userId) {
        return service.getUserTeams(userId);
    }
}
