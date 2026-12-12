package com.kalas.hospitality.service;

import com.kalas.hospitality.common.ApiException;
import com.kalas.hospitality.domain.Branch;
import com.kalas.hospitality.domain.DiningTable;
import com.kalas.hospitality.domain.FloorSection;
import com.kalas.hospitality.domain.Order;
import com.kalas.hospitality.domain.Tenant;
import com.kalas.hospitality.repository.BranchRepository;
import com.kalas.hospitality.repository.DiningTableRepository;
import com.kalas.hospitality.repository.FloorSectionRepository;
import com.kalas.hospitality.repository.OrderRepository;
import com.kalas.hospitality.repository.TenantRepository;
import com.kalas.hospitality.security.TenantPrincipal;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.*;
import java.util.stream.Collectors;

/**
 * Coordinates table/chair seat validation, shared-table occupancy syncing,
 * and customer table bookings across POS, Waiter, and Customer channels.
 */
@Service
public class TableSeatService {
    public static final List<String> INACTIVE_ORDER_STATUSES = List.of("PAID", "CANCELLED", "HOLD");

    private final DiningTableRepository tableRepo;
    private final OrderRepository orderRepo;
    private final FloorSectionRepository sectionRepo;
    private final TenantRepository tenantRepo;
    private final BranchRepository branchRepo;
    private final OutboxService outboxService;

    public TableSeatService(
            DiningTableRepository tableRepo,
            OrderRepository orderRepo,
            FloorSectionRepository sectionRepo,
            TenantRepository tenantRepo,
            BranchRepository branchRepo,
            OutboxService outboxService) {
        this.tableRepo = tableRepo;
        this.orderRepo = orderRepo;
        this.sectionRepo = sectionRepo;
        this.tenantRepo = tenantRepo;
        this.branchRepo = branchRepo;
        this.outboxService = outboxService;
    }

    public List<Integer> normalizeAndValidateChairs(DiningTable table, List<Integer> requested) {
        if (requested == null || requested.isEmpty()) {
            return List.of();
        }
        int capacity = Math.max(1, table.getCapacity());
        List<Integer> clean = requested.stream()
                .filter(Objects::nonNull)
                .distinct()
                .sorted()
                .toList();
        for (int chair : clean) {
            if (chair < 1 || chair > capacity) {
                throw ApiException.badRequest(
                        "INVALID_CHAIR_SELECTION",
                        "Chair numbers for Table " + table.getTableNumber() + " must be between 1 and " + capacity + "."
                );
            }
        }
        return clean;
    }

    public String formatChairs(List<Integer> chairs) {
        if (chairs == null || chairs.isEmpty()) return "";
        return chairs.stream().map(c -> "C" + c).collect(Collectors.joining(", "));
    }

    public String formatTableNumber(DiningTable table, List<Integer> chairs) {
        if (table == null) return "NA";
        if (chairs == null || chairs.isEmpty()) {
            return table.getTableNumber();
        }
        return table.getTableNumber() + " (" + formatChairs(chairs) + ")";
    }

    public List<Order> getActiveOrdersOnTable(String tenantId, String branchId, String tableId) {
        if (tableId == null || tableId.isBlank()) return List.of();
        return orderRepo.findByTenantIdAndBranchIdAndTableIdAndStatusNotIn(
                tenantId, branchId, tableId, INACTIVE_ORDER_STATUSES
        );
    }

    public void validateChairAvailability(
            DiningTable table,
            List<Integer> requestedChairs,
            String excludeOrderId,
            TenantPrincipal customerActor,
            boolean enforceReservationCheck) {
        List<Order> activeOrders = getActiveOrdersOnTable(table.getTenantId(), table.getBranchId(), table.getId())
                .stream()
                .filter(o -> excludeOrderId == null || !excludeOrderId.equals(o.getId()))
                .toList();

        if (enforceReservationCheck && activeOrders.isEmpty() && "RESERVED".equals(table.getStatus())) {
            boolean ownsBooking = customerActor != null
                    && table.getReservedByCustomerId() != null
                    && table.getReservedByCustomerId().equals(customerActor.userId());
            if (!ownsBooking) {
                throw ApiException.conflict("TABLE_RESERVED", "Table " + table.getTableNumber() + " is currently reserved.");
            }
        }

        if (activeOrders.isEmpty()) {
            return;
        }

        for (Order existing : activeOrders) {
            List<Integer> existingChairs = existing.getChairNumbers();
            if (existingChairs == null || existingChairs.isEmpty()) {
                throw ApiException.conflict(
                        "TABLE_OCCUPIED",
                        "Table " + table.getTableNumber() + " is already occupied as a full table."
                );
            }
        }

        if (requestedChairs == null || requestedChairs.isEmpty()) {
            throw ApiException.conflict(
                    "TABLE_PARTIALLY_OCCUPIED",
                    "Some chairs on Table " + table.getTableNumber() + " already have active orders. Please select free chair(s) instead."
            );
        }

        Set<Integer> occupiedSet = new TreeSet<>();
        for (Order existing : activeOrders) {
            if (existing.getChairNumbers() != null) {
                occupiedSet.addAll(existing.getChairNumbers());
            }
        }
        List<Integer> conflicts = requestedChairs.stream().filter(occupiedSet::contains).toList();
        if (!conflicts.isEmpty()) {
            throw ApiException.conflict(
                    "CHAIRS_ALREADY_OCCUPIED",
                    "Chair(s) " + formatChairs(conflicts) + " on Table " + table.getTableNumber() + " already have an active order."
            );
        }
    }

    public DiningTable syncTableOccupancy(String tenantId, DiningTable table, boolean markPaidIfIdle) {
        List<Order> remaining = getActiveOrdersOnTable(tenantId, table.getBranchId(), table.getId());
        if (remaining.isEmpty()) {
            if (markPaidIfIdle) {
                table.setStatus("PAID");
                table.setActiveOrderId(null);
            } else if (!"RESERVED".equals(table.getStatus())) {
                table.setStatus("AVAILABLE");
                table.setActiveOrderId(null);
                table.setOccupiedSince(null);
                table.setGuestCount(null);
            }
        } else {
            int capacity = Math.max(1, table.getCapacity());
            boolean hasFullTableOrder = remaining.stream()
                    .anyMatch(o -> o.getChairNumbers() == null || o.getChairNumbers().isEmpty());
            int occupiedSeats;
            if (hasFullTableOrder) {
                occupiedSeats = capacity;
            } else {
                Set<Integer> uniqueSeats = new HashSet<>();
                for (Order o : remaining) {
                    if (o.getChairNumbers() != null) uniqueSeats.addAll(o.getChairNumbers());
                }
                occupiedSeats = Math.min(capacity, uniqueSeats.size());
            }
            table.setActiveOrderId(remaining.getFirst().getId());
            table.setGuestCount(occupiedSeats);
            table.setReservationName(null);
            table.setReservationPhone(null);
            table.setReservationTime(null);
            table.setReservedByCustomerId(null);
            if (table.getOccupiedSince() == null) {
                table.setOccupiedSince(Instant.now());
            }
            boolean allBillRequested = remaining.stream()
                    .allMatch(o -> "BILL_REQUESTED".equals(o.getStatus()) || "BILLED".equals(o.getStatus()));
            table.setStatus(allBillRequested ? "BILL_REQUESTED" : "OCCUPIED");
        }
        table.touch();
        return tableRepo.save(table);
    }

    public Map<String, Object> getPublicTableAvailability(String slug, String branchId) {
        Tenant tenant = tenantRepo.findBySlug(slug)
                .orElseThrow(() -> ApiException.notFound("RESTAURANT_NOT_FOUND", "Restaurant not found."));
        List<Branch> branches = branchRepo.findByTenantId(tenant.getId());
        if (branches.isEmpty()) {
            return Map.of("sections", List.of(), "tables", List.of());
        }
        Branch selected = branchId != null && !branchId.isBlank()
                ? branches.stream().filter(b -> b.getId().equals(branchId)).findFirst().orElse(branches.getFirst())
                : branches.getFirst();

        List<FloorSection> sections = sectionRepo.findByTenantIdAndBranchId(tenant.getId(), selected.getId());
        List<DiningTable> tables = tableRepo.findByTenantIdAndBranchIdOrderByTableNumberAsc(tenant.getId(), selected.getId());
        List<Order> branchOrders = orderRepo.findByTenantIdAndBranchIdAndStatusInOrderByCreatedAtDesc(
                tenant.getId(),
                selected.getId(),
                List.of("DRAFT", "CONFIRMED", "IN_KITCHEN", "READY", "SERVED", "BILL_REQUESTED", "BILLED")
        );

        Map<String, List<Order>> ordersByTable = new HashMap<>();
        for (Order o : branchOrders) {
            if (o.getTableId() != null && !o.getTableId().isBlank()) {
                ordersByTable.computeIfAbsent(o.getTableId(), k -> new ArrayList<>()).add(o);
            }
        }

        List<Map<String, Object>> tableDtos = new ArrayList<>();
        for (DiningTable t : tables) {
            int cap = Math.max(1, t.getCapacity());
            List<Order> active = ordersByTable.getOrDefault(t.getId(), List.of());
            boolean fullOccupied = active.stream().anyMatch(o -> o.getChairNumbers() == null || o.getChairNumbers().isEmpty());
            Set<Integer> occupiedSet = new TreeSet<>();
            if (fullOccupied) {
                for (int i = 1; i <= cap; i++) occupiedSet.add(i);
            } else {
                for (Order o : active) {
                    if (o.getChairNumbers() != null) {
                        for (int c : o.getChairNumbers()) {
                            if (c >= 1 && c <= cap) occupiedSet.add(c);
                        }
                    }
                }
            }
            if ("RESERVED".equals(t.getStatus()) && active.isEmpty()) {
                fullOccupied = true;
            }
            List<Integer> freeChairs = new ArrayList<>();
            if (!"RESERVED".equals(t.getStatus()) || !active.isEmpty()) {
                for (int i = 1; i <= cap; i++) {
                    if (!occupiedSet.contains(i)) freeChairs.add(i);
                }
            }
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", t.getId());
            m.put("sectionId", t.getSectionId());
            m.put("sectionName", t.getSectionName());
            m.put("tableNumber", t.getTableNumber());
            m.put("capacity", cap);
            m.put("status", t.getStatus());
            m.put("reservationTime", t.getReservationTime());
            m.put("fullTableOccupied", fullOccupied);
            m.put("occupiedChairs", new ArrayList<>(occupiedSet));
            m.put("freeChairs", freeChairs);
            tableDtos.add(m);
        }

        return Map.of("sections", sections, "tables", tableDtos, "branchId", selected.getId());
    }

    public DiningTable bookFullTableForCustomer(
            String tenantId,
            String branchId,
            String tableId,
            String customerName,
            String customerPhone,
            String reservationTime,
            Integer guestCount,
            TenantPrincipal customer) {
        Tenant tenant = tenantRepo.findById(tenantId)
                .orElseThrow(() -> ApiException.notFound("TENANT_NOT_FOUND", "Restaurant not found."));
        if ("SUSPENDED".equals(tenant.getStatus())) {
            throw ApiException.forbidden("RESTAURANT_UNAVAILABLE", "Restaurant is currently unavailable.");
        }
        branchRepo.findByIdAndTenantId(branchId, tenantId)
                .orElseThrow(() -> ApiException.notFound("BRANCH_NOT_FOUND", "Branch not found."));
        DiningTable table = tableRepo.findByIdAndTenantId(tableId, tenantId)
                .orElseThrow(() -> ApiException.notFound("TABLE_NOT_FOUND", "Table not found."));
        if (!branchId.equals(table.getBranchId())) {
            throw ApiException.forbidden("BRANCH_MISMATCH", "Table does not belong to selected branch.");
        }

        List<Order> active = getActiveOrdersOnTable(tenantId, branchId, tableId);
        if (!active.isEmpty() || !"AVAILABLE".equals(table.getStatus())) {
            throw ApiException.conflict(
                    "TABLE_NOT_AVAILABLE",
                    "Table " + table.getTableNumber() + " is not free for full-table booking."
            );
        }

        String guestLabel = customer != null
                ? customer.fullName()
                : (customerName != null && !customerName.isBlank() ? customerName.trim() : "Guest Booking");
        if (customerPhone == null || customerPhone.isBlank()) {
            throw ApiException.badRequest("PHONE_REQUIRED", "Phone number is required to confirm table booking.");
        }

        int cap = Math.max(1, table.getCapacity());
        int pax = guestCount != null && guestCount > 0 ? Math.min(guestCount, cap) : cap;
        table.setStatus("RESERVED");
        table.setReservationName(guestLabel);
        table.setReservationPhone(customerPhone.trim());
        table.setReservationTime(reservationTime != null && !reservationTime.isBlank() ? reservationTime.trim() : "Walk-in / Immediate");
        table.setGuestCount(pax);
        table.setReservedByCustomerId(customer != null ? customer.userId() : null);
        table.touch();
        DiningTable saved = tableRepo.save(table);
        outboxService.recordAndBroadcast(
                tenantId,
                branchId,
                "TABLE",
                saved.getId(),
                1,
                "TableUpdated",
                "orders",
                Map.of("id", saved.getId(), "status", "RESERVED", "tableNumber", saved.getTableNumber())
        );
        return saved;
    }
}
