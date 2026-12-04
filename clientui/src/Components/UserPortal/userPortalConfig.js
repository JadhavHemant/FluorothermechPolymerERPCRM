import { hasPermission } from "../../utils/permissions";
import { getSessionUser } from "../../utils/sessionUser";

const USER_PORTAL_ITEMS = [
  { label: "Dashboard", to: "/user", roles: [2, 3, 4, 5, 6], section: "main" },
  { label: "Profile", to: "/user/profile", roles: [2, 3, 4, 5, 6], section: "main" },
  { label: "Settings", to: "/user/settings", roles: [2, 3, 4, 5, 6], section: "main" },
  { label: "Accounts", to: "/user/accounts", roles: [2, 3, 4, 5, 6], section: "crm", resource: "accounts" },
  { label: "Contacts", to: "/user/contacts", roles: [2, 3, 4, 5, 6], section: "crm", resource: "contacts" },
  { label: "Leads", to: "/user/leads", roles: [2, 3, 4, 5, 6], section: "crm", resource: "leads" },
  { label: "Opportunities", to: "/user/opportunities", roles: [2, 3, 4, 5, 6], section: "crm", resource: "opportunities" },
  { label: "Activities", to: "/user/activities", roles: [2, 3, 4, 5, 6], section: "crm", resource: "activities" },
  { label: "Quotes", to: "/user/quotes", roles: [2, 3, 4, 5, 6], section: "crm", resource: "quotes" },
  { label: "Invoices", to: "/user/invoices", roles: [2, 3, 4, 5, 6], section: "crm", resource: "invoices" },
  { label: "Payments", to: "/user/payments", roles: [2, 3, 4, 5, 6], section: "crm", resource: "payments" },
  { label: "PreSales", to: "/user/presales", roles: [2, 3, 4, 5], section: "crm", resource: "presales" },
  { label: "Cases", to: "/user/cases", roles: [2, 3, 4, 5, 6], section: "crm", resource: "cases" },
  { label: "Retention", to: "/user/retentions", roles: [2, 3, 4, 5, 6], section: "crm", resource: "retentions" },
];

export const getUserPortalItems = (roleId, user = getSessionUser()) =>
  USER_PORTAL_ITEMS.filter((item) => {
    if (!item.roles.includes(Number(roleId)) && !item.resource) return false;
    if (item.resource && user) {
      return hasPermission(item.resource, "view", user);
    }
    return item.roles.includes(Number(roleId));
  });

export const getUserPortalSections = (roleId, user = getSessionUser()) => {
  const items = getUserPortalItems(roleId, user);

  return {
    main: items.filter((item) => item.section === "main"),
    crm: items.filter((item) => item.section === "crm"),
  };
};
