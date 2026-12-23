package com.cockymock.infrastructure;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.IOException;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.UUID;
import java.util.function.Consumer;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.mock.env.MockEnvironment;
import software.amazon.awssdk.core.sync.RequestBody;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.model.PutObjectRequest;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class HostedServicesTest {
    private MockEnvironment config() {
        return new MockEnvironment()
                .withProperty("NEON_HOST", "ep-example.us-east-1.aws.neon.tech")
                .withProperty("NEON_USER", "test").withProperty("NEON_PASSWORD", "test")
                .withProperty("R2_ACCOUNT_ID", "a".repeat(32))
                .withProperty("R2_ACCESS_KEY_ID", "test").withProperty("R2_SECRET_ACCESS_KEY", "test")
                .withProperty("R2_BUCKET", "cockymock-dev");
    }

    @Test void rejectUnsafeConfiguration() {
        var env = config();
        env.setActiveProfiles("hosted", "demo");
        assertThrows(IllegalStateException.class, () -> new HostedServices(env));
        assertThrows(IllegalArgumentException.class, () -> new HostedServices(
                config().withProperty("NEON_HOST", "other.example/?sslmode=disable")));
        assertThrows(IllegalStateException.class, () -> new HostedServices(config()).mail(new ObjectMapper()));
        assertThrows(IllegalArgumentException.class, () -> new PrivateFiles(mock(S3Client.class), "other"));
    }

    @Test void initializesR2ClientWithoutNetwork() {
        var services = new HostedServices(config());
        try (var client = services.r2Client()) {
            assertNotNull(services.privateFiles(client));
        }
    }

    @Test @SuppressWarnings("unchecked")
    void storedRevisionsCannotOverwriteEachOther() {
        var s3 = mock(S3Client.class);
        var version = new PrivateFiles.Version(UUID.randomUUID(), UUID.randomUUID());
        var body = RequestBody.fromString("fictional example");
        new PrivateFiles(s3, "cockymock-dev").upload(version, body);
        ArgumentCaptor<Consumer<PutObjectRequest.Builder>> build = ArgumentCaptor.forClass(Consumer.class);
        verify(s3).putObject(build.capture(), same(body));
        var request = PutObjectRequest.builder();
        build.getValue().accept(request);
        assertEquals("cockymock-dev", request.build().bucket());
        assertEquals("files/" + version.resource() + "/" + version.revision(), request.build().key());
        assertEquals("*", request.build().ifNoneMatch());
    }

    @Test @SuppressWarnings("unchecked")
    void restrictMailAndKeepRetriesIdempotent() throws Exception {
        var http = mock(HttpClient.class);
        var mail = new ResendMail(http, new ObjectMapper(), "fake");
        var id = UUID.randomUUID();
        for (String invalid : new String[]{"test@example.com", "x@othersc.edu", "x@sc.edu.example", "x@sc.edu\ny@sc.edu"}) {
            assertThrows(IllegalArgumentException.class, () -> mail.send(id, invalid, "subject", "body"));
        }
        verifyNoInteractions(http);
        HttpResponse<Void> response = mock(HttpResponse.class);
        when(response.statusCode()).thenReturn(429, 200);
        when(http.send(any(HttpRequest.class), any(HttpResponse.BodyHandler.class))).thenReturn(response);
        assertThrows(IOException.class, () -> mail.send(id, "example@email.sc.edu", "subject", "body"));
        mail.send(id, "example@email.sc.edu", "subject", "body");
        var request = ArgumentCaptor.forClass(HttpRequest.class);
        verify(http, times(2)).send(request.capture(), any(HttpResponse.BodyHandler.class));
        for (var sent : request.getAllValues()) {
            assertEquals("https://api.resend.com/emails", sent.uri().toString());
            assertEquals(id.toString(), sent.headers().firstValue("Idempotency-Key").orElseThrow());
        }
    }
}
