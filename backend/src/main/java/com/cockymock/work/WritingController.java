package com.cockymock.work;

import static com.cockymock.work.TeamData.*;
import com.fasterxml.jackson.databind.JsonNode;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.util.*;
import org.springframework.context.annotation.Profile;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

@RestController
@Profile("hosted")
@RequestMapping("/api/v1/workspace/{team}/writing")
class WritingController{
    private final TeamData data;
    WritingController(TeamData data){this.data=data;}
    enum Kind{DIRECT,CROSS,OPENING,CLOSING,PRETRIAL,WITNESS,ALTERNATE}
    enum Side{PLAINTIFF,DEFENSE}
    record Passage(@NotNull UUID source,@Min(0) int start,@Min(1) int end){}
    record Block(@NotBlank @Size(max=80) String id,@NotNull @Size(max=180) String section,
        @NotNull @Size(max=30000) String prompt,@NotNull @Size(max=16000) String answer,
        @NotNull @Size(max=3000) String objection,@NotNull @Size(max=3000) String notes,
        @NotNull @Size(max=5000) String yes,@NotNull @Size(max=5000) String no,UUID evidence,boolean retained,@Valid Passage passage){}
    record Document(@NotBlank @Size(max=160) String title,@NotNull Kind kind,@NotNull Side side,
      UUID witness,UUID presenter,@NotNull Set<@NotNull UUID> editors,boolean shared,boolean template,@Min(0) @Max(7200) int target,
      @NotEmpty @Size(max=500) List<@NotNull @Valid Block> blocks){}
    record Revision(@Min(1) int version,@NotEmpty @Size(max=500) List<@NotNull @Valid Block> blocks){}
    record Status(int version,boolean shared,boolean mine,boolean editor,boolean removed,boolean template){}
    record Shelf(JsonNode documents,JsonNode budgets,boolean alternates){}
    record Detail(JsonNode versions,JsonNode comments,JsonNode people,JsonNode times){}
    private Status permission(UUID team,UUID user,UUID id,boolean edit,boolean recovery){
        boolean captain=data.captain(user,team);
        var rows=data.db.query("""
          SELECT version,shared,author=?,?=ANY(editors),removed IS NOT NULL,template
          FROM manuscripts WHERE team=? AND id=? AND (removed IS NULL OR removed>now()-interval '30 days')
          """,(r,i)->new Status(r.getInt(1),r.getBoolean(2),r.getBoolean(3),r.getBoolean(4),r.getBoolean(5),r.getBoolean(6)),user,user,team,id);
        allow(!rows.isEmpty());
        var s=rows.getFirst();
        allow(s.removed==recovery&&(s.mine||s.shared&&(!edit||captain||s.editor&&!s.template)));
        return s;
    }
    private void validate(UUID user,UUID team,List<Block> blocks,boolean shared){
        Set<String> ids=new HashSet<>();
        Map<UUID,String> texts=new HashMap<>();
        for(var b:blocks){
            // A source selection pins the exact revision, without exposing private annotation data.
            if(b.passage!=null){
                var ref=b.passage;
                check(b.evidence==null);
                String text=texts.computeIfAbsent(ref.source,key -> {
                    var rows=data.db.queryForList("SELECT source_text FROM source_revisions WHERE team_id=? AND id=?",
                        String.class,team,key);
                    allow(!rows.isEmpty());
                    return rows.getFirst();
                });
                check(ref.start<ref.end && ref.end<=text.length()
                    && !Character.isLowSurrogate(text.charAt(ref.start))
                    && !Character.isHighSurrogate(text.charAt(ref.end-1))
                    && !text.substring(ref.start,ref.end).isBlank());
            }
            check(ids.add(b.id));
            if(b.evidence!=null)allow(data.db.queryForObject("""
             SELECT EXISTS(SELECT FROM annotations a JOIN source_revisions s ON s.id=a.source_id
             WHERE a.id=? AND s.team_id=? AND (a.visibility='TEAM' OR (NOT ? AND a.author=? AND a.visibility='PRIVATE')))
             """,Boolean.class,b.evidence,team,shared,user));
        }
    }
    private boolean alternates(UUID team){return data.db.queryForObject("SELECT alternate_exams FROM teams WHERE id=?",Boolean.class,team);}
    @GetMapping
    Shelf shelf(@AuthenticationPrincipal UUID user,@PathVariable UUID team){
        boolean captain=data.captain(user,team);
        return new Shelf(data.rows("""
          SELECT d.*,d.author=? OR (shared AND (? OR (?=ANY(editors) AND NOT template))) AS editable,
           (SELECT seconds FROM rehearsals WHERE doc=d.id AND block='' ORDER BY at DESC LIMIT 1) AS actual,
           progress.questions,progress.cited
          FROM manuscripts d
          CROSS JOIN LATERAL (
             SELECT count(*) AS questions,
                count(*) FILTER (WHERE b->>'evidence' IS NOT NULL OR b->'passage'->>'source' IS NOT NULL) AS cited
             FROM manuscript_versions v CROSS JOIN LATERAL jsonb_array_elements(v.blocks) b
             WHERE v.doc=d.id AND v.version=d.version AND b->>'prompt' ~ '[^[:space:]]'
          ) progress
          WHERE team=? AND (shared OR author=?) AND
          (removed IS NULL OR (removed>now()-interval '30 days' AND (author=? OR ?)))
          ORDER BY updated DESC
          """,user,captain,user,team,user,user,captain),
          data.rows("SELECT side,category,seconds FROM budgets WHERE team=?",team),alternates(team));
    }
    @GetMapping("/{id}")
    Detail read(@AuthenticationPrincipal UUID user,@PathVariable UUID team,@PathVariable UUID id){
        permission(team,user,id,false,false);
        return new Detail(data.rows("SELECT * FROM manuscript_versions WHERE doc=? ORDER BY version DESC",id),
          data.rows("SELECT * FROM notes WHERE doc=? ORDER BY at",id),
          data.rows("SELECT * FROM collaborators WHERE doc=? AND seen>now()-interval '30 seconds' AND person<>?",id,user),
          data.rows("SELECT * FROM rehearsals WHERE doc=? ORDER BY at DESC LIMIT 100",id));
    }
    private String editors(UUID team,Set<UUID> people){
        for(UUID person:people)data.member(person,team);
        return "{"+String.join(",",people.stream().map(Object::toString).toList())+"}";
    }
    @PostMapping @Transactional
    UUID create(@AuthenticationPrincipal UUID user,@PathVariable UUID team,@Valid @RequestBody Document d){
        boolean captain=data.captain(user,team);
        allow(captain||(!d.template&&d.editors.isEmpty()&&d.target==0&&d.presenter==null));
        check(d.shared||(!d.template&&d.editors.isEmpty()&&d.presenter==null));
        check(d.kind!=Kind.ALTERNATE||alternates(team));
        if(d.presenter!=null)data.member(d.presenter,team);
        if(d.witness!=null){
            check(d.kind==Kind.DIRECT||d.kind==Kind.CROSS);
            allow(data.db.queryForObject("""
              SELECT EXISTS (SELECT FROM source_revisions WHERE team_id=? AND document_id=?
                AND series IN ('PACKET','MANUAL'))
              """,Boolean.class,team,d.witness));
        }
        validate(user,team,d.blocks,d.shared);
        UUID id=data.db.queryForObject("""
          INSERT INTO manuscripts(team,author,title,kind,side,presenter,editors,shared,template,target,witness)
          VALUES(?,?,?,?,?,?,?::uuid[],?,?,?,?) RETURNING id
          """,UUID.class,team,user,d.title,d.kind.name(),d.side.name(),d.presenter,editors(team,d.editors),d.shared,d.template,d.target,d.witness);
        version(id,1,user,d.blocks);
        return id;
    }
    private void version(UUID id,int version,UUID user,List<Block> blocks){
        String content=data.json.valueToTree(blocks).toString();check(content.length()<900000);
        data.db.update("INSERT INTO manuscript_versions(doc,version,author,blocks) VALUES(?,?,?,?::jsonb)",id,version,user,content);
    }
    @PostMapping("/{id}/save") @Transactional
    int save(@AuthenticationPrincipal UUID user,@PathVariable UUID team,@PathVariable UUID id,@Valid @RequestBody Revision revision){
        var s=permission(team,user,id,true,false);
        validate(user,team,revision.blocks,s.shared);
        changed(data.db.update("UPDATE manuscripts SET version=version+1,updated=now() WHERE id=? AND version=? AND removed IS NULL",id,revision.version));
        version(id,revision.version+1,user,revision.blocks);
        return revision.version+1;
    }
    record Settings(@NotNull Set<@NotNull UUID> editors,UUID presenter,@Min(0) @Max(7200) int target,int version){}
    @PostMapping("/{id}/settings") @Transactional
    void settings(@AuthenticationPrincipal UUID user,@PathVariable UUID team,@PathVariable UUID id,@Valid @RequestBody Settings s){
        allow(data.captain(user,team)&&permission(team,user,id,true,false).shared);
        if(s.presenter!=null)data.member(s.presenter,team);
        changed(data.db.update("UPDATE manuscripts SET editors=?::uuid[],presenter=?,target=? WHERE id=? AND version=?",
            editors(team,s.editors),s.presenter,s.target,id,s.version));
        data.audit(user,team,"Document access updated",id);
    }
    @PostMapping("/{id}/approve/{version}") @Transactional
    void approve(@AuthenticationPrincipal UUID user,@PathVariable UUID team,@PathVariable UUID id,@PathVariable int version){
        allow(data.captain(user,team)&&permission(team,user,id,true,false).shared);
        // An incomplete cross can be saved, but never approved, even through an older client.
        check(Boolean.TRUE.equals(data.db.queryForObject("""
            SELECT NOT EXISTS (
                SELECT FROM manuscripts m JOIN manuscript_versions v ON v.doc=m.id AND v.version=m.version
                CROSS JOIN LATERAL jsonb_array_elements(v.blocks) b
                WHERE m.id=? AND m.kind='CROSS' AND
                (b->>'prompt' !~ '[^[:space:]]' OR
                 (b->>'evidence' IS NULL AND b->'passage'->>'source' IS NULL))
            )
            """,Boolean.class,id)));
        changed(data.db.update("UPDATE manuscripts SET approved=? WHERE id=? AND version=?",version,id,version));
    }
    @PostMapping("/{id}/archive/{restore}") @Transactional
    void archive(@AuthenticationPrincipal UUID user,@PathVariable UUID team,@PathVariable UUID id,@PathVariable boolean restore){
        var s=permission(team,user,id,true,restore);allow(s.mine||data.captain(user,team));
        changed(data.db.update("UPDATE manuscripts SET removed="+(restore?"NULL":"now()")+" WHERE id=?",id));
        data.audit(user,team,restore?"Restored document":"Archived document",id);
    }
    record Comment(UUID parent,@NotBlank @Size(max=5000) String body,boolean suggestion){}
    @PostMapping("/{id}/comment")
    void comment(@AuthenticationPrincipal UUID user,@PathVariable UUID team,@PathVariable UUID id,@Valid @RequestBody Comment c){
        permission(team,user,id,false,false);
        if(c.parent!=null)check(data.db.queryForObject("SELECT EXISTS(SELECT FROM notes WHERE id=? AND doc=?)",Boolean.class,c.parent,id));
        data.db.update("INSERT INTO notes(doc,parent,author,body,suggestion) VALUES(?,?,?,?,?)",id,c.parent,user,c.body,c.suggestion);
    }
    record Position(@NotNull @Size(max=180) String block,@Min(0) int position){}
    @PostMapping("/{id}/presence")
    JsonNode presence(@AuthenticationPrincipal UUID user,@PathVariable UUID team,@PathVariable UUID id,@Valid @RequestBody Position p){
        var s=permission(team,user,id,false,false);
        data.db.update("""
          INSERT INTO collaborators(doc,person,block,cursor_position) VALUES(?,?,?,?)
          ON CONFLICT(doc,person) DO UPDATE SET block=excluded.block,cursor_position=excluded.cursor_position,seen=now()
          """,id,user,p.block,p.position);
        return data.rows("""
           SELECT ?::int AS version,(SELECT count(*) FROM notes WHERE doc=?) AS comments,
             coalesce(jsonb_agg(to_jsonb(c)) FILTER(WHERE person IS NOT NULL),'[]') AS people
           FROM collaborators c WHERE doc=? AND person<>? AND seen>now()-interval '30 seconds'
           """,s.version,id,id,user);
    }
    record Timing(@NotNull @Size(max=200) String block,@Min(1) @Max(86400) int seconds){}
    @PostMapping("/{id}/time")
    void time(@AuthenticationPrincipal UUID user,@PathVariable UUID team,@PathVariable UUID id,@Valid @RequestBody Timing t){
        permission(team,user,id,false,false);
        data.db.update("INSERT INTO rehearsals(doc,person,block,seconds) VALUES(?,?,?,?)",id,user,t.block,t.seconds);
    }
    record Budget(@NotNull Side side,@NotNull Kind category,@Min(1) @Max(86400) int seconds,boolean alternates){}
    @PostMapping("/budget")
    void budget(@AuthenticationPrincipal UUID user,@PathVariable UUID team,@Valid @RequestBody Budget b){
        allow(data.captain(user,team));
        data.db.update("UPDATE teams SET alternate_exams=? WHERE id=?",b.alternates,team);
        data.db.update("""
          INSERT INTO budgets VALUES(?,?,?,?) ON CONFLICT(team,side,category) DO UPDATE SET seconds=excluded.seconds
          """,team,b.side.name(),b.category.name(),b.seconds);
    }
}
