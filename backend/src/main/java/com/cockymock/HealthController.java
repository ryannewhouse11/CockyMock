package com.cockymock;

import java.time.Instant;
import org.springframework.dao.DataAccessException;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
record HealthController(JdbcTemplate database) {
    record Health(String status, String service, String database, Instant timestamp) {}

    @GetMapping("/")
    String home() {
        return "CockyMock backend is running!";
    }

    @GetMapping({"/api/health", "/api/v1/health"})
    ResponseEntity<Health> health() {
        try {
            database.queryForObject("SELECT 1", Integer.class);
            return ResponseEntity.ok(new Health("OK", "CockyMock", "Connected", Instant.now()));
        } catch (DataAccessException unavailable) {
            return ResponseEntity.status(503).body(
                    new Health("ERROR", "CockyMock", "Disconnected", Instant.now()));
        }
    }
}
