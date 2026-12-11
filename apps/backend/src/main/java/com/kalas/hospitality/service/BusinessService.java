package com.kalas.hospitality.service;

import com.kalas.hospitality.common.ApiException;
import com.kalas.hospitality.domain.*;
import com.kalas.hospitality.repository.*;
import com.kalas.hospitality.security.PermissionCatalog;
import com.kalas.hospitality.security.TenantPrincipal;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.*;

@Service
public class BusinessService {
    private final HotelSettingsRepository hotelRepo;
    private final BranchRepository branchRepo;
    private final MembershipRepository membershipRepo;
    private final UserAccountRepository userRepo;
    private final KitchenStationRepository stationRepo;
    private final OrderRepository orderRepo;
    private final DiningTableRepository tableRepo;
    private final InvoiceRepository invoiceRepo;
    private final PaymentRepository paymentRepo;
    private final RefundRecordRepository refundRepo;
    private final ExpenseRepository expenseRepo;
    private final IngredientRepository ingredientRepo;
    private final PurchaseOrderRepository poRepo;
    private final CashShiftRepository shiftRepo;
    private final AuditLogRepository auditRepo;
    private final KitchenTicketRepository ticketRepo;
    private final RefreshSessionRepository sessionRepo;
    private final PasswordEncoder passwordEncoder;
    private final AuditService auditService;

    public BusinessService(
            HotelSettingsRepository hotelRepo,
            BranchRepository branchRepo,
            MembershipRepository membershipRepo,
            UserAccountRepository userRepo,
            DiningTableRepository tableRepo,
            KitchenStationRepository stationRepo,
            OrderRepository orderRepo,
            InvoiceRepository invoiceRepo,
            PaymentRepository paymentRepo,
            RefundRecordRepository refundRepo,
            ExpenseRepository expenseRepo,
            IngredientRepository ingredientRepo,
            PurchaseOrderRepository poRepo,
            CashShiftRepository shiftRepo,
            AuditLogRepository auditRepo,
            KitchenTicketRepository ticketRepo,
            RefreshSessionRepository sessionRepo,
            PasswordEncoder passwordEncoder,
            AuditService auditService) {
        this.hotelRepo = hotelRepo;
        this.branchRepo = branchRepo;
        this.membershipRepo = membershipRepo;
        this.userRepo = userRepo;
        this.tableRepo = tableRepo;
        this.stationRepo = stationRepo;
        this.orderRepo = orderRepo;
        this.invoiceRepo = invoiceRepo;
        this.paymentRepo = paymentRepo;
        this.refundRepo = refundRepo;
        this.expenseRepo = expenseRepo;
        this.ingredientRepo = ingredientRepo;
        this.poRepo = poRepo;
        this.shiftRepo = shiftRepo;
        this.auditRepo = auditRepo;
        this.ticketRepo = ticketRepo;
        this.sessionRepo = sessionRepo;
        this.passwordEncoder = passwordEncoder;
        this.auditService = auditService;
    }

    public Map<String, Object> businessDashboard(String tenantId, String branchId) {
        List<Branch> branches = branchRepo.findByTenantId(tenantId);
        List<Order> orders = (branchId != null && !branchId.isBlank())
                ? orderRepo.findByTenantIdAndBranchIdOrderByCreatedAtDesc(tenantId, branchId)
                : orderRepo.findByTenantIdOrderByCreatedAtDesc(tenantId);
        List<DiningTable> tables = (branchId != null && !branchId.isBlank())
                ? tableRepo.findByTenantIdAndBranchIdOrderByTableNumberAsc(tenantId, branchId)
                : branches.stream().flatMap(b -> tableRepo.findByTenantIdAndBranchIdOrderByTableNumberAsc(tenantId, b.getId()).stream()).toList();
        List<KitchenTicket> tickets = (branchId != null && !branchId.isBlank())
                ? ticketRepo.findByTenantIdAndBranchIdOrderByCreatedAtAsc(tenantId, branchId)
                : branches.stream().flatMap(b -> ticketRepo.findByTenantIdAndBranchIdOrderByCreatedAtAsc(tenantId, b.getId()).stream()).toList();

        long grossSalesMinor = orders.stream()
                .filter(o -> !List.of("CANCELLED", "DRAFT", "HOLD").contains(o.getStatus()))
                .mapToLong(o -> o.getTotals().getSubtotalMinor())
                .sum();
        long netSalesMinor = orders.stream()
                .filter(o -> !List.of("CANCELLED", "DRAFT", "HOLD").contains(o.getStatus()))
                .mapToLong(o -> o.getTotals().getSubtotalMinor() - o.getTotals().getDiscountMinor())
                .sum();
        long taxCollectedMinor = orders.stream()
                .filter(o -> !List.of("CANCELLED", "DRAFT", "HOLD").contains(o.getStatus()))
                .mapToLong(o -> o.getTotals().getTaxMinor())
                .sum();
        long activeOrders = orders.stream()
                .filter(o -> !List.of("PAID", "CANCELLED", "DRAFT", "HOLD").contains(o.getStatus()))
                .count();
        long cancelledOrders = orders.stream().filter(o -> "CANCELLED".equals(o.getStatus())).count();
        long occupiedTables = tables.stream().filter(t -> !"AVAILABLE".equals(t.getStatus())).count();
        long kitchenBacklog = tickets.stream().filter(t -> List.of("PENDING", "IN_PROGRESS").contains(t.getStatus())).count();

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("branchCount", branches.size());
        result.put("totalOrders", orders.size());
        result.put("activeOrders", activeOrders);
        result.put("cancelledOrders", cancelledOrders);
        result.put("occupiedTables", occupiedTables);
        result.put("totalTables", tables.size());
        result.put("kitchenBacklog", kitchenBacklog);
        result.put("grossSalesMinor", grossSalesMinor);
        result.put("netSalesMinor", netSalesMinor);
        result.put("taxCollectedMinor", taxCollectedMinor);
        result.put("currency", "INR");
        return result;
    }

    public HotelSettings getSettings(String tenantId) {
        return hotelRepo.findByTenantId(tenantId)
                .orElseThrow(() -> ApiException.notFound("SETTINGS_NOT_FOUND", "Business settings not found."));
    }

    public HotelSettings updateSettings(TenantPrincipal actor, HotelSettings patch) {
        HotelSettings s = getSettings(actor.tenantId());
        Map<String, Object> oldVal = Map.of(
                "defaultTaxRateBps", s.getDefaultTaxRateBps(),
                "serviceChargeBps", s.getServiceChargeBps(),
                "invoicePrefix", s.getInvoicePrefix()
        );
        if (patch.getBusinessName() != null) s.setBusinessName(patch.getBusinessName());
        if (patch.getLegalName() != null) s.setLegalName(patch.getLegalName());
        if (patch.getTaxId() != null) s.setTaxId(patch.getTaxId());
        if (patch.getCurrency() != null) s.setCurrency(patch.getCurrency());
        if (patch.getTimezone() != null) s.setTimezone(patch.getTimezone());
        if (patch.getDefaultTaxRateBps() >= 0) s.setDefaultTaxRateBps(patch.getDefaultTaxRateBps());
        if (patch.getServiceChargeBps() >= 0) s.setServiceChargeBps(patch.getServiceChargeBps());
        if (patch.getReceiptHeader() != null) s.setReceiptHeader(patch.getReceiptHeader());
        if (patch.getReceiptFooter() != null) s.setReceiptFooter(patch.getReceiptFooter());
        if (patch.getInvoicePrefix() != null) s.setInvoicePrefix(patch.getInvoicePrefix());
        if (patch.getMaxManagerDiscountPercent() >= 0) s.setMaxManagerDiscountPercent(patch.getMaxManagerDiscountPercent());
        if (patch.getMaxManagerRefundMinor() >= 0) s.setMaxManagerRefundMinor(patch.getMaxManagerRefundMinor());
        s.touch();
        HotelSettings saved = hotelRepo.save(s);

        auditService.record(actor, actor.tenantId(), null, "BUSINESS_SETTINGS_UPDATED", "HotelSettings", saved.getId(),
                "Tax/invoice/approval settings updated", oldVal,
                Map.of("defaultTaxRateBps", saved.getDefaultTaxRateBps(), "serviceChargeBps", saved.getServiceChargeBps(), "invoicePrefix", saved.getInvoicePrefix()));
        return saved;
    }

    public List<Branch> listBranches(String tenantId) {
        return branchRepo.findByTenantId(tenantId);
    }

    public Branch createBranch(TenantPrincipal actor, Branch req) {
        req.setId(UUID.randomUUID().toString());
        req.setTenantId(actor.tenantId());
        req.setCreatedAt(Instant.now());
        req.setUpdatedAt(Instant.now());
        Branch saved = branchRepo.save(req);

        // Seed default stations for new branch
        for (String st : saved.getKitchenStations()) {
            KitchenStation ks = new KitchenStation();
            ks.setTenantId(actor.tenantId());
            ks.setBranchId(saved.getId());
            ks.setCode(st);
            ks.setName(st.replace('_', ' '));
            ks.setTargetPrepMinutes(15);
            stationRepo.save(ks);
        }

        auditService.record(actor, actor.tenantId(), saved.getId(), "BRANCH_CREATED", "Branch", saved.getId(), "New branch created", null, saved.getName());
        return saved;
    }

    public Branch updateBranch(TenantPrincipal actor, String branchId, Branch patch) {
        Branch b = branchRepo.findByIdAndTenantId(branchId, actor.tenantId())
                .orElseThrow(() -> ApiException.notFound("BRANCH_NOT_FOUND", "Branch not found."));
        if (patch.getName() != null) b.setName(patch.getName());
        if (patch.getAddress() != null) b.setAddress(patch.getAddress());
        if (patch.getPhone() != null) b.setPhone(patch.getPhone());
        if (patch.getBusinessHours() != null) b.setBusinessHours(patch.getBusinessHours());
        if (patch.getStatus() != null) b.setStatus(patch.getStatus());
        b.setTaxRateBps(patch.getTaxRateBps());
        b.setServiceChargeBps(patch.getServiceChargeBps());
        b.setOnlineOrderingEnabled(patch.isOnlineOrderingEnabled());
        b.setDeliveryEnabled(patch.isDeliveryEnabled());
        b.setPickupEnabled(patch.isPickupEnabled());
        b.touch();
        Branch saved = branchRepo.save(b);
        auditService.record(actor, actor.tenantId(), branchId, "BRANCH_UPDATED", "Branch", branchId, "Branch configuration updated", null, saved.getName());
        return saved;
    }

    public List<Map<String, Object>> listStaff(String tenantId, String branchFilter) {
        List<Membership> memberships = membershipRepo.findByTenantId(tenantId);
        List<Map<String, Object>> result = new ArrayList<>();
        for (Membership m : memberships) {
            if (PermissionCatalog.CUSTOMER.equals(m.getRole())) continue;
            if (branchFilter != null && !branchFilter.isBlank()
                    && m.getBranchIds() != null && !m.getBranchIds().isEmpty()
                    && !m.getBranchIds().contains(branchFilter)) {
                continue;
            }
            UserAccount user = userRepo.findById(m.getUserId()).orElse(null);
            if (user == null) continue;
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("id", m.getId());
            item.put("userId", user.getId());
            item.put("email", user.getEmailNormalized());
            item.put("fullName", user.getFullName());
            item.put("phone", user.getPhone());
            item.put("role", m.getRole());
            item.put("branchIds", m.getBranchIds());
            item.put("permissions", (m.getPermissions() == null || m.getPermissions().isEmpty())
                    ? PermissionCatalog.defaultPermissionsForRole(m.getRole()) : m.getPermissions());
            item.put("maxDiscountPercent", m.getMaxDiscountPercent());
            item.put("maxRefundMinor", m.getMaxRefundMinor());
            item.put("status", m.getStatus());
            item.put("onDuty", m.isOnDuty());
            result.add(item);
        }
        return result;
    }

    public record InviteStaffRequest(
            String fullName,
            String email,
            String phone,
            String role,
            String password,
            List<String> branchIds,
            int maxDiscountPercent,
            long maxRefundMinor) {}

    public Map<String, Object> inviteStaff(TenantPrincipal actor, InviteStaffRequest req) {
        String email = req.email().trim().toLowerCase();
        String rawPassword = (req.password() != null && !req.password().isBlank())
                ? req.password().trim()
                : "Password123!";
        if (rawPassword.length() < 6) {
            throw ApiException.badRequest("WEAK_PASSWORD", "Password must be at least 6 characters.");
        }
        UserAccount user = userRepo.findByEmailNormalized(email).orElse(null);
        if (user == null) {
            user = new UserAccount();
            user.setEmailNormalized(email);
            user.setFullName(req.fullName());
            user.setPhone(req.phone());
            user.setPasswordHash(passwordEncoder.encode(rawPassword));
            user = userRepo.save(user);
        }
        if (membershipRepo.findByUserIdAndTenantId(user.getId(), actor.tenantId()).isPresent()) {
            throw ApiException.conflict("STAFF_EXISTS", "User already has membership in this tenant.");
        }
        List<String> requestedBranches = req.branchIds() != null ? req.branchIds() : List.of();
        for (String bid : requestedBranches) {
            branchRepo.findByIdAndTenantId(bid, actor.tenantId())
                    .orElseThrow(() -> ApiException.forbidden("BRANCH_MISMATCH", "Branch does not belong to this hotel."));
        }
        Membership m = new Membership();
        m.setUserId(user.getId());
        m.setTenantId(actor.tenantId());
        m.setBranchIds(requestedBranches);
        if (!requestedBranches.isEmpty()) {
            m.setDefaultBranchId(requestedBranches.getFirst());
        }
        m.setRole(req.role());
        m.setPermissions(PermissionCatalog.defaultPermissionsForRole(req.role()));
        m.setMaxDiscountPercent(req.maxDiscountPercent());
        m.setMaxRefundMinor(req.maxRefundMinor());
        m = membershipRepo.save(m);

        auditService.record(actor, actor.tenantId(), m.getDefaultBranchId(), "STAFF_INVITED", "Membership", m.getId(),
                "Role " + req.role(), null, email);
        return Map.of("id", m.getId(), "userId", user.getId(), "email", email, "fullName", user.getFullName(), "role", m.getRole(), "status", m.getStatus(), "branchIds", m.getBranchIds());
    }

    public void updateStaffMembership(
            TenantPrincipal actor,
            String membershipId,
            String status,
            Boolean onDuty,
            Integer maxDiscountPercent,
            String role,
            List<String> branchIds) {
        Membership m = membershipRepo.findByIdAndTenantId(membershipId, actor.tenantId())
                .orElseThrow(() -> ApiException.notFound("STAFF_NOT_FOUND", "Staff membership not found."));
        if (status != null) {
            m.setStatus(status);
            if ("DEACTIVATED".equals(status)) {
                sessionRepo.findByUserId(m.getUserId()).forEach(s -> {
                    s.setRevoked(true);
                    sessionRepo.save(s);
                });
            }
        }
        if (onDuty != null) m.setOnDuty(onDuty);
        if (maxDiscountPercent != null) m.setMaxDiscountPercent(maxDiscountPercent);
        if (role != null && !role.isBlank()) {
            List<String> allowedRoles = List.of(
                    PermissionCatalog.HOTEL_ADMIN,
                    PermissionCatalog.HOTEL_MANAGER,
                    PermissionCatalog.CASHIER,
                    PermissionCatalog.WAITER,
                    PermissionCatalog.KITCHEN_STAFF
            );
            if (!allowedRoles.contains(role)) {
                throw ApiException.badRequest("INVALID_ROLE", "Unsupported staff role: " + role);
            }
            m.setRole(role);
            m.setPermissions(PermissionCatalog.defaultPermissionsForRole(role));
        }
        if (branchIds != null) {
            List<String> validBranchIds = branchRepo.findByTenantId(actor.tenantId()).stream()
                    .map(Branch::getId)
                    .toList();
            for (String bid : branchIds) {
                if (!validBranchIds.contains(bid)) {
                    throw ApiException.forbidden("BRANCH_ACCESS_DENIED", "Branch does not belong to this hotel.");
                }
            }
            m.setBranchIds(branchIds);
            if (!branchIds.isEmpty() && (m.getDefaultBranchId() == null || !branchIds.contains(m.getDefaultBranchId()))) {
                m.setDefaultBranchId(branchIds.getFirst());
            } else if (branchIds.isEmpty()) {
                m.setDefaultBranchId(null);
            }
        }
        m.setUpdatedAt(Instant.now());
        membershipRepo.save(m);
        auditService.record(actor, actor.tenantId(), m.getDefaultBranchId(), "STAFF_UPDATED", "Membership", membershipId,
                "Staff membership updated", null, Map.of("status", m.getStatus(), "onDuty", m.isOnDuty(), "role", m.getRole()));
    }

    public Map<String, Object> resetStaffPassword(TenantPrincipal actor, String membershipId, String newPassword) {
        if (newPassword == null || newPassword.trim().length() < 6) {
            throw ApiException.badRequest("INVALID_PASSWORD", "New password must be at least 6 characters.");
        }
        Membership m = membershipRepo.findByIdAndTenantId(membershipId, actor.tenantId())
                .orElseThrow(() -> ApiException.notFound("STAFF_NOT_FOUND", "Staff membership not found."));
        UserAccount u = userRepo.findById(m.getUserId())
                .orElseThrow(() -> ApiException.notFound("USER_NOT_FOUND", "Staff user account not found."));
        u.setPasswordHash(passwordEncoder.encode(newPassword.trim()));
        u.setUpdatedAt(Instant.now());
        userRepo.save(u);
        sessionRepo.findByUserId(u.getId()).forEach(s -> {
            s.setRevoked(true);
            sessionRepo.save(s);
        });
        auditService.record(actor, actor.tenantId(), m.getDefaultBranchId(), "STAFF_PASSWORD_RESET", "UserAccount", u.getId(),
                "Hotel Admin reset staff password", null, u.getEmailNormalized());
        return Map.of("reset", true, "email", u.getEmailNormalized());
    }

    public Map<String, Object> toggleStaffDuty(TenantPrincipal actor, String membershipId, boolean onDuty) {
        Membership m = membershipRepo.findByIdAndTenantId(membershipId, actor.tenantId())
                .orElseThrow(() -> ApiException.notFound("STAFF_NOT_FOUND", "Staff membership not found."));
        if (!PermissionCatalog.HOTEL_ADMIN.equals(actor.role()) && PermissionCatalog.HOTEL_ADMIN.equals(m.getRole())) {
            throw ApiException.forbidden("FORBIDDEN", "Only Hotel Admin can update owner duty status.");
        }
        if (!PermissionCatalog.HOTEL_ADMIN.equals(actor.role()) && actor.branchId() != null && !actor.branchId().isBlank()) {
            if (m.getBranchIds() != null && !m.getBranchIds().isEmpty() && !m.getBranchIds().contains(actor.branchId())) {
                throw ApiException.forbidden("BRANCH_ACCESS_DENIED", "Staff member is not assigned to active branch.");
            }
        }
        m.setOnDuty(onDuty);
        m.setUpdatedAt(Instant.now());
        membershipRepo.save(m);
        auditService.record(actor, actor.tenantId(), actor.branchId() != null ? actor.branchId() : m.getDefaultBranchId(),
                "STAFF_DUTY_UPDATED", "Membership", membershipId, "Updated staff shift duty status", null, onDuty);
        return Map.of("id", m.getId(), "onDuty", m.isOnDuty());
    }

    public Map<String, Object> financialAndSalesSummary(String tenantId, String branchId) {
        List<Order> orders = (branchId != null && !branchId.isBlank())
                ? orderRepo.findByTenantIdAndBranchIdOrderByCreatedAtDesc(tenantId, branchId)
                : orderRepo.findByTenantIdOrderByCreatedAtDesc(tenantId);
        List<Invoice> invoices = (branchId != null && !branchId.isBlank())
                ? invoiceRepo.findByTenantIdAndBranchIdOrderByIssuedAtDesc(tenantId, branchId)
                : branchRepo.findByTenantId(tenantId).stream().flatMap(b -> invoiceRepo.findByTenantIdAndBranchIdOrderByIssuedAtDesc(tenantId, b.getId()).stream()).toList();
        List<Payment> payments = (branchId != null && !branchId.isBlank())
                ? paymentRepo.findByTenantIdAndBranchIdOrderByCapturedAtDesc(tenantId, branchId)
                : branchRepo.findByTenantId(tenantId).stream().flatMap(b -> paymentRepo.findByTenantIdAndBranchIdOrderByCapturedAtDesc(tenantId, b.getId()).stream()).toList();
        List<RefundRecord> refunds = (branchId != null && !branchId.isBlank())
                ? refundRepo.findByTenantIdAndBranchIdOrderByCreatedAtDesc(tenantId, branchId)
                : branchRepo.findByTenantId(tenantId).stream().flatMap(b -> refundRepo.findByTenantIdAndBranchIdOrderByCreatedAtDesc(tenantId, b.getId()).stream()).toList();
        List<Expense> expenses = (branchId != null && !branchId.isBlank())
                ? expenseRepo.findByTenantIdAndBranchIdOrderByIncurredAtDesc(tenantId, branchId)
                : expenseRepo.findByTenantIdOrderByIncurredAtDesc(tenantId);
        List<Ingredient> ingredients = (branchId != null && !branchId.isBlank())
                ? ingredientRepo.findByTenantIdAndBranchIdOrderByNameAsc(tenantId, branchId)
                : ingredientRepo.findByTenantIdOrderByNameAsc(tenantId);
        List<PurchaseOrder> pos = (branchId != null && !branchId.isBlank())
                ? poRepo.findByTenantIdAndBranchIdOrderByCreatedAtDesc(tenantId, branchId)
                : poRepo.findByTenantIdOrderByCreatedAtDesc(tenantId);
        List<CashShift> shifts = (branchId != null && !branchId.isBlank())
                ? shiftRepo.findByTenantIdAndBranchIdOrderByOpenedAtDesc(tenantId, branchId)
                : shiftRepo.findByTenantIdOrderByOpenedAtDesc(tenantId);

        List<Order> validOrders = orders.stream()
                .filter(o -> !List.of("CANCELLED", "DRAFT", "HOLD").contains(o.getStatus()))
                .toList();
        long grossSales = validOrders.stream().mapToLong(o -> o.getTotals().getSubtotalMinor()).sum();
        long discounts = validOrders.stream().mapToLong(o -> o.getTotals().getDiscountMinor()).sum();
        long taxes = validOrders.stream().mapToLong(o -> o.getTotals().getTaxMinor()).sum();
        long serviceCharges = validOrders.stream().mapToLong(o -> o.getTotals().getServiceChargeMinor()).sum();
        long deliveryFees = validOrders.stream().mapToLong(o -> o.getTotals().getDeliveryFeeMinor()).sum();
        long totalOrderValueMinor = validOrders.stream().mapToLong(o -> o.getTotals().getTotalMinor()).sum();
        long netSales = grossSales - discounts;

        long billedTotalMinor = invoices.stream().mapToLong(Invoice::getTotalMinor).sum();
        long pendingInvoiceBalanceMinor = invoices.stream()
                .filter(inv -> !"REFUNDED".equals(inv.getStatus()) && !"CREDITED".equals(inv.getStatus()))
                .mapToLong(inv -> Math.max(0L, inv.getTotalMinor() - inv.getPaidMinor()))
                .sum();
        long unbilledOrdersMinor = validOrders.stream()
                .filter(o -> !"BILLED".equals(o.getStatus()) && !"PAID".equals(o.getStatus()))
                .mapToLong(o -> o.getTotals().getTotalMinor())
                .sum();
        long pendingReceivablesMinor = pendingInvoiceBalanceMinor + unbilledOrdersMinor;

        Map<String, String> paymentMethodById = new HashMap<>();
        Map<String, Long> byMethod = new LinkedHashMap<>();
        long grossCollected = 0L;
        for (Payment p : payments) {
            if (List.of("CAPTURED", "PARTIALLY_REFUNDED", "REFUNDED").contains(p.getStatus())) {
                grossCollected += p.getAmountMinor();
                String method = p.getMethod() != null ? p.getMethod() : "OTHER";
                paymentMethodById.put(p.getId(), method);
                byMethod.merge(method, p.getAmountMinor(), Long::sum);
            }
        }
        long refundedTotal = 0L;
        for (RefundRecord r : refunds) {
            if ("PROCESSED".equals(r.getStatus()) || "APPROVED".equals(r.getStatus())) {
                refundedTotal += r.getAmountMinor();
                String m = paymentMethodById.get(r.getPaymentId());
                if (m != null) {
                    byMethod.computeIfPresent(m, (k, val) -> Math.max(0L, val - r.getAmountMinor()));
                }
            }
        }
        long collectedPayments = Math.max(0L, grossCollected - refundedTotal);
        long expensesTotal = expenses.stream().mapToLong(Expense::getAmountMinor).sum();
        Map<String, Long> expenseByCat = new LinkedHashMap<>();
        for (Expense ex : expenses) {
            String cat = ex.getCategory() != null && !ex.getCategory().isBlank() ? ex.getCategory().toUpperCase() : "OTHER";
            expenseByCat.merge(cat, ex.getAmountMinor(), Long::sum);
        }

        long receivedPoSpendMinor = pos.stream()
                .filter(po -> "RECEIVED".equals(po.getStatus()))
                .mapToLong(PurchaseOrder::getTotalCostMinor)
                .sum();
        long inventoryValuationMinor = ingredients.stream()
                .mapToLong(i -> Math.round(Math.max(0.0, i.getCurrentQuantity()) * Math.max(0L, i.getUnitCostMinor())))
                .sum();
        long lowStockCount = ingredients.stream().filter(Ingredient::isLowStock).count();

        long openShifts = shifts.stream().filter(s -> "OPEN".equals(s.getStatus())).count();
        long closedShifts = shifts.stream().filter(s -> "CLOSED".equals(s.getStatus())).count();
        long totalOpeningFloat = shifts.stream().mapToLong(CashShift::getOpeningFloatMinor).sum();
        long totalCashSales = shifts.stream().mapToLong(CashShift::getCashSalesMinor).sum();
        long totalCashOut = shifts.stream()
                .flatMap(s -> s.getMovements().stream())
                .filter(mv -> "CASH_OUT".equals(mv.getType()) || "SAFE_DROP".equals(mv.getType()))
                .mapToLong(CashShift.CashMovement::getAmountMinor)
                .sum();
        long totalExpectedCash = shifts.stream().mapToLong(CashShift::getExpectedCashMinor).sum();
        long totalCountedCash = shifts.stream().mapToLong(s -> s.getCountedCashMinor() != null ? s.getCountedCashMinor() : 0L).sum();
        long totalVariance = shifts.stream().mapToLong(s -> s.getVarianceMinor() != null ? s.getVarianceMinor() : 0L).sum();

        Map<String, Object> cashShiftSummary = new LinkedHashMap<>();
        cashShiftSummary.put("totalShifts", shifts.size());
        cashShiftSummary.put("openShifts", openShifts);
        cashShiftSummary.put("closedShifts", closedShifts);
        cashShiftSummary.put("openingFloatMinor", totalOpeningFloat);
        cashShiftSummary.put("cashSalesMinor", totalCashSales);
        cashShiftSummary.put("cashOutMinor", totalCashOut);
        cashShiftSummary.put("expectedCashMinor", totalExpectedCash);
        cashShiftSummary.put("countedCashMinor", totalCountedCash);
        cashShiftSummary.put("varianceMinor", totalVariance);

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("grossSalesMinor", grossSales);
        out.put("discountsMinor", discounts);
        out.put("netSalesMinor", netSales);
        out.put("taxCollectedMinor", taxes);
        out.put("serviceChargeMinor", serviceCharges);
        out.put("deliveryFeeMinor", deliveryFees);
        out.put("totalOrderValueMinor", totalOrderValueMinor);
        out.put("billedTotalMinor", billedTotalMinor);
        out.put("pendingInvoiceBalanceMinor", pendingInvoiceBalanceMinor);
        out.put("unbilledOrdersMinor", unbilledOrdersMinor);
        out.put("pendingReceivablesMinor", pendingReceivablesMinor);
        out.put("grossCollectedPaymentsMinor", grossCollected);
        out.put("collectedPaymentsMinor", collectedPayments);
        out.put("refundsMinor", refundedTotal);
        out.put("recordedExpensesMinor", expensesTotal);
        out.put("receivedPoSpendMinor", receivedPoSpendMinor);
        out.put("operatingContributionNote", "Net sales (gross sales minus discounts) minus refunds and recorded branch expenses");
        out.put("operatingSurplusMinor", netSales - refundedTotal - expensesTotal);
        out.put("invoiceCount", invoices.size());
        out.put("orderCount", validOrders.size());
        out.put("paymentMethodBreakdown", byMethod);
        out.put("expenseCategoryBreakdown", expenseByCat);
        out.put("inventoryValuationMinor", inventoryValuationMinor);
        out.put("lowStockCount", lowStockCount);
        out.put("ingredientCount", ingredients.size());
        out.put("cashShiftSummary", cashShiftSummary);
        out.put("currency", "INR");
        return out;
    }

    public List<AuditLog> listAuditLogs(String tenantId, String branchId) {
        if (branchId != null && !branchId.isBlank()) {
            return auditRepo.findTop100ByTenantIdAndBranchIdOrderByCreatedAtDesc(tenantId, branchId);
        }
        return auditRepo.findTop100ByTenantIdOrderByCreatedAtDesc(tenantId);
    }
}
