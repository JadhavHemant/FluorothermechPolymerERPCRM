/**
 * Shared ERP/CRM Form Validation, Error Focus/Scroll & Unsaved Changes Helpers
 */

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export const isEmptyValue = (value) =>
  value === undefined ||
  value === null ||
  (typeof value === "string" && value.trim() === "");

export const isValidEmail = (value) => {
  if (isEmptyValue(value)) return true;
  return EMAIL_REGEX.test(String(value).trim());
};

export const normalizePhoneDigits = (value) =>
  String(value ?? "").replace(/[^\d+]/g, "");

export const isValidPhone = (value, { minDigits = 7, maxDigits = 15 } = {}) => {
  if (isEmptyValue(value)) return true;
  const digitsOnly = String(value).replace(/\D/g, "");
  return digitsOnly.length >= minDigits && digitsOnly.length <= maxDigits;
};

export const formatPhoneValue = (value) => {
  const raw = String(value ?? "");
  const cleaned = raw.replace(/[^\d+\s()-]/g, "");
  return cleaned.slice(0, 20);
};

export const isValidNumber = (value, { min = null, max = null, allowNegative = false } = {}) => {
  if (isEmptyValue(value)) return true;
  const num = Number(value);
  if (Number.isNaN(num) || !Number.isFinite(num)) return false;
  if (!allowNegative && num < 0) return false;
  if (min !== null && num < min) return false;
  if (max !== null && num > max) return false;
  return true;
};

export const isValidDateRange = (startValue, endValue) => {
  if (isEmptyValue(startValue) || isEmptyValue(endValue)) return true;
  const start = new Date(startValue);
  const end = new Date(endValue);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return true;
  return end.getTime() >= start.getTime();
};

/**
 * Focus and smoothly scroll to the first invalid control inside a form/container.
 * Also applies a transient `.erp-shake-invalid` visual highlight class.
 */
export const focusFirstInvalidField = (containerOrRef, errors = {}) => {
  if (typeof document === "undefined") return false;

  const root =
    containerOrRef?.current instanceof HTMLElement
      ? containerOrRef.current
      : containerOrRef instanceof HTMLElement
      ? containerOrRef
      : document;

  const errorKeys = Object.keys(errors || {}).filter((k) => Boolean(errors[k]));
  let targetEl = null;

  for (const key of errorKeys) {
    const escaped =
      typeof CSS !== "undefined" && typeof CSS.escape === "function"
        ? CSS.escape(key)
        : key.replace(/"/g, '\\"');
    targetEl =
      root.querySelector(`[data-field="${escaped}"] input:not([disabled]), [data-field="${escaped}"] select:not([disabled]), [data-field="${escaped}"] textarea:not([disabled])`) ||
      root.querySelector(`[name="${escaped}"]:not([disabled]), [data-field="${escaped}"]:not([disabled])`);
    if (targetEl) break;
  }

  if (!targetEl) {
    targetEl = root.querySelector(
      '[aria-invalid="true"]:not([disabled]), .border-red-500:not([disabled]), .ring-red-500:not([disabled])'
    );
  }

  if (!targetEl) return false;

  const fieldWrapper = targetEl.closest("[data-field]") || targetEl;
  if (typeof fieldWrapper.scrollIntoView === "function") {
    fieldWrapper.scrollIntoView({ behavior: "smooth", block: "center", inline: "nearest" });
  }

  setTimeout(() => {
    try {
      targetEl.focus({ preventScroll: true });
    } catch {
      targetEl.focus?.();
    }
    fieldWrapper.classList.remove("erp-shake-invalid");
    // Force reflow so repeated invalid submits replay the shake animation
    void fieldWrapper.offsetWidth;
    fieldWrapper.classList.add("erp-shake-invalid");
    setTimeout(() => {
      fieldWrapper.classList.remove("erp-shake-invalid");
    }, 550);
  }, 80);

  return true;
};

/**
 * Compare baseline snapshot and current form state to detect unsaved edits.
 */
export const hasUnsavedFormChanges = (initialSnapshot, currentData, ignoredKeys = []) => {
  if (!initialSnapshot || !currentData) return false;
  const ignore = new Set(ignoredKeys);
  const keys = new Set([...Object.keys(initialSnapshot), ...Object.keys(currentData)]);

  for (const key of keys) {
    if (ignore.has(key)) continue;
    const prevVal = initialSnapshot[key] ?? "";
    const currVal = currentData[key] ?? "";
    if (String(prevVal) !== String(currVal)) {
      return true;
    }
  }
  return false;
};

export const confirmDiscardChanges = (
  isDirty,
  message = "You have unsaved changes. Are you sure you want to discard them?"
) => {
  if (!isDirty) return true;
  if (typeof window === "undefined") return true;
  return window.confirm(message);
};
