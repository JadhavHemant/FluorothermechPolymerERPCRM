# Enterprise CRM + ERP Platform — Dynamic Security, RBAC/ABAC & Access Checker Architecture

**Document ID:** DOC-SEC-001  
**Version:** 1.0.0  
**Date:** 2026-12-04  

---

## 1. Defense-in-Depth Authorization Pipeline

Every REST API request, GraphQL/Reporting query, BullMQ job, global search, export, attachment download, and offline sync call passes through the server-side `AuthorizationEngine`:

1. **Authentication & Session Validation:** JWT access token (short-lived, e.g., 15 min) + rotating refresh token (`refresh_tokens`, reuse detection revokes entire token family) + MFA (TOTP / Conditional MFA) + SSO (Microsoft Entra ID / Google OAuth2 OIDC).
2. **Tenant & SaaS Entitlement Guard:** Resolves `tenant_id` from server-validated token/session (never trusting client body `tenant_id`), checks `tenants.subscription_status`, and verifies the target module is licensed in `tenant_subscriptions`.
3. **Company Access Guard:** Verifies `user_company_access` for active `company_id`.
4. **Contextual Security Policies (`security_policies`):** Evaluates IP allowlists, time-of-day windows, device posture (`registered_devices.is_revoked = FALSE`), JIT elevation expiry, and Data Loss Prevention (DLP) export caps.
5. **Explicit Mandatory Deny Evaluation:** Any matching `effect = 'deny'` in `role_permissions` or `abac_deny` in `security_policies` **immediately rejects (`403`)**, overriding all positive grants.
6. **Additive Positive RBAC + Scope Evaluation:** Combines direct `user_roles` + `team_roles` (for user's teams) + `record_shares` (user & team shares). Selects the **broadest** granted `access_scope`:
   - `none` < `own` < `assigned` < `team` < `department` < `branch` < `business_unit` < `bu_descendants` < `company` < `tenant` (plus `custom` AST conditions).
7. **Field-Level Security (FLS) & Masking:** Applies `field_security_profiles` to strip non-readable fields from responses/exports, block unauthorized field writes, and mask PII/bank fields (`****1234`).
8. **Separation of Duties (SoD):** Validates `sod_rules` on sensitive actions (`approve`, `post`, `release_payment`)—preventing `actor_user_id === record.created_by` unless an explicitly audited exception policy exists.
9. **PostgreSQL Row-Level Security (RLS):** Trusted middleware sets transaction-local `SET LOCAL app.tenant_id = ...; SET LOCAL app.company_id = ...; SET LOCAL app.user_id = ...;` inside `BEGIN ... COMMIT` (safe with PgBouncer transaction pooling).

---

## 2. Dynamic Cache Invalidation & Instant Propagation

When an administrator updates a role, permission, team, business unit, or share:
1. Update PostgreSQL tables + increment `users.security_version` (for affected users) or `tenants.security_version` inside the same transaction.
2. Emit `SecurityPolicyChanged` via `domain_events` + immediately `DEL` Redis keys `perm:v{sec_ver}:{tenant_id}:{user_id}:{company_id}`.
3. Broadcast `security:refresh` over Socket.IO (via Redis adapter) to connected web & mobile sessions.
4. Clients refetch `/api/v1/auth/me/permissions` and update UI menus/buttons immediately—**no logout/re-login required**.

---

## 3. Dynamic Access Checker (`POST /api/v1/security/access-checker`)
Allows Security Admins to select `(user_id, company_id, resource_code, record_id, action_code)` and returns:
- `decision`: `"ALLOW"` | `"DENY"`
- `effectiveScope`: e.g. `"bu_descendants"`
- `trace`: Ordered explanation listing:
  1. Tenant Entitlement status
  2. Explicit Deny / ABAC policy matches
  3. Direct `user_roles` & `team_roles` grants
  4. Record ownership (`owner_user_id`, `owner_team_id`, `owning_business_unit_id`)
  5. `record_shares` / Access Team grants
  6. `field_security_permissions` masked/blocked columns
  7. `sod_rules` conflicts (if applicable)

---

## 4. Portal & Audit Hardening
- **Customer & Vendor Portals:** Separate `user_type` (`customer_portal`, `vendor_portal`) constrained strictly to `record.customer_id = user.linked_customer_id` or `record.vendor_id = user.linked_vendor_id`. Zero access to internal admin/employee routes.
- **Audit Redaction:** `AuditEngine` strips `password`, `password_hash`, `mfa_secret`, `token`, `account_number`, `routing_code`, and `api_key` before writing `audit_logs`.
