package com.cockymock.infrastructure;

import java.io.*;
import java.net.URI;
import java.nio.file.*;
import java.time.*;
import java.util.*;
import java.util.concurrent.*;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Profile;
import org.springframework.core.env.Environment;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import software.amazon.awssdk.auth.credentials.*;
import software.amazon.awssdk.core.sync.RequestBody;
import software.amazon.awssdk.regions.Region;
import software.amazon.awssdk.services.s3.*;
import software.amazon.awssdk.services.s3.model.S3Exception;

@Service
@Profile("hosted")
@ConditionalOnProperty(name="BACKUP_BUCKET",havingValue="cockymock-backups")
public class EncryptedBackup {
    final JdbcTemplate db;
    final PrivateFiles primary;
    final Environment env;
    volatile boolean running;
    public EncryptedBackup(JdbcTemplate db,PrivateFiles primary,Environment env){
        this.db=db;this.primary=primary;this.env=env;
    }
    @Scheduled(initialDelay=20000,fixedDelay=900000)
    public synchronized void tick(){
        if(running||!Boolean.TRUE.equals(db.queryForObject("""
            SELECT NOT EXISTS(SELECT FROM backup_runs WHERE
            (finished>now()-interval '6 hours' AND state='Verified') OR
            (state='Running' AND started>now()-interval '30 minutes'))
            """,Boolean.class)))return;
        running=true;
        CompletableFuture.runAsync(()->{try{backup();}finally{running=false;}});
    }
    public String result(){
        return db.queryForObject("SELECT coalesce((SELECT CASE WHEN started < now()-interval '7 hours' THEN 'Overdue' ELSE state END FROM backup_runs ORDER BY started DESC LIMIT 1),'Pending')",String.class);
    }
    private void backup(){
        var start=db.queryForObject("INSERT INTO backup_runs(state) VALUES('Running') RETURNING started",java.sql.Timestamp.class);
        String state="Failed";
        try(var s3=S3Client.builder().region(Region.of("auto"))
            .endpointOverride(URI.create("https://"+env.getRequiredProperty("R2_ACCOUNT_ID")+".r2.cloudflarestorage.com"))
            .serviceConfiguration(S3Configuration.builder().pathStyleAccessEnabled(true).chunkedEncodingEnabled(false).build())
            .requestChecksumCalculation(software.amazon.awssdk.core.checksums.RequestChecksumCalculation.WHEN_REQUIRED)
            .credentialsProvider(StaticCredentialsProvider.create(AwsBasicCredentials.create(
                    env.getRequiredProperty("BACKUP_ACCESS_KEY_ID"),env.getRequiredProperty("BACKUP_SECRET_ACCESS_KEY"))))
            .overrideConfiguration(c->c.apiCallTimeout(Duration.ofMinutes(3))).build()){
            String key="database/"+start.toInstant().toEpochMilli()+".dump.cms";
            save(s3,key,null);
            var versions=db.query("SELECT team_id,file_id FROM packet_releases WHERE file_id IS NOT NULL",
                    (r,i)->new PrivateFiles.Version(r.getObject(1,UUID.class),r.getObject(2,UUID.class)));
            for(var v:versions){
                String file=v.key()+".cms";
                try{s3.headObject(r->r.bucket("cockymock-backups").key(file));}
                catch(S3Exception ex){if(ex.statusCode()!=404)throw ex;save(s3,file,v);}
            }
            state="Verified";
        }catch(Exception e){
            if(e instanceof InterruptedException)Thread.currentThread().interrupt();
            org.slf4j.LoggerFactory.getLogger(getClass()).warn("Backup failed ({})",e.getClass().getSimpleName());
        }finally{
            db.update("UPDATE backup_runs SET finished=now(),state=? WHERE started=?",state,start);
        }
    }
    private void save(S3Client s3,String key,PrivateFiles.Version version) throws Exception {
        Path out=Files.createTempFile("sealed-",".cms");
        try {
            var pb=new ProcessBuilder("/bin/bash","/app/encrypt-backup.sh",version==null?"database":"file",out.toString());
            pb.redirectError(ProcessBuilder.Redirect.DISCARD);
            var process=pb.start();
            try{
                try(var stream=process.getOutputStream()){
                    if(version!=null)try(var in=primary.download(version)){in.transferTo(stream);}
                }
                if(!process.waitFor(150,TimeUnit.SECONDS)||process.exitValue()!=0||Files.size(out)<128)
                    throw new IOException("Encryption failed");
            }finally{process.destroyForcibly();}
            s3.putObject(r->r.bucket("cockymock-backups").key(key).ifNoneMatch("*"),RequestBody.fromFile(out));
            try(var remote=s3.getObject(r->r.bucket("cockymock-backups").key(key));var local=Files.newInputStream(out)){
                byte[] buffer=new byte[65536];
                int read;
                while((read=local.read(buffer))!=-1){
                    if(!Arrays.equals(buffer,0,read,remote.readNBytes(read),0,read))throw new IOException("Backup mismatch");
                }
                if(remote.read()!=-1)throw new IOException("Backup mismatch");
            }
        }finally{Files.deleteIfExists(out);}
    }
}
