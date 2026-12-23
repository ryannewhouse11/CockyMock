package com.cockymock.analysis;

import com.cockymock.access.Access;
import com.cockymock.infrastructure.PrivateFiles;
import org.springframework.web.multipart.MultipartFile;
import java.io.IOException;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.util.*;
import org.springframework.context.annotation.Profile;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@Profile("hosted")
@RequestMapping("/api/v1/workspace/{team}/sources")
class CaseController {
    private final Access access;
    private final JdbcTemplate db;
    private final PrivateFiles files;
    CaseController(Access access, JdbcTemplate db,PrivateFiles files) {
        this.files=files;
        this.access=access;
        this.db=db;
    }

    enum Series { PACKET, MRE, AMTA }
    record Section(UUID document, @NotBlank @Size(max=160) String title,
                   @NotBlank @Size(max=600000) String text,
                   @NotEmpty @Size(max=30000) List<@NotNull @Pattern(regexp="[1-9][0-9]{0,5}:[1-9][0-9]{0,5}") String> lines) {}
    record Packet(@NotNull Series series,@NotBlank @Size(max=60) String release,
                  @NotEmpty @Size(max=300) List<@Valid @NotNull Section> sections) {}

    private static void require(boolean valid) {
        if (!valid) throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
    }

    @Transactional
    @PostMapping("/import")
    UUID publish(@AuthenticationPrincipal UUID user,@PathVariable UUID team,@RequestBody @Valid Packet packet) {
        if (!access.captain(user,team)) throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        String series=packet.series().name();
        require(packet.sections().stream().mapToLong(s->s.text().length()).sum()<=3000000);
        if(db.update("INSERT INTO packet_releases(team_id,series,release) VALUES (?,?,?) ON CONFLICT DO NOTHING",
                team,series,packet.release().strip())==0) throw new ResponseStatusException(HttpStatus.CONFLICT);
        UUID first=null;
        Set<UUID> used=new HashSet<>();
        for(Section s:packet.sections()) {
            require(s.text().split("\n",-1).length==s.lines().size() && !s.text().contains("\r"));
            UUID doc=s.document();
            if(doc==null) doc=UUID.randomUUID();
            else require(db.queryForObject("""
                    SELECT EXISTS(SELECT FROM source_revisions WHERE document_id=? AND team_id=? AND series=?)
                    """,Boolean.class,doc,team,series));
            require(used.add(doc));
            var numbers=s.lines().get(0).split(":");
            UUID id=db.queryForObject("""
                INSERT INTO source_revisions(team_id,document_id,series,release,title,source_text,numbering,page,first_line,created_by)
                VALUES(?,?,?,?,?,?,?,?,?,?) RETURNING id
                """,UUID.class,team,doc,series,packet.release().strip(),s.title().strip(),s.text(),
                String.join(",",s.lines()),Integer.parseInt(numbers[0]),Integer.parseInt(numbers[1]),user);
            if(first==null) first=id;
        }
        return first;
    }

    @Transactional(rollbackFor=IOException.class)
    @PostMapping("/pdf")
    UUID pdf(@AuthenticationPrincipal UUID user,@PathVariable UUID team,@RequestPart @Valid Packet packet,
             @RequestPart MultipartFile file) throws IOException {
        UUID first=publish(user,team,packet);
        UUID revision=UUID.randomUUID();
        try(var in=file.getInputStream()) {
            require(Arrays.equals(in.readNBytes(5),new byte[]{37,80,68,70,45}));
        }
        // Signing and retries need fresh streams, including for disk-backed multipart files.
        files.upload(new PrivateFiles.Version(team,revision),
                software.amazon.awssdk.core.sync.RequestBody.fromContentProvider(()->{
                    try { return file.getInputStream(); }
                    catch(IOException ex) { throw new java.io.UncheckedIOException(ex); }
                },file.getSize(),"application/octet-stream"));
        db.update("UPDATE packet_releases SET file_id=? WHERE team_id=? AND series=? AND release=?",
                revision,team,packet.series().name(),packet.release().strip());
        return first;
    }

    @GetMapping("/{id}/pdf")
    void original(@AuthenticationPrincipal UUID user,@PathVariable UUID team,@PathVariable UUID id,
                  jakarta.servlet.http.HttpServletResponse response) throws IOException {
        access.captain(user,team);
        UUID file=db.queryForList("""
            SELECT file_id FROM packet_releases JOIN source_revisions USING(team_id,series,release)
            WHERE team_id=? AND id=? AND file_id IS NOT NULL
            """,UUID.class,team,id).stream().findFirst().orElseThrow(()->new ResponseStatusException(HttpStatus.NOT_FOUND));
        response.setContentType("application/octet-stream");
        response.setHeader("Content-Disposition","attachment; filename=source.pdf");
        try(var in=files.download(new PrivateFiles.Version(team,file))) {
            in.transferTo(response.getOutputStream());
        }
    }

    enum Kind { PASSAGE, OTHER_SIDE, TAG, THEORY, COMPLAINT, EXHIBIT, RULE, STIPULATION, CASE, WITNESS, LINK, COMMENT, QUESTION, RESPONSE, DIRECT, CROSS, KEEP }
    record Change(UUID id, int version,@NotNull Kind kind, UUID mark, UUID point,
                  @NotBlank @Size(max=260) String title,@NotNull @Size(max=30000) String body) {}
    record Entry(UUID id,int version,String kind,UUID mark,UUID point,String title,String body,String byline,boolean mine) {}

    @GetMapping("/entries")
    List<Entry> entries(@AuthenticationPrincipal UUID user,@PathVariable UUID team) {
        boolean captain=access.captain(user,team);
        return db.query("""
            SELECT e.id,e.version,e.kind,e.mark,e.point,e.title,e.body,u.first_name || ' ' || u.last_name,e.author=?
            FROM case_entries e JOIN app_users u ON u.id=e.author LEFT JOIN annotations a ON a.id=e.mark
            LEFT JOIN case_entries parent ON parent.id=e.point
            WHERE e.team_id=? AND (e.author=? OR (e.shared AND
              (e.mark IS NULL OR a.visibility='TEAM' OR (a.visibility='PENDING' AND ?))
              AND (e.kind NOT IN ('QUESTION','RESPONSE') OR ? OR parent.author=?)))
            ORDER BY e.created_at
            """,(r,i)->new Entry(r.getObject(1,UUID.class),r.getInt(2),r.getString(3),
                r.getObject(4,UUID.class),r.getObject(5,UUID.class),r.getString(6),r.getString(7),
                r.getString(8),r.getBoolean(9)),user,team,user,captain,captain,user);
    }

    @Transactional
    @PostMapping("/entries")
    UUID save(@AuthenticationPrincipal UUID user,@PathVariable UUID team,@Valid @RequestBody Change c) {
        boolean captain=access.captain(user,team);
        String visibility=null;
        if(c.mark()!=null) {
            visibility=db.queryForList("""
                SELECT visibility FROM annotations a JOIN source_revisions s ON s.id=a.source_id
                WHERE s.team_id=? AND a.id=? AND (visibility='TEAM' OR (visibility='PRIVATE' AND author=?))
                """,String.class,team,c.mark(),user).stream().findFirst()
                .orElseThrow(()->new ResponseStatusException(HttpStatus.NOT_FOUND));
        }
        boolean shared="TEAM".equals(visibility);
        String parent=c.point()==null?"":db.queryForList(
                "SELECT kind FROM case_entries WHERE team_id=? AND id=? AND shared",String.class,team,c.point())
                .stream().findFirst().orElseThrow(()->new ResponseStatusException(HttpStatus.NOT_FOUND));
        switch(c.kind()) {
            case DIRECT,CROSS,KEEP -> {
                require(c.point()==null);
                shared=false;
            }
            case OTHER_SIDE -> require(c.point()==null && visibility!=null && (!shared||captain)
                    && Set.of("Automatic","Helpful","Damaging","Neutral").contains(c.title()));
            case PASSAGE -> {
                require(c.point()==null && visibility!=null && (!shared||captain)
                        && Set.of("Supports","Contradicts","Context").contains(c.title()));
                require(db.queryForObject("""
                    SELECT EXISTS(SELECT FROM annotations a JOIN source_revisions s ON s.id=a.source_id
                    WHERE s.team_id=? AND a.id::text=? AND a.id<>? AND
                    (visibility='TEAM' OR (NOT ? AND visibility='PRIVATE' AND a.author=?)))
                    """,Boolean.class,team,c.body(),c.mark(),shared,user));
            }
            case TAG -> {
                if(!captain) throw new ResponseStatusException(HttpStatus.FORBIDDEN);
                require(c.mark()==null && c.point()==null && c.title().matches("[A-Za-z][A-Za-z0-9 _-]{0,49}")
                    && !c.title().equalsIgnoreCase("impeachment"));
                shared=true;
            }
            case LINK -> {
                require(visibility!=null && (!shared || captain) &&
                    Set.of("THEORY","COMPLAINT","RULE","EXHIBIT","STIPULATION","CASE").contains(parent)
                    && Set.of("Supports","Challenges","Context").contains(c.title()));
            }
            case COMMENT -> require(shared && (c.point()==null || ("COMMENT".equals(parent)
                    && Boolean.TRUE.equals(db.queryForObject("SELECT EXISTS(SELECT FROM case_entries WHERE id=? AND team_id=? AND mark=? AND shared)",Boolean.class,c.point(),team,c.mark())))));
            case QUESTION -> { require(visibility==null && c.point()==null); shared=true; }
            case RESPONSE -> { require(captain && visibility==null && parent.equals("QUESTION")); shared=true; }
            default -> {
                if(!captain) throw new ResponseStatusException(HttpStatus.FORBIDDEN);
                require(visibility==null && (parent.isEmpty() ||
                    (parent.equals(c.kind().name()) && Set.of("THEORY","COMPLAINT").contains(parent))));
                shared=true;
            }
        }
        if(c.id()!=null) {
            if(db.update("""
                UPDATE case_entries SET title=?,body=?,mark=?,version=version+1
                WHERE id=? AND team_id=? AND kind=? AND version=? AND point IS NOT DISTINCT FROM ?
                AND (author=? OR (? AND shared AND kind NOT IN ('QUESTION','COMMENT','RESPONSE')))
                AND (kind IN ('DIRECT','CROSS') OR mark IS NOT DISTINCT FROM ?)
                """,c.title(),c.body(),c.mark(),c.id(),team,c.kind().name(),c.version(),c.point(),user,captain,c.mark())==0)
                throw new ResponseStatusException(HttpStatus.CONFLICT);
            return c.id();
        }
        return db.queryForList("""
            INSERT INTO case_entries(team_id,author,kind,mark,point,title,body,shared)
            VALUES(?,?,?,?,?,?,?,?) ON CONFLICT DO NOTHING RETURNING id
            """,UUID.class,team,user,c.kind().name(),c.mark(),c.point(),c.title(),c.body(),shared)
            .stream().findFirst().orElseThrow(()->new ResponseStatusException(HttpStatus.CONFLICT));
    }
}
