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
import org.springframework.web.multipart.MultipartFile;

@RestController
@Profile("hosted")
@RequestMapping("/api/v1/workspace/{team}/plan")
class RosterController{
    final TeamData data;
    RosterController(TeamData data){this.data=data;}
    @PostMapping("/photo")
    void photo(@AuthenticationPrincipal UUID user,@PathVariable UUID team,@RequestPart MultipartFile image) throws java.io.IOException{
        data.member(user,team);check(image.getSize()<=200000&&image.getSize()>3);
        byte[] bytes=image.getBytes();check(bytes[0]==-1&&bytes[1]==-40&&bytes[2]==-1);
        data.db.update("INSERT INTO preferences(person,photo) VALUES(?,?) ON CONFLICT(person) DO UPDATE SET photo=excluded.photo",user,bytes);
    }
    @GetMapping(value="/photo/{id}",produces="image/jpeg")
    byte[] picture(@AuthenticationPrincipal UUID user,@PathVariable UUID team,@PathVariable UUID id){
        data.member(user,team);data.member(id,team);
        return data.db.queryForObject("SELECT photo FROM preferences WHERE person=?",byte[].class,id);
    }
    @GetMapping("/terms")
    JsonNode terms(@AuthenticationPrincipal UUID user,@PathVariable UUID team){
        data.member(user,team);allow(data.exec(user));
        return data.rows("SELECT id,name,starts_at,ends_at FROM teams WHERE ends_at>now() ORDER BY starts_at DESC");
    }
    record Term(@NotBlank @Size(max=120) String name,@NotNull LocalDate starts,@NotNull LocalDate ends,@NotNull UUID captain){}
    @PostMapping("/terms") @Transactional
    UUID create(@AuthenticationPrincipal UUID user,@PathVariable UUID team,@Valid @RequestBody Term t){
        data.member(user,team);allow(data.exec(user));data.member(t.captain,team);
        check(!t.ends.isBefore(t.starts)&&!t.ends.isBefore(LocalDate.now(ScheduleController.ZONE)));
        UUID id=data.db.queryForObject("INSERT INTO teams(name,starts_at,ends_at) VALUES(?,?,?) RETURNING id",UUID.class,t.name,
          t.starts.atStartOfDay(ScheduleController.ZONE).toOffsetDateTime(),t.ends.plusDays(1).atStartOfDay(ScheduleController.ZONE).toOffsetDateTime());
        data.db.update("INSERT INTO memberships(team_id,user_id,role) VALUES(?,?,'CAPTAIN')",id,t.captain);
        data.audit(user,id,"Appoint captain",t.captain);
        return id;
    }
    record Move(@NotNull UUID person,@NotNull String type,UUID destination,LocalDate until){}
    @PostMapping("/roster") @Transactional
    void move(@AuthenticationPrincipal UUID user,@PathVariable UUID team,@Valid @RequestBody Move m){
        allow(data.staff(user,team));boolean captain=data.captain(m.person,team);
        if(m.type.equals("Revoke")){
            allow(!captain&&!user.equals(m.person));
            changed(data.db.update("UPDATE memberships SET revoked_at=now() WHERE user_id=? AND team_id=? AND role='MEMBER' AND revoked_at IS NULL",m.person,team));
            data.db.update("DELETE FROM calendar_tokens WHERE person=? AND team=?",m.person,team);
        }else{
            allow(data.exec(user));check(m.destination!=null&&!team.equals(m.destination)&&Set.of("Transfer","Temporary","Additional").contains(m.type));
            if(m.type.equals("Temporary"))check(m.until!=null&&!m.until.isBefore(LocalDate.now(ScheduleController.ZONE)));
            if(m.type.equals("Transfer"))check(!captain);
            OffsetDateTime until=m.type.equals("Temporary")?m.until.plusDays(1).atStartOfDay(ScheduleController.ZONE).toOffsetDateTime():null;
            changed(data.db.update("""
               INSERT INTO memberships(user_id,team_id,access_until)
               SELECT ?,id,? FROM teams WHERE id=? AND ends_at>now() AND (?::timestamptz IS NULL OR starts_at<?)
               ON CONFLICT(user_id,team_id) DO UPDATE SET joined_at=now(),access_until=excluded.access_until
               WHERE memberships.revoked_at IS NULL AND memberships.access_until<=now() AND memberships.role='MEMBER'
               """,m.person,until,m.destination,until,until));
            if(m.type.equals("Transfer"))data.db.update("UPDATE memberships SET access_until=greatest(now(),(SELECT starts_at FROM teams WHERE id=?)) WHERE user_id=? AND team_id=?",m.destination,m.person,team);
            data.audit(user,m.destination,"Membership added",m.person);
        }
        data.audit(user,team,m.type,m.person);
    }
    @GetMapping("/archive")
    JsonNode archive(@AuthenticationPrincipal UUID user,@PathVariable UUID team){
        data.member(user,team);
        return data.rows("""
            SELECT t.name,s.title,s.release,a.quote,a.note,a.categories,a.start_offset,a.end_offset,s.first_line,s.page,
            s.numbering
            FROM memberships m JOIN teams t ON m.team_id=t.id JOIN source_revisions s ON s.team_id=t.id
            JOIN annotations a ON a.source_id=s.id AND a.author=m.user_id
            WHERE m.user_id=? AND m.revoked_at IS NULL AND m.joined_at<=now()
            AND (t.ends_at<=now() OR m.access_until<=now()) AND a.visibility='PRIVATE'
            ORDER BY a.created_at DESC
            """,user);
    }
}
