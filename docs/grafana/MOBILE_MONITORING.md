# Mobile Application Monitoring & Privacy-Safe Telemetry

**Document ID:** DOC-GRF-013  
**Version:** 1.0.0  
**Date:** 2026-12-04  

---

## 1. Mobile Telemetry & KPIs
- **Collected Signals (Opt-in/Policy-Controlled, Privacy-Safe):** Platform (`android`/`ios`), OS version, App version, Startup duration ms, Crash-free session count, Fatal/non-fatal stack traces (stripped of user text), API failure rate by route template, Offline-to-online sync duration & failure categories.
- **Strict Redaction:** Telemetry **never** captures passwords, JWT/refresh tokens, MFA secrets, bank details, customer PII, or document line contents.
- **Batch Upload:** When offline, mobile telemetry buffers locally in SQLite and uploads in compressed batches on reconnect via `POST /api/v1/telemetry/mobile`.
