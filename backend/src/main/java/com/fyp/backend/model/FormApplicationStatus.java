package com.fyp.backend.model;

import java.util.Locale;

/** Where an application stands. Stored by name in {@code form_applications.status}. */
public enum FormApplicationStatus {
    PENDING,
    IN_PROGRESS,
    COMPLETED,
    DECLINED;

    /**
     * Reads a stored value. Null covers every row submitted before statuses
     * existed, and nobody has acted on those in the app, so they are PENDING.
     */
    public static FormApplicationStatus fromStored(String stored) {
        FormApplicationStatus parsed = parse(stored);
        return parsed != null ? parsed : PENDING;
    }

    /** Reads a value a client sent; null when it names no status. */
    public static FormApplicationStatus parse(String value) {
        if (value == null) return null;
        try {
            return valueOf(value.trim().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException e) {
            return null;
        }
    }
}
