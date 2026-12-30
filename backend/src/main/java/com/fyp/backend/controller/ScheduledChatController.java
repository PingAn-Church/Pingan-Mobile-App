package com.fyp.backend.controller;

import com.fyp.backend.service.ScheduledChatService;
import com.fyp.backend.service.UserService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import java.util.List;

@RestController
@RequestMapping("/chat/scheduled")
@PreAuthorize("hasRole('VERIFIED')")
@RequiredArgsConstructor
public class ScheduledChatController {
    private final ScheduledChatService service;
    private final UserService users;

    private Long owner(String auth) {
        Long id = users.getUserIdFromToken(auth);
        if (id == null) throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);
        return id;
    }

    @GetMapping
    public List<ScheduledChatService.Item> list(@RequestHeader("Authorization") String auth,
            @RequestParam Long conversationId, @RequestParam String conversationType) {
        return service.list(owner(auth), conversationId, conversationType);
    }

    @PostMapping
    public ScheduledChatService.Item create(@RequestHeader("Authorization") String auth,
            @RequestParam Long conversationId, @RequestParam String conversationType,
            @RequestParam long dueAt, @RequestBody ScheduledChatService.Draft draft) {
        return service.create(owner(auth), conversationId, conversationType, dueAt, draft);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void cancel(@RequestHeader("Authorization") String auth, @PathVariable Long id) {
        service.cancel(owner(auth), id);
    }

    @ExceptionHandler(IllegalArgumentException.class)
    @ResponseStatus(HttpStatus.FORBIDDEN)
    void inaccessible() {}
}
