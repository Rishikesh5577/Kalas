package com.kalas.hospitality.service;

import com.kalas.hospitality.domain.OutboxEvent;
import com.kalas.hospitality.repository.OutboxEventRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicLong;

@Service
public class OutboxService {
    private final OutboxEventRepository outboxRepo;
    private final SimpMessagingTemplate messagingTemplate;
    private final String nodeMode;
    private final AtomicLong sequence = new AtomicLong(System.currentTimeMillis());

    public OutboxService(
            OutboxEventRepository outboxRepo,
            SimpMessagingTemplate messagingTemplate,
            @Value("${app.node-mode:CLOUD}") String nodeMode) {
        this.outboxRepo = outboxRepo;
        this.messagingTemplate = messagingTemplate;
        this.nodeMode = nodeMode;
    }

    public OutboxEvent recordAndBroadcast(
            String tenantId,
            String branchId,
            String aggregateType,
            String aggregateId,
            long aggregateVersion,
            String eventType,
            String topicCategory,
            Map<String, Object> payload) {
        OutboxEvent event = new OutboxEvent();
        event.setTenantId(tenantId);
        event.setBranchId(branchId);
        event.setDeviceId(nodeMode);
        event.setCommandId(UUID.randomUUID().toString());
        event.setAggregateType(aggregateType);
        event.setAggregateId(aggregateId);
        event.setAggregateVersion(aggregateVersion);
        event.setEventType(eventType);
        event.setOccurredAtDevice(Instant.now());
        event.setAcceptedAtEdge(Instant.now());
        event.setPayload(payload != null ? payload : Map.of());
        event.setSyncStatus("LOCAL_EDGE".equalsIgnoreCase(nodeMode) ? "PENDING" : "SYNCED");
        event.setSequenceNumber(sequence.incrementAndGet());
        OutboxEvent saved = outboxRepo.save(event);

        if (branchId != null && !branchId.isBlank() && topicCategory != null) {
            try {
                messagingTemplate.convertAndSend(
                        "/topic/branches/" + branchId + "/" + topicCategory,
                        Map.of(
                                "eventId", saved.getId(),
                                "eventType", eventType,
                                "aggregateType", aggregateType,
                                "aggregateId", aggregateId,
                                "branchId", branchId,
                                "occurredAt", saved.getAcceptedAtEdge().toString(),
                                "payload", saved.getPayload()
                        )
                );
            } catch (Exception ignored) {
                // WebSocket delivery is best-effort notification; durable state is already persisted
            }
        }
        return saved;
    }
}
