package com.cockymock.infrastructure;

import java.util.Set;
import java.util.UUID;
import software.amazon.awssdk.core.ResponseInputStream;
import software.amazon.awssdk.core.sync.RequestBody;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.model.GetObjectResponse;

/** Internal only. Authorize the resource before resolving its stored IDs. */
public final class PrivateFiles {
    private final S3Client client;
    private final String bucket;

    PrivateFiles(S3Client client, String bucket) {
        if (!Set.of("cockymock-dev", "cockymock-prod").contains(bucket)) {
            throw new IllegalArgumentException("Unexpected R2 bucket");
        }
        this.client = client;
        this.bucket = bucket;
    }

    public record Version(UUID resource, UUID revision) {
        public Version {
            if (resource == null || revision == null) throw new IllegalArgumentException("Missing file identity");
        }
        String key() { return "files/" + resource + "/" + revision; }
    }

    public void upload(Version version, RequestBody body) {
        client.putObject(r -> r.bucket(bucket).key(version.key()).ifNoneMatch("*")
                .contentType("application/octet-stream"), body);
    }

    /** The caller must close the stream. */
    public ResponseInputStream<GetObjectResponse> download(Version version) {
        return client.getObject(r -> r.bucket(bucket).key(version.key()));
    }
}
