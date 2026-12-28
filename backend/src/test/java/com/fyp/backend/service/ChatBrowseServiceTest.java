package com.fyp.backend.service;

import com.fyp.backend.model.GroupConversation;
import com.fyp.backend.model.Message;
import com.fyp.backend.model.User;
import com.fyp.backend.repository.MessageRepository;
import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Map;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class ChatBrowseServiceTest {
    private final ChatService chat = mock(ChatService.class);
    private final MessageRepository messages = mock(MessageRepository.class);
    private final ChatBrowseService browse = new ChatBrowseService(chat, messages);

    @Test void checkMembershipBeforeQueryingOrReturningAnotherChatsContext() {
        when(chat.requireMember(5L, "group", 2L)).thenThrow(IllegalArgumentException.class);
        assertThrows(IllegalArgumentException.class, () -> browse.context(5L, "group", 2L, 90L));
        assertThrows(IllegalArgumentException.class, () -> browse.search(5L, "group", 2L, "", "", "all", 0, 50, 100));
        assertThrows(IllegalArgumentException.class, () -> browse.unread(5L, "group", 2L));
        verifyNoInteractions(messages);
        var other = new GroupConversation();
        other.setId(6L);
        var anchor = new Message();
        anchor.setConversation(other);
        when(messages.findById(90L)).thenReturn(Optional.of(anchor));
        assertThrows(ResponseStatusException.class, () -> browse.context(5L, "group", 1L, 90L));
    }

    @Test void onlyGroupAdminsCanSetOrClearDisplayLabelsForMembers() {
        var group = new GroupConversation();
        var admin = new User();
        admin.setId(1L);
        var member = new User();
        member.setId(2L);
        group.setParticipants(List.of(admin, member));
        group.setAdmins(List.of(admin));
        when(chat.requireMember(eq(5L), eq("group"), anyLong())).thenReturn(group);
        assertThrows(ResponseStatusException.class, () -> browse.setLabel(5L, 2L, 2L, "Host"));
        assertThrows(ResponseStatusException.class, () -> browse.setLabel(5L, 1L, 3L, "Host"));
        assertEquals(Map.of(2L, "Host"), browse.setLabel(5L, 1L, 2L, "  Host  "));
        assertEquals(Map.of(), browse.setLabel(5L, 1L, 2L, ""));
        assertEquals(List.of(admin), group.getAdmins());
    }
}
