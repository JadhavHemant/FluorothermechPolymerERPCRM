/**
 * ============================================
 *  APPLICATION CONFIGURATION
 * ============================================
 * 
 * Set `API_MODE` to control which server the app connects to.
 * 
 *   API_MODE = 'local'   → uses http://localhost:5351/api
 *   API_MODE = 'live'    → uses https://erp-project-apis.onrender.com/api
 * 
 * You can also override the URLs below if needed.
 * ============================================
 */

const ENV_API_URL = import.meta.env.VITE_API_BASE_URL
  ? String(import.meta.env.VITE_API_BASE_URL).replace(/\/$/, '')
  : '';

const CONFIG = {
  // ─── API MODE ───────────────────────────────────────────────
  // Change this to 'local' or 'live' as needed.
  // In production builds, setting VITE_API_BASE_URL overrides this automatically.
  API_MODE: 'local',   // <-- change to 'live' or set VITE_API_BASE_URL for production

  // ─── BASE URLS ──────────────────────────────────────────────
  LOCAL_API_URL: 'http://localhost:5351/api',
  LIVE_API_URL: ENV_API_URL || 'https://erp-project-apis.onrender.com/api',

  // ─── SOCKET URLS (derived from API URLs) ────────────────────
  // Socket.IO connects to the root server (without /api suffix)
  get LOCAL_SOCKET_URL() {
    return this.LOCAL_API_URL.replace(/\/api\/?$/, '');
  },
  get LIVE_SOCKET_URL() {
    return this.LIVE_API_URL.replace(/\/api\/?$/, '');
  },

  // ─── COMPUTED HELPERS ───────────────────────────────────────
  get API_BASE_URL() {
    if (ENV_API_URL) return ENV_API_URL;
    return this.API_MODE === 'live' ? this.LIVE_API_URL : this.LOCAL_API_URL;
  },
  get SOCKET_URL() {
    return this.API_BASE_URL.replace(/\/api\/?$/, '');
  },
  get IS_LIVE() {
    return Boolean(ENV_API_URL) || this.API_MODE === 'live';
  },
};

export default CONFIG;