package com.cockymock.infrastructure;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.regex.Pattern;
import com.fasterxml.jackson.databind.ObjectMapper;

/** Called by the delivery worker with a stable ID per queued message. */
public final class ResendMail {
    private static final Pattern USC = Pattern.compile(
            "[a-z0-9._%+'-]+@(?:[a-z0-9-]+\\.)*sc\\.edu", Pattern.CASE_INSENSITIVE);
    private static final String SENDER = "CockyMock <noreply@mail.cockymock.newhouseportfolio.com>";
    private final HttpClient http;
    private final ObjectMapper json;
    private final String apiKey;

    ResendMail(HttpClient http, ObjectMapper json, String apiKey) {
        this.http = http;
        this.json = json;
        this.apiKey = apiKey;
    }

    public void send(UUID messageId, String recipient, String subject, String text)
            throws IOException, InterruptedException {
        if (messageId == null || !USC.matcher(recipient).matches() || subject.isBlank()
                || subject.contains("\r") || subject.contains("\n") || text.isBlank()) {
            throw new IllegalArgumentException("Invalid USC email message");
        }
        byte[] body = json.writeValueAsBytes(Map.of("from", SENDER, "to", List.of(recipient),
                "subject", subject, "text", text));
        var request = HttpRequest.newBuilder(URI.create("https://api.resend.com/emails"))
                .timeout(Duration.ofSeconds(15))
                .header("Authorization", "Bearer " + apiKey)
                .header("Idempotency-Key", messageId.toString())
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofByteArray(body)).build();
        int status = http.send(request, HttpResponse.BodyHandlers.discarding()).statusCode();
        if (status < 200 || status >= 300) throw new IOException("Resend HTTP " + status);
    }
}
