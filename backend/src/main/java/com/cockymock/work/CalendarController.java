package com.cockymock.work;

import com.cockymock.access.Access;
import java.util.*;
import java.time.*;
import java.time.format.DateTimeFormatter;
import org.springframework.context.annotation.Profile;
import org.springframework.http.*;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@Profile("hosted")
class CalendarController{
    final TeamData data;
    CalendarController(TeamData data){this.data=data;}
    @PostMapping("/api/v1/workspace/{team}/plan/calendar/{enabled}")
    Map<String,String> toggle(@AuthenticationPrincipal UUID user,@PathVariable UUID team,@PathVariable boolean enabled){
        data.member(user,team);
        if(!enabled){
            data.db.update("DELETE FROM calendar_tokens WHERE team=? AND person=?",team,user);
            return Map.of();
        }
        String token=data.access.token();
        data.db.update("""
          INSERT INTO calendar_tokens(person,team,digest) VALUES (?,?,?)
          ON CONFLICT(person,team) DO UPDATE SET digest=excluded.digest
          """,user,team,Access.digest(token));
        return Map.of("url","https://cockymock.newhouseportfolio.com/calendar/"+token+".ics");
    }
    private static final DateTimeFormatter UTC=DateTimeFormatter.ofPattern("yyyyMMdd'T'HHmmss'Z'").withZone(ZoneOffset.UTC);
    @GetMapping(value="/calendar/{token}.ics",produces="text/calendar;charset=UTF-8")
    ResponseEntity<String> feed(@PathVariable String token){
        var teams=data.db.queryForList("""
          SELECT team FROM calendar_tokens c JOIN active_memberships a ON c.team=a.team_id AND c.person=a.user_id
          WHERE digest=?
          """,UUID.class,Access.digest(token));
        if(teams.isEmpty())return ResponseEntity.notFound().build();
        var events=data.db.query("""
          SELECT id,category,starts,ends FROM sessions_planned WHERE team=? AND NOT cancelled
          """,(r,i)->"BEGIN:VEVENT\r\nUID:"+r.getObject(1)+"@cockymock\r\nDTSTAMP:"+UTC.format(Instant.now())
            +"\r\nDTSTART:"+UTC.format(r.getTimestamp(3).toInstant())+"\r\nDTEND:"+UTC.format(r.getTimestamp(4).toInstant())
            +"\r\nSUMMARY:Mock Trial "+r.getString(2)+"\r\nEND:VEVENT\r\n",teams.getFirst());
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(
            "BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//CockyMock//USC//EN\r\n"+String.join("",events)+"END:VCALENDAR\r\n");
    }
}
