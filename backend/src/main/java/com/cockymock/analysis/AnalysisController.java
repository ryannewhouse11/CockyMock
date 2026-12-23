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
    record Source(UUID id, UUID document, String title, String release, int page, int firstLine) {}
    record Page(Source source, String text, List<Highlight> highlights) {}
    record Upload(UUID document, @NotBlank @Size(max=160) String title, @NotBlank @Size(max=60) String release,
            @Min(1) @Max(100000) int page, @Min(1) @Max(100000) int firstLine,
            @NotBlank @Size(max=200000) String text) {}
    record Selection(@Min(0) int start, @Min(1) int end, @NotEmpty Set<@NotNull Category> categories,
            @NotNull Side perspective, @Size(max=4000) String note) {}
    record Highlight(UUID id, int start, int end, String quote, List<String> categories,
            String perspective, String note, String visibility, boolean mine, boolean submitted, int version) {}
    record Edit(@NotNull @Size(max=4000) String note, @Min(1) int version) {}
    record Decision(@NotNull Boolean approve) {}

    private void requireCaptain(UUID user, UUID team) {
        if (!access.captain(user, team)) throw new ResponseStatusException(HttpStatus.FORBIDDEN);
    }

    @GetMapping
    List<Source> list(@AuthenticationPrincipal UUID user, @PathVariable UUID team) {
        access.captain(user, team);
        return db.query("""
            SELECT id,document_id,title,release,page,first_line FROM source_revisions
            WHERE team_id=? ORDER BY created_at DESC
            """, (r,i) -> new Source(r.getObject(1, UUID.class),r.getObject(2,UUID.class),
                    r.getString(3),r.getString(4),r.getInt(5),r.getInt(6)),team);
    }

    @PostMapping
    UUID addSource(@AuthenticationPrincipal UUID user, @PathVariable UUID team, @RequestBody @Valid Upload body) {
        requireCaptain(user, team);
        if (body.document()!=null && !db.queryForObject(
                "SELECT EXISTS (SELECT FROM source_revisions WHERE document_id=? AND team_id=?)",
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

    @GetMapping("/{id}")
    Page read(@AuthenticationPrincipal UUID user, @PathVariable UUID team, @PathVariable UUID id) {
        boolean captain = access.captain(user,team);
        Source meta = list(user,team).stream().filter(s -> s.id().equals(id)).findFirst()
                .orElseThrow(AnalysisController::missing);
        var marks = db.query("""
            SELECT id,start_offset,end_offset,quote,categories,perspective,note,visibility,author=?,
              EXISTS (SELECT 1 FROM annotations a WHERE a.original_id=annotations.id
                      AND a.visibility IN ('PENDING','TEAM')),version
            FROM annotations WHERE source_id=? AND
            (author=? OR visibility='TEAM' OR (? AND visibility='PENDING')) ORDER BY start_offset,created_at
            """,(r,i)->new Highlight(r.getObject(1,UUID.class),r.getInt(2),r.getInt(3),r.getString(4),
                List.of(r.getString(5).split(",")),r.getString(6),r.getString(7),r.getString(8),r.getBoolean(9),r.getBoolean(10),r.getInt(11)),
                user,id,user,captain);
        return new Page(meta,source(team,id),marks);
    }

    @PostMapping("/{id}/highlights")
    UUID highlight(@AuthenticationPrincipal UUID user, @PathVariable UUID team, @PathVariable UUID id,
            @Valid @RequestBody Selection body) {
        access.captain(user,team);
        String text = source(team,id);
        int start = body.start(), end = body.end();
        if (start>=end || end>text.length() || Character.isLowSurrogate(text.charAt(start))
                || Character.isHighSurrogate(text.charAt(end-1)) || text.substring(start,end).isBlank())
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        return db.queryForObject("""
            INSERT INTO annotations(source_id,author,start_offset,end_offset,quote,categories,perspective,note,visibility)
            VALUES (?,?,?,?,?,?,?,?,'PRIVATE') RETURNING id
            """, UUID.class, id,user,start,end,text.substring(start,end),
                body.categories().stream().map(Enum::name).sorted().collect(Collectors.joining(",")),
                body.perspective().name(),body.note()==null?"":body.note());
    }

    @PostMapping("/{id}/highlights/{mark}/submit")
    UUID submit(@AuthenticationPrincipal UUID user,@PathVariable UUID team,@PathVariable UUID id,@PathVariable UUID mark) {
        access.captain(user, team);
        return db.queryForList("""
            INSERT INTO annotations(source_id,author,start_offset,end_offset,quote,categories,perspective,note,visibility,original_id)
            SELECT source_id,author,start_offset,end_offset,quote,categories,perspective,note,'PENDING',a.id
            FROM annotations a JOIN source_revisions s ON s.id=a.source_id
            WHERE s.team_id=? AND s.id=? AND a.id=? AND a.author=? AND visibility='PRIVATE' ON CONFLICT DO NOTHING RETURNING id
            """,UUID.class,team,id,mark,user).stream().findFirst().orElseThrow(AnalysisController::missing);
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
}
