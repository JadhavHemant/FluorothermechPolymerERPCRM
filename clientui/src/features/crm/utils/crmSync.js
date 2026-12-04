const CRM_CHANGE_EVENT = "crm:data-changed";
const CRM_BROADCAST_CHANNEL = "erp-crm-sync";
const CRM_STORAGE_KEY = "__erp_crm_sync_ping__";

const getBroadcastChannel = () => {
  if (typeof window === "undefined" || typeof window.BroadcastChannel !== "function") {
    return null;
  }
  try {
    return new window.BroadcastChannel(CRM_BROADCAST_CHANNEL);
  } catch {
    return null;
  }
};

export const emitCrmChange = ({ entity = "crm", action = "update", id = null, record = null } = {}) => {
  if (typeof window === "undefined") {
    return;
  }

  const detail = {
    entity,
    action,
    id,
    recordId: record?.Id ?? id ?? null,
    timestamp: Date.now(),
  };

  window.dispatchEvent(new CustomEvent(CRM_CHANGE_EVENT, { detail }));

  const channel = getBroadcastChannel();
  if (channel) {
    try {
      channel.postMessage(detail);
    } catch {
      // Ignore postMessage failure in restricted contexts.
    } finally {
      try {
        channel.close();
      } catch {
        // Ignore close error.
      }
    }
  }

  try {
    window.localStorage.setItem(CRM_STORAGE_KEY, JSON.stringify(detail));
  } catch {
    // Ignore storage quota/privacy mode errors.
  }
};

export const subscribeCrmChanges = (onChange, { debounceMs = 150, refreshOnFocus = true } = {}) => {
  if (typeof window === "undefined" || typeof onChange !== "function") {
    return () => {};
  }

  let timer = null;
  const trigger = (detail = { entity: "crm", action: "refresh" }) => {
    if (timer) {
      window.clearTimeout(timer);
    }
    timer = window.setTimeout(() => {
      onChange(detail);
    }, debounceMs);
  };

  const handleCustomEvent = (event) => trigger(event?.detail || {});
  const handleStorageEvent = (event) => {
    if (event.key !== CRM_STORAGE_KEY || !event.newValue) {
      return;
    }
    try {
      trigger(JSON.parse(event.newValue));
    } catch {
      trigger({});
    }
  };
  const handleFocus = () => trigger({ entity: "crm", action: "focus" });
  const handleVisibility = () => {
    if (document.visibilityState === "visible") {
      trigger({ entity: "crm", action: "visible" });
    }
  };

  window.addEventListener(CRM_CHANGE_EVENT, handleCustomEvent);
  window.addEventListener("storage", handleStorageEvent);

  const channel = getBroadcastChannel();
  if (channel) {
    channel.onmessage = (event) => trigger(event?.data || {});
  }

  if (refreshOnFocus) {
    window.addEventListener("focus", handleFocus);
    document.addEventListener("visibilitychange", handleVisibility);
  }

  return () => {
    if (timer) {
      window.clearTimeout(timer);
    }
    window.removeEventListener(CRM_CHANGE_EVENT, handleCustomEvent);
    window.removeEventListener("storage", handleStorageEvent);
    if (channel) {
      try {
        channel.close();
      } catch {
        // Ignore close error.
      }
    }
    if (refreshOnFocus) {
      window.removeEventListener("focus", handleFocus);
      document.removeEventListener("visibilitychange", handleVisibility);
    }
  };
};

export { CRM_CHANGE_EVENT };
