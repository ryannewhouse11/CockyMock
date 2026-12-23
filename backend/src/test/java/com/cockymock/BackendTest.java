package com.cockymock;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;

import static org.hamcrest.Matchers.containsInAnyOrder;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(properties = {
    "spring.datasource.url=${TEST_JDBC_URL:jdbc:tc:postgresql:17:///testdb}",
    "spring.datasource.username=postgres", "spring.datasource.password=test"
})
@ActiveProfiles("demo")
@AutoConfigureMockMvc
class BackendTest {
    static final String TEAM = "00000000-0000-4000-8000-000000000001";
    static final String CAPTAIN = "00000000-0000-4000-8000-000000000002";
    static final String MEMBER = "00000000-0000-4000-8000-000000000003";
    static final String ROSTER = "/api/v1/teams/" + TEAM + "/members";
    @Autowired MockMvc http;

    @Test void health() throws Exception {
        http.perform(get("/api/health")).andExpect(status().isOk())
                .andExpect(jsonPath("$.database").value("Connected"));
    }

    @Test void roster() throws Exception {
        http.perform(get(ROSTER)).andExpect(status().isOk())
                .andExpect(jsonPath("$[*].role", containsInAnyOrder("CAPTAIN", "MEMBER")))
                .andExpect(jsonPath("$[*].user.email",
                        containsInAnyOrder("captain@example.com", "member@example.com")));
    }

    @Test void captainRole() throws Exception {
        http.perform(get(ROSTER + "/" + CAPTAIN)).andExpect(status().isOk())
                .andExpect(jsonPath("$.role").value("CAPTAIN"));
    }

    @Test void memberTeams() throws Exception {
        http.perform(get("/api/v1/users/" + MEMBER + "/teams")).andExpect(status().isOk())
                .andExpect(jsonPath("$[0].team.id").value(TEAM))
                .andExpect(jsonPath("$[0].role").value("MEMBER"));
    }

    @Test void missingMembership() throws Exception {
        http.perform(get(ROSTER + "/" + TEAM)).andExpect(status().isNotFound());
    }

    @Test void disposableCrud() throws Exception {
        String path = "/api/members";
        String body = "{\"name\":\"Alex\",\"email\":\"Alex@EMAIL.SC.EDU\"}";
        http.perform(post(path).contentType("application/json").content(body))
                .andExpect(status().isCreated()).andExpect(jsonPath("$.id").value(1));
        http.perform(post(path).contentType("application/json").content(body))
                .andExpect(status().isConflict());
        http.perform(patch(path + "/1").contentType("application/json").content("{\"name\":\" X \"}"))
                .andExpect(status().isBadRequest());
        http.perform(patch(path + "/1").contentType("application/json").content("{\"name\":\"Jo\"}"))
                .andExpect(status().isOk());
        http.perform(get(path + "/1")).andExpect(jsonPath("$.name").value("Jo"));
        http.perform(delete(path + "/1")).andExpect(status().isNoContent());
        http.perform(get(path + "/1")).andExpect(status().isNotFound());
    }
}
