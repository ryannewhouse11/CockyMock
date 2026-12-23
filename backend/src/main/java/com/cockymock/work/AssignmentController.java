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
@RequestMapping("/api/v1/workspace/{team}/plan/tasks")
class AssignmentController{
    final TeamData data;
    AssignmentController(TeamData data){this.data=data;}
    record Task(@NotBlank @Size(max=180) String title,@NotNull @Size(max=10000) String instructions,
        @NotNull LocalDateTime due,@Min(1) @Max(6000) int minutes,UUID dependency,UUID event,
        @NotEmpty Set<@NotNull UUID> assignees,@NotNull Set<@NotNull UUID> reviewers){}
    @PostMapping @Transactional
    UUID create(@AuthenticationPrincipal UUID user,@PathVariable UUID team,@Valid @RequestBody Task t){
        allow(data.staff(user,team));
        for(UUID id:t.reviewers)data.member(id,team);
        if(t.dependency!=null)check(data.db.queryForObject("SELECT EXISTS(SELECT FROM tasks WHERE id=? AND team=? AND removed IS NULL)",Boolean.class,t.dependency,team));
        if(t.event!=null)check(data.db.queryForObject("SELECT EXISTS(SELECT FROM sessions_planned WHERE id=? AND team=? AND NOT cancelled)",Boolean.class,t.event,team));
        UUID id=data.db.queryForObject("""
          INSERT INTO tasks(team,creator,title,instructions,due,minutes,dependency,event,reviewers)
          VALUES (?,?,?,?,?,?,?,?,?::uuid[]) RETURNING id
          """,UUID.class,team,user,t.title,t.instructions,t.due.atZone(ScheduleController.ZONE).toOffsetDateTime(),
            t.minutes,t.dependency,t.event,"{"+String.join(",",t.reviewers.stream().map(UUID::toString).toList())+"}");
        for(UUID person:t.assignees){
            data.member(person,team);
            data.db.update("INSERT INTO deliveries(task,person) VALUES(?,?)",id,person);
            data.notify(team,person,"New assignment");
        }
        data.audit(user,team,"Assignment created",id);
        return id;
    }
    record Update(@NotNull UUID person,@Min(1) int version,@NotBlank String operation,
                  @NotNull @Size(max=60000) String text,LocalDateTime requested){}
    @PostMapping("/{task}") @Transactional
    void update(@AuthenticationPrincipal UUID user,@PathVariable UUID team,@PathVariable UUID task,@Valid @RequestBody Update u){
        boolean captain=data.captain(user,team),self=user.equals(u.person);
        var found=data.rows("""
            SELECT stage,version,?=ANY(reviewers) AS reviewer,requested IS NOT NULL AS extension_pending,
            NOT EXISTS(SELECT FROM deliveries d JOIN tasks prior ON prior.id=d.task
              WHERE d.task=t.dependency AND prior.removed IS NULL AND d.stage<>'Completed') AS ready
            FROM deliveries JOIN tasks t ON t.id=task WHERE t.id=? AND team=? AND person=? AND removed IS NULL
            FOR UPDATE OF deliveries
            """,user,task,team,u.person);
        allow(!found.isEmpty());
        var row=found.get(0);
        boolean reviewer=captain||data.exec(user)||row.path("reviewer").asBoolean();
        allow(self||reviewer);
        changed(row.get("version").asInt()==u.version?1:0);
        String stage=row.get("stage").asText();
        String set;
        List<Object> args=new ArrayList<>();
        switch(u.operation){
            case "Save" -> {
                allow(self);
                set="draft=?,stage=CASE WHEN stage='Assigned' THEN 'In progress' ELSE stage END";
                args.add(u.text);
            }
            case "Submit" -> {
                allow(self);check(!u.text.isBlank()&&row.get("ready").asBoolean()
                     &&Set.of("Assigned","In progress","Revision requested").contains(stage));
                set="""
                  draft=?,submitted_text=?,submitted=now(),late=now()>coalesce(extension,(SELECT due FROM tasks WHERE id=task)),
                  stage=CASE WHEN stage='Revision requested' THEN 'Resubmitted' ELSE 'Submitted' END
                  """;
                args.add(u.text);args.add(u.text);
            }
            case "Review" -> {allow(reviewer);check(Set.of("Submitted","Resubmitted").contains(stage));set="stage='In review'";}
            case "Revise","Reopen" -> {
                boolean reopen=u.operation.equals("Reopen");
                allow(reopen?captain:reviewer);
                check(!u.text.isBlank()&&(reopen?stage.equals("Completed"):Set.of("In review","Submitted","Resubmitted").contains(stage)));
                set="stage='Revision requested',feedback=?";args.add(u.text);
                data.notify(team,u.person,"Revision feedback available");
            }
            case "Approve" -> {
                allow(captain);check(stage.equals("In review"));
                set="stage='Completed',approved_text=submitted_text,approved_at=now(),feedback=?";
                args.add(u.text);data.notify(team,u.person,"Assignment approved");
            }
            case "Request extension" -> {
                allow(self);check(u.requested!=null&&!u.text.isBlank()&&!stage.equals("Completed"));
                var until=u.requested.atZone(ScheduleController.ZONE).toOffsetDateTime();
                check(data.db.queryForObject("SELECT ?>coalesce(extension,due) FROM tasks JOIN deliveries ON id=task WHERE id=? AND person=?",Boolean.class,until,task,u.person));
                set="requested=?,reason=?";args.add(until);args.add(u.text);
            }
            case "Grant","Decline" -> {
                allow(captain);check(row.get("extension_pending").asBoolean());
                set=(u.operation.equals("Grant")?"extension=requested,":"")+"requested=NULL,reason=NULL";
                data.notify(team,u.person,"Extension decision available");
            }
            default -> throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.BAD_REQUEST);
        }
        args.add(task);args.add(u.person);args.add(u.version);
        changed(data.db.update("UPDATE deliveries SET "+set+",version=version+1 WHERE task=? AND person=? AND version=?",args.toArray()));
        data.db.update("""
            INSERT INTO task_log(task,person,actor,operation,snapshot)
            SELECT task,person,?,?,to_jsonb(d) FROM deliveries d WHERE task=? AND person=?
            """,user,u.operation,task,u.person);
    }

    @GetMapping("/{task}/history/{person}")
    JsonNode history(@AuthenticationPrincipal UUID user,@PathVariable UUID team,@PathVariable UUID task,@PathVariable UUID person){
        boolean staff=data.staff(user,team);
        return data.rows("""
            SELECT at,operation,snapshot,actor FROM task_log l JOIN tasks t ON t.id=l.task
            WHERE t.id=? AND team=? AND person=? AND (? OR person=? OR ?=ANY(reviewers)) ORDER BY l.id DESC
            """,task,team,person,staff,user,user);
    }
    @PostMapping("/{task}/archive/{restore}") @Transactional
    void archive(@AuthenticationPrincipal UUID user,@PathVariable UUID team,@PathVariable UUID task,@PathVariable boolean restore){
        allow(data.staff(user,team));
        changed(data.db.update("UPDATE tasks SET removed="+(restore?"NULL":"now()")+" WHERE id=? AND team=? AND "+
           (restore?"removed>now()-interval '30 days'":"removed IS NULL"),task,team));
        data.audit(user,team,restore?"Restore assignment":"Archive assignment",task);
    }
}
