package com.fyp.backend.model;

import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/**
 * What an application is for, stored by name.
 *
 * Until this enum existed the app sent the picker's visible label, so the
 * column holds "Venue Use" from English phones and "场地使用申请" from Chinese
 * ones, and installed builds keep sending those. Every label each language has
 * shown is listed here as an alias, so old rows and old builds resolve to the
 * same constant and each reader sees the type in their own language.
 */
public enum FormApplicationType {
    VENUE_USE("Venue Use", "场地使用申请"),
    MEMBERSHIP("Membership", "会员申请"),
    COOPERATION("Cooperation Negotiation", "合作洽谈"),
    PRE_MARRIAGE_COUNSELLING("Pre-Marriage Counselling", "婚前辅导"),
    PRE_MARRIAGE_APPLICATION("Pre-Marriage Application", "婚前申请"),
    COUNSELLING_APPOINTMENT("Counselling Appointment", "辅导预约"),
    FUNERAL("Funeral Application", "丧葬申请"),
    GENERAL_ENQUIRY("General Enquiry", "一般咨询"),
    /** Offering to serve; reachable from the spiritual gifts results screen. */
    SERVING("Ministry Serving", "服侍报名");

    private static final Map<String, FormApplicationType> LOOKUP = new HashMap<>();

    static {
        for (FormApplicationType type : values()) {
            LOOKUP.put(key(type.name()), type);
            for (String label : type.labels) {
                LOOKUP.put(key(label), type);
            }
        }
    }

    private final List<String> labels;

    FormApplicationType(String... labels) {
        this.labels = List.of(labels);
    }

    /**
     * The constant's name when {@code raw} is a name or a known label, otherwise
     * {@code raw} trimmed. An unrecognised value is kept rather than rejected: it
     * is what the applicant chose, and a build whose label is not listed here
     * must still be able to submit.
     */
    public static String normalise(String raw) {
        if (raw == null) return null;
        String trimmed = raw.trim();
        FormApplicationType type = LOOKUP.get(key(trimmed));
        return type != null ? type.name() : trimmed;
    }

    private static String key(String value) {
        return value.trim().toLowerCase(Locale.ROOT);
    }
}
