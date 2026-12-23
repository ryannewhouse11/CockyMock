package com.cockymock.analysis;

import com.cockymock.access.Access;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;
import org.springframework.context.annotation.Profile;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@Profile("hosted")
@RequestMapping("/api/v1/workspace/{team}/sources")
class AnalysisController {
    private final Access access;
    private final JdbcTemplate db;

    AnalysisController(Access access, JdbcTemplate db) {
        this.access = access;
        this.db = db;
    }

    enum Category { HELPFUL, DAMAGING, BIAS, NEUTRAL, BACKGROUND }
    enum Side { PLAINTIFF, DEFENSE }
    record Source(UUID id, UUID document, String title, String release, int page, int firstLine, String series, String numbering) {}
    record Page(Source source, String text, List<Highlight> highlights) {}
    record Upload(UUID document, @NotBlank @Size(max=160) String title, @NotBlank @Size(max=60) String release,
            @Min(1) @Max(100000) int page, @Min(1) @Max(100000) int firstLine,
            @NotBlank @Size(max=200000) String text) {}
    record Selection(@Min(0) int start, @Min(1) int end, @NotEmpty Set<@NotBlank @Size(max=50) String> categories,
            @NotNull Side perspective, @Size(max=4000) String note) {}
    record Highlight(UUID id, int start, int end, String quote, List<String> categories,
            String perspective, String note, String visibility, boolean mine, boolean submitted, int version,String byline,UUID preceding) {}
    record Edit(@NotNull @Size(max=4000) String note, @Min(1) int version) {}
    record Decision(@NotNull Boolean approve) {}

    private void requireCaptain(UUID user, UUID team) {
        if (!access.captain(user, team)) throw new ResponseStatusException(HttpStatus.FORBIDDEN);
    }

    @GetMapping
    List<Source> list(@AuthenticationPrincipal UUID user, @PathVariable UUID team) {
        access.captain(user, team);
        return db.query("""
            SELECT id,document_id,title,release,page,first_line,series,numbering FROM source_revisions
            WHERE team_id=? ORDER BY created_at DESC
            """, (r,i) -> new Source(r.getObject(1, UUID.class),r.getObject(2,UUID.class),
                    r.getString(3),r.getString(4),r.getInt(5),r.getInt(6),r.getString(7),r.getString(8)),team);
    }

    @PostMapping
    UUID addSource(@AuthenticationPrincipal UUID user, @PathVariable UUID team, @RequestBody @Valid Upload body) {
        requireCaptain(user, team);
        if (body.document()!=null && !db.queryForObject(
                "SELECT EXISTS (SELECT FROM source_revisions WHERE document_id=? AND team_id=? AND series='MANUAL')",
                Boolean.class, body.document(), team)) throw missing();
        return db.queryForList("""
            INSERT INTO source_revisions(document_id,team_id,title,release,source_text,page,first_line,created_by)
            VALUES (?,?,?,?,?,?,?,?) ON CONFLICT DO NOTHING RETURNING id
            """,UUID.class,body.document()==null?UUID.randomUUID():body.document(),team,body.title(),body.release(),
                body.text().replace("\r\n","\n").replace('\r','\n'),body.page(),body.firstLine(),user)
                .stream().findFirst().orElseThrow(()->new ResponseStatusException(HttpStatus.CONFLICT));
    }

    private static ResponseStatusException missing() { return new ResponseStatusException(HttpStatus.NOT_FOUND); }

    private String source(UUID team, UUID id) {
        return db.queryForList("SELECT source_text FROM source_revisions WHERE id=? AND team_id=?",
                String.class,id,team).stream().findFirst().orElseThrow(AnalysisController::missing);
    }

    @org.springframework.transaction.annotation.Transactional(readOnly=true,isolation=org.springframework.transaction.annotation.Isolation.REPEATABLE_READ)
    @GetMapping("/{id}")
    Page read(@AuthenticationPrincipal UUID user, @PathVariable UUID team, @PathVariable UUID id) {
        return collect(user,team,id).stream().findFirst().orElseThrow(AnalysisController::missing);
    }

    @org.springframework.transaction.annotation.Transactional(readOnly=true,isolation=org.springframework.transaction.annotation.Isolation.REPEATABLE_READ)
    @GetMapping("/library")
    List<Page> library(@AuthenticationPrincipal UUID user, @PathVariable UUID team) {
        return collect(user,team,null);
    }

    public List<Page> collect(UUID user,UUID team,UUID id) {
        boolean captain=access.captain(user,team);
        var pages=new java.util.LinkedHashMap<UUID,Page>();
        db.query("""
            SELECT id,document_id,title,release,page,first_line,series,numbering,source_text
            FROM source_revisions WHERE team_id=? AND (?::uuid IS NULL OR id=?) ORDER BY created_at DESC,page
            """,(org.springframework.jdbc.core.RowCallbackHandler) r -> {
                var meta=new Source(r.getObject(1,UUID.class),r.getObject(2,UUID.class),r.getString(3),
                    r.getString(4),r.getInt(5),r.getInt(6),r.getString(7),r.getString(8));
                pages.put(meta.id(),new Page(meta,r.getString(9),new java.util.ArrayList<>()));
            },team,id,id);
        db.query("""
            SELECT id,start_offset,end_offset,quote,categories,perspective,note,visibility,author=?,
              EXISTS (SELECT 1 FROM annotations a WHERE a.original_id=annotations.id
                      AND a.visibility IN ('PENDING','TEAM')),version,(SELECT first_name || ' ' || last_name FROM app_users WHERE id=annotations.author),source_id,preceding
            FROM annotations WHERE source_id IN (SELECT id FROM source_revisions WHERE team_id=? AND (?::uuid IS NULL OR id=?)) AND
            (author=? OR visibility='TEAM' OR (? AND visibility='PENDING')) ORDER BY start_offset,created_at
            """,(org.springframework.jdbc.core.RowCallbackHandler) r -> pages.get(r.getObject(13,UUID.class)).highlights().add(new Highlight(r.getObject(1,UUID.class),r.getInt(2),r.getInt(3),r.getString(4),
                List.of(r.getString(5).split(",")),r.getString(6),r.getString(7),r.getString(8),r.getBoolean(9),r.getBoolean(10),r.getInt(11),r.getString(12),r.getObject(14,UUID.class))),
                user,team,id,id,user,captain);
        return List.copyOf(pages.values());
    }

    @PostMapping("/{id}/highlights")
    UUID highlight(@AuthenticationPrincipal UUID user, @PathVariable UUID team, @PathVariable UUID id,
            @Valid @RequestBody Selection body) {
        access.captain(user,team);
        for (String category:body.categories()) {
            if(java.util.Arrays.stream(Category.values()).noneMatch(v->v.name().equals(category)) &&
                (category.contains(",") || !db.queryForObject(
                    "SELECT EXISTS(SELECT FROM case_entries WHERE team_id=? AND kind='TAG' AND title=?)",
                    Boolean.class,team,category))) throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        }
        String text = source(team,id);
        int start = body.start(), end = body.end();
        if (start>=end || end>text.length() || Character.isLowSurrogate(text.charAt(start))
                || Character.isHighSurrogate(text.charAt(end-1)) || text.substring(start,end).isBlank())
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        return db.queryForObject("""
            INSERT INTO annotations(source_id,author,start_offset,end_offset,quote,categories,perspective,note,visibility)
            VALUES (?,?,?,?,?,?,?,?,'PRIVATE') RETURNING id
            """, UUID.class, id,user,start,end,text.substring(start,end),
                body.categories().stream().sorted().collect(Collectors.joining(",")),
                body.perspective().name(),body.note()==null?"":body.note());
    }

    @org.springframework.transaction.annotation.Transactional
    @PostMapping("/{id}/highlights/{mark}/submit")
    UUID submit(@AuthenticationPrincipal UUID user,@PathVariable UUID team,@PathVariable UUID id,@PathVariable UUID mark) {
        access.captain(user, team);
        UUID copy = db.queryForList("""
            INSERT INTO annotations(source_id,author,start_offset,end_offset,quote,categories,perspective,note,visibility,original_id)
            SELECT source_id,author,start_offset,end_offset,quote,categories,perspective,note,'PENDING',a.id
            FROM annotations a JOIN source_revisions s ON s.id=a.source_id
            WHERE s.team_id=? AND s.id=? AND a.id=? AND a.author=? AND visibility='PRIVATE' ON CONFLICT DO NOTHING RETURNING id
            """,UUID.class,team,id,mark,user).stream().findFirst().orElseThrow(AnalysisController::missing);
        db.update("""
            INSERT INTO case_entries(team_id,author,kind,mark,point,title,body,shared)
            SELECT team_id,author,kind,?,point,title,body,true FROM case_entries
            WHERE mark=? AND kind IN ('LINK','OTHER_SIDE') AND author=? AND team_id=?
            """,copy,mark,user,team);
        return copy;
    }

    @PostMapping("/{id}/highlights/{mark}/note")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void edit(@AuthenticationPrincipal UUID user,@PathVariable UUID team,@PathVariable UUID id,
            @PathVariable UUID mark,@RequestBody @Valid Edit change) {
        boolean captain = access.captain(user, team);
        if (db.update("""
            UPDATE annotations a SET note=?,updated_by=?,version=version+1 FROM source_revisions s
            WHERE s.team_id=? AND s.id=? AND a.source_id=s.id AND a.id=? AND a.version=?
            AND ((a.author=? AND visibility='PRIVATE') OR (? AND visibility='TEAM'))
            """, change.note(),user,team,id,mark,change.version(),user,captain)!=1)
            throw new ResponseStatusException(HttpStatus.CONFLICT);
    }

    @PostMapping("/{id}/highlights/{mark}/review")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    void review(@AuthenticationPrincipal UUID user,@PathVariable UUID team,@PathVariable UUID id,
            @PathVariable UUID mark,@RequestBody @Valid Decision decision) {
        requireCaptain(user, team);
        if (db.update("""
            UPDATE annotations a SET visibility=?,reviewed_by=? FROM source_revisions s
            WHERE s.team_id=? AND s.id=? AND a.source_id=s.id AND a.id=? AND visibility='PENDING'
            """, decision.approve()?"TEAM":"DECLINED",user,team,id,mark)!=1) throw missing();
    }
    record Replacement(@NotNull UUID original, @Min(0) int start,@Min(1) int end,@Min(1) int version) {}

    @PostMapping("/{id}/replace")
    @org.springframework.transaction.annotation.Transactional
    UUID reconcile(@AuthenticationPrincipal UUID user,@PathVariable UUID team,@PathVariable UUID id,
                   @Valid @RequestBody Replacement body) {
        boolean captain=access.captain(user,team);
        String text=source(team,id);
        int start=body.start(),end=body.end();
        if(start>=end || end>text.length() || Character.isLowSurrogate(text.charAt(start))
                || Character.isHighSurrogate(text.charAt(end-1)) || text.substring(start,end).isBlank())
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        UUID replacement=db.queryForList("""
            INSERT INTO annotations(source_id,author,start_offset,end_offset,quote,categories,perspective,note,
                                    visibility,preceding,updated_by)
            SELECT dest.id,?, ?,?,?,a.categories,a.perspective,a.note,a.visibility,a.id,?
            FROM annotations a JOIN source_revisions src ON src.id=a.source_id
            JOIN source_revisions dest ON dest.document_id=src.document_id AND dest.team_id=src.team_id
            WHERE src.team_id=? AND dest.id=? AND src.id<>dest.id AND a.id=? AND a.version=?
            AND ((a.author=? AND a.visibility='PRIVATE') OR (a.visibility='TEAM' AND ?))
            ON CONFLICT DO NOTHING RETURNING id
            """,UUID.class,user,start,end,text.substring(start,end),user,team,id,body.original(),body.version(),user,captain)
            .stream().findFirst().orElseThrow(()->new ResponseStatusException(HttpStatus.CONFLICT));
        db.update("""
            INSERT INTO case_entries(team_id,author,kind,mark,point,title,body,shared)
            SELECT team_id,?,kind,?,point,title,body,shared FROM case_entries
            WHERE mark=? AND kind IN ('LINK','OTHER_SIDE','PASSAGE') AND team_id=?
            """,user,replacement,body.original(),team);
        return replacement;
    }
}
