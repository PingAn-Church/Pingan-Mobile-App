package com.fyp.backend.controller;

import java.util.LinkedHashMap;
import java.util.Map;

import org.springframework.data.domain.Page;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import com.fyp.backend.dto.FormApplicationDto;
import com.fyp.backend.dto.FormApplicationRequest;
import com.fyp.backend.dto.FormApplicationStatusUpdate;
import com.fyp.backend.service.FormApplicationService;
import com.fyp.backend.service.UserService;

@RestController
@RequestMapping("/api/applications")
public class FormApplicationController {

    private final FormApplicationService formApplicationService;
    private final UserService userService;

    public FormApplicationController(FormApplicationService formApplicationService, UserService userService) {
        this.formApplicationService = formApplicationService;
        this.userService = userService;
    }

    // Save an application (any authenticated user); it is filed under the caller.
    @PostMapping
    public ResponseEntity<FormApplicationDto> createApplication(
            @RequestHeader(value = "Authorization", required = false) String authorization,
            @RequestBody FormApplicationRequest application) {
        return ResponseEntity.ok(formApplicationService.create(currentUserId(authorization), application));
    }

    // The caller's own applications, newest first.
    @GetMapping("/mine")
    public ResponseEntity<Map<String, Object>> getMyApplications(
            @RequestHeader(value = "Authorization", required = false) String authorization,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(required = false) Long focusId) {
        return ResponseEntity.ok(paged(formApplicationService.findMine(currentUserId(authorization), page, size, focusId)));
    }

    // Get applications — personal data, admins only; paginated, newest-first.
    @PreAuthorize("hasRole('ADMIN')")
    @GetMapping
    public ResponseEntity<Map<String, Object>> getAllApplications(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(required = false) String status) {
        return ResponseEntity.ok(paged(formApplicationService.findAll(page, size, status)));
    }

    // Get a specific application by ID — admins only
    @PreAuthorize("hasRole('ADMIN')")
    @GetMapping("/{id}")
    public ResponseEntity<FormApplicationDto> getApplicationById(@PathVariable Long id) {
        return ResponseEntity.ok(formApplicationService.findById(id));
    }

    // Set the status and the reply the applicant sees — admins only. PUT rather
    // than PATCH because the CORS rules in WebConfig do not allow PATCH.
    @PreAuthorize("hasRole('ADMIN')")
    @PutMapping("/{id}/status")
    public ResponseEntity<FormApplicationDto> updateStatus(
            @RequestHeader(value = "Authorization", required = false) String authorization,
            @PathVariable Long id,
            @RequestBody FormApplicationStatusUpdate update) {
        return ResponseEntity.ok(formApplicationService.updateStatus(currentUserId(authorization), id, update));
    }

    private Long currentUserId(String authorization) {
        Long userId = userService.getUserIdFromToken(authorization);
        if (userId == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Not authenticated");
        }
        return userId;
    }

    private static Map<String, Object> paged(Page<FormApplicationDto> result) {
        Map<String, Object> pagination = new LinkedHashMap<>();
        pagination.put("page", result.getNumber());
        pagination.put("size", result.getSize());
        pagination.put("totalCount", result.getTotalElements());
        pagination.put("hasMore", result.hasNext());

        Map<String, Object> body = new LinkedHashMap<>();
        body.put("success", true);
        body.put("data", result.getContent());
        body.put("pagination", pagination);
        return body;
    }
}
