# Enterprise CRM + ERP Platform — Deployment & CI/CD Guide

**Document ID:** DOC-DEP-001  
**Version:** 1.0.0  
**Date:** 2026-12-04  

---

## 1. Environments & Promotion Pipeline
`Development (Docker Compose)` → `QA` → `UAT` → `Staging` → `Production (Kubernetes)`
- **Rule:** Zero direct schema edits or untested migrations in Production. Every schema change executes via backward-compatible Sequelize migrations verified on Staging backup clones first.

---

## 2. Docker Compose Services (Local & Initial Deployment)
- `nginx`: Reverse proxy & LB (`80/443`)
- `api-1`, `api-2`: Stateless Node.js 22 API containers (`5351`)
- `worker`: BullMQ background worker containers (no public HTTP port)
- `web`: Vite production bundle served via NGINX / static CDN
- `postgres`: PostgreSQL 16/18 with WAL archiving enabled
- `pgbouncer`: Transaction connection pooler
- `redis`: Redis 7 with AOF persistence
- `minio`: S3-compatible object storage (dev/on-prem; AWS S3 in cloud)
- `grafana`, `prometheus`, `loki`, `tempo`, `otel-collector`, `alloy`, `postgres-exporter`, `redis-exporter`, `nginx-exporter`, `node-exporter`, `cadvisor`, `blackbox-exporter`

---

## 3. CI/CD Pipeline Stages (GitHub Actions / GitLab CI)
1. **Lint & Static Checks:** ESLint (JavaScript only), check no TypeScript files or hardcoded secrets.
2. **Unit & Integration Tests:** Spin ephemeral Postgres + Redis → run Sequelize migrations → run Jest + Supertest + 100-Laptop E2E reconciliation test.
3. **Browser & Security Tests:** Playwright E2E + `npm audit` + container image scan (Trivy).
4. **Build & Push:** Build versioned multi-stage Docker images + Android APK/AAB (iOS IPA via macOS runner when Apple signing configured).
5. **Deploy & Smoke Verify:** Rolling update with `/ready` probe → run backward-compatible migrations → verify `/health` and transaction integrity checks; automatic Helm/Deployment rollback on readiness failure.
