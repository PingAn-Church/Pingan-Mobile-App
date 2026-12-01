package com.fyp.backend.dto;

import java.time.LocalDateTime;

import com.fyp.backend.model.FormApplication;
import com.fyp.backend.model.FormApplicationStatus;
import com.fyp.backend.model.FormApplicationType;

/**
 * An application as both its applicant and the admins see it. The type and
 * status are always sent in their resolved form, whatever the row holds, so a
 * client never has to know about legacy labels or the null status.
 */
public record FormApplicationDto(
        Long id,
        String contact,
        String applicationType,
        String remarks,
        LocalDateTime submittedAt,
        String status,
        String adminNote,
        LocalDateTime updatedAt) {

    public static FormApplicationDto of(FormApplication application) {
        return new FormApplicationDto(
                application.getId(),
                application.getContact(),
                FormApplicationType.normalise(application.getApplicationType()),
                application.getRemarks(),
                application.getSubmittedAt(),
                FormApplicationStatus.fromStored(application.getStatus()).name(),
                application.getAdminNote(),
                application.getUpdatedAt());
    }
}
