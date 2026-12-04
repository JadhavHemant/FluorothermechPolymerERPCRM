# Enterprise CRM + ERP Platform — Offline-First & Synchronization Architecture

**Document ID:** DOC-SYNC-001  
**Version:** 1.0.0  
**Date:** 2026-12-04  

---

## 1. Storage & Offline Capabilities Matrix

| Platform | Local Engine | Security & Encryption | Offline Scope |
| :--- | :--- | :--- | :--- |
| **React Web PWA** | IndexedDB via **Dexie.js** + Workbox Service Worker | Session token in memory/HttpOnly cookie; offline auth expiry timestamp; sensitive fields excluded per offline profile | Scoped authorized records (not full enterprise DB) |
| **React Native Mobile** | **SQLite** (`op-sqlite`/`react-native-sqlite-storage`) + Keychain/Keystore | Encrypted local SQLite (SQLCipher where enabled) + biometric unlock + `offline_auth_expires_at` | Scoped per `offline_profiles` (customers, items, prices, assigned leads/opps/cases, warehouse tasks) |

### Allowed Offline Operations vs. Server-Only Critical Operations
- **Allowed Offline (Draft / Observation):** View cached master/assigned records & cached KPI summaries; create/edit Leads, Contacts, Opportunity drafts, Sales Quote drafts, Sales Order drafts, Purchase Requisition drafts, Service Cases, Expense Claims, Timesheets, Warehouse Count observations, Barcode scans, Notes, and Photos (`pending_attachments`).
- **Strictly Server-Only (Blocked Offline):** Financial GL posting, Payment posting, Invoice finalization, Final Stock Reservation, Sales Shipment posting, Goods Receipt posting, Final Approval execution, Role/Security changes, Period Closing, and Transaction Reversals. Offline drafts display `Pending Sync (Draft)` and **never** appear as posted.

---

## 2. Local Tables & Synchronization Protocol

### Local Client Tables (`IndexedDB` & `SQLite`)
- `local_outbox` (`operation_id UUID`, `entity_type`, `entity_id UUID`, `parent_operation_id`, `operation_type`, `payload_json`, `base_version`, `status`: `pending|syncing|failed|conflict|synced`, `retry_count`, `created_at`)
- `local_sync_metadata` (`entity_type`, `last_sequence_number`, `last_synced_at`, `metadata_version`)
- `local_conflicts` (`operation_id`, `entity_type`, `entity_id`, `client_data`, `server_data`, `server_version`, `status`)
- `pending_attachments` (`attachment_id`, `entity_type`, `entity_id`, `local_uri`, `upload_offset`, `status`)

### Synchronization Flow
1. **Register & Bootstrap:** `POST /api/v1/sync/register-device` → `GET /api/v1/sync/bootstrap` downloads authorized metadata + initial scoped records + `last_processed_sequence`.
2. **Push (`POST /api/v1/sync/push`):** Client sends outbox batch sorted topologically by dependency (e.g., new `account` → new `contact` → new `sales_order` draft). Server validates:
   - Device not revoked (`registered_devices.is_revoked = FALSE`) & `offline_auth_expires_at` valid.
   - Idempotency via `sync_operations.operation_id` (already applied → returns cached success).
   - Current RBAC permission for user & entity.
   - Optimistic concurrency (`base_version === current_server_version`).
3. **Conflict Handling (No Universal Last-Write-Wins):**
   - If `base_version !== server_version`: safe independent non-financial fields may auto-merge per entity rule; incompatible or transactional conflicts create a `sync_conflicts` record preserving both client & server JSON payloads. User resolves via Conflict Resolution UI (`Keep Server`, `Apply Client`, or `Merge`).
4. **Pull (`GET /api/v1/sync/pull?since_sequence=N`):** Returns ordered changes from `sync_change_log` using monotonic server `sequence_number` (immune to client clock skew), including `delete` and `access_revoked` tombstones so revoked records are purged locally.

---

## 3. Documented OS & Disconnected Limitations
- **Background Execution:** Android WorkManager, iOS BGTaskScheduler, and Browser Background Sync impose strict OS battery/quota limits; continuous sync while force-closed is **not** promised. Sync runs automatically on app open, foreground resume, connectivity regain (`NetInfo`/`online`), and OS-permitted background windows, plus manual "Sync Now".
- **Disconnected Revocation:** While a device is offline, remote permission revocation cannot physically reach the device; revocation enforces immediately upon next sync/reconnect AND automatically locks local access once `offline_auth_expires_at` elapses.
