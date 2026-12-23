package com.cockymock.infrastructure;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.annotation.Profile;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;
import software.amazon.awssdk.core.sync.RequestBody;
import software.amazon.awssdk.services.s3.model.S3Exception;

/** Check one fixed, private, synthetic document. Health requests never cause writes. */
@Component
@Profile("hosted")
@ConditionalOnProperty(name="R2_BUCKET",havingValue="cockymock-prod")
public class StorageCheck {
    private static final PrivateFiles.Version PROBE =
            new PrivateFiles.Version(new UUID(0,0),new UUID(0,1));
    private final PrivateFiles files;
    private volatile String result="Pending";

    StorageCheck(PrivateFiles files) { this.files=files; }
    public String result() { return result; }

    @EventListener(ApplicationReadyEvent.class)
    public void start() { CompletableFuture.runAsync(this::verify); }

    void verify() {
        byte[] sample=samplePdf();
        try {
            boolean created=true;
            try {
                files.upload(PROBE,RequestBody.fromBytes(sample));
            } catch (S3Exception exists) {
                if(exists.statusCode()!=412) throw exists;
                created=false;
            }
            try(var in=files.download(PROBE)) {
                result=Arrays.equals(in.readNBytes(sample.length+1),sample)
                    ? (created?"Write and read verified":"Existing probe verified") : "Mismatch";
            }
        } catch(IOException | RuntimeException unavailable) {
            result="Unavailable";
        }
    }

    // A single blank page with no dependencies, team IDs or user content.
    static byte[] samplePdf() {
        StringBuilder pdf=new StringBuilder("%PDF-1.4\n");
        StringBuilder index=new StringBuilder("xref\n0 4\n0000000000 65535 f \n");
        String[] objects={"<< /Type /Catalog /Pages 2 0 R >>",
                "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
                "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << >> >>"};
        for(int i=0;i<objects.length;i++){
            index.append(String.format(java.util.Locale.ROOT,"%010d 00000 n \n",pdf.length()));
            pdf.append(i+1).append(" 0 obj\n").append(objects[i]).append("\nendobj\n");
        }
        int offset=pdf.length();
        return pdf.append(index).append("trailer\n<< /Size 4 /Root 1 0 R >>\nstartxref\n")
                .append(offset).append("\n%%EOF\n").toString().getBytes(StandardCharsets.US_ASCII);
    }
}
