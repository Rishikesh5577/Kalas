# Security, Testing, Deployment and Operations

## 1. Security baseline

-   Spring Security authorization at every API boundary.
-   Tenant and branch isolation tests.
-   MFA for platform owner and privileged roles.
-   Adaptive password hashing.
-   Refresh-token rotation and session/device revocation.
-   TLS everywhere.
-   Secrets manager and key rotation.
-   Input validation and output encoding.
-   Rate limiting and WAF for public endpoints.
-   Secure file upload and signed object URLs.
-   Audit logs for privileged and financial actions.
-   Dependency scanning, SAST, DAST, and penetration testing.
-   Privacy retention, export, and deletion workflows.

## 2. Testing strategy

### Unit tests

-   Pricing and tax calculations
-   Discounts and coupons
-   Order state machine
-   Payment state machine
-   Stock movement calculations
-   Permission evaluation
-   Sync conflict policy

### Integration tests

-   Spring Boot + MongoDB
-   Redis integration
-   Payment gateway sandbox
-   WebSocket authorization
-   Outbox publisher and consumer
-   Local edge/cloud sync

### End-to-end tests

-   Waiter creates order → kitchen receives → cashier bills → payment
    captured → owner report updated.
-   Offline order → edge acknowledgement → cloud sync after reconnect.
-   Refund request → approval → provider refund → audit event.
-   Tenant A cannot access Tenant B data.
-   User cannot access an unassigned branch.

### Load and resilience tests

-   k6 or Gatling for HTTP workloads.
-   WebSocket concurrency tests.
-   MongoDB query and index profiling.
-   Kafka throughput and consumer lag tests when Kafka is introduced.
-   Kill application instances during traffic.
-   Simulate database failover, network partition, edge disk pressure,
    and cloud outage.
-   Test duplicate and delayed event delivery.

## 3. Deployment environments

-   Local development
-   Shared development
-   QA / integration
-   Staging
-   Production
-   Separate local-edge release channel

## 4. CI/CD

1.  Pull request checks: format, lint, unit tests, static analysis.
2.  Build immutable Docker image.
3.  Scan dependencies and container image.
4.  Run integration tests.
5.  Deploy to staging.
6.  Run smoke and end-to-end tests.
7.  Production deployment with canary or rolling strategy.
8.  Verify health and business metrics.
9.  Roll back safely if error budget or health checks fail.

## 5. Cloud deployment evolution

Initial: - Managed MongoDB Atlas - A small number of stateless Spring
Boot containers - Managed Redis only if needed - S3 - Load balancer -
Centralized monitoring

Growth: - Container orchestration (ECS or EKS) - Multiple application
replicas - Kafka when event workload warrants it - Dedicated analytics
store - MongoDB sharding after capacity and shard-key review -
Multi-region only with a defined data residency and consistency model

Do not deploy Kubernetes, Kafka, and a large microservice fleet merely
to appear enterprise-grade. They add operational costs and failure
modes.

## 6. Local edge deployment

-   Package local Spring Boot and MongoDB with controlled Docker Compose
    or a managed installer.
-   Provide health checks, automatic restart, log rotation, secure
    configuration, backup, and upgrade/rollback.
-   Pin compatible edge and client versions.
-   Use signed updates.
-   Validate migrations before rollout.
-   Provide an operator recovery guide.

## 7. Backup and disaster recovery

Define: - Recovery Point Objective (RPO) - Recovery Time Objective
(RTO) - Backup frequency - Retention period - Encryption and access
control - Cross-region backup requirements - Restore test schedule

Perform regular restore drills. Backups are not proven until restored
and validated.

## 8. Service-level objectives

Set measurable SLOs for: - API availability - POS local operation
availability - Order acknowledgement latency - Payment processing
correctness - Sync freshness - Notification delivery - Report freshness

Do not promise a numeric capacity or uptime until validated by
production-like load and failure testing.
