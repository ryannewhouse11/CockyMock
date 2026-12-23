package com.cockymock.infrastructure;

import java.net.URI;
import java.net.http.HttpClient;
import java.time.Duration;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Profile;
import org.springframework.core.env.Environment;
import software.amazon.awssdk.auth.credentials.AwsBasicCredentials;
import software.amazon.awssdk.auth.credentials.StaticCredentialsProvider;
import software.amazon.awssdk.http.urlconnection.UrlConnectionHttpClient;
import software.amazon.awssdk.regions.Region;
import software.amazon.awssdk.services.s3.S3Client;

@Configuration(proxyBeanMethods = false)
@Profile("hosted")
class HostedServices {
    private final Environment env;

    HostedServices(Environment env) {
        this.env = env;
        if (env.matchesProfiles("demo")) {
            throw new IllegalStateException("Hosted deployments cannot run demo routes");
        }
        if (!required("NEON_HOST").matches("[a-z0-9-]+([.][a-z0-9-]+)*[.]neon[.]tech")
                || !env.getProperty("NEON_DATABASE", "neondb").matches("[a-zA-Z0-9_-]+")) {
            throw new IllegalArgumentException("Invalid Neon database configuration");
        }
        required("NEON_USER");
        required("NEON_PASSWORD");
    }

    private String required(String name) {
        String value = env.getProperty(name);
        if (value == null || value.isBlank()) throw new IllegalStateException("Missing " + name);
        return value;
    }

    @Bean(destroyMethod = "close")
    S3Client r2Client() {
        String account = required("R2_ACCOUNT_ID");
        if (!account.matches("[a-f0-9]{32}")) throw new IllegalArgumentException("Invalid R2 account ID");
        return S3Client.builder()
                .endpointOverride(URI.create("https://" + account + ".r2.cloudflarestorage.com"))
                .region(Region.of("auto"))
                .serviceConfiguration(software.amazon.awssdk.services.s3.S3Configuration.builder()
                        .pathStyleAccessEnabled(true).chunkedEncodingEnabled(false).build())
                .requestChecksumCalculation(software.amazon.awssdk.core.checksums.RequestChecksumCalculation.WHEN_REQUIRED)
                .credentialsProvider(StaticCredentialsProvider.create(AwsBasicCredentials.create(
                        required("R2_ACCESS_KEY_ID"), required("R2_SECRET_ACCESS_KEY"))))
                .httpClientBuilder(UrlConnectionHttpClient.builder()
                        .connectionTimeout(Duration.ofSeconds(5)).socketTimeout(Duration.ofSeconds(15)))
                .overrideConfiguration(c -> c.apiCallTimeout(Duration.ofSeconds(30)))
                .build();
    }

    @Bean
    PrivateFiles privateFiles(S3Client client) {
        return new PrivateFiles(client, required("R2_BUCKET"));
    }

    @Bean
    ResendMail mail(ObjectMapper mapper) {
        return new ResendMail(HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build(),
                mapper, required("RESEND_API_KEY"));
    }
}
