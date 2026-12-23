package com.cockymock.work;

import com.cockymock.infrastructure.ResendMail;
import java.io.IOException;
import java.util.UUID;
import org.springframework.context.annotation.Profile;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Profile("hosted")
class NoticeDelivery{
    final TeamData data;
    final ResendMail mail;
    NoticeDelivery(TeamData data,ResendMail mail){this.data=data;this.mail=mail;}
    record Item(UUID id,String subject,String recipient){}
    @Scheduled(fixedDelayString="${cockymock.notice.delay:60000}",initialDelayString="${cockymock.notice.delay:60000}")
    @Transactional
    public void deliver(){
        var batch=data.db.query("""
            SELECT n.id,n.subject,u.email FROM notices n
            JOIN active_memberships m ON n.person=m.user_id AND m.team_id=n.team
            JOIN app_users u ON n.person=u.id LEFT JOIN preferences p ON n.person=p.person
            LEFT JOIN sessions_planned s ON n.event=s.id
            CROSS JOIN (SELECT extract(hour from now() AT TIME ZONE 'America/New_York')::int AS h) clock
            WHERE n.sent IS NULL AND attempts<5 AND due<=now() AND expires>now()
            AND coalesce(p.reminders,true) AND NOT coalesce(s.cancelled,false)
            AND (h-coalesce(p.quiet_from,22)+24)%24 >= (coalesce(p.quiet_to,8)-coalesce(p.quiet_from,22)+24)%24
            ORDER BY due LIMIT 2 FOR UPDATE OF n SKIP LOCKED
            """,(r,i)->new Item(r.getObject(1,UUID.class),r.getString(2),r.getString(3)));
        for(Item item:batch){
            try{
                mail.send(item.id,item.recipient,"CockyMock · "+item.subject,
                    item.subject+". Open your team workspace for details.\nhttps://cockymock.newhouseportfolio.com/");
                data.db.update("UPDATE notices SET sent=now() WHERE id=?",item.id);
            }catch(IOException|InterruptedException error){
                if(error instanceof InterruptedException) Thread.currentThread().interrupt();
                data.db.update("UPDATE notices SET attempts=attempts+1,due=now()+make_interval(secs=>60*power(2,attempts)+random()*20) WHERE id=?",item.id);
            }
        }
    }
}
