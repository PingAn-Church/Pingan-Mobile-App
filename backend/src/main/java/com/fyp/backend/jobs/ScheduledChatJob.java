package com.fyp.backend.jobs;

import com.fyp.backend.repository.ScheduledChatRepository;
import com.fyp.backend.service.ScheduledChatService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.PageRequest;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
@Slf4j
public class ScheduledChatJob {
    private final ScheduledChatRepository queue;
    private final ScheduledChatService service;

    @Scheduled(fixedDelay = 10000, initialDelay = 15000)
    public void sendDue() {
        for (Long id : queue.due(System.currentTimeMillis(), PageRequest.of(0, 50))) {
            try {
                service.dispatch(id);
            } catch (RuntimeException ex) {
                log.warn("Scheduled message {} failed ({})", id, ex.getClass().getSimpleName());
                service.failed(id);
            }
        }
    }

    @Scheduled(cron = "0 15 3 * * *")
    public void expire() {
        service.expireFailures();
    }
}
