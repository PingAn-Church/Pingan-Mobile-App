package com.fyp.backend.controller;

import com.fyp.backend.dto.MessageDto;
import com.fyp.backend.service.ChatBrowseService;
import com.fyp.backend.service.UserService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/chat")
@PreAuthorize("hasRole('VERIFIED')")
@RequiredArgsConstructor
public class ChatBrowseController {
    private final ChatBrowseService browse;
    private final UserService users;

    private Long viewer(String auth) {
        Long id = users.getUserIdFromToken(auth);
        if (id == null) throw new ResponseStatusException(HttpStatus.UNAUTHORIZED);
        return id;
    }

    @ExceptionHandler(IllegalArgumentException.class)
    @ResponseStatus(HttpStatus.FORBIDDEN)
    void inaccessible() {}

    @GetMapping("/search")
    public Map<String, Object> search(@RequestHeader("Authorization") String auth,
            @RequestParam Long conversationId, @RequestParam String conversationType,
            @RequestParam(defaultValue = "") String q, @RequestParam(defaultValue = "") String sender,
            @RequestParam(defaultValue = "all") String kind,
            @RequestParam(defaultValue = "0") long start, @RequestParam(defaultValue = "253402300800000") long end,
            @RequestParam(defaultValue = "9223372036854775807") long before) {
        return browse.search(conversationId, conversationType, viewer(auth), q, sender, kind, start, end, before);
    }

    @GetMapping("/groups/{id}/labels")
    public Map<Long, String> labels(@RequestHeader("Authorization") String auth, @PathVariable Long id) {
        return browse.labels(id, viewer(auth));
    }

    @PutMapping("/groups/{id}/labels/{member}")
    public Map<Long, String> label(@RequestHeader("Authorization") String auth, @PathVariable Long id,
            @PathVariable Long member, @RequestBody Map<String, String> body) {
        return browse.setLabel(id, viewer(auth), member, body.get("label"));
    }

    @GetMapping("/unread")
    public ChatBrowseService.Unread unread(@RequestHeader("Authorization") String auth,
            @RequestParam Long conversationId, @RequestParam String conversationType) {
        return browse.unread(conversationId, conversationType, viewer(auth));
    }

    @PostMapping("/read-through")
    public long readThrough(@RequestHeader("Authorization") String auth, @RequestParam Long conversationId,
            @RequestParam String conversationType, @RequestParam Long through) {
        return browse.markThrough(conversationId, conversationType, viewer(auth), through);
    }

    @GetMapping("/context")
    public List<MessageDto> context(@RequestHeader("Authorization") String auth, @RequestParam Long conversationId,
            @RequestParam String conversationType, @RequestParam Long anchor) {
        return browse.context(conversationId, conversationType, viewer(auth), anchor);
    }
}
