package com.fyp.backend.model;

import java.time.LocalDateTime;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

@Entity
@Table(name = "form_applications")
public class FormApplication {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private String contact; // Email or Phone
    private String applicationType;
    private String remarks;
    private LocalDateTime submittedAt;

    // Added by V2__form_application_tracking.sql. All nullable: rows from before
    // that migration have none of them.

    /** Who submitted it. Null on rows that predate ownership. */
    @Column(name = "user_id")
    private Long userId;

    /** A {@link FormApplicationStatus} name; null reads as PENDING. */
    @Column(length = 32)
    private String status;

    /** An admin's reply, shown to the applicant. */
    @Column(name = "admin_note", length = 500)
    private String adminNote;

    /** When the status or note last changed; null until an admin acts. */
    @Column(name = "updated_at")
    private LocalDateTime updatedAt;

    /** The admin who last changed the status or note. */
    @Column(name = "handled_by")
    private Long handledBy;

    // Default constructor
    public FormApplication() {
        this.submittedAt = LocalDateTime.now();
    }

    // Constructor
    public FormApplication(String contact, String applicationType, String remarks) {
        this.contact = contact;
        this.applicationType = applicationType;
        this.remarks = remarks;
        this.submittedAt = LocalDateTime.now();
    }

    // Getters and Setters
    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public String getContact() { return contact; }
    public void setContact(String contact) { this.contact = contact; }

    public String getApplicationType() { return applicationType; }
    public void setApplicationType(String applicationType) { this.applicationType = applicationType; }

    public String getRemarks() { return remarks; }
    public void setRemarks(String remarks) { this.remarks = remarks; }

    public LocalDateTime getSubmittedAt() { return submittedAt; }
    public void setSubmittedAt(LocalDateTime submittedAt) { this.submittedAt = submittedAt; }

    public Long getUserId() { return userId; }
    public void setUserId(Long userId) { this.userId = userId; }

    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }

    public String getAdminNote() { return adminNote; }
    public void setAdminNote(String adminNote) { this.adminNote = adminNote; }

    public LocalDateTime getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(LocalDateTime updatedAt) { this.updatedAt = updatedAt; }

    public Long getHandledBy() { return handledBy; }
    public void setHandledBy(Long handledBy) { this.handledBy = handledBy; }
}
