package com.fyp.backend.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fyp.backend.dto.MessageDto;
import com.fyp.backend.model.ScheduledChat;
import com.fyp.backend.repository.ScheduledChatRepository;
import com.fyp.backend.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.Duration;
import java.util.List;
import java.util.Objects;

@Service
@Transactional
@RequiredArgsConstructor
public class ScheduledChatService {
    private final ChatService chat;
    private final UserRepository users;
    private final ScheduledChatRepository queue;
    private final ObjectMapper json;

    public record Draft(String content, List<Long> mentionedUserIds, boolean mentionsEveryone, Long replyToMessageId) {}
    public record Item(Long id, long dueAt, String content, boolean failed) {}

    private Draft decode(ScheduledChat row) {
        try {
            return json.readValue(row.getPayload(), Draft.class);
        } catch (JsonProcessingException ex) {
            throw new IllegalStateException("Unreadable scheduled message", ex);
        }
    }

    public List<Item> list(Long owner, Long conversation, String type) {
        chat.requireMember(conversation, type, owner);
        return queue.findByOwnerIdAndConversationIdOrderByDueAt(owner, conversation).stream()
                .map(s -> new Item(s.getId(), s.getDueAt(), decode(s).content(), s.isFailed())).toList();
    }

    public Item create(Long owner, Long conversation, String type, long dueAt, Draft draft) {
        chat.requireMember(conversation, type, owner);
        long now = System.currentTimeMillis();
        if (dueAt <= now || dueAt > now + Duration.ofDays(365).toMillis()
                || draft.content() == null || draft.content().isBlank() || draft.content().length() > 10000
                || (draft.mentionedUserIds() != null && (draft.mentionedUserIds().size() > 500
                    || draft.mentionedUserIds().stream().anyMatch(Objects::isNull)))) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        }
        ScheduledChat row = new ScheduledChat();
        row.setOwnerId(owner);
        row.setConversationId(conversation);
        row.setConversationType(type);
        row.setDueAt(dueAt);
        try {
            row.setPayload(json.writeValueAsString(draft));
        } catch (JsonProcessingException ex) {
            throw new IllegalArgumentException("Invalid scheduled message");
        }
        queue.save(row);
        return new Item(row.getId(), dueAt, draft.content(), false);
    }

    public void cancel(Long owner, Long id) {
        var row = queue.lock(id).filter(s -> owner.equals(s.getOwnerId()))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        queue.delete(row);
    }

    // The lock, ordinary message insert and queue removal share one transaction.
    // A second worker or cancellation waits and re-reads before it can act.
    public void dispatch(Long id) {
        var row = queue.lock(id).orElse(null);
        if (row == null || row.isFailed() || row.getDueAt() > System.currentTimeMillis()) return;
        var owner = users.findById(row.getOwnerId()).orElse(null);
        if (owner == null || !owner.isVerifiedUser() || !owner.isActive() || owner.isDeletedAccount()) {
            queue.delete(row);
            return;
        }
        Draft draft = decode(row);
        MessageDto message = new MessageDto();
        message.setType("text");
        message.setConversationId(row.getConversationId());
        message.setConversationType(row.getConversationType());
        message.setSenderId(row.getOwnerId());
        message.setContent(draft.content());
        message.setReplyToMessageId(draft.replyToMessageId());
        message.setMentionsEveryone(draft.mentionsEveryone());
        if (draft.mentionedUserIds() != null) message.setMentionedUserIds(draft.mentionedUserIds());
        chat.sendMessageAndBroadcast(message, row.getConversationType());
        queue.delete(row);
    }

    public void failed(Long id) {
        queue.lock(id).ifPresent(s -> s.setFailed(true));
    }

    public void expireFailures() {
        queue.deleteByFailedTrueAndDueAtLessThan(System.currentTimeMillis() - Duration.ofDays(7).toMillis());
    }
}
