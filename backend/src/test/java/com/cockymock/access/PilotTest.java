package com.cockymock.access;

import com.cockymock.infrastructure.ResendMail;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.http.Cookie;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.transaction.annotation.Transactional;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(properties={
    "spring.datasource.url=${TEST_JDBC_URL:jdbc:tc:postgresql:18:///pilot}",
    "NEON_HOST=ep-test.us-east-1.aws.neon.tech","NEON_USER=postgres","NEON_PASSWORD=test",
    "R2_ACCOUNT_ID=aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa","R2_BUCKET=cockymock-dev",
    "R2_ACCESS_KEY_ID=test","R2_SECRET_ACCESS_KEY=test","RESEND_API_KEY=test",
    "cockymock.delivery.delay=3600000"
})
@ActiveProfiles("hosted")
@AutoConfigureMockMvc
@Transactional
class PilotTest {
    @Autowired MockMvc http;
    @Autowired JdbcTemplate db;
    @Autowired ObjectMapper json;
    @Autowired LoginDelivery delivery;
    @Autowired Access access;
    @MockitoBean ResendMail mail;
    UUID team=UUID.randomUUID();
    String workspace="/api/v1/workspace/"+team;
    String sources=workspace+"/sources";
    String auth="/api/v1/auth/";
    Cookie csrf, captain, member, reader;
    String header;

    @BeforeEach void init() throws Exception {
        db.update("""
            INSERT INTO teams(id,name,starts_at,ends_at) VALUES (?,'Mock',now()-interval '1 day',now()+interval '1 day')
            """,team);
        captain=account("captain","CAPTAIN");
        member=account("member","MEMBER");
        reader=account("reader","MEMBER");
        var res=http.perform(get(auth+"csrf").secure(true)).andExpect(status().isOk()).andReturn().getResponse();
        csrf=res.getCookie("__Host-cm-csrf");
        header=json.readTree(res.getContentAsString()).get("token").asText();
        assertNotNull(csrf);
    }

    Cookie account(String name,String role) {
        UUID user=db.queryForObject("""
            INSERT INTO app_users(first_name,last_name,email,email_verified) VALUES ('Test','Pilot',?,true) RETURNING id
            """, UUID.class, name+"@email.sc.edu");
        db.update("INSERT INTO memberships(team_id,user_id,role) VALUES(?,?,?)",team,user,role);
        String raw=access.token();
        db.update("INSERT INTO sessions(user_id,token_hash) VALUES (?,?)",user,Access.digest(raw));
        return new Cookie(Access.COOKIE,raw);
    }

    ResultActions write(String path, Cookie session, String body) throws Exception {
        var request=post(path).secure(true).contentType("application/json").content(body)
                .cookie(csrf).header("X-XSRF-TOKEN",header);
        if(session!=null) request.cookie(session);
        return http.perform(request);
    }

    String id(ResultActions action) throws Exception {
        return json.readValue(action.andExpect(status().isOk()).andReturn().getResponse().getContentAsString(),String.class);
    }

    @Test void loginRequiresAnInviteAndProtectsAgainstReplay() throws Exception {
        String email="{\"email\":\"new@email.sc.edu\"}";
        http.perform(post(auth+"request").contentType("application/json").content(email)).andExpect(status().isForbidden());
        write(auth+"request",null,"{\"email\":\"fake@othersc.edu\"}").andExpect(status().isBadRequest());
        write(auth+"request",null,email).andExpect(status().isAccepted());
        delivery.deliver();
        verifyNoInteractions(mail);
        write(workspace+"/invitations",member,email).andExpect(status().isForbidden());
        write(workspace+"/invitations",captain,email).andExpect(status().isAccepted());
        write(auth+"request",null,email).andExpect(status().isAccepted());
        delivery.deliver();
        delivery.deliver();
        var msg=ArgumentCaptor.forClass(String.class);
        verify(mail,times(1)).send(any(),eq("new@email.sc.edu"),anyString(),msg.capture());
        String token=msg.getValue().split("#login=")[1].split("\\s")[0];
        String body="{\"token\":\""+token+"\"}";
        var result=write(auth+"redeem",null,body).andExpect(status().isNoContent()).andReturn().getResponse();
        Cookie session=result.getCookie(Access.COOKIE);
        assertTrue(session.getSecure() && session.isHttpOnly());
        assertEquals(86400,session.getMaxAge());
        write(auth+"redeem",null,body).andExpect(status().isForbidden());
        http.perform(get(auth+"me").cookie(session)).andExpect(jsonPath("$.teams[0].role").value("MEMBER"));
        write(auth+"logout",session,"{}").andExpect(status().isNoContent());
        http.perform(get(auth+"me").cookie(session)).andExpect(status().isForbidden());
    }

    @Test void expiredLinksAndRevokedMembershipFail() throws Exception {
        String raw=access.token();
        UUID user=access.session(member.getValue());
        db.update("INSERT INTO login_links(user_id,token_hash,expires_at) VALUES (?,?,now()-interval '1 hour')",
                user,Access.digest(raw));
        write(auth+"redeem",null,"{\"token\":\""+raw+"\"}").andExpect(status().isForbidden());
        db.update("UPDATE memberships SET revoked_at=now() WHERE user_id=?",user);
        http.perform(get(sources).cookie(member)).andExpect(status().isForbidden());
        db.update("UPDATE teams SET ends_at=now() WHERE id=?",team);
        http.perform(get(sources).cookie(captain)).andExpect(status().isForbidden());
    }

    @Test void privateUntilExplicitlySubmittedAndApproved() throws Exception {
        String input="""
            {"title":"Example witness","release":"Draft A","page":3,"firstLine":20,"text":"I saw rain."}
            """;
        write(sources,member,input).andExpect(status().isForbidden());
        String page=sources+"/"+id(write(sources,captain,input));
        String marks=page+"/highlights";
        String mark=id(write(marks,member,"""
            {"start":6,"end":10,"categories":["BIAS","BACKGROUND"],"perspective":"DEFENSE","note":"test"}
            """));
        http.perform(get(page).cookie(member)).andExpect(jsonPath("$.highlights[0].quote").value("rain"));
        http.perform(get(page).cookie(captain)).andExpect(jsonPath("$.highlights").isEmpty());
        write(marks+"/"+mark+"/submit",reader,"{}").andExpect(status().isNotFound());
        String submitted=id(write(marks+"/"+mark+"/submit",member,"{}"));
        write(marks+"/"+mark+"/submit",member,"{}").andExpect(status().isNotFound());
        String edit="{\"note\":\"Private changes\",\"version\":1}";
        write(marks+"/"+mark+"/note",captain,edit).andExpect(status().isConflict());
        write(marks+"/"+mark+"/note",member,edit).andExpect(status().isNoContent());
        write(marks+"/"+mark+"/note",member,edit).andExpect(status().isConflict());
        http.perform(get(page).cookie(reader)).andExpect(jsonPath("$.highlights").isEmpty());
        http.perform(get(page).cookie(captain)).andExpect(jsonPath("$.highlights[0].visibility").value("PENDING"));
        String review=marks+"/"+submitted+"/review";
        write(review,member,"{\"approve\":true}").andExpect(status().isForbidden());
        write(review,captain,"{\"approve\":true}").andExpect(status().isNoContent());
        http.perform(get(page).cookie(reader)).andExpect(jsonPath("$.highlights[0].visibility").value("TEAM"))
                .andExpect(jsonPath("$.highlights[0].note").value("test"))
                .andExpect(jsonPath("$.highlights[1]").doesNotExist());
        write(marks+"/"+submitted+"/note",member,edit).andExpect(status().isConflict());
        write(marks+"/"+submitted+"/note",captain,edit).andExpect(status().isNoContent());
        http.perform(get(page.replace(team.toString(),UUID.randomUUID().toString())).cookie(reader))
                .andExpect(status().isForbidden());
    }
}
