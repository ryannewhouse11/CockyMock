package com.cockymock.demo;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import org.springframework.context.annotation.Profile;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

/** Original disposable Express exercise. Never grants database membership. */
@RestController
@Profile("demo")
@RequestMapping("/api/members")
class DemoMembers {
    record Member(int id, String name, String email, String role) {}
    record Rename(@NotBlank String name) {}
    record Create(@NotBlank String name, @NotBlank @Email
                  @Pattern(regexp = "^[^@]+@([a-z0-9-]+[.])*sc[.]edu$") String email) {
        Create {
            if (email != null) email = email.strip().toLowerCase(Locale.ROOT);
        }
    }

    private final Map<Integer, Member> members = new LinkedHashMap<>();
    private int nextId = 1;

    private String checkedName(String name) {
        if (name.strip().length() < 2) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Name too short");
        }
        return name.strip();
    }

    @GetMapping
    synchronized List<Member> list() {
        return List.copyOf(members.values());
    }

    @GetMapping("/{id}")
    synchronized Member get(@PathVariable int id) {
        var member = members.get(id);
        if (member == null) throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        return member;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    synchronized Member create(@Valid @RequestBody Create input) {
        String name = checkedName(input.name());
        if (members.values().stream().anyMatch(m -> m.email().equals(input.email()))) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Email already exists");
        }
        var member = new Member(nextId++, name, input.email(), "member");
        members.put(member.id(), member);
        return member;
    }

    @PatchMapping("/{id}")
    synchronized Member update(@PathVariable int id, @Valid @RequestBody Rename input) {
        var old = get(id);
        var updated = new Member(id, checkedName(input.name()), old.email(), old.role());
        members.put(id, updated);
        return updated;
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    synchronized void delete(@PathVariable int id) {
        if (members.remove(id) == null) throw new ResponseStatusException(HttpStatus.NOT_FOUND);
    }
}
