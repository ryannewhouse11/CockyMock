package com.cockymock.analysis;

import java.util.UUID;
import org.junit.jupiter.api.Test;
import static com.cockymock.analysis.CitationReview.*;
import static org.junit.jupiter.api.Assertions.*;

class CitationReviewTest {
    private final UUID document = UUID.randomUUID();
    private final Snapshot before = new Snapshot(document, UUID.randomUUID(), "I saw rain.");

    private CitationReview review(String text) {
        return compare(before, 6, 10, new Snapshot(document, UUID.randomUUID(), text));
    }

    @Test void unchanged() { assertEquals(Status.UNCHANGED, review(before.text()).status()); }
    @Test void movedKeepsOriginal() {
        var result = review("Earlier, I saw rain.");
        assertEquals(Status.REVIEW_MOVED, result.status());
        assertEquals(6, result.original().start());
        assertEquals(15, result.candidate().orElseThrow().start());
    }
    @Test void changedContext() { assertEquals(Status.REVIEW_CONTEXT, review("I saw rain later.").status()); }
    @Test void removedOrEdited() {
        assertEquals(Status.REVIEW_MISSING_OR_EDITED, review("I saw hail.").status());
        assertTrue(review("").candidate().isEmpty());
    }
    @Test void repeatedText() {
        var result = review("I saw rain. More rain.");
        assertEquals(Status.REVIEW_AMBIGUOUS, result.status());
        assertTrue(result.candidate().isEmpty());
    }
    @Test void unrelatedWitness() {
        assertThrows(IllegalArgumentException.class, () -> compare(before, 6, 10,
                new Snapshot(UUID.randomUUID(), UUID.randomUUID(), before.text())));
    }
}
