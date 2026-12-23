package com.cockymock.analysis;

import java.util.Optional;
import java.util.UUID;

/** Compare immutable reader snapshots. A candidate never replaces the original citation. */
public record CitationReview(Anchor original, Status status, Optional<Anchor> candidate) {
    public enum Status { UNCHANGED, REVIEW_CONTEXT, REVIEW_MOVED, REVIEW_MISSING_OR_EDITED, REVIEW_AMBIGUOUS }

    public record Snapshot(UUID document, UUID release, String text) {
        public Snapshot {
            if (document == null || release == null || text == null) throw new IllegalArgumentException();
        }
    }

    /** Half-open UTF-16 offsets match a browser text selection in the canonical reader text. */
    public record Anchor(UUID document, UUID release, int start, int end) {}

    public static CitationReview compare(Snapshot before, int start, int end, Snapshot after) {
        if (!before.document.equals(after.document) || before.release.equals(after.release)
                || start < 0 || start >= end || end > before.text.length()) {
            throw new IllegalArgumentException("Select a passage and two releases of the same document");
        }
        String quote = before.text.substring(start, end);
        if (quote.isBlank()) throw new IllegalArgumentException("Select nonblank text");
        Anchor original = new Anchor(before.document, before.release, start, end);
        boolean identical = before.text.equals(after.text);
        int at = identical ? start : after.text.indexOf(quote);
        if (at < 0) return new CitationReview(original, Status.REVIEW_MISSING_OR_EDITED, Optional.empty());
        if (!identical && (after.text.indexOf(quote, at + 1) >= 0
                || before.text.indexOf(quote) != start || before.text.indexOf(quote, start + 1) >= 0)) {
            return new CitationReview(original, Status.REVIEW_AMBIGUOUS, Optional.empty());
        }
        Anchor target = new Anchor(after.document, after.release, at, at + quote.length());
        Status status = identical ? Status.UNCHANGED : at == start ? Status.REVIEW_CONTEXT : Status.REVIEW_MOVED;
        return new CitationReview(original, status, Optional.of(target));
    }
}
