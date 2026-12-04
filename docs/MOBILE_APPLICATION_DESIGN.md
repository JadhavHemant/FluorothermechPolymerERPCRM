# Enterprise CRM + ERP Platform — Mobile Application Design (React Native JS)

**Document ID:** DOC-MOB-001  
**Version:** 1.0.0  
**Date:** 2026-12-04  

---

## 1. Platform Scope & Target Devices
- **Framework:** React Native (**JavaScript only**, no TypeScript, no WebView-only shell).
- **Supported Targets:**
  - **Android Phones & Tablets:** Android 10 (API 29) through Android 15 (API 35) — adaptive split-pane layouts on tablets (`>= 600dp`).
  - **Apple iPhones & iPads:** iOS 15.0+ and iPadOS 15.0+ — adaptive SplitView/Master-Detail on iPad.
- **Shared Monorepo Packages:** Consumes `@enterprise/validation` (Zod), `@enterprise/business-constants`, `@enterprise/api-client` (configured with SQLite outbox adapter).

---

## 2. Native Architecture & Module Screens

1. **Auth, Security & Company Switch:** Login (Password / OIDC / MFA), Biometric Unlock (FaceID / TouchID / Android Biometrics via `react-native-keychain`), Device Registration, Active Company/Branch/Warehouse Switcher, Offline Session Expiry timer.
2. **Home Workspace & Notifications:** Native KPI summary cards (online live API + offline SQLite cached snapshot with `Offline — Cached Data (Last updated: ...)` banner), Push Notifications (FCM / APNs), Pending Approvals badge.
3. **CRM Mobile:** Leads (quick capture + voice/note), Accounts, Contacts, Opportunities (stage stepper), Activities & Follow-ups, Customer Visit check-in.
4. **Sales & Purchasing Mobile:** Quotations, Sales Order drafts, Purchase Requisition drafts, Approval Inbox (Approve / Reject / Request Info with document summary & SoD check).
5. **Warehouse & Field Service Mobile:** VisionCamera **Barcode & QR Scanner** (EAN-13, Code128, QR), Inventory Lookup by warehouse/bin/lot/serial, Pick/Pack confirmation, Physical Cycle Count offline capture, Field Service Work Orders & Photo proof upload.
6. **Expenses, Timesheets & Offline Sync Center:** Receipt photo capture, Expense Claims, Timesheets, Sync Center (Pending Outbox count, Manual Sync, Retry Failed, Conflict Resolution diff view).

---

## 3. Build, Verification & Environment Note
- Android APKs/AABs can be built and tested via Android SDK / Emulator / Maestro in CI or local Windows/Linux runners.
- **Apple iOS builds, code signing, and real-device iOS/iPadOS validation require macOS with Xcode and valid Apple Developer provisioning profiles.**
