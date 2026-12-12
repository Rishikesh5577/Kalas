package com.kalas.hospitality;

import com.kalas.hospitality.common.ApiException;
import com.kalas.hospitality.domain.Branch;
import com.kalas.hospitality.domain.DiningTable;
import com.kalas.hospitality.domain.Order;
import com.kalas.hospitality.domain.Tenant;
import com.kalas.hospitality.repository.BranchRepository;
import com.kalas.hospitality.repository.DiningTableRepository;
import com.kalas.hospitality.repository.FloorSectionRepository;
import com.kalas.hospitality.repository.OrderRepository;
import com.kalas.hospitality.repository.TenantRepository;
import com.kalas.hospitality.service.OutboxService;
import com.kalas.hospitality.service.TableSeatService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class TableSeatServiceTest {
    @Mock private DiningTableRepository tableRepo;
    @Mock private OrderRepository orderRepo;
    @Mock private FloorSectionRepository sectionRepo;
    @Mock private TenantRepository tenantRepo;
    @Mock private BranchRepository branchRepo;
    @Mock private OutboxService outboxService;

    private TableSeatService seatService;
    private DiningTable tableT3;

    @BeforeEach
    void setUp() {
        seatService = new TableSeatService(tableRepo, orderRepo, sectionRepo, tenantRepo, branchRepo, outboxService);
        tableT3 = new DiningTable();
        tableT3.setId("tbl-3");
        tableT3.setTenantId("ten-1");
        tableT3.setBranchId("br-1");
        tableT3.setTableNumber("T3");
        tableT3.setCapacity(6);
        tableT3.setStatus("AVAILABLE");
    }

    @Test
    void formatsChairLabelsAndValidatesRange() {
        assertEquals(List.of(1, 3), seatService.normalizeAndValidateChairs(tableT3, List.of(3, 1, 3)));
        assertEquals("T3 (C1, C3)", seatService.formatTableNumber(tableT3, List.of(1, 3)));
        assertEquals("T3", seatService.formatTableNumber(tableT3, List.of()));

        ApiException ex = assertThrows(ApiException.class,
                () -> seatService.normalizeAndValidateChairs(tableT3, List.of(7)));
        assertEquals("INVALID_CHAIR_SELECTION", ex.getCode());
    }

    @Test
    void allowsDifferentChairsOnSameTableButRejectsOverlapsAndFullTable() {
        Order chair1Order = new Order();
        chair1Order.setId("ord-1");
        chair1Order.setChairNumbers(List.of(1));
        chair1Order.setStatus("IN_KITCHEN");

        when(orderRepo.findByTenantIdAndBranchIdAndTableIdAndStatusNotIn(
                eq("ten-1"), eq("br-1"), eq("tbl-3"), eq(TableSeatService.INACTIVE_ORDER_STATUSES)))
                .thenReturn(List.of(chair1Order));

        assertDoesNotThrow(() -> seatService.validateChairAvailability(tableT3, List.of(2, 3), null, null, false));

        ApiException overlap = assertThrows(ApiException.class,
                () -> seatService.validateChairAvailability(tableT3, List.of(1, 2), null, null, false));
        assertEquals("CHAIRS_ALREADY_OCCUPIED", overlap.getCode());

        ApiException fullReq = assertThrows(ApiException.class,
                () -> seatService.validateChairAvailability(tableT3, List.of(), null, null, false));
        assertEquals("TABLE_PARTIALLY_OCCUPIED", fullReq.getCode());
    }

    @Test
    void keepsTableOccupiedWhileRemainingChairOrderExistsThenReleasesWhenIdle() {
        Order chair2And3 = new Order();
        chair2And3.setId("ord-2");
        chair2And3.setChairNumbers(List.of(2, 3));
        chair2And3.setStatus("IN_KITCHEN");

        when(tableRepo.save(any(DiningTable.class))).thenAnswer(inv -> inv.getArgument(0));
        when(orderRepo.findByTenantIdAndBranchIdAndTableIdAndStatusNotIn(
                eq("ten-1"), eq("br-1"), eq("tbl-3"), eq(TableSeatService.INACTIVE_ORDER_STATUSES)))
                .thenReturn(List.of(chair2And3))
                .thenReturn(List.of());

        DiningTable stillBusy = seatService.syncTableOccupancy("ten-1", tableT3, false);
        assertEquals("OCCUPIED", stillBusy.getStatus());
        assertEquals(2, stillBusy.getGuestCount());
        assertEquals("ord-2", stillBusy.getActiveOrderId());

        DiningTable freed = seatService.syncTableOccupancy("ten-1", stillBusy, false);
        assertEquals("AVAILABLE", freed.getStatus());
        assertNull(freed.getActiveOrderId());
        assertNull(freed.getGuestCount());
    }

    @Test
    void allowsCustomerFullTableBookingAndBlocksDoubleReservation() {
        Tenant tenant = new Tenant();
        tenant.setId("ten-1");
        tenant.setStatus("ACTIVE");
        Branch branch = new Branch();
        branch.setId("br-1");
        branch.setTenantId("ten-1");

        when(tenantRepo.findById("ten-1")).thenReturn(Optional.of(tenant));
        when(branchRepo.findByIdAndTenantId("br-1", "ten-1")).thenReturn(Optional.of(branch));
        when(tableRepo.findByIdAndTenantId("tbl-3", "ten-1")).thenReturn(Optional.of(tableT3));
        when(tableRepo.save(any(DiningTable.class))).thenAnswer(inv -> inv.getArgument(0));
        when(orderRepo.findByTenantIdAndBranchIdAndTableIdAndStatusNotIn(
                eq("ten-1"), eq("br-1"), eq("tbl-3"), eq(TableSeatService.INACTIVE_ORDER_STATUSES)))
                .thenReturn(List.of());

        DiningTable reserved = seatService.bookFullTableForCustomer(
                "ten-1", "br-1", "tbl-3", "Asha", "9876543210", "20:30", 4, null);
        assertEquals("RESERVED", reserved.getStatus());
        assertEquals("Asha", reserved.getReservationName());
        assertEquals(4, reserved.getGuestCount());

        ApiException secondBooking = assertThrows(ApiException.class, () -> seatService.bookFullTableForCustomer(
                "ten-1", "br-1", "tbl-3", "Rohan", "9111111111", "21:00", 2, null));
        assertEquals("TABLE_NOT_AVAILABLE", secondBooking.getCode());
    }
}
