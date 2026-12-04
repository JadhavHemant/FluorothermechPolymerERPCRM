const PDFDocument = require("pdfkit");

const formatDate = (value) => {
  if (!value) return "N/A";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toISOString().split("T")[0];
};

const formatCurrency = (amount, currency = "INR") => {
  const num = Number(amount || 0);
  const formatted = num.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return `${currency} ${formatted}`;
};

/**
 * Generates a formatted Client User Subscription PDF Buffer using PDFKit.
 */
const generateSubscriptionPDF = ({ subscription, user, company }) =>
  new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({ margin: 40, size: "A4" });
      const chunks = [];

      doc.on("data", (chunk) => chunks.push(chunk));
      doc.on("end", () => resolve(Buffer.concat(chunks)));
      doc.on("error", reject);

      const pageWidth = doc.page.width - 80;
      const startX = 40;

      // Top Header Banner
      doc.rect(startX, 36, pageWidth, 68).fill("#1d4ed8");
      doc
        .fillColor("#ffffff")
        .font("Helvetica-Bold")
        .fontSize(18)
        .text(company?.CompanyName || "Enterprise CRM + ERP", startX + 18, 48);
      doc
        .font("Helvetica")
        .fontSize(10)
        .text("CLIENT USER SUBSCRIPTION & MODULE LICENSE CERTIFICATE", startX + 18, 72);

      doc
        .font("Helvetica-Bold")
        .fontSize(11)
        .text(subscription.SubscriptionNumber || "SUB-DRAFT", startX + 18, 52, {
          width: pageWidth - 36,
          align: "right",
        });
      doc
        .font("Helvetica")
        .fontSize(9)
        .text(`Issued: ${formatDate(new Date())}`, startX + 18, 70, {
          width: pageWidth - 36,
          align: "right",
        });

      doc.y = 122;

      // Two-column Client & Issuer details
      const boxTop = doc.y;
      const colW = (pageWidth - 16) / 2;

      // Left box: Client / User Details
      doc
        .roundedRect(startX, boxTop, colW, 108, 6)
        .lineWidth(1)
        .strokeColor("#cbd5e1")
        .stroke();
      doc
        .fillColor("#1e293b")
        .font("Helvetica-Bold")
        .fontSize(10)
        .text("SUBSCRIBED CLIENT USER", startX + 12, boxTop + 10);
      doc
        .font("Helvetica")
        .fontSize(9.5)
        .fillColor("#334155")
        .text(`Name: ${user.Name || "N/A"}`, startX + 12, boxTop + 28)
        .text(`Email: ${user.Email || "N/A"}`, startX + 12, boxTop + 44)
        .text(`Role: ${user.RoleName || "Client User"} (Non-SuperAdmin)`, startX + 12, boxTop + 60)
        .text(`Mobile: ${user.MobileNumber || "-"}`, startX + 12, boxTop + 76)
        .text(`Company: ${company?.CompanyName || "-"}`, startX + 12, boxTop + 92);

      // Right box: Plan Summary
      const rightX = startX + colW + 16;
      doc
        .roundedRect(rightX, boxTop, colW, 108, 6)
        .lineWidth(1)
        .strokeColor("#cbd5e1")
        .stroke();
      doc
        .fillColor("#1e293b")
        .font("Helvetica-Bold")
        .fontSize(10)
        .text("SUBSCRIPTION SUMMARY", rightX + 12, boxTop + 10);
      doc
        .font("Helvetica")
        .fontSize(9.5)
        .fillColor("#334155")
        .text(`Plan: ${subscription.PlanName} (${subscription.PlanCode})`, rightX + 12, boxTop + 28)
        .text(`Billing Cycle: ${subscription.BillingCycle}`, rightX + 12, boxTop + 44)
        .text(`Status: ${subscription.Status}`, rightX + 12, boxTop + 60)
        .text(`Start Date: ${formatDate(subscription.StartDate)}`, rightX + 12, boxTop + 76)
        .text(`End Date: ${formatDate(subscription.EndDate)}`, rightX + 12, boxTop + 92);

      doc.y = boxTop + 128;

      // Modules & Entitlements Table
      const modules = subscription.Modules || {};
      const enabledModules = [];
      if (modules.crm) {
        enabledModules.push({
          name: "CRM Suite",
          desc: "Accounts, Contacts, Leads, Opportunities, Quotes, Invoices, Cases & Activities",
          status: "Included",
        });
      }
      if (modules.erp) {
        enabledModules.push({
          name: "ERP & Inventory Suite",
          desc: "Products, Warehouses, Stock, PO/GRN, Sales Orders, BOM, Production & Finance",
          status: "Included",
        });
      }
      if (enabledModules.length === 0) {
        enabledModules.push({
          name: "Restricted Access",
          desc: "No CRM or ERP modules currently enabled under this subscription",
          status: "Limited",
        });
      }

      const tableTop = doc.y;
      doc.rect(startX, tableTop, pageWidth, 24).fill("#0f172a");
      doc
        .fillColor("#ffffff")
        .font("Helvetica-Bold")
        .fontSize(9.5)
        .text("Module / Entitlement", startX + 10, tableTop + 7, { width: 150 })
        .text("Coverage", startX + 165, tableTop + 7, { width: 270 })
        .text("Status", startX + 440, tableTop + 7, { width: 65, align: "right" });

      let rowY = tableTop + 24;
      enabledModules.forEach((mod, idx) => {
        const bg = idx % 2 === 0 ? "#f8fafc" : "#ffffff";
        doc.rect(startX, rowY, pageWidth, 34).fill(bg);
        doc
          .fillColor("#0f172a")
          .font("Helvetica-Bold")
          .fontSize(9)
          .text(mod.name, startX + 10, rowY + 10, { width: 145 });
        doc
          .fillColor("#475569")
          .font("Helvetica")
          .fontSize(8.5)
          .text(mod.desc, startX + 165, rowY + 6, { width: 265 });
        doc
          .fillColor("#059669")
          .font("Helvetica-Bold")
          .fontSize(9)
          .text(mod.status, startX + 440, rowY + 10, { width: 65, align: "right" });
        rowY += 34;
      });

      // Total Amount Box
      doc.y = rowY + 18;
      const totalTop = doc.y;
      doc.rect(startX + pageWidth - 220, totalTop, 220, 48).fill("#eff6ff");
      doc
        .fillColor("#1e3a8a")
        .font("Helvetica-Bold")
        .fontSize(10)
        .text("Subscription Fee:", startX + pageWidth - 208, totalTop + 10);
      doc
        .fontSize(13)
        .text(
          formatCurrency(subscription.Price, subscription.Currency),
          startX + pageWidth - 208,
          totalTop + 26
        );

      // Governance & Notes
      doc.y = totalTop + 68;
      if (subscription.Notes) {
        doc
          .fillColor("#1e293b")
          .font("Helvetica-Bold")
          .fontSize(10)
          .text("Notes & Terms:", startX, doc.y);
        doc
          .moveDown(0.3)
          .font("Helvetica")
          .fontSize(9)
          .fillColor("#475569")
          .text(subscription.Notes, startX, doc.y, { width: pageWidth });
        doc.moveDown(1);
      }

      doc
        .fillColor("#64748b")
        .font("Helvetica")
        .fontSize(8.5)
        .text(
          "Policy Notice: Subscription licensing applies exclusively to client and non-SuperAdmin users. SuperAdmin accounts remain exempt from user subscription restrictions.",
          startX,
          doc.y + 8,
          { width: pageWidth }
        );

      // Footer
      doc
        .moveTo(startX, 760)
        .lineTo(startX + pageWidth, 760)
        .strokeColor("#cbd5e1")
        .stroke();
      doc
        .fillColor("#94a3b8")
        .fontSize(8)
        .text(
          `Generated automatically by ${company?.CompanyName || "ERP CRM System"} • ${new Date().toISOString()}`,
          startX,
          770,
          { width: pageWidth, align: "center" }
        );

      doc.end();
    } catch (err) {
      reject(err);
    }
  });

module.exports = { generateSubscriptionPDF };
