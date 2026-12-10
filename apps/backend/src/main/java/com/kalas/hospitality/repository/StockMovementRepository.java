package com.kalas.hospitality.repository;

import com.kalas.hospitality.domain.StockMovement;
import org.springframework.data.mongodb.repository.MongoRepository;
import java.util.List;

public interface StockMovementRepository extends MongoRepository<StockMovement, String> {
    List<StockMovement> findTop100ByTenantIdAndBranchIdOrderByCreatedAtDesc(String tenantId, String branchId);
}
