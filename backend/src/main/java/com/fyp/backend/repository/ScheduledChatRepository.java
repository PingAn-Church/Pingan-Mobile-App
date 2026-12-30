package com.fyp.backend.repository;

import com.fyp.backend.model.ScheduledChat;
import jakarta.persistence.LockModeType;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.*;
import org.springframework.data.repository.query.Param;
import java.util.*;

public interface ScheduledChatRepository extends JpaRepository<ScheduledChat, Long> {
    List<ScheduledChat> findByOwnerIdAndConversationIdOrderByDueAt(Long owner, Long chat);
    void deleteByOwnerId(Long owner);
    void deleteByConversationId(Long chat);
    void deleteByConversationIdAndOwnerId(Long chat, Long owner);
    void deleteByFailedTrueAndDueAtLessThan(long before);

    @Query("select s.id from ScheduledChat s where s.failed = false and s.dueAt <= :now order by s.dueAt, s.id")
    List<Long> due(@Param("now") long now, Pageable page);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select s from ScheduledChat s where s.id = :id")
    Optional<ScheduledChat> lock(@Param("id") Long id);
}
