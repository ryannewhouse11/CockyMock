package com.cockymock.work;

import static com.cockymock.work.TeamData.*;
import com.fasterxml.jackson.databind.JsonNode;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.time.*;
import java.util.*;
import org.springframework.context.annotation.Profile;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

@RestController
@Profile("hosted")
@RequestMapping("/api/v1/workspace/{team}/competition")
class CompetitionController{
    private final TeamData data;
    CompetitionController(TeamData data){this.data=data;}
    record Hub(JsonNode strategy,JsonNode tournaments,JsonNode lineups,JsonNode ballots,JsonNode reflections){}
    @GetMapping
    Hub hub(@AuthenticationPrincipal UUID user,@PathVariable UUID team){
        boolean staff=data.staff(user,team);
        return new Hub(data.rows("SELECT * FROM strategy WHERE team=? ORDER BY official DESC,title",team),
          data.rows("SELECT * FROM tournaments WHERE team=? ORDER BY starts DESC",team),
          data.rows("SELECT * FROM lineups WHERE team=? ORDER BY label",team),
          data.rows("""
           SELECT b.id,b.tournament,b.lineup,b.opponent,b.ours,b.theirs,
           CASE WHEN ? THEN b.individual END AS individual,CASE WHEN ? THEN b.judge END AS judge
           FROM ballots b JOIN tournaments t ON b.tournament=t.id WHERE t.team=? ORDER BY t.starts,b.created
           """,staff,staff,team),
          data.rows("SELECT tournament,person,body FROM reflections JOIN tournaments t ON t.id=tournament WHERE team=? AND (person=? OR ?)",team,user,staff));
    }
    enum Topic{Theme,Theory,Argument,Timeline,Exhibit}
    enum Side{Plaintiff,Defense}
    record Strategy(UUID id,int version,@NotNull Topic kind,@NotNull Side side,@NotBlank @Size(max=200) String title,
        UUID point,UUID mark,boolean official,@NotNull @Size(max=24) Map<@Pattern(regexp="[a-zA-Z]+") String,@NotNull @Size(max=6000) String> content){}
    @PostMapping("/strategy") @Transactional
    UUID strategy(@AuthenticationPrincipal UUID user,@PathVariable UUID team,@Valid @RequestBody Strategy s){
        allow(data.captain(user,team));
        check(!s.official||s.kind==Topic.Theory);
        if(s.point!=null)check(data.db.queryForObject("SELECT EXISTS(SELECT FROM case_entries WHERE team_id=? AND id=? AND kind IN ('THEORY','COMPLAINT'))",Boolean.class,team,s.point));
        if(s.mark!=null)check(data.db.queryForObject("""
            SELECT EXISTS(SELECT FROM annotations a JOIN source_revisions s ON s.id=a.source_id
            WHERE s.team_id=? AND a.id=? AND a.visibility='TEAM')
            """,Boolean.class,team,s.mark));
        if(s.kind==Topic.Timeline)check(s.mark!=null&&Set.of("Confirmed","Disputed","Inferred").contains(s.content.getOrDefault("certainty","")));
        if(s.official)data.db.update("UPDATE strategy SET official=false,version=version+1 WHERE team=? AND side=? AND official AND id IS DISTINCT FROM ?",team,s.side.name(),s.id);
        String content=data.json.valueToTree(s.content).toString();
        if(s.id==null)return data.db.queryForObject("""
          INSERT INTO strategy(team,kind,side,title,point,mark,official,content,author)
          VALUES(?,?,?,?,?,?,?,?::jsonb,?) RETURNING id
          """,UUID.class,team,s.kind.name(),s.side.name(),s.title,s.point,s.mark,s.official,content,user);
        changed(data.db.update("""
          UPDATE strategy SET side=?,title=?,point=?,mark=?,official=?,content=?::jsonb,version=version+1
          WHERE team=? AND id=? AND version=? AND kind=?
          """,s.side.name(),s.title,s.point,s.mark,s.official,content,team,s.id,s.version,s.kind.name()));
        return s.id;
    }
    record Tournament(UUID id,int version,@NotBlank @Size(max=160) String title,@NotNull LocalDate starts,@NotNull LocalDate ends,
       @NotBlank @Size(max=500) String venue,@NotNull @Size(max=20000) String logistics,
       @NotNull @Size(max=100) Map<@Size(max=180) String,@NotNull Boolean> checklist){}
    @PostMapping("/tournament") @Transactional
    UUID tournament(@AuthenticationPrincipal UUID user,@PathVariable UUID team,@Valid @RequestBody Tournament t){
        allow(data.staff(user,team));check(!t.ends.isBefore(t.starts));
        String list=data.json.valueToTree(t.checklist).toString();
        if(t.id==null)return data.db.queryForObject("""
            INSERT INTO tournaments(team,title,starts,ends,venue,logistics,checklist,creator)
            VALUES(?,?,?,?,?,?,?::jsonb,?) RETURNING id
            """,UUID.class,team,t.title,t.starts,t.ends,t.venue,t.logistics,list,user);
        changed(data.db.update("""
          UPDATE tournaments SET title=?,starts=?,ends=?,venue=?,logistics=?,checklist=?::jsonb,version=version+1
          WHERE team=? AND id=? AND version=?
          """,t.title,t.starts,t.ends,t.venue,t.logistics,list,team,t.id,t.version));
        return t.id;
    }
    record Slot(@NotBlank @Size(max=160) String role,UUID person,@NotNull @Size(max=400) String restriction){}
    record Lineup(UUID id,int version,UUID tournament,@NotBlank @Size(max=160) String label,@NotNull Side side,
       @NotEmpty @Size(max=100) List<@Valid @NotNull Slot> slots,boolean alternative){}
    @PostMapping("/lineup")
    UUID lineup(@AuthenticationPrincipal UUID user,@PathVariable UUID team,@Valid @RequestBody Lineup l){
        allow(data.captain(user,team));
        if(l.tournament!=null)check(data.db.queryForObject("SELECT EXISTS(SELECT FROM tournaments WHERE team=? AND id=?)",Boolean.class,team,l.tournament));
        for(var slot:l.slots)if(slot.person!=null)data.member(slot.person,team);
        String slots=data.json.valueToTree(l.slots).toString();
        if(l.id==null)return data.db.queryForObject("""
            INSERT INTO lineups(tournament,team,label,side,slots,alternative) VALUES(?,?,?,?,?::jsonb,?) RETURNING id
            """,UUID.class,l.tournament,team,l.label,l.side.name(),slots,l.alternative);
        changed(data.db.update("""
            UPDATE lineups SET tournament=?,label=?,side=?,slots=?::jsonb,alternative=?,version=version+1
            WHERE team=? AND id=? AND version=? AND NOT EXISTS(SELECT FROM ballots WHERE lineup=?)
            """,l.tournament,l.label,l.side.name(),slots,l.alternative,team,l.id,l.version,l.id));
        return l.id;
    }
    record Score(@NotNull UUID person,@NotBlank @Size(max=160) String role,@Min(0) @Max(1000) int score,@NotNull @Size(max=5000) String feedback){}
    record Ballot(@NotNull UUID lineup,@NotBlank @Size(max=180) String judge,@NotBlank @Size(max=180) String opponent,
        @Min(0) @Max(10000) int ours,@Min(0) @Max(10000) int theirs,@NotNull @Size(max=100) List<@Valid @NotNull Score> individual){}
    @PostMapping("/ballot") @Transactional
    void ballot(@AuthenticationPrincipal UUID user,@PathVariable UUID team,@Valid @RequestBody Ballot b){
        allow(data.staff(user,team));
        for(var s:b.individual)data.member(s.person,team);
        changed(data.db.update("""
            INSERT INTO ballots(tournament,lineup,judge,opponent,ours,theirs,individual,author)
            SELECT tournament,id,?,?,?,?,?::jsonb,? FROM lineups WHERE team=? AND id=? AND tournament IS NOT NULL
            """,b.judge,b.opponent,b.ours,b.theirs,data.json.valueToTree(b.individual).toString(),user,team,b.lineup));
        data.audit(user,team,"Ballot recorded",b.lineup);
    }
    record Reflection(@NotBlank @Size(max=10000) String body){}
    @PostMapping("/reflection/{id}")
    void reflection(@AuthenticationPrincipal UUID user,@PathVariable UUID team,@PathVariable UUID id,@Valid @RequestBody Reflection r){
        data.member(user,team);
        changed(data.db.update("""
          INSERT INTO reflections(tournament,person,body) SELECT id,?,? FROM tournaments WHERE id=? AND team=? AND ends<?
          ON CONFLICT(tournament,person) DO UPDATE SET body=excluded.body
          """,user,r.body,id,team,LocalDate.now(ScheduleController.ZONE)));
    }
}
