package com.cockymock.membership;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly = true)
public class MembershipService {
    private final MembershipRepository repository;

    MembershipService(MembershipRepository repository) {
        this.repository = repository;
    }

    record UserInfo(UUID id, String firstName, String lastName, String email) {}
    record TeamInfo(UUID id, String name) {}
    record MemberView(UUID id, Membership.Role role, Instant joinedAt, UserInfo user) {}
    record TeamView(UUID id, Membership.Role role, Instant joinedAt, TeamInfo team) {}

    private MemberView member(Membership row) {
        var user = row.user;
        return new MemberView(row.id, row.role, row.joinedAt,
                new UserInfo(user.id, user.firstName, user.lastName, user.email));
    }

    List<MemberView> getTeamMembers(UUID teamId) {
        return repository.findByTeam_IdOrderById(teamId).stream().map(this::member).toList();
    }

    Optional<MemberView> getMembership(UUID teamId, UUID userId) {
        return repository.findByTeam_IdAndUser_Id(teamId, userId).map(this::member);
    }

    List<TeamView> getUserTeams(UUID userId) {
        return repository.findByUser_IdOrderById(userId).stream()
                .map(row -> new TeamView(row.id, row.role, row.joinedAt,
                        new TeamInfo(row.team.id, row.team.name))).toList();
    }
}
