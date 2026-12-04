/**
 * Interactive Product Tour Definitions (powered by Driver.js)
 * Provides both cross-module workflow tours and context-aware per-page guides.
 */

export const MODULE_HELP_NOTES = {
  bom: {
    whatIs: "A Bill of Materials (BOM) defines the recipe of raw materials needed to build a finished product.",
    howWorks:
      "Creating a BOM saves the recipe only—inventory does NOT change yet. When a Production Order linked to that BOM is marked 'Completed', raw materials are deducted (OUT) and finished goods are added (IN) in Stock Movements.",
  },
  productionOrders: {
    whatIs: "Production Orders track manufacturing batches from Planned to Completed.",
    howWorks:
      "When status changes to 'Completed', the backend reads the linked BOM, consumes raw materials (with wastage %), adds finished goods to the warehouse, and logs rows in Stock Movements.",
  },
  leads: {
    whatIs: "Leads represent incoming prospects before they become qualified sales opportunities.",
    howWorks:
      "Capture prospect details here, filter by stage/status, and qualify leads into Accounts, Contacts, and Opportunities without creating accounting entries prematurely.",
  },
  opportunities: {
    whatIs: "Opportunities track active deals moving through your sales pipeline stages.",
    howWorks:
      "Update deal stage, probability, and estimated revenue, attach products, and generate Sales Quotes once the customer is ready for pricing.",
  },
  invoices: {
    whatIs: "Invoices manage customer billing and payment tracking.",
    howWorks:
      "Use the search bar, payment status filter, and table actions to review, print, or update invoice payment status.",
  },
  grn: {
    whatIs: "Goods Receipt Notes (GRN) record physical receipt of purchased items into a warehouse.",
    howWorks:
      "Posting a GRN increases warehouse stock quantities and creates inbound Stock Movement records.",
  },
  stockMovements: {
    whatIs: "Stock Movements is the audit ledger of every inventory IN, OUT, Transfer, and Adjustment.",
    howWorks:
      "Check this screen after completing a Production Order, GRN, Sales Order dispatch, or Stock Transfer to verify exact quantity changes and reasons.",
  },
};

export const WORKFLOW_TOURS = [
  {
    id: "workspace-basics",
    title: "Workspace & Navigation Tour",
    category: "Getting Started",
    duration: "45 sec",
    summary: "Learn how to navigate modules, collapse the sidebar, switch light/dark theme, and manage your profile.",
    portalSupport: ["admin", "user"],
    steps: [
      {
        element: '[data-tour="sidebar-nav"]',
        popover: {
          title: "Module Navigation Sidebar",
          description:
            "All CRM, Master Data, Inventory, Procurement, Sales, Finance, and Production modules live here, filtered automatically by your role permissions.",
          side: "right",
          align: "start",
        },
      },
      {
        element: '[data-tour="sidebar-collapse-btn"]',
        popover: {
          title: "Expand or Collapse Sidebar",
          description:
            "Click here anytime to switch between full labels and compact icon mode for wider table views.",
          side: "right",
          align: "center",
        },
      },
      {
        element: '[data-tour="sidebar-training-btn"]',
        popover: {
          title: "Training Guide Hub",
          description:
            "Open this Training Hub anytime to replay guided walkthroughs or learn how any ERP/CRM workflow reflects across modules.",
          side: "right",
          align: "center",
        },
      },
      {
        element: '[data-tour="user-profile-menu"]',
        popover: {
          title: "Profile, Settings & Sign Out",
          description:
            "Access your account profile, preferences, and secure logout from the bottom of the sidebar.",
          side: "top",
          align: "start",
        },
      },
      {
        element: ".erp-theme-toggle",
        popover: {
          title: "Light & Dark Theme Switch",
          description:
            "Toggle between Light and Dark mode anytime—your preference is saved automatically across sessions.",
          side: "left",
          align: "end",
        },
      },
    ],
  },
  {
    id: "bom-production-flow",
    title: "BOM → Production Order → Stock Reflection",
    category: "Manufacturing & Inventory",
    duration: "1 min",
    summary: "See why creating a BOM is a recipe first, and where stock quantities & movements reflect after Production Order completion.",
    portalSupport: ["admin"],
    steps: [
      {
        route: "/Admin/ERP/BOM",
        element: '[data-tour="workspace-header"]',
        popover: {
          title: "Step 1: Bill of Materials (BOM)",
          description:
            "A BOM is a manufacturing recipe (finished product + raw materials). Creating a BOM saves the recipe only—it does NOT change stock yet.",
          side: "bottom",
          align: "start",
        },
      },
      {
        route: "/Admin/ERP/BOM",
        element: '[data-tour="workspace-add"]',
        popover: {
          title: "Create a BOM Recipe",
          description:
            "Click '+ Add New' to define the finished product, BOM code, version, and base quantity.",
          side: "left",
          align: "center",
        },
      },
      {
        route: "/Admin/ERP/ProductionOrders",
        element: '[data-tour="workspace-header"]',
        popover: {
          title: "Step 2: Production Orders",
          description:
            "Production Orders execute manufacturing. When an order linked to a BOM is updated to 'Completed', raw materials are deducted and finished goods are added.",
          side: "bottom",
          align: "start",
        },
      },
      {
        route: "/Admin/ERP/StockMovements",
        element: "main",
        popover: {
          title: "Step 3: Check Reflections in Stock Movements",
          description:
            "After completing a Production Order, check Stock Movements (and Product Stock) to verify the 'OUT' raw material deductions and 'IN' finished goods entries.",
          side: "top",
          align: "center",
        },
      },
    ],
  },
  {
    id: "crm-lead-to-invoice",
    title: "CRM Flow: Leads → Opportunities → Invoices",
    category: "CRM & Sales",
    duration: "1 min",
    summary: "Walk through capturing a Lead, progressing an Opportunity, and tracking customer Invoices.",
    portalSupport: ["admin", "user"],
    steps: [
      {
        routeByPortal: { admin: "/Admin/Leads", user: "/user/leads" },
        element: '[data-tour="workspace-header"]',
        popover: {
          title: "Step 1: Leads Workspace",
          description:
            "Capture new prospects here. Leads store initial contact details and estimated deal value before qualification.",
          side: "bottom",
          align: "start",
        },
      },
      {
        routeByPortal: { admin: "/Admin/Leads", user: "/user/leads" },
        element: '[data-tour="workspace-search"]',
        popover: {
          title: "Search & Filter Records",
          description:
            "Quickly narrow down leads, opportunities, or invoices by typing keywords or choosing status/owner filters above.",
          side: "bottom",
          align: "start",
        },
      },
      {
        routeByPortal: { admin: "/Admin/Opportunities", user: "/user/opportunities" },
        element: '[data-tour="workspace-header"]',
        popover: {
          title: "Step 2: Opportunities Pipeline",
          description:
            "Qualified leads become Opportunities. Track sales stages, probability, expected close date, and convert won deals into Quotes.",
          side: "bottom",
          align: "start",
        },
      },
      {
        routeByPortal: { admin: "/Admin/Invoices", user: "/user/invoices" },
        element: '[data-tour="workspace-header"]',
        popover: {
          title: "Step 3: Invoices & Payment Tracking",
          description:
            "Review generated invoices, filter by Pending/Paid/Overdue, and monitor customer payment progress.",
          side: "bottom",
          align: "start",
        },
      },
    ],
  },
  {
    id: "procurement-grn-flow",
    title: "Procurement Flow: Requisitions → PO → GRN",
    category: "Purchasing & Warehouse",
    duration: "45 sec",
    summary: "Understand how internal purchase requests turn into Purchase Orders and Goods Receipts (GRN).",
    portalSupport: ["admin"],
    steps: [
      {
        route: "/Admin/ERP/PurchaseRequisitions",
        element: '[data-tour="workspace-header"]',
        popover: {
          title: "Step 1: Purchase Requisitions",
          description:
            "Teams request required items and quantities here for approval before ordering from vendors.",
          side: "bottom",
          align: "start",
        },
      },
      {
        route: "/Admin/ERP/PurchaseOrders",
        element: "main",
        popover: {
          title: "Step 2: Purchase Orders",
          description:
            "Approved orders sent to suppliers. Approving a PO tracks expected supply without adding physical stock yet.",
          side: "top",
          align: "center",
        },
      },
      {
        route: "/Admin/ERP/GRN",
        element: "main",
        popover: {
          title: "Step 3: Goods Receipt Note (GRN)",
          description:
            "When supplier goods arrive at the warehouse, posting the GRN adds stock quantities and logs Stock Movements.",
          side: "top",
          align: "center",
        },
      },
    ],
  },
];

export function buildCurrentPageSteps({ title, description, noteKey, screenInfo = null }) {
  const note = noteKey ? MODULE_HELP_NOTES[noteKey] : null;
  const info = screenInfo || null;
  const steps = [];

  const headerTarget =
    document.querySelector('[data-tour="workspace-header"]') ||
    document.querySelector("main h1, main h2, main h6");

  if (headerTarget) {
    steps.push({
      element: headerTarget,
      popover: {
        title: `What is ${info?.title || title}?`,
        description:
          info?.whatIs ||
          note?.whatIs ||
          description ||
          `This screen manages your ${title} records.`,
        side: "bottom",
        align: "start",
      },
    });
  }

  const reflectionTarget = document.querySelector('[data-tour="screen-reflection-bar"]');
  if (reflectionTarget && info) {
    const refSummary =
      info.reflections?.length > 0
        ? info.reflections.map((r) => `• ${r.label}: ${r.effect}`).join("\n")
        : "Changes are saved directly in this module and logged in Audit Logs.";
    steps.push({
      element: reflectionTarget,
      popover: {
        title: "How It Works & Where Changes Reflect",
        description: `${info.howWorks}\n\nReflections:\n${refSummary}`,
        side: "bottom",
        align: "start",
      },
    });
  } else if (note?.howWorks && document.querySelector('[data-tour="workspace-guide-btn"]')) {
    steps.push({
      element: '[data-tour="workspace-guide-btn"]',
      popover: {
        title: `How ${title} Works`,
        description: note.howWorks,
        side: "left",
        align: "center",
      },
    });
  }

  const addBtnTarget =
    document.querySelector('[data-tour="workspace-add"]') ||
    Array.from(document.querySelectorAll("main button")).find((btn) =>
      /\b(add|new|create)\b/i.test(btn.textContent || "")
    );

  if (addBtnTarget) {
    steps.push({
      element: addBtnTarget,
      popover: {
        title: "Create New Record",
        description: `Click here to add a new ${info?.title || title} record with guided validation.`,
        side: "left",
        align: "center",
      },
    });
  }

  if (document.querySelector('[data-tour="workspace-filters"]')) {
    steps.push({
      element: '[data-tour="workspace-filters"]',
      popover: {
        title: "Filter & Sort Data",
        description: "Filter records by status, owner, or sort order—and reset anytime with Clear Filters.",
        side: "bottom",
        align: "start",
      },
    });
  }

  const searchTarget =
    document.querySelector('[data-tour="workspace-search"]') ||
    document.querySelector('main input[type="text"], main input[type="search"]');

  if (searchTarget) {
    steps.push({
      element: searchTarget,
      popover: {
        title: "Search Records",
        description: `Type keywords here to search across ${info?.title || title} records immediately.`,
        side: "bottom",
        align: "start",
      },
    });
  }

  const tableTarget =
    document.querySelector('[data-tour="workspace-table"]') ||
    document.querySelector("main table");

  if (tableTarget) {
    steps.push({
      element: tableTarget,
      popover: {
        title: "Records List & Row Actions",
        description:
          "View, edit, update status, or manage individual records right from each row. Status transitions sync downstream reflections automatically.",
        side: "top",
        align: "center",
      },
    });
  }

  if (steps.length === 0) {
    steps.push({
      element: "main",
      popover: {
        title: info?.title || title || "Current Workspace",
        description:
          info?.howWorks ||
          description ||
          "Use the left navigation sidebar to switch modules, or open All Reflections for end-to-end data impact.",
        side: "top",
        align: "center",
      },
    });
  }

  return steps;
}
