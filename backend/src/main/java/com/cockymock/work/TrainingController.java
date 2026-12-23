package com.cockymock.work;

import static com.cockymock.work.TeamData.*;
import com.fasterxml.jackson.databind.JsonNode;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.util.*;
import java.util.stream.*;
import org.springframework.context.annotation.Profile;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

@RestController
@Profile("hosted")
@RequestMapping("/api/v1/workspace/{team}/training")
class TrainingController{
    final TeamData data;
    TrainingController(TeamData data){this.data=data;}
    enum Type{Choice,Boolean,Matching,Short,Written,Objection,Flashcard}
    record Question(@NotNull Type type,@NotBlank @Size(max=4000) String prompt,
         @NotEmpty @Size(max=30) List<@NotBlank @Size(max=5000) String> answers,
         @NotNull @Size(max=30) List<@NotBlank @Size(max=500) String> choices,
         @NotNull @Size(max=3000) String explanation,@NotNull @Size(max=400) String rule,@Min(1) @Max(100) int points){}
    record Quiz(@NotBlank @Size(max=160) String title,boolean personal,boolean publish,@NotNull Set<@NotNull UUID> assigned,
        @Min(0) @Max(300) int minutes,@Min(0) @Max(100) int limit,boolean shuffle,
        @NotEmpty @Size(max=200) List<@Valid @NotNull Question> questions){}
    record Training(JsonNode quizzes,JsonNode attempts){}
    @GetMapping
    Training list(@AuthenticationPrincipal UUID user,@PathVariable UUID team){
        boolean staff=data.staff(user,team);
        return new Training(data.rows("""
         SELECT id,title,author,private,assigned,state,minutes,attempt_limit,shuffle,removed,jsonb_array_length(questions) AS size,
            CASE WHEN author=? OR (? AND NOT private) THEN questions END AS questions
         FROM assessments WHERE team=? AND ((author=? OR (? AND NOT private)) AND
            (removed IS NULL OR removed>now()-interval '30 days')
            OR (NOT private AND removed IS NULL AND state='Published' AND (cardinality(assigned)=0 OR ?=ANY(assigned))))
         ORDER BY created DESC
         """,user,staff,team,user,staff,user),
         data.rows("""
           SELECT a.*,q.title,CASE WHEN finished IS NOT NULL THEN q.questions END AS review
           FROM attempts a JOIN assessments q ON q.id=a.quiz
           WHERE q.team=? AND (a.person=? OR (? AND NOT q.private)) AND q.removed IS NULL ORDER BY started DESC
           """,team,user,staff));
    }
    @PostMapping @Transactional
    UUID create(@AuthenticationPrincipal UUID user,@PathVariable UUID team,@Valid @RequestBody Quiz q){
        boolean staff=data.staff(user,team);allow(staff||q.personal);
        check(!q.personal||q.assigned.isEmpty());
        for(UUID id:q.assigned)data.member(id,team);
        for(var item:q.questions){
            if(item.type==Type.Choice||item.type==Type.Boolean||item.type==Type.Matching)
                check(item.choices.size()>=2&&item.choices.containsAll(item.answers));
            if(item.type==Type.Objection)check(!item.rule.isBlank()&&!item.explanation.isBlank());
        }
        String payload=data.json.valueToTree(q.questions).toString();check(payload.length()<500000);
        UUID id=data.db.queryForObject("""
          INSERT INTO assessments(team,author,title,kind,private,assigned,state,questions,minutes,attempt_limit,shuffle)
          VALUES(?,?,?,'Practice',?,?::uuid[],?,?::jsonb,?,?,?) RETURNING id
          """,UUID.class,team,user,q.title,q.personal,"{"+String.join(",",q.assigned.stream().map(Object::toString).toList())+"}",
          q.publish?"Published":"Draft",payload,q.minutes,q.limit,q.shuffle);
        if(q.publish)for(UUID member:q.assigned)data.notify(team,member,"Practice set available");
        return id;
    }
    @PostMapping("/{id}/state/{state}") @Transactional
    void state(@AuthenticationPrincipal UUID user,@PathVariable UUID team,@PathVariable UUID id,@PathVariable String state){
        boolean staff=data.staff(user,team);
        check(Set.of("Published","Closed","Archived","Draft").contains(state));
        changed(data.db.update("""
          UPDATE assessments SET state=?,removed=CASE WHEN ?='Archived' THEN now() ELSE NULL END
          WHERE team=? AND id=? AND ((author=? AND private) OR (? AND NOT private))
          AND (removed IS NULL OR (removed>now()-interval '30 days' AND ?='Draft'))
          """,state,state,team,id,user,staff,state));
        data.audit(user,team,"Practice "+state,id);
    }
    @PostMapping("/{id}/start") @Transactional
    JsonNode start(@AuthenticationPrincipal UUID user,@PathVariable UUID team,@PathVariable UUID id){
        data.member(user,team);
        var rows=data.rows("""
            SELECT id,minutes,questions,shuffle,attempt_limit FROM assessments WHERE team=? AND id=? AND state='Published'
            AND ((private AND author=?) OR (NOT private AND (cardinality(assigned)=0 OR ?=ANY(assigned)))) FOR UPDATE
            """,team,id,user,user);
        allow(!rows.isEmpty());var q=rows.get(0);
        data.db.update("""
           UPDATE attempts SET finished=now(),score=0,feedback='Time expired'
           WHERE person=? AND quiz=? AND finished IS NULL AND ?>0 AND started+make_interval(mins=>?)<now()
           """,user,id,q.get("minutes").asInt(),q.get("minutes").asInt());
        var current=data.rows("SELECT id FROM attempts WHERE quiz=? AND person=? AND finished IS NULL",id,user);
        if(current.isEmpty()){
            int limit=q.get("attempt_limit").asInt();
            check(limit==0||data.db.queryForObject("SELECT count(*) FROM attempts WHERE quiz=? AND person=?",Integer.class,id,user)<limit);
            var indexes=new ArrayList<>(IntStream.range(0,q.get("questions").size()).boxed().toList());
            if(q.get("shuffle").asBoolean())Collections.shuffle(indexes);
            data.db.update("INSERT INTO attempts(quiz,person,sequence) VALUES(?,?,?::int[])",id,user,
                "{"+String.join(",",indexes.stream().map(Object::toString).toList())+"}");
        }
        return data.rows("""
            SELECT a.id,a.started,q.minutes,q.title,(SELECT jsonb_agg((q.questions->step)-'answers'-'rule'-'explanation' ORDER BY ord)
              FROM unnest(a.sequence) WITH ORDINALITY AS x(step,ord)) AS items
            FROM attempts a JOIN assessments q ON a.quiz=q.id WHERE a.quiz=? AND person=? AND finished IS NULL
            """,id,user).get(0);
    }
    record Submission(@NotNull @Size(max=200) List<@NotNull @Size(max=10000) String> responses){}
    @PostMapping("/submit/{id}") @Transactional
    void submit(@AuthenticationPrincipal UUID user,@PathVariable UUID team,@PathVariable UUID id,@Valid @RequestBody Submission body){
        data.member(user,team);
        var rows=data.rows("""
          SELECT q.questions,a.sequence,q.minutes>0 AND a.started+make_interval(mins=>q.minutes)<now() AS expired
          FROM attempts a JOIN assessments q ON q.id=a.quiz WHERE a.id=? AND a.person=? AND q.team=?
          AND a.finished IS NULL AND q.state='Published' FOR UPDATE OF a
          """,id,user,team);
        allow(!rows.isEmpty());var row=rows.get(0);check(row.get("sequence").size()==body.responses.size());
        boolean manual=false,expired=row.get("expired").asBoolean();
        int total=0,earned=0;
        var answers=new String[body.responses.size()];var scores=new int[answers.length];
        for(int i=0;i<answers.length;i++){
            int ix=row.get("sequence").get(i).asInt();var question=row.get("questions").get(ix);
            String value=expired?"":body.responses.get(i).strip();answers[ix]=value;
            int points=question.get("points").asInt();total+=points;
            if(!expired&&question.get("type").asText().equals("Written"))manual=true;
            for(var answer:question.get("answers"))if(!value.isBlank()&&value.equalsIgnoreCase(answer.asText().strip())){
                scores[ix]=points;earned+=points;break;
            }
        }
        changed(data.db.update("""
            UPDATE attempts SET finished=now(),responses=?::jsonb,marks=?::jsonb,score=?,feedback=? WHERE id=? AND finished IS NULL
            """,data.json.valueToTree(answers).toString(),data.json.valueToTree(scores).toString(),manual?null:100.0*earned/total,
              expired?"Time expired":null,id));
    }
    record Grade(@NotEmpty List<@NotNull @Min(0) Integer> marks,@NotNull @Size(max=5000) String feedback){}
    @PostMapping("/grade/{id}") @Transactional
    void grade(@AuthenticationPrincipal UUID user,@PathVariable UUID team,@PathVariable UUID id,@Valid @RequestBody Grade grade){
        boolean staff=data.staff(user,team);
        var rows=data.rows("""
            SELECT q.questions FROM attempts a JOIN assessments q ON q.id=a.quiz
            WHERE a.id=? AND q.team=? AND a.finished IS NOT NULL AND ((? AND NOT q.private) OR (q.private AND a.person=?))
            """,id,team,staff,user);
        allow(!rows.isEmpty());var items=rows.get(0).get("questions");check(items.size()==grade.marks.size());
        int total=0,earned=0;
        for(int i=0;i<items.size();i++){
            int max=items.get(i).get("points").asInt();check(grade.marks.get(i)<=max);
            total+=max;earned+=grade.marks.get(i);
        }
        changed(data.db.update("UPDATE attempts SET marks=?::jsonb,score=?,feedback=?,grader=? WHERE id=?",
            data.json.valueToTree(grade.marks).toString(),100.0*earned/total,grade.feedback,user,id));
        data.audit(user,team,"Practice graded",id);
    }
}
