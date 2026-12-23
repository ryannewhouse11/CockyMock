package com.cockymock.work;

import com.cockymock.access.Access;
import com.fasterxml.jackson.databind.*;
import java.util.*;
import org.springframework.context.annotation.Profile;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

@Service
@Profile("hosted")
public class TeamData {
    final Access access;
    final JdbcTemplate db;
    final ObjectMapper json;
    TeamData(Access access,JdbcTemplate db,ObjectMapper json){
        this.access=access;this.db=db;this.json=json;
    }
    static void check(boolean ok){if(!ok)throw new ResponseStatusException(HttpStatus.BAD_REQUEST);}
    static void allow(boolean ok){if(!ok)throw new ResponseStatusException(HttpStatus.FORBIDDEN);}
    static void changed(int count){if(count!=1)throw new ResponseStatusException(HttpStatus.CONFLICT);}
    boolean captain(UUID user,UUID team){return access.captain(user,team);}
    boolean exec(UUID user){
        return Boolean.TRUE.equals(db.queryForObject("SELECT EXISTS(SELECT FROM appointments WHERE user_id=? AND now()>=starts_at AND now()<ends_at)",Boolean.class,user));
    }
    boolean staff(UUID user,UUID team){return captain(user,team)||exec(user);}
    void member(UUID user,UUID team){access.captain(user,team);}
    void audit(UUID user,UUID team,String action,UUID target){
        db.update("INSERT INTO audit_events(actor,team,action,target) VALUES(?,?,?,?)",user,team,action,target);
    }
    JsonNode parse(String data){
        try{return json.readTree(data);}catch(Exception error){throw new IllegalStateException("Invalid stored document",error);}
    }
    JsonNode rows(String sql,Object... params){
        return parse(db.queryForObject("SELECT coalesce(jsonb_agg(to_jsonb(result)), '[]'::jsonb)::text FROM ("+sql+") result",String.class,params));
    }
    void notify(UUID team,UUID person,String subject){
        db.update("INSERT INTO notices(team,person,subject,due,expires) VALUES(?,?,?,now(),now()+interval '48 hours')",team,person,subject);
    }
}
