package com.cockymock;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.CannotGetJdbcConnectionException;

import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@WebMvcTest(HealthController.class)
@Import(SecurityConfig.class)
class SecurityTest {
    @Autowired MockMvc http;
    @MockitoBean JdbcTemplate database;

    @Test void defaultProfileBlocksMemberData() throws Exception {
        http.perform(get("/api/members")).andExpect(status().isForbidden());
        http.perform(get("/api/v1/teams/123/members")).andExpect(status().isForbidden());
    }

    @Test void connectionFailureReturnsUnavailable() throws Exception {
        when(database.queryForObject("SELECT 1", Integer.class))
                .thenThrow(new CannotGetJdbcConnectionException("offline"));
        http.perform(get("/api/v1/health")).andExpect(status().isServiceUnavailable())
                .andExpect(jsonPath("$.database").value("Disconnected"));
    }
}
