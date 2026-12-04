# Enterprise CRM + ERP Platform — Backup, Disaster Recovery & Business Continuity

**Document ID:** DOC-BDR-001  
**Version:** 1.0.0  
**Date:** 2026-12-04  

---

## 1. Recovery Objectives (Target Baseline — Finalized Per Tenant Tier)
- **RPO (Recovery Point Objective):** `<= 5 minutes` (via continuous PostgreSQL WAL archiving to encrypted S3).
- **RTO (Recovery Time Objective):** `<= 30 minutes` (automated infrastructure restore + PITR replay).

---

## 2. Backup Scope & Encryption
1. **PostgreSQL:** Daily encrypted `pg_basebackup` / `pgBackRest` full snapshots + continuous WAL archiving for Point-in-Time Recovery (PITR).
2. **S3 Object Storage:** Cross-region / versioned bucket replication for attachments, signed PDFs, and configuration solution packages.
3. **Configuration & Secrets:** Versioned Git IaC + encrypted KMS/Vault secret backups (never stored plaintext in Git).
4. **Retention Policy:** 30 daily, 12 monthly, 7+ years statutory archive for immutable financial/tax records (with legal hold override).

---

## 3. Mandatory Restoration Testing Protocol
Backups are **never** declared valid without automated scheduled restore drills:
1. Restore latest snapshot + WAL target timestamp to an isolated Staging restore DB.
2. Execute `scripts/reconciliation-check.sql` (verifying `SUM(gl_entries.debit) = SUM(gl_entries.credit)`, stock balance = movement sum, AR/AP subledger = control accounts).
3. Record restore duration, recovered timestamp, and integrity pass/fail in the backup audit log; alert via Grafana if backup age exceeds threshold or restore drill fails.
