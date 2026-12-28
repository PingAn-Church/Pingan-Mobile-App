package com.fyp.backend.service;

import java.time.LocalDateTime;
import java.util.Objects;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import com.fyp.backend.dto.FormApplicationDto;
import com.fyp.backend.dto.FormApplicationRequest;
import com.fyp.backend.dto.FormApplicationStatusUpdate;
import com.fyp.backend.model.FormApplication;
import com.fyp.backend.model.FormApplicationStatus;
import com.fyp.backend.model.FormApplicationType;
import com.fyp.backend.repository.FormApplicationRepository;
import com.fyp.backend.util.Pagination;

@Service
public class FormApplicationService {

    /** contact, application_type and remarks are all VARCHAR(255). */
    static final int MAX_FIELD_LENGTH = 255;
    static final int MAX_NOTE_LENGTH = 500;

    private static final Sort NEWEST_FIRST =
            Sort.by(Sort.Direction.DESC, "submittedAt").and(Sort.by(Sort.Direction.DESC, "id"));

    private final FormApplicationRepository repository;
    private final PushNotificationService pushNotificationService;

    public FormApplicationService(FormApplicationRepository repository,
            PushNotificationService pushNotificationService) {
        this.repository = repository;
        this.pushNotificationService = pushNotificationService;
    }

    /**
     * Files a new application for {@code userId}. Built field by field from the
     * request: the owner, status and timestamps are the server's to set, and an
     * id in the body must never be able to overwrite somebody else's row.
     */
    @Transactional
    public FormApplicationDto create(Long userId, FormApplicationRequest request) {
        if (request == null) throw badRequest("Application is required");
        String contact = required(request.contact(), "Contact");
        String type = FormApplicationType.normalise(required(request.applicationType(), "Application type"));
        String remarks = request.remarks() == null ? null : request.remarks().trim();
        if (contact.length() > MAX_FIELD_LENGTH || type.length() > MAX_FIELD_LENGTH
                || (remarks != null && remarks.length() > MAX_FIELD_LENGTH)) {
            throw badRequest("Fields must be " + MAX_FIELD_LENGTH + " characters or fewer");
        }

        FormApplication application = new FormApplication(contact, type, remarks);
        application.setUserId(userId);
        application.setStatus(FormApplicationStatus.PENDING.name());
        return FormApplicationDto.of(repository.save(application));
    }

    @Transactional(readOnly = true)
    public Page<FormApplicationDto> findMine(Long userId, int page, int size, Long focusId) {
        PageRequest request = PageRequest.of(Pagination.clampPage(page), Pagination.clampSize(size));
        return repository.findMine(userId, focusId, request).map(FormApplicationDto::of);
    }

    @Transactional(readOnly = true)
    public Page<FormApplicationDto> findAll(int page, int size, String filter) {
        PageRequest request = pageRequest(page, size);
        if (filter == null) return repository.findAll(request).map(FormApplicationDto::of);
        FormApplicationStatus status = FormApplicationStatus.parse(filter);
        if (status == null) throw badRequest("Unknown status");
        return repository.findByEffectiveStatus(status.name(), request).map(FormApplicationDto::of);
    }

    @Transactional(readOnly = true)
    public FormApplicationDto findById(Long id) {
        return FormApplicationDto.of(load(id));
    }

    /**
     * Records an admin's decision and reply. The applicant is told by push only
     * when something they can see actually changed, so re-saving the same status
     * does not buzz their phone.
     */
    @Transactional
    public FormApplicationDto updateStatus(Long adminId, Long id, FormApplicationStatusUpdate update) {
        FormApplicationStatus status = update == null ? null : FormApplicationStatus.parse(update.status());
        if (status == null) throw badRequest("Unknown status");
        String note = update.adminNote() == null ? null : update.adminNote().trim();
        if (note != null && note.isEmpty()) note = null;
        if (note != null && note.length() > MAX_NOTE_LENGTH) {
            throw badRequest("Reply must be " + MAX_NOTE_LENGTH + " characters or fewer");
        }

        FormApplication application = load(id);
        boolean changed = FormApplicationStatus.fromStored(application.getStatus()) != status
                || !Objects.equals(application.getAdminNote(), note);

        application.setStatus(status.name());
        application.setAdminNote(note);
        application.setHandledBy(adminId);
        if (changed) application.setUpdatedAt(LocalDateTime.now());
        FormApplication saved = repository.save(application);

        if (changed) {
            pushNotificationService.notifyApplicationStatus(saved.getUserId(), saved.getId(), status);
        }
        return FormApplicationDto.of(saved);
    }

    private FormApplication load(Long id) {
        return repository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Application not found"));
    }

    private static PageRequest pageRequest(int page, int size) {
        return PageRequest.of(Pagination.clampPage(page), Pagination.clampSize(size), NEWEST_FIRST);
    }

    private static String required(String value, String label) {
        if (value == null || value.isBlank()) throw badRequest(label + " is required");
        return value.trim();
    }

    private static ResponseStatusException badRequest(String message) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
    }
}
