package com.cockymock.membership;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "memberships")
class Membership {
    enum Role { CAPTAIN, MEMBER }

    @Id UUID id;
    @ManyToOne(fetch = FetchType.LAZY) @JoinColumn(name = "user_id") Account user;
    @ManyToOne(fetch = FetchType.LAZY) @JoinColumn(name = "team_id") Team team;
    @Enumerated(EnumType.STRING) Role role;
    Instant joinedAt;
}

@Entity
@Table(name = "app_users")
class Account {
    @Id UUID id;
    String firstName;
    String lastName;
    String email;
}

@Entity
@Table(name = "teams")
class Team {
    @Id UUID id;
    String name;
}
