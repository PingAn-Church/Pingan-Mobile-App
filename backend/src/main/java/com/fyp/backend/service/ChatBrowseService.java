package com.fyp.backend.service;

import com.fyp.backend.dto.MessageDto;
import com.fyp.backend.model.Message;
import com.fyp.backend.model.GroupConversation;
import com.fyp.backend.repository.MessageRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.sql.Timestamp;
import java.util.*;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class ChatBrowseService {
    private final ChatService chat;
    private final MessageRepository messages;
    private static final int PAGE = 30;
    private static final Set<String> KINDS = Set.of("all", "text", "image", "voice", "links",
            "event", "poll", "notice", "mentions", "sticker");

    public Map<String, Object> search(Long chatId, String type, Long userId, String q, String sender,
            String kind, long start, long end, long before) {
        chat.requireMember(chatId, type, userId);
        if (!KINDS.contains(kind) || q.length() > 200 || sender.length() > 100 || start >= end
                || start < 0 || end > 253402300800000L) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid search filters");
        }
        List<Message> hits = messages.searchChat(chatId, userId, q.strip().toLowerCase(Locale.ROOT),
                sender.strip().toLowerCase(Locale.ROOT), kind, new Timestamp(start), new Timestamp(end),
                before, PageRequest.of(0, PAGE + 1));
        var rows = hits.subList(0, Math.min(PAGE, hits.size()));
        return Map.of("messages", chat.historyRows(rows, userId), "hasMore", hits.size() > PAGE);
    }

    public Map<Long, String> labels(Long chatId, Long viewer) {
        var group = (GroupConversation) chat.requireMember(chatId, "group", viewer);
        return Map.copyOf(group.getMemberLabels());
    }

    @Transactional
    public Map<Long, String> setLabel(Long chatId, Long viewer, Long userId, String value) {
        var group = (GroupConversation) chat.requireMember(chatId, "group", viewer);
        if (group.getAdmins().stream().noneMatch(u -> u.getId().equals(viewer))) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        }
        String label = value == null ? "" : value.strip();
        if (label.length() > 20 || label.chars().anyMatch(Character::isISOControl)
                || group.getParticipants().stream().noneMatch(u -> !u.isBot() && u.getId().equals(userId))) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        }
        if (label.isEmpty()) group.getMemberLabels().remove(userId);
        else group.getMemberLabels().put(userId, label);
        return Map.copyOf(group.getMemberLabels());
    }

    public record Unread(Long first, List<Long> mentions, long count) {}

    public Unread unread(Long chatId, String type, Long viewer) {
        chat.requireMember(chatId, type, viewer);
        return new Unread(messages.firstUnread(chatId, viewer),
                messages.unreadMentions(chatId, viewer, PageRequest.of(0, 100)), messages.countUnread(chatId, viewer));
    }

    @Transactional
    public long markThrough(Long chatId, String type, Long viewer, Long through) {
        return chat.markThrough(viewer, chatId, type, through);
    }

    // A separate window keeps the live tail and its paging cursor contiguous.
    public List<MessageDto> context(Long chatId, String type, Long userId, Long anchor) {
        chat.requireMember(chatId, type, userId);
        Message hit = messages.findById(anchor)
                .filter(m -> m.getConversation().getId().equals(chatId))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND));
        var limit = PageRequest.of(0, 15);
        List<Message> window = new ArrayList<>(messages.findByConversationIdAndIdLessThanOrderByIdDesc(chatId, anchor, limit));
        Collections.reverse(window);
        window.add(hit);
        window.addAll(messages.findByConversationIdAndIdGreaterThanOrderByIdAsc(chatId, anchor, limit));
        return chat.historyRows(window, userId);
    }
}
