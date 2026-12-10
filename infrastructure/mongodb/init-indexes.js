// Candidate operational indexes per 09-DATABASE-DATA-MODEL.md
const databases = ['kalas_cloud', 'kalas_edge'];

databases.forEach((dbName) => {
  const targetDb = db.getSiblingDB(dbName);

  targetDb.orders.createIndex({ tenantId: 1, branchId: 1, createdAt: -1 });
  targetDb.orders.createIndex({ tenantId: 1, branchId: 1, status: 1, createdAt: -1 });
  targetDb.orders.createIndex({ tenantId: 1, branchId: 1, orderNumber: 1 }, { unique: true });

  targetDb.kitchen_tickets.createIndex({ tenantId: 1, branchId: 1, status: 1, createdAt: 1 });
  targetDb.invoices.createIndex({ tenantId: 1, branchId: 1, invoiceNumber: 1 }, { unique: true });
  targetDb.payments.createIndex({ tenantId: 1, externalReference: 1 });
  targetDb.users.createIndex({ emailNormalized: 1 }, { unique: true });
  targetDb.memberships.createIndex({ userId: 1, tenantId: 1 });
  targetDb.idempotency_records.createIndex({ tenantId: 1, operation: 1, idempotencyKey: 1 }, { unique: true });
  targetDb.sync_events.createIndex({ tenantId: 1, eventId: 1 }, { unique: true });
  targetDb.audit_logs.createIndex({ tenantId: 1, createdAt: -1 });
});
