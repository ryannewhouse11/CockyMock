package com.cockymock.membership;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.repository.Repository;

interface MembershipRepository extends Repository<Membership, UUID> {
    @EntityGraph(attributePaths = "user")
    List<Membership> findByTeam_IdOrderById(UUID teamId);

    @EntityGraph(attributePaths = "user")
    Optional<Membership> findByTeam_IdAndUser_Id(UUID teamId, UUID userId);

    @EntityGraph(attributePaths = "team")
    List<Membership> findByUser_IdOrderById(UUID userId);
}
