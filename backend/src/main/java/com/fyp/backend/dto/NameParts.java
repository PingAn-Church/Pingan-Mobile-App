package com.fyp.backend.dto;

import com.fyp.backend.model.User;

/** Optional display fields alongside a legacy full name. */
public record NameParts(String firstName, String lastName) {
    public static NameParts from(User user) {
        if (user == null || user.isDeletedAccount()) return null;
        return new NameParts(user.getFirstName(), user.getLastName());
    }

    // Never replace a historical, anonymous or custom credit with a current profile.
    public static NameParts matching(User user, String savedName) {
        NameParts parts = from(user);
        if (parts == null || savedName == null || savedName.isBlank()) return null;
        String given = parts.firstName == null ? "" : parts.firstName;
        String family = parts.lastName == null ? "" : parts.lastName;
        return savedName.equals((given + " " + family).trim()) ? parts : null;
    }
}
