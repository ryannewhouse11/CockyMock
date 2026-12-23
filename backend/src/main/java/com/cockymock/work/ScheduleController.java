package com.cockymock.work;

import static com.cockymock.work.TeamData.*;
import com.fasterxml.jackson.databind.JsonNode;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.net.URI;
import java.time.*;
import java.util.*;
import org.springframework.context.annotation.Profile;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

@RestController
@Profile("hosted")
@RequestMapping("/api/v1/workspace/{team}/plan")
class ScheduleController {
    private final TeamData data;
    static final ZoneId ZONE=ZoneId.of("America/New_York");
    ScheduleController(TeamData data){this.data=data;}
    record Plan(UUID me,boolean executive,JsonNode roster,JsonNode preferences,JsonNode events,
                JsonNode responses,JsonNode windows,JsonNode work,JsonNode notices,JsonNode term){}
    @GetMapping
    Plan plan(@AuthenticationPrincipal UUID user,@PathVariable UUID team){
        boolean captain=data.captain(user,team), exec=data.exec(user),staff=captain||exec;
        return new Plan(user,exec,data.rows("""
            SELECT u.id,concat_ws(' ',first_name,last_name) AS name,a.role,pronouns,graduation_year,major,bio,linkedin,
              CASE WHEN ? OR u.id=? THEN email END AS email,CASE WHEN ? OR u.id=? THEN phone END AS phone,
              p.photo IS NOT NULL AS photo,m.access_until
            FROM active_memberships a JOIN app_users u ON a.user_id=u.id
            JOIN memberships m ON m.user_id=a.user_id AND m.team_id=a.team_id
            LEFT JOIN preferences p ON p.person=u.id WHERE a.team_id=? ORDER BY last_name,first_name
            """,staff,user,staff,user,team),
            data.rows("SELECT reminders,quiet_from,quiet_to FROM preferences WHERE person=?",user),
            data.rows("SELECT id,title,category,starts,ends,venue,zoom,agenda,series,cancelled FROM sessions_planned WHERE team=? ORDER BY starts",team),
            data.rows("""
              SELECT event,person,rsvp,reason,attendance,remote FROM participation p JOIN sessions_planned s ON s.id=p.event
              WHERE s.team=? AND (person=? OR ?)
              """,team,user,staff),
            data.rows("SELECT * FROM availability WHERE team=? AND (person=? OR ?) ORDER BY day,begins",team,user,staff),
            data.rows("""
             SELECT t.*,d.* FROM tasks t JOIN deliveries d ON d.task=t.id
             WHERE team=? AND (removed IS NULL OR (? AND removed>now()-interval '30 days'))
             AND (d.person=? OR ? OR ?=ANY(t.reviewers)) ORDER BY coalesce(extension,due),title
             """,team,staff,user,staff,user),
            data.rows("SELECT subject,due FROM notices WHERE team=? AND person=? AND due<=now() ORDER BY due DESC LIMIT 8",team,user),
            data.rows("SELECT starts_at,ends_at FROM teams WHERE id=?",team));
    }
    record Event(@NotBlank @Size(max=140) String title,@Pattern(regexp="Practice|Scrimmage|Tournament|Meeting|Round") @NotNull String category,
      @NotNull LocalDateTime start,@NotNull LocalDateTime end,@Min(1) @Max(32) int weeks,
      @NotNull @Size(max=400) String venue,@Size(max=1500) String zoom,@NotNull @Size(max=5000) String agenda){}
    @PostMapping("/event") @Transactional
    UUID schedule(@AuthenticationPrincipal UUID user,@PathVariable UUID team,@Valid @RequestBody Event e){
        allow(data.captain(user,team));
        check(e.end.isAfter(e.start)&&!e.end.isAfter(e.start.plusDays(14)));
        String zoom=e.zoom==null||e.zoom.isBlank()?null:e.zoom.trim();
        if(zoom!=null){
            try{
                URI url=URI.create(zoom);
                check("https".equals(url.getScheme())&&url.getUserInfo()==null&&url.getHost()!=null
                    &&url.getHost().matches("(?i)([a-z0-9-]+\\.)*zoom\\.(us|com)"));
            }catch(IllegalArgumentException error){check(false);}
        }else check(!e.venue.isBlank());
        UUID series=UUID.randomUUID();
        for(int i=0;i<e.weeks;i++){
            var start=e.start.plusWeeks(i).atZone(ZONE).toOffsetDateTime();
            var end=e.end.plusWeeks(i).atZone(ZONE).toOffsetDateTime();
            check(end.isAfter(start));
            var ids=data.db.queryForList("""
             INSERT INTO sessions_planned(team,creator,title,category,starts,ends,venue,zoom,agenda,series)
             SELECT id,?,?,?,?,?,?,?,?,? FROM teams WHERE id=? AND starts_at<=? AND ends_at>=? RETURNING id
             """,UUID.class,user,e.title,e.category,start,end,e.venue,zoom,e.agenda,series,team,start,end);
            check(!ids.isEmpty());
            data.db.update("""
              INSERT INTO notices(team,person,event,subject,due,expires)
              SELECT team_id,user_id,?, ?, ?::timestamptz - h*interval '1 hour', ? FROM active_memberships
              CROSS JOIN (VALUES (24),(2)) hours(h) WHERE team_id=? AND ?::timestamptz - h*interval '1 hour'>now()
              """,ids.getFirst(),e.category+" reminder",start,start,team,start);
            if(Set.of("Scrimmage","Tournament").contains(e.category))
                data.db.update("""
                 INSERT INTO notices(team,person,event,subject,due,expires)
                 SELECT team_id,user_id,?,?,now(),? FROM active_memberships WHERE team_id=? AND ?>now()
                 """,ids.getFirst(),e.category+" scheduled",start,team,start);
        }
        data.audit(user,team,"Schedule",series);return series;
    }
    record Response(@NotNull UUID event,UUID person,@NotBlank String status,@Size(max=1000) String reason,boolean remote){}
    @PostMapping("/attendance") @Transactional
    void attend(@AuthenticationPrincipal UUID user,@PathVariable UUID team,@Valid @RequestBody Response r){
        boolean captain=data.captain(user,team);
        check(data.db.queryForObject("SELECT EXISTS(SELECT FROM sessions_planned WHERE id=? AND team=? AND NOT cancelled)",Boolean.class,r.event,team));
        if(r.person==null){
            check(Set.of("Going","Unable","Maybe","Excuse requested").contains(r.status));
            data.db.update("""
             INSERT INTO participation(event,person,rsvp,reason) VALUES(?,?,?,?)
             ON CONFLICT(event,person) DO UPDATE SET rsvp=excluded.rsvp,reason=excluded.reason
             """,r.event,user,r.status,r.reason);
        }else{
            allow(captain);data.member(r.person,team);
            check(Set.of("Present","Late","Absent","Excused").contains(r.status));
            data.db.update("""
             INSERT INTO participation(event,person,attendance,remote,recorded_by) VALUES(?,?,?,?,?)
             ON CONFLICT(event,person) DO UPDATE SET attendance=excluded.attendance,remote=excluded.remote,recorded_by=excluded.recorded_by
             """,r.event,r.person,r.status,r.remote,user);
            data.audit(user,team,"Attendance "+r.status,r.person);
        }
    }
    @PostMapping("/cancel/{id}")
    void cancel(@AuthenticationPrincipal UUID user,@PathVariable UUID team,@PathVariable UUID id){
        allow(data.captain(user,team));
        changed(data.db.update("UPDATE sessions_planned SET cancelled=true WHERE team=? AND id=?",team,id));
    }
    record Window(@Min(1) @Max(7) int day,LocalDate specific,@NotNull LocalTime begins,@NotNull LocalTime ends,boolean available){}
    @PostMapping("/availability")
    void availability(@AuthenticationPrincipal UUID user,@PathVariable UUID team,@Valid @RequestBody Window w){
        data.member(user,team);check(w.ends.isAfter(w.begins));
        data.db.update("INSERT INTO availability(team,person,day,specific,begins,ends,available) VALUES (?,?,?,?,?,?,?)",
            team,user,w.specific==null?w.day:w.specific.getDayOfWeek().getValue(),w.specific,w.begins,w.ends,w.available);
    }
    @PostMapping("/availability/{id}/remove")
    void remove(@AuthenticationPrincipal UUID user,@PathVariable UUID team,@PathVariable UUID id){
        data.member(user,team);changed(data.db.update("DELETE FROM availability WHERE id=? AND team=? AND person=?",id,team,user));
    }
    record Settings(boolean reminders,@Min(0) @Max(23) int quietFrom,@Min(0) @Max(23) int quietTo){}
    @PostMapping("/preferences")
    void settings(@AuthenticationPrincipal UUID user,@PathVariable UUID team,@Valid @RequestBody Settings s){
        data.member(user,team);
        data.db.update("""
          INSERT INTO preferences(person,reminders,quiet_from,quiet_to) VALUES(?,?,?,?)
          ON CONFLICT(person) DO UPDATE SET reminders=excluded.reminders,quiet_from=excluded.quiet_from,quiet_to=excluded.quiet_to
          """,user,s.reminders,s.quietFrom,s.quietTo);
    }
}
