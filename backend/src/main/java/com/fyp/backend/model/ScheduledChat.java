package com.fyp.backend.model;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

@Entity
@Table(name = "scheduled_chat")
@Getter @Setter
public class ScheduledChat {
    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    private Long ownerId;
    private Long conversationId;
    @Column(length = 16)
    private String conversationType;
    private long dueAt;
    @Column(columnDefinition = "text")
    private String payload;
    private boolean failed;
}
