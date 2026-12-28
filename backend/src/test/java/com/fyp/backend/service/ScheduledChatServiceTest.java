package com.fyp.backend.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fyp.backend.dto.MessageDto;
import com.fyp.backend.model.ScheduledChat;
import com.fyp.backend.model.User;
import com.fyp.backend.repository.ScheduledChatRepository;
import com.fyp.backend.repository.UserRepository;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Optional;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class ScheduledChatServiceTest {
    private final ScheduledChatRepository queue = mock(ScheduledChatRepository.class);
    private final UserRepository users = mock(UserRepository.class);
    private final ChatService chat = mock(ChatService.class);
    private final ScheduledChatService service = new ScheduledChatService(chat, users, queue, new ObjectMapper());
    private final ScheduledChatService.Draft draft = new ScheduledChatService.Draft("Hi", List.of(8L), false, 9L);

    @Test void holdsUntilDueAndDispatchesAsOwner() {
        var capture = ArgumentCaptor.forClass(ScheduledChat.class);
        service.create(2L, 3L, "group", System.currentTimeMillis() + 60000, draft);
        verify(queue).save(capture.capture());
        var row = capture.getValue();
        when(queue.lock(1L)).thenReturn(Optional.of(row));
        service.dispatch(1L);
        verifyNoInteractions(users);
        assertThrows(ResponseStatusException.class, () -> service.cancel(4L, 1L));
        verify(queue, never()).delete(row);
        row.setDueAt(1);
        User owner = new User();
        owner.setActive(true);
        owner.setVerifiedUser(true);
        when(users.findById(2L)).thenReturn(Optional.of(owner));
        service.dispatch(1L);
        var sent = ArgumentCaptor.forClass(MessageDto.class);
        verify(chat).sendMessageAndBroadcast(sent.capture(), eq("group"));
        assertEquals(2L, sent.getValue().getSenderId());
        assertEquals(9L, sent.getValue().getReplyToMessageId());
        assertEquals(List.of(8L), sent.getValue().getMentionedUserIds());
        verify(queue).delete(row);
    }

    @Test void rejectsPastAndDoesNotSendForRemovedAccounts() {
        assertThrows(ResponseStatusException.class, () -> service.create(2L, 3L, "group", 42L, draft));
        var row = new ScheduledChat();
        row.setOwnerId(2L);
        when(queue.lock(1L)).thenReturn(Optional.of(row));
        service.dispatch(1L);
        verify(queue).delete(row);
        verify(chat, never()).sendMessageAndBroadcast(any(), any());
    }
}
