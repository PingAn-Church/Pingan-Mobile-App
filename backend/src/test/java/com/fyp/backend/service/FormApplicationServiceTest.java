package com.fyp.backend.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.Optional;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.Page;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import com.fyp.backend.dto.FormApplicationDto;
import com.fyp.backend.dto.FormApplicationRequest;
import com.fyp.backend.dto.FormApplicationStatusUpdate;
import com.fyp.backend.model.FormApplication;
import com.fyp.backend.model.FormApplicationStatus;
import com.fyp.backend.repository.FormApplicationRepository;

@ExtendWith(MockitoExtension.class)
class FormApplicationServiceTest {

    @Mock private FormApplicationRepository repository;
    @Mock private PushNotificationService pushNotificationService;

    private FormApplicationService service;

    @BeforeEach
    void setUp() {
        service = new FormApplicationService(repository, pushNotificationService);
        lenient().when(repository.save(any(FormApplication.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));
    }

    @Test
    void filtersBeforePagingAndRejectsInvalidStatus() {
        when(repository.findByEffectiveStatus(org.mockito.ArgumentMatchers.eq("PENDING"), any()))
                .thenReturn(Page.empty());
        service.findAll(1, 20, "pending");
        verify(repository).findByEffectiveStatus(org.mockito.ArgumentMatchers.eq("PENDING"),
                org.mockito.ArgumentMatchers.argThat(p -> p.getPageNumber() == 1 && p.getPageSize() == 20));
        assertEquals(HttpStatus.BAD_REQUEST, assertThrows(ResponseStatusException.class,
                () -> service.findAll(0, 20, "invalid")).getStatusCode());
    }

    @Test
    void createFilesTheApplicationUnderTheCallerAsPending() {
        FormApplicationDto created = service.create(42L,
                new FormApplicationRequest(" member@example.com ", "VENUE_USE", "Hall on Sunday"));

        ArgumentCaptor<FormApplication> saved = ArgumentCaptor.forClass(FormApplication.class);
        verify(repository).save(saved.capture());
        assertEquals(42L, saved.getValue().getUserId());
        assertEquals("PENDING", saved.getValue().getStatus());
        assertEquals("member@example.com", saved.getValue().getContact());
        assertNull(saved.getValue().getId());
        assertNotNull(saved.getValue().getSubmittedAt());
        assertEquals("PENDING", created.status());
    }

    @Test
    void createStoresTheTypeNameForLabelsOlderBuildsSend() {
        assertEquals("VENUE_USE",
                service.create(1L, new FormApplicationRequest("81234567", "Venue Use", "x")).applicationType());
        assertEquals("VENUE_USE",
                service.create(1L, new FormApplicationRequest("81234567", "场地使用申请", "x")).applicationType());
        assertEquals("FUNERAL",
                service.create(1L, new FormApplicationRequest("81234567", "丧葬申请", "x")).applicationType());
        assertEquals("SERVING",
                service.create(1L, new FormApplicationRequest("81234567", "serving", "x")).applicationType());
    }

    @Test
    void createKeepsATypeItDoesNotRecognise() {
        assertEquals("Baptism",
                service.create(1L, new FormApplicationRequest("81234567", " Baptism ", "x")).applicationType());
    }

    @Test
    void createRejectsMissingOrOverlongFields() {
        assertBadRequest(() -> service.create(1L, new FormApplicationRequest(" ", "VENUE_USE", "x")));
        assertBadRequest(() -> service.create(1L, new FormApplicationRequest("81234567", null, "x")));
        assertBadRequest(() -> service.create(1L,
                new FormApplicationRequest("81234567", "VENUE_USE", "x".repeat(256))));
        verify(repository, never()).save(any());
    }

    @Test
    void rowsFromBeforeStatusesReadAsPendingWithTheirLabelResolved() {
        FormApplication legacy = new FormApplication("old@example.com", "会员申请", "hello");
        legacy.setId(7L);
        when(repository.findById(7L)).thenReturn(Optional.of(legacy));

        FormApplicationDto dto = service.findById(7L);

        assertEquals("PENDING", dto.status());
        assertEquals("MEMBERSHIP", dto.applicationType());
    }

    @Test
    void updateStatusRecordsTheAdminAndTellsTheApplicant() {
        FormApplication application = owned(7L, 42L, "PENDING");
        when(repository.findById(7L)).thenReturn(Optional.of(application));

        FormApplicationDto updated = service.updateStatus(9L, 7L,
                new FormApplicationStatusUpdate("in_progress", " We will call you this week. "));

        assertEquals("IN_PROGRESS", updated.status());
        assertEquals("We will call you this week.", updated.adminNote());
        assertNotNull(updated.updatedAt());
        assertEquals(9L, application.getHandledBy());
        verify(pushNotificationService).notifyApplicationStatus(42L, 7L, FormApplicationStatus.IN_PROGRESS);
    }

    @Test
    void savingTheSameStatusAndReplyAgainSendsNoPush() {
        FormApplication application = owned(7L, 42L, "COMPLETED");
        application.setAdminNote("Done");
        when(repository.findById(7L)).thenReturn(Optional.of(application));

        service.updateStatus(9L, 7L, new FormApplicationStatusUpdate("COMPLETED", "Done"));

        verify(pushNotificationService, never()).notifyApplicationStatus(any(), any(), any());
        assertNull(application.getUpdatedAt());
    }

    @Test
    void updateStatusRejectsUnknownStatusOverlongReplyAndMissingApplication() {
        assertBadRequest(() -> service.updateStatus(9L, 7L, new FormApplicationStatusUpdate("APPROVED", null)));
        assertBadRequest(() -> service.updateStatus(9L, 7L,
                new FormApplicationStatusUpdate("COMPLETED", "x".repeat(501))));

        when(repository.findById(8L)).thenReturn(Optional.empty());
        ResponseStatusException missing = assertThrows(ResponseStatusException.class,
                () -> service.updateStatus(9L, 8L, new FormApplicationStatusUpdate("COMPLETED", null)));
        assertEquals(HttpStatus.NOT_FOUND, missing.getStatusCode());
        verify(repository, never()).save(any());
    }

    private static FormApplication owned(Long id, Long userId, String status) {
        FormApplication application = new FormApplication("member@example.com", "VENUE_USE", "Hall");
        application.setId(id);
        application.setUserId(userId);
        application.setStatus(status);
        return application;
    }

    private static void assertBadRequest(org.junit.jupiter.api.function.Executable call) {
        ResponseStatusException thrown = assertThrows(ResponseStatusException.class, call);
        assertEquals(HttpStatus.BAD_REQUEST, thrown.getStatusCode());
    }
}
