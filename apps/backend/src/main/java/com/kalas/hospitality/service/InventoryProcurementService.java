package com.kalas.hospitality.service;

import com.kalas.hospitality.common.ApiException;
import com.kalas.hospitality.domain.*;
import com.kalas.hospitality.repository.*;
import com.kalas.hospitality.security.PermissionCatalog;
import com.kalas.hospitality.security.TenantPrincipal;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.*;

@Service
public class InventoryProcurementService {
    private final IngredientRepository ingredientRepo;
    private final RecipeRepository recipeRepo;
    private final StockMovementRepository movementRepo;
    private final SupplierRepository supplierRepo;
    private final PurchaseOrderRepository poRepo;
    private final ExpenseRepository expenseRepo;
    private final ApprovalRequestRepository approvalRepo;
    private final OrderRepository orderRepo;
    private final PaymentRepository paymentRepo;
    private final RefundRecordRepository refundRepo;
    private final HotelSettingsRepository hotelRepo;
    private final AuditService auditService;

    public InventoryProcurementService(
            IngredientRepository ingredientRepo,
            RecipeRepository recipeRepo,
            StockMovementRepository movementRepo,
            SupplierRepository supplierRepo,
            PurchaseOrderRepository poRepo,
            ExpenseRepository expenseRepo,
            ApprovalRequestRepository approvalRepo,
            OrderRepository orderRepo,
            PaymentRepository paymentRepo,
            RefundRecordRepository refundRepo,
            HotelSettingsRepository hotelRepo,
            AuditService auditService) {
        this.ingredientRepo = ingredientRepo;
        this.recipeRepo = recipeRepo;
        this.movementRepo = movementRepo;
        this.supplierRepo = supplierRepo;
        this.poRepo = poRepo;
        this.expenseRepo = expenseRepo;
        this.approvalRepo = approvalRepo;
        this.orderRepo = orderRepo;
        this.paymentRepo = paymentRepo;
        this.refundRepo = refundRepo;
        this.hotelRepo = hotelRepo;
        this.auditService = auditService;
    }

    public List<Ingredient> listIngredients(TenantPrincipal actor, String branchId) {
        return ingredientRepo.findByTenantIdAndBranchIdOrderByNameAsc(actor.tenantId(), branchId);
    }

    public Ingredient createIngredient(TenantPrincipal actor, String branchId, Ingredient req) {
        req.setId(UUID.randomUUID().toString());
        req.setTenantId(actor.tenantId());
        req.setBranchId(branchId);
        return ingredientRepo.save(req);
    }

    public record StockAdjustRequest(String ingredientId, String movementType, double deltaQuantity, String reason) {}

    public Ingredient adjustStock(TenantPrincipal actor, String branchId, StockAdjustRequest req) {
        Ingredient ing = ingredientRepo.findByIdAndTenantId(req.ingredientId(), actor.tenantId())
                .orElseThrow(() -> ApiException.notFound("INGREDIENT_NOT_FOUND", "Ingredient not found."));
        if (!branchId.equals(ing.getBranchId())) {
            throw ApiException.forbidden("BRANCH_MISMATCH", "Ingredient belongs to a different branch.");
        }
        double nextQty = Math.max(0.0, ing.getCurrentQuantity() + req.deltaQuantity());
        ing.setCurrentQuantity(nextQty);
        ing.touch();
        ing = ingredientRepo.save(ing);

        StockMovement mv = new StockMovement();
        mv.setTenantId(actor.tenantId());
        mv.setBranchId(branchId);
        mv.setIngredientId(ing.getId());
        mv.setIngredientName(ing.getName());
        mv.setMovementType(req.movementType() != null ? req.movementType() : "ADJUSTMENT");
        mv.setDeltaQuantity(req.deltaQuantity());
        mv.setUnit(ing.getUnit());
        mv.setReason(req.reason());
        mv.setRecordedBy(actor.email());
        movementRepo.save(mv);

        auditService.record(actor, actor.tenantId(), branchId, "STOCK_ADJUSTED", "Ingredient", ing.getId(),
                req.reason(), ing.getCurrentQuantity() - req.deltaQuantity(), nextQty);
        return ing;
    }

    public List<StockMovement> listMovements(TenantPrincipal actor, String branchId) {
        return movementRepo.findTop100ByTenantIdAndBranchIdOrderByCreatedAtDesc(actor.tenantId(), branchId);
    }

    public List<Recipe> listRecipes(TenantPrincipal actor) {
        return recipeRepo.findByTenantId(actor.tenantId());
    }

    public Recipe saveRecipe(TenantPrincipal actor, Recipe recipe) {
        recipe.setTenantId(actor.tenantId());
        if (recipe.getId() == null) recipe.setId(UUID.randomUUID().toString());
        return recipeRepo.save(recipe);
    }

    public List<Supplier> listSuppliers(TenantPrincipal actor) {
        return supplierRepo.findByTenantIdOrderByNameAsc(actor.tenantId());
    }

    public Supplier createSupplier(TenantPrincipal actor, Supplier req) {
        req.setId(UUID.randomUUID().toString());
        req.setTenantId(actor.tenantId());
        return supplierRepo.save(req);
    }

    public List<PurchaseOrder> listPurchaseOrders(TenantPrincipal actor, String branchId) {
        return poRepo.findByTenantIdAndBranchIdOrderByCreatedAtDesc(actor.tenantId(), branchId);
    }

    public PurchaseOrder createPurchaseOrder(TenantPrincipal actor, String branchId, PurchaseOrder req) {
        req.setId(UUID.randomUUID().toString());
        req.setTenantId(actor.tenantId());
        req.setBranchId(branchId);
        req.setPoNumber("PO-" + (1000 + new Random().nextInt(8999)));
        req.setStatus("REQUESTED");
        req.setRequestedBy(actor.email());
        if (req.getSupplierId() != null) {
            supplierRepo.findByIdAndTenantId(req.getSupplierId(), actor.tenantId())
                    .ifPresent(s -> req.setSupplierName(s.getName()));
        }
        long total = req.getItems().stream()
                .mapToLong(i -> Math.round(i.getQuantity() * i.getUnitCostMinor()))
                .sum();
        req.setTotalCostMinor(total);
        return poRepo.save(req);
    }

    public PurchaseOrder approvePurchaseOrder(TenantPrincipal actor, String poId) {
        PurchaseOrder po = poRepo.findByIdAndTenantId(poId, actor.tenantId())
                .orElseThrow(() -> ApiException.notFound("PO_NOT_FOUND", "Purchase order not found."));
        po.setStatus("APPROVED");
        po.setApprovedBy(actor.email());
        po.touch();
        return poRepo.save(po);
    }

    public PurchaseOrder receiveGoods(TenantPrincipal actor, String poId) {
        PurchaseOrder po = poRepo.findByIdAndTenantId(poId, actor.tenantId())
                .orElseThrow(() -> ApiException.notFound("PO_NOT_FOUND", "Purchase order not found."));
        if ("RECEIVED".equals(po.getStatus())) {
            throw ApiException.conflict("PO_ALREADY_RECEIVED", "Goods already received for this PO.");
        }
        for (PurchaseOrder.PurchaseItem item : po.getItems()) {
            ingredientRepo.findByIdAndTenantId(item.getIngredientId(), actor.tenantId()).ifPresent(ing -> {
                ing.setCurrentQuantity(ing.getCurrentQuantity() + item.getQuantity());
                ing.touch();
                ingredientRepo.save(ing);

                StockMovement mv = new StockMovement();
                mv.setTenantId(actor.tenantId());
                mv.setBranchId(po.getBranchId());
                mv.setIngredientId(ing.getId());
                mv.setIngredientName(ing.getName());
                mv.setMovementType("RECEIPT");
                mv.setDeltaQuantity(item.getQuantity());
                mv.setUnit(ing.getUnit());
                mv.setReferenceId(po.getPoNumber());
                mv.setReason("Goods receipt from " + po.getSupplierName());
                mv.setRecordedBy(actor.email());
                movementRepo.save(mv);
            });
        }
        po.setStatus("RECEIVED");
        po.touch();
        PurchaseOrder savedPo = poRepo.save(po);
        auditService.record(actor, actor.tenantId(), savedPo.getBranchId(), "GOODS_RECEIVED", "PurchaseOrder", poId,
                savedPo.getPoNumber(), "APPROVED", "RECEIVED");
        return savedPo;
    }

    public List<Expense> listExpenses(TenantPrincipal actor, String branchId) {
        return expenseRepo.findByTenantIdAndBranchIdOrderByIncurredAtDesc(actor.tenantId(), branchId);
    }

    public Expense recordExpense(TenantPrincipal actor, String branchId, Expense req) {
        req.setId(UUID.randomUUID().toString());
        req.setTenantId(actor.tenantId());
        req.setBranchId(branchId);
        req.setRecordedBy(actor.email());
        req.setIncurredAt(Instant.now());
        return expenseRepo.save(req);
    }

    public List<ApprovalRequest> listApprovals(TenantPrincipal actor, String branchId) {
        return approvalRepo.findByTenantIdAndBranchIdOrderByCreatedAtDesc(actor.tenantId(), branchId);
    }

    public ApprovalRequest decideApproval(TenantPrincipal actor, String approvalId, boolean approve, String note) {
        ApprovalRequest req = approvalRepo.findByIdAndTenantId(approvalId, actor.tenantId())
                .orElseThrow(() -> ApiException.notFound("APPROVAL_NOT_FOUND", "Approval request not found."));
        if (!"PENDING".equals(req.getStatus())) {
            throw ApiException.conflict("ALREADY_DECIDED", "Approval request already processed.");
        }
        if (approve && !PermissionCatalog.HOTEL_ADMIN.equals(actor.role())) {
            HotelSettings settings = hotelRepo.findByTenantId(actor.tenantId()).orElse(null);
            int maxPct = settings != null ? settings.getMaxManagerDiscountPercent() : 20;
            long maxRefund = settings != null ? settings.getMaxManagerRefundMinor() : 250000L;
            if ("DISCOUNT".equals(req.getType()) && req.getRequestedPercent() > maxPct) {
                throw ApiException.forbidden("APPROVAL_LIMIT_EXCEEDED",
                        "Discount " + req.getRequestedPercent() + "% exceeds manager threshold (" + maxPct + "%). Owner approval required.");
            }
            if ("REFUND".equals(req.getType()) && req.getAmountMinor() > maxRefund) {
                throw ApiException.forbidden("APPROVAL_LIMIT_EXCEEDED",
                        "Refund amount exceeds manager threshold. Owner approval required.");
            }
        }

        req.setStatus(approve ? "APPROVED" : "REJECTED");
        req.setDecidedBy(actor.email());
        req.setDecisionNote(note);
        req.setDecidedAt(Instant.now());
        req = approvalRepo.save(req);

        if (approve) {
            if ("VOID_ORDER".equals(req.getType())) {
                orderRepo.findByIdAndTenantId(req.getTargetId(), actor.tenantId()).ifPresent(o -> {
                    o.setStatus("CANCELLED");
                    o.touch();
                    orderRepo.save(o);
                });
            } else if ("REFUND".equals(req.getType())) {
                refundRepo.findByIdAndTenantId(req.getTargetId(), actor.tenantId()).ifPresent(r -> {
                    r.setStatus("PROCESSED");
                    r.setApprovedBy(actor.email());
                    r.touch();
                    refundRepo.save(r);
                    paymentRepo.findByIdAndTenantId(r.getPaymentId(), actor.tenantId()).ifPresent(p -> {
                        p.setStatus(r.getAmountMinor() >= p.getAmountMinor() ? "REFUNDED" : "PARTIALLY_REFUNDED");
                        paymentRepo.save(p);
                    });
                });
            }
        }

        auditService.record(actor, actor.tenantId(), req.getBranchId(), "APPROVAL_DECIDED", "ApprovalRequest", approvalId,
                note != null ? note : req.getStatus(), "PENDING", req.getStatus());
        return req;
    }
}
