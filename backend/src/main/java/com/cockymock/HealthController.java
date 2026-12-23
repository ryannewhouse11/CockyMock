package com.cockymock;

import java.time.Instant;
import com.cockymock.infrastructure.StorageCheck;
import com.cockymock.infrastructure.EncryptedBackup;
import java.util.Optional;
import org.springframework.dao.DataAccessException;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
record HealthController(JdbcTemplate database, Optional<StorageCheck> storage, Optional<EncryptedBackup> backup) {
    record Health(String status, String service, String database, Instant timestamp, String storageCheck, String backupCheck) {}

    @GetMapping({"/api/health", "/api/v1/health"})
    ResponseEntity<Health> health() {
        try {
            database.queryForObject("SELECT 1", Integer.class);
            return ResponseEntity.ok(new Health("OK", "CockyMock", "Connected", Instant.now(),storage.map(StorageCheck::result).orElse("Disabled"),backup.map(EncryptedBackup::result).orElse("Disabled")));
        } catch (DataAccessException unavailable) {
            return ResponseEntity.status(503).body(
                    new Health("ERROR", "CockyMock", "Disconnected", Instant.now(),storage.map(StorageCheck::result).orElse("Disabled"),"Unavailable"));
        }
    }
}
