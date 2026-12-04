# Enterprise CRM + ERP Platform — PostgreSQL Relational Database Schema (v2 Target)

**Document ID:** DOC-DB-001  
**Version:** 1.0.0  
**Date:** 2026-12-04  
**Database Engine:** PostgreSQL 16–18 (Sequelize ORM + Versioned SQL/JS Migrations)

---

## 1. Global Schema Standards & Legacy Bridge Strategy

### 1.1 Mandatory Table Conventions
1. **Primary Keys:** `id UUID PRIMARY KEY DEFAULT gen_random_uuid()` (offline-safe client/server UUIDv4/UUIDv7).
2. **Multi-Tenancy & Scope:** `tenant_id UUID NOT NULL REFERENCES tenants(id)` on every tenant-owned table; `company_id UUID REFERENCES companies(id)` and `branch_id UUID REFERENCES branches(id)` wherever legally/operationally scoped.
3. **Audit & Optimistic Concurrency:** `created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`, `created_by UUID REFERENCES users(id)`, `updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`, `updated_by UUID REFERENCES users(id)`, `deleted_at TIMESTAMPTZ NULL` (only on soft-deletable non-posted records), `version BIGINT NOT NULL DEFAULT 1`.
4. **Ownership Constraint (User-Owned Tables):** `owner_user_id UUID REFERENCES users(id)`, `owner_team_id UUID REFERENCES teams(id)`, `owning_business_unit_id UUID REFERENCES business_units(id)`, enforced with `CHECK (owner_user_id IS NOT NULL OR owner_team_id IS NOT NULL)`.
5. **Financial & Quantity Precision:**
   - Monetary amounts: `NUMERIC(18, 4)` (or `NUMERIC(20, 6)` for intermediate cost allocations).
   - Quantities & exchange rates: `NUMERIC(18, 6)`.
   - Tax percentages: `NUMERIC(9, 4)`.
   - **Prohibited:** `REAL`, `FLOAT`, `DOUBLE PRECISION` for any financial or stock quantity column.
6. **Immutability Protection:** Posted ledger tables (`gl_entries`, `stock_movements`, `inventory_cost_layers`, `inventory_value_entries`, `customer_ledger_entries`, `vendor_ledger_entries`, `bank_ledger_entries`, `tax_ledger_entries`, `audit_logs`) include database-level triggers (`prevent_posted_ledger_mutation`) blocking `UPDATE` (except controlled remaining/allocation metadata via trusted posting functions) and `DELETE`.

### 1.2 Bridge Strategy from Existing `ERPCRMServer` Tables
Existing `ERPCRMServer` uses PascalCase quoted tables (`"Companies"`, `"Users"`, `"Products"`, `"Leads"`, `"ChartOfAccounts"`, etc.) with `SERIAL` integer PKs. During Phase 0–2:
- **Zero Destructive Overwrite:** Legacy tables remain operational in `public` while v2 tables deploy cleanly (with `legacy_int_id BIGINT` mapping columns where data migration is executed).
- **Idempotent Data Migration Scripts:** Migrate existing companies, users, roles, CRM accounts/contacts/leads, products, warehouses, and opening balances via approved opening-balance posting transactions (`POST /api/v1/migrations/opening-balances`).

---

## 2. Core DDL Blueprint by Domain

### 2.1 SaaS, Tenants & Organization Hierarchy
```sql
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE tenants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(200) NOT NULL,
  tenant_code VARCHAR(50) NOT NULL UNIQUE,
  legal_name VARCHAR(255) NOT NULL,
  subscription_status VARCHAR(30) NOT NULL DEFAULT 'trial' CHECK (subscription_status IN ('trial','active','past_due','suspended','cancelled')),
  custom_domain VARCHAR(255) UNIQUE,
  branding_config JSONB NOT NULL DEFAULT '{}'::jsonb,
  security_version BIGINT NOT NULL DEFAULT 1,
  status VARCHAR(30) NOT NULL DEFAULT 'active',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE subscription_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  plan_code VARCHAR(50) NOT NULL UNIQUE, -- basic, professional, enterprise
  plan_name VARCHAR(120) NOT NULL,
  max_users INT NOT NULL DEFAULT 10,
  storage_quota_mb BIGINT NOT NULL DEFAULT 10240,
  api_quota_daily BIGINT NOT NULL DEFAULT 100000,
  included_modules JSONB NOT NULL DEFAULT '[]'::jsonb,
  feature_flags JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE tenant_subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  plan_id UUID NOT NULL REFERENCES subscription_plans(id),
  starts_at TIMESTAMPTZ NOT NULL,
  ends_at TIMESTAMPTZ,
  trial_ends_at TIMESTAMPTZ,
  licensed_users INT NOT NULL DEFAULT 10,
  override_quotas JSONB NOT NULL DEFAULT '{}'::jsonb,
  status VARCHAR(30) NOT NULL DEFAULT 'active',
  version BIGINT NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE countries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  iso_code_2 CHAR(2) NOT NULL UNIQUE,
  iso_code_3 CHAR(3) NOT NULL UNIQUE,
  name VARCHAR(120) NOT NULL,
  default_currency_code CHAR(3) NOT NULL,
  phone_prefix VARCHAR(10),
  is_active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE currencies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id),
  currency_code CHAR(3) NOT NULL,
  currency_name VARCHAR(100) NOT NULL,
  symbol VARCHAR(10) NOT NULL,
  decimal_precision SMALLINT NOT NULL DEFAULT 2 CHECK (decimal_precision BETWEEN 0 AND 6),
  rounding_mode VARCHAR(20) NOT NULL DEFAULT 'HALF_UP',
  status VARCHAR(20) NOT NULL DEFAULT 'active',
  UNIQUE (tenant_id, currency_code)
);

CREATE TABLE companies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  company_code VARCHAR(50) NOT NULL,
  company_name VARCHAR(200) NOT NULL,
  legal_name VARCHAR(255) NOT NULL,
  registration_number VARCHAR(100),
  tax_registration_number VARCHAR(100),
  base_currency_id UUID NOT NULL REFERENCES currencies(id),
  country_id UUID NOT NULL REFERENCES countries(id),
  address TEXT,
  phone VARCHAR(40),
  email VARCHAR(200),
  website VARCHAR(255),
  timezone VARCHAR(80) NOT NULL DEFAULT 'UTC',
  fiscal_year_start SMALLINT NOT NULL DEFAULT 4 CHECK (fiscal_year_start BETWEEN 1 AND 12),
  status VARCHAR(30) NOT NULL DEFAULT 'active',
  version BIGINT NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by UUID,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_by UUID,
  UNIQUE (tenant_id, company_code)
);

CREATE TABLE business_units (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id),
  company_id UUID NOT NULL REFERENCES companies(id),
  parent_business_unit_id UUID REFERENCES business_units(id),
  unit_code VARCHAR(50) NOT NULL,
  name VARCHAR(180) NOT NULL,
  description TEXT,
  status VARCHAR(30) NOT NULL DEFAULT 'active',
  version BIGINT NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (company_id, unit_code)
);

CREATE TABLE branches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id),
  company_id UUID NOT NULL REFERENCES companies(id),
  branch_code VARCHAR(50) NOT NULL,
  branch_name VARCHAR(180) NOT NULL,
  address TEXT,
  manager_id UUID,
  status VARCHAR(30) NOT NULL DEFAULT 'active',
  version BIGINT NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (company_id, branch_code)
);

CREATE TABLE departments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id),
  company_id UUID NOT NULL REFERENCES companies(id),
  parent_department_id UUID REFERENCES departments(id),
  department_code VARCHAR(50) NOT NULL,
  department_name VARCHAR(180) NOT NULL,
  manager_id UUID,
  status VARCHAR(30) NOT NULL DEFAULT 'active',
  version BIGINT NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (company_id, department_code)
);
```

### 2.2 Security, Users, Dynamic RBAC/ABAC & Audit
```sql
CREATE TABLE users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id),
  default_company_id UUID REFERENCES companies(id),
  default_branch_id UUID REFERENCES branches(id),
  default_department_id UUID REFERENCES departments(id),
  default_business_unit_id UUID REFERENCES business_units(id),
  manager_id UUID REFERENCES users(id),
  username VARCHAR(120) NOT NULL,
  email VARCHAR(255) NOT NULL,
  password_hash TEXT,
  full_name VARCHAR(200) NOT NULL,
  mfa_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  mfa_secret_encrypted TEXT,
  sso_provider VARCHAR(40), -- local, entra_id, google
  sso_subject_id VARCHAR(255),
  failed_login_attempts INT NOT NULL DEFAULT 0,
  locked_until TIMESTAMPTZ,
  security_version BIGINT NOT NULL DEFAULT 1,
  user_type VARCHAR(30) NOT NULL DEFAULT 'internal' CHECK (user_type IN ('super_admin','internal','customer_portal','vendor_portal','service_account')),
  status VARCHAR(30) NOT NULL DEFAULT 'active',
  version BIGINT NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (tenant_id, email)
);

CREATE TABLE user_company_access (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  branch_id UUID REFERENCES branches(id),
  business_unit_id UUID REFERENCES business_units(id),
  is_default BOOLEAN NOT NULL DEFAULT FALSE,
  status VARCHAR(30) NOT NULL DEFAULT 'active',
  UNIQUE (user_id, company_id)
);

CREATE TABLE teams (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id),
  company_id UUID NOT NULL REFERENCES companies(id),
  business_unit_id UUID NOT NULL REFERENCES business_units(id),
  team_name VARCHAR(150) NOT NULL,
  team_type VARCHAR(30) NOT NULL DEFAULT 'owner' CHECK (team_type IN ('owner','access')),
  status VARCHAR(30) NOT NULL DEFAULT 'active',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (company_id, team_name)
);

CREATE TABLE team_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id),
  team_id UUID NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  is_team_lead BOOLEAN NOT NULL DEFAULT FALSE,
  UNIQUE (team_id, user_id)
);

CREATE TABLE security_resources (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  module_code VARCHAR(80) NOT NULL,
  resource_code VARCHAR(120) NOT NULL UNIQUE, -- e.g. sales.sales_orders, finance.gl_entries
  display_name VARCHAR(150) NOT NULL,
  is_company_scoped BOOLEAN NOT NULL DEFAULT TRUE,
  is_ownership_scoped BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE permission_actions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  action_code VARCHAR(40) NOT NULL UNIQUE -- create, read, update, delete, assign, share, append, append_to, approve, reject, confirm, cancel, post, reverse, import, export, print, download, configure
);

CREATE TABLE access_scopes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  scope_code VARCHAR(40) NOT NULL UNIQUE, -- none, own, assigned, team, department, branch, business_unit, bu_descendants, company, tenant, custom
  rank_order INT NOT NULL
);

CREATE TABLE roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id),
  company_id UUID REFERENCES companies(id),
  role_code VARCHAR(80) NOT NULL,
  role_name VARCHAR(150) NOT NULL,
  description TEXT,
  is_system_role BOOLEAN NOT NULL DEFAULT FALSE,
  status VARCHAR(30) NOT NULL DEFAULT 'active',
  version BIGINT NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (tenant_id, role_code)
);

CREATE TABLE role_permissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id),
  role_id UUID NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
  resource_id UUID NOT NULL REFERENCES security_resources(id) ON DELETE CASCADE,
  action_id UUID NOT NULL REFERENCES permission_actions(id) ON DELETE CASCADE,
  access_scope_id UUID NOT NULL REFERENCES access_scopes(id),
  effect VARCHAR(10) NOT NULL DEFAULT 'allow' CHECK (effect IN ('allow','deny')),
  condition_ast JSONB,
  UNIQUE (role_id, resource_id, action_id)
);

CREATE TABLE user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role_id UUID NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
  company_id UUID REFERENCES companies(id),
  assigned_by UUID REFERENCES users(id),
  expires_at TIMESTAMPTZ,
  UNIQUE (user_id, role_id, company_id)
);

CREATE TABLE team_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id),
  team_id UUID NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
  role_id UUID NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
  UNIQUE (team_id, role_id)
);

CREATE TABLE record_shares (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id),
  company_id UUID NOT NULL REFERENCES companies(id),
  resource_code VARCHAR(120) NOT NULL,
  record_id UUID NOT NULL,
  principal_type VARCHAR(20) NOT NULL CHECK (principal_type IN ('user','team')),
  principal_id UUID NOT NULL,
  permissions_mask JSONB NOT NULL, -- {"read":true,"update":false,"share":false}
  shared_by UUID NOT NULL REFERENCES users(id),
  expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE field_security_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id),
  profile_name VARCHAR(150) NOT NULL,
  description TEXT,
  UNIQUE (tenant_id, profile_name)
);

CREATE TABLE field_security_permissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id),
  profile_id UUID NOT NULL REFERENCES field_security_profiles(id) ON DELETE CASCADE,
  resource_code VARCHAR(120) NOT NULL,
  field_name VARCHAR(120) NOT NULL,
  can_read BOOLEAN NOT NULL DEFAULT TRUE,
  can_create BOOLEAN NOT NULL DEFAULT FALSE,
  can_update BOOLEAN NOT NULL DEFAULT FALSE,
  mask_pattern VARCHAR(40), -- e.g. last4, redact, email_partial
  UNIQUE (profile_id, resource_code, field_name)
);

CREATE TABLE security_policies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id),
  policy_name VARCHAR(150) NOT NULL,
  policy_type VARCHAR(40) NOT NULL CHECK (policy_type IN ('abac_deny','sod','ip_allowlist','time_window','device_posture','dlp')),
  resource_code VARCHAR(120),
  action_code VARCHAR(40),
  rule_ast JSONB NOT NULL,
  priority INT NOT NULL DEFAULT 100,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE user_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  device_id UUID,
  ip_address INET,
  user_agent TEXT,
  is_revoked BOOLEAN NOT NULL DEFAULT FALSE,
  revoked_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE refresh_tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL REFERENCES user_sessions(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  parent_token_id UUID REFERENCES refresh_tokens(id),
  is_used BOOLEAN NOT NULL DEFAULT FALSE,
  is_revoked BOOLEAN NOT NULL DEFAULT FALSE,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id),
  company_id UUID,
  user_id UUID,
  device_id UUID,
  entity_type VARCHAR(120) NOT NULL,
  entity_id UUID,
  operation_type VARCHAR(40) NOT NULL,
  old_values JSONB,
  new_values JSONB,
  changed_fields TEXT[],
  correlation_id UUID NOT NULL,
  ip_address INET,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

### 2.3 Dynamic Metadata, Business Process Flow, Approvals & Workflows
```sql
CREATE TABLE meta_apps (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id),
  app_code VARCHAR(80) NOT NULL,
  app_name VARCHAR(150) NOT NULL,
  navigation_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  published_version INT NOT NULL DEFAULT 0,
  status VARCHAR(30) NOT NULL DEFAULT 'draft',
  version BIGINT NOT NULL DEFAULT 1,
  UNIQUE (tenant_id, app_code)
);

CREATE TABLE meta_tables (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id),
  table_name VARCHAR(100) NOT NULL,
  display_name VARCHAR(150) NOT NULL,
  is_system_protected BOOLEAN NOT NULL DEFAULT FALSE,
  ownership_type VARCHAR(30) NOT NULL DEFAULT 'user_team',
  enable_audit BOOLEAN NOT NULL DEFAULT TRUE,
  enable_offline BOOLEAN NOT NULL DEFAULT FALSE,
  published_snapshot JSONB,
  status VARCHAR(30) NOT NULL DEFAULT 'draft',
  version BIGINT NOT NULL DEFAULT 1,
  UNIQUE (tenant_id, table_name)
);

CREATE TABLE meta_columns (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id),
  meta_table_id UUID NOT NULL REFERENCES meta_tables(id) ON DELETE CASCADE,
  column_name VARCHAR(100) NOT NULL,
  display_name VARCHAR(150) NOT NULL,
  data_type VARCHAR(40) NOT NULL,
  config_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  formula_ast JSONB,
  is_required BOOLEAN NOT NULL DEFAULT FALSE,
  is_unique BOOLEAN NOT NULL DEFAULT FALSE,
  UNIQUE (meta_table_id, column_name)
);

CREATE TABLE meta_relationships (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id),
  source_table_id UUID NOT NULL REFERENCES meta_tables(id),
  target_table_id UUID NOT NULL REFERENCES meta_tables(id),
  relationship_type VARCHAR(20) NOT NULL CHECK (relationship_type IN ('1:1','1:N','N:1','N:N','self')),
  delete_behavior VARCHAR(20) NOT NULL DEFAULT 'restrict' CHECK (delete_behavior IN ('restrict','cascade_draft','set_null')),
  relation_name VARCHAR(120) NOT NULL
);

CREATE TABLE meta_forms (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id),
  meta_table_id UUID NOT NULL REFERENCES meta_tables(id) ON DELETE CASCADE,
  form_name VARCHAR(150) NOT NULL,
  layout_json JSONB NOT NULL,
  assigned_role_ids UUID[] NOT NULL DEFAULT '{}',
  is_published BOOLEAN NOT NULL DEFAULT FALSE,
  version BIGINT NOT NULL DEFAULT 1
);

CREATE TABLE meta_views (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id),
  meta_table_id UUID NOT NULL REFERENCES meta_tables(id) ON DELETE CASCADE,
  view_name VARCHAR(150) NOT NULL,
  view_scope VARCHAR(20) NOT NULL CHECK (view_scope IN ('system','public','personal','team','role')),
  owner_user_id UUID REFERENCES users(id),
  columns_json JSONB NOT NULL,
  filter_ast JSONB,
  sort_json JSONB,
  is_published BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE business_process_flows (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id),
  bpf_code VARCHAR(80) NOT NULL,
  entity_type VARCHAR(80) NOT NULL,
  stages_json JSONB NOT NULL, -- ordered stages, required fields, entry/exit gates
  version_number INT NOT NULL DEFAULT 1,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  UNIQUE (tenant_id, bpf_code, version_number)
);

CREATE TABLE bpf_instances (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id),
  bpf_id UUID NOT NULL REFERENCES business_process_flows(id),
  entity_type VARCHAR(80) NOT NULL,
  entity_id UUID NOT NULL,
  current_stage_key VARCHAR(80) NOT NULL,
  stage_history JSONB NOT NULL DEFAULT '[]'::jsonb,
  status VARCHAR(30) NOT NULL DEFAULT 'active',
  UNIQUE (entity_type, entity_id)
);

CREATE TABLE approval_workflows (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id),
  company_id UUID NOT NULL REFERENCES companies(id),
  entity_type VARCHAR(80) NOT NULL,
  workflow_name VARCHAR(150) NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE approval_workflow_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workflow_id UUID NOT NULL REFERENCES approval_workflows(id) ON DELETE CASCADE,
  version_number INT NOT NULL,
  monitored_fields TEXT[] NOT NULL DEFAULT '{}',
  rules_json JSONB NOT NULL,
  steps_json JSONB NOT NULL,
  is_published BOOLEAN NOT NULL DEFAULT FALSE,
  UNIQUE (workflow_id, version_number)
);

CREATE TABLE approval_instances (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id),
  company_id UUID NOT NULL REFERENCES companies(id),
  workflow_version_id UUID NOT NULL REFERENCES approval_workflow_versions(id),
  entity_type VARCHAR(80) NOT NULL,
  entity_id UUID NOT NULL,
  document_version BIGINT NOT NULL,
  current_step_order INT NOT NULL DEFAULT 1,
  status VARCHAR(30) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected','more_info_required','superseded','cancelled')),
  requested_by UUID NOT NULL REFERENCES users(id),
  requested_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at TIMESTAMPTZ
);

CREATE TABLE approval_instance_steps (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  approval_instance_id UUID NOT NULL REFERENCES approval_instances(id) ON DELETE CASCADE,
  step_order INT NOT NULL,
  step_mode VARCHAR(20) NOT NULL DEFAULT 'sequential' CHECK (step_mode IN ('sequential','parallel')),
  approver_user_id UUID REFERENCES users(id),
  approver_role_id UUID REFERENCES roles(id),
  due_at TIMESTAMPTZ,
  status VARCHAR(30) NOT NULL DEFAULT 'pending'
);

CREATE TABLE approval_actions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  approval_instance_id UUID NOT NULL REFERENCES approval_instances(id),
  step_id UUID NOT NULL REFERENCES approval_instance_steps(id),
  actor_user_id UUID NOT NULL REFERENCES users(id),
  action_type VARCHAR(30) NOT NULL CHECK (action_type IN ('approve','reject','request_info','delegate','reassign','escalate','resubmit')),
  comments TEXT,
  document_version_at_action BIGINT NOT NULL,
  acted_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE workflows (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id),
  company_id UUID REFERENCES companies(id),
  workflow_name VARCHAR(150) NOT NULL,
  trigger_event VARCHAR(100) NOT NULL,
  condition_ast JSONB NOT NULL,
  actions_json JSONB NOT NULL, -- allowlisted action types only
  max_depth SMALLINT NOT NULL DEFAULT 5,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  version_number INT NOT NULL DEFAULT 1
);

CREATE TABLE workflow_execution_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workflow_id UUID NOT NULL REFERENCES workflows(id),
  correlation_id UUID NOT NULL,
  entity_type VARCHAR(80) NOT NULL,
  entity_id UUID NOT NULL,
  idempotency_key VARCHAR(160) NOT NULL UNIQUE,
  status VARCHAR(30) NOT NULL,
  error_message TEXT,
  executed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

### 2.4 CRM & Extended Customer Engagement
```sql
CREATE TABLE addresses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id),
  address_type VARCHAR(30) NOT NULL CHECK (address_type IN ('billing','shipping','office','warehouse','home','other')),
  address_line_1 VARCHAR(255) NOT NULL,
  address_line_2 VARCHAR(255),
  city VARCHAR(120) NOT NULL,
  state VARCHAR(120),
  country_id UUID NOT NULL REFERENCES countries(id),
  postal_code VARCHAR(30),
  latitude NUMERIC(10,7),
  longitude NUMERIC(10,7),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id),
  company_id UUID NOT NULL REFERENCES companies(id),
  account_number VARCHAR(50) NOT NULL,
  account_name VARCHAR(255) NOT NULL,
  parent_account_id UUID REFERENCES accounts(id),
  primary_contact_id UUID,
  industry_code VARCHAR(80),
  relationship_type VARCHAR(40) NOT NULL DEFAULT 'prospect' CHECK (relationship_type IN ('prospect','customer','vendor','partner','competitor')),
  annual_revenue NUMERIC(18,4),
  employee_count INT,
  email VARCHAR(255),
  phone VARCHAR(50),
  website VARCHAR(255),
  owner_user_id UUID REFERENCES users(id),
  owner_team_id UUID REFERENCES teams(id),
  owning_business_unit_id UUID REFERENCES business_units(id),
  status VARCHAR(30) NOT NULL DEFAULT 'active',
  version BIGINT NOT NULL DEFAULT 1,
  deleted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by UUID REFERENCES users(id),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_by UUID REFERENCES users(id),
  CHECK (owner_user_id IS NOT NULL OR owner_team_id IS NOT NULL),
  UNIQUE (company_id, account_number)
);

CREATE TABLE contacts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id),
  company_id UUID NOT NULL REFERENCES companies(id),
  account_id UUID REFERENCES accounts(id),
  first_name VARCHAR(120) NOT NULL,
  last_name VARCHAR(120) NOT NULL,
  full_name VARCHAR(255) GENERATED ALWAYS AS (trim(first_name || ' ' || last_name)) STORED,
  job_title VARCHAR(150),
  email VARCHAR(255),
  phone VARCHAR(50),
  mobile_phone VARCHAR(50),
  preferred_contact_method VARCHAR(30) DEFAULT 'email',
  do_not_email BOOLEAN NOT NULL DEFAULT FALSE,
  do_not_call BOOLEAN NOT NULL DEFAULT FALSE,
  owner_user_id UUID REFERENCES users(id),
  owner_team_id UUID REFERENCES teams(id),
  owning_business_unit_id UUID REFERENCES business_units(id),
  status VARCHAR(30) NOT NULL DEFAULT 'active',
  version BIGINT NOT NULL DEFAULT 1,
  deleted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (owner_user_id IS NOT NULL OR owner_team_id IS NOT NULL)
);

CREATE TABLE campaigns (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id),
  company_id UUID NOT NULL REFERENCES companies(id),
  campaign_code VARCHAR(60) NOT NULL,
  campaign_name VARCHAR(200) NOT NULL,
  channel VARCHAR(50),
  budget_amount NUMERIC(18,4) DEFAULT 0,
  expected_revenue NUMERIC(18,4) DEFAULT 0,
  start_date DATE,
  end_date DATE,
  status VARCHAR(30) NOT NULL DEFAULT 'planned',
  UNIQUE (company_id, campaign_code)
);

CREATE TABLE leads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id),
  company_id UUID NOT NULL REFERENCES companies(id),
  branch_id UUID REFERENCES branches(id),
  lead_number VARCHAR(50) NOT NULL,
  subject VARCHAR(255) NOT NULL,
  first_name VARCHAR(120),
  last_name VARCHAR(120),
  company_name VARCHAR(255),
  account_id UUID REFERENCES accounts(id),
  contact_id UUID REFERENCES contacts(id),
  campaign_id UUID REFERENCES campaigns(id),
  email VARCHAR(255),
  phone VARCHAR(50),
  lead_source VARCHAR(60),
  lead_rating VARCHAR(20) CHECK (lead_rating IN ('hot','warm','cold')),
  lead_score INT NOT NULL DEFAULT 0,
  estimated_revenue NUMERIC(18,4) DEFAULT 0,
  budget_amount NUMERIC(18,4) DEFAULT 0,
  estimated_close_date DATE,
  customer_requirement TEXT,
  qualified_account_id UUID REFERENCES accounts(id),
  qualified_contact_id UUID REFERENCES contacts(id),
  qualified_opportunity_id UUID,
  qualification_date TIMESTAMPTZ,
  disqualification_reason TEXT,
  owner_user_id UUID REFERENCES users(id),
  owner_team_id UUID REFERENCES teams(id),
  owning_business_unit_id UUID REFERENCES business_units(id),
  status VARCHAR(30) NOT NULL DEFAULT 'new' CHECK (status IN ('new','working','qualified','disqualified')),
  version BIGINT NOT NULL DEFAULT 1,
  deleted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by UUID REFERENCES users(id),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_by UUID REFERENCES users(id),
  CHECK (owner_user_id IS NOT NULL OR owner_team_id IS NOT NULL),
  UNIQUE (company_id, lead_number)
);

CREATE TABLE opportunities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id),
  company_id UUID NOT NULL REFERENCES companies(id),
  branch_id UUID REFERENCES branches(id),
  opportunity_number VARCHAR(50) NOT NULL,
  opportunity_name VARCHAR(255) NOT NULL,
  account_id UUID NOT NULL REFERENCES accounts(id),
  contact_id UUID REFERENCES contacts(id),
  originating_lead_id UUID REFERENCES leads(id),
  campaign_id UUID REFERENCES campaigns(id),
  currency_id UUID NOT NULL REFERENCES currencies(id),
  price_list_id UUID,
  sales_stage_code VARCHAR(50) NOT NULL DEFAULT 'qualify',
  probability NUMERIC(5,2) NOT NULL DEFAULT 10 CHECK (probability BETWEEN 0 AND 100),
  estimated_revenue NUMERIC(18,4) NOT NULL DEFAULT 0,
  actual_revenue NUMERIC(18,4),
  estimated_close_date DATE,
  actual_close_date DATE,
  close_reason TEXT,
  owner_user_id UUID REFERENCES users(id),
  owner_team_id UUID REFERENCES teams(id),
  owning_business_unit_id UUID REFERENCES business_units(id),
  status VARCHAR(30) NOT NULL DEFAULT 'open' CHECK (status IN ('open','won','lost')),
  version BIGINT NOT NULL DEFAULT 1,
  deleted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by UUID REFERENCES users(id),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_by UUID REFERENCES users(id),
  CHECK (owner_user_id IS NOT NULL OR owner_team_id IS NOT NULL),
  UNIQUE (company_id, opportunity_number)
);

CREATE TABLE opportunity_lines (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id),
  opportunity_id UUID NOT NULL REFERENCES opportunities(id) ON DELETE CASCADE,
  item_id UUID NOT NULL,
  unit_id UUID NOT NULL,
  quantity NUMERIC(18,6) NOT NULL CHECK (quantity > 0),
  unit_price NUMERIC(18,4) NOT NULL CHECK (unit_price >= 0),
  discount_amount NUMERIC(18,4) NOT NULL DEFAULT 0,
  tax_amount NUMERIC(18,4) NOT NULL DEFAULT 0,
  line_total NUMERIC(18,4) NOT NULL DEFAULT 0
);

CREATE TABLE activities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id),
  company_id UUID NOT NULL REFERENCES companies(id),
  activity_number VARCHAR(50) NOT NULL,
  activity_type VARCHAR(30) NOT NULL CHECK (activity_type IN ('call','email','appointment','task')),
  subject VARCHAR(255) NOT NULL,
  regarding_record_type VARCHAR(80) NOT NULL,
  regarding_record_id UUID NOT NULL,
  scheduled_start TIMESTAMPTZ,
  scheduled_end TIMESTAMPTZ,
  actual_end TIMESTAMPTZ,
  priority VARCHAR(20) DEFAULT 'normal',
  owner_user_id UUID REFERENCES users(id),
  owner_team_id UUID REFERENCES teams(id),
  status VARCHAR(30) NOT NULL DEFAULT 'open',
  version BIGINT NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (company_id, activity_number)
);

CREATE TABLE record_followers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  record_type VARCHAR(80) NOT NULL,
  record_id UUID NOT NULL,
  followed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, record_type, record_id)
);

CREATE TABLE record_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id),
  record_type VARCHAR(80) NOT NULL,
  record_id UUID NOT NULL,
  assigned_user_id UUID REFERENCES users(id),
  assigned_team_id UUID REFERENCES teams(id),
  assigned_by UUID NOT NULL REFERENCES users(id),
  assigned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  status VARCHAR(20) NOT NULL DEFAULT 'active'
);
```

### 2.5 Shared ERP Master Data (Customers, Vendors, Items, Prices, Taxes, Numbering)
```sql
CREATE TABLE number_sequences (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id),
  company_id UUID NOT NULL REFERENCES companies(id),
  sequence_code VARCHAR(60) NOT NULL, -- SO, PO, GRN, INV, JE, CUST, VEND
  prefix VARCHAR(20) NOT NULL,
  next_number BIGINT NOT NULL DEFAULT 1,
  padding_length SMALLINT NOT NULL DEFAULT 6,
  reset_policy VARCHAR(20) NOT NULL DEFAULT 'yearly',
  UNIQUE (company_id, sequence_code)
);

CREATE TABLE payment_terms (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id),
  term_code VARCHAR(40) NOT NULL,
  term_name VARCHAR(120) NOT NULL,
  due_days INT NOT NULL DEFAULT 0 CHECK (due_days >= 0),
  UNIQUE (tenant_id, term_code)
);

CREATE TABLE tax_groups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id),
  company_id UUID NOT NULL REFERENCES companies(id),
  group_code VARCHAR(40) NOT NULL,
  group_name VARCHAR(120) NOT NULL,
  UNIQUE (company_id, group_code)
);

CREATE TABLE tax_rates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id),
  company_id UUID NOT NULL REFERENCES companies(id),
  tax_group_id UUID NOT NULL REFERENCES tax_groups(id),
  tax_code VARCHAR(40) NOT NULL,
  tax_name VARCHAR(120) NOT NULL,
  rate_percentage NUMERIC(9,4) NOT NULL CHECK (rate_percentage >= 0),
  is_recoverable BOOLEAN NOT NULL DEFAULT TRUE,
  is_inclusive BOOLEAN NOT NULL DEFAULT FALSE,
  effective_from DATE NOT NULL,
  effective_to DATE,
  output_tax_account_id UUID NOT NULL,
  input_tax_account_id UUID NOT NULL
);

CREATE TABLE customers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id),
  company_id UUID NOT NULL REFERENCES companies(id),
  customer_number VARCHAR(50) NOT NULL,
  account_id UUID NOT NULL REFERENCES accounts(id),
  contact_id UUID REFERENCES contacts(id),
  customer_name VARCHAR(255) NOT NULL,
  receivable_account_id UUID NOT NULL,
  currency_id UUID NOT NULL REFERENCES currencies(id),
  payment_term_id UUID REFERENCES payment_terms(id),
  tax_group_id UUID REFERENCES tax_groups(id),
  credit_limit NUMERIC(18,4) NOT NULL DEFAULT 0,
  is_credit_blocked BOOLEAN NOT NULL DEFAULT FALSE,
  billing_address_id UUID REFERENCES addresses(id),
  shipping_address_id UUID REFERENCES addresses(id),
  salesperson_id UUID REFERENCES users(id),
  status VARCHAR(30) NOT NULL DEFAULT 'active',
  version BIGINT NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (company_id, customer_number),
  UNIQUE (company_id, account_id)
);

CREATE TABLE vendors (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id),
  company_id UUID NOT NULL REFERENCES companies(id),
  vendor_number VARCHAR(50) NOT NULL,
  account_id UUID REFERENCES accounts(id),
  vendor_name VARCHAR(255) NOT NULL,
  payable_account_id UUID NOT NULL,
  currency_id UUID NOT NULL REFERENCES currencies(id),
  payment_term_id UUID REFERENCES payment_terms(id),
  tax_group_id UUID REFERENCES tax_groups(id),
  tax_registration_number VARCHAR(100),
  credit_limit NUMERIC(18,4) NOT NULL DEFAULT 0,
  lead_time_days INT NOT NULL DEFAULT 0,
  billing_address_id UUID REFERENCES addresses(id),
  status VARCHAR(30) NOT NULL DEFAULT 'active',
  version BIGINT NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (company_id, vendor_number)
);

CREATE TABLE vendor_bank_accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id),
  vendor_id UUID NOT NULL REFERENCES vendors(id) ON DELETE CASCADE,
  bank_name VARCHAR(150) NOT NULL,
  account_holder_name VARCHAR(200) NOT NULL,
  account_number_encrypted TEXT NOT NULL,
  account_number_last4 VARCHAR(4) NOT NULL,
  routing_code_encrypted TEXT,
  swift_code VARCHAR(30),
  currency_id UUID NOT NULL REFERENCES currencies(id),
  status VARCHAR(30) NOT NULL DEFAULT 'active'
);

CREATE TABLE units_of_measure (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id),
  uom_code VARCHAR(30) NOT NULL,
  uom_name VARCHAR(100) NOT NULL,
  uom_category VARCHAR(40) NOT NULL, -- count, weight, length, volume, time
  UNIQUE (tenant_id, uom_code)
);

CREATE TABLE items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id),
  company_id UUID NOT NULL REFERENCES companies(id),
  item_number VARCHAR(60) NOT NULL,
  item_name VARCHAR(255) NOT NULL,
  description TEXT,
  item_type VARCHAR(30) NOT NULL CHECK (item_type IN ('inventory','non_inventory','service','raw_material','finished_goods','semi_finished','consumable')),
  barcode VARCHAR(120),
  base_unit_id UUID NOT NULL REFERENCES units_of_measure(id),
  purchase_unit_id UUID NOT NULL REFERENCES units_of_measure(id),
  sales_unit_id UUID NOT NULL REFERENCES units_of_measure(id),
  costing_method VARCHAR(30) NOT NULL DEFAULT 'fifo' CHECK (costing_method IN ('fifo','weighted_average','standard')),
  standard_cost NUMERIC(18,4) NOT NULL DEFAULT 0,
  default_purchase_price NUMERIC(18,4) NOT NULL DEFAULT 0,
  default_sales_price NUMERIC(18,4) NOT NULL DEFAULT 0,
  inventory_account_id UUID,
  revenue_account_id UUID,
  cogs_account_id UUID,
  purchase_expense_account_id UUID,
  grni_account_id UUID,
  tax_group_id UUID REFERENCES tax_groups(id),
  reorder_level NUMERIC(18,6) NOT NULL DEFAULT 0,
  reorder_quantity NUMERIC(18,6) NOT NULL DEFAULT 0,
  safety_stock_quantity NUMERIC(18,6) NOT NULL DEFAULT 0,
  tracking_type VARCHAR(20) NOT NULL DEFAULT 'none' CHECK (tracking_type IN ('none','lot','serial')),
  is_purchasable BOOLEAN NOT NULL DEFAULT TRUE,
  is_sellable BOOLEAN NOT NULL DEFAULT TRUE,
  is_stockable BOOLEAN NOT NULL DEFAULT TRUE,
  status VARCHAR(30) NOT NULL DEFAULT 'active',
  version BIGINT NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (company_id, item_number)
);
```

### 2.6 Finance, General Ledger, AR, AP & Banking
```sql
CREATE TABLE financial_years (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id),
  company_id UUID NOT NULL REFERENCES companies(id),
  year_name VARCHAR(60) NOT NULL,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'open' CHECK (status IN ('open','closed')),
  CHECK (end_date >= start_date),
  UNIQUE (company_id, year_name)
);

CREATE TABLE accounting_periods (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id),
  company_id UUID NOT NULL REFERENCES companies(id),
  financial_year_id UUID NOT NULL REFERENCES financial_years(id),
  period_name VARCHAR(60) NOT NULL,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  is_closed BOOLEAN NOT NULL DEFAULT FALSE,
  closed_by UUID REFERENCES users(id),
  closed_at TIMESTAMPTZ,
  CHECK (end_date >= start_date),
  UNIQUE (company_id, period_name)
);

CREATE TABLE gl_accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id),
  company_id UUID NOT NULL REFERENCES companies(id),
  account_number VARCHAR(40) NOT NULL,
  account_name VARCHAR(200) NOT NULL,
  account_type VARCHAR(20) NOT NULL CHECK (account_type IN ('asset','liability','equity','revenue','expense')),
  parent_account_id UUID REFERENCES gl_accounts(id),
  account_category VARCHAR(80),
  allow_direct_posting BOOLEAN NOT NULL DEFAULT TRUE,
  is_control_account BOOLEAN NOT NULL DEFAULT FALSE,
  normal_balance VARCHAR(10) NOT NULL CHECK (normal_balance IN ('debit','credit')),
  status VARCHAR(20) NOT NULL DEFAULT 'active',
  UNIQUE (company_id, account_number)
);

CREATE TABLE posting_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id),
  company_id UUID NOT NULL REFERENCES companies(id),
  posting_number VARCHAR(60) NOT NULL,
  source_document_type VARCHAR(80) NOT NULL,
  source_document_id UUID NOT NULL,
  posting_date DATE NOT NULL,
  accounting_period_id UUID NOT NULL REFERENCES accounting_periods(id),
  idempotency_key VARCHAR(160) NOT NULL UNIQUE,
  total_debit NUMERIC(18,4) NOT NULL,
  total_credit NUMERIC(18,4) NOT NULL,
  posting_status VARCHAR(20) NOT NULL DEFAULT 'posted' CHECK (posting_status IN ('posted','reversed')),
  reversal_transaction_id UUID REFERENCES posting_transactions(id),
  posted_by UUID NOT NULL REFERENCES users(id),
  posted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (total_debit = total_credit AND total_debit >= 0),
  UNIQUE (company_id, posting_number)
);

CREATE TABLE gl_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id),
  company_id UUID NOT NULL REFERENCES companies(id),
  branch_id UUID REFERENCES branches(id),
  entry_number VARCHAR(60) NOT NULL,
  posting_transaction_id UUID NOT NULL REFERENCES posting_transactions(id),
  gl_account_id UUID NOT NULL REFERENCES gl_accounts(id),
  source_document_type VARCHAR(80) NOT NULL,
  source_document_id UUID NOT NULL,
  source_document_line_id UUID,
  document_number VARCHAR(80) NOT NULL,
  posting_date DATE NOT NULL,
  description TEXT,
  currency_id UUID NOT NULL REFERENCES currencies(id),
  exchange_rate NUMERIC(18,6) NOT NULL DEFAULT 1,
  debit_amount NUMERIC(18,4) NOT NULL DEFAULT 0 CHECK (debit_amount >= 0),
  credit_amount NUMERIC(18,4) NOT NULL DEFAULT 0 CHECK (credit_amount >= 0),
  debit_base_amount NUMERIC(18,4) NOT NULL DEFAULT 0 CHECK (debit_base_amount >= 0),
  credit_base_amount NUMERIC(18,4) NOT NULL DEFAULT 0 CHECK (credit_base_amount >= 0),
  reversal_of_id UUID REFERENCES gl_entries(id),
  posted_by UUID NOT NULL REFERENCES users(id),
  posted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK ((debit_base_amount > 0 AND credit_base_amount = 0) OR (credit_base_amount > 0 AND debit_base_amount = 0))
);

CREATE TABLE customer_ledger_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id),
  company_id UUID NOT NULL REFERENCES companies(id),
  customer_id UUID NOT NULL REFERENCES customers(id),
  posting_transaction_id UUID NOT NULL REFERENCES posting_transactions(id),
  document_type VARCHAR(40) NOT NULL CHECK (document_type IN ('invoice','credit_note','payment','refund','reversal')),
  document_id UUID NOT NULL,
  document_number VARCHAR(80) NOT NULL,
  posting_date DATE NOT NULL,
  due_date DATE,
  currency_id UUID NOT NULL REFERENCES currencies(id),
  original_amount NUMERIC(18,4) NOT NULL,
  amount_base_currency NUMERIC(18,4) NOT NULL,
  signed_amount NUMERIC(18,4) NOT NULL,
  remaining_amount NUMERIC(18,4) NOT NULL,
  is_open BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE customer_payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id),
  company_id UUID NOT NULL REFERENCES companies(id),
  payment_number VARCHAR(60) NOT NULL,
  customer_id UUID NOT NULL REFERENCES customers(id),
  bank_account_id UUID NOT NULL,
  payment_date DATE NOT NULL,
  posting_date DATE NOT NULL,
  currency_id UUID NOT NULL REFERENCES currencies(id),
  exchange_rate NUMERIC(18,6) NOT NULL DEFAULT 1,
  amount NUMERIC(18,4) NOT NULL CHECK (amount > 0),
  payment_method VARCHAR(40) NOT NULL,
  reference_number VARCHAR(100),
  posting_status VARCHAR(20) NOT NULL DEFAULT 'unposted',
  version BIGINT NOT NULL DEFAULT 1,
  UNIQUE (company_id, payment_number)
);

CREATE TABLE customer_payment_applications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id),
  company_id UUID NOT NULL REFERENCES companies(id),
  payment_ledger_entry_id UUID NOT NULL REFERENCES customer_ledger_entries(id),
  invoice_ledger_entry_id UUID NOT NULL REFERENCES customer_ledger_entries(id),
  applied_amount NUMERIC(18,4) NOT NULL CHECK (applied_amount > 0),
  applied_base_amount NUMERIC(18,4) NOT NULL CHECK (applied_base_amount > 0),
  realized_exchange_gain_loss NUMERIC(18,4) NOT NULL DEFAULT 0,
  application_date DATE NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'active'
);

CREATE TABLE vendor_ledger_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id),
  company_id UUID NOT NULL REFERENCES companies(id),
  vendor_id UUID NOT NULL REFERENCES vendors(id),
  posting_transaction_id UUID NOT NULL REFERENCES posting_transactions(id),
  document_type VARCHAR(40) NOT NULL CHECK (document_type IN ('invoice','debit_note','payment','refund','reversal')),
  document_id UUID NOT NULL,
  document_number VARCHAR(80) NOT NULL,
  posting_date DATE NOT NULL,
  due_date DATE,
  currency_id UUID NOT NULL REFERENCES currencies(id),
  original_amount NUMERIC(18,4) NOT NULL,
  amount_base_currency NUMERIC(18,4) NOT NULL,
  signed_amount NUMERIC(18,4) NOT NULL,
  remaining_amount NUMERIC(18,4) NOT NULL,
  is_open BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE vendor_payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id),
  company_id UUID NOT NULL REFERENCES companies(id),
  payment_number VARCHAR(60) NOT NULL,
  vendor_id UUID NOT NULL REFERENCES vendors(id),
  bank_account_id UUID NOT NULL,
  payment_date DATE NOT NULL,
  posting_date DATE NOT NULL,
  currency_id UUID NOT NULL REFERENCES currencies(id),
  exchange_rate NUMERIC(18,6) NOT NULL DEFAULT 1,
  amount NUMERIC(18,4) NOT NULL CHECK (amount > 0),
  payment_method VARCHAR(40) NOT NULL,
  reference_number VARCHAR(100),
  approval_status VARCHAR(30) NOT NULL DEFAULT 'not_required',
  posting_status VARCHAR(20) NOT NULL DEFAULT 'unposted',
  version BIGINT NOT NULL DEFAULT 1,
  UNIQUE (company_id, payment_number)
);

CREATE TABLE vendor_payment_applications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id),
  company_id UUID NOT NULL REFERENCES companies(id),
  payment_ledger_entry_id UUID NOT NULL REFERENCES vendor_ledger_entries(id),
  invoice_ledger_entry_id UUID NOT NULL REFERENCES vendor_ledger_entries(id),
  applied_amount NUMERIC(18,4) NOT NULL CHECK (applied_amount > 0),
  applied_base_amount NUMERIC(18,4) NOT NULL CHECK (applied_base_amount > 0),
  realized_exchange_gain_loss NUMERIC(18,4) NOT NULL DEFAULT 0,
  application_date DATE NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'active'
);

CREATE TABLE bank_accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id),
  company_id UUID NOT NULL REFERENCES companies(id),
  bank_name VARCHAR(150) NOT NULL,
  account_name VARCHAR(150) NOT NULL,
  account_number_encrypted TEXT NOT NULL,
  account_number_last4 VARCHAR(4) NOT NULL,
  routing_code_encrypted TEXT,
  swift_code VARCHAR(30),
  currency_id UUID NOT NULL REFERENCES currencies(id),
  gl_account_id UUID NOT NULL REFERENCES gl_accounts(id),
  status VARCHAR(20) NOT NULL DEFAULT 'active'
);

CREATE TABLE bank_ledger_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id),
  company_id UUID NOT NULL REFERENCES companies(id),
  bank_account_id UUID NOT NULL REFERENCES bank_accounts(id),
  posting_transaction_id UUID NOT NULL REFERENCES posting_transactions(id),
  document_type VARCHAR(40) NOT NULL,
  document_id UUID NOT NULL,
  transaction_date DATE NOT NULL,
  posting_date DATE NOT NULL,
  reference_number VARCHAR(100),
  debit_amount NUMERIC(18,4) NOT NULL DEFAULT 0,
  credit_amount NUMERIC(18,4) NOT NULL DEFAULT 0,
  signed_amount NUMERIC(18,4) NOT NULL,
  reconciliation_status VARCHAR(20) NOT NULL DEFAULT 'unreconciled' CHECK (reconciliation_status IN ('unreconciled','matched','reconciled'))
);
```

### 2.7 Inventory, Warehouse, Sales & Purchase Execution Tables
```sql
CREATE TABLE warehouses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id),
  company_id UUID NOT NULL REFERENCES companies(id),
  branch_id UUID REFERENCES branches(id),
  warehouse_code VARCHAR(40) NOT NULL,
  warehouse_name VARCHAR(150) NOT NULL,
  address_id UUID REFERENCES addresses(id),
  allow_negative_stock BOOLEAN NOT NULL DEFAULT FALSE,
  is_in_transit_virtual BOOLEAN NOT NULL DEFAULT FALSE,
  status VARCHAR(20) NOT NULL DEFAULT 'active',
  UNIQUE (company_id, warehouse_code)
);

CREATE TABLE warehouse_bins (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id),
  warehouse_id UUID NOT NULL REFERENCES warehouses(id) ON DELETE CASCADE,
  bin_code VARCHAR(40) NOT NULL,
  bin_name VARCHAR(120) NOT NULL,
  bin_type VARCHAR(30) NOT NULL DEFAULT 'standard' CHECK (bin_type IN ('standard','receiving','quarantine','damaged','dispatch')),
  capacity NUMERIC(18,6),
  status VARCHAR(20) NOT NULL DEFAULT 'active',
  UNIQUE (warehouse_id, bin_code)
);

CREATE TABLE stock_movements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id),
  company_id UUID NOT NULL REFERENCES companies(id),
  movement_number VARCHAR(60) NOT NULL,
  movement_type VARCHAR(40) NOT NULL,
  item_id UUID NOT NULL REFERENCES items(id),
  warehouse_id UUID NOT NULL REFERENCES warehouses(id),
  bin_id UUID REFERENCES warehouse_bins(id),
  lot_id UUID,
  serial_id UUID,
  source_document_type VARCHAR(80) NOT NULL,
  source_document_id UUID NOT NULL,
  source_document_line_id UUID,
  posting_date DATE NOT NULL,
  quantity_in NUMERIC(18,6) NOT NULL DEFAULT 0 CHECK (quantity_in >= 0),
  quantity_out NUMERIC(18,6) NOT NULL DEFAULT 0 CHECK (quantity_out >= 0),
  signed_quantity NUMERIC(18,6) NOT NULL,
  unit_cost NUMERIC(18,6) NOT NULL DEFAULT 0,
  total_cost NUMERIC(18,4) NOT NULL DEFAULT 0,
  base_unit_id UUID NOT NULL REFERENCES units_of_measure(id),
  transaction_group_id UUID NOT NULL,
  reversal_of_id UUID REFERENCES stock_movements(id),
  posted_by UUID NOT NULL REFERENCES users(id),
  posted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (company_id, movement_number)
);

CREATE TABLE inventory_balances (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id),
  company_id UUID NOT NULL REFERENCES companies(id),
  item_id UUID NOT NULL REFERENCES items(id),
  warehouse_id UUID NOT NULL REFERENCES warehouses(id),
  bin_id UUID REFERENCES warehouse_bins(id),
  lot_id UUID,
  on_hand_quantity NUMERIC(18,6) NOT NULL DEFAULT 0,
  reserved_quantity NUMERIC(18,6) NOT NULL DEFAULT 0 CHECK (reserved_quantity >= 0),
  available_quantity NUMERIC(18,6) GENERATED ALWAYS AS (on_hand_quantity - reserved_quantity) STORED,
  inventory_value NUMERIC(18,4) NOT NULL DEFAULT 0,
  last_transaction_at TIMESTAMPTZ,
  version BIGINT NOT NULL DEFAULT 1,
  UNIQUE (item_id, warehouse_id, bin_id, lot_id)
);

CREATE TABLE inventory_cost_layers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id),
  company_id UUID NOT NULL REFERENCES companies(id),
  item_id UUID NOT NULL REFERENCES items(id),
  warehouse_id UUID NOT NULL REFERENCES warehouses(id),
  source_stock_movement_id UUID NOT NULL REFERENCES stock_movements(id),
  original_quantity NUMERIC(18,6) NOT NULL CHECK (original_quantity > 0),
  remaining_quantity NUMERIC(18,6) NOT NULL CHECK (remaining_quantity >= 0),
  unit_cost NUMERIC(18,6) NOT NULL CHECK (unit_cost >= 0),
  original_value NUMERIC(18,4) NOT NULL,
  remaining_value NUMERIC(18,4) NOT NULL,
  posting_date DATE NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE inventory_cost_allocations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id),
  outbound_stock_movement_id UUID NOT NULL REFERENCES stock_movements(id),
  inbound_cost_layer_id UUID NOT NULL REFERENCES inventory_cost_layers(id),
  allocated_quantity NUMERIC(18,6) NOT NULL CHECK (allocated_quantity > 0),
  unit_cost NUMERIC(18,6) NOT NULL,
  allocated_cost NUMERIC(18,4) NOT NULL
);

CREATE TABLE stock_reservations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id),
  company_id UUID NOT NULL REFERENCES companies(id),
  item_id UUID NOT NULL REFERENCES items(id),
  warehouse_id UUID NOT NULL REFERENCES warehouses(id),
  sales_order_line_id UUID,
  production_material_id UUID,
  reserved_quantity NUMERIC(18,6) NOT NULL CHECK (reserved_quantity > 0),
  consumed_quantity NUMERIC(18,6) NOT NULL DEFAULT 0 CHECK (consumed_quantity >= 0),
  expires_at TIMESTAMPTZ,
  status VARCHAR(20) NOT NULL DEFAULT 'active' CHECK (status IN ('active','partially_consumed','consumed','released','expired')),
  CHECK (consumed_quantity <= reserved_quantity)
);
```

*(Sales, Purchase, Manufacturing, Fixed Assets, Budgets, Projects, HR, Customer Service, Outbox `domain_events`, and Offline `sync_*` tables follow the exact same UUID + `tenant_id` + `company_id` + `NUMERIC` + `version` convention and are detailed in full column-level specifications in `DATABASE_DATA_DICTIONARY.md`.)*

### 2.8 Transactional Outbox & Offline Synchronization
```sql
CREATE TABLE domain_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id),
  company_id UUID,
  event_type VARCHAR(100) NOT NULL,
  aggregate_type VARCHAR(80) NOT NULL,
  aggregate_id UUID NOT NULL,
  payload JSONB NOT NULL,
  correlation_id UUID NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','published','failed','dead_letter')),
  retry_count INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  published_at TIMESTAMPTZ
);

CREATE TABLE processed_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  consumer_name VARCHAR(120) NOT NULL,
  event_id UUID NOT NULL REFERENCES domain_events(id) ON DELETE CASCADE,
  processed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (consumer_name, event_id)
);

CREATE TABLE registered_devices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id),
  user_id UUID NOT NULL REFERENCES users(id),
  device_identifier VARCHAR(200) NOT NULL,
  device_name VARCHAR(150),
  platform VARCHAR(20) NOT NULL CHECK (platform IN ('web','android','ios')),
  app_version VARCHAR(40),
  last_sync_at TIMESTAMPTZ,
  offline_auth_expires_at TIMESTAMPTZ,
  is_revoked BOOLEAN NOT NULL DEFAULT FALSE,
  UNIQUE (tenant_id, user_id, device_identifier)
);

CREATE TABLE sync_change_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sequence_number BIGSERIAL NOT NULL UNIQUE,
  tenant_id UUID NOT NULL REFERENCES tenants(id),
  company_id UUID,
  entity_type VARCHAR(80) NOT NULL,
  entity_id UUID NOT NULL,
  operation_type VARCHAR(20) NOT NULL CHECK (operation_type IN ('upsert','delete','access_revoked')),
  record_version BIGINT NOT NULL,
  changed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE sync_operations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  operation_id UUID NOT NULL UNIQUE, -- client idempotency key
  device_id UUID NOT NULL REFERENCES registered_devices(id),
  tenant_id UUID NOT NULL REFERENCES tenants(id),
  user_id UUID NOT NULL REFERENCES users(id),
  entity_type VARCHAR(80) NOT NULL,
  entity_id UUID NOT NULL,
  operation_type VARCHAR(20) NOT NULL,
  payload JSONB NOT NULL,
  base_version BIGINT,
  operation_status VARCHAR(20) NOT NULL DEFAULT 'received' CHECK (operation_status IN ('received','applied','conflict','rejected','failed')),
  retry_count INT NOT NULL DEFAULT 0,
  error_message TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  processed_at TIMESTAMPTZ
);

CREATE TABLE sync_checkpoints (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  device_id UUID NOT NULL REFERENCES registered_devices(id),
  user_id UUID NOT NULL REFERENCES users(id),
  last_processed_sequence BIGINT NOT NULL DEFAULT 0,
  last_successful_sync_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (device_id, user_id)
);

CREATE TABLE sync_conflicts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES tenants(id),
  operation_id UUID NOT NULL REFERENCES sync_operations(operation_id),
  entity_type VARCHAR(80) NOT NULL,
  entity_id UUID NOT NULL,
  client_version BIGINT NOT NULL,
  server_version BIGINT NOT NULL,
  client_data JSONB NOT NULL,
  server_data JSONB NOT NULL,
  resolution_status VARCHAR(30) NOT NULL DEFAULT 'pending' CHECK (resolution_status IN ('pending','resolved_client','resolved_server','resolved_merged')),
  resolved_by UUID REFERENCES users(id),
  resolved_at TIMESTAMPTZ
);
```

---

## 3. Mandatory Indexing Strategy
- Every tenant-scoped table: `CREATE INDEX idx_<table>_tenant_company ON <table> (tenant_id, company_id);`
- Document tables: `UNIQUE (company_id, <doc_number>)` + `INDEX (company_id, posting_date)` + `INDEX (company_id, status)`.
- Ownership tables: `INDEX (tenant_id, owner_user_id)` + `INDEX (tenant_id, owner_team_id)` + `INDEX (tenant_id, owning_business_unit_id)`.
- Sync delta pull: `INDEX idx_sync_changelog_seq ON sync_change_log (tenant_id, sequence_number)`.
- Outbox worker poll: `CREATE INDEX idx_domain_events_pending ON domain_events (created_at) WHERE status = 'pending';`.
