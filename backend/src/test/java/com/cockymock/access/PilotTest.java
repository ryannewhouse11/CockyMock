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
    @MockitoBean com.cockymock.infrastructure.PrivateFiles files;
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
        String entries=sources+"/entries";
        String point="{\"kind\":\"THEORY\",\"title\":\"Notice\",\"body\":\"Plaintiff\"}";
        write(entries,member,point).andExpect(status().isForbidden());
        String theory=id(write(entries,captain,point));
        String link="""
            {"kind":"LINK","mark":"%s","point":"%s","title":"Supports","body":""}
            """.formatted(mark,theory);
        write(entries,captain,link).andExpect(status().isNotFound());
        id(write(entries,member,link));
        id(write(entries,member,link.replace("LINK","DIRECT").replace(theory,"").replace("\"point\":\"\",","")));
        http.perform(get(entries).cookie(captain)).andExpect(jsonPath("$[1]").doesNotExist());
        String submitted=id(write(marks+"/"+mark+"/submit",member,"{}"));
        write(marks+"/"+mark+"/submit",member,"{}").andExpect(status().isNotFound());
        String edit="{\"note\":\"Private changes\",\"version\":1}";
        write(marks+"/"+mark+"/note",captain,edit).andExpect(status().isConflict());
        write(marks+"/"+mark+"/note",member,edit).andExpect(status().isNoContent());
        write(marks+"/"+mark+"/note",member,edit).andExpect(status().isConflict());
        http.perform(get(page).cookie(reader)).andExpect(jsonPath("$.highlights").isEmpty());
        http.perform(get(page).cookie(captain)).andExpect(jsonPath("$.highlights[0].visibility").value("PENDING"));
        http.perform(get(entries).cookie(captain)).andExpect(jsonPath("$[1].mark").value(submitted))
                .andExpect(jsonPath("$[2]").doesNotExist());
        http.perform(get(entries).cookie(reader)).andExpect(jsonPath("$[1]").doesNotExist());
        String review=marks+"/"+submitted+"/review";
        write(review,member,"{\"approve\":true}").andExpect(status().isForbidden());
        write(review,captain,"{\"approve\":true}").andExpect(status().isNoContent());
        http.perform(get(page).cookie(reader)).andExpect(jsonPath("$.highlights[0].visibility").value("TEAM"))
                .andExpect(jsonPath("$.highlights[0].note").value("test"))
                .andExpect(jsonPath("$.highlights[1]").doesNotExist());
        String discussion="""
          {"kind":"COMMENT","mark":"%s","title":"Discussion","body":"Test comment"}
          """.formatted(submitted);
        String thread=id(write(entries,member,discussion));
        String reply=discussion.replace("Discussion","Reply").replace("{","{\"point\":\""+thread+"\",");
        id(write(entries,reader,reply));
        write(entries,reader,reply.replace(thread,theory)).andExpect(status().isBadRequest());
        write(entries,member,reply.replace(submitted,mark)).andExpect(status().isBadRequest());
        write(marks+"/"+submitted+"/note",member,edit).andExpect(status().isConflict());
        write(marks+"/"+submitted+"/note",captain,edit).andExpect(status().isNoContent());
        http.perform(get(page.replace(team.toString(),UUID.randomUUID().toString())).cookie(reader))
                .andExpect(status().isForbidden());
    }

    @Test void importChecksRolesAndPreservesLineNumbers() throws Exception {
        String packet="""
            {"series":"PACKET","release":"January","sections":[{"title":"Statement","text":"one\\ntwo","lines":["3:29","4:30"]}]}
            """;
        write(sources+"/import",member,packet).andExpect(status().isForbidden());
        write(sources+"/import",captain,packet.replace("4:30","bad")).andExpect(status().isBadRequest());
        id(write(sources+"/import",captain,packet));
        write(sources+"/import",captain,packet).andExpect(status().isConflict());
        http.perform(get(sources+"/library").cookie(reader)).andExpect(status().isOk())
                .andExpect(jsonPath("$[0].source.numbering").value("3:29,4:30"));
    }

    @Test void pdfAccessRequiresMembershipAndCaptainUpload() throws Exception {
        var packet=new org.springframework.mock.web.MockMultipartFile("packet","data.json","application/json","""
            {"series":"MRE","release":"Test","sections":[{"title":"Rule","text":"example","lines":["1:1"]}]}
            """.getBytes());
        var file=new org.springframework.mock.web.MockMultipartFile("file","test.pdf","application/pdf","%PDF-test".getBytes());
        http.perform(multipart(sources+"/pdf").file(packet).file(file).secure(true)
            .cookie(csrf,member).header("X-XSRF-TOKEN",header)).andExpect(status().isForbidden());
        verifyNoInteractions(files);
        String source=id(http.perform(multipart(sources+"/pdf").file(packet).file(file).secure(true)
            .cookie(csrf,captain).header("X-XSRF-TOKEN",header)));
        verify(files).upload(any(),any());
        http.perform(get(sources+"/"+source+"/pdf")).andExpect(status().isForbidden());
        verify(files,never()).download(any());
    }

    @Test void privateReplacementDoesNotMoveOriginal() throws Exception {
        String first=id(write(sources,captain,"""
            {"title":"Test","release":"A","page":1,"firstLine":1,"text":"old"}
            """));
        String mark=id(write(sources+"/"+first+"/highlights",member,"""
            {"start":0,"end":3,"categories":["BIAS"],"perspective":"PLAINTIFF"}
            """));
        UUID doc=db.queryForObject("SELECT document_id FROM source_revisions WHERE id=?",UUID.class,UUID.fromString(first));
        String next=id(write(sources,captain,"""
            {"title":"Test","release":"B","document":"%s","page":2,"firstLine":1,"text":"new"}
            """.formatted(doc)));
        String body="""
            {"original":"%s","version":1,"start":0,"end":3}
            """.formatted(mark);
        String url=sources+"/"+next+"/replace";
        write(url,captain,body).andExpect(status().isConflict());
        id(write(url,member,body));
        write(url,member,body).andExpect(status().isConflict());
        http.perform(get(sources+"/"+next).cookie(member)).andExpect(jsonPath("$.highlights[0].quote").value("new"));
        http.perform(get(sources+"/"+first).cookie(member)).andExpect(jsonPath("$.highlights[0].quote").value("old"));
        http.perform(get(sources+"/"+next).cookie(captain)).andExpect(jsonPath("$.highlights").isEmpty());
    }

    @Test void questionsAndDraftsStayScopedAfterReplyAndRevocation() throws Exception {
        String url=sources+"/entries";
        String question=id(write(url,member,"""
            {"kind":"QUESTION","title":"Issue","body":"Check this citation"}
            """));
        String reply="""
            {"kind":"RESPONSE","point":"%s","title":"Reply","body":"Checked"}
            """.formatted(question);
        write(url,reader,reply).andExpect(status().isBadRequest());
        id(write(url,captain,reply));
        id(write(url,member,"""
            {"kind":"CROSS","title":"Draft","body":"Private wording"}
            """));
        http.perform(get(url).cookie(member)).andExpect(jsonPath("$.length()").value(3));
        http.perform(get(url).cookie(captain)).andExpect(jsonPath("$.length()").value(2));
        http.perform(get(url).cookie(reader)).andExpect(jsonPath("$").isEmpty());
        db.update("UPDATE memberships SET revoked_at=now() WHERE user_id=?",access.session(member.getValue()));
        http.perform(get(url).cookie(member)).andExpect(status().isForbidden());
        http.perform(get(sources+"/library").cookie(member)).andExpect(status().isForbidden());
    }
    @Test void approvalPinsSnapshotAndRevocationClosesCalendar() throws Exception {
        UUID person=access.session(member.getValue());
        String plan=workspace+"/plan";
        String body="""
            {"title":"Practice","category":"Practice","start":"2026-12-26T16:00","end":"2026-12-26T17:00",
            "weeks":2,"venue":"Private address","zoom":"https://usc.zoom.us/j/1234","agenda":"Private agenda"}
            """;
        db.update("UPDATE teams SET starts_at=now()-interval '5 years',ends_at=now()+interval '10 years' WHERE id=?",team);
        write(plan+"/event",member,body).andExpect(status().isForbidden());
        id(write(plan+"/event",captain,body));
        String url=json.readTree(write(plan+"/calendar/true",member,"{}").andReturn().getResponse().getContentAsString()).get("url").asText();
        String feed=java.net.URI.create(url).getPath();
        String text=http.perform(get(feed)).andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        assertTrue(text.contains("BEGIN:VEVENT"));
        assertFalse(text.contains("zoom")||text.contains("Private"));
        write(plan+"/calendar/false",member,"{}").andExpect(status().isOk());
        http.perform(get(feed)).andExpect(status().isNotFound());
        String task=id(write(plan+"/tasks",captain,"""
            {"title":"Prepare","instructions":"Write questions","minutes":20,"due":"2026-12-29T15:00",
            "reviewers":[],"assignees":["%s"]}
            """.formatted(person)));
        String path=plan+"/tasks/"+task;
        String command="""
            {"person":"%s","operation":"Submit","text":"original","version":1}
            """.formatted(person);
        write(path,member,command).andExpect(status().isOk());
        write(path,member,command).andExpect(status().isConflict());
        command=command.replace(":1}",":2}").replace("Submit","Review");
        write(path,reader,command).andExpect(status().isForbidden());
        write(path,captain,command).andExpect(status().isOk());
        command=command.replace(":2}",":3}").replace("Review","Approve");
        write(path,member,command).andExpect(status().isForbidden());
        write(path,captain,command).andExpect(status().isOk());
        write(path,member,command.replace(":3}",":4}").replace("Approve","Save").replace("original","edited")).andExpect(status().isOk());
        http.perform(get(plan).cookie(member)).andExpect(status().isOk())
            .andExpect(jsonPath("$.work[0].draft").value("edited"))
            .andExpect(jsonPath("$.work[0].approved_text").value("original"))
            .andExpect(jsonPath("$.events.length()").value(2));
        http.perform(get(plan).cookie(reader)).andExpect(jsonPath("$.work").isEmpty());
    }
    String read(String path,Cookie user) throws Exception {
        return http.perform(get(path).secure(true).cookie(user)).andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
    }
    @Test void practicePrivacy() throws Exception {
        String path=workspace+"/training";
        String quiz=id(write(path,captain,"""
            {"title":"Rules","assigned":[],"publish":true,"limit":1,"questions":[{"type":"Short","prompt":"First rule","answers":["secret answer"],"choices":[],"rule":"","explanation":"","points":2}]}
            """));
        assertFalse(read(path,member).contains("secret answer"));
        String started=write(path+"/"+quiz+"/start",member,"{}").andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        assertFalse(started.contains("secret answer"));
        String attempt=json.readTree(started).get("id").asText();
        String submit=path+"/submit/"+attempt;
        write(submit,reader,"{\"responses\":[\"wrong\"]}").andExpect(status().isForbidden());
        write(submit,member,"{\"responses\":[\"secret answer\"]}").andExpect(status().isOk());
        assertFalse(read(path,reader).contains(attempt));
        assertTrue(read(path,captain).contains(attempt));
        assertEquals(100,json.readTree(read(path,member)).at("/attempts/0/score").asInt());
        write(path+"/"+quiz+"/start",member,"{}").andExpect(status().isBadRequest());
    }
    @Test void crossRequiresCitationsOnEveryQuestionForApproval() throws Exception {
        String path=workspace+"/writing";
        String source=id(write(sources,captain,"""
          {"title":"Witness","release":"A","page":2,"firstLine":15,"text":"I was there."}
          """));
        UUID witness=db.queryForObject("SELECT document_id FROM source_revisions WHERE id=?",UUID.class,UUID.fromString(source));
        String first="""
          {"id":"q1","section":"Notice","prompt":"You were there?","answer":"Yes","objection":"","notes":"","yes":"","no":"",
           "passage":{"source":"%s","start":0,"end":12}}
          """.formatted(source).strip();
        String missing="""
          {"id":"q2","section":"","prompt":"You attended?","answer":"","objection":"","notes":"","yes":"","no":""}
          """.strip();
        String create="""
          {"title":"Exam","kind":"CROSS","side":"DEFENSE","shared":true,"editors":[],"witness":"%s","blocks":[%s,%s]}
          """.formatted(witness,first,missing);
        write(path,captain,create.replace(source,UUID.randomUUID().toString())).andExpect(status().isForbidden());
        write(path,captain,create.replace(witness.toString(),UUID.randomUUID().toString())).andExpect(status().isForbidden());
        write(path,captain,create.replace(":12}",":99}")).andExpect(status().isBadRequest());
        String doc=path+"/"+id(write(path,captain,create));
        var summary=json.readTree(read(path,member)).get("documents").get(0);
        assertEquals(2,summary.get("questions").asInt());
        assertEquals(1,summary.get("cited").asInt());
        assertFalse(summary.has("blocks"));
        write(doc+"/approve/1",captain,"{}").andExpect(status().isBadRequest());
        String revision="""
          {"version":1,"blocks":[%s,%s]}
          """.formatted(first,first.replace("q1","q2"));
        write(doc+"/save",captain,revision).andExpect(status().isOk());
        write(doc+"/approve/2",member,"{}").andExpect(status().isForbidden());
        write(doc+"/approve/2",captain,"{}").andExpect(status().isOk());
        assertEquals(2,json.readTree(read(path,member)).get("documents").get(0).get("cited").asInt());
        assertTrue(read(doc,member).contains(source));
        assertFalse(read(sources+"/library",member).contains("You were there?"));
    }
    @Test void writingPrivacy() throws Exception {
        String path=workspace+"/writing";
        String blocks="""
          [{"id":"one","section":"Facts","prompt":"When?","answer":"","objection":"","notes":"","yes":"","no":""}]
          """;
        String doc=id(write(path,member,"{\"title\":\"Draft\",\"kind\":\"DIRECT\",\"side\":\"DEFENSE\",\"editors\":[],\"blocks\":"+blocks+"}"));
        assertFalse(read(path,captain).contains(doc));
        http.perform(get(path+"/"+doc).secure(true).cookie(captain)).andExpect(status().isForbidden());
        String body="{\"version\":1,\"blocks\":"+blocks+"}";
        write(path+"/"+doc+"/save",member,body).andExpect(status().isOk());
        write(path+"/"+doc+"/save",member,body).andExpect(status().isConflict());
        assertEquals(2,json.readTree(read(path+"/"+doc,member)).get("versions").size());
    }
    @Test void staffBallot() throws Exception {
        String path=workspace+"/competition";
        String tournament=id(write(path+"/tournament",captain,"""
           {"title":"Cup","starts":"2026-01-01","ends":"2026-01-02","venue":"Hall","logistics":"","checklist":{}}
           """));
        String lineup=id(write(path+"/lineup",captain,"""
           {"label":"Round one","side":"Defense","tournament":"%s","slots":[{"role":"Witness","restriction":""}]}
           """.formatted(tournament)));
        String ballot="""
           {"lineup":"%s","judge":"Restricted judge","opponent":"Other","ours":40,"theirs":30,"individual":[]}
           """.formatted(lineup);
        write(path+"/ballot",member,ballot).andExpect(status().isForbidden());
        write(path+"/ballot",captain,ballot).andExpect(status().isOk());
        assertFalse(read(path,member).contains("Restricted judge"));
        assertTrue(read(path,captain).contains("Restricted judge"));
    }
}
