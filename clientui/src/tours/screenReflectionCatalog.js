/**
 * Complete Screen & Cross-Module Reflection Registry for all Admin & User Portal routes.
 * Every reflection listed here is backed by actual ERPCRMServer controllers & stockSyncService.js behavior.
 */

export const SCREEN_CATALOG = [
  // ── Dashboard ─────────────────────────────────────────────────────────────
  {
    match: ["/Admin", "/user"],
    exact: true,
    module: "Dashboard",
    title: "Executive & Operations Dashboard",
    whatIs: "Live summary of leads, opportunities, sales orders, stock alerts, and recent business activity.",
    howWorks: "Aggregates committed CRM, Sales, Purchase, and Inventory records authorized for your role and company.",
    reflections: [
      { label: "Leads", route: "/Admin/Leads", effect: "Lead counts & conversion stats reflect here" },
      { label: "Sales Orders", route: "/Admin/ERP/SalesOrders", effect: "Order totals reflect in sales KPIs" },
      { label: "Product Stock", route: "/Admin/ERP/ProductStock", effect: "Low-stock & warehouse totals reflect here" },
    ],
  },

  // ── CRM ───────────────────────────────────────────────────────────────────
  {
    match: ["/Admin/Accounts", "/user/accounts"],
    module: "CRM",
    title: "Accounts",
    whatIs: "B2B/B2C organizations and customer/prospect company profiles.",
    howWorks: "Stores company details, industry, owner, and links to Contacts, Leads, and Opportunities.",
    reflections: [
      { label: "Contacts", route: "/Admin/Contact", effect: "Contacts link directly to Accounts" },
      { label: "Opportunities", route: "/Admin/Opportunities", effect: "Deals track against each Account" },
      { label: "Invoices", route: "/Admin/Invoices", effect: "Account billing & invoices appear here" },
    ],
  },
  {
    match: ["/Admin/Contact", "/user/contacts"],
    module: "CRM",
    title: "Contacts",
    whatIs: "Individual people (decision makers, buyers, stakeholders) associated with Accounts.",
    howWorks: "Manage emails, phone numbers, job titles, and communication preferences.",
    reflections: [
      { label: "Accounts", route: "/Admin/Accounts", effect: "Shows under parent Account contacts" },
      { label: "Opportunities", route: "/Admin/Opportunities", effect: "Selectable as deal contact" },
      { label: "Cases", route: "/Admin/Cases", effect: "Support cases link to Contacts" },
    ],
  },
  {
    match: ["/Admin/Leads", "/user/leads"],
    module: "CRM",
    title: "Leads",
    whatIs: "Unqualified incoming prospects and sales inquiries.",
    howWorks: "Capture prospects and click Qualify inside a transaction to convert them into Account + Contact + Opportunity (zero stock/GL posting).",
    reflections: [
      { label: "Accounts", route: "/Admin/Accounts", effect: "Lead Qualification creates/links Account" },
      { label: "Contacts", route: "/Admin/Contact", effect: "Lead Qualification creates/links Contact" },
      { label: "Opportunities", route: "/Admin/Opportunities", effect: "Creates linked Opportunity record" },
    ],
  },
  {
    match: ["/Admin/Opportunities", "/user/opportunities"],
    module: "CRM",
    title: "Opportunities",
    whatIs: "Qualified sales deals progressing through pipeline stages.",
    howWorks: "Track stage, probability, products, and Win/Lose outcome. Winning enables Quotes without prematurely recognizing accounting revenue.",
    reflections: [
      { label: "Quotes", route: "/Admin/Quotes", effect: "Won/active deals generate Sales Quotes" },
      { label: "PreSales", route: "/Admin/PreSales", effect: "Technical presales tasks link here" },
      { label: "Dashboard", route: "/Admin", effect: "Pipeline value updates dashboard KPIs" },
    ],
  },
  {
    match: ["/Admin/Activities", "/user/activities"],
    module: "CRM",
    title: "Activities",
    whatIs: "Calls, meetings, emails, and follow-up tasks linked to CRM records.",
    howWorks: "Schedule and complete follow-ups with reminders and ownership tracking.",
    reflections: [
      { label: "Leads", route: "/Admin/Leads", effect: "Follow-up timeline reflects on Lead" },
      { label: "Opportunities", route: "/Admin/Opportunities", effect: "Activity history shows on deal" },
    ],
  },
  {
    match: ["/Admin/Quotes", "/user/quotes"],
    module: "CRM",
    title: "CRM Quotes",
    whatIs: "Commercial price proposals created for Opportunities and Accounts.",
    howWorks: "Draft and share pricing proposals; accepted quotes feed CRM Invoices.",
    reflections: [
      { label: "Invoices", route: "/Admin/Invoices", effect: "Accepted quotes convert to CRM Invoices" },
      { label: "Opportunities", route: "/Admin/Opportunities", effect: "Quote status visible on Opportunity" },
    ],
  },
  {
    match: ["/Admin/Invoices", "/user/invoices"],
    module: "CRM",
    title: "CRM Invoices",
    whatIs: "Customer billing records linked to Quotes, Opportunities, and Accounts.",
    howWorks: "Tracks invoice totals, due dates, and Pending / Partial / Paid / Overdue status.",
    reflections: [
      { label: "Payments", route: "/Admin/Payments", effect: "Recorded payments settle Invoice balance" },
      { label: "Accounts", route: "/Admin/Accounts", effect: "Customer billing history updates" },
    ],
  },
  {
    match: ["/Admin/Payments", "/user/payments"],
    module: "CRM",
    title: "CRM Payments",
    whatIs: "Customer payment receipts recorded against CRM Invoices.",
    howWorks: "Logs payment method, amount, and date against an Account and Invoice.",
    reflections: [
      { label: "Invoices", route: "/Admin/Invoices", effect: "Updates Invoice payment status" },
      { label: "Accounts", route: "/Admin/Accounts", effect: "Reflected in customer payment history" },
    ],
  },
  {
    match: ["/Admin/PreSales", "/user/presales"],
    module: "CRM",
    title: "PreSales",
    whatIs: "Pre-sales technical assessments, demos, and assignments.",
    howWorks: "Assigns pre-sales specialists to Leads and Opportunities.",
    reflections: [
      { label: "Opportunities", route: "/Admin/Opportunities", effect: "Pre-sales progress visible on deal" },
    ],
  },
  {
    match: ["/Admin/Cases", "/user/cases"],
    module: "CRM",
    title: "Customer Service Cases",
    whatIs: "Support tickets, complaints, and customer service requests.",
    howWorks: "Track priority, assigned agent, email threads, and case resolution.",
    reflections: [
      { label: "Accounts", route: "/Admin/Accounts", effect: "Open/resolved cases reflect on Account" },
      { label: "Email Logs", route: "/Admin/ERP/EmailLogs", effect: "Case email notifications logged here" },
    ],
  },
  {
    match: ["/Admin/Retentions", "/user/retentions"],
    module: "CRM",
    title: "Customer Retention",
    whatIs: "Customer renewal tracking, churn risk follow-ups, and retention actions.",
    howWorks: "Tracks renewal status and outreach activities for existing Accounts.",
    reflections: [
      { label: "Accounts", route: "/Admin/Accounts", effect: "Retention health links to Account" },
    ],
  },
  {
    match: ["/Admin/CRM/Dynamic"],
    module: "CRM",
    title: "Dynamic CRM Studio",
    whatIs: "Configure custom CRM fields and layouts dynamically.",
    howWorks: "Add custom attributes that render automatically on CRM forms and views.",
    reflections: [
      { label: "Leads", route: "/Admin/Leads", effect: "Custom fields appear on CRM forms" },
      { label: "Opportunities", route: "/Admin/Opportunities", effect: "Custom fields appear on deal forms" },
    ],
  },
  {
    match: ["/Admin/Master", "/Admin/CRM/TaskTypes", "/Admin/CRM/SalesStages", "/Admin/CRM/Industries", "/Admin/CRM/FollowupTypes", "/Admin/CRM/LeadSources"],
    module: "Master Data",
    title: "CRM Master Data",
    whatIs: "Lookup configurations (Sales Stages, Lead Sources, Industries, Task & Follow-up Types).",
    howWorks: "Defines dropdown values and probabilities used across CRM forms.",
    reflections: [
      { label: "Leads", route: "/Admin/Leads", effect: "Lead Sources & Follow-up Types populate here" },
      { label: "Opportunities", route: "/Admin/Opportunities", effect: "Sales Stages & probabilities update here" },
    ],
  },

  // ── ERP Inventory ─────────────────────────────────────────────────────────
  {
    match: ["/Admin/ERP", "/Admin/ERP/Departments", "/Admin/ERP/Designations", "/Admin/ERP/Racks", "/Admin/ERP/Bins"],
    exact: true,
    module: "ERP Core",
    title: "Departments, Designations & Storage Locations",
    whatIs: "Organizational units and physical warehouse rack/bin structure.",
    howWorks: "Sets up departments, job designations, racks, and bins referenced across HR and Warehouse modules.",
    reflections: [
      { label: "Users", route: "/Admin/HR/Users", effect: "Departments & Designations assign to Users" },
      { label: "Product Stock", route: "/Admin/ERP/ProductStock", effect: "Racks & Bins organize warehouse stock" },
    ],
  },
  {
    match: ["/Admin/ERP/Products"],
    module: "Inventory",
    title: "Products Master",
    whatIs: "Central item catalog with SKU, barcode, price, cost, category, unit, and reorder thresholds.",
    howWorks: "Define sellable/purchasable items; StockQuantity syncs automatically from warehouse stock movements.",
    reflections: [
      { label: "Product Stock", route: "/Admin/ERP/ProductStock", effect: "Products appear for warehouse stocking" },
      { label: "Purchase Orders", route: "/Admin/ERP/PurchaseOrders", effect: "Selectable as PO line items" },
      { label: "Sales Orders", route: "/Admin/ERP/SalesOrders", effect: "Selectable as SO line items" },
      { label: "BOM", route: "/Admin/ERP/BOM", effect: "Selectable as finished good or raw material" },
    ],
  },
  {
    match: ["/Admin/ERP/ProductCategory", "/Admin/ERP/Units", "/Admin/ERP/Brands"],
    module: "Master Data",
    title: "Product Categories, Units & Brands",
    whatIs: "Classification, measurement units (PCS, KG, Box), and brand masters for items.",
    howWorks: "Standardizes product attributes across Inventory, Purchasing, and Sales.",
    reflections: [
      { label: "Products", route: "/Admin/ERP/Products", effect: "Populates Category, Unit & Brand dropdowns" },
    ],
  },
  {
    match: ["/Admin/ERP/Warehouse"],
    module: "Inventory",
    title: "Warehouses",
    whatIs: "Physical storage locations and branches where inventory is held.",
    howWorks: "Every GRN, Sales Order fulfillment, Transfer, and Production Order operates against an active Warehouse.",
    reflections: [
      { label: "Product Stock", route: "/Admin/ERP/ProductStock", effect: "Balances are tracked per Warehouse" },
      { label: "Stock Transfers", route: "/Admin/ERP/StockTransfers", effect: "Source & destination warehouses" },
    ],
  },
  {
    match: ["/Admin/ERP/ProductStock"],
    module: "Inventory",
    title: "Product Stock per Warehouse",
    whatIs: "Real-time warehouse stock showing On-Hand Quantity, Reserved Quantity, and Available Quantity.",
    howWorks: "Updated atomically by GRN (+), Sales Order Confirm (Reserved +), Delivery Challan/Shipment (-), Transfers, Adjustments, and Production Order Completion.",
    reflections: [
      { label: "Products", route: "/Admin/ERP/Products", effect: "Sums into Products.StockQuantity" },
      { label: "Reorder Levels", route: "/Admin/ERP/ReorderLevels", effect: "Triggers low-stock alerts when below min" },
    ],
  },
  {
    match: ["/Admin/ERP/StockMovements"],
    module: "Inventory",
    title: "Stock Movements Ledger",
    whatIs: "Immutable audit log of every IN, OUT, TRANSFER, and ADJUSTMENT inventory change.",
    howWorks: "Read-only trace showing Product, Warehouse, ChangeType, Quantity, Reason, and User for every stock change.",
    reflections: [
      { label: "Stock Valuation", route: "/Admin/ERP/StockValuation", effect: "Feeds inventory valuation reports" },
      { label: "Stock Aging", route: "/Admin/ERP/StockAging", effect: "Drives inventory aging analysis" },
    ],
  },
  {
    match: ["/Admin/ERP/StockTransfers"],
    module: "Inventory",
    title: "Stock Transfers",
    whatIs: "Move inventory quantities from one Warehouse to another.",
    howWorks: "Deducts stock from Source Warehouse (OUT) and adds to Destination Warehouse (IN) inside one transaction.",
    reflections: [
      { label: "Product Stock", route: "/Admin/ERP/ProductStock", effect: "Updates both source (-) & dest (+) stock" },
      { label: "Stock Movements", route: "/Admin/ERP/StockMovements", effect: "Inserts paired OUT & IN movement rows" },
    ],
  },
  {
    match: ["/Admin/ERP/StockAdjustments"],
    module: "Inventory",
    title: "Stock Adjustments",
    whatIs: "Correct physical stock variances (damage, write-off, found stock, opening balance).",
    howWorks: "Applies positive or negative quantity changes to warehouse stock and logs an adjustment reason.",
    reflections: [
      { label: "Product Stock", route: "/Admin/ERP/ProductStock", effect: "Adjusts warehouse Quantity" },
      { label: "Stock Movements", route: "/Admin/ERP/StockMovements", effect: "Logs ADJUSTMENT movement entry" },
      { label: "Products", route: "/Admin/ERP/Products", effect: "Recalculates total StockQuantity" },
    ],
  },
  {
    match: ["/Admin/ERP/Batches", "/Admin/ERP/SerialNumbers"],
    module: "Inventory",
    title: "Batches & Serial Numbers",
    whatIs: "Lot/batch expiry tracking and unit-level serial number traceability.",
    howWorks: "Populated during GRN receiving and updated when items ship via Delivery Challans or Returns.",
    reflections: [
      { label: "GRN", route: "/Admin/ERP/GRN", effect: "New batches created upon goods receipt" },
      { label: "Delivery Challans", route: "/Admin/ERP/DeliveryChallans", effect: "Batch/serial quantities deduct on dispatch" },
    ],
  },
  {
    match: ["/Admin/ERP/StockValuation", "/Admin/ERP/ReorderLevels", "/Admin/ERP/ABCAnalysis", "/Admin/ERP/StockAging"],
    module: "Inventory",
    title: "Inventory Analytics (Valuation, Reorder, ABC, Aging)",
    whatIs: "Inventory cost valuation, low-stock reorder rules, ABC classification, and stock aging reports.",
    howWorks: "Computes insights from live warehouse stock and historical Stock Movements.",
    reflections: [
      { label: "Purchase Requisitions", route: "/Admin/ERP/PurchaseRequisitions", effect: "Low-stock items guide replenishment PRs" },
    ],
  },

  // ── Procurement ───────────────────────────────────────────────────────────
  {
    match: ["/Admin/ERP/PurchaseRequisitions"],
    module: "Procurement",
    title: "Purchase Requisitions",
    whatIs: "Internal requests to purchase materials or services.",
    howWorks: "Create and submit for approval before issuing RFQs or Purchase Orders. Does NOT affect stock directly.",
    reflections: [
      { label: "Approvals", route: "/Admin/ERP/Approvals", effect: "Pending requisitions route for approval" },
      { label: "Purchase Orders", route: "/Admin/ERP/PurchaseOrders", effect: "Approved items convert to POs" },
    ],
  },
  {
    match: ["/Admin/ERP/RFQs"],
    module: "Procurement",
    title: "Requests for Quotation (RFQs)",
    whatIs: "Solicit and compare price quotes from multiple suppliers.",
    howWorks: "Send RFQs to vendors and compare unit prices, delivery timelines, and terms.",
    reflections: [
      { label: "Purchase Orders", route: "/Admin/ERP/PurchaseOrders", effect: "Winning vendor quote feeds PO creation" },
    ],
  },
  {
    match: ["/Admin/ERP/PurchaseOrders", "/Admin/ERP/PurchaseOrderItems"],
    module: "Procurement",
    title: "Purchase Orders",
    whatIs: "Confirmed vendor orders for goods or services.",
    howWorks: "Creating/approving a PO records ordered quantities—physical inventory increases when goods are received via GRN.",
    reflections: [
      { label: "GRN", route: "/Admin/ERP/GRN", effect: "Receive ordered items into stock via GRN" },
      { label: "Invoice Matching", route: "/Admin/ERP/InvoiceMatching", effect: "Used in 3-way PO / GRN / Invoice match" },
    ],
  },
  {
    match: ["/Admin/ERP/GRN"],
    module: "Procurement",
    title: "Goods Receipt Notes (GRN)",
    whatIs: "Records physical arrival and inspection of vendor shipments against a Purchase Order.",
    howWorks: "Posting a GRN increases warehouse stock, updates PO received quantities, creates/updates Batches, and logs IN Stock Movements.",
    reflections: [
      { label: "Product Stock", route: "/Admin/ERP/ProductStock", effect: "Increases warehouse Quantity (+)" },
      { label: "Stock Movements", route: "/Admin/ERP/StockMovements", effect: "Creates IN movement ledger rows" },
      { label: "Purchase Orders", route: "/Admin/ERP/PurchaseOrders", effect: "Updates ReceivedQuantity on PO items" },
      { label: "Batches", route: "/Admin/ERP/Batches", effect: "Adds/updates batch stock quantities" },
    ],
  },
  {
    match: ["/Admin/ERP/Suppliers", "/Admin/ERP/VendorPerformance"],
    module: "Procurement",
    title: "Suppliers & Vendor Performance",
    whatIs: "Vendor master directory and delivery/quality performance metrics.",
    howWorks: "Manage supplier contacts, payment terms, and track on-time & quality scores.",
    reflections: [
      { label: "Purchase Orders", route: "/Admin/ERP/PurchaseOrders", effect: "Suppliers selected on POs & RFQs" },
    ],
  },
  {
    match: ["/Admin/ERP/PurchaseReturns"],
    module: "Procurement",
    title: "Purchase Returns",
    whatIs: "Return defective or excess goods back to suppliers.",
    howWorks: "Transitioning status to Approved / Completed / Dispatched deducts returned stock from the warehouse and logs OUT movements.",
    reflections: [
      { label: "Product Stock", route: "/Admin/ERP/ProductStock", effect: "Deducts returned qty (-) on completion" },
      { label: "Stock Movements", route: "/Admin/ERP/StockMovements", effect: "Logs OUT movement ledger row" },
    ],
  },

  // ── ERP Sales & Fulfillment ───────────────────────────────────────────────
  {
    match: ["/Admin/ERP/SalesQuotations"],
    module: "Sales",
    title: "Sales Quotations",
    whatIs: "Formal ERP price quotes to customers prior to Sales Order confirmation.",
    howWorks: "Create quote lines and convert accepted quotes into Sales Orders (does NOT reserve or deduct stock until SO confirmation).",
    reflections: [
      { label: "Sales Orders", route: "/Admin/ERP/SalesOrders", effect: "Converts directly into a Sales Order" },
    ],
  },
  {
    match: ["/Admin/ERP/SalesOrders", "/Admin/ERP/Sell"],
    module: "Sales",
    title: "Sales Orders & POS",
    whatIs: "Confirmed customer orders driving stock reservation and fulfillment.",
    howWorks: "Confirmed/Processing status RESERVES warehouse stock (Available drops, On-Hand unchanged). Shipped/Delivered deducts physical stock unless already dispatched by Delivery Challan.",
    reflections: [
      { label: "Product Stock", route: "/Admin/ERP/ProductStock", effect: "Updates ReservedQuantity & On-Hand" },
      { label: "Delivery Challans", route: "/Admin/ERP/DeliveryChallans", effect: "Creates dispatch challans for delivery" },
      { label: "Stock Movements", route: "/Admin/ERP/StockMovements", effect: "Logs OUT movement on shipment" },
    ],
  },
  {
    match: ["/Admin/ERP/DeliveryChallans"],
    module: "Sales",
    title: "Delivery Challans",
    whatIs: "Warehouse dispatch and transit tracking documents for Sales Orders.",
    howWorks: "Moving to Dispatched / In Transit / Delivered deducts warehouse stock (OUT), releases linked SO reservation, and logs Stock Movements.",
    reflections: [
      { label: "Product Stock", route: "/Admin/ERP/ProductStock", effect: "Deducts physical stock & clears reservation" },
      { label: "Stock Movements", route: "/Admin/ERP/StockMovements", effect: "Logs OUT dispatch movement" },
    ],
  },
  {
    match: ["/Admin/ERP/SalesReturns"],
    module: "Sales",
    title: "Sales Returns",
    whatIs: "Customer goods returns and restock inspection.",
    howWorks: "Moving to Approved / Completed / Received restores non-scrap returned quantities back into warehouse stock (IN).",
    reflections: [
      { label: "Product Stock", route: "/Admin/ERP/ProductStock", effect: "Restores accepted return qty (+)" },
      { label: "Stock Movements", route: "/Admin/ERP/StockMovements", effect: "Logs IN restock movement" },
    ],
  },
  {
    match: ["/Admin/ERP/Customers"],
    module: "Sales",
    title: "ERP Customers",
    whatIs: "Financial/shipping customer master used by Sales Orders, Challans, and Returns.",
    howWorks: "Stores billing/shipping addresses, credit terms, and contact info.",
    reflections: [
      { label: "Sales Orders", route: "/Admin/ERP/SalesOrders", effect: "Customer selected on orders & quotes" },
      { label: "Delivery Challans", route: "/Admin/ERP/DeliveryChallans", effect: "Shipping address pulled for dispatch" },
    ],
  },

  // ── Production ────────────────────────────────────────────────────────────
  {
    match: ["/Admin/ERP/BOM"],
    module: "Production",
    title: "Bill of Materials (BOM)",
    whatIs: "Manufacturing recipe defining finished good batch size and required raw material components.",
    howWorks: "Creating a BOM stores the recipe only—stock does NOT change immediately. Values reflect when a linked Production Order is marked Completed.",
    reflections: [
      { label: "Production Orders", route: "/Admin/ERP/ProductionOrders", effect: "Production Orders read BOM recipe on completion" },
      { label: "Stock Movements", route: "/Admin/ERP/StockMovements", effect: "Logs raw material OUT & finished goods IN after order completion" },
      { label: "Product Stock", route: "/Admin/ERP/ProductStock", effect: "Component & finished stock update upon completion" },
    ],
  },
  {
    match: ["/Admin/ERP/ProductionOrders"],
    module: "Production",
    title: "Production Orders",
    whatIs: "Manufacturing work orders converting raw materials (via BOM) into finished products.",
    howWorks: "Changing status to 'Completed' atomically deducts BOM raw materials (including wastage %) and adds ProducedQuantity of the finished product to warehouse stock.",
    reflections: [
      { label: "Product Stock", route: "/Admin/ERP/ProductStock", effect: "Raw materials (-) & Finished good (+)" },
      { label: "Stock Movements", route: "/Admin/ERP/StockMovements", effect: "Logs OUT consumption & IN output rows" },
      { label: "Products", route: "/Admin/ERP/Products", effect: "Syncs total Products.StockQuantity" },
    ],
  },

  // ── WMS ───────────────────────────────────────────────────────────────────
  {
    match: ["/Admin/ERP/WMS/CycleCount", "/Admin/ERP/WMS/PickingLists", "/Admin/ERP/WMS/Putaway"],
    module: "WMS",
    title: "Warehouse Operations (Putaway, Picking & Cycle Count)",
    whatIs: "Bin-level putaway tasks, order picking lists, and physical cycle count verification.",
    howWorks: "Coordinates warehouse floor execution from receiving to dispatch and count reconciliation.",
    reflections: [
      { label: "Product Stock", route: "/Admin/ERP/ProductStock", effect: "Reflects verified warehouse stock & picks" },
      { label: "Stock Adjustments", route: "/Admin/ERP/StockAdjustments", effect: "Cycle count variances feed adjustments" },
    ],
  },

  // ── Finance ───────────────────────────────────────────────────────────────
  {
    match: ["/Admin/ERP/ChartOfAccounts"],
    module: "Finance",
    title: "Chart of Accounts",
    whatIs: "Double-entry ledger account hierarchy (Assets, Liabilities, Equity, Revenue, Expenses).",
    howWorks: "Defines GL accounts targeted by Journal Entries and financial reports.",
    reflections: [
      { label: "Journal Entries", route: "/Admin/ERP/JournalEntries", effect: "Journal lines debit/credit these accounts" },
      { label: "Reports", route: "/Admin/Reports", effect: "Feeds Trial Balance & P&L summaries" },
    ],
  },
  {
    match: ["/Admin/ERP/JournalEntries"],
    module: "Finance",
    title: "Journal Entries",
    whatIs: "Balanced double-entry accounting vouchers (Total Debit = Total Credit).",
    howWorks: "Draft entries save without altering balances; Posting a balanced Journal Entry updates Chart of Accounts balances.",
    reflections: [
      { label: "Chart of Accounts", route: "/Admin/ERP/ChartOfAccounts", effect: "Posting updates Account CurrentBalance" },
      { label: "Reports", route: "/Admin/Reports", effect: "Posted journals appear in financial statements" },
    ],
  },
  {
    match: ["/Admin/ERP/Expenses", "/Admin/ERP/Currencies", "/Admin/ERP/FinancialYear", "/Admin/ERP/HSNCodes", "/Admin/ERP/PriceLists", "/Admin/ERP/InvoiceMatching"],
    module: "Finance",
    title: "Finance Controls (Expenses, Currencies, Fiscal Years, HSN, Price Lists & 3-Way Match)",
    whatIs: "Operational expense claims, exchange rates, accounting periods, tax codes, pricing tiers, and PO/GRN/Invoice matching.",
    howWorks: "Governs tax rates, currency conversion, price resolution, and invoice verification across ERP documents.",
    reflections: [
      { label: "Purchase Orders", route: "/Admin/ERP/PurchaseOrders", effect: "3-way matching verifies PO vs GRN vs Invoice" },
      { label: "Sales Orders", route: "/Admin/ERP/SalesOrders", effect: "Price lists & HSN/tax rates apply on lines" },
    ],
  },

  // ── Approvals, Analytics, Chat & Admin ────────────────────────────────────
  {
    match: ["/Admin/ERP/Approvals"],
    module: "Approvals",
    title: "Approvals Inbox",
    whatIs: "Centralized queue for approving or rejecting pending operational requests.",
    howWorks: "Approve or reject pending workflow items with full audit traceability.",
    reflections: [
      { label: "Purchase Requisitions", route: "/Admin/ERP/PurchaseRequisitions", effect: "Updates request approval status" },
      { label: "Audit Logs", route: "/Admin/ERP/AuditLogs", effect: "Logs approver decision & timestamp" },
    ],
  },
  {
    match: ["/Admin/ERP/ImportExport", "/Admin/ERP/AuditLogs", "/Admin/ERP/Documents", "/Admin/ERP/EmailLogs", "/Admin/ERP/RecordPermissions", "/Admin/ERP/TwoFASetup", "/Admin/Reports"],
    module: "System & Audit",
    title: "Audit, Documents, Reports & Security Controls",
    whatIs: "Cross-module reporting, immutable audit trails, document storage, email logs, and security setup.",
    howWorks: "Inspect every create/update/delete audit trail, export reports, and configure 2FA or record-level access.",
    reflections: [
      { label: "Dashboard", route: "/Admin", effect: "Security & activity summaries reflect here" },
    ],
  },
  {
    match: ["/Admin/Chat"],
    module: "Collaboration",
    title: "Teams Chat",
    whatIs: "Real-time internal team messaging powered by Socket.IO.",
    howWorks: "Create channels, send direct messages, and share files with colleagues.",
    reflections: [
      { label: "Notifications", route: "/Admin/Chat", effect: "Real-time unread badges & message alerts" },
    ],
  },
  {
    match: ["/Admin/HR/Users", "/Admin/HR/Register", "/Admin/HR/OrgChart", "/Admin/HR/Companies", "/Admin/HR/Roles", "/Admin/HR/UserTypes"],
    module: "HR & Security",
    title: "Users, Client Subscriptions (PDF), Roles & Companies",
    whatIs: "Manage legal companies, reporting hierarchy, user accounts, RBAC permissions, and client/non-SuperAdmin subscriptions with PDF generation.",
    howWorks: "Apply subscriptions & generate/send PDFs for client or non-SuperAdmin users (Super Admin is exempt). Saving a subscription syncs CRM/ERP module access.",
    reflections: [
      { label: "Module Access", route: "/Admin/HR/Users", effect: "Subscription syncs user CRM/ERP access" },
      { label: "Email Logs", route: "/Admin/ERP/EmailLogs", effect: "Sent subscription PDFs log here" },
      { label: "Audit Logs", route: "/Admin/ERP/AuditLogs", effect: "Subscription & security updates logged" },
    ],
  },
  {
    match: ["/Admin/profile", "/Admin/settings", "/Admin/modules", "/user/profile", "/user/settings"],
    module: "Account & Settings",
    title: "Profile, Settings & Modules",
    whatIs: "Personal profile, password/theme preferences, and module visibility configuration.",
    howWorks: "Changes apply to your active user session and workspace preferences.",
    reflections: [
      { label: "Dashboard", route: "/Admin", effect: "Profile & theme settings reflect immediately" },
    ],
  },
];

const normalizePath = (path = "") => {
  if (!path) return "/";
  const trimmed = path.replace(/\/+$/, "");
  return trimmed || "/";
};

export function resolveScreenInfo(pathname = "") {
  const norm = normalizePath(pathname);
  const lower = norm.toLowerCase();

  for (const item of SCREEN_CATALOG) {
    for (const pattern of item.match) {
      const pLower = pattern.toLowerCase();
      if (item.exact) {
        if (lower === pLower) return item;
      } else if (lower === pLower || lower.startsWith(`${pLower}/`)) {
        return item;
      }
    }
  }

  return {
    module: "Workspace",
    title: norm.split("/").filter(Boolean).pop() || "Workspace",
    whatIs: "Interactive CRM / ERP module workspace.",
    howWorks: "Use filters, search, create forms, and row actions to manage records.",
    reflections: [
      { label: "Audit Logs", route: "/Admin/ERP/AuditLogs", effect: "Changes are recorded in system audit logs" },
    ],
  };
}
