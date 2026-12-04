# Grafana Provisioning & Version Control Layout

**Document ID:** DOC-GRF-009  
**Version:** 1.0.0  
**Date:** 2026-12-04  

---

## 1. Declarative Infrastructure Layout
All Grafana datasources, folder hierarchies, dashboard JSONs, and alert rules live in Git under `infrastructure/grafana/`:
```text
infrastructure/grafana/
├── provisioning/
│   ├── datasources/datasources.yml        # PG-Reporting, PG-Reporting-HR, PG-Reporting-Primary, Prometheus, Loki, Tempo
│   ├── dashboards/dashboards.yml          # Folder providers pointing to /var/lib/grafana/dashboards/*
│   └── alerting/                          # Contact points, notification policies, alert rule YAML
└── dashboards/
    ├── executive/ ... crm/ ... sales/ ... purchase/ ... inventory/ ... warehouse/
    ├── finance/ ... manufacturing/ ... customer-service/ ... offline-sync/ ... mobile/
    └── application/ ... database/ ... infrastructure/ ... security/ ... data-integrity/
```
Supporting monitoring configs live in:
- `infrastructure/prometheus/` (`prometheus.yml`, `rules/`, `recording-rules/`)
- `infrastructure/loki/loki-config.yml`
- `infrastructure/tempo/tempo-config.yml`
- `infrastructure/otel/collector-config.yml`
- `infrastructure/alloy/config.alloy`
- `database/reporting/` (`migrations/`, `views/`, `materialized-views/`, `permissions/`, `reconciliation-checks/`)

Container tags and plugin versions are pinned explicitly in `docker-compose.yml` (never `:latest`).
