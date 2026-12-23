package com.cockymock.infrastructure;

import java.io.ByteArrayInputStream;
import org.junit.jupiter.api.Test;
import software.amazon.awssdk.core.ResponseInputStream;
import software.amazon.awssdk.services.s3.model.GetObjectResponse;
import software.amazon.awssdk.services.s3.model.S3Exception;
import static org.mockito.Mockito.*;
import static org.junit.jupiter.api.Assertions.*;

class StorageCheckTest {
    private final PrivateFiles files=mock(PrivateFiles.class);
    private final StorageCheck check=new StorageCheck(files);
    private void returnBytes(byte[] bytes){
        when(files.download(any())).thenAnswer(call->new ResponseInputStream<>(
            GetObjectResponse.builder().build(),new ByteArrayInputStream(bytes)));
    }
    @Test void roundTripAndImmutableRepeat(){
        returnBytes(StorageCheck.samplePdf());
        check.verify();
        assertEquals("Write and read verified",check.result());
        doThrow(S3Exception.builder().statusCode(412).build()).when(files).upload(any(),any());
        check.verify();
        assertEquals("Existing probe verified",check.result());
    }
    @Test void mismatchAndDeniedAccessAreNotSuccess(){
        returnBytes(new byte[3]);
        check.verify();
        assertEquals("Mismatch",check.result());
        doThrow(S3Exception.builder().statusCode(403).build()).when(files).upload(any(),any());
        check.verify();
        assertEquals("Unavailable",check.result());
    }
}
