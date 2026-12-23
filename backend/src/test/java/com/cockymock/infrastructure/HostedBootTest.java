package com.cockymock.infrastructure;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(properties = {
    "spring.datasource.url=${TEST_JDBC_URL:jdbc:tc:postgresql:18:///hosted}",
    "NEON_HOST=ep-test.us-east-1.aws.neon.tech", "NEON_USER=postgres", "NEON_PASSWORD=test",
    "R2_ACCOUNT_ID=aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa", "R2_BUCKET=cockymock-dev",
    "R2_ACCESS_KEY_ID=test", "R2_SECRET_ACCESS_KEY=test", "RESEND_API_KEY=test"
})
@ActiveProfiles("hosted")
@AutoConfigureMockMvc
class HostedBootTest {
    @Autowired MockMvc http;

    @Test void onlyHealthExposed() throws Exception {
        http.perform(get("/api/v1/health")).andExpect(status().isOk())
                .andExpect(jsonPath("$.database").value("Connected"));
        for (String path : new String[]{"/api/members", "/api/v1/teams/123/members", "/actuator/env", "/api/files"}) {
            http.perform(get(path)).andExpect(status().isForbidden());
        }
    }
}
