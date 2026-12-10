const app = document.querySelector("#app");
const modalRoot = document.querySelector("#modalRoot");
const toastRegion = document.querySelector("#toastRegion");
const introSplash = document.querySelector("#introSplash");

function removeIntroSplash() {
  if (!introSplash) return;
  const remove = () => introSplash.remove();
  introSplash.addEventListener("animationend", (event) => {
    if (event.target === introSplash && event.animationName === "intro-splash") {
      remove();
    }
  });
  setTimeout(remove, 3200);
}

removeIntroSplash();

const todayISO = new Date().toISOString().slice(0, 10);
const fmtDate = (
  value,
  options = { month: "short", day: "numeric", year: "numeric" },
) => {
  // Newly registered patients may not have a visit/consultation date yet.
  // Intl.format throws for an invalid Date and aborts the whole page render.
  if (!value) return "Not recorded";
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return "Not recorded";
  return new Intl.DateTimeFormat("en-PH", options).format(date);
};
const fmtDateTime = (value) => {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return esc(value);
  return new Intl.DateTimeFormat("en-PH", {
    dateStyle: "medium",
    hour12: true,
    timeStyle: "short",
  }).format(date);
};
const formatClockTime = (value = "") => {
  const rawValue = String(value || "").trim();
  const match = rawValue.match(/^(\d{1,2}):(\d{2})(?:\s*(AM|PM))?$/i);

  if (!match) {
    const date = new Date(rawValue);
    return Number.isNaN(date.getTime())
      ? rawValue
      : date.toLocaleTimeString("en-PH", {
          hour: "numeric",
          hour12: true,
          minute: "2-digit",
        });
  }

  let hour = Number(match[1]);
  const minute = Number(match[2]);
  const meridiem = match[3]?.toUpperCase();

  if (meridiem === "PM" && hour < 12) hour += 12;
  if (meridiem === "AM" && hour === 12) hour = 0;
  if (hour > 23 || minute > 59) return rawValue;

  return new Date(2000, 0, 1, hour, minute).toLocaleTimeString("en-PH", {
    hour: "numeric",
    hour12: true,
    minute: "2-digit",
  });
};
const compactDateLabel = (value = new Date()) => {
  const now = value;
  const date = now.toLocaleDateString("en-PH", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
  const weekday = now.toLocaleDateString("en-PH", { weekday: "long" });
  return `${date} - ${weekday}`;
};
const initials = (name = "") => {
  const parts = String(name || "").trim().split(/\s+/).filter(Boolean);
  const firstAndLast = parts.length > 1 ? [parts[0], parts.at(-1)] : parts;
  return firstAndLast.map(part => Array.from(part)[0]).join("").toUpperCase();
};
const money = (value) =>
  new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP" }).format(
    value,
  );
const uid = (prefix) => `${prefix}-${Math.floor(1000 + Math.random() * 9000)}`;
const cap = (value = "") =>
  value.replaceAll("_", " ").replace(/\b\w/g, (c) => c.toUpperCase());
const esc = (value = "") =>
  String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");

const DATA_KEY_BASE = "alphastar-data-v2-clean";
const APP_SESSION_KEY = "alpha-session";
const APP_ROLE_KEY = "alpha-role";
const APP_PAGE_KEY = "alpha-current-page";
const APP_FILTER_KEY = "alpha-current-filter";
const INVENTORY_VIEW_KEY_BASE = "alpha-inventory-view-v1";
const THEME_KEY = "alpha-ui-theme";
const FIREBASE_SESSION_KEY = "alpha-firebase-session";
const REMEMBERED_LOGIN_KEY = "alpha-remembered-login";
const DESKTOP_DEVICE_ID_KEY = "alpha-desktop-device-id";
const DESKTOP_ACTIVITY_KEY_BASE = "alpha-desktop-activity-v1";
const REMOTE_SAVE_DELAY_MS = 1200;
const FORM_DRAFTS_KEY_BASE = "alpha-form-drafts-v1";
const MEDICAL_RECORDS_VIEW_KEY_BASE = "alpha-medical-records-view-v1";
const NOTIFICATION_READ_KEY_BASE = "alpha-notification-read-v1";
const NOTIFICATION_DELETED_KEY_BASE = "alpha-notification-deleted-v1";
const NOTIFICATION_CLEARED_KEY_BASE = "alpha-notification-cleared-through-v1";
const STORED_NOTIFICATION_LIMIT = 1000;
const FORM_DRAFT_SAVE_DELAY_MS = 180;
const FORM_DRAFT_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;
const PROFILE_AUTO_SAVE_DELAY_MS = 900;
const PROFILE_PHOTO_MAX_SOURCE_BYTES = 8 * 1024 * 1024;
const PROFILE_PHOTO_MAX_DATA_URL_LENGTH = 175_000;
const PROFILE_PHOTO_MAX_DIMENSION = 256;
const DRAFT_FORM_IDS = new Set([
  "staffForm",
  "patientForm",
  "inventoryForm",
  "supplyForm",
  "supplyStockForm",
  "profileForm",
  "availabilityForm",
  "scheduleForm",
]);
const REALTIME_SYNC_FAST_MS = 30000;
const REALTIME_SYNC_NORMAL_MS = 45000;
const REALTIME_SYNC_HIDDEN_MS = 90000;
const REALTIME_SYNC_EVENT_MS = 120;
const REALTIME_SYNC_BUSY_RETRY_MS = 700;
const REMOTE_SAVE_RETRY_MS = 10000;
const FIREBASE_QUOTA_PAUSE_MS = 15 * 60 * 1000;
const OTP_SENDER_EMAIL = "alphastar.laboratory1@gmail.com";
const OTP_DURATION_SECONDS = 10 * 60;
const OTP_RESEND_SECONDS = 60;
const cleanDefaults = {
  queue: [],
  medicalRecords: [],
  staff: [],
  appointments: [],
  inventory: [],
  supplies: [],
  supplyTransactions: [],
  transactions: [],
  auditLogs: [],
  patients: [],
  patientLinkArchive: [],
  schedules: [],
  profile: {
    name: "",
    email: "",
    contact: "",
    address: "",
    photo: "",
  },
  adminProfile: {
    name: "",
    email: "",
    contact: "",
    address: "",
    photo: "",
  },
  availability: {
    days: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
    opening: "07:00",
    closing: "18:00",
    slots: 5,
    unavailable: [],
  },
  notifications: [],
  desktopNotificationReadIds: [],
};

// Canonical accounts always come from Firebase; never display sample staff.
cleanDefaults.profile.accountId = "ID pending";
cleanDefaults.profile.accountRole = "staff";
cleanDefaults.adminProfile.accountId = "ID pending";
cleanDefaults.adminProfile.accountRole = "admin";

let activeAccountUid = "";

function accountStorageKey(baseKey) {
  return `${baseKey}:${activeAccountUid || "anonymous"}`;
}

const initialStoredFirebaseSession = readInitialDesktopAccountSession();
activeAccountUid = String(
  initialStoredFirebaseSession?.uid ||
    window.AlphaFirebase?.resolveSessionUid?.(initialStoredFirebaseSession) ||
    "",
);

function storedValue(key) {
  return sessionStorage.getItem(key) || localStorage.getItem(key);
}

function normalizeDesktopRole(role) {
  return String(role || "").toLowerCase() === "admin" ? "admin" : "staff";
}

function setStoredValue(key, value) {
  sessionStorage.setItem(key, value);
  localStorage.setItem(key, value);
}

function setAuthenticationValue(key, value, remember = false) {
  sessionStorage.setItem(key, value);
  if (remember) {
    localStorage.setItem(key, value);
  } else {
    localStorage.removeItem(key);
  }
}

function createLocalDesktopId() {
  const randomId =
    window.crypto?.randomUUID?.() ||
    `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 14)}`;
  return `desktop-${randomId.replace(/[^A-Za-z0-9_-]/g, "")}`;
}

function getDesktopDeviceId() {
  const stored = String(localStorage.getItem(DESKTOP_DEVICE_ID_KEY) || "");
  if (/^[A-Za-z0-9_-]{16,180}$/.test(stored)) return stored;
  const deviceId = createLocalDesktopId();
  localStorage.setItem(DESKTOP_DEVICE_ID_KEY, deviceId);
  return deviceId;
}

function currentDesktopSession() {
  return {
    deviceId: getDesktopDeviceId(),
    sessionId: state.firebase?.desktopSessionId || "",
  };
}

function removeStoredValue(key) {
  sessionStorage.removeItem(key);
  localStorage.removeItem(key);
}

function readStoredJson(key) {
  try {
    return JSON.parse(storedValue(key) || "null");
  } catch {
    removeStoredValue(key);
    return null;
  }
}

function readInitialDesktopAccountSession() {
  const existing = readStoredJson(FIREBASE_SESSION_KEY);
  const bridge = window.desktopBridge;
  if (!bridge?.readPinAccount || !bridge?.savePinAccount) return existing;
  try {
    // F5 keeps this window's session; a new window must enter its PIN again.
    if (existing && sessionStorage.getItem(FIREBASE_SESSION_KEY)) {
      if (bridge.savePinAccount(existing)?.ok !== true) throw new Error("Protected storage unavailable.");
      localStorage.removeItem(FIREBASE_SESSION_KEY);
      return existing;
    }
    const stored = bridge.readPinAccount();
    if (stored?.ok !== true) throw new Error("Protected storage unavailable.");
    let account = stored.account;
    // Migrate an older remembered account into encrypted storage, never restore it unlocked.
    if (!account && existing) {
      if (bridge.savePinAccount(existing)?.ok !== true) throw new Error("Protected storage unavailable.");
      const migrated = bridge.readPinAccount();
      if (migrated?.ok !== true) throw new Error("Protected storage unavailable.");
      account = migrated.account;
    }
    removeStoredValue(FIREBASE_SESSION_KEY);
    clearAppSession();
    if (!account) return null;
    sessionStorage.setItem(FIREBASE_SESSION_KEY, JSON.stringify(account));
    sessionStorage.setItem(APP_ROLE_KEY, account.role);
    return account;
  } catch {
    // Never fall back to persistent plaintext tokens or an unlocked clinical screen.
    removeStoredValue(FIREBASE_SESSION_KEY); clearAppSession();
    console.warn("Saved sign-in unavailable; password sign-in is required.");
    return null;
  }
}

function readRememberedLogin(mode, store = readStoredJson(REMEMBERED_LOGIN_KEY)) {
  const entry = store?.version === 2 ? store[normalizeDesktopRole(mode)] : null;
  const enabled = entry?.enabled === true;
  return { enabled, email: enabled && typeof entry.email === "string" ? normalizeEmail(entry.email) : "" };
}

function writeRememberedLoginPreference(email, enabled, mode) {
  const role = normalizeDesktopRole(mode), stored = readStoredJson(REMEMBERED_LOGIN_KEY);
  const next = { version: 2, lastMode: role };
  for (const name of ["staff", "admin"]) {
    const preference = readRememberedLogin(name, stored);
    if (preference.enabled) next[name] = preference;
  }
  if (enabled) next[role] = { enabled: true, email: normalizeEmail(email) };
  else delete next[role];
  localStorage.setItem(REMEMBERED_LOGIN_KEY, JSON.stringify(next));
  sessionStorage.removeItem(REMEMBERED_LOGIN_KEY);
}

function initialRememberedLogin(session, rememberSession, fallbackRole = "") {
  const store = readStoredJson(REMEMBERED_LOGIN_KEY);
  const mode = normalizeDesktopRole(fallbackRole || session?.role || store?.lastMode || "staff");
  let preference = readRememberedLogin(mode, store);
  if (!preference.enabled && rememberSession && ["admin", "staff"].includes(session?.role) && session.role === mode) {
    preference = { enabled: true, email: normalizeEmail(session.email) };
    try { writeRememberedLoginPreference(preference.email, true, mode); }
    catch (error) { console.warn("Remembered login could not be saved.", error); }
  }
  return { mode, ...preference };
}

function saveRememberedLogin(email = "", enabled = state.rememberMe, mode = state.loginMode) {
  const role = normalizeDesktopRole(mode);
  if (role === state.loginMode) {
    state.rememberMe = Boolean(enabled);
    state.rememberedLoginEmail = enabled ? normalizeEmail(email) : "";
  }
  try {
    writeRememberedLoginPreference(email, enabled, role);
  } catch (error) {
    console.warn("Remembered login could not be saved.", error);
  }
}

function selectRememberedLoginMode(mode) {
  state.loginMode = normalizeDesktopRole(mode);
  const preference = readRememberedLogin(state.loginMode);
  saveRememberedLogin(preference.email, preference.enabled, state.loginMode);
}

function readStoredIdSet(key) {
  try {
    const stored = JSON.parse(localStorage.getItem(key) || "[]");
    return new Set(
      (Array.isArray(stored) ? stored : [])
        .map((item) => String(item || "").trim())
        .filter(Boolean),
    );
  } catch {
    localStorage.removeItem(key);
    return new Set();
  }
}

function writeStoredIdSet(key, values) {
  try {
    localStorage.setItem(
      key,
      JSON.stringify(
        [...values]
          .map((item) => String(item || "").trim())
          .filter(Boolean)
          .slice(-STORED_NOTIFICATION_LIMIT),
      ),
    );
  } catch (error) {
    console.warn(error);
  }
}

function persistAppSession(role, remember = state.rememberMe) {
  setAuthenticationValue(APP_SESSION_KEY, "active", remember);
  setAuthenticationValue(APP_ROLE_KEY, normalizeDesktopRole(role), remember);
}

function persistViewState() {
  if (state?.screen !== "app") return;
  setStoredValue(APP_PAGE_KEY, state.page || "dashboard");
  setStoredValue(APP_FILTER_KEY, state.filter || "all");
  if (state.page === "inventory") setStoredValue(accountStorageKey(INVENTORY_VIEW_KEY_BASE), ["medicine", "supplies"].includes(state.inventoryView) ? state.inventoryView : "medicine");
  if (state.page === "records") {
    const section = ["approval", "history", "mape", "mape_history"].includes(state.medicalRecordsView) ? state.medicalRecordsView : "approval";
    setStoredValue(accountStorageKey(MEDICAL_RECORDS_VIEW_KEY_BASE), section);
  }
}
function readMedicalRecordsView() {
  const section = storedValue(accountStorageKey(MEDICAL_RECORDS_VIEW_KEY_BASE));
  return ["approval", "history", "mape", "mape_history"].includes(section) ? section : "approval";
}
function readInventoryView() {
  const section = storedValue(accountStorageKey(INVENTORY_VIEW_KEY_BASE));
  return ["medicine", "supplies"].includes(section) ? section : "medicine";
}

function clearAppSession() {
  removeStoredValue(APP_SESSION_KEY);
  removeStoredValue(APP_ROLE_KEY);
  removeStoredValue(APP_PAGE_KEY);
  removeStoredValue(APP_FILTER_KEY);
}

function readLocalData() {
  try {
    const stored = localStorage.getItem(accountStorageKey(DATA_KEY_BASE));
    if (!stored) return null;
    const parsed = JSON.parse(stored);
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch (error) {
    console.warn("Saved desktop data was invalid and has been reset.", error);
    localStorage.removeItem(accountStorageKey(DATA_KEY_BASE));
    return null;
  }
}

const saved = readLocalData();
const data = saved || structuredClone(cleanDefaults);

function ensureDataShape() {
  data.queue ||= [];
  if (!Array.isArray(data.medicalRecords)) data.medicalRecords = [];
  data.staff ||= structuredClone(cleanDefaults.staff);
  data.appointments ||= [];
  data.inventory ||= [];
  data.supplies ||= [];
  data.supplyTransactions ||= [];
  data.transactions ||= [];
  Object.assign(data, globalThis.AlphaFirebase?.withoutSampleStock?.(data));
  data.auditLogs ||= [];
  data.patients ||= [];
  if (!Array.isArray(data.patientLinkArchive)) data.patientLinkArchive = [];
  data.schedules ||= [];
  data.profile ||= structuredClone(cleanDefaults.profile);
  data.adminProfile ||= structuredClone(cleanDefaults.adminProfile);
  data.availability ||= structuredClone(cleanDefaults.availability);
  if (
    data.availability.opening === "08:00" &&
    data.availability.closing === "17:00"
  ) {
    data.availability.opening = cleanDefaults.availability.opening;
    data.availability.closing = cleanDefaults.availability.closing;
  }
  if (
    data.availability.opening === "07:00" &&
    data.availability.closing === "06:00"
  ) {
    data.availability.closing = cleanDefaults.availability.closing;
  }
  if (!Number.isFinite(Number(data.availability.slots)) || Number(data.availability.slots) < 1) {
    data.availability.slots = cleanDefaults.availability.slots;
  }
  if (!Array.isArray(data.availability.days) || !data.availability.days.includes("Sun")) {
    data.availability.days = [...cleanDefaults.availability.days];
  }
  data.notifications ||= [];
  data.patients.forEach((patient) => {
    patient.consultations ||= [];
    patient.prescriptions ||= [];
    patient.labs ||= [];
  });
}

ensureDataShape();

const rawStoredFirebaseSession = initialStoredFirebaseSession;
const recoveredStoredUid =
  rawStoredFirebaseSession && window.AlphaFirebase?.resolveSessionUid
    ? window.AlphaFirebase.resolveSessionUid(rawStoredFirebaseSession)
    : "";
const storedFirebaseSession = rawStoredFirebaseSession
  ? {
      ...rawStoredFirebaseSession,
      uid: rawStoredFirebaseSession.uid || recoveredStoredUid,
    }
  : null;
if (
  rawStoredFirebaseSession &&
  !rawStoredFirebaseSession.uid &&
  storedFirebaseSession.uid
) {
  const upgradedSession = JSON.stringify(storedFirebaseSession);
  if (localStorage.getItem(FIREBASE_SESSION_KEY)) {
    localStorage.setItem(FIREBASE_SESSION_KEY, upgradedSession);
  }
  if (sessionStorage.getItem(FIREBASE_SESSION_KEY)) {
    sessionStorage.setItem(FIREBASE_SESSION_KEY, upgradedSession);
  }
}
const hasRememberedFirebaseSession = Boolean(
  localStorage.getItem(FIREBASE_SESSION_KEY),
);
const hasSecureStoredSession = Boolean(
  storedFirebaseSession?.desktopTwoFactor === true &&
    (storedFirebaseSession?.idToken || storedFirebaseSession?.refreshToken),
);
const hasPinAccountSession = Boolean(
  typeof storedFirebaseSession?.uid === "string" && storedFirebaseSession.uid &&
  typeof storedFirebaseSession?.email === "string" && storedFirebaseSession.email &&
  typeof storedFirebaseSession?.refreshToken === "string" && storedFirebaseSession.refreshToken &&
  ["admin", "staff"].includes(storedFirebaseSession?.role),
);
const storedRememberedLogin = initialRememberedLogin(storedFirebaseSession, hasRememberedFirebaseSession && hasSecureStoredSession, storedValue(APP_ROLE_KEY));
const rememberedLoginEnabled = storedRememberedLogin.enabled;
const rememberedLoginEmail = storedRememberedLogin.email;
const resumedAppLaunch =
  !sessionStorage.getItem(APP_SESSION_KEY) &&
  Boolean(localStorage.getItem(APP_SESSION_KEY)) &&
  hasSecureStoredSession;
const state = {
  screen:
    storedValue(APP_SESSION_KEY) && hasSecureStoredSession ? "app" : hasPinAccountSession ? "otp" : "login",
  role: normalizeDesktopRole(
    storedValue(APP_ROLE_KEY) || storedFirebaseSession?.role || "staff",
  ),
  theme: storedValue(THEME_KEY) === "dark" ? "dark" : "light",
  loginMode: storedRememberedLogin.mode,
  rememberMe: rememberedLoginEnabled,
  rememberedLoginEmail,
  page: storedValue(APP_PAGE_KEY) === "schedule" ? "dashboard" : storedValue(APP_PAGE_KEY) || "dashboard",
  filter: storedValue(APP_PAGE_KEY) === "access"
      ? "profile"
      : storedValue(APP_FILTER_KEY) || "all",
  search: "",
  accountTypeFilter: "all",
  medicalRecordsView: readMedicalRecordsView(),
  smpeFormTypeFilter: "all",
  patientRecordsMonth: "",
  patientFormHistoryMonth: "",
  dashboardAnalyticsYear: "",
  smpeSelection: null,
  smpeSaving: false,
  subview: "list",
  selectedId: null,
  charts: [],
  chartMap: {},
  sidebarOpen: false,
  accessMenuOpen:
    !resumedAppLaunch &&
    normalizeDesktopRole(
      storedValue(APP_ROLE_KEY) || storedFirebaseSession?.role || "staff",
    ) === "admin" &&
    ["accounts", "patients"].includes(storedValue(APP_PAGE_KEY)),
  scheduleMenuOpen: false,
  inventoryMenuOpen: !resumedAppLaunch && storedValue(APP_PAGE_KEY) === "inventory",
  inventoryView: readInventoryView(),
  appointmentsMenuOpen: false,
  queueMenuOpen: false,
  appointmentView: "history",
  appointmentListView: "history",
  appointmentQuickFilter: "all",
  appointmentSourceFilter: "all",
  appointmentDateFilter: "",
  appointmentBookedFilter: "",
  appointmentStatusFilter: "all",
  queueHistoryStatusFilter: "all",
  queueHistoryServiceFilter: "all",
  queueHistoryDateFilter: "",
  appointmentServiceFilter: "all",
  appointmentDoctorFilter: "all",
  appointmentBadgeMode: "total",
  appointmentDateMode: "all",
  appointmentDateFrom: "",
  appointmentDateTo: "",
  firestoreAppointmentsLoaded: false,
  firestoreAppointmentIds: new Set(),
  firestoreAppointmentNotice: 0,
  firestoreAuditLogsLoaded: false,
  systemLogActionFilter: "all",
  systemLogDateFilter: "",
  systemLogRoleFilter: "all",
  systemLogSourceFilter: "all",
  systemLogSection: "desktop",
  logsMenuOpen: !resumedAppLaunch && storedValue(APP_PAGE_KEY) === 'logs',
  profileOpen: false,
  tvDisplayOpen: false,
  navScrollTop: 0,
  syncStatus: "offline",
  syncMessage: "",
  pinConfigured: hasSecureStoredSession ? true : typeof storedFirebaseSession?.desktopPinConfigured === "boolean" ? storedFirebaseSession.desktopPinConfigured : null,
  pinVerifying: false,
  otpSeconds: OTP_DURATION_SECONDS,
  otpResendSeconds: 0,
  otpCode: "",
  otpChallengeToken: "",
  otpDeliveryMessage: "",
  otpDeliveryError: false,
  passwordResetEmail: "",
  pendingAccountVerification: null,
  pendingAccountDeletion: null,
  pendingEmailChange: null,
  firebase: storedFirebaseSession,
  screenTransition: "",
};
let lastRenderedPage = state.page;
let lastRemoteSignature = "";
let localQuotaWarningShown = false;
let resumedWelcomeToastShown = false;
let formDraftSaveTimer;
const TV_EXIT_IDLE_MS = 3000;
let tvExitHideTimer = null;
let tvExitVisibleUntil = 0;
let tvIdleResumeContext = null;
let tvQueuePageStartedAt = 0;
const tvCalledDisplay = AlphaTvQueueDisplay.create({
  read: owner => sessionStorage.getItem(`alphastar:tv-calls:${owner}`),
  write: (owner, value) => sessionStorage.setItem(`alphastar:tv-calls:${owner}`, value),
});
let desktopPinLockContext = null;
let desktopPinRecoveryDialog = null;
const desktopIdleGuard = AlphaDesktopPinLock.create({
  now: () => Date.now(),
  onLock: (owner) => { if (owner === state.firebase?.uid && state.screen === "app") lockDesktopWorkspace(); },
  onActivity: (owner, timestamp) => setAuthenticationValue(`${DESKTOP_ACTIVITY_KEY_BASE}:${owner}`, String(timestamp), state.rememberMe),
});
let profileAutoSaveTimer;
let profileAutoSaveInFlight = false;
let profileAutoSaveQueued = false;
let profileAutoSaveErrorShown = false;
let lastProfileAutoSaveSignature = "";
let profileUpdateQueue = Promise.resolve();
const restoredFormDraftKeys = new Set();
const committedFormDraftKeys = new Set();

function currentDraftOwner() {
  return String(state.firebase?.uid || state.firebase?.email || "")
    .trim()
    .toLowerCase();
}

function editableDraftForm(target) {
  const form = target?.closest?.("form");
  return form && DRAFT_FORM_IDS.has(form.id) ? form : null;
}

function readFormDraftStore() {
  let drafts = {};
  try {
    const stored = JSON.parse(
      localStorage.getItem(accountStorageKey(FORM_DRAFTS_KEY_BASE)) || "{}",
    );
    if (stored && typeof stored === "object" && !Array.isArray(stored)) {
      drafts = stored;
    }
  } catch {
    localStorage.removeItem(accountStorageKey(FORM_DRAFTS_KEY_BASE));
  }

  const cutoff = Date.now() - FORM_DRAFT_MAX_AGE_MS;
  Object.entries(drafts).forEach(([key, draft]) => {
    if (!draft || Number(draft.updatedAt || 0) < cutoff) delete drafts[key];
  });
  return drafts;
}

function writeFormDraftStore(drafts) {
  try {
    const entries = Object.entries(drafts)
      .sort(
        ([, a], [, b]) => Number(b.updatedAt || 0) - Number(a.updatedAt || 0),
      )
      .slice(0, 50);
    localStorage.setItem(
      accountStorageKey(FORM_DRAFTS_KEY_BASE),
      JSON.stringify(Object.fromEntries(entries)),
    );
  } catch (error) {
    console.warn("Unable to save the form draft.", error);
  }
}

function formDraftEntity(form) {
  if (form.id === "profileForm") return "self";
  if (form.id === "availabilityForm") return "clinic";
  if (form.id === "scheduleForm") return form.dataset.scheduleId || "new";
  return state.selectedId || "new";
}

function formDraftKey(form) {
  const owner = currentDraftOwner();
  if (!owner || !form || !DRAFT_FORM_IDS.has(form.id)) return "";
  return `${owner}::${form.id}::${formDraftEntity(form)}`;
}

function safeFormDraftValues(form) {
  const values = {};
  Array.from(form.elements || []).forEach((control) => {
    const name = String(control.name || "");
    const type = String(control.type || "").toLowerCase();
    if (
      !name ||
      ["password", "file", "submit", "button", "reset"].includes(type) ||
      /(password|pin|token|secret|otp|code)/i.test(name)
    ) {
      return;
    }

    if (type === "checkbox") {
      values[name] ||= [];
      if (control.checked) values[name].push(control.value || "on");
      return;
    }
    if (type === "radio") {
      if (control.checked) values[name] = control.value;
      return;
    }
    if (control.tagName === "SELECT" && control.multiple) {
      values[name] = Array.from(control.selectedOptions).map((option) => option.value);
      return;
    }
    values[name] = control.value;
  });
  return values;
}

function saveFormDraft(form) {
  const key = formDraftKey(form);
  if (!key) return;
  const drafts = readFormDraftStore();
  drafts[key] = {
    values: safeFormDraftValues(form),
    page: state.page,
    filter: state.filter,
    subview: state.subview,
    selectedId: state.selectedId || "",
    updatedAt: Date.now(),
  };
  writeFormDraftStore(drafts);
}

function scheduleFormDraftSave(form) {
  clearTimeout(formDraftSaveTimer);
  formDraftSaveTimer = setTimeout(
    () => saveFormDraft(form),
    FORM_DRAFT_SAVE_DELAY_MS,
  );
}

function clearFormDraft(form) {
  const key = formDraftKey(form);
  if (!key) return;
  clearTimeout(formDraftSaveTimer);
  formDraftSaveTimer = null;
  const drafts = readFormDraftStore();
  delete drafts[key];
  restoredFormDraftKeys.delete(key);
  committedFormDraftKeys.delete(key);
  writeFormDraftStore(drafts);
}

function markFormDraftCommitted(form) {
  const key = formDraftKey(form);
  if (!key) return;
  saveFormDraft(form);
  committedFormDraftKeys.add(key);
}

function clearCommittedFormDrafts() {
  if (!committedFormDraftKeys.size) return;
  const drafts = readFormDraftStore();
  committedFormDraftKeys.forEach((key) => {
    delete drafts[key];
    restoredFormDraftKeys.delete(key);
  });
  committedFormDraftKeys.clear();
  writeFormDraftStore(drafts);
}

function restoreFormDraft(form) {
  const key = formDraftKey(form);
  if (!key) return false;
  const draft = readFormDraftStore()[key];
  if (!draft?.values || typeof draft.values !== "object") return false;

  let changed = false;
  Array.from(form.elements || []).forEach((control) => {
    const name = String(control.name || "");
    const type = String(control.type || "").toLowerCase();
    if (!name || !(name in draft.values)) return;
    if (
      control.readOnly ||
      control.disabled ||
      ["password", "file", "submit", "button", "reset"].includes(type) ||
      /(password|pin|token|secret|otp|code)/i.test(name)
    ) {
      return;
    }

    const value = draft.values[name];
    if (type === "checkbox") {
      const checked =
        Array.isArray(value) && value.includes(control.value || "on");
      if (control.checked !== checked) changed = true;
      control.checked = checked;
      return;
    }
    if (type === "radio") {
      const checked = control.value === value;
      if (control.checked !== checked) changed = true;
      control.checked = checked;
      return;
    }
    if (
      control.tagName === "SELECT" &&
      control.multiple &&
      Array.isArray(value)
    ) {
      Array.from(control.options).forEach((option) => {
        const selected = value.includes(option.value);
        if (option.selected !== selected) changed = true;
        option.selected = selected;
      });
      return;
    }
    const nextValue = value == null ? "" : String(value);
    if (control.value !== nextValue) changed = true;
    control.value = nextValue;
  });

  if (!changed) {
    clearFormDraft(form);
    return false;
  }
  state.formDirty = true;
  if (!restoredFormDraftKeys.has(key)) {
    restoredFormDraftKeys.add(key);
    if (!["inventoryForm", "supplyForm", "supplyStockForm"].includes(form.id)) toast("Your unfinished changes were restored.");
  }
  return true;
}

function persistVisibleFormDrafts() {
  if (!state.formDirty) return;
  document.querySelectorAll("form").forEach((form) => {
    if (DRAFT_FORM_IDS.has(form.id)) saveFormDraft(form);
  });
}

function clearVisibleFormDrafts() {
  document.querySelectorAll("form").forEach((form) => {
    if (DRAFT_FORM_IDS.has(form.id)) clearFormDraft(form);
  });
}

function restoreVisibleFormDrafts() {
  document.querySelectorAll("form").forEach((form) => {
    if (DRAFT_FORM_IDS.has(form.id)) restoreFormDraft(form);
    if (form.id === "profileForm") syncProfileSaveState(form);
    if (form.id === "staffForm" && !form.classList.contains("account-create-form")) syncClinicAccountEditSaveState(form);
  });
}

function applyTheme() {
  state.theme = "light";
  const theme = "light";
  document.documentElement.dataset.theme = theme;
  document.documentElement.style.colorScheme = theme;
}

function setTheme(theme) {
  state.theme = "light";
  setStoredValue(THEME_KEY, state.theme);
  applyTheme();
}

function appLogoSrc() {
  return "./assets/alphastar picture.png";
}

function dashboardLogoSrc() {
  return "./assets/alphastarlogo.png";
}

function authLogoSrc() {
  return appLogoSrc();
}

function syncLogoImages() {
  const logoSrc = appLogoSrc();
  document
    .querySelectorAll(".brand-logo, .tv-brand-logo, .logo-mark, .intro-logo")
    .forEach((image) => {
      if (image.getAttribute("src") !== logoSrc) image.src = logoSrc;
    });
}

applyTheme();
syncLogoImages();

if (state.firebase?.role) state.role = normalizeDesktopRole(state.firebase.role);
if (!hasSecureStoredSession) {
  clearAppSession();
}
if (
  state.screen === "app" &&
  !state.firebase?.idToken &&
  !state.firebase?.refreshToken
) {
  state.screen = "login";
  clearAppSession();
}

let remoteSaveTimer;
let quotaResumeTimer;
let firestoreAppointmentUnsubscribe;
let firestoreAuditLogUnsubscribe;
let firestoreAuditLogsCache = [];
let firestoreAuditSyncRevision = 0;
const save = ({ sync = true } = {}) => {
  saveLocalData();
  if (!sync || !state.firebase?.idToken || !window.AlphaFirebase) return;
  state.localChangesPending = true;
  if (firebaseSyncPaused() || navigator.onLine === false) {
    updateSyncBadge();
    return;
  }
  setSyncStatus("saving", "Saving changes to Firebase");
  clearTimeout(remoteSaveTimer);
  remoteSaveTimer = setTimeout(() => {
    remoteSaveTimer = null;
    void syncFirebaseData();
  }, REMOTE_SAVE_DELAY_MS);
};

function persistFirebaseSession(session) {
  const stableSession = {
    ...session,
    uid: session?.uid || state.firebase?.uid || "",
    desktopPinConfigured: session?.desktopTwoFactor === true ? true :
      typeof session?.desktopPinConfigured === "boolean" ? session.desktopPinConfigured :
      session?.uid === state.firebase?.uid ? state.pinConfigured : null,
  };
  const protectedSession = window.desktopBridge?.savePinAccount;
  if (protectedSession && protectedSession(stableSession)?.ok !== true) {
    throw new Error("Your sign-in could not be saved securely. Please restart Alphastar and try again.");
  }
  if (activeAccountUid !== String(stableSession.uid || "")) {
    resetDesktopPinLock();
    stopRealtimeSync();
    window.AlphaFirebase?.resetClinicCache?.();
    state.syncGeneration = (state.syncGeneration || 0) + 1;
    state.pendingRemoteData = null;
    state.localChangesPending = false;
    state.remoteSaveRetryAt = 0;
    state.remoteLoading = false;
    state.remoteSaving = false;
    lastRemoteSignature = "";
    state.realtimeAuditLogsCache = [];
    state.firestoreAuditLogsLoaded = false;
    firestoreAuditLogsCache = [];
    Object.assign(data, structuredClone(cleanDefaults));
    activeAccountUid = String(stableSession.uid || "");
    state.medicalRecordsView = readMedicalRecordsView();
    state.smpeFormTypeFilter = "all";
    state.patientRecordsMonth = ""; state.patientFormHistoryMonth = "";
    state.dashboardAnalyticsYear = "";
    state.allFormsApprovalDateFilter = ""; state.allFormsHistoryDateFilter = "";
    state.smpeSelection = null;
    state.smpeSaving = false;
    state.smpeApprovalDateFilter = ""; state.smpeHistoryDateFilter = ""; state.mapeApprovalDateFilter = ""; state.mapeHistoryDateFilter = "";
    state.queueHistoryDateFilter = "";
    Object.assign(data, readLocalData() || {});
    ensureDataShape();
  }
  activeAccountUid = String(stableSession.uid || "");
  state.firebase = stableSession;
  const shouldPersist = Boolean(
    !protectedSession && state.rememberMe && stableSession.desktopTwoFactor === true,
  );
  setAuthenticationValue(
    FIREBASE_SESSION_KEY,
    JSON.stringify(stableSession),
    shouldPersist,
  );
}

function clearFirebaseSession() {
  if (window.desktopBridge?.clearPinAccount && window.desktopBridge.clearPinAccount()?.ok !== true) {
    throw new Error("Your saved sign-in could not be removed. Please try Logout again.");
  }
  resetDesktopPinLock();
  state.pinVerifying = false;
  state.syncGeneration = (state.syncGeneration || 0) + 1;
  state.pendingRemoteData = null;
  state.localChangesPending = false;
  state.remoteSaveRetryAt = 0;
  state.remoteLoading = false;
  state.remoteSaving = false;
  lastRemoteSignature = "";
  clearTimeout(remoteSaveTimer);
  remoteSaveTimer = null;
  window.AlphaFirebase?.resetClinicCache?.();
  state.bookingSchedule = null;
  delete state.inventoryDetailView; delete state.inventoryStockAction;
  state.legacyFirestoreAppointments = [];
  state.firebase = null;
  data.medicalRecords = [];
  data.patientLinkArchive = [];
  state.smpeSelection = null;
  state.smpeSaving = false;
  state.smpeApprovalDateFilter = ""; state.smpeHistoryDateFilter = ""; state.mapeApprovalDateFilter = ""; state.mapeHistoryDateFilter = "";
  state.queueHistoryDateFilter = "";
  state.medicalRecordsView = "approval";
  state.smpeFormTypeFilter = "all";
  state.patientRecordsMonth = ""; state.patientFormHistoryMonth = "";
  state.dashboardAnalyticsYear = "";
  state.allFormsApprovalDateFilter = ""; state.allFormsHistoryDateFilter = "";
  activeAccountUid = "";
  state.firebasePausedUntil = 0;
  state.firestoreAuditLogsLoaded = false;
  state.realtimeAuditLogsCache = [];
  firestoreAuditLogsCache = [];
  clearTimeout(quotaResumeTimer);
  removeStoredValue(FIREBASE_SESSION_KEY);
  stopRealtimeSync();
  setSyncStatus("offline", "Offline");
}

function startDesktopIdleTimer({ verified = false } = {}) {
  const owner = state.firebase?.uid;
  if (state.screen !== "app" || !owner || state.firebase.desktopTwoFactor !== true) return;
  const key = `${DESKTOP_ACTIVITY_KEY_BASE}:${owner}`;
  if (state.tvDisplayOpen) {
    // Public queue viewing is not staff activity. Keep the idle guard stopped,
    // and make a reload require PIN instead of resuming an unlocked workspace.
    desktopIdleGuard.stop(); removeStoredValue(key); return;
  }
  const timestamp = verified ? Date.now() : Number(storedValue(key));
  if (verified) setAuthenticationValue(key, String(timestamp), state.rememberMe);
  desktopIdleGuard.start(owner, timestamp);
}

function resetDesktopPinLock() {
  desktopPinRecoveryDialog?.close({ restoreFocus: false });
  desktopPinRecoveryDialog = null;
  desktopIdleGuard.stop();
  tvIdleResumeContext = null;
  if (state.firebase?.uid) removeStoredValue(`${DESKTOP_ACTIVITY_KEY_BASE}:${state.firebase.uid}`);
  if (desktopPinLockContext) {
    // Logout/account changes must never reveal the retained old workspace.
    app.innerHTML = ""; modalRoot.innerHTML = ""; toastRegion.innerHTML = "";
  }
  document.querySelector("#desktopPinLockRoot")?.remove();
  for (const root of [app, modalRoot, toastRegion]) {
    root.inert = false; root.classList.remove("pin-workspace-hidden"); root.removeAttribute("aria-hidden");
  }
  document.body.classList.remove("desktop-pin-locked");
  desktopPinLockContext = null;
}

function lockDesktopWorkspace({ reason = "inactivity" } = {}) {
  if (state.screen !== "app" || !state.firebase?.uid) return;
  if (modalRoot.querySelector("[data-clinic-report-preview]")) closeModal();
  tvIdleResumeContext = null;
  persistVisibleFormDrafts();
  persistViewState();
  const viewKeys = ["page", "filter", "subview", "selectedId", "medicalRecordsView", "smpeFormTypeFilter", "smpeSelection", "formDirty", "tvDisplayOpen"];
  desktopPinLockContext = {
    owner: state.firebase.uid, reason, hadWorkspace: Boolean(app.querySelector(".app-shell")),
    focused: document.activeElement, scroll: window.scrollY,
    mainScroll: app.querySelector(".app-main")?.scrollTop || 0,
    navScroll: app.querySelector(".nav-list")?.scrollTop || 0,
    view: Object.fromEntries(viewKeys.map(key => [key, state[key]])),
  };
  state.screen = "pin-lock"; state.pinConfigured = true; state.pinVerifying = false;
  desktopIdleGuard.stop();
  removeStoredValue(`${DESKTOP_ACTIVITY_KEY_BASE}:${state.firebase.uid}`);
  stopRealtimeSync();
  clearTimeout(profileAutoSaveTimer); clearTimeout(formDraftSaveTimer); clearTimeout(remoteSaveTimer);
  clearTimeout(window.searchTimer); remoteSaveTimer = null;
  // Keep ordinary form fields in the existing DOM; clear credentials only.
  for (const input of document.querySelectorAll("input")) {
    if (input.type === "password" || /(?:password|pin|token|secret|otp)(?:code|confirmation)?$/i.test(input.name || "") ||
        input.autocomplete === "one-time-code") input.value = "";
  }
  for (const root of [app, modalRoot, toastRegion]) {
    root.inert = true; root.classList.add("pin-workspace-hidden"); root.setAttribute("aria-hidden", "true");
  }
  introSplash?.remove();
  document.querySelectorAll(".workspace-transition-cover").forEach(node => node.remove());
  document.body.classList.add("desktop-pin-locked");
  renderDesktopPinLock();
}

function renderDesktopPinLock() {
  window.AlphaProfilePhotoCrop?.cancel();
  if (document.querySelector("#desktopPinLockRoot")) return;
  const root = document.createElement("div");
  root.id = "desktopPinLockRoot";
  root.innerHTML = desktopPinMarkup({ locked: true, lockReason: desktopPinLockContext?.reason });
  document.body.append(root);
  const input = root.querySelector("#staffLoginPin");
  input?.focus();
  if (input) syncDesktopPinSlots(input);
}

function finishDesktopPinUnlock() {
  const context = desktopPinLockContext;
  if (!context || context.owner !== state.firebase?.uid || state.screen !== "pin-lock") return;
  const returnToDashboard = context.reason !== "tv-exit";
  Object.assign(state, context.view, { screen: "app", pinVerifying: false });
  desktopPinLockContext = null;
  startDesktopIdleTimer({ verified: true });
  for (const root of [app, modalRoot, toastRegion]) {
    root.inert = false; root.classList.remove("pin-workspace-hidden"); root.removeAttribute("aria-hidden");
  }
  document.body.classList.remove("desktop-pin-locked");
  document.querySelector("#desktopPinLockRoot")?.remove();
  if (returnToDashboard) {
    // Ordinary unfinished forms were saved as drafts when the idle lock began.
    // Return to a clean Dashboard without reopening the old form or modal.
    modalRoot.innerHTML = ""; toastRegion.innerHTML = "";
    resetWorkspaceNavigation();
    state.inventoryMenuOpen = false;
    renderAtWorkspaceTop();
    toast(`Welcome to Alpha Star Clinic, ${welcomeUserName()}!`);
  } else if (!context.hadWorkspace) render({ keepWorkspaceScroll: true });
  else {
    app.querySelector(".app-main")?.scrollTo({ top: context.mainScroll, behavior: "instant" });
    app.querySelector(".nav-list")?.scrollTo({ top: context.navScroll, behavior: "instant" });
    window.scrollTo({ top: context.scroll, behavior: "instant" });
    if (context.focused?.isConnected && !context.focused.disabled) context.focused.focus({ preventScroll: true });
  }
  startRealtimeSync();
  if (state.localChangesPending) void syncFirebaseData();
}

function openDesktopPinRecovery(surface) {
  if (!["otp", "pin-lock"].includes(state.screen) || !state.firebase?.uid || !surface?.isConnected) return;
  const help = surface.querySelector("[data-pin-help-content]");
  if (!help || help.querySelector("dialog[open]")) return;
  if (!window.AlphaDesktopPinRecovery?.create) {
    help.textContent = "PIN recovery is unavailable. Completely exit and reopen Alphastar Desktop to load the updated app.";
    return;
  }
  const owner = state.firebase.uid, generation = state.syncGeneration || 0;
  const isCurrent = () => owner === state.firebase?.uid && generation === (state.syncGeneration || 0) &&
    ["otp", "pin-lock"].includes(state.screen) && surface.isConnected;
  const form = surface.querySelector("#otpForm");
  if (!form) return;
  // Cancel an earlier unlock before presenting recovery. Late replies cannot
  // unlock a retained workspace, even after this dialog has been dismissed.
  state.pinAttemptRevision = (state.pinAttemptRevision || 0) + 1;
  state.pinVerifying = false;
  form.inert = true;
  form.removeAttribute("aria-busy");
  for (const input of form.querySelectorAll("input")) { input.value = ""; input.disabled = false; }
  const submit = form.querySelector('button[type="submit"]');
  if (submit) { submit.disabled = false; submit.textContent = state.pinConfigured === false ? "Save PIN and Continue" : "Unlock"; }
  const input = form.querySelector("#staffLoginPin");
  if (input) updateDesktopPinEntry(input);
  const error = form.querySelector("#otpError");
  if (error) error.textContent = "";
  let controller;
  const restore = () => {
    if (desktopPinRecoveryDialog !== controller) return;
    desktopPinRecoveryDialog = null;
    if (!isCurrent()) return;
    form.inert = false;
    if (input) { input.value = ""; updateDesktopPinEntry(input); input.focus(); syncDesktopPinSlots(input); }
  };
  controller = AlphaDesktopPinRecovery.create({
    document,
    icon: desktopResetIcon,
    getAccount: () => ["otp", "pin-lock"].includes(state.screen) ? { uid: state.firebase?.uid || "", email: state.firebase?.email || "" } : null,
    request: async (step, payload) => {
      if (!isCurrent() || desktopPinRecoveryDialog !== controller) throw new Error("The account changed. Please reopen Forgot PIN.");
      if (!(await ensureFirebaseSession())) throw new Error("Please connect to the internet and try again.");
      if (!isCurrent() || desktopPinRecoveryDialog !== controller) throw new Error("The account changed. Please reopen Forgot PIN.");
      return AlphaFirebase.recoverStaffPin(state.firebase.idToken, step, payload);
    },
    friendlyError: (cause) => {
      const message = window.AlphaFirebase?.friendlyError?.(cause) || cause?.message || "Please try again.";
      return String(message).replace(/PIN code/g, "OTP");
    },
    onReset: () => {
      if (!isCurrent() || desktopPinRecoveryDialog !== controller) return;
      state.pinConfigured = true;
      persistFirebaseSession({ ...state.firebase, desktopPinConfigured: true });
      // Recovery changes the verifier only. The new PIN is still required.
    },
    onClose: restore,
  });
  desktopPinRecoveryDialog = controller;
  try {
    if (controller.open(surface) === false) throw new Error("Unable to open PIN recovery. Please try again.");
  }
  catch (cause) {
    controller.close({ restoreFocus: false });
    restore();
    help.textContent = cause?.message || "Unable to open PIN recovery. Please try again.";
  }
}

function resetWorkspaceNavigation() {
  delete state.workspaceReports;
  delete state.smpeBackRequest;
  delete state.smpeDeleteRequest;
  window.AlphaProfilePhotoCrop?.cancel();
  window.AlphaHumanChat?.reset(); delete state.humanChatId;
  delete state.inventoryDetailView; delete state.inventoryStockAction;
  // Logout, fresh sign-in and inactivity unlock start a clean workspace.
  // Refresh and TV-return unlock keep their restore behavior; stored drafts stay intact.
  Object.assign(state, {
    page: "dashboard",
    filter: "all",
    search: "",
    subview: "list",
    selectedId: null,
    pendingNav: null,
    formDirty: false,
    medicalRecordsView: "approval",
    smpeFormTypeFilter: "all",
    smpeSelection: null,
    sidebarOpen: false,
    profileOpen: false,
    tvDisplayOpen: false,
    accessMenuOpen: false,
    scheduleMenuOpen: false,
    appointmentsMenuOpen: false,
    recordsMenuOpen: false,
    inventoryMenuOpen: false,
    logsMenuOpen: false,
    reportsMenuOpen: false,
    systemLogNavRequest: null,
    queueMenuOpen: false,
  });
}

function completeDesktopLogout() {
  clearAppSession();
  clearFirebaseSession();
  resetWorkspaceNavigation();
  state.screen = "login";
  state.screenTransition = "";
  // Logout replaces the screen in one render: no fade, blur, scale or delay.
  // A still-finishing login cover must not obscure the logged-out form.
  document.querySelectorAll(".workspace-transition-cover").forEach(node => node.remove());
  render();
}

function desktopPinAction(button) {
  const surface = button.closest(".pin-page");
  const help = surface?.querySelector("[data-pin-help-content]");
  if (!help) return false;
  if (button.matches("[data-pin-help]")) {
    openDesktopPinRecovery(surface);
    return true;
  }
  if (button.matches("[data-pin-logout]")) {
    if (help.querySelector("dialog[open]")) return true;
    // Opening the choice cancels any pending unlock, even if No is pressed
    // before the old request returns. Its late reply/finally must be ignored.
    state.pinAttemptRevision = (state.pinAttemptRevision || 0) + 1;
    state.pinVerifying = false;
    const form = surface.querySelector("#otpForm");
    form.inert = true; form.removeAttribute("aria-busy");
    for (const input of form.querySelectorAll("input")) { input.value = ""; input.disabled = false; }
    const submit = form.querySelector('button[type="submit"]');
    submit.disabled = false; submit.textContent = state.pinConfigured === false ? "Save PIN and Continue" : "Unlock";
    updateDesktopPinEntry(form.querySelector("#staffLoginPin"));
    help.innerHTML = '<dialog class="pin-logout-dialog" aria-labelledby="pinLogoutTitle" aria-describedby="pinLogoutDescription"><h2 id="pinLogoutTitle">Confirm logout</h2><p id="pinLogoutDescription">Are you sure you want to log out of your Alphastar account?</p><div class="pin-logout-actions"><button class="pin-logout-no" type="button" data-pin-logout-cancel aria-label="No, stay logged in">No</button><button class="pin-logout-yes" type="button" data-pin-logout-confirm aria-label="Yes, log out">Yes</button></div></dialog>';
    const dialog = help.querySelector("dialog");
    dialog.addEventListener("cancel", (event) => {
      event.preventDefault();
      desktopPinAction(dialog.querySelector("[data-pin-logout-cancel]"));
    });
    dialog.showModal();
    dialog.querySelector("[data-pin-logout-cancel]").focus();
    return true;
  }
  if (button.matches("[data-pin-logout-cancel]")) {
    const dialog = help.querySelector("dialog");
    if (!dialog?.contains(button)) return true;
    dialog.close();
    help.innerHTML = ""; surface.querySelector("#otpForm").inert = false;
    const input = surface.querySelector("#staffLoginPin");
    if (input && !state.pinVerifying) {
      input.value = ""; updateDesktopPinEntry(input);
      const confirmation = surface.querySelector("#staffLoginConfirmPin");
      if (confirmation) confirmation.value = "";
    }
    input?.focus(); return true;
  }
  if (button.matches("[data-pin-logout-confirm]")) {
    const dialog = help.querySelector("dialog");
    if (!dialog?.contains(button)) return true;
    dialog.close();
    persistVisibleFormDrafts();
    const token = state.firebase?.idToken, session = currentDesktopSession();
    completeDesktopLogout();
    if (token && window.AlphaFirebase?.logoutStaffSession) void AlphaFirebase.logoutStaffSession(token, session).catch(() => {});
    return true;
  }
  return false;
}

function auditLogIdentity(log = {}) {
  return String(
    log.id ||
      [
        log.type || log.action || "system_event",
        normalizeSystemLogDate(log.createdAt || log.timestamp),
        log.actorId || log.userId || log.performedById || "",
        log.targetId || log.appointmentId || "",
        log.summary || "",
      ].join("|"),
  );
}

function mergeAuditLogs(existing = [], live = []) {
  const byId = new Map();
  [...existing, ...live].forEach((log) => {
    if (!log || typeof log !== "object") return;
    byId.set(auditLogIdentity(log), log);
  });
  return [...byId.values()].sort(
    (a, b) =>
      new Date(normalizeSystemLogDate(b.createdAt || b.timestamp) || 0) -
      new Date(normalizeSystemLogDate(a.createdAt || a.timestamp) || 0),
  );
}

function applyRemoteData(remote) {
  const localPatientDrafts = (data.patients || []).filter(patient => !patient.userId && !patient.clinicRecordId).map(patient => structuredClone(patient));
  const patientLinkArchive = structuredClone(data.patientLinkArchive || []);
  // Only a complete successful live read can supersede older local-only rows.
  // Unsaved form inputs remain in their separate account-scoped draft store.
  const emptyClinicalSnapshot = Array.isArray(remote.patients) && remote.patients.length === 0 &&
    Array.isArray(remote.medicalRecords) && remote.medicalRecords.length === 0;
  if (emptyClinicalSnapshot) {
    for (const original of localPatientDrafts) {
      patientLinkArchive.push({ original, reason: "empty-live-clinic-snapshot", archivedAt: new Date().toISOString() });
    }
  }
  if (Array.isArray(remote.auditLogs)) state.realtimeAuditLogsCache = structuredClone(remote.auditLogs);
  const localAdminProfile = structuredClone(
    data.adminProfile || cleanDefaults.adminProfile,
  );
  const liveFirestoreAppointments = state.legacyFirestoreAppointments || [];
  const liveFirestoreAuditLogs = state.firestoreAuditLogsLoaded
    ? structuredClone(firestoreAuditLogsCache || [])
    : null;
  Object.assign(data, structuredClone(cleanDefaults), remote);
  data.patients = [...(remote.patients || []), ...(emptyClinicalSnapshot ? [] : localPatientDrafts)];
  data.patientLinkArchive = patientLinkArchive;
  if (!remote?.adminProfile) data.adminProfile = localAdminProfile;
  if (liveFirestoreAppointments) {
    data.appointments = mergeCanonicalAppointments(remote?.appointments || [], liveFirestoreAppointments);
  }
  if (liveFirestoreAuditLogs) {
    data.auditLogs = mergeAuditLogs(state.realtimeAuditLogsCache || [], liveFirestoreAuditLogs);
  }
  ensureDataShape();
  save({ sync: false });
}

function applyCanonicalOwnProfile(profile) {
  if (!profile || typeof profile !== "object") return false;
  const profileKey = state.role === "admin" ? "adminProfile" : "profile";
  data[profileKey] ||= structuredClone(cleanDefaults[profileKey]);
  Object.assign(data[profileKey], profile);

  const ownStaff = data.staff.find(
    (staff) => staff.userId === state.firebase?.uid,
  );
  if (ownStaff) {
    Object.assign(ownStaff, {
      accountId: profile.accountId || ownStaff.accountId,
      accountType: profile.accountType || ownStaff.accountType,
      address: profile.address ?? ownStaff.address,
      contact: profile.contact ?? ownStaff.contact,
      email: profile.email ?? ownStaff.email,
      name: profile.name ?? ownStaff.name,
      photoURL: profile.photo ?? ownStaff.photoURL,
      role:
        profile.jobTitle ??
        clinicJobTitleForAccountType(
          clinicAccountTypeLabel({ ...ownStaff, ...profile }),
        ),
      schedule: profile.schedule ?? ownStaff.schedule,
    });
  }

  if (state.firebase) {
    state.firebase.email = profile.email || state.firebase.email;
    state.firebase.name = profile.name || state.firebase.name;
    persistFirebaseSession(state.firebase);
  }
  save({ sync: false });
  return true;
}

async function refreshCanonicalOwnProfile({
  renderAfter = false,
  silent = true,
} = {}) {
  if (
    !state.firebase?.idToken ||
    !state.firebase?.uid ||
    !window.AlphaFirebase?.loadOwnProfile
  ) {
    return false;
  }
  const owner = state.firebase.uid;
  const generation = state.syncGeneration || 0;
  const isCurrent = () => owner === state.firebase?.uid && generation === (state.syncGeneration || 0);

  try {
    await ensureFirebaseSession();
    if (!isCurrent()) return false;
    const profile = await AlphaFirebase.loadOwnProfile(
      state.firebase.idToken,
      owner,
      state.role,
    );
    if (!isCurrent()) return false;
    applyCanonicalOwnProfile(profile);
    if (renderAfter && state.screen === "app") render();
    return true;
  } catch (error) {
    console.warn(error);
    if (!silent) toast(AlphaFirebase.friendlyError(error), "error");
    return false;
  }
}

function dataSignature(payload = data) {
  return JSON.stringify({
    adminProfile: payload.adminProfile || {},
    staff: payload.staff || [],
    queue: payload.queue || [],
    appointments: payload.appointments || [],
    inventory: payload.inventory || [],
    supplies: payload.supplies || [],
    supplyTransactions: payload.supplyTransactions || [],
    patients: payload.patients || [],
    schedules: payload.schedules || [],
    notifications: payload.notifications || [],
    transactions: payload.transactions || [],
    auditLogs: payload.auditLogs || [],
    availability: payload.availability || {},
    profile: payload.profile || {},
    services: payload.services || [],
    medicalRecords: payload.medicalRecords || [],
  });
}

function userIsEditing() {
  if (state.screen !== "app") return false;
  const active = document.activeElement;
  const activeFormControl = active?.matches?.("input, textarea, select");
  const passiveNotificationModalOpen = Boolean(
    modalRoot.querySelector(".notification-modal"),
  );
  return Boolean(
    state.formDirty ||
      state.supplySaving || state.supplyStockSaving ||
      (state.page === "appointments" && state.appointmentView === "slots" && state.bookingSchedule?.dirty) ||
      state.bookingSchedule?.saving ||
      (modalRoot.innerHTML && !passiveNotificationModalOpen) ||
      (activeFormControl && !active.matches("[data-filter], [data-account-status-filter], [data-account-type-filter], [data-appointment-filter]")) ||
      ["form", "add", "edit"].includes(state.subview),
  );
}

function syncLabel() {
  const labels = {
    offline: "Offline",
    connecting: "Connecting",
    live: "Realtime on",
    saving: "Saving",
    syncing: "Syncing",
    pending: "Update waiting",
    error: "Sync issue",
  };
  return state.syncMessage || labels[state.syncStatus] || "Realtime on";
}

function renderSyncBadge() {
  const label = state.localChangesPending ? (state.syncStatus === "saving" ? "Saving to Firebase…" : "Changes waiting to sync") : "";
  return `<span class="sync-badge ${state.syncStatus}" data-sync-badge role="status" title="${esc(syncLabel())}" ${label ? "" : "hidden"}>${label}</span>`;
}

function updateSyncBadge() {
  const badge = document.querySelector("[data-sync-badge]");
  if (badge) badge.outerHTML = renderSyncBadge();
}

function setSyncStatus(status, message = "") {
  state.syncStatus = status;
  state.syncMessage = message;
  updateSyncBadge();
}

function verificationRecipientEmail() {
  const profileEmail = normalizeEmail(activeProfile()?.email);
  const sessionEmail = normalizeEmail(state.firebase?.email);
  return sessionEmail || profileEmail;
}

function errorMessage(error) {
  return String(error?.message || error || "");
}

function isQuotaError(error) {
  const message = errorMessage(error).toLowerCase();
  return (
    message.includes("quota") ||
    message.includes("resource_exhausted") ||
    message.includes("resource exhausted") ||
    message.includes("too many requests") ||
    message.includes("storage")
  );
}

function compactLocalDataForStorage() {
  const compact = structuredClone(data);
  compact.notifications = (compact.notifications || []).slice(-60);
  compact.auditLogs = mergeAuditLogs(compact.auditLogs || []).slice(0, 150);
  compact.transactions = (compact.transactions || []).slice(-150);
  compact.patients = (compact.patients || []).map((patient) => ({
    ...patient,
    consultations: (patient.consultations || []).slice(-8),
    prescriptions: (patient.prescriptions || []).slice(-8),
    labs: (patient.labs || []).slice(-8),
  }));
  if (String(compact.profile?.photo || "").startsWith("data:image")) {
    compact.profile.photo = "";
  }
  if (String(compact.adminProfile?.photo || "").startsWith("data:image")) {
    compact.adminProfile.photo = "";
  }
  compact.staff = (compact.staff || []).map((staff) => ({
    ...staff,
    photoURL: String(staff.photoURL || "").startsWith("data:image")
      ? ""
      : staff.photoURL,
  }));
  return compact;
}

function saveLocalData() {
  try {
    localStorage.setItem(
      accountStorageKey(DATA_KEY_BASE),
      JSON.stringify(data),
    );
    return true;
  } catch (error) {
    if (!isQuotaError(error)) {
      console.warn(error);
      return false;
    }
    const compact = compactLocalDataForStorage();
    try {
      localStorage.setItem(
        accountStorageKey(DATA_KEY_BASE),
        JSON.stringify(compact),
      );
      if (!localQuotaWarningShown) {
        localQuotaWarningShown = true;
        toast(
          "Local storage was full, so old logs/photos were cleaned to keep the app working.",
          "error",
        );
      }
      return true;
    } catch (retryError) {
      console.warn(retryError);
      toast(
        "Local storage is full. Please remove large photos or old records before saving more data.",
        "error",
      );
      return false;
    }
  }
}

function firebaseSyncPaused() {
  const pausedUntil = Number(state.firebasePausedUntil || 0);
  if (!pausedUntil) return false;
  if (Date.now() < pausedUntil) {
    const remaining = Math.max(1, Math.ceil((pausedUntil - Date.now()) / 60000));
    setSyncStatus("error", `Quota pause ${remaining}m`);
    return true;
  }
  state.firebasePausedUntil = 0;
  return false;
}

function pauseFirebaseForQuota(error) {
  if (!isQuotaError(error)) return false;
  clearTimeout(remoteSaveTimer);
  clearTimeout(quotaResumeTimer);
  stopRealtimeSync();
  state.firebasePausedUntil = Date.now() + FIREBASE_QUOTA_PAUSE_MS;
  setSyncStatus("error", "Quota pause 15m");
  quotaResumeTimer = setTimeout(() => {
    state.firebasePausedUntil = 0;
    if (state.screen === "app" && state.firebase?.idToken) {
      setSyncStatus("live", "Realtime on");
      startRealtimeSync();
    }
  }, FIREBASE_QUOTA_PAUSE_MS);
  toast(
    "Firebase quota is exhausted. Sync is paused for 15 minutes; your changes are saved locally.",
    "error",
  );
  return true;
}

async function ensureFirebaseSession() {
  if (!state.firebase?.refreshToken || !window.AlphaFirebase) return false;
  const owner = state.firebase.uid;
  const generation = state.syncGeneration || 0;
  const isCurrent = () => owner === state.firebase?.uid && generation === (state.syncGeneration || 0);
  const needsDesktopSessionUpgrade =
    state.firebase.desktopTwoFactor === true &&
    (!state.firebase.desktopDeviceId || !state.firebase.desktopSessionId) &&
    state.firebase.idToken &&
    window.AlphaFirebase?.renewStaffSession;
  if (needsDesktopSessionUpgrade) {
    const renewal = await AlphaFirebase.renewStaffSession(
      state.firebase.idToken,
      currentDesktopSession(),
    );
    if (!isCurrent()) return false;
    const secureSession = renewal.customToken
      ? await AlphaFirebase.signInWithCustomToken(renewal.customToken)
      : {
          email: state.firebase.email,
          expiresIn: Math.max(
            1,
            Math.ceil(
              ((state.firebase.expiresAt || Date.now() + 3600 * 1000) -
                Date.now()) /
                1000,
            ),
          ),
          idToken: state.firebase.idToken,
          refreshToken: state.firebase.refreshToken,
          uid: state.firebase.uid,
        };
    if (!isCurrent()) return false;
    persistFirebaseSession({
      ...state.firebase,
      ...secureSession,
      desktopDeviceId: renewal.deviceId || currentDesktopSession().deviceId,
      desktopSessionId: renewal.sessionId || "",
      desktopTwoFactor: true,
      expiresAt: Date.now() + secureSession.expiresIn * 1000,
    });
    return true;
  }
  if (state.firebase.idToken && Number(state.firebase.expiresAt || 0) > Date.now() + 90_000) return true;
  const previousToken = state.firebase.idToken;
  let refreshed = await AlphaFirebase.refreshSession(
    state.firebase.refreshToken,
  );
  if (!isCurrent()) return false;

  if (
    state.firebase.desktopTwoFactor === true &&
    window.AlphaFirebase?.renewStaffSession
  ) {
    const renewal = await AlphaFirebase.renewStaffSession(
      refreshed.idToken,
      currentDesktopSession(),
    );
    if (!isCurrent()) return false;
    if (renewal.customToken) {
      const secureSession = await AlphaFirebase.signInWithCustomToken(
        renewal.customToken,
      );
      if (!isCurrent()) return false;
      refreshed = {
        ...secureSession,
        desktopDeviceId: renewal.deviceId || currentDesktopSession().deviceId,
        desktopSessionId:
          renewal.sessionId || state.firebase.desktopSessionId || "",
        desktopTwoFactor: true,
      };
    } else {
      refreshed = {
        ...refreshed,
        desktopDeviceId: renewal.deviceId || currentDesktopSession().deviceId,
        desktopSessionId:
          renewal.sessionId || state.firebase.desktopSessionId || "",
        desktopTwoFactor: true,
      };
    }
  }

  if (!isCurrent()) return false;
  persistFirebaseSession({
    ...state.firebase,
    ...refreshed,
    expiresAt: Date.now() + refreshed.expiresIn * 1000,
  });
  if (
    previousToken !== refreshed.idToken &&
    state.screen === "app" &&
    realtimeUnsubscribe
  ) {
    startRealtimeSync();
  }
  return true;
}

async function renewSecureDesktopSession() {
  await ensureFirebaseSession();

  if (
    state.firebase?.desktopTwoFactor !== true ||
    !state.firebase?.idToken ||
    !window.AlphaFirebase?.renewStaffSession ||
    !window.AlphaFirebase?.signInWithCustomToken
  ) {
    return false;
  }

  const renewal = await AlphaFirebase.renewStaffSession(
    state.firebase.idToken,
    currentDesktopSession(),
  );
  const secureSession = renewal.customToken
    ? await AlphaFirebase.signInWithCustomToken(renewal.customToken)
    : {
        email: state.firebase.email,
        expiresIn: Math.max(
          1,
          Math.ceil(
            ((state.firebase.expiresAt || Date.now() + 3600 * 1000) -
              Date.now()) /
              1000,
          ),
        ),
        idToken: state.firebase.idToken,
        refreshToken: state.firebase.refreshToken,
        uid: state.firebase.uid,
      };

  persistFirebaseSession({
    ...state.firebase,
    ...secureSession,
    desktopDeviceId: renewal.deviceId || currentDesktopSession().deviceId,
    desktopSessionId:
      renewal.sessionId || state.firebase.desktopSessionId || "",
    desktopTwoFactor: true,
    expiresAt: Date.now() + secureSession.expiresIn * 1000,
  });

  return true;
}

function applyPendingRemoteData({ renderAfter = true } = {}) {
  if (state.screen === "pin-lock") return false;
  const pending = state.pendingRemoteData;
  if (!pending || userIsEditing() || state.remoteSaving || state.localChangesPending) return false;
  if ((pending.patientAccessRevision || 0) !== (state.patientAccessRevision || 0)) {
    state.pendingRemoteData = null;
    state.liveChangePending = true;
    scheduleRealtimePoll(250);
    return false;
  }
  if (pending.uid !== state.firebase?.uid || pending.generation !== (state.syncGeneration || 0)) {
    state.pendingRemoteData = null;
    return false;
  }
  const before = dataSignature();
  AlphaFirebase.acceptClinicData?.(pending.remote);
  applyRemoteData(pending.remote);
  lastRemoteSignature = dataSignature();
  state.pendingRemoteData = null;
  state.pendingRemote = false;
  state.lastRemoteRead = pending.receivedAt;
  setSyncStatus(navigator.onLine === false ? "offline" : "live", navigator.onLine === false ? "Offline - showing cached data" : "Realtime on");
  if (renderAfter && dataSignature() !== before) render({ keepWorkspaceScroll: true });
  else syncNotificationBadge();
  if (notificationModalIsOpen()) refreshNotificationsModal();
  return true;
}

async function loadFirebaseData(options = {}) {
  const settings = typeof options === "boolean" ? { showToast: options } : options || {};
  if (!state.firebase?.idToken || !window.AlphaFirebase) return false;
  if (firebaseSyncPaused()) return false;
  if (state.remoteLoading || state.remoteSaving || state.localChangesPending) {
    state.liveChangePending = true;
    return false;
  }
  const owner = state.firebase.uid;
  const generation = state.syncGeneration || 0;
  const isCurrent = () => owner === state.firebase?.uid && generation === (state.syncGeneration || 0);
  const eventRevision = state.liveChangeRevision || 0;
  const patientAccessRevision = state.patientAccessRevision || 0;
  state.remoteLoading = true;
  const finishLoading = state.screen === "app" && (!settings.realtime || !state.lastRemoteRead)
    ? globalThis.AlphaDesktopLoading?.beginWorkspaceLoad(generation)
    : null;
  if (!settings.silent) setSyncStatus("syncing", "Syncing");
  try {
    if (navigator.onLine === false) {
      setSyncStatus("offline", "Offline - showing cached data");
      return false;
    }
    await ensureFirebaseSession();
    if (!isCurrent()) return false;
    const remote = await AlphaFirebase.loadClinicData(state.firebase.idToken, owner, state.role, { incremental: Boolean(settings.incremental) });
    if (!isCurrent()) return false;
    if (patientAccessRevision !== (state.patientAccessRevision || 0)) {
      AlphaFirebase.invalidateClinicData?.(["users", "patientProfiles", "auditLogs"]);
      state.liveChangePending = true;
      return false;
    }
    state.pendingRemoteData = { remote, uid: owner, generation, receivedAt: Date.now(), patientAccessRevision };
    state.liveChangePending = eventRevision !== (state.liveChangeRevision || 0);
    if (userIsEditing() || state.remoteSaving || state.localChangesPending) {
      state.pendingRemote = true;
      setSyncStatus("pending", "Live data ready - finish editing to show it");
      return false;
    }
    const applied = applyPendingRemoteData({ renderAfter: Boolean(settings.renderAfter) });
    if (applied && settings.showToast) toast("Latest Firebase data loaded.");
    return applied;
  } catch (error) {
    if (!isCurrent()) return false;
    console.warn(error);
    if (pauseFirebaseForQuota(error)) return false;
    state.liveChangePending = false;
    setSyncStatus("error", "Connection lost - showing cached data");
    if (!settings.silent) toast(AlphaFirebase.friendlyError(error), "error");
    return false;
  } finally {
    finishLoading?.();
    if (isCurrent()) state.remoteLoading = false;
    if (isCurrent() && state.liveChangePending) scheduleRealtimePoll(REALTIME_SYNC_EVENT_MS);
  }
}

async function syncFirebaseData() {
  if (state.screen === "pin-lock") return;
  if (!state.firebase?.idToken || !window.AlphaFirebase) return;
  if (firebaseSyncPaused() || navigator.onLine === false) return;
  if (state.remoteSaving || state.remoteLoading) {
    clearTimeout(remoteSaveTimer);
    remoteSaveTimer = setTimeout(() => { remoteSaveTimer = null; void syncFirebaseData(); }, REALTIME_SYNC_BUSY_RETRY_MS);
    return;
  }
  const owner = state.firebase.uid;
  const generation = state.syncGeneration || 0;
  const isCurrent = () => owner === state.firebase?.uid && generation === (state.syncGeneration || 0);
  clearTimeout(remoteSaveTimer);
  remoteSaveTimer = null;
  if (dataSignature() === lastRemoteSignature) {
    state.localChangesPending = false;
    state.remoteSaveRetryAt = 0;
    clearCommittedFormDrafts();
    setSyncStatus("live", "Realtime on");
    scheduleRealtimePoll(REALTIME_SYNC_EVENT_MS);
    return;
  }
  state.localChangesPending = true;
  state.remoteSaving = true;
  setSyncStatus("saving", "Saving");
  const finishLoading = globalThis.AlphaDesktopLoading?.beginWorkspaceLoad(generation);
  try {
    await ensureFirebaseSession();
    if (!isCurrent()) return;
    const payload = structuredClone(data);
    const signature = dataSignature(payload);
    await AlphaFirebase.saveClinicData(
      state.firebase.idToken,
      state.role,
      payload,
      owner,
    );
    if (!isCurrent()) return;
    state.localChangesPending = dataSignature() !== signature;
    state.remoteSaveRetryAt = 0;
    state.pendingRemoteData = null;
    state.liveChangePending = true;
    state.lastRemoteWrite = Date.now();
    state.lastRemoteRead = Date.now();
    lastRemoteSignature = signature;
    if (!state.localChangesPending) clearCommittedFormDrafts();
    setSyncStatus(state.localChangesPending ? "saving" : "live", state.localChangesPending ? "Saving latest changes" : "Realtime on");
  } catch (error) {
    if (!isCurrent()) return;
    console.warn(error);
    if (pauseFirebaseForQuota(error)) return;
    if (!state.remoteSaveRetryAt) toast(`Changes are waiting to sync. ${AlphaFirebase.friendlyError(error)}`, "error");
    state.remoteSaveRetryAt = Date.now() + REMOTE_SAVE_RETRY_MS;
    setSyncStatus("error", "Changes waiting to sync");
  } finally {
    finishLoading?.();
    if (isCurrent()) {
      state.remoteSaving = false;
      scheduleRealtimePoll(state.remoteSaveRetryAt ? REMOTE_SAVE_RETRY_MS : REALTIME_SYNC_EVENT_MS);
    }
  }
}

let realtimeRefreshTimer;
let realtimeUnsubscribe;
let realtimeRefreshDue = 0;
function realtimeSyncDelay() {
  if (document.hidden) return REALTIME_SYNC_HIDDEN_MS;
  if (notificationModalIsOpen()) return REALTIME_SYNC_FAST_MS;
  if (
    [
      "queue",
      "appointments",
      "records",
      "inventory",
      "schedule",
      "patients",
      "logs",
    ].includes(state.page)
  )
    return REALTIME_SYNC_FAST_MS;
  return REALTIME_SYNC_NORMAL_MS;
}

function scheduleRealtimePoll(delay = realtimeSyncDelay()) {
  if (
    state.screen !== "app" ||
    !state.firebase?.idToken ||
    firebaseSyncPaused()
  ) {
    clearTimeout(realtimeRefreshTimer);
    realtimeRefreshTimer = null;
    realtimeRefreshDue = 0;
    return;
  }
  const due = Date.now() + Math.max(0, Number(delay) || 0);
  if (realtimeRefreshTimer && realtimeRefreshDue <= due) return;
  clearTimeout(realtimeRefreshTimer);
  realtimeRefreshDue = due;
  realtimeRefreshTimer = setTimeout(
    () => { realtimeRefreshTimer = null; realtimeRefreshDue = 0; void pollFirebaseData(); },
    Math.max(0, Number(delay) || 0),
  );
}

function handleRealtimeChange(paths = []) {
  if (state.screen !== "app" || !state.firebase?.idToken) return;
  mountHumanChat();
  window.AlphaHumanChat?.onLiveChange?.(paths);
  state.liveChangePending = true;
  state.liveChangeRevision = (state.liveChangeRevision || 0) + 1;
  if (!paths.length || paths.some((path) => ["appointments", "homeServiceSlotSchedules", "serviceSlotSchedules"].includes(path))) {
    if (state.bookingSchedule) {
      state.bookingSchedule.refreshPending = true;
      refreshBookingScheduleIfNeeded();
    }
  }
  if (paths.length) {
    setSyncStatus("syncing", "Live update");
  }
  scheduleRealtimePoll(REALTIME_SYNC_EVENT_MS);
}

function currentAppointmentActor() {
  const profile = activeProfile();
  return {
    email: profile.email || state.firebase?.email || "",
    name: profile.name || state.firebase?.name || currentUser().name || "Clinic Staff",
    role: state.role || "staff",
    uid: state.firebase?.uid || "",
  };
}

function stopFirestoreAppointmentSync() {
  firestoreAppointmentUnsubscribe?.();
  firestoreAppointmentUnsubscribe = null;
}

function stopFirestoreAuditLogSync() {
  firestoreAuditSyncRevision++;
  firestoreAuditLogUnsubscribe?.();
  firestoreAuditLogUnsubscribe = null;
}

async function signIntoFirestoreAppointments() {
  if (!window.AlphaFirestoreAppointments?.configured?.()) return false;
  if (!state.firebase?.idToken || !window.AlphaFirebase?.renewStaffSession) {
    return false;
  }
  await ensureFirebaseSession();
  const renewal = await AlphaFirebase.renewStaffSession(
    state.firebase.idToken,
    currentDesktopSession(),
  );
  if (!renewal?.customToken) {
    return false;
  }
  await AlphaFirestoreAppointments.signInWithCustomToken(renewal.customToken);
  return true;
}

async function startFirestoreAppointmentSync() {
  if (
    state.screen !== "app" ||
    !state.firebase?.idToken ||
    !window.AlphaFirestoreAppointments?.subscribeAppointments
  ) {
    return false;
  }
  if (firestoreAppointmentUnsubscribe || firebaseSyncPaused()) return true;
  try {
    await signIntoFirestoreAppointments();
    if (window.AlphaFirestoreAppointments?.loadSettings) {
      const appointmentSettings = await AlphaFirestoreAppointments.loadSettings();
      data.availability = {
        ...(data.availability || {}),
        days: appointmentSettings.days || data.availability?.days,
        closing: appointmentSettings.closing || data.availability?.closing,
        opening: appointmentSettings.opening || data.availability?.opening,
        slots:
          appointmentSettings.maxBookingsPerSlot ||
          data.availability?.slots ||
          cleanDefaults.availability.slots,
        unavailable:
          appointmentSettings.unavailable || data.availability?.unavailable || [],
      };
    }
    firestoreAppointmentUnsubscribe =
      AlphaFirestoreAppointments.subscribeAppointments(
        (appointments = []) => {
          const previousIds =
            state.firestoreAppointmentIds instanceof Set
              ? state.firestoreAppointmentIds
              : new Set();
          const nextIds = new Set(appointments.map((appointment) => appointment.id));
          const newOnlineAppointments = appointments.filter((appointment) => {
            const source = bookingSourceForAppointment(appointment);
            return (
              state.firestoreAppointmentsLoaded &&
              !previousIds.has(appointment.id) &&
              ["website", "mobile"].includes(source)
            );
          });

          state.legacyFirestoreAppointments = appointments;
          data.appointments = mergeCanonicalAppointments((data.appointments || []).filter((row) => !row._firestoreAppointment || row._realtimeAppointment), appointments);
          state.firestoreAppointmentIds = nextIds;
          state.firestoreAppointmentsLoaded = true;
          if (newOnlineAppointments.length) {
            state.firestoreAppointmentNotice =
              Number(state.firestoreAppointmentNotice || 0) +
              newOnlineAppointments.length;
            const latest = newOnlineAppointments.at(-1);
            data.notifications ||= [];
            data.notifications.unshift({
              id: `appointment-${latest.id}`,
              createdAt: latest.createdAt || latest.bookedAt,
              referenceId: latest.id,
              referenceType: "appointment",
              message: `Appointment record added from ${
                bookingSourceConfig(bookingSourceForAppointment(latest)).label
              }.`,
              read: false,
              source: bookingSourceForAppointment(latest),
              title: "Appointment Record Added",
              type: "appointment",
            });
          }

          save({ sync: false });
          if (state.screen === "app") {
            setSyncStatus("live", "Appointments live");
            if (["appointments", "dashboard"].includes(state.page) && !userIsEditing()) {
              render();
            } else {
              syncNotificationBadge();
            }
          }
        },
        (error) => {
          console.warn("Firestore appointment listener failed:", error);
          setSyncStatus("error", "Appointment sync issue");
          toast(
            "Realtime appointments could not connect. Check Firestore rules and the desktop Firebase project.",
            "error",
          );
          stopFirestoreAppointmentSync();
        },
      );
    return true;
  } catch (error) {
    console.warn("Unable to start Firestore appointments:", error);
    setSyncStatus("error", "Appointment sync issue");
    return false;
  }
}

async function startFirestoreAuditLogSync() {
  if (
    state.screen !== "app" ||
    state.role !== "admin" ||
    !state.firebase?.idToken ||
    !window.AlphaFirestoreAppointments?.subscribeAuditLogs
  ) {
    return false;
  }
  if (firestoreAuditLogUnsubscribe || firebaseSyncPaused()) return true;
  const owner = state.firebase.uid;
  const generation = state.syncGeneration || 0;
  const revision = ++firestoreAuditSyncRevision;
  const isCurrent = () => ["app", "pin-lock"].includes(state.screen) && state.role === "admin" && owner === state.firebase?.uid &&
    generation === (state.syncGeneration || 0) && revision === firestoreAuditSyncRevision;
  try {
    await signIntoFirestoreAppointments();
    if (!isCurrent()) return false;
    firestoreAuditLogUnsubscribe = AlphaFirestoreAppointments.subscribeAuditLogs(
      (logs = []) => {
        if (!isCurrent()) return;
        firestoreAuditLogsCache = structuredClone(logs);
        // Each source replaces its own snapshot. Never seed a live source with
        // the merged persistent cache, or deleted rows would survive forever.
        data.auditLogs = mergeAuditLogs(state.realtimeAuditLogsCache || [], firestoreAuditLogsCache);
        state.firestoreAuditLogsLoaded = true;
        save({ sync: false });
        if (state.screen === "app") {
          if (state.page === "logs" && !userIsEditing()) {
            render();
          } else {
            syncNotificationBadge();
          }
        }
      },
      (error) => {
        if (!isCurrent()) return;
        console.warn("Firestore audit log listener failed:", error);
        stopFirestoreAuditLogSync();
        if (state.page === "logs") {
          toast(
            "Realtime system logs could not connect. Check Firestore rules and the desktop Firebase project.",
            "error",
          );
        }
      },
    );
    return true;
  } catch (error) {
    if (!isCurrent()) return false;
    console.warn("Unable to start Firestore system logs:", error);
    return false;
  }
}

function startRealtimeSync() {
  if (state.screen !== "app") return;
  if (!state.firebase?.idToken || !window.AlphaFirebase) return;
  if (firebaseSyncPaused()) return;
  stopRealtimeSync();
  if (navigator.onLine === false) { setSyncStatus("offline", "Offline - showing cached data"); return; }
  setSyncStatus("connecting", "Connecting live updates");
  const owner = state.firebase.uid;
  realtimeUnsubscribe = AlphaFirebase.subscribeClinicData(
    state.firebase.idToken,
    handleRealtimeChange,
    (error) => {
      if (owner !== state.firebase?.uid) return;
      console.warn(error);
      setSyncStatus("error", "Reconnecting - showing cached data");
      if (error.status === 401 && state.firebase) state.firebase.expiresAt = 0;
      if (error.status === 403) {
        clearAppSession();
        clearFirebaseSession();
        state.screen = "login";
        render();
        return;
      }
      AlphaFirebase.invalidateClinicData?.();
      scheduleRealtimePoll(error.status === 401 ? 300 : 3000);
    },
  );
  scheduleRealtimePoll(300);
  void startFirestoreAppointmentSync();
  void startFirestoreAuditLogSync();
}

function stopRealtimeSync() {
  clearTimeout(realtimeRefreshTimer);
  realtimeRefreshTimer = null;
  realtimeRefreshDue = 0;
  realtimeUnsubscribe?.();
  realtimeUnsubscribe = null;
  stopFirestoreAppointmentSync();
  stopFirestoreAuditLogSync();
}

window.addEventListener("alphastar-firestore-appointments-ready", () => {
  if (state.screen === "app" && state.firebase?.idToken) {
    void startFirestoreAppointmentSync();
    void startFirestoreAuditLogSync();
  }
});

async function pollFirebaseData() {
  if (
    state.screen !== "app" ||
    !state.firebase?.idToken ||
    navigator.onLine === false ||
    firebaseSyncPaused()
  )
    return;
  if (state.remoteLoading || state.remoteSaving) {
    scheduleRealtimePoll(REALTIME_SYNC_BUSY_RETRY_MS);
    return;
  }
  if (state.localChangesPending) {
    const retryIn = (state.remoteSaveRetryAt || 0) - Date.now();
    if (retryIn > 0) scheduleRealtimePoll(retryIn);
    else await syncFirebaseData();
    return;
  }
  applyPendingRemoteData();
  const incremental = Boolean(state.liveChangePending);
  const loaded = await loadFirebaseData({
    realtime: true,
    incremental,
    renderAfter: true,
    silent: true,
  });
  if (state.screen === "app" && state.firebase?.idToken) {
    if (loaded && !realtimeUnsubscribe && navigator.onLine !== false) startRealtimeSync();
    scheduleRealtimePoll(state.liveChangePending ? REALTIME_SYNC_EVENT_MS : realtimeSyncDelay());
  }
}

const navByRole = {
  admin: [
    ["dashboard", "fa-chart-pie", "Dashboard"],
    ["human-chat", "fa-comments", "Chat Support"],
    ["patient-records", "fa-users", "Patient Records"],
    ["records", "fa-file-waveform", "Medical Forms"],
    ["access", "fa-id-card", "User Accounts"],
    ["inventory", "fa-boxes-stacked", "Medicines & Supplies"],
    ["reports", "fa-chart-column", "Generate Reports"],
    ["logs", "fa-shield-halved", "System Logs"],
  ],
  staff: [
    ["dashboard", "fa-chart-pie", "Dashboard"],
    ["human-chat", "fa-comments", "Chat Support"],
    ["patient-records", "fa-users", "Patient Records"],
    ["records", "fa-file-waveform", "Medical Forms"],
    ["inventory", "fa-boxes-stacked", "Medicines & Supplies"],
    ["reports", "fa-chart-column", "Generate Reports"],
  ],
  doctor: [
    ["dashboard", "fa-chart-pie", "Dashboard"],
    ["records", "fa-file-waveform", "Medical Forms"],
    ["patient-records", "fa-users", "Patient Records"],
    ["inventory", "fa-boxes-stacked", "Medicines & Supplies"],
  ],
};

const pageMeta = {
  "human-chat": ["Chat Support", ""],
  dashboard: ["Dashboard", ""],
  accounts: ["Desktop Accounts", ""],
  records: ["Medical Forms", ""],
  "patient-records": ["Patient Records", ""],
  schedule: ["Clinic Schedule", ""],
  patients: ["Mobile Accounts", ""],
  inventory: ["Medicine Inventory", ""],
  logs: ["System Logs", ""],
  reports: ["Generate Reports", ""],
  access: ["Update Profile", ""],
};

function desktopWorkspaceRole(role = state.role) {
  if (role === "admin") return "admin";
  if (role === "doctor") return "doctor";
  return role === "staff" && clinicAccountTypeLabel(activeProfile()) === "Doctor" ? "doctor" : role;
}

function medicalRecordsViewOptions() {
  return [
    ["approval", "fa-file-circle-check", "Patient Approval"],
    ["history", "fa-clock-rotate-left", "Patient History"],
  ];
}

function inventoryViewOptions() {
  return [["medicine", "fa-pills", "Medicine Inventory"], ["supplies", "fa-boxes-stacked", "Supply Inventory"]];
}

function openInventoryView(view = "medicine") {
  if (!canAccessDesktopPage("inventory") || !inventoryViewOptions().some(([id]) => id === view)) return false;
  if (state.medicineSaving || state.supplySaving || state.supplyStockSaving || state.inventoryDeleteAction?.saving) return toast("Please wait for the inventory changes to finish saving.");
  if (state.formDirty) {
    persistVisibleFormDrafts();
    const destination = inventoryViewOptions().find(([id]) => id === view)[2];
    return confirmAction("Discard unsaved changes?", `Your changes have not been saved. Discard them and open ${destination}?`, "inventoryViewDiscard", view, "Discard", true);
  }
  state.page = "inventory";
  state.inventoryView = view;
  state.subview = "list";
  state.selectedId = null;
  state.formDirty = false;
  state.search = "";
  state.filter = "all";
  state.inventoryMenuOpen = true;
  state.logsMenuOpen = false;
  state.reportsMenuOpen = false;
  state.recordsMenuOpen = false;
  state.queueMenuOpen = false;
  state.appointmentsMenuOpen = false;
  state.scheduleMenuOpen = false;
  state.accessMenuOpen = false;
  state.profileOpen = false;
  state.sidebarOpen = false;
  return renderAtWorkspaceTop();
}

function openWorkspaceReportSection(section, discard = false) {
  if (state.screen !== "app" || !canAccessDesktopPage("reports") || !canAccessClinicReports()) return;
  if (!workspaceReportNavigation.some(([id]) => id === section) || workspaceReportBusy()) return;
  if (state.formDirty) {
    if (!discard) {
      return confirmAction("Discard unsaved changes?", "Leave this page and discard your unsaved edits?", "workspaceReportDiscard", section, "Leave Page", true);
    }
    clearVisibleFormDrafts();
  }
  setWorkspaceReportSelection(section);
  state.clinicReportKind ??= "monthly";
  Object.assign(state, {
    page: "reports",
    reportsMenuOpen: true,
    inventoryMenuOpen: false,
    logsMenuOpen: false,
    recordsMenuOpen: false,
    accessMenuOpen: false,
    scheduleMenuOpen: false,
    appointmentsMenuOpen: false,
    queueMenuOpen: false,
    sidebarOpen: false,
    profileOpen: false,
    filter: defaultFilterForPage("reports"),
    subview: "list",
    search: "",
    selectedId: null,
    formDirty: false,
  });
  if (modalRoot.innerHTML) closeModal({ preserveDraft: false });
  return renderAtWorkspaceTop();
}

function workspacePageMeta(page = state.page) {
  if (page === "logs") {
    const title = state.systemLogSection === "mobile" ? "Mobile Logs" : state.systemLogSection === "activity" ? "Activity Logs" : "Desktop Logs";
    return [title, ""];
  }
  if (page === "reports") return [workspaceReportTitle(workspaceReportsState().selection), ""];
  if (page === "patient-records") return ["Patient Records", ""];
  if (page === "human-chat") return [window.AlphaHumanChat?.pageTitle?.() || "Current chats", ""];
  if (page === "queue") {
    const selected = state.filter === "history" ? "history" : "ongoing";
    const view = queueViewOptions().find(([id]) => id === selected);
    return [view[2], ""];
  }
  if (page === "records") {
    const section = ["history", "mape_history"].includes(state.medicalRecordsView) ? "history" : "approval";
    const view = medicalRecordsViewOptions().find(([id]) => id === section);
    return [view?.[2] || "Medical Forms", ""];
  }
  if (page === "inventory") return [state.inventoryView === "supplies" ? "Supply Inventory" : "Medicine Inventory", ""];
  return pageMeta[page] || pageMeta.dashboard;
}

function openMedicalRecordsView(view = "approval", typeFilter = ["mape", "mape_history"].includes(view) ? "mape" : "all") {
  if (!canAccessDesktopPage("records") || !medicalRecordsViewOptions().length || !["approval", "history", "mape", "mape_history"].includes(view)) return false;
  if (!["all", ["mape", "mape_history"].includes(view) ? "mape" : "smape"].includes(typeFilter)) return false;
  if (state.smpeSaving) return toast("Please wait for the review to finish saving.");
  if (state.smpeSelection?.editDraft) return toast("Save or cancel your medical form edits before changing sections.");
  if (state.formDirty) return confirmAction("Discard unsaved changes?", "Leave this page and discard your unsaved edits?", "medicalRecordsViewDiscard", view, "Leave Page", true);
  state.page = "records";
  state.medicalRecordsView = view;
  state.smpeFormTypeFilter = typeFilter;
  state.recordsMenuOpen = true;
  state.logsMenuOpen = false;
  state.reportsMenuOpen = false;
  state.inventoryMenuOpen = false;
  state.subview = "list";
  state.filter = "all";
  state.search = "";
  state.selectedId = null;
  state.smpeSelection = null;
  state.formDirty = false;
  state.sidebarOpen = false;
  state.accessMenuOpen = false;
  state.appointmentsMenuOpen = false;
  state.queueMenuOpen = false;
  if (modalRoot.innerHTML) closeModal();
  return renderAtWorkspaceTop();
}

function defaultFilterForPage(page) {
  if (page === "queue") return "ongoing";
  if (page === "schedule") return "doctors";
  if (page === "access") return "profile";
  return "all";
}

function isAccountAccessPage(page, role = state.role) {
  return (page === "access" && ["admin", "staff"].includes(role)) ||
    (role === "admin" && ["accounts", "patients"].includes(page));
}

function canAccessDesktopPage(page, role = state.role) {
  return (
    (navByRole[desktopWorkspaceRole(role)] || []).some(([id]) => id === page) ||
    isAccountAccessPage(page, role)
  );
}

function currentAccountAccessView() {
  return state.page === "access" ? "profile" : state.page;
}

function statusBadge(status) {
  const classes = {
    active: "success",
    available: "success",
    approved: "success",
    completed: "success",
    present: "success",
    in_stock: "success",
    success: "success",
    pending: "warning",
    scheduled: "blue",
    waiting: "warning",
    low_stock: "warning",
    late: "warning",
    called: "cyan",
    confirmed: "cyan",
    in_consultation: "cyan",
    checked_in: "cyan",
    in_progress: "cyan",
    on_the_way: "cyan",
    inactive: "gray",
    disabled: "danger",
    skipped: "gray",
    day_off: "gray",
    cancelled: "gray",
    expired: "warning",
    no_show: "danger",
    void: "gray",
    rejected: "danger",
    failed: "danger",
    unavailable: "danger",
    unpaid: "danger",
    out_of_stock: "danger",
    absent: "danger",
    refunded: "purple",
    patient: "purple",
    admin: "purple",
    staff: "cyan",
    nurse: "cyan",
    doctor: "blue",
  };
  return `<span class="badge badge-${classes[status] || "blue"}">${cap(status)}</span>`;
}

function stockStatus(item) {
  const stock = Number(item.stock);
  return stock === 0
    ? "out_of_stock"
    : stock <= Number(item.reorder)
      ? "low_stock"
      : "in_stock";
}
function queueCount(status) {
  return data.queue.filter((q) => q.status === status).length;
}

function isQueueHistoryEntry(entry = {}) {
  const status = String(entry.status || entry._canonicalStatus || "")
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_");
  return ["completed", "done", "cancelled", "canceled"].includes(status);
}

function queueRowsForView(view = "ongoing", entries = data.queue) {
  const isHistoryView = view === "history";
  const rows = entries.filter((entry) => isQueueHistoryEntry(entry) === isHistoryView && (isHistoryView || queueHistoryEntryStatus(entry) !== "skipped"));

  return rows.sort((left, right) => {
    const comparison = String(left.queueNo || "").localeCompare(
      String(right.queueNo || ""),
      undefined,
      { numeric: true },
    );
    return isHistoryView ? -comparison : comparison;
  });
}

function queueHistoryEntryStatus(entry = {}) {
  const status = String(entry.status || entry._canonicalStatus || "").trim().toLowerCase().replace(/[\s-]+/g, "_");
  return status === "done" ? "completed" : status === "canceled" ? "cancelled" : status;
}

function queueHistoryServiceName(entry = {}) {
  return String(entry.serviceName || "").trim() || "Clinic visit";
}

function queueHistoryServiceOptions(entries = queueRowsForView("history")) {
  const names = new Map();
  for (const entry of entries) {
    const name = queueHistoryServiceName(entry);
    if (!names.has(name.toLowerCase())) names.set(name.toLowerCase(), name);
  }
  return [...names.values()].sort((left, right) => left.localeCompare(right));
}

function queueHistoryDateKey(entry = {}) {
  // Match the ticket date in Manage details, not its latest update or the
  // linked appointment date. Legacy date-only tickets have no known time.
  const recordedAt = [entry.checkedInAt, entry.createdAt].find(value =>
    (typeof value === "number" && value > 0 || typeof value === "string" && /^\d{4}-\d{2}-\d{2}T/.test(value)) && Number.isFinite(new Date(value).getTime()));
  if (recordedAt) {
    const parts = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date(recordedAt)).map(part => [part.type, part.value]));
    return parts.year.padStart(4, "0") + "-" + parts.month + "-" + parts.day;
  }
  const value = typeof entry.queueDate === "string" ? entry.queueDate : "";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith("0000-")) return "";
  const date = new Date(value + "T00:00:00Z");
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value ? value : "";
}

function queueHistoryFilteredRows(entries = queueRowsForView("history"), { ignoreDate = false } = {}) {
  const status = state.queueHistoryStatusFilter || "all";
  const service = String(state.queueHistoryServiceFilter || "all").toLowerCase();
  const date = ignoreDate ? "" : state.queueHistoryDateFilter || "";
  const search = String(state.search || "").trim().toLowerCase();
  return entries.filter(entry =>
    (status === "all" || queueHistoryEntryStatus(entry) === status) &&
    (service === "all" || queueHistoryServiceName(entry).toLowerCase() === service) &&
    (!date || queueHistoryDateKey(entry) === date) &&
    [entry.queueNo, entry.patientName, entry.appointmentId, queueHistoryServiceName(entry), entry.floor, entry.room, entry.department, queueHistoryEntryStatus(entry)].join(" ").toLowerCase().includes(search),
  );
}

function queueHistoryRows(entries = queueRowsForView("history")) {
  return queueHistoryFilteredRows(entries).sort((left, right) => String(left.patientName || "").trim().localeCompare(String(right.patientName || "").trim(), "en", { sensitivity: "base", numeric: true }));
}

function queueHistoryExportPayload(format) {
  return { format,
    filters: { search: String(state.search || "").trim(), status: state.queueHistoryStatusFilter || "all", service: state.queueHistoryServiceFilter || "all", date: state.queueHistoryDateFilter || "" },
    rows: queueHistoryRows().map(entry => ({ queueNo: String(entry.queueNo || ""), patientName: String(entry.patientName || ""), date: queueHistoryDateKey(entry) ? AlphaHistoryActivity.dayLabel(queueHistoryDateKey(entry)) : "Not recorded",
      service: String(entry.serviceName || "Clinic visit"), floor: String(entry.floor || "Unassigned"), room: String(entry.room || entry.department || "—"),
      status: cap(queueHistoryEntryStatus(entry)) })),
  };
}

function syncQueueHistoryExportControls() {
  const busy = state.queueHistoryExportBusy, allowed = ["admin", "staff"].includes(state.role) && queueHistoryRows().length > 0;
  document.querySelectorAll("[data-queue-history-export]").forEach(button => {
    const format = button.dataset.queueHistoryExport;
    button.disabled = Boolean(busy) || !allowed;
    button.setAttribute("aria-busy", String(busy === format));
    button.querySelector("span").textContent = busy === format ? "Saving..." : format === "xlsx" ? "Export to Excel" : "Export to PDF";
  });
}

function applyQueueHistoryDateFilter(input) {
  if (state.page !== "queue" || state.filter !== "history" || !["admin", "staff"].includes(state.role) || !input?.isConnected) return false;
  const body = document.querySelector("#pageContent .queue-history-table tbody");
  if (!body) return false;
  const value = input.value || "";
  if (!input.validity.valid || (value && queueHistoryDateKey({ queueDate: value }) !== value)) {
    input.setAttribute("aria-invalid", "true");
    return false;
  }
  input.removeAttribute("aria-invalid");
  if ((state.queueHistoryDateFilter || "") === value) return true;
  state.queueHistoryDateFilter = value;
  // Keep the native calendar and its current date segment alive while typing.
  const next = document.createElement("template");
  next.innerHTML = renderQueue();
  body.replaceWith(next.content.querySelector(".queue-history-table tbody"));
  syncQueueHistoryExportControls();
  return true;
}

async function exportQueueHistory(format) {
  if (state.screen !== "app" || state.page !== "queue" || state.filter !== "history" || !["admin", "staff"].includes(state.role) || !["xlsx", "pdf"].includes(format) || state.queueHistoryExportBusy) return false;
  const owner = state.firebase?.uid, generation = state.syncGeneration || 0;
  if (!owner || !state.firebase?.idToken) { toast("Sign in again before exporting queue history.", "error"); return false; }
  const payload = queueHistoryExportPayload(format);
  if (!payload.rows.length) { toast("No matching queue history to export.", "error"); return false; }
  if (!window.desktopBridge?.exportQueueHistory) { toast("Restart Alphastar Desktop to load queue history exports.", "error"); return false; }
  const operation = {}; state.queueHistoryExportOperation = operation; state.queueHistoryExportBusy = format;
  const isCurrent = () => state.screen === "app" && state.firebase?.uid === owner && (state.syncGeneration || 0) === generation && ["admin", "staff"].includes(state.role);
  syncQueueHistoryExportControls();
  try {
    const result = await window.desktopBridge.exportQueueHistory(payload);
    if (!isCurrent() || result?.canceled) return false;
    if (!result?.ok) throw new Error(result?.error || "Queue history could not be saved.");
    toast(result.dialogOpened ? "Android print options opened. Choose a printer or Save as PDF." : (format === "xlsx" ? "Excel" : "PDF") + " saved: " + result.filename); return true;
  } catch (error) {
    if (isCurrent()) toast(error.message || "Queue history could not be saved.", "error");
    return false;
  } finally {
    if (state.queueHistoryExportOperation === operation) { state.queueHistoryExportBusy = ""; delete state.queueHistoryExportOperation; syncQueueHistoryExportControls(); }
  }
}

function refreshHistoryActivityPanel(template, kind) {
  const selector = '[data-history-activity="' + kind + '"]';
  const current = document.querySelector(selector), next = template.content.querySelector(selector);
  if (!current || !next) return;
  const expanded = Boolean(current.querySelector("details")?.open);
  state.historyActivityExpanded ||= {};
  state.historyActivityExpanded[kind] = expanded;
  next.querySelector("details").open = expanded;
  current.replaceWith(next);
}

function dashboardAccountCounts() {
  // Match the Mobile Accounts directory; desktop-only patient records are not accounts.
  const clinic = (data.staff || []).length;
  const patients = (data.patients || []).filter(patient => !patient.clinicRecordId).length;
  return { clinic, patients, total: clinic + patients };
}

function dashboardActivityIcon(kind) {
  const paths = {
    inventory: '<path d="m12 3 9 5v9l-9 5-9-5V8Z"/><path d="m3 8 9 5 9-5M12 13v9M7.5 5.5l9 5"/>',
    account: '<circle cx="12" cy="8" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/>',
    record: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9Z"/><path d="M14 3v6h6M8 13h8M8 17h5"/>',
    visit: '<rect x="4" y="5" width="16" height="16" rx="2"/><path d="M9 5V3h6v2M12 10v6M9 13h6"/>',
    'human-chat': '<path d="M21 11a8 8 0 0 1-8 8H7l-4 3V7a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4Z"/><path d="M7 9h10M7 13h6"/>',
    general: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7h.01"/>',
  };
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" data-dashboard-activity-icon>${typeof paths[kind] === "string" ? paths[kind] : paths.general}</svg>`;
}

function renderDashboardRecentActivity() {
  const now = Date.now();
  const notices = visibleNotifications().filter(notice => {
    const timestamp = notificationTimestampMs(notice);
    return timestamp > 0 && timestamp <= now && canAccessDesktopPage(notificationDestinationPage(notice));
  }).slice(0, 6);
  return `<section class="dashboard-recent-activity" data-dashboard-recent-activity aria-labelledby="dashboardRecentActivityTitle" tabindex="-1">
    <h2 id="dashboardRecentActivityTitle">Recent Activities</h2>
    ${notices.length ? `<div class="dashboard-recent-list" role="region" aria-label="Recent clinic updates" tabindex="0">${notices.map(notice => {
      const meta = notificationTypeMeta(notice), timestamp = notificationTimestampMs(notice);
      return `<button type="button" class="dashboard-activity-item" data-dashboard-notice="${esc(notificationStorageId(notice))}"><span class="dashboard-activity-icon" aria-hidden="true">${dashboardActivityIcon(meta.className)}</span><span class="dashboard-activity-copy"><strong>${esc(notice.title || "Clinic update")}</strong><span>${esc(notice.message || "Open this update for details.")}</span><small>${esc(meta.label)}${notice.read ? "" : " · Unread"}</small></span><time datetime="${new Date(timestamp).toISOString()}" data-notification-relative data-notification-timestamp="${timestamp}" title="${esc(notificationTimeLabel(notice))}">${esc(notificationRelativeTimeLabel(notice))}</time></button>`;
    }).join("")}</div>` : '<p class="dashboard-activity-empty">No recent clinic activity.</p>'}
  </section>`;
}

function dashboardOverviewModel() {
  return AlphaDashboardOverview.build({
    queue: [],
    appointments: data.appointments,
    homeAppointments: [],
    inventory: data.inventory,
    supplies: data.supplies,
    forms: (data.medicalRecords || []).filter(AlphaSmpe.isSmpe),
    reviews: smpeData().history,
  });
}

function renderDashboardMonthlyAnalytics() {
  const doctor = desktopWorkspaceRole() === "doctor";
  if (doctor) return "";
  const records = [...new Map(smpeData().history.map(item => [item.key + ":" + item.ref, item])).values()];
  const dates = Object.fromEntries(["smape", "mape"].map(type => [type,
    records.filter(item => AlphaSmpe.formType(item.record) === type).map(item => smpeDirectoryDateKey(item.record.reviewedAt)),
  ]));
  dates.patients = monthlyPatientRecords("all").map(patient => AlphaDashboardOverview.dateKey(AlphaClinical.registration(patient, data.medicalRecords || []).at));
  return AlphaDashboardMonthly.render(dates, state.dashboardAnalyticsYear || AlphaClinical.month().slice(0, 4));
}

function refreshDashboardMonthlyInPlace(template) {
  for (const selector of ["[data-dashboard-monthly-content]"]) {
    const current = document.querySelector(selector), next = template.content.querySelector(selector);
    if (current && next) {
      const previousViewport = current.querySelector(".dashboard-monthly-scroll");
      const scroll = previousViewport?.scrollLeft || 0;
      const focused = current.contains(document.activeElement) ? document.activeElement.closest("[data-dashboard-month]")?.dataset : null;
      current.replaceWith(next);
      const viewport = next.querySelector(".dashboard-monthly-scroll");
      viewport.scrollLeft = scroll;
      viewport.dataset.monthScrollInitialized = "true";
      viewport.dataset.monthWasScrollable = previousViewport?.dataset.monthWasScrollable || "false";
      if (focused) next.querySelector('[data-dashboard-month-kind="' + focused.dashboardMonthKind + '"][data-dashboard-month="' + focused.dashboardMonth + '"]')?.focus({ preventScroll: true });
      initDashboardMonthlyScroll();
    }
  }
  const total = document.querySelector("[data-dashboard-monthly-total]"), nextTotal = template.content.querySelector("[data-dashboard-monthly-total]");
  if (total && nextTotal) total.replaceWith(nextTotal);
  const buttons = document.querySelectorAll("[data-dashboard-year-shift]");
  template.content.querySelectorAll("[data-dashboard-year-shift]").forEach((next, index) => {
    const current = buttons[index];
    if (current) { current.dataset.dashboardYearShift = next.dataset.dashboardYearShift; current.disabled = next.disabled; }
  });
  const input = document.querySelector("[data-dashboard-analytics-year]"), next = template.content.querySelector("[data-dashboard-analytics-year]");
  if (input && next) { if (input.innerHTML !== next.innerHTML) input.innerHTML = next.innerHTML; input.value = next.value; }
}
function initDashboardMonthlyScroll() {
  const viewport = document.querySelector(".dashboard-monthly-scroll");
  if (!viewport) return;
  const initial = !viewport.dataset.monthScrollInitialized;
  const wasScrollable = viewport.dataset.monthWasScrollable === "true";
  const scrollable = viewport.scrollWidth > viewport.clientWidth;
  viewport.dataset.monthScrollInitialized = "true";
  viewport.dataset.monthWasScrollable = String(scrollable);
  const current = viewport.querySelector("[data-current-month]");
  if (current && scrollable && (initial || !wasScrollable) && !viewport.contains(document.activeElement)) {
    const month = current.getBoundingClientRect(), frame = viewport.getBoundingClientRect();
    viewport.scrollLeft = month.left - frame.left + viewport.scrollLeft - (frame.width - month.width) / 2;
  }
}

function changeDashboardAnalyticsYear(value) {
  if (state.screen !== "app" || state.page !== "dashboard" || !["admin", "staff"].includes(desktopWorkspaceRole()) || !AlphaDashboardMonthly.validYear(value)) return false;
  const selected = value === AlphaClinical.month().slice(0, 4) ? "" : value;
  if ((state.dashboardAnalyticsYear || "") === selected) return true;
  state.dashboardAnalyticsYear = selected;
  const template = document.createElement("template");
  template.innerHTML = renderDashboardMonthlyAnalytics();
  refreshDashboardMonthlyInPlace(template);
  return true;
}

function openDashboardMonth(button) {
  if (state.screen !== "app" || state.page !== "dashboard" || !["admin", "staff"].includes(desktopWorkspaceRole()) || state.formDirty || state.smpeSaving) return false;
  const kind = button?.dataset?.dashboardMonthKind, month = button?.dataset?.dashboardMonth;
  if (!["patients", "smape", "mape"].includes(kind) || !AlphaDashboardMonthly.validMonth(month)) return false;
  if (kind === "patients") {
    Object.assign(state, { page: "patient-records", medicalRecordsView: "patients", subview: "list", selectedId: null, search: "", filter: "info", patientRecordsMonth: month === AlphaClinical.month() ? "" : month,
      recordsMenuOpen: false, inventoryMenuOpen: false, accessMenuOpen: false, sidebarOpen: false, profileOpen: false });
    renderAtWorkspaceTop();
    document.querySelector('[data-record-month="patients"]')?.focus({ preventScroll: true });
    return true;
  }
  const view = kind === "mape" ? "mape_history" : "history";
  state.patientFormHistoryMonth = month === AlphaClinical.month() ? "" : month;
  for (const prefix of ["smpe", "mape", "allForms"]) state[prefix + "HistoryDateFilter"] = "";
  openMedicalRecordsView(view);
  document.querySelector('[data-record-month="forms"]')?.focus({ preventScroll: true });
  return true;
}

function selectHistoryActivityDate(button) {
  if (state.screen !== "app" || !["admin", "staff"].includes(state.role)) return false;
  const kind = button.dataset.historyActivityKind, date = button.dataset.historyActivityDate;
  if (!["queue", "smpe", "home", "logs"].includes(kind) || date !== "" && !AlphaHistoryActivity.validDay(date)) return false;
  if (kind === "queue" && state.page === "queue" && state.filter === "history") {
    const input = document.querySelector("#queueHistoryDate");
    if (!input) return false;
    input.value = date;
    applyQueueHistoryDateFilter(input);
  } else if (kind === "smpe" && state.page === "records" && state.medicalRecordsView === "history") {
    const input = document.querySelector('[data-smpe-date-filter="history"]');
    if (!input) return false;
    input.value = date;
    applySmpeDirectoryDateFilter(input);
  } else if (kind === "logs" && state.role === "admin" && state.page === "logs") {
    const input = document.querySelector('[data-system-log-filter="date"]');
    if (!input) return false;
    input.value = date;
    applySystemLogDateFilter(input);
  } else if (kind === "home" && state.page === "appointments" && state.appointmentListView === "history" && state.appointmentView !== "slots") {
    state.appointmentDateFilter = "";
    state.appointmentDateMode = date ? "custom_date" : "all";
    state.appointmentDateFrom = date;
    state.appointmentDateTo = "";
    renderWorkspacePageInPlace();
  } else return false;
  document.querySelector('[data-history-activity="' + kind + '"] [data-history-activity-date="' + date + '"]')?.focus({ preventScroll: true });
  return true;
}

function isQueueEntryServing(entry) {
  return ["in_consultation", "in_service", "serving"].includes(entry?.status);
}

function isQueueEntryCalled(entry) {
  return entry?.status === "called" || entry?.status === "waiting" && entry?.journeyStatus === "proceed_to_floor";
}

function queueDestinationLabel(entry) {
  const floor = String(entry?.floor || "").trim();
  const room = String(entry?.room || entry?.department || "").trim();
  return floor && room ? `${floor} \u2013 ${room}` : "Destination pending";
}

function queueDestinationKey(entry) {
  const floor = String(entry?.floor || "").trim().toLowerCase();
  const room = String(entry?.room || entry?.department || "").trim().toLowerCase();
  return floor && room ? `${floor}\u0000${room}` : "";
}

function isQueueDestinationOccupied(entry, entries = data.queue) {
  const key = queueDestinationKey(entry);
  return Boolean(key && entries.some((other) => other && other !== entry && other.id !== entry.id && !other.deleted && !other.deletedAt && (isQueueEntryServing(other) || isQueueEntryCalled(other)) && queueDestinationKey(other) === key));
}

function nextAvailableQueueEntry(entries = data.queue) {
  return entries.find(isQueueEntryCalled) || entries.find((entry) => entry.status === "waiting" && !isQueueDestinationOccupied(entry, entries)) || null;
}
function normalizeAppointmentStatus(value = "") {
  const normalized = String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_");
  if (!normalized) return "pending";
  if (["approved", "confirmed", "scheduled", "accepted"].includes(normalized)) {
    return "scheduled";
  }
  if (["checkedin", "checked_in", "arrived", "in_queue"].includes(normalized)) {
    return "checked_in";
  }
  if (["in_progress", "in_consultation", "in_service", "serving"].includes(normalized)) {
    return "in_progress";
  }
  if (["done", "finished", "complete", "completed"].includes(normalized)) {
    return "completed";
  }
  if (["cancelled", "canceled", "rejected"].includes(normalized)) {
    return "cancelled";
  }
  if (["no_show", "noshow"].includes(normalized)) return "no_show";
  return normalized;
}
function appointmentStatus(appointment = {}) {
  return normalizeAppointmentStatus(
    appointment.status || appointment.appointmentStatus || "pending",
  );
}
function appointmentStatusBadge(appointment = {}) {
  if (isHomeServiceAppointment(appointment) && ["scheduled", "checked_in"].includes(appointmentStatus(appointment))) return statusBadge("approved");
  return statusBadge(appointmentStatus(appointment));
}
function appointmentCount(status) {
  const normalized = normalizeAppointmentStatus(status);
  return data.appointments.filter((a) => appointmentStatus(a) === normalized).length;
}

function normalizeBookingSource(value = "") {
  const normalized = String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_");
  if (["website", "web", "public_web", "public"].includes(normalized)) {
    return "website";
  }
  if (["mobile", "mobile_app", "app", "patient_app"].includes(normalized)) {
    return "mobile";
  }
  if (["desktop", "staff", "staff_created", "clinic_staff"].includes(normalized)) {
    return "desktop";
  }
  if (["walk_in", "walkin", "walk_in_desktop", "onsite"].includes(normalized)) {
    return "walk_in";
  }
  return "unknown";
}

function bookingSourceConfig(source = "") {
  const normalized = normalizeBookingSource(source);
  const configs = {
    website: {
      badge: "source-website",
      color: "#0064e0",
      icon: "fa-globe",
      label: "Website",
      soft: "#e7f0ff",
    },
    mobile: {
      badge: "source-mobile",
      color: "#16a34a",
      icon: "fa-mobile-screen-button",
      label: "Mobile App",
      soft: "#e4f9eb",
    },
    desktop: {
      badge: "source-desktop",
      color: "#f59e0b",
      icon: "fa-desktop",
      label: "Clinic",
      soft: "#fff5dc",
    },
    walk_in: {
      badge: "source-desktop",
      color: "#f59e0b",
      icon: "fa-hospital-user",
      label: "Clinic",
      soft: "#fff5dc",
    },
    unknown: {
      badge: "source-unknown",
      color: "#64748b",
      icon: "fa-circle-question",
      label: "Unknown",
      soft: "#f1f5f9",
    },
  };
  return configs[normalized] || configs.unknown;
}

function isHomeServiceAppointment(appointment = {}) {
  const normalized = value => String(value || "").trim().toLowerCase().replace(/[\s-]+/g, "_");
  const source = normalized(appointment.bookingSource || appointment.booking_source || appointment.source);
  const mode = [appointment.visitType, appointment.appointmentType, appointment.bookingType, appointment.serviceMode]
    .some(value => ["home", "home_service", "home_visit", "house_call"].includes(normalized(value)));
  return mode || source === "mobile" ||
    (!source && String(appointment.recordKey || appointment.id || "").startsWith("mobile_")) ||
    /\bhome[\s_-]*(service|visit)\b/i.test(String(appointment.serviceName || appointment.reason || ""));
}

function bookingSourceForAppointment(appointment = {}) {
  return normalizeBookingSource(
    appointment.bookingSource ||
      appointment.booking_source ||
      appointment.source ||
      (String(appointment.id || "").startsWith("web_") ? "website" : String(appointment.id || "").startsWith("mobile_") ? "mobile" : ""),
  );
}

function bookingSourceBadge(appointment = {}) {
  const source = bookingSourceForAppointment(appointment);
  const config = bookingSourceConfig(source);
  return `<span class="source-badge ${config.badge}">${source === "mobile" ? "" : `<i class="fa-solid ${config.icon}"></i>`}${config.label}</span>`;
}

function appointmentSourceMatchesView(appointment = {}, view = "all") {
  if (appointment.deletedAt || appointment.deleted === true) return false;
  if (view === "history") return true;
  const source = bookingSourceForAppointment(appointment);
  if (source === "website") return false;
  if (["all", "mobile", "home_service"].includes(view)) return source === "mobile" || isHomeServiceAppointment(appointment);
  if (view === "desktop" || view === "walk_in") return false;
  return source === view;
}

function appointmentServiceName(appointment = {}) {
  const name = String(appointment.serviceName || appointment.reason || "").trim();
  const id = String(appointment.serviceId || appointment.serviceIds?.[0] || "");
  const normalize = value => String(value || "").toLowerCase().replace(/[^a-z0-9]/g, "");
  const offer = mobileHomeServiceOffers.find(item => item.id === id)
    || mobileHomeServiceOffers.find(item => normalize(item.name) === normalize(name));
  return offer?.name || name || "Service not recorded";
}

function appointmentSourceCount(view = "all") {
  return data.appointments.filter((appointment) =>
    appointmentSourceMatchesView(appointment, view) &&
    (state.appointmentBadgeMode === "today"
      ? appointment.date === todayISO
      : state.appointmentBadgeMode === "pending"
        ? appointmentStatus(appointment) === "pending"
        : state.appointmentBadgeMode === "new"
          ? appointmentStatus(appointment) === "pending" || appointment.isNew || appointment.unread
          : true),
  ).length;
}

function appointmentStartTime(appointment = {}) {
  return appointment.startTime || appointment.time || "";
}

function appointmentEndTime(appointment = {}) {
  if (appointment.endTime) return appointment.endTime;
  const start = appointmentStartTime(appointment);
  const normalizedStart = normalizeClockInput(start);
  if (!normalizedStart) return "";
  const [hour, minute] = normalizedStart.split(":").map(Number);
  const end = new Date(2000, 0, 1, hour + 1, minute);
  return `${String(end.getHours()).padStart(2, "0")}:${String(end.getMinutes()).padStart(2, "0")}`;
}

function normalizeClockInput(value = "") {
  const rawValue = String(value || "").trim();
  if (!rawValue) return "";
  const direct = rawValue.match(/^(\d{1,2}):(\d{2})(?:\s*(AM|PM))?$/i);
  if (!direct) {
    const parsed = new Date(rawValue);
    if (Number.isNaN(parsed.getTime())) return "";
    return `${String(parsed.getHours()).padStart(2, "0")}:${String(parsed.getMinutes()).padStart(2, "0")}`;
  }
  let hour = Number(direct[1]);
  const minute = Number(direct[2]);
  const meridiem = direct[3]?.toUpperCase();
  if (meridiem === "PM" && hour < 12) hour += 12;
  if (meridiem === "AM" && hour === 12) hour = 0;
  if (hour > 23 || minute > 59) return "";
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

function appointmentTimeSlotLabel(appointment = {}) {
  const start = appointmentStartTime(appointment);
  const end = appointmentEndTime(appointment);
  if (start && end) return `${formatClockTime(start)} - ${formatClockTime(end)}`;
  return start ? formatClockTime(start) : "Not scheduled";
}

function appointmentEndHasPassed(appointment = {}) {
  if (window.AlphaFirestoreAppointments?.appointmentEndHasPassed) {
    return AlphaFirestoreAppointments.appointmentEndHasPassed(appointment);
  }
  const date = appointment.appointmentDate || appointment.date || "";
  const end = normalizeClockInput(appointmentEndTime(appointment));
  if (!date || !end) return false;
  if (date < todayISO) return true;
  if (date > todayISO) return false;
  const [hour, minute] = end.split(":").map(Number);
  const now = new Date();
  return hour * 60 + minute <= now.getHours() * 60 + now.getMinutes();
}

function appointmentBookedDate(appointment = {}) {
  return isoDateOnly(
    appointment.bookedAt || appointment.createdAt || appointment.created_at,
    "",
  );
}

function appointmentSearchText(appointment = {}) {
  return [
    appointment.ref,
    appointment.appointmentNumber,
    appointment.patientName,
    appointment.patientNo,
    appointment.patientUserId,
    appointment.phone,
    appointment.email,
    appointment.reason,
    appointment.serviceName,
    appointmentServiceName(appointment),
    appointment.startTime,
    appointment.endTime,
    appointment.timeSlotId,
    appointment.doctor,
    appointment.notes,
    bookingSourceConfig(bookingSourceForAppointment(appointment)).label,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
}

function appointmentQuickFilterMatch(appointment = {}, quick = "all") {
  if (!quick || quick === "all") return true;
  if (quick === "today") return appointment.date === todayISO;
  if (quick === "upcoming") {
    return (
      appointment.date > todayISO &&
      !["completed", "cancelled", "no_show"].includes(appointmentStatus(appointment))
    );
  }
  if (quick === "tomorrow") {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    return appointment.date === tomorrow.toISOString().slice(0, 10);
  }
  if (quick === "this_week") {
    const date = new Date(`${appointment.date}T00:00:00`);
    if (Number.isNaN(date.getTime())) return false;
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    const end = new Date(start);
    end.setDate(end.getDate() + 7);
    return date >= start && date < end;
  }
  if (
    [
      "pending",
      "reschedule_requested",
      "scheduled",
      "checked_in",
      "in_progress",
      "completed",
      "cancelled",
      "no_show",
    ].includes(quick)
  ) {
    return appointmentStatus(appointment) === quick;
  }
  return true;
}

function isAppointmentHistoryEntry(appointment = {}) {
  return ["completed", "expired", "cancelled", "no_show"].includes(appointmentStatus(appointment));
}

function appointmentPatientDisplay(appointment) {
  const savedTime = Date.parse(appointment.scheduledAt || "");
  const date = Number.isFinite(savedTime) ? new Date(savedTime + 8 * 3600000).toISOString().slice(0, 10) : appointment.appointmentDate || appointment.date;
  appointment = { ...appointment, date };
  const uid = String(appointment.userId || appointment.patientUserId || "");
  const patient = uid ? (data.patients || []).find((row) => String(row.userId || "") === uid) : null;
  if (!patient) return { ...appointment, phone: appointment.phone || appointment.contactNumber || appointment.contactPhone || appointment.guestPhone || "" };
  return {
    ...appointment,
    patientName: patient.name || appointment.patientName,
    patientNo: patient.patientNo || patient.id || appointment.patientNo,
    phone: patient.contact || patient.phone || patient.contactNumber || appointment.phone,
    email: patient.email || appointment.email,
    homeServiceAddress: appointment.homeServiceAddress || patient.address || "",
  };
}

function appointmentFilteredRows({ ignoreDate = false } = {}) {
  state.appointmentQuickFilter = "all";
  const view = ["mobile", "history"].includes(state.appointmentView)
    ? state.appointmentView
    : "all";
  const sourceFilter = ["mobile"].includes(state.appointmentSourceFilter)
    ? state.appointmentSourceFilter
    : "all";
  const search = String(state.search || "").trim().toLowerCase();
  return data.appointments
    .map(appointmentPatientDisplay)
    .filter((appointment) => appointmentSourceMatchesView(appointment, view))
    .filter((appointment) =>
      sourceFilter === "all"
        ? true
        : appointmentSourceMatchesView(appointment, sourceFilter),
    )
    .filter((appointment) => {
      if (ignoreDate) return true;
      const dateMode = state.appointmentDateMode || "all";
      if (state.appointmentDateFilter) {
        return appointment.date === state.appointmentDateFilter;
      }
      if (dateMode === "today") return appointment.date === bookingScheduleToday();
      if (dateMode === "tomorrow") {
        const tomorrow = new Date(bookingScheduleToday() + "T00:00:00Z");
        tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
        return appointment.date === tomorrow.toISOString().slice(0, 10);
      }
      if (dateMode === "this_week") {
        const date = new Date(`${appointment.date}T00:00:00`);
        if (Number.isNaN(date.getTime())) return false;
        const start = new Date();
        start.setHours(0, 0, 0, 0);
        const end = new Date(start);
        end.setDate(end.getDate() + 7);
        return date >= start && date < end;
      }
      if (dateMode === "custom_date") {
        return state.appointmentDateFrom
          ? appointment.date === state.appointmentDateFrom
          : true;
      }
      if (dateMode === "custom_range") {
        const from = state.appointmentDateFrom || "0000-01-01";
        const to = state.appointmentDateTo || "9999-12-31";
        return appointment.date >= from && appointment.date <= to;
      }
      return true;
    })
    .filter((appointment) =>
      state.appointmentBookedFilter
        ? appointmentBookedDate(appointment) === state.appointmentBookedFilter
        : true,
    )
    .filter((appointment) =>
      state.appointmentStatusFilter === "all"
        ? true
        : appointmentStatus(appointment) === state.appointmentStatusFilter ||
          state.appointmentStatusFilter === "scheduled" && isHomeServiceAppointment(appointment) && appointmentStatus(appointment) === "checked_in",
    )
    .filter((appointment) =>
      state.appointmentServiceFilter === "all"
        ? true
        : appointmentServiceName(appointment) ===
          state.appointmentServiceFilter,
    )
    .filter((appointment) =>
      state.appointmentDoctorFilter === "all"
        ? true
        : String(appointment.doctor || "") === state.appointmentDoctorFilter,
    )
    .filter((appointment) =>
      appointmentQuickFilterMatch(appointment, state.appointmentQuickFilter),
    )
    .filter((appointment) =>
      search ? appointmentSearchText(appointment).includes(search) : true,
    )
    .sort((left, right) => {
      const leftKey = `${left.date || ""} ${normalizeClockInput(appointmentStartTime(left))}`;
      const rightKey = `${right.date || ""} ${normalizeClockInput(appointmentStartTime(right))}`;
      return leftKey.localeCompare(rightKey);
    })
    .map((appointment) => ({
      ...appointment,
      time: appointmentTimeSlotLabel(appointment),
      status: appointmentStatus(appointment),
    }));
}

function uniqueAppointmentValues(fieldGetter) {
  return [
    ...new Set(
      data.appointments
        .map(fieldGetter)
        .map((value) => String(value || "").trim())
        .filter(Boolean),
    ),
  ].sort((left, right) => left.localeCompare(right));
}

function toast(message, type = "success", title = "") {
  const node = document.createElement("div");
  node.className = `toast ${type === "error" ? "error" : ""}`;
  node.setAttribute("role", type === "error" ? "alert" : "status");
  if (type !== "error") node.setAttribute("aria-live", "polite");
  const heading = title || (type === "error" ? "Unable to complete" : "Success");
  node.innerHTML = `<i class="fa-solid ${type === "error" ? "fa-circle-exclamation" : "fa-circle-check"}"></i><div><strong>${esc(heading)}</strong><span>${esc(message)}</span></div>`;
  toastRegion.append(node);
  setTimeout(() => node.classList.add("toast-leaving"), 3200);
  setTimeout(() => node.remove(), 3700);
}

function showModal({ title, body, footer = "", wide = false, className = "" }) {
  if (state.screen === "pin-lock") return;
  delete state.appointmentContact;
  if (!className.includes("appointment-manage-modal")) { delete state.appointmentDetailView; delete state.appointmentAction; }
  if (!className.includes("inventory-detail-modal")) { delete state.inventoryDetailView; delete state.inventoryStockAction; }
  if (!className.includes("supply-detail-modal")) delete state.supplyDetailView;
  delete state.inventoryDeleteAction;
  state.lastFocused = document.activeElement;
  const actions =
    footer ||
    '<button class="btn" data-close-modal><i class="fa-solid fa-check"></i> OK</button>';
  modalRoot.innerHTML = `<div class="modal-backdrop" data-modal-backdrop><section class="modal ${wide ? "wide" : ""} ${className}" role="dialog" aria-modal="true" aria-labelledby="activeModalTitle"><header class="modal-header"><h3 id="activeModalTitle">${title}</h3><button class="modal-close" data-close-modal aria-label="Close dialog"><i class="fa-solid fa-xmark"></i></button></header><div class="modal-body">${body}</div><footer class="modal-footer">${actions}</footer></section></div>`;
  requestAnimationFrame(() => {
    restoreVisibleFormDrafts();
    const firstControl =
      modalRoot.querySelector(
        ".modal-body input:not([disabled]), .modal-body select:not([disabled]), .modal-body textarea:not([disabled])",
      ) ||
      modalRoot.querySelector(
        ".modal-footer button:not([disabled]), .modal-close",
      );
    firstControl?.focus();
  });
}
function closeModal({ preserveDraft = true, notificationNavigate = false } = {}) {
  if (state.screen === "pin-lock") return;
  if (state.patientRecordDeleting && modalRoot.querySelector('[data-confirm="deletePatientRecord"]')) return;
  if (state.inventoryDeleteAction && modalRoot.querySelector(".inventory-delete-layer")) { cancelInventoryDeletion(); return; }
  if (state.inventoryStockAction && modalRoot.querySelector(".inventory-stock-layer")) { cancelInventoryStockAction(); return; }
  if (!notificationNavigate && state.notificationDetailId && modalRoot.querySelector(".notification-modal")) { returnFromNotificationDetail(); return; }
  if (state.appointmentContact && modalRoot.querySelector(".appointment-contact-layer")) { closeAppointmentContact(); return; }
  if (state.appointmentAction && modalRoot.querySelector(".appointment-action-layer")) { cancelHomeAppointmentAction(); return; }
  if (state.queueAction && modalRoot.querySelector(".queue-action-layer")) { cancelQueueActionConfirmation(); return; }
  if (modalRoot.querySelector("#accountVerificationOtpForm") && ["verifying", "creating"].includes(state.pendingAccountVerification?.busy)) return;
  const closingEmailChange = Boolean(
    modalRoot.querySelector("#emailChangeOtpForm"),
  );
  const closingAccountVerification = Boolean(
    modalRoot.querySelector("#accountVerificationOtpForm"),
  );
  const closingAccountDeletion = Boolean(
    modalRoot.querySelector("#accountDeleteOtpForm"),
  );
  if (modalRoot.querySelector(".queue-detail-modal")) { delete state.queueDetailView; delete state.queueAction; }
  if (modalRoot.querySelector(".appointment-manage-modal")) { delete state.appointmentDetailView; delete state.appointmentAction; delete state.appointmentContact; }
  if (modalRoot.querySelector(".notification-modal")) { delete state.notificationDetailId; delete state.notificationDetailOrigin; }
  if (modalRoot.querySelector(".inventory-detail-modal")) { delete state.inventoryDetailView; delete state.inventoryStockAction; }
  if (modalRoot.querySelector(".supply-detail-modal")) delete state.supplyDetailView;
  if (preserveDraft && state.formDirty) {
    modalRoot.querySelectorAll("form").forEach((form) => {
      if (DRAFT_FORM_IDS.has(form.id)) saveFormDraft(form);
    });
  }
  if (modalRoot.querySelector('[data-confirm="smpeBackDiscard"]')) delete state.smpeBackRequest;
  if (modalRoot.querySelector('[data-confirm=systemLogSectionDiscard]')) delete state.systemLogNavRequest;
  modalRoot.innerHTML = "";
  if (closingEmailChange) clearEmailChangeVerification();
  if (closingAccountVerification) clearAccountVerification();
  if (closingAccountDeletion) state.pendingAccountDeletion = null;
  state.lastFocused?.focus?.();
  state.lastFocused = null;
}
function confirmAction(
  title,
  copy,
  callbackName,
  id,
  confirmText = "Confirm",
  danger = false,
) {
  showModal({
    title,
    body: `<div class="confirm-icon"><i class="fa-solid fa-triangle-exclamation"></i></div><p class="confirm-copy">${copy}</p>`,
    footer: `<button class="btn btn-secondary" data-close-modal>Cancel</button><button class="btn ${danger ? "btn-danger" : ""}" data-confirm="${callbackName}" data-id="${id}">${confirmText}</button>`,
  });
}

function showWorkspaceLogoutConfirmation() {
  if (state.screen !== "app") return;
  state.lastFocused = document.activeElement;
  modalRoot.innerHTML = `<div class="modal-backdrop" data-modal-backdrop><section class="modal account-logout-modal" role="dialog" aria-modal="true" aria-labelledby="accountLogoutTitle" aria-describedby="accountLogoutDescription">
    <h2 id="accountLogoutTitle">Confirm logout</h2>
    <p id="accountLogoutDescription">Are you sure you want to log out of your Alphastar account?</p>
    <div class="pin-logout-actions"><button class="pin-logout-no" type="button" data-close-modal aria-label="No, stay logged in">No</button><button class="pin-logout-yes" type="button" data-confirm="logout" data-id="yes" aria-label="Yes, log out">Yes</button></div>
  </section></div>`;
  const cancel = modalRoot.querySelector("[data-close-modal]"), confirm = modalRoot.querySelector('[data-confirm="logout"]');
  modalRoot.querySelector(".account-logout-modal").addEventListener("keydown", event => {
    if (event.key !== "Tab") return;
    if (event.shiftKey && document.activeElement === cancel || !event.shiftKey && document.activeElement === confirm) {
      event.preventDefault(); (event.shiftKey ? confirm : cancel).focus();
    }
  });
  cancel.focus();
}

function showDesktopExitConfirmation() {
  return confirmAction(
    "Exit Alpha Star?",
    "The application will close. All saved clinic data will remain available.",
    "exitApp",
    "yes",
    "Exit Application",
    true,
  );
}

function screenTransitionClass() {
  return state.screenTransition ? ` ${state.screenTransition}` : "";
}

function clearRenderedScreenTransition() {
  if (!state.screenTransition) return;
  const transitionClass = state.screenTransition;
  setTimeout(() => {
    if (state.screenTransition === transitionClass) state.screenTransition = "";
    document
      .querySelectorAll(`.${transitionClass}`)
      .forEach((node) => node.classList.remove(transitionClass));
  }, 440);
}

function canRefreshDashboardInPlace(pageChanged) {
  const pageContent = document.querySelector("#pageContent");
  const tvDisplayMatches =
    Boolean(document.querySelector(".tv-display")) === Boolean(state.tvDisplayOpen);
  return (
    state.screen === "app" &&
    state.page === "dashboard" &&
    !pageChanged &&
    !state.tvDisplayOpen &&
    pageContent?.querySelector(".dashboard-page")?.dataset.dashboardRole === desktopWorkspaceRole() &&
    tvDisplayMatches
  );
}

function canRefreshHumanChatInPlace(pageChanged) {
  return state.screen === "app" && state.page === "human-chat" && !pageChanged &&
    !state.tvDisplayOpen && !document.querySelector(".tv-display") &&
    canAccessDesktopPage("human-chat") && Boolean(document.querySelector("#pageContent .human-chat-workspace")) &&
    window.AlphaHumanChat?.canRefresh(state.firebase?.uid, state.role);
}

function mountHumanChat() {
  if (state.screen !== "app" || !state.firebase?.uid || !["admin", "staff"].includes(state.role) || !window.AlphaHumanChat?.mount) return;
  if (!canAccessDesktopPage("human-chat")) { window.AlphaHumanChat?.reset?.(); return; }
  window.AlphaHumanChat.mount({ owner: state.firebase.uid, role: state.role, workspaceGeneration: state.syncGeneration || 0, selected: state.humanChatId, currentOwner: () => state.firebase?.uid, token: () => state.firebase?.idToken, ensureSession: ensureFirebaseSession, onSelect: id => { state.humanChatId = id; }, onViewChange: syncWorkspaceHeading, isAuthorized: () => state.screen === "app" && ["admin", "staff"].includes(state.role), isCurrent: () => state.screen === "app" && state.page === "human-chat" && Boolean(state.firebase?.uid) && !state.tvDisplayOpen });
}

function refreshHumanChatInPlace() {
  persistViewState();
  syncWorkspaceHeading();
  syncWorkspaceSidebar();
  syncSidebarOpen();
  syncThemeControls();
  syncLogoImages();
  syncNotificationBadge();
  mountHumanChat();
  clearRenderedScreenTransition();
}

function refreshDashboardInPlace() {
  persistViewState();
  refreshDashboardBlocksInPlace();
  syncWorkspaceHeading();
  syncWorkspaceSidebar();
  syncThemeControls();
  syncLogoImages();
  syncNotificationBadge();
  updateClock();
  setTimeout(initPage, 0);
  clearRenderedScreenTransition();
}

function refreshDashboardBlocksInPlace() {
  const pageContent = document.querySelector("#pageContent");
  if (!pageContent || state.page !== "dashboard") return;

  const template = document.createElement("template");
  template.innerHTML = renderDashboard();
  refreshDashboardMonthlyInPlace(template);
  for (const selector of [".dashboard-welcome-sticky", ".dashboard-scroll-content > .metrics-grid", ".dashboard-today-activity", "[data-dashboard-performance]", "[data-dashboard-inventory]", "[data-dashboard-recent-activity]"]) {
    const current = pageContent.querySelector(selector), next = template.content.querySelector(selector);
    if (current && next) {
      const updates = current.querySelector(".dashboard-recent-list"), scroll = updates?.scrollTop || 0;
      const focused = current.hasAttribute("data-dashboard-recent-activity") && current.contains(document.activeElement) ? document.activeElement : null;
      const noticeId = focused?.dataset.dashboardNotice;
      current.replaceWith(next);
      const newUpdates = next.querySelector(".dashboard-recent-list");
      if (newUpdates) newUpdates.scrollTop = scroll;
      if (focused) ([...next.querySelectorAll("[data-dashboard-notice]")].find(row => row.dataset.dashboardNotice === noticeId) || newUpdates || next).focus({ preventScroll: true });
    }
    else if (current && !next) current.remove();
  }
}

function renderWithScreenTransition({ workspaceTop = false, afterRender, transitionClass = "screen-fade-in" } = {}) {
  state.screenTransition = transitionClass;
  if (workspaceTop) renderAtWorkspaceTop();
  else render();
  afterRender?.();
}

function enterWorkspaceSmoothly(applyState, options = {}) {
  const reducedMotion = Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
  const previousScreen = app.querySelector(".auth-page, .pin-page");
  let cover;
  let cleanupTimer;
  const removeCover = () => {
    clearTimeout(cleanupTimer);
    cover?.remove();
  };

  if (previousScreen && !reducedMotion) {
    // Keep the existing login/OTP screen visible until the opaque workspace is painted.
    // Move the surface instead of cloning credential fields or fading to the body.
    cover = document.createElement("div");
    cover.className = "workspace-transition-cover";
    cover.setAttribute("aria-hidden", "true");
    cover.setAttribute("inert", "");
    previousScreen.classList.remove("screen-fade-in", "screen-fade-out", "fade-out");
    cover.append(previousScreen);
    document.body.append(cover);
    cover.addEventListener("transitionend", (event) => {
      if (event.target === cover) removeCover();
    });
    // Also clean up when a minimized window suspends animation frames.
    cleanupTimer = setTimeout(removeCover, 500);
  }

  try {
    applyState?.();
    renderWithScreenTransition({
      ...options,
      transitionClass: reducedMotion ? "" : "workspace-enter",
    });
  } catch (error) {
    removeCover();
    throw error;
  }

  if (cover) {
    requestAnimationFrame(() => requestAnimationFrame(() => {
      if (cover.isConnected) cover.classList.add("is-leaving");
    }));
  }
}

function transitionScreen(applyState, options = {}) {
  if (options.mode === "workspace") return enterWorkspaceSmoothly(applyState, options);
  const surface = document.querySelector(".app-shell, .auth-page");
  const finish = () => {
    applyState?.();
    renderWithScreenTransition(options);
  };

  if (!surface) {
    finish();
    return;
  }

  surface.classList.remove("screen-fade-in");
  surface.classList.add("screen-fade-out");
  setTimeout(finish, 260);
}

function updateRenderedWorkspacePage() {
  const pageChanged = lastRenderedPage !== state.page;
  if (pageChanged && !["records", "patient-records"].includes(state.page)) {
    state.smpeSelection = null;
    delete state.smpeBackRequest;
    delete state.smpeDeleteRequest;
  }
  lastRenderedPage = state.page;
  return pageChanged;
}

function render({ keepWorkspaceScroll = false } = {}) {
  mountHumanChat();
  if (state.screen !== "app" || !state.tvDisplayOpen) resetTvExitControls();
  if (state.screen === "pin-lock") { renderDesktopPinLock(); return; }
  if (state.screen === "app" && state.pendingRemoteData) applyPendingRemoteData({ renderAfter: false });
  const pageChanged = updateRenderedWorkspacePage();
  if (refreshProfileInPlace(pageChanged)) return;
  if (canRefreshHumanChatInPlace(pageChanged)) {
    refreshHumanChatInPlace();
    return;
  }
  if (canRefreshDashboardInPlace(pageChanged)) {
    refreshDashboardInPlace();
    return;
  }
  if (pageChanged || state.page !== "dashboard" || state.screen !== "app") {
    destroyDashboardCharts();
  }
  if (state.screen === "login") renderFirebaseLogin();
  else if (state.screen === "password-reset") renderPasswordReset();
  else if (state.screen === "signup") renderSignup();
  else if (state.screen === "otp") renderOtp();
  else {
    persistViewState();
    renderShell();
    syncNotificationBadge();
  }
  clearRenderedScreenTransition();
  if (state.appointmentContact && !appointmentContactIsCurrent()) closeAppointmentContact();
  if (state.screen === "app" && state.appointmentDetailView && !state.appointmentAction && !state.appointmentContact && modalRoot.querySelector(".appointment-manage-modal")) {
    appointmentDetailsDialog(state.appointmentDetailView.id, { refresh: true });
  }
  if (state.screen === "app" && pageChanged) {
    if (!keepWorkspaceScroll) resetWorkspaceScroll();
    if (state.firebase?.idToken) {
      scheduleRealtimePoll(1200);
    }
  }
}

function resetWorkspaceScroll() {
  requestAnimationFrame(() => {
    const behavior = "auto";
    document.querySelector(".app-main")?.scrollTo?.({
      top: 0,
      left: 0,
      behavior,
    });
    document.querySelector("#pageContent")?.scrollTo?.({
      top: 0,
      left: 0,
      behavior,
    });
    window.scrollTo({ top: 0, left: 0, behavior });
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
  });
}

function renderAtWorkspaceTop() {
  render();
  resetWorkspaceScroll();
}

function renderFirebaseLogin() {
  app.innerHTML = `<main class="auth-page${screenTransitionClass()}"><section class="auth-card"><img class="logo-mark" src="${authLogoSrc()}" alt="Alphastar Clinic" /><p class="auth-subtitle">${state.loginMode === "admin" ? "Administrator Portal" : "Staff Portal"}</p><form id="loginForm" autocomplete="off"><div class="form-group"><label>Email address</label><div class="input-wrap"><i class="fa-regular fa-envelope"></i><input id="loginEmail" type="email" value="${state.rememberMe ? esc(state.rememberedLoginEmail) : ""}" placeholder="Email address" autocomplete="off" required /></div></div><div class="form-group"><label>Password</label><div class="input-wrap"><i class="fa-solid fa-lock"></i><input id="loginPassword" type="password" value="" placeholder="Password" autocomplete="off" required /><button class="eye-btn" type="button" data-toggle-password aria-label="Show password" aria-pressed="false"><i class="fa-regular fa-eye"></i></button></div></div><div class="check-row"><label class="check-label"><input id="rememberLogin" type="checkbox" ${state.rememberMe ? "checked" : ""} /> Remember me</label><button class="link-btn" type="button" data-forgot-password>Forgot password?</button></div><button class="btn btn-teal btn-pill full-width" type="submit">Sign In <i class="fa-solid fa-arrow-right"></i></button><div id="loginError" class="auth-error" role="alert"></div></form><p class="switch-mode">${state.loginMode === "admin" ? 'Not an administrator? <button class="link-btn" data-login-mode="staff">Staff Login</button>' : 'Authorized administrators can use <button class="link-btn" data-login-mode="admin">Admin Login</button>'}</p><p id="loginConnection" class="login-connection" role="status" hidden></p></section><span class="copyright">&copy; 2026 Alphastar Clinic</span></main>`;
  void updateLoginConnection();
}

const loginConnectionRetryDelays = [5000, 10000, 20000];
let loginConnectionRetryTimer;
let loginConnectionCheck = 0;

async function updateLoginConnection(retry = 0) {
  const status = document.querySelector("#loginConnection");
  const firebase = window.AlphaFirebase;
  if (!status || !firebase?.checkLoginConnection) return;

  const check = ++loginConnectionCheck;
  clearTimeout(loginConnectionRetryTimer);
  status.hidden = false;
  status.textContent = firebase.loginConnectionLabel + " · Checking connection…";
  delete status.dataset.connection;
  const result = await firebase.checkLoginConnection();
  if (!status.isConnected || check !== loginConnectionCheck) return;

  const delay = !result.ready && result.retryable ? loginConnectionRetryDelays[retry] : undefined;
  status.textContent = firebase.loginConnectionLabel + " · " + result.message + (delay ? ". Retrying…" : "");
  status.dataset.connection = result.ready ? "ready" : "unavailable";
  if (delay) {
    loginConnectionRetryTimer = setTimeout(() => {
      if (status.isConnected) void updateLoginConnection(retry + 1);
    }, delay);
  }
}

window.addEventListener("online", () => {
  if (state.screen === "login") void updateLoginConnection();
});

let desktopPasswordReset = {};
let desktopPasswordResetBusy = false;
let desktopPasswordResetVersion = 0;
let desktopPasswordResetTimer;
function desktopResetStep() {
  return desktopPasswordReset.resetToken ? "confirm" : desktopPasswordReset.challengeToken ? "verify" : "send";
}

function desktopResetIcon(name) {
  const paths = {
    mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 6 9 7 9-7"/>',
    lock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
    eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
    "eye-off": '<path d="m3 3 18 18M10 5.2a11 11 0 0 1 2-.2c6.5 0 10 7 10 7a20 20 0 0 1-3 3.7M6.3 6.3A20 20 0 0 0 2 12s3.5 7 10 7a12 12 0 0 0 5.7-1.7"/>',
  };
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${paths[name] || paths.mail}</svg>`;
}

function desktopResetPasswordRules(password = "", confirmation) {
  return [
    { id: "length", label: "8 characters minimum", met: password.length >= 8 },
    { id: "number", label: "At least one number", met: /\d/.test(password) },
    { id: "mixed-case", label: "Upper & lowercase letters", met: /[a-z]/.test(password) && /[A-Z]/.test(password) },
    { id: "special", label: "At least one special character", met: /[^A-Za-z0-9]/.test(password) },
    ...(confirmation === undefined ? [] : [{ id: "match", label: "Passwords match", met: Boolean(password && password === confirmation) }]),
  ];
}

function clinicAccountPasswordError(password = "", confirmPassword = "", { required = false } = {}) {
  const nextPassword = String(password || "");
  const nextConfirmation = String(confirmPassword || "");
  if (!required && !nextPassword && !nextConfirmation) return "";
  if (!nextPassword || !nextConfirmation) return "Complete both password fields.";
  if (nextPassword.length < 8) return "The password must contain at least 8 characters.";
  if (nextPassword.length > 128) return "The password cannot exceed 128 characters.";
  if (!/\d/.test(nextPassword)) return "The password must contain at least one number.";
  if (!/[a-z]/.test(nextPassword) || !/[A-Z]/.test(nextPassword))
    return "The password must contain uppercase and lowercase letters.";
  if (!/[^A-Za-z0-9]/.test(nextPassword))
    return "The password must contain at least one special character.";
  if (nextPassword !== nextConfirmation) return "Passwords do not match.";
  return "";
}

function renderPasswordReset() {
  if (desktopPasswordReset.linkSent) {
    app.innerHTML = `<main class="auth-page reset-page"><section class="auth-card reset-card" aria-labelledby="resetTitle">
      <header class="password-reset-header">
        <img class="password-reset-logo" src="./assets/alphastarlogo.png" alt="Alphastar" />
        <p class="reset-kicker">ACCOUNT RECOVERY</p>
        <h1 id="resetTitle" class="reset-title">Check your email</h1>
      </header>
      <p class="reset-subtitle" role="status">We sent a password reset link. Open it, set your new password, then return to Alpha Star to sign in.</p>
      <button class="btn reset-primary full-width" type="button" data-return-login>Back to Login</button>
    </section></main>`;
    return;
  }
  const step = desktopResetStep(), stepNumber = step === "send" ? 1 : step === "verify" ? 2 : 3;
  const email = esc(desktopPasswordReset.email || state.passwordResetEmail || "");
  app.innerHTML = `<main class="auth-page reset-page"><section class="auth-card reset-card" data-reset-stage="${step}" aria-labelledby="resetTitle">
    <header class="password-reset-header">
    <img class="password-reset-logo" src="./assets/alphastarlogo.png" alt="Alphastar" />
    <p class="reset-kicker">ACCOUNT RECOVERY</p>
    <h1 id="resetTitle" class="reset-title">Reset your password</h1>
    <p class="reset-step-count">STEP ${stepNumber} OF 3</p>
    <div class="reset-steps" role="progressbar" aria-label="Password recovery" aria-valuemin="1" aria-valuemax="3" aria-valuenow="${stepNumber}" aria-valuetext="Step ${stepNumber} of 3: ${step === "send" ? "Email address" : step === "verify" ? "Verify OTP" : "New password"}">
      ${["Email Address", "Verify OTP", "New Password"].map((label, index) => `<div class="reset-step${index + 1 === stepNumber ? " current" : ""}" data-reset-step="${index + 1}"><div class="reset-step-track" aria-hidden="true"><span class="reset-step-line${index > 0 && index < stepNumber ? " complete" : ""}${index === 0 ? " spacer" : ""}"></span><span class="reset-step-circle${index + 1 <= stepNumber ? " active" : ""}">${index + 1}</span><span class="reset-step-line${index + 1 < stepNumber ? " complete" : ""}${index === 2 ? " spacer" : ""}"></span></div><span class="reset-step-label">${label}</span></div>`).join("")}
    </div>
    </header>
    <div class="password-reset-content">
    <p class="reset-subtitle">${step === "send" ? "Enter your clinic account email for a one-time code. If code delivery is unavailable, you’ll receive a reset link." : step === "verify" ? "Enter the 6-digit code from your email. If it expires, request a new one." : "Create a strong password, then confirm it below."}</p>
    <form id="passwordResetForm" autocomplete="off">
      ${step === "send" ? `<div class="reset-field"><label class="reset-sr-only" for="passwordResetEmail">Email Address</label><div class="input-wrap">${desktopResetIcon("mail")}<input id="passwordResetEmail" name="email" type="email" value="${email}" placeholder="Email Address" autocomplete="email" required /></div></div>` : `<input id="passwordResetEmail" name="email" type="hidden" value="${email}" />`}
      ${step === "verify" ? AlphaDesktopCodeEntry.field({ id: "resetOtp", name: "code", label: "6-digit verification code", describedBy: "resetOtpExpiry passwordResetError" }) + '<p id="resetOtpExpiry" class="reset-expiry"></p>' : ""}
      ${step === "confirm" ? ["New", "Confirm"].map(label => `<div class="reset-field"><label class="reset-sr-only" for="reset${label}Password">${label} Password</label><div class="input-wrap password-field">${desktopResetIcon("lock")}<input id="reset${label}Password" name="${label === "New" ? "password" : "confirmPassword"}" type="password" placeholder="${label} Password" autocomplete="new-password" minlength="8" maxlength="128" required /><button class="eye-btn" type="button" data-toggle-password aria-label="Show password" aria-pressed="false">${desktopResetIcon("eye")}</button></div></div>`).join("") + `<ul class="reset-password-rules">${desktopResetPasswordRules("", "").map(rule => `<li data-reset-password-rule="${rule.id}" aria-label="${rule.label}: not met"><span class="reset-rule-dot" aria-hidden="true"></span><span>${rule.label}</span></li>`).join("")}</ul>` : ""}
      <button class="btn reset-primary full-width" type="submit">${step === "send" ? "Send OTP" : step === "verify" ? "Verify OTP" : "Save Password"}</button>
      <div id="passwordResetError" class="auth-error" role="alert"></div>
      ${step === "verify" ? '<button id="resetResendOtp" class="btn reset-resend full-width" type="button" data-reset-resend>Resend OTP</button>' : ""}
    </form>
    ${step === "send" ? "" : `<button class="link-btn reset-change-email" type="button" data-reset-start-over>${step === "verify" ? "Need to change your email?" : "Start over with another code"}</button>`}
    </div>
    <p class="reset-login-link">Remembered your password? <button class="clinic-back-button link-btn" type="button" data-return-login>Back to Login</button></p>
  </section></main>`;
  if (state.screen === "password-reset") {
    updateDesktopPasswordResetCountdown();
    clearInterval(desktopPasswordResetTimer);
    desktopPasswordResetTimer = step === "verify" ? setInterval(updateDesktopPasswordResetCountdown, 1000) : null;
    app.querySelector(step === "send" ? "#passwordResetEmail" : step === "verify" ? "#resetOtp" : "#resetNewPassword")?.focus({ preventScroll: true });
    AlphaDesktopCodeEntry.refresh(app);
  }
}

function clearDesktopPasswordReset() {
  desktopPasswordResetVersion++; desktopPasswordResetBusy = false;
  clearInterval(desktopPasswordResetTimer); desktopPasswordResetTimer = null;
  desktopPasswordReset = {};
}

function updateDesktopResetPasswordRules() {
  const password = app.querySelector("#resetNewPassword")?.value || "";
  const confirmation = app.querySelector("#resetConfirmPassword")?.value || "";
  for (const rule of desktopResetPasswordRules(password, confirmation)) {
    const row = app.querySelector(`[data-reset-password-rule="${rule.id}"]`);
    row?.classList.toggle("met", rule.met);
    row?.setAttribute("aria-label", rule.label + (rule.met ? ": met" : ": not met"));
    if (row) row.querySelector(".reset-rule-dot").textContent = rule.met ? "✓" : "";
  }
}

function updateDesktopPasswordResetCountdown() {
  if (state.screen !== "password-reset" || desktopResetStep() !== "verify") { clearInterval(desktopPasswordResetTimer); return; }
  const now = Date.now();
  const expiry = app.querySelector("#resetOtpExpiry");
  const seconds = Math.max(0, Math.ceil(((Date.parse(desktopPasswordReset.expiresAt) || 0) - now) / 1000));
  const hasExpiry = Number.isFinite(Date.parse(desktopPasswordReset.expiresAt));
  if (expiry) expiry.textContent = hasExpiry ? (seconds > 0 ? `OTP expires in ${formatTimer(seconds)}` : "OTP expired. Request a new code.") : "";
  const resend = app.querySelector("#resetResendOtp");
  const cooldown = Math.max(0, Math.ceil(((desktopPasswordReset.resendAt || 0) - now) / 1000));
  if (resend) {
    resend.disabled = desktopPasswordResetBusy || cooldown > 0;
    resend.textContent = desktopPasswordResetBusy ? "Please wait..." : cooldown > 0 ? `Resend OTP (${formatTimer(cooldown)})` : "Resend OTP";
  }
  const submit = app.querySelector('#passwordResetForm button[type="submit"]');
  if (submit) submit.disabled = desktopPasswordResetBusy || (hasExpiry && seconds <= 0);
}

async function submitDesktopPasswordReset(form, { resend = false } = {}) {
  if (desktopPasswordResetBusy || state.screen !== "password-reset") return;
  const stage = desktopResetStep();
  if (resend && (stage !== "verify" || Date.now() < (desktopPasswordReset.resendAt || 0))) return;
  const step = resend ? "send" : stage, email = normalizeEmail(form.querySelector("#passwordResetEmail").value);
  const error = form.querySelector("#passwordResetError");
  const values = Object.fromEntries(new FormData(form));
  error.textContent = "";
  if (!validEmail(email)) { error.textContent = "Enter a valid email address."; return; }
  if (step === "verify" && !/^\d{6}$/.test(values.code || "")) { error.textContent = "Enter the complete 6-digit OTP."; return; }
  if (step === "verify" && Date.parse(desktopPasswordReset.expiresAt) <= Date.now()) { error.textContent = "This OTP expired. Request a new code."; return; }
  if (step === "confirm") {
    if ((values.password || "").length > 128 || !desktopResetPasswordRules(values.password).every(rule => rule.met)) {
      error.textContent = "Use at least 8 characters with upper and lowercase letters, a number, and a special character."; return;
    }
    if (values.password !== values.confirmPassword) { error.textContent = "Passwords do not match."; return; }
  }
  const version = desktopPasswordResetVersion;
  const isCurrent = () => version === desktopPasswordResetVersion && state.screen === "password-reset" && form.isConnected;
  desktopPasswordResetBusy = true; form.setAttribute("aria-busy", "true");
  const buttons = form.querySelectorAll("button"); buttons.forEach(button => button.disabled = true);
  const submit = form.querySelector('button[type="submit"]'); submit.textContent = "Please wait...";
  app.querySelector("[data-reset-start-over]")?.setAttribute("disabled", "");
  try {
    // Send only the fields needed by each existing public recovery endpoint.
    const payload = step === "send" ? { email } : step === "verify" ? { email, code: values.code, challengeToken: desktopPasswordReset.challengeToken } :
      { email, password: values.password, confirmPassword: values.confirmPassword, resetToken: desktopPasswordReset.resetToken };
    const result = await AlphaFirebase.passwordResetOtp(step, payload);
    if (!isCurrent()) return;
    if (step === "send" && result.delivery === "firebase-reset-link") {
      clearDesktopPasswordReset();
      desktopPasswordReset = { linkSent: true };
      renderPasswordReset();
      return;
    }
    if (step === "confirm") {
      returnToLoginAfterPasswordResetSuccess();
      toast("Password updated. Sign in with your new password.");
    } else {
      if (step === "send" && !result.challengeToken || step === "verify" && !result.resetToken) throw new Error("Recovery could not continue. Please try again.");
      desktopPasswordReset = step === "send" ? { email, challengeToken: result.challengeToken, expiresAt: result.expiresAt,
        resendAt: Date.now() + Math.max(0, Number(result.resendAfterSeconds ?? OTP_RESEND_SECONDS)) * 1000 } :
        { ...desktopPasswordReset, resetToken: result.resetToken };
      desktopPasswordResetBusy = false;
      renderPasswordReset();
    }
  } catch (cause) {
    if (!isCurrent()) return;
    error.textContent = AlphaFirebase.friendlyError(cause).replace(/PIN code/gi, "OTP");
    if (resend && Number.isFinite(Number(cause.resendAfterSeconds))) desktopPasswordReset.resendAt = Date.now() + Math.max(0, Number(cause.resendAfterSeconds)) * 1000;
  } finally {
    if (version === desktopPasswordResetVersion) desktopPasswordResetBusy = false;
    if (isCurrent()) {
      form.removeAttribute("aria-busy"); buttons.forEach(button => button.disabled = false);
      submit.textContent = stage === "send" ? "Send OTP" : stage === "verify" ? "Verify OTP" : "Save Password";
      app.querySelector("[data-reset-start-over]")?.removeAttribute("disabled");
      updateDesktopPasswordResetCountdown();
    }
  }
}
function returnToLoginAfterPasswordResetSuccess() {
  clearDesktopPasswordReset();
  if (passwordResetRedirectTimer) {
    clearTimeout(passwordResetRedirectTimer);
    passwordResetRedirectTimer = null;
  }
  if (modalRoot.querySelector(".password-reset-success-modal")) {
    closeModal({ preserveDraft: false });
  }
  state.passwordResetEmail = "";
  state.screen = "login";
  resetOtpSession();
  clearFirebaseSession();
  render();
}

function showPasswordResetSuccess(message) {
  const resetMessage =
    message || "Check your email for the Alphastar password reset link.";
  showModal({
    title: "Reset link sent",
    className: "password-reset-success-modal",
    body: `<div class="email-verify-box"><div class="verify-icon"><i class="fa-solid fa-envelope-circle-check"></i></div><p class="confirm-copy">${esc(resetMessage)}</p></div>`,
    footer:
      '<button class="btn" type="button" data-password-reset-login><i class="fa-solid fa-check"></i> OK</button>',
  });
  if (passwordResetRedirectTimer) clearTimeout(passwordResetRedirectTimer);
  passwordResetRedirectTimer = null;
}

function desktopPinMarkup({ setup = false, locked = false, lockReason = "inactivity" } = {}) {
  const email = esc(state.firebase?.email || "");
  return `<main class="auth-page pin-page"><section class="auth-card pin-card" aria-labelledby="pinTitle">
    <img class="pin-logo" src="./assets/alphastarlogo.png" alt="Alphastar" />
    <h1 id="pinTitle" class="pin-title">${setup ? "Create your PIN" : "Login to Alphastar"}</h1>
    <p class="pin-email">${email}</p>
    <form id="otpForm" autocomplete="off">
      ${setup ? '<p class="pin-prompt">Create a 6-digit PIN for your account.</p><div class="form-group account-floating-field"><input id="staffLoginPin" name="pin" type="password" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" minlength="6" autocomplete="off" placeholder=" " required><label for="staffLoginPin">Create PIN</label></div><div class="form-group account-floating-field"><input id="staffLoginConfirmPin" name="confirmPin" type="password" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" minlength="6" autocomplete="off" placeholder=" " required><label for="staffLoginConfirmPin">Confirm PIN</label></div>' : `<label class="pin-prompt" for="staffLoginPin">Enter your 6-digit PIN</label><div class="pin-entry"><input id="staffLoginPin" name="pin" type="password" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" minlength="6" autocomplete="off" aria-describedby="pinCount otpError" required><div class="pin-slots" aria-hidden="true">${Array.from({ length: 6 }, (_, index) => `<span class="pin-slot" data-pin-slot="${index}"></span>`).join("")}</div></div><p id="pinCount" class="pin-count" role="status">0 of 6 digits entered</p>`}
      <div id="otpError" class="auth-error" role="alert"></div>
      <button class="${setup ? "btn btn-teal btn-pill full-width" : "pin-auto-submit"}" type="submit" ${setup ? "" : 'tabindex="-1"'}>${setup ? "Save PIN and Continue" : "Unlock"}</button>
    </form>
    ${setup ? "" : '<button class="pin-link pin-forgot" type="button" data-pin-help>Forgot PIN?</button>'}
    ${locked ? `<p class="pin-idle-note">${lockReason === "tv-exit" ? "Enter your PIN to return to the workspace." : "Locked after 10 minutes of inactivity."}</p>` : ""}
    <div class="pin-help" data-pin-help-content></div>
    <footer class="pin-footer">Need to change account? <button class="pin-link" type="button" data-pin-logout>Log out</button></footer>
  </section></main>`;
}

function renderOtp() {
  app.innerHTML = desktopPinMarkup({ setup: state.pinConfigured === false });
  const input = document.querySelector("#staffLoginPin");
  input?.focus();
  if (input) syncDesktopPinSlots(input);
}

function syncDesktopPinSlots(input, focused = document.activeElement === input) {
  const entry = input.closest?.(".pin-entry");
  if (!entry) return;
  const activeIndex = Math.min(5, Math.max(0, input.selectionStart ?? input.value.length));
  entry.querySelectorAll(".pin-slot").forEach((slot, index) => {
    slot.classList.toggle("filled", index < input.value.length);
    slot.classList.toggle("current", focused && !input.disabled && !input.form?.inert && index === activeIndex);
  });
}

function updateDesktopPinEntry(input) {
  const digits = input.value.replace(/\D/g, "").slice(0, 6);
  if (input.value !== digits) input.value = digits;
  const form = input.closest("form");
  syncDesktopPinSlots(input);
  const count = form.querySelector("#pinCount");
  if (count) count.textContent = `${input.value.length} of 6 digits entered`;
  if (input.value.length === 6 && state.pinConfigured !== false && !state.pinVerifying) form.requestSubmit();
}

async function submitDesktopPin(form, submit) {
  if (state.pinVerifying || !["otp", "pin-lock"].includes(state.screen)) return;
  const input = form.querySelector("#staffLoginPin");
  const confirmation = form.querySelector("#staffLoginConfirmPin");
  const pin = input.value, confirmPin = confirmation?.value;
  const error = form.querySelector("#otpError");
  submit ||= form.querySelector('button[type="submit"]');
  if (!/^\d{6}$/.test(pin)) { error.textContent = "Enter all 6 digits of your PIN."; input.focus(); return; }
  if (state.pinConfigured === false && pin !== confirmPin) { error.textContent = "PINs do not match."; confirmation?.focus(); return; }
  const locked = state.screen === "pin-lock", owner = state.firebase?.uid, generation = state.syncGeneration || 0;
  const attemptRevision = (state.pinAttemptRevision || 0) + 1;
  state.pinAttemptRevision = attemptRevision;
  const isCurrent = () => owner && owner === state.firebase?.uid && generation === (state.syncGeneration || 0) &&
    attemptRevision === state.pinAttemptRevision && state.screen === (locked ? "pin-lock" : "otp") && form.isConnected && !form.inert;
  state.pinVerifying = true; submit.disabled = true; input.disabled = true;
  error.textContent = ""; form.setAttribute("aria-busy", "true");
  const count = form.querySelector("#pinCount");
  if (count) count.textContent = "Checking PIN...";
  try {
    if (!(await ensureFirebaseSession())) throw new Error("Please connect to the internet and try again.");
    if (!isCurrent()) return;
    if (state.pinConfigured === null) {
      const status = await AlphaFirebase.startStaffTwoFactor(state.firebase.idToken);
      if (!isCurrent()) return;
      state.pinConfigured = status.configured === true;
      persistFirebaseSession({ ...state.firebase, desktopPinConfigured: state.pinConfigured });
      if (!state.pinConfigured) { input.value = ""; renderOtp(); return; }
    }
    if (state.pinConfigured === false) {
      await AlphaFirebase.createStaffPin(state.firebase.idToken, pin, confirmPin);
      if (!isCurrent()) return;
      state.pinConfigured = true;
      persistFirebaseSession({ ...state.firebase, desktopPinConfigured: true });
    }
    const desktopDeviceId = getDesktopDeviceId();
    const verified = await AlphaFirebase.verifyStaffTwoFactor(state.firebase.idToken, "", pin, desktopDeviceId, locked ? "unlock" : "login");
    if (!isCurrent()) return;
    const secureSession = verified.customToken
      ? await AlphaFirebase.signInWithCustomToken(verified.customToken)
      : { email: state.firebase.email, idToken: state.firebase.idToken, refreshToken: state.firebase.refreshToken,
          uid: state.firebase.uid, expiresIn: Math.max(1, Math.ceil(((state.firebase.expiresAt || Date.now() + 3600000) - Date.now()) / 1000)) };
    if (!isCurrent()) return;
    if (secureSession.uid !== owner) throw new Error("The account changed. Please sign in again.");
    persistFirebaseSession({ ...state.firebase, ...secureSession, desktopDeviceId: verified.deviceId || desktopDeviceId,
      desktopSessionId: verified.sessionId || "", desktopTwoFactor: true, expiresAt: Date.now() + secureSession.expiresIn * 1000 });
    input.value = ""; if (confirmation) confirmation.value = "";
    if (locked) finishDesktopPinUnlock();
    else {
      await refreshCanonicalOwnProfile(); if (!isCurrent()) return;
      await loadFirebaseData({ silent: true }); if (!isCurrent()) return;
      startSession();
    }
  } catch (cause) {
    if (!isCurrent()) return;
    if (desktopPinAuthenticationRevoked(cause)) {
      clearAppSession(); clearFirebaseSession(); state.screen = "login";
      render(); toast("Your account session expired. Please sign in again.", "error");
      return;
    }
    error.textContent = AlphaFirebase.friendlyError(cause);
    input.value = ""; if (confirmation) confirmation.value = "";
    syncDesktopPinSlots(input);
    if (count) count.textContent = "0 of 6 digits entered";
  } finally {
    if (form.isConnected && attemptRevision === state.pinAttemptRevision) {
      submit.disabled = false; input.disabled = false; form.removeAttribute("aria-busy");
      submit.textContent = state.pinConfigured === false ? "Save PIN and Continue" : "Unlock";
      if (isCurrent()) { input.focus(); syncDesktopPinSlots(input); }
    }
    // Ignore verification responses from a previous account.
    if (owner === state.firebase?.uid && generation === (state.syncGeneration || 0) && attemptRevision === state.pinAttemptRevision) state.pinVerifying = false;
  }
}
function formatTimer(seconds) {
  return `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
}
let otpTimer;
let emailChangeOtpTimer;
let accountVerificationOtpTimer;
let passwordResetRedirectTimer;
function resetOtpSession() {
  state.otpSenderEmail = "";
  state.otpSeconds = OTP_DURATION_SECONDS;
  state.otpResendSeconds = 0;
  state.otpCode = "";
  state.otpChallengeToken = "";
  state.otpDeliveryMessage = `Sending PIN code from ${verificationSenderEmail()}...`;
  state.otpDeliveryError = false;
}
function verificationSenderEmail() {
  return validEmail(state.otpSenderEmail) ? state.otpSenderEmail : OTP_SENDER_EMAIL;
}
function rememberVerificationSender(result) {
  if (!validEmail(result?.senderEmail)) return;
  state.otpSenderEmail = normalizeEmail(result.senderEmail);
  document.querySelectorAll("[data-verification-sender]").forEach((label) => {
    label.textContent = verificationSenderEmail();
  });
}
function pinCodeMessage(message) {
  // Older cloud backends may still return OTP wording; the challenge protocol is unchanged.
  return String(message || "").replace(/\b(?:account verification OTP|security verification code|security code|verification code|OTP)\b/gi, "PIN code");
}
function updateOtpDeliveryStatus(message, isError = false) {
  message = pinCodeMessage(message);
  state.otpDeliveryMessage = message;
  state.otpDeliveryError = isError;
  const status = document.querySelector("#otpSendStatus");
  if (status) {
    status.textContent = message;
    status.classList.toggle("error", isError);
  }
}
function updateOtpCountdown() {
  const countdown = document.querySelector("#countdown");
  if (countdown) {
    countdown.innerHTML = state.otpSeconds
      ? `PIN code expires in <strong>${formatTimer(state.otpSeconds)}</strong>`
      : "Request a new PIN code to continue.";
    countdown.classList.toggle("expiring", state.otpSeconds < 60);
  }
  const resend = document.querySelector("#resendOtp");
  if (resend) {
    resend.disabled = state.otpResendSeconds > 0;
    resend.textContent = state.otpResendSeconds
      ? `Resend PIN Code (${formatTimer(state.otpResendSeconds)})`
      : "Resend PIN Code";
  }
}
async function sendCurrentOtpEmail() {
  if (!state.firebase?.idToken || !window.AlphaFirebase?.startStaffTwoFactor) throw new Error("Please sign in again.");
  const result = await AlphaFirebase.startStaffTwoFactor(state.firebase.idToken);
  state.pinConfigured = result.configured === true;
  persistFirebaseSession({ ...state.firebase, desktopPinConfigured: state.pinConfigured });
  state.otpChallengeToken = "";
  state.otpDeliveryMessage = "";
  clearInterval(otpTimer);
  if (state.screen === "otp") render();
  return result;
}
function startOtpTimer() {
  clearInterval(otpTimer);
  otpTimer = setInterval(() => {
    if (state.screen !== "otp") return clearInterval(otpTimer);
    state.otpSeconds = Math.max(0, state.otpSeconds - 1);
    state.otpResendSeconds = Math.max(0, state.otpResendSeconds - 1);
    updateOtpCountdown();
    if (!state.otpSeconds && !state.otpResendSeconds) clearInterval(otpTimer);
  }, 1000);
}

function normalizeEmail(email = "") {
  return String(email || "").trim().toLowerCase();
}

function validEmail(email = "") {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizeEmail(email));
}

function didEmailChange(oldEmail = "", newEmail = "") {
  return normalizeEmail(oldEmail) !== normalizeEmail(newEmail);
}

function clearEmailChangeVerification() {
  clearInterval(emailChangeOtpTimer);
  emailChangeOtpTimer = null;
  state.pendingEmailChange = null;
}

function emailChangeStatus(message, isError = false) {
  message = pinCodeMessage(message);
  const pending = state.pendingEmailChange;
  if (pending) {
    pending.deliveryMessage = message;
    pending.deliveryError = isError;
  }
  const status = document.querySelector("#emailChangeStatus");
  if (status) {
    status.textContent = message;
    status.classList.toggle("error", isError);
  }
}

function updateEmailChangeCountdown() {
  const pending = state.pendingEmailChange;
  if (!pending) return;
  const countdown = document.querySelector("#emailChangeCountdown");
  if (countdown) {
    countdown.innerHTML = `PIN code expires in <strong>${formatTimer(pending.seconds)}</strong>`;
    countdown.classList.toggle("expiring", pending.seconds < 60);
  }
  const resend = document.querySelector("#resendEmailChangeOtp");
  if (resend) {
    resend.disabled = pending.resendSeconds > 0;
    resend.textContent = pending.resendSeconds
      ? `Resend PIN Code (${formatTimer(pending.resendSeconds)})`
      : "Resend PIN Code";
  }
}

function startEmailChangeTimer() {
  clearInterval(emailChangeOtpTimer);
  emailChangeOtpTimer = setInterval(() => {
    const pending = state.pendingEmailChange;
    if (!pending || !document.querySelector("#emailChangeOtpForm")) {
      clearInterval(emailChangeOtpTimer);
      emailChangeOtpTimer = null;
      return;
    }
    pending.seconds = Math.max(0, pending.seconds - 1);
    pending.resendSeconds = Math.max(0, pending.resendSeconds - 1);
    updateEmailChangeCountdown();
    if (!pending.seconds && !pending.resendSeconds) {
      clearInterval(emailChangeOtpTimer);
      emailChangeOtpTimer = null;
    }
  }, 1000);
}

async function sendEmailChangeOtp({ showToast = false } = {}) {
  const pending = state.pendingEmailChange;
  if (!pending) return false;

  if (
    !state.firebase?.idToken ||
    !window.AlphaFirebase?.startStaffEmailChange
  ) {
    emailChangeStatus(
      "Secure email verification is unavailable. Sign in again and retry.",
      true,
    );
    return false;
  }

  try {
    await ensureFirebaseSession();
    pending.resendSeconds = OTP_RESEND_SECONDS;
    updateEmailChangeCountdown();
    emailChangeStatus(`Sending PIN code from ${verificationSenderEmail()}...`);
    const result = await AlphaFirebase.startStaffEmailChange(
      state.firebase.idToken,
      pending.newEmail,
      pending.targetUserId,
    );
    rememberVerificationSender(result);
    pending.challengeToken = result.challengeToken;
    const expiresAt = new Date(result.expiresAt).getTime();
    pending.seconds = Number.isFinite(expiresAt)
      ? Math.max(1, Math.ceil((expiresAt - Date.now()) / 1000))
      : OTP_DURATION_SECONDS;
    pending.resendSeconds = Math.max(
      0,
      Math.ceil(Number(result.resendAfterSeconds || OTP_RESEND_SECONDS)),
    );
    emailChangeStatus(
      result.message || `PIN code sent to ${pending.newEmail}.`,
    );
    updateEmailChangeCountdown();
    startEmailChangeTimer();
    if (showToast) toast(`PIN code sent to ${pending.newEmail}.`);
    return true;
  } catch (error) {
    const message = AlphaFirebase.friendlyError(error);
    pending.resendSeconds = Math.max(
      0,
      Math.ceil(Number(error?.resendAfterSeconds || 0)),
    );
    updateEmailChangeCountdown();
    emailChangeStatus(message, true);
    if (showToast) toast(message, "error");
    return false;
  }
}

function showEmailChangeModal() {
  const pending = state.pendingEmailChange;
  if (!pending) return;
  showModal({
    title: "Verify new email",
    body: `<div class="email-verify-box"><div class="verify-icon"><i class="fa-solid fa-envelope-circle-check"></i></div><p class="confirm-copy">Enter the 6-digit PIN code sent to<br><strong>${esc(pending.newEmail)}</strong>.</p><p id="emailChangeStatus" class="otp-send-status ${pending.deliveryError ? "error" : ""}">${esc(pending.deliveryMessage || `Sending PIN code from ${verificationSenderEmail()}...`)}</p><form id="emailChangeOtpForm"><div class="otp-inputs email-change-inputs">${Array.from({ length: 6 }, (_, i) => `<input class="otp-input email-change-otp-input" inputmode="numeric" maxlength="1" aria-label="Email PIN code digit ${i + 1}" />`).join("")}</div><p class="countdown" id="emailChangeCountdown">PIN code expires in <strong>${formatTimer(pending.seconds)}</strong></p><div id="emailChangeError" class="auth-error"></div></form><p class="demo-hint"><i class="fa-solid fa-circle-info"></i> Sender: <strong data-verification-sender>${esc(verificationSenderEmail())}</strong></p></div>`,
    footer: `<button class="btn btn-secondary" data-close-modal>Cancel</button><button class="btn btn-secondary" id="resendEmailChangeOtp" type="button" ${pending.resendSeconds > 0 ? "disabled" : ""}>Resend PIN Code</button><button class="btn" form="emailChangeOtpForm"><i class="fa-solid fa-shield-check"></i> Verify Email</button>`,
  });
  document.querySelector(".email-change-otp-input")?.focus();
  startEmailChangeTimer();
}

async function beginEmailChangeVerification(options) {
  const newEmail = normalizeEmail(options.newEmail);
  if (!validEmail(newEmail)) {
    toast("Please enter a valid new email address.", "error");
    return false;
  }
  state.pendingEmailChange = {
    ...options,
    newEmail,
    oldEmail: normalizeEmail(options.oldEmail),
    challengeToken: "",
    seconds: OTP_DURATION_SECONDS,
    resendSeconds: 0,
    deliveryMessage: `Sending PIN code from ${verificationSenderEmail()}...`,
    deliveryError: false,
  };
  showEmailChangeModal();
  await sendEmailChangeOtp();
  return true;
}

function clearAccountVerification() {
  clearInterval(accountVerificationOtpTimer);
  accountVerificationOtpTimer = null;
  state.pendingAccountVerification = null;
}

async function beginStaffAccountDeletion(accountId) {
  const sendButton = modalRoot.querySelector('[data-confirm="requestAccountDeletion"]');
  if (!sendButton || sendButton.disabled) return;
  const errorMessage = modalRoot.querySelector("#accountDeleteRequestError");
  const account = data.staff.find((staff) => String(staff.id) === String(accountId));
  if (!account?.userId) {
    toast("Reload the account list before deleting this account.", "error");
    return;
  }
  if (!canDeleteDesktopAccount(account)) {
    toast("At least one active administrator must remain.", "error");
    return;
  }
  if (!state.firebase?.idToken || !window.AlphaFirebase?.startStaffAccountDeletion) {
    toast("The secure clinic account session is unavailable. Please sign in again and retry.", "error");
    return;
  }
  const administratorUid = state.firebase.uid;
  const buttonLabel = sendButton.textContent;
  sendButton.disabled = true;
  sendButton.textContent = "Sending OTP...";
  errorMessage.textContent = "";
  const isCurrent = () => sendButton.isConnected && state.firebase?.uid === administratorUid;
  try {
    await ensureFirebaseSession();
    if (!isCurrent()) return;
    const result = await AlphaFirebase.startStaffAccountDeletion(
      state.firebase.idToken,
      account.userId,
    );
    if (!isCurrent()) return;
    if (!result?.challengeToken) throw new Error("The server did not confirm that the OTP was sent. Try again.");
    state.pendingAccountDeletion = {
      accountId: account.id,
      challengeToken: result.challengeToken,
      email: result.maskedEmail || "your administrator email",
      name: account.name || "this account",
      userId: account.userId,
    };
    showModal({
      title: "Confirm account deletion",
      body: `<div class="confirm-icon"><i class="fa-solid fa-triangle-exclamation"></i></div><p class="confirm-copy">Enter the 6-digit OTP sent to <strong>${esc(state.pendingAccountDeletion.email)}</strong> to permanently delete <strong>${esc(state.pendingAccountDeletion.name)}</strong>.</p><form id="accountDeleteOtpForm"><div class="otp-inputs email-change-inputs">${Array.from({ length: 6 }, (_, index) => `<input class="otp-input account-delete-otp-input" inputmode="numeric" maxlength="1" aria-label="Deletion OTP digit ${index + 1}" />`).join("")}</div><p id="accountDeleteError" class="auth-error" role="alert"></p></form>`,
      footer: '<button class="btn btn-secondary" data-close-modal>Cancel</button><button class="btn btn-danger" form="accountDeleteOtpForm"><i class="fa-solid fa-trash"></i> Delete Account</button>',
    });
  } catch (error) {
    console.warn(error);
    if (isCurrent()) errorMessage.textContent = AlphaFirebase.friendlyError(error).replace(/PIN code/gi, "OTP");
  } finally {
    if (isCurrent()) {
      sendButton.disabled = false;
      sendButton.textContent = buttonLabel;
    }
  }
}

function accountVerificationStatus(message, isError = false) {
  message = String(message || "").replace(/PIN code/gi, "OTP");
  const pending = state.pendingAccountVerification;
  if (pending) {
    pending.deliveryMessage = message;
    pending.deliveryError = isError;
  }
  const status = document.querySelector("#accountVerificationStatus");
  if (status) {
    status.textContent = message;
    status.classList.toggle("error", isError);
  }
}

function updateAccountVerificationCountdown() {
  const pending = state.pendingAccountVerification;
  if (!pending) return;
  if (pending.expiresAt) pending.seconds = Math.max(0, Math.ceil((pending.expiresAt - Date.now()) / 1000));
  if (pending.resendAt) pending.resendSeconds = Math.max(0, Math.ceil((pending.resendAt - Date.now()) / 1000));
  const countdown = document.querySelector("#accountVerificationCountdown");
  if (countdown) {
    countdown.innerHTML = pending.seconds
      ? `OTP expires in <strong>${formatTimer(pending.seconds)}</strong>`
      : pending.challengeToken ? "OTP expired. Request a new code." : "";
    countdown.classList.toggle("expiring", pending.seconds < 60);
  }
  const resend = document.querySelector("#resendAccountVerificationOtp");
  if (resend) {
    resend.disabled = Boolean(pending.busy) || pending.resendSeconds > 0;
    resend.textContent = pending.resendSeconds
      ? `Resend OTP (${formatTimer(pending.resendSeconds)})`
      : "Resend OTP";
  }
  syncAccountVerificationControls();
}

function syncAccountVerificationControls() {
  const pending = state.pendingAccountVerification, form = document.querySelector("#accountVerificationOtpForm");
  if (!pending || !form) return;
  const busy = Boolean(pending.busy);
  const code = [...form.querySelectorAll(".account-verification-otp-input")].map(input => input.value).join("");
  const submit = document.querySelector('[form="accountVerificationOtpForm"]');
  if (submit) {
    submit.disabled = busy || !pending.challengeToken || !pending.seconds || !/^\d{6}$/.test(code);
    submit.textContent = pending.busy === "creating" ? "Creating account..." : pending.busy === "verifying" ? "Verifying..." : "Verify OTP";
  }
  form.setAttribute("aria-busy", String(busy));
  form.querySelectorAll("input").forEach(input => { input.disabled = busy; });
  const modal = form.closest(".modal");
  modal?.querySelectorAll("[data-close-modal]").forEach(button => { button.disabled = ["verifying", "creating"].includes(pending.busy); });
  const resend = document.querySelector("#resendAccountVerificationOtp");
  if (resend) resend.disabled = busy || pending.resendSeconds > 0;
}

function startAccountVerificationTimer() {
  clearInterval(accountVerificationOtpTimer);
  accountVerificationOtpTimer = setInterval(() => {
    const pending = state.pendingAccountVerification;
    if (!pending || !document.querySelector("#accountVerificationOtpForm")) {
      clearInterval(accountVerificationOtpTimer);
      accountVerificationOtpTimer = null;
      return;
    }
    if (!pending.expiresAt) pending.seconds = Math.max(0, pending.seconds - 1);
    if (!pending.resendAt) pending.resendSeconds = Math.max(0, pending.resendSeconds - 1);
    updateAccountVerificationCountdown();
    if (!pending.seconds && !pending.resendSeconds) {
      clearInterval(accountVerificationOtpTimer);
      accountVerificationOtpTimer = null;
    }
  }, 1000);
}

async function sendAccountVerificationOtp() {
  const pending = state.pendingAccountVerification;
  if (!pending || pending.busy || pending.resendSeconds > 0) return false;
  const isCurrent = () => state.pendingAccountVerification === pending && pending.owner === state.firebase?.uid;

  if (
    !state.firebase?.idToken ||
    !window.AlphaFirebase?.startStaffAccountVerification
  ) {
    accountVerificationStatus(
      "Secure account verification is unavailable. Sign in again and retry.",
      true,
    );
    return false;
  }

  pending.busy = "sending";
  pending.challengeToken = "";
  pending.registrationToken = "";
  pending.seconds = 0;
  pending.expiresAt = 0;
  document.querySelectorAll(".account-verification-otp-input").forEach(input => { input.value = ""; });
  const inlineError = document.querySelector("#accountVerificationError");
  if (inlineError) inlineError.textContent = "";
  accountVerificationStatus("Sending OTP to the account email...");
  syncAccountVerificationControls();
  try {
    await ensureFirebaseSession();
    if (!isCurrent()) return false;
    const result = await AlphaFirebase.startStaffAccountVerification(
      state.firebase.idToken,
      {
        accountType: pending.formData.role,
        email: pending.email,
        name: pending.name,
      },
    );
    if (!isCurrent()) return false;
    rememberVerificationSender(result);
    if (!result.challengeToken) throw new Error("The verification request could not be started. Please try again.");
    pending.challengeToken = result.challengeToken;
    const expiresAt = new Date(result.expiresAt).getTime();
    pending.expiresAt = Number.isFinite(expiresAt) ? expiresAt : Date.now() + OTP_DURATION_SECONDS * 1000;
    pending.resendSeconds = Math.max(
      0,
      Math.ceil(Number(result.resendAfterSeconds ?? OTP_RESEND_SECONDS)),
    );
    pending.resendAt = Date.now() + pending.resendSeconds * 1000;
    accountVerificationStatus(
      result.message || "OTP sent. Check your inbox or spam folder.",
    );
    updateAccountVerificationCountdown();
    startAccountVerificationTimer();
    return true;
  } catch (error) {
    if (!isCurrent()) return false;
    const message = AlphaFirebase.friendlyError(error);
    pending.resendSeconds = Math.max(
      0,
      Math.ceil(Number(error?.resendAfterSeconds || 0)),
    );
    pending.resendAt = Date.now() + pending.resendSeconds * 1000;
    updateAccountVerificationCountdown();
    accountVerificationStatus(message, true);
    return false;
  } finally {
    if (isCurrent()) {
      pending.busy = "";
      updateAccountVerificationCountdown();
      startAccountVerificationTimer();
      if (pending.challengeToken) document.querySelector(".account-verification-otp-input")?.focus();
    }
  }
}

function showAccountVerificationModal() {
  const pending = state.pendingAccountVerification;
  if (!pending) return;
  showModal({
    title: "Verify account email",
    className: "account-verification-modal",
    body: `<div class="account-verification-content"><img class="account-verification-logo" src="${esc(authLogoSrc())}" alt="Alphastar Laboratory"><p class="account-verification-instruction">Enter the 6-digit OTP sent to</p><strong class="account-verification-email">${esc(pending.email)}</strong><p id="accountVerificationStatus" class="otp-send-status" role="status" aria-live="polite">Sending OTP...</p><form id="accountVerificationOtpForm" autocomplete="off"><div class="otp-inputs account-verification-inputs" role="group" aria-label="6-digit email OTP">${Array.from({ length: 6 }, (_, i) => `<input class="otp-input account-verification-otp-input" type="text" inputmode="numeric" maxlength="1" pattern="[0-9]" autocomplete="${i === 0 ? "one-time-code" : "off"}" aria-label="OTP digit ${i + 1}" aria-describedby="accountVerificationError" required>`).join("")}</div><p class="countdown" id="accountVerificationCountdown"></p><div id="accountVerificationError" class="auth-error" role="alert"></div></form><p class="account-verification-sender">Sender: <span data-verification-sender>${esc(verificationSenderEmail())}</span></p></div>`,
    footer: '<button class="btn" type="submit" form="accountVerificationOtpForm" disabled>Verify OTP</button><button class="btn btn-secondary" id="resendAccountVerificationOtp" type="button">Resend OTP</button><button class="account-verification-cancel" type="button" data-close-modal>Cancel</button>',
  });
  syncAccountVerificationControls();
  startAccountVerificationTimer();
  trapClinicAccountDialogFocus();
}

async function beginAccountCreationVerification({ formData, email, name }) {
  if (state.pendingAccountVerification) return false;
  if (state.role !== "admin" || !state.firebase?.uid) { toast("Only an administrator can add clinic accounts.", "error"); return false; }
  const normalizedEmail = normalizeEmail(email);
  if (!validEmail(normalizedEmail)) {
    toast("Please enter a valid staff email address.", "error");
    return false;
  }
  state.pendingAccountVerification = {
    owner: state.firebase.uid,
    email: normalizedEmail,
    name: String(name || "").trim(),
    formData: cleanStaffFormData(formData),
    challengeToken: "",
    seconds: 0,
    resendSeconds: 0,
    deliveryMessage: "Sending OTP...",
    deliveryError: false,
  };
  showAccountVerificationModal();
  await sendAccountVerificationOtp();
  return true;
}

async function submitAccountCreationOtp(formElement) {
  const pending = state.pendingAccountVerification;
  if (!pending || pending.busy) return false;
  const isCurrent = () => state.pendingAccountVerification === pending && pending.owner === state.firebase?.uid && formElement.isConnected && state.screen === "app";
  if (!isCurrent()) return false;
  updateAccountVerificationCountdown();
  const error = formElement.querySelector("#accountVerificationError");
  const code = [...formElement.querySelectorAll(".account-verification-otp-input")].map(input => input.value).join("");
  if (!pending.challengeToken || !pending.seconds) { error.textContent = "Request a new OTP before continuing."; return false; }
  if (!/^\d{6}$/.test(code)) { error.textContent = "Enter the complete 6-digit OTP."; return false; }
  pending.busy = "verifying";
  error.textContent = "";
  syncAccountVerificationControls();
  try {
    await ensureFirebaseSession();
    if (!isCurrent()) return false;
    const verified = await AlphaFirebase.verifyStaffAccountVerification(state.firebase.idToken, {
      challengeToken: pending.challengeToken, code, email: pending.email,
    });
    if (!isCurrent()) return false;
    if (!verified.registrationToken) throw new Error("The email verification could not be completed. Request a new OTP.");
    pending.registrationToken = verified.registrationToken;
    pending.busy = "creating";
    syncAccountVerificationControls();
    let createError;
    const created = await createClinicAccount(pending.formData, pending.registrationToken, { onError: cause => { createError = cause; } });
    if (!created && isCurrent()) {
      // A proof is single-use; a failed/uncertain create must not silently replay it.
      pending.registrationToken = pending.challengeToken = "";
      pending.seconds = pending.expiresAt = 0;
      formElement.querySelectorAll("input").forEach(input => { input.value = ""; });
      error.textContent = `${String(createError?.message || "The account could not be created.").replace(/PIN code/gi, "OTP")} Request a new OTP before retrying.`;
    }
    return created;
  } catch (cause) {
    if (isCurrent()) error.textContent = AlphaFirebase.friendlyError(cause).replace(/PIN code/gi, "OTP");
    return false;
  } finally {
    if (isCurrent()) { pending.busy = ""; updateAccountVerificationCountdown(); }
  }
}

function showClinicAccountCreatedModal(account, formData) {
  const type = clinicAccountTypeLabel(account || { accountType: formData.role });
  showModal({ title: "Congrats!", className: "account-created-modal",
    body: `<p class="account-created-copy">The Alphastar account was successfully created as <strong>${esc(type)}</strong>.</p><p class="account-created-identity"><strong>${esc(account?.fullName || formData.name)}</strong><span>${esc(account?.email || formData.email)}</span>${account?.publicId ? `<span>${esc(account.publicId)}</span>` : ""}</p>`,
    footer: '<button class="btn" type="button" data-close-modal>OK</button>',
  });
  trapClinicAccountDialogFocus();
}

function trapClinicAccountDialogFocus() {
  const modal = document.querySelector(".account-verification-modal, .account-created-modal");
  modal?.addEventListener("keydown", event => {
    if (event.key !== "Tab") return;
    const controls = [...modal.querySelectorAll("input:not([disabled]), button:not([disabled])")].filter(control => control.getClientRects().length);
    const first = controls[0], last = controls.at(-1);
    if (event.shiftKey && document.activeElement === first || !event.shiftKey && document.activeElement === last) {
      event.preventDefault(); (event.shiftKey ? last : first)?.focus();
    }
  });
}

function recordEmailChangeLog({ targetType, targetId, targetName, oldEmail, newEmail }) {
  const createdAt = new Date().toISOString();
  const actor = activeProfile();
  data.auditLogs ||= [];
  data.auditLogs.push({
    id: `LOG-${Date.now()}`,
    type: "email_verified_changed",
    action: "update",
    actorName: actor?.name || state.firebase?.name || "Alpha Star User",
    actorEmail: actor?.email || state.firebase?.email || "",
    actorRole: state.role,
    source: "desktop",
    targetCollection: targetType === "staff" ? "staff" : "users",
    targetId: targetId || state.firebase?.uid || "current-user",
    summary: `${targetName || cap(targetType)} email changed from ${oldEmail || "none"} to ${newEmail}.`,
    details: {
      oldEmail,
      newEmail,
      targetType,
      verifiedByEmailOtp: true,
    },
    createdAt,
  });
  data.notifications ||= [];
  data.notifications.push({
    id: `NOTIF-${Date.now()}`,
    type: "system",
    title: "Verified email change",
    message: `${targetName || cap(targetType)} email was verified and updated.`,
    read: state.role !== "admin",
    refCollection: targetType === "staff" ? "staff" : "users",
    refId: targetId || state.firebase?.uid || "current-user",
    createdAt,
  });
}

async function updateCurrentFirebaseEmail(newEmail, displayName = "") {
  if (!state.firebase?.idToken) {
    return true;
  }

  const nextSession = {
    ...state.firebase,
    email: newEmail,
    name: displayName || state.firebase.name,
  };

  persistFirebaseSession(nextSession);

  if (window.AlphaFirebase?.updateUserProfileEmail && nextSession.uid) {
    try {
      await AlphaFirebase.updateUserProfileEmail(
        nextSession.uid,
        nextSession.idToken || state.firebase.idToken,
        newEmail,
        displayName,
      );
    } catch (error) {
      console.warn(error);
    }
  }
  return true;
}

function cleanStaffFormData(raw = {}) {
  return {
    ...raw,
    name: String(raw.name || "").trim(),
    email: normalizeEmail(raw.email),
    contact: String(raw.contact || "").trim(),
    role: String(raw.role || "").trim(),
    schedule: String(raw.schedule || "").trim(),
    status: String(raw.status || "active").trim() || "active",
    username: raw.username ? String(raw.username).trim() : raw.username,
    // Passwords must stay exactly as the administrator entered them. Do not
    // trim or normalize them because that would silently change credentials.
    password: typeof raw.password === "string" ? raw.password : "",
    confirmPassword:
      typeof raw.confirmPassword === "string" ? raw.confirmPassword : "",
  };
}

async function createClinicAccount(formData, registrationToken = "", { onError } = {}) {
  const fd = cleanStaffFormData(formData);
  const owner = state.firebase?.uid;
  if (!state.firebase?.idToken || !window.AlphaFirebase?.createStaffAccount) {
    toast(
      "The secure clinic account session is unavailable. Please sign in again and retry.",
      "error",
    );
    return false;
  }

  if (!registrationToken) { toast("Verify the new account's email OTP before creating the account.", "error"); return false; }

  if (!fd.password || fd.password.length < 8 || fd.password.length > 128) {
    toast("Enter a password with 8–128 characters.", "error");
    return false;
  }
  if (fd.password !== fd.confirmPassword) {
    toast("Passwords do not match.", "error");
    return false;
  }

  if (!/^\d{6}$/.test(fd.pin || "") || fd.pin !== fd.confirmPin) {
    toast("Create and confirm the same 6-digit PIN.", "error");
    return false;
  }

  try {
    await ensureFirebaseSession();
    if (owner !== state.firebase?.uid) return false;
    const result = await AlphaFirebase.createStaffAccount(
      state.firebase.idToken,
      {
        accountType: fd.role,
        pin: fd.pin,
        confirmPin: fd.confirmPin,
        contact: fd.contact,
        email: fd.email,
        jobTitle: clinicJobTitleForAccountType(fd.role),
        name: fd.name,
        password: fd.password,
        schedule: fd.schedule,
        registrationToken,
      },
    );
    if (owner !== state.firebase?.uid) return false;
    const createdAccountId =
      result?.account?.publicId || result?.account?.staff?.publicId || "";
    const confirmationEmailSent = result?.account?.confirmationEmailSent === true;
    const accountLabel = createdAccountId || "The account";
    const successMessage = confirmationEmailSent
      ? `${accountLabel} created successfully. A Staff Portal confirmation email was sent to ${fd.email}.`
      : `${accountLabel} created successfully, but the confirmation email could not be sent. The account can still sign in with the password and PIN set by the administrator.`;

    const formElement = document.querySelector("#staffForm");
    formElement?.reset();
    if (formElement) clearFormDraft(formElement);
    state.subview = "list";
    state.selectedId = null;
    state.formDirty = false;
    state.filter = "all";
    state.accountTypeFilter = "all";
    state.search = "";
    const refreshed = await loadFirebaseData({
      renderAfter: false,
      silent: true,
    });
    // A refresh may have started before creation. Keep the server-confirmed
    // record visible even when that otherwise successful refresh is stale.
    rememberCreatedClinicAccount(result.account, fd);
    save({ sync: false });
    if (refreshed) setSyncStatus("live", "Account saved");
    toast(
      successMessage,
      "success",
      confirmationEmailSent ? "Account created" : "Account saved",
    );
    render();
    if (state.pendingAccountVerification) state.pendingAccountVerification.busy = "";
    closeModal({ preserveDraft: false });
    showClinicAccountCreatedModal(result.account, fd);
    return true;
  } catch (createError) {
    console.warn(createError);
    if (onError) onError(createError); else toast(AlphaFirebase.friendlyError(createError), "error");
    return false;
  }
}

function rememberCreatedClinicAccount(account = {}, formData = {}) {
  const profile = account.staff || {};
  const accountId = account.publicId || profile.publicId || "";
  const userId = account.userId || profile.userId || "";
  if (!accountId || !userId) return;
  const accountType = profile.accountType || formData.role;
  const record = {
    ...profile,
    accountId,
    accountRole: account.role || (clinicAccountTypeLabel({ accountType }) === "Admin" ? "admin" : "staff"),
    accountType,
    active: account.accountStatus !== "inactive",
    contact: profile.contact ?? formData.contact ?? "",
    email: account.email || profile.email || formData.email || "",
    id: accountId,
    name: profile.name || account.fullName || formData.name || "",
    photoURL: profile.photoURL || "",
    role: profile.jobTitle || clinicJobTitleForAccountType(accountType),
    schedule: profile.schedule ?? formData.schedule ?? "",
    status: account.accountStatus === "inactive" ? "inactive" : "active",
    userId,
  };
  const existing = data.staff.find((staff) => staff.userId === userId || staff.id === accountId);
  if (existing) Object.assign(existing, record);
  else data.staff.push(record);
}

async function applyStaffFormData(
  formData,
  { selectedId = state.selectedId, emailVerified = false, oldEmail = "" } = {},
) {
  const fd = cleanStaffFormData(formData);
  const activeFormElement = document.querySelector("#staffForm");
  const found = data.staff.find((staff) => staff.id === selectedId);

  const passwordError = clinicAccountPasswordError(fd.password, fd.confirmPassword);
  if (passwordError) {
    toast(passwordError, "error");
    return;
  }

  if (!found) {
    toast("Reload the staff account before editing it.", "error");
    return;
  }

  if (didEmailChange(found.email, fd.email)) {
    toast("The sign-in email cannot be changed from account management. Reload this account's saved details.", "error");
    return;
  }

  if (found.userId === state.firebase?.uid && emailVerified) {
    await updateCurrentFirebaseEmail(fd.email, fd.name);
  }

  if (emailVerified) {
    recordEmailChangeLog({
      targetType: "staff",
      targetId: found.id,
      targetName: fd.name,
      oldEmail,
      newEmail: fd.email,
    });
  }

  if (
    !found.userId ||
    !state.firebase?.idToken ||
    !window.AlphaFirebase?.updateStaffAccount
  ) {
    toast(
      "The secure clinic account session is unavailable. Please reload and try again.",
      "error",
    );
    return;
  }

  try {
    await renewSecureDesktopSession();
    const accountType = clinicAccountTypeLabel(found);
    const result = await AlphaFirebase.updateStaffAccount(
      state.firebase.idToken,
      found.userId,
      {
        address: found.address || "",
        contact: fd.contact,
        jobTitle: clinicJobTitleForAccountType(accountType),
        name: fd.name,
        photoURL: found.photoURL || "",
        status: fd.status,
        ...(fd.password ? { password: fd.password } : {}),
      },
    );
    const savedProfile = result?.profile || {};
    Object.assign(found, {
      accountId:
        savedProfile.publicId ||
        savedProfile.accountId ||
        savedProfile.adminId ||
        savedProfile.doctorId ||
        savedProfile.nurseId ||
        savedProfile.staffId ||
        found.accountId ||
        found.id,
      address: savedProfile.address ?? found.address ?? "",
      contact: savedProfile.contact ?? fd.contact,
      email: result?.user?.email || savedProfile.email || (emailVerified ? fd.email : found.email),
      name: savedProfile.name ?? fd.name,
      photoURL: savedProfile.photoURL ?? found.photoURL ?? "",
      role: savedProfile.jobTitle ?? found.role,
      accountType: savedProfile.accountType ?? found.accountType,
      accountRole: savedProfile.role ?? found.accountRole,
      schedule: savedProfile.schedule ?? found.schedule ?? "",
      status:
        savedProfile.status === "inactive" || savedProfile.active === false
          ? "inactive"
          : fd.status,
    });
    save({ sync: false });
    setSyncStatus("live", "Account saved");
  } catch (error) {
    console.warn(error);
    toast(AlphaFirebase.friendlyError(error), "error");
    return;
  }

  if (activeFormElement) clearFormDraft(activeFormElement);
  state.subview = "list";
  state.formDirty = false;
  toast(
    emailVerified
      ? "New email verified and saved."
      : "Clinic account updated and saved.",
  );
  render();
  scheduleRealtimePoll(250);
}

function clinicAccountEditSecurityNames(section) {
  return section === "password" ? ["password", "confirmPassword"] : ["currentPin", "pin", "confirmPin"];
}
function resetClinicAccountEditConfirmation(form, section) {
  if (!form || !["password", "pin"].includes(section)) return;
  if (form.accountEditConfirmations) delete form.accountEditConfirmations[section];
  const panel = form.querySelector('[data-account-section="' + section + '"]');
  const button = panel?.querySelector("[data-account-edit-confirm]");
  if (!button) return;
  panel.dataset.confirmed = "false";
  button.innerHTML = "Confirm"; button.classList.remove("confirmed");
  button.setAttribute("aria-pressed", "false");
  button.disabled = Boolean(form.dataset.accountSaveBusy);
  button.setAttribute("aria-label", section === "password" ? "Confirm password change" : "Confirm account PIN");
  const status = panel.querySelector("[data-account-edit-status]");
  if (status) { status.textContent = ""; status.classList.remove("success", "error"); }
}
function syncClinicAccountEditSaveState(form) {
  if (!form || form.classList.contains("account-create-form")) return false;
  const account = data.staff.find(item => item.id === state.selectedId);
  const values = cleanStaffFormData(Object.fromEntries(new FormData(form)));
  const dirty = Boolean(account && (values.name !== account.name || values.contact !== account.contact ||
    ["password", "pin"].some(section => clinicAccountEditSecurityNames(section).some(name => values[name]))));
  const button = form.querySelector("[data-account-edit-save]");
  if (button) { button.disabled = Boolean(form.dataset.accountSaveBusy) || !dirty; button.setAttribute("aria-disabled", String(button.disabled)); }
  state.formDirty = dirty;
  return dirty;
}
function confirmClinicAccountEditSection(form, section) {
  if (!form?.isConnected || form.dataset.accountSaveBusy || form.classList.contains("account-create-form") || state.role !== "admin" || !["password", "pin"].includes(section)) return false;
  const account = data.staff.find(item => item.id === state.selectedId);
  if (!account?.userId || !state.firebase?.uid) return false;
  resetClinicAccountEditConfirmation(form, section);
  const values = cleanStaffFormData(Object.fromEntries(new FormData(form)));
  const error = section === "password" ? clinicAccountPasswordError(values.password, values.confirmPassword, { required: true }) :
    !/^\d{6}$/.test(values.currentPin || "") ? "Enter your current 6-digit administrator PIN." : clinicAccountCreationSectionError("pin", values);
  const panel = form.querySelector('[data-account-section="' + section + '"]'), status = panel.querySelector("[data-account-edit-status]");
  if (error) { status.textContent = error; status.classList.add("error"); toast(error, "error"); return false; }
  // Local requirement checks only. Backend PIN authorization still happens on Save.
  form.accountEditConfirmations ||= {};
  form.accountEditConfirmations[section] = { owner: state.firebase.uid, target: account.userId,
    values: clinicAccountEditSecurityNames(section).map(name => values[name]) };
  panel.dataset.confirmed = "true";
  const button = panel.querySelector("[data-account-edit-confirm]");
  button.innerHTML = '<svg class="profile-confirm-check" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="m5 12 4 4L19 6"/></svg> Verified';
  button.classList.add("confirmed"); button.setAttribute("aria-pressed", "true"); button.disabled = true;
  button.setAttribute("aria-label", (section === "password" ? "Password requirements" : "PIN requirements") + " verified. Not saved yet.");
  status.textContent = "Requirements verified. Click Save Changes to apply."; status.classList.add("success");
  syncClinicAccountEditSaveState(form);
  return true;
}
async function submitClinicAccountEditSection(form, section = "details") {
  if (section !== "details") return confirmClinicAccountEditSection(form, section);
  if (!form?.isConnected || form.dataset.accountSaveBusy || form.classList.contains("account-create-form") || state.role !== "admin") return false;
  if (!syncClinicAccountEditSaveState(form)) return false;
  const account = data.staff.find(item => item.id === state.selectedId), owner = state.firebase?.uid;
  const target = account?.userId, selected = state.selectedId, generation = state.syncGeneration || 0;
  const sameAccount = () => Boolean(owner && state.firebase?.uid === owner && state.role === "admin" && (state.syncGeneration || 0) === generation);
  const currentForm = () => sameAccount() && state.selectedId === selected && account.userId === target && form.isConnected;
  if (!target || !owner || !state.firebase?.idToken) { toast("The secure clinic account session is unavailable. Please reload and try again.", "error"); return false; }
  const values = cleanStaffFormData(Object.fromEntries(new FormData(form)));
  for (const name of ["name", "email", "contact"]) if (!form.elements.namedItem(name).reportValidity()) return false;
  if (!values.name || !validEmail(values.email) || !values.contact || didEmailChange(account.email, values.email)) {
    toast("Complete the personal details without changing the registered sign-in email.", "error"); return false;
  }
  const sections = ["pin", "password"].filter(key => clinicAccountEditSecurityNames(key).some(name => values[name]));
  for (const key of sections) {
    const checked = form.accountEditConfirmations?.[key];
    if (!checked || checked.owner !== owner || checked.target !== target || !clinicAccountEditSecurityNames(key).every((name, index) => checked.values[index] === values[name])) {
      resetClinicAccountEditConfirmation(form, key);
      toast("Confirm " + (key === "password" ? "Change Password" : "Account PIN") + " before saving.", "error");
      form.querySelector('[data-account-edit-confirm="' + key + '"]').focus({ preventScroll: true });
      return false;
    }
  }
  const controls = [...form.querySelectorAll("input,select,button")].map(control => ({ control, disabled: control.disabled }));
  const button = form.querySelector("[data-account-edit-save]"), completed = [];
  form.dataset.accountSaveBusy = "true"; form.setAttribute("aria-busy", "true");
  controls.forEach(({ control }) => { control.disabled = true; }); button.textContent = "Saving...";
  const clearSection = key => {
    for (const name of clinicAccountEditSecurityNames(key)) {
      const input = form.elements.namedItem(name); input.value = ""; input.type = "password";
      const eye = input.parentElement.querySelector("[data-toggle-password]");
      if (eye) { eye.setAttribute("aria-pressed", "false"); eye.setAttribute("aria-label", key === "pin" ? "Show PIN" : "Show password"); eye.innerHTML = desktopResetIcon("eye"); }
    }
    resetClinicAccountEditConfirmation(form, key);
    if (key === "password") updateClinicAccountPasswordRules(form);
  };
  try {
    await renewSecureDesktopSession();
    if (!currentForm()) return false;
    if (sections.includes("pin")) {
      await AlphaFirebase.resetStaffAccountPin(state.firebase.idToken, target, values.currentPin, values.pin, values.confirmPin);
      if (!sameAccount()) return false;
      completed.push("Account PIN"); clearSection("pin");
    }
    if (sections.includes("password")) {
      if (!currentForm()) return false;
      await AlphaFirebase.updateStaffAccount(state.firebase.idToken, target, { password: values.password });
      if (!sameAccount()) return false;
      completed.push("Password"); clearSection("password");
    }
    if (!currentForm()) return false;
    if (values.name !== account.name || values.contact !== account.contact) {
      const result = await AlphaFirebase.updateStaffAccount(state.firebase.idToken, target, { name: values.name, contact: values.contact });
      if (!sameAccount()) return false;
      const saved = result?.profile || {};
      account.name = saved.name ?? saved.fullName ?? values.name;
      account.contact = saved.contact ?? saved.contactNumber ?? values.contact;
      if (target === owner) Object.assign(activeProfile(), { name: account.name, contact: account.contact });
      save({ sync: false }); completed.push("Personal information");
      if (currentForm()) {
        const identity = form.querySelector(".account-edit-summary");
        if (identity?.querySelector("h3")) identity.querySelector("h3").textContent = account.name;
        if (identity?.querySelector(".avatar")) identity.querySelector(".avatar").textContent = profileInitials(account.name) || "?";
      }
    }
    if (!currentForm()) return false;
    clearFormDraft(form);
    toast("Your changes were saved."); scheduleRealtimePoll(250);
    return true;
  } catch (error) {
    if (sameAccount()) toast((completed.length ? completed.join(" and ") + " saved. Remaining changes were not saved: " : "") + AlphaFirebase.friendlyError(error), "error");
    return false;
  } finally {
    delete form.dataset.accountSaveBusy; form.removeAttribute("aria-busy");
    controls.forEach(({ control, disabled }) => { control.disabled = disabled; });
    button.textContent = "Save Changes";
    if (currentForm()) {
      for (const key of ["password", "pin"]) form.querySelector('[data-account-edit-confirm="' + key + '"]').disabled = Boolean(form.accountEditConfirmations?.[key]);
      syncClinicAccountEditSaveState(form);
      if (state.formDirty) saveFormDraft(form); else clearFormDraft(form);
    }
  }
}

function profilePasswordError(form) {
  if (!(form.newPassword || form.confirmPassword || form.currentPassword)) {
    return "";
  }
  if (!form.currentPassword || !form.newPassword || !form.confirmPassword)
    return "Complete all three password fields.";
  if (String(form.newPassword || "").length < 8)
    return "The new password must contain at least 8 characters.";
  if (!/[0-9]/.test(form.newPassword))
    return "The new password must contain at least one number.";
  if (!/[a-z]/.test(form.newPassword) || !/[A-Z]/.test(form.newPassword))
    return "The new password must contain uppercase and lowercase letters.";
  if (!/[^A-Za-z0-9]/.test(form.newPassword))
    return "The new password must contain at least one special character.";
  if (form.newPassword !== form.confirmPassword)
    return "New password and confirmation do not match.";
  return "";
}

function desktopAccountPasswordRules(password = "", confirmation = "") {
  return [...desktopResetPasswordRules(password), { id: "match", label: "Passwords match", met: Boolean(password) && password === confirmation }];
}

function updateProfilePasswordRules(formElement = document.querySelector("#profileForm")) {
  if (!formElement) return;
  const password = formElement.querySelector("#profileNewPassword")?.value || "";
  for (const rule of desktopAccountPasswordRules(password, formElement.querySelector("#profileConfirmPassword")?.value)) {
    const row = formElement.querySelector(`[data-profile-password-rule="${rule.id}"]`);
    row?.classList.toggle("met", rule.met);
    row?.setAttribute("aria-label", rule.label + (rule.met ? ": met" : ": not met"));
    const dot = row?.querySelector(".reset-rule-dot");
    if (dot) dot.textContent = rule.met ? "✓" : "";
  }
}

function updateClinicAccountPasswordRules(formElement = document.querySelector("#staffForm")) {
  if (!formElement) return;
  const password = formElement.querySelector("#clinicAccountPassword")?.value || "";
  for (const rule of desktopAccountPasswordRules(password, formElement.querySelector("#clinicAccountConfirmPassword")?.value)) {
    const row = formElement.querySelector(`[data-account-password-rule="${rule.id}"]`);
    row?.classList.toggle("met", rule.met);
    row?.setAttribute("aria-label", rule.label + (rule.met ? ": met" : ": not met"));
    const dot = row?.querySelector(".reset-rule-dot");
    if (dot) dot.textContent = rule.met ? "✓" : "";
  }
}

function clinicAccountCreationSectionError(section, values = {}) {
  if (section === "password") {
    return clinicAccountPasswordError(values.password, values.confirmPassword, { required: true });
  }
  if (section === "pin") {
    const pin = String(values.pin || "");
    const confirmation = String(values.confirmPin || "");
    if (!/^\d{6}$/.test(pin) || !/^\d{6}$/.test(confirmation)) {
      return "Create and confirm a 6-digit PIN.";
    }
    if (pin !== confirmation) return "PINs do not match.";
    return "";
  }
  return "This section cannot be confirmed.";
}

function syncClinicAccountCreationControls(formElement = document.querySelector("#staffForm")) {
  if (!formElement?.classList.contains("account-create-form")) return false;
  for (const section of ["password", "pin"]) {
    const panel = formElement.querySelector(`[data-account-section="${section}"]`);
    const button = panel?.querySelector(`[data-account-create-confirm="${section}"]`);
    const confirmed = panel?.dataset.confirmed === "true";
    if (!button) continue;
    button.disabled = confirmed;
    button.classList.toggle("confirmed", confirmed);
    button.setAttribute("aria-pressed", String(confirmed));
    button.innerHTML = confirmed
      ? '<i class="fa-solid fa-check" aria-hidden="true"></i> Confirmed'
      : "Confirm";
  }
  const ready = ["password", "pin"].every(
    (section) => formElement.querySelector(`[data-account-section="${section}"]`)?.dataset.confirmed === "true",
  );
  const submit = formElement.querySelector("[data-account-create-submit]");
  if (submit) {
    submit.disabled = !ready;
    submit.setAttribute("aria-disabled", String(!ready));
  }
  return ready;
}

function resetClinicAccountCreationConfirmation(formElement, section) {
  if (!formElement?.classList.contains("account-create-form")) return;
  const panel = formElement.querySelector(`[data-account-section="${section}"]`);
  if (!panel) return;
  panel.dataset.confirmed = "false";
  const status = panel.querySelector(`[data-account-confirm-status="${section}"]`);
  if (status) {
    status.textContent = "";
    status.classList.remove("success", "error");
  }
  syncClinicAccountCreationControls(formElement);
}

function confirmClinicAccountCreationSection(formElement, section) {
  if (!formElement?.classList.contains("account-create-form")) return false;
  const panel = formElement.querySelector(`[data-account-section="${section}"]`);
  const status = panel?.querySelector(`[data-account-confirm-status="${section}"]`);
  if (!panel || !status) return false;
  const values = Object.fromEntries(new FormData(formElement));
  const error = clinicAccountCreationSectionError(section, values);
  if (error) {
    panel.dataset.confirmed = "false";
    status.textContent = error;
    status.classList.remove("success");
    status.classList.add("error");
    syncClinicAccountCreationControls(formElement);
    toast(error, "error");
    return false;
  }
  panel.dataset.confirmed = "true";
  status.textContent = section === "password"
    ? "Password requirements are met and both passwords match."
    : "The 6-digit PINs match.";
  status.classList.remove("error");
  status.classList.add("success");
  syncClinicAccountCreationControls(formElement);
  return true;
}

function profileFormValues(formElement = document.querySelector("#profileForm")) {
  if (!formElement) return null;
  const values = Object.fromEntries(new FormData(formElement));
  values.name = String(values.name || "").trim();
  values.email = normalizeEmail(values.email);
  values.contact = String(values.contact || "").trim();
  values.address = String(values.address || "").trim();
  return values;
}

function syncProfileSaveState(formElement = document.querySelector("#profileForm")) {
  if (!formElement) return false;
  const button = formElement.querySelector("[data-profile-save]");
  // Disabled inputs are omitted by FormData; keep the saved dirty state while busy.
  if (formElement.dataset.profileBusy) {
    if (button) { button.disabled = true; button.setAttribute("aria-disabled", "true"); }
    return false;
  }
  const values = profileFormValues(formElement);
  const changed = profileSaveSignature(values) !== profileSaveSignature(activeProfile()) ||
    ["password", "pin"].some(section => profileSecurityNames(section).some(name => Boolean(values[name])));
  state.formDirty = changed;
  const unavailable = !changed || Object.keys(formElement.profileVerifications || {}).length > 0;
  if (button) { button.disabled = unavailable; button.setAttribute("aria-disabled", String(unavailable)); }
  return changed;
}

function profileSecurityNames(section) {
  return section === "password" ? ["currentPassword", "newPassword", "confirmPassword"] : ["currentPin", "pin", "confirmPin"];
}

function profileSecurityError(section, values) {
  if (section === "password") {
    return !(values.currentPassword || values.newPassword || values.confirmPassword)
      ? "Complete all three password fields." : profilePasswordError(values);
  }
  if (!/^\d{6}$/.test(values.pin || "") || values.pin !== values.confirmPin) return "Create and confirm the same 6-digit PIN.";
  if ((state.pinConfigured || values.currentPin) && !/^\d{6}$/.test(values.currentPin || "")) return "Enter your current 6-digit PIN.";
  return "";
}

function resetProfileConfirmation(formElement, section) {
  if (!formElement || !["password", "pin"].includes(section)) return;
  const panel = formElement.querySelector(`[data-profile-section="${section}"]`);
  const button = panel?.querySelector("[data-profile-action]");
  if (!panel || !button) return;
  if (formElement.profileConfirmations) delete formElement.profileConfirmations[section];
  if (formElement.profileVerifications) delete formElement.profileVerifications[section];
  panel.dataset.confirmed = "false";
  button.innerHTML = '<i class="fa-solid fa-check" aria-hidden="true"></i> Confirm';
  button.classList.remove("confirmed");
  button.removeAttribute("aria-busy");
  button.setAttribute("aria-pressed", "false");
  button.disabled = Boolean(formElement.dataset.profileBusy);
  button.setAttribute("aria-label", section === "password" ? "Confirm password change" : "Confirm account PIN");
  const status = panel.querySelector("[data-profile-confirm-status]");
  if (status) { status.textContent = ""; status.classList.remove("success", "error"); }
}

// Verify current credentials without saving the staged replacement values.
async function confirmProfileSection(formElement, section) {
  if (!formElement || formElement.dataset.profileBusy || !["password", "pin"].includes(section)) return false;
  if (formElement.profileVerifications?.[section]) return false;
  const panel = formElement.querySelector(`[data-profile-section="${section}"]`);
  const button = panel?.querySelector("[data-profile-action]");
  if (!button) return false;
  resetProfileConfirmation(formElement, section);
  const values = profileFormValues(formElement), error = profileSecurityError(section, values);
  const status = panel.querySelector("[data-profile-confirm-status]");
  if (error) {
    status.textContent = error; status.classList.add("error");
    toast(error, "error");
    return false;
  }
  const owner = state.firebase?.uid;
  const attempt = {};
  const current = () => formElement.isConnected && owner && owner === state.firebase?.uid &&
    formElement.profileVerifications?.[section] === attempt &&
    profileSecurityNames(section).every(name => profileFormValues(formElement)[name] === values[name]);
  if (!owner || !state.firebase?.idToken) { toast("Please sign in again to verify your credentials.", "error"); return false; }
  formElement.profileVerifications ||= {};
  formElement.profileVerifications[section] = attempt;
  button.textContent = "Checking...";
  button.disabled = true;
  button.setAttribute("aria-busy", "true");
  syncProfileSaveState(formElement);
  try {
    await ensureFirebaseSession();
    if (!current()) return false;
    const result = section === "password"
      ? await AlphaFirebase.verifyStaffPassword(normalizeEmail(state.firebase.email || activeProfile().email), values.currentPassword, owner)
      : await AlphaFirebase.verifyStaffPin(state.firebase.idToken, values.currentPin);
    if (!current()) return false;
    if (result?.verified !== true) throw new Error("Your credentials could not be verified. Please try again.");
  } catch (cause) {
    if (current()) {
      resetProfileConfirmation(formElement, section);
      const message = section === "password" && /Invalid credentials|INVALID_PASSWORD|INVALID_LOGIN_CREDENTIALS/i.test(cause.message || "")
        ? "Incorrect current password. Please try again." : AlphaFirebase.friendlyError(cause);
      status.textContent = message; status.classList.add("error");
      toast(message, "error");
    }
    return false;
  } finally {
    if (formElement.profileVerifications?.[section] === attempt) {
      delete formElement.profileVerifications[section];
      button.removeAttribute("aria-busy");
      button.textContent = "Confirm";
      button.disabled = Boolean(formElement.dataset.profileBusy);
    }
    if (formElement.isConnected && owner === state.firebase?.uid) syncProfileSaveState(formElement);
  }
  if (!formElement.isConnected || owner !== state.firebase?.uid || !profileSecurityNames(section).every(name => profileFormValues(formElement)[name] === values[name])) return false;
  // Confirmation stays only in this form's memory, never in browser storage.
  formElement.profileConfirmations ||= {};
  formElement.profileConfirmations[section] = { owner: state.firebase?.uid, values: profileSecurityNames(section).map(name => values[name]) };
  panel.dataset.confirmed = "true";
  button.innerHTML = '<svg class="profile-confirm-check" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="m5 12 4 4L19 6"/></svg> Verified';
  button.classList.add("confirmed");
  button.setAttribute("aria-pressed", "true");
  button.disabled = true;
  button.setAttribute("aria-label", (section === "password" ? "Current password" : "Account PIN") + " verified. Not saved yet.");
  status.textContent = "Verified. Click Save Changes to apply.";
  status.classList.add("success");
  syncProfileSaveState(formElement);
  return true;
}

function cancelProfileChanges(formElement) {
  if (!formElement || formElement.dataset.profileBusy) return false;
  clearTimeout(formDraftSaveTimer);
  clearTimeout(profileAutoSaveTimer); profileAutoSaveTimer = null;
  clearFormDraft(formElement);
  const profile = activeProfile();
  for (const name of ["name", "email", "contact", "address"]) formElement.elements.namedItem(name).value = profile[name] || "";
  for (const section of ["password", "pin"]) {
    for (const name of profileSecurityNames(section)) formElement.elements.namedItem(name).value = "";
    resetProfileConfirmation(formElement, section);
  }
  for (const button of formElement.querySelectorAll("[data-toggle-password]")) {
    button.closest(".input-wrap").querySelector("input").type = "password";
    button.setAttribute("aria-pressed", "false");
    button.setAttribute("aria-label", `Show ${button.dataset.toggleLabel || "password"}`);
    button.innerHTML = desktopResetIcon("eye");
  }
  updateProfilePasswordRules(formElement);
  syncProfileSaveState(formElement);
  return true;
}

async function submitProfileChanges(formElement) {
  if (!formElement || formElement.dataset.profileBusy) return false;
  if (Object.keys(formElement.profileVerifications || {}).length) return false;
  if (!syncProfileSaveState(formElement)) return false;
  const values = profileFormValues(formElement), profile = activeProfile();
  const owner = state.firebase?.uid;
  const sameAccount = () => Boolean(owner && state.firebase?.uid === owner);
  const currentForm = () => sameAccount() && formElement.isConnected;
  if (!owner || !state.firebase?.idToken) {
    toast("Your secure profile session is unavailable. Please sign in again.", "error");
    return false;
  }
  for (const name of ["name", "email", "contact", "address"]) {
    if (!formElement.elements.namedItem(name).reportValidity()) return false;
  }
  if (!profileValuesAreComplete(values)) { toast("Please complete your profile information.", "error"); return false; }
  if (didEmailChange(profile.email, values.email)) {
    toast("The sign-in email stays linked to this registered account. Reload your saved profile before continuing.", "error");
    return false;
  }
  const securitySections = ["pin", "password"].filter(section => profileSecurityNames(section).some(name => values[name]));
  for (const section of securitySections) {
    const error = profileSecurityError(section, values);
    if (error) { toast(error, "error"); return false; }
    const confirmed = formElement.profileConfirmations?.[section];
    if (!confirmed || confirmed.owner !== owner || !profileSecurityNames(section).every((name, index) => confirmed.values[index] === values[name])) {
      resetProfileConfirmation(formElement, section);
      toast(`Confirm ${section === "password" ? "Change Password" : "Account PIN"} before saving.`, "error");
      formElement.querySelector(`[data-profile-action="${section}"]`).focus({ preventScroll: true });
      return false;
    }
  }
  const button = formElement.querySelector("[data-profile-save]");
  const controls = [...formElement.querySelectorAll("input, button")].map(control => ({ control, disabled: control.disabled }));
  const completed = [];
  formElement.dataset.profileBusy = "true";
  formElement.setAttribute("aria-busy", "true");
  for (const { control } of controls) control.disabled = true;
  syncProfileSaveState(formElement);
  button.textContent = "Saving...";
  clearTimeout(profileAutoSaveTimer); profileAutoSaveTimer = null;
  clearTimeout(formDraftSaveTimer);
  try {
    await ensureFirebaseSession();
    if (!currentForm()) return false;
    if (securitySections.includes("pin")) {
      const status = await AlphaFirebase.startStaffTwoFactor(state.firebase.idToken);
      if (!currentForm()) return false;
      if (status.configured && !/^\d{6}$/.test(values.currentPin || "")) throw new Error("Enter your current 6-digit PIN.");
      if (status.configured) await AlphaFirebase.changeStaffPin(state.firebase.idToken, values.currentPin, values.pin, values.confirmPin);
      else await AlphaFirebase.createStaffPin(state.firebase.idToken, values.pin, values.confirmPin);
      if (!sameAccount()) return false;
      state.pinConfigured = true;
      completed.push("Account PIN");
      for (const name of profileSecurityNames("pin")) formElement.elements.namedItem(name).value = "";
      resetProfileConfirmation(formElement, "pin");
    }
    if (securitySections.includes("password")) {
      if (!currentForm()) return false;
      const secureSession = await AlphaFirebase.changePassword(normalizeEmail(state.firebase.email || profile.email), values.currentPassword, values.newPassword, state.firebase.idToken, currentDesktopSession());
      if (!sameAccount()) return false;
      persistFirebaseSession({ ...state.firebase, ...secureSession, desktopTwoFactor: true, expiresAt: Date.now() + secureSession.expiresIn * 1000 });
      startRealtimeSync();
      completed.push("Password");
      for (const name of profileSecurityNames("password")) formElement.elements.namedItem(name).value = "";
      resetProfileConfirmation(formElement, "password");
      updateProfilePasswordRules(formElement);
    }
    if (!currentForm()) return false;
    if (profileSaveSignature(values) !== profileSaveSignature(activeProfile())) {
      const saved = await applyProfileFormData({ name: values.name, email: values.email, contact: values.contact, address: values.address }, { allowPasswordChange: false, commitForm: false, renderAfter: false, notify: false, silent: true });
      if (!currentForm()) return false;
      if (!saved) throw new Error("Personal information could not be saved. Please try again.");
      completed.push("Personal information");
    }
    const savedProfile = activeProfile(), user = currentUser();
    const name = document.querySelector(".profile-inline-identity h3");
    if (name) name.textContent = savedProfile.name;
    const avatar = document.querySelector(".profile-inline-identity .avatar");
    if (avatar) {
      const image = avatar.querySelector('[data-profile-photo]');
      if (image) { image.alt = `${savedProfile.name || 'Account'} profile photo`; image.dataset.fallback = profileInitials(savedProfile.name) || '?'; }
      else avatar.textContent = profileInitials(savedProfile.name) || "?";
      avatar.setAttribute("aria-label", `${savedProfile.name || "Account"} ${image ? 'profile photo' : 'initials'}`);
    }
    const headerName = document.querySelector(".profile-meta strong"), headerAvatar = document.querySelector(".topbar-profile .avatar");
    if (headerName) headerName.textContent = user.shortName;
    if (headerAvatar && !headerAvatar.querySelector('[data-profile-photo]')) headerAvatar.textContent = user.initials;
    clearFormDraft(formElement);
    toast(completed.length ? "Your changes were saved." : "No changes to save.");
    return true;
  } catch (cause) {
    if (sameAccount()) {
      for (const section of securitySections) {
        if (!completed.includes(section === "pin" ? "Account PIN" : "Password")) resetProfileConfirmation(formElement, section);
      }
      const prefix = completed.length ? `${completed.join(" and ")} saved. Remaining changes were not saved: ` : "";
      toast(prefix + AlphaFirebase.friendlyError(cause), "error");
    }
    return false;
  } finally {
    delete formElement.dataset.profileBusy;
    formElement.removeAttribute("aria-busy");
    for (const { control, disabled } of controls) control.disabled = disabled;
    button.innerHTML = '<i class="fa-solid fa-floppy-disk" aria-hidden="true"></i> Save Changes';
    if (currentForm()) {
      for (const section of ["password", "pin"]) {
        const action = formElement.querySelector(`[data-profile-action="${section}"]`);
        action.disabled = Boolean(formElement.profileConfirmations?.[section]);
      }
      const latest = profileFormValues(formElement);
      const personalDirty = profileSaveSignature(latest) !== profileSaveSignature(activeProfile());
      syncProfileSaveState(formElement);
      if (personalDirty) saveFormDraft(formElement); else clearFormDraft(formElement);
    }
  }
}

function refreshProfileInPlace(pageChanged) {
  const form = document.querySelector("#profileForm");
  if (pageChanged || state.screen !== "app" || state.page !== "access" || !form ||
      form.dataset.profileOwner !== state.firebase?.uid || form.dataset.profileRole !== state.role) return false;
  if (profilePhotoSource(activeProfile().photo) !== (form.querySelector('[data-profile-photo]')?.getAttribute('src') || '')) return false;
  if (!state.formDirty && !form.dataset.profileBusy && !Object.keys(form.profileVerifications || {}).length) {
    const profile = activeProfile();
    for (const name of ["name", "email", "contact", "address"]) form.elements.namedItem(name).value = profile[name] || "";
    form.querySelector(".profile-inline-identity h3").textContent = profile.name;
    const avatar = form.querySelector(".profile-inline-identity .avatar");
    const image = avatar.querySelector('[data-profile-photo]');
    if (image) { image.alt = `${profile.name || 'Account'} profile photo`; image.dataset.fallback = profileInitials(profile.name) || '?'; }
    else avatar.textContent = profileInitials(profile.name) || "?";
    avatar.setAttribute("aria-label", `${profile.name || "Account"} ${image ? 'profile photo' : 'initials'}`);
    const user = currentUser();
    const headerName = document.querySelector(".profile-meta strong"), headerAvatar = document.querySelector(".topbar-profile .avatar");
    if (headerName) headerName.textContent = user.shortName;
    if (headerAvatar && !headerAvatar.querySelector('[data-profile-photo]')) headerAvatar.textContent = user.initials;
    syncProfileSaveState(form);
  }
  syncWorkspaceHeading();
  syncNotificationBadge();
  syncThemeControls();
  syncLogoImages();
  clearRenderedScreenTransition();
  return true;
}

function profileSaveSignature(values, photo = activeProfile().photo) {
  if (!values) return "";
  return JSON.stringify({
    address: String(values.address || "").trim(),
    contact: String(values.contact || "").trim(),
    email: normalizeEmail(values.email),
    name: String(values.name || "").trim(),
    photo: String(photo || ""),
  });
}

function profileValuesAreComplete(values) {
  return Boolean(
    values?.name &&
      validEmail(values.email) &&
      values.contact &&
      values.address,
  );
}

function loadProfileImage(source) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.addEventListener("load", () => resolve(image), { once: true });
    image.addEventListener(
      "error",
      () => reject(new Error("The selected image could not be opened.")),
      { once: true },
    );
    image.src = source;
  });
}

function readProfilePhoto(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.addEventListener(
      "load",
      () => {
        const result = String(reader.result || "");
        if (!result.startsWith("data:image/")) {
          reject(new Error("The selected image could not be opened."));
          return;
        }
        resolve(result);
      },
      { once: true },
    );
    reader.addEventListener(
      "error",
      () => reject(new Error("The selected image could not be read.")),
      { once: true },
    );
    reader.readAsDataURL(file);
  });
}

async function compressProfilePhoto(file, { crop = false, isCurrent = () => true } = {}) {
  const supportedTypes = new Set(["image/jpeg", "image/png", "image/webp"]);
  if (!supportedTypes.has(file.type)) {
    throw new Error("Choose a JPEG, PNG, or WebP profile photo.");
  }
  if (file.size > PROFILE_PHOTO_MAX_SOURCE_BYTES) {
    throw new Error("Choose a profile photo smaller than 8 MB.");
  }

  const source = await readProfilePhoto(file);
  const image = await loadProfileImage(source);
  if (!isCurrent()) return '';
  if (!image.naturalWidth || !image.naturalHeight || image.naturalWidth * image.naturalHeight > 40000000) throw new Error('Choose a profile photo with no more than 40 megapixels.');
  let cropArea = null;
  if (crop) {
    if (!window.AlphaProfilePhotoCrop) throw new Error('The photo crop tool is unavailable. Restart the desktop app and try again.');
    cropArea = await window.AlphaProfilePhotoCrop.open(image, { isCurrent });
    if (!cropArea || !isCurrent()) return '';
  }
  const attempts = [
    [PROFILE_PHOTO_MAX_DIMENSION, 0.82],
    [224, 0.72],
    [192, 0.64],
    [160, 0.56],
  ];

  for (const [maxDimension, quality] of attempts) {
    const scale = Math.min(
      1,
      maxDimension / (cropArea ? cropArea.size : Math.max(image.naturalWidth, image.naturalHeight)),
    );
    const width = Math.max(1, Math.round((cropArea ? cropArea.size : image.naturalWidth) * scale));
    const height = Math.max(1, Math.round((cropArea ? cropArea.size : image.naturalHeight) * scale));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d", { alpha: false });
    if (!context) throw new Error("The profile photo could not be prepared.");
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, width, height);
    if (cropArea) context.drawImage(image, cropArea.x, cropArea.y, cropArea.size, cropArea.size, 0, 0, width, height);
    else context.drawImage(image, 0, 0, width, height);
    const result = canvas.toDataURL("image/jpeg", quality);
    if (result.length <= PROFILE_PHOTO_MAX_DATA_URL_LENGTH) return result;
  }

  throw new Error("The profile photo is still too large after compression.");
}

function queueProfileUpdate(task) {
  const update = profileUpdateQueue.catch(() => undefined).then(task);
  profileUpdateQueue = update.catch(() => undefined);
  return update;
}

async function applyProfileFormData(
  form,
  {
    allowPasswordChange = true,
    commitForm = true,
    emailVerified = false,
    notify = true,
    oldEmail = "",
    renderAfter = true,
    silent = false,
  } = {},
) {
  const profile = activeProfile();
  const activeFormElement = document.querySelector("#profileForm");
  const profileOwner = state.firebase?.uid, profileGeneration = state.syncGeneration || 0;
  const profileSessionCurrent = () => state.firebase?.uid === profileOwner && (state.syncGeneration || 0) === profileGeneration;
  const next = {
    name: String(form.name || "").trim(),
    email: normalizeEmail(form.email),
    contact: String(form.contact || "").trim(),
    address: String(form.address || "").trim(),
  };

  if (!profileValuesAreComplete(next)) {
    if (!silent) toast("Please complete your profile information.", "error");
    return false;
  }

  if (didEmailChange(state.firebase?.email || profile.email, next.email)) {
    if (!silent) toast("The sign-in email stays linked to this registered account. Reload your saved profile before continuing.", "error");
    return false;
  }

  const passwordValidationError = allowPasswordChange
    ? String(form.passwordWarning || "")
    : "";
  const passwordChanged =
    allowPasswordChange &&
    !passwordValidationError &&
    Boolean(
      form.currentPassword &&
        form.newPassword &&
        form.confirmPassword,
    );

  if (!window.AlphaFirebase?.updateOwnProfile || !state.firebase?.idToken) {
    if (!silent) {
      toast(
        "Your secure profile session is unavailable. Please sign in again.",
        "error",
      );
    }
    return false;
  }

  let savedProfile;
  try {
    const photo = String(profile.photo || "");
    const result = await queueProfileUpdate(async () => {
      if (!profileSessionCurrent()) throw new Error('The signed-in account changed. Reopen My Profile.');
      await ensureFirebaseSession();
      if (!profileSessionCurrent()) throw new Error('The signed-in account changed. Reopen My Profile.');
      return AlphaFirebase.updateOwnProfile(state.firebase.idToken, {
        address: next.address,
        contact: next.contact,
        name: next.name,
        photoURL: photo,
        ...(profile.schedule !== undefined
          ? { schedule: profile.schedule }
          : {}),
      });
    });
    if (!profileSessionCurrent()) return false;
    savedProfile = result?.profile || {};
  } catch (error) {
    if (!profileSessionCurrent()) return false;
    console.warn(error);
    if (!silent) toast(AlphaFirebase.friendlyError(error), "error");
    return false;
  }

  let passwordUpdateError = passwordValidationError;
  if (passwordChanged) {
    try {
      await ensureFirebaseSession();
      const secureSession = await AlphaFirebase.changePassword(
        next.email,
        form.currentPassword,
        form.newPassword,
        state.firebase.idToken,
        currentDesktopSession(),
      );
      persistFirebaseSession({
        ...state.firebase,
        ...secureSession,
        desktopTwoFactor: true,
        expiresAt: Date.now() + secureSession.expiresIn * 1000,
      });
      startRealtimeSync();
    } catch (error) {
      console.warn(error);
      passwordUpdateError = AlphaFirebase.friendlyError(error);
    }
  }

  clearTimeout(remoteSaveTimer);
  Object.assign(profile, next, {
    accountId:
      savedProfile.publicId ||
      savedProfile.accountId ||
      savedProfile.adminId ||
      savedProfile.doctorId ||
      savedProfile.nurseId ||
      savedProfile.staffId ||
      profile.accountId,
    accountType: savedProfile.accountType || profile.accountType,
    accountRole: savedProfile.role || profile.accountRole || state.role,
    address: savedProfile.address ?? next.address,
    contact: savedProfile.contact ?? next.contact,
    email: savedProfile.email || state.firebase?.email || profile.email,
    jobTitle: savedProfile.jobTitle ?? profile.jobTitle,
    name: savedProfile.name ?? next.name,
    photo: savedProfile.photoURL ?? profile.photo,
    schedule: savedProfile.schedule ?? profile.schedule,
  });

  const staffProfile = data.staff.find(
    (staff) => staff.userId === state.firebase?.uid,
  );
  if (staffProfile) {
    Object.assign(staffProfile, {
      accountType: profile.accountType,
      name: profile.name,
      email: profile.email,
      contact: profile.contact,
      address: profile.address,
      photoURL: profile.photo,
      role: profile.jobTitle,
      schedule: profile.schedule,
    });
  }

  if (state.firebase) {
    state.firebase.name = next.name;
    state.firebase.email = next.email;
    persistFirebaseSession(state.firebase);
  }

  if (emailVerified) {
    recordEmailChangeLog({
      targetType: state.role,
      targetId: state.firebase?.linkedId || state.firebase?.uid,
      targetName: next.name,
      oldEmail,
      newEmail: next.email,
    });
  }

  save({ sync: false });
  setSyncStatus("live", "Profile saved");
  if (commitForm) {
    if (activeFormElement) clearFormDraft(activeFormElement);
    state.formDirty = false;
  }
  lastProfileAutoSaveSignature = profileSaveSignature(next, profile.photo);
  if (notify) {
    toast(
      passwordUpdateError
        ? `Profile information saved. Password was not changed: ${passwordUpdateError}`
        : emailVerified
          ? passwordChanged
            ? "New email, profile, and password saved."
            : "New email verified and saved."
          : passwordChanged
            ? "Profile and password updated."
            : "Profile information updated.",
    );
  }
  if (renderAfter) render();
  scheduleRealtimePoll(250);
  return true;
}

async function autoSaveProfileForm(formElement) {
  // Manual-save profile forms must never be committed by an old queued timer.
  if (formElement?.dataset.saveMode === "manual") return;
  if (state.screen === "pin-lock") return;
  clearTimeout(profileAutoSaveTimer);
  profileAutoSaveTimer = null;

  const activeFormElement = document.querySelector("#profileForm");
  if (!activeFormElement || activeFormElement !== formElement) return;
  if (activeFormElement.dataset.profileBusy) return;
  const values = profileFormValues(activeFormElement);
  const profile = activeProfile();
  const emailChanged = didEmailChange(profile.email, values.email);
  const valuesToSave = emailChanged
    ? { ...values, email: profile.email }
    : values;
  const hasPasswordInput = ["currentPassword", "newPassword", "confirmPassword", "currentPin", "pin", "confirmPin"].some(name => values[name]);

  if (!profileValuesAreComplete(valuesToSave) || hasPasswordInput) {
    return;
  }

  const signature = profileSaveSignature(valuesToSave);
  if (signature === lastProfileAutoSaveSignature) {
    if (emailChanged) {
      saveFormDraft(activeFormElement);
      state.formDirty = true;
      setSyncStatus("live", "Profile saved; email verification pending");
    } else {
      clearFormDraft(activeFormElement);
      state.formDirty = false;
    }
    return;
  }

  if (profileAutoSaveInFlight) {
    profileAutoSaveQueued = true;
    return;
  }

  profileAutoSaveInFlight = true;
  profileAutoSaveQueued = false;
  setSyncStatus("saving", "Saving profile");
  let saved = false;
  try {
    saved = await applyProfileFormData(valuesToSave, {
      allowPasswordChange: false,
      commitForm: false,
      notify: false,
      renderAfter: false,
      silent: true,
    });
  } catch (error) {
    console.warn("Profile autosave failed.", error);
  } finally {
    profileAutoSaveInFlight = false;
  }

  const latestForm = document.querySelector("#profileForm");
  const latestValues = profileFormValues(latestForm);
  const latestProfile = activeProfile();
  const latestEmailChanged = Boolean(
    latestValues && didEmailChange(latestProfile.email, latestValues.email),
  );
  const latestValuesToSave = latestEmailChanged
    ? { ...latestValues, email: latestProfile.email }
    : latestValues;
  const latestSignature = profileSaveSignature(latestValuesToSave);
  if (saved && latestSignature === signature) {
    if (latestEmailChanged) {
      saveFormDraft(latestForm);
      state.formDirty = true;
      setSyncStatus("live", "Profile saved; email verification pending");
    } else {
      clearFormDraft(latestForm);
      state.formDirty = false;
      setSyncStatus("live", "Profile saved");
    }
    profileAutoSaveErrorShown = false;
  } else if (saved) {
    profileAutoSaveQueued = true;
  } else {
    setSyncStatus("error", "Profile save failed");
    if (!profileAutoSaveErrorShown) {
      profileAutoSaveErrorShown = true;
      toast(
        "Profile changes are kept safely and will retry when you edit again.",
        "error",
        "Profile not saved",
      );
    }
  }

  if (profileAutoSaveQueued && latestForm) {
    profileAutoSaveQueued = false;
    profileAutoSaveTimer = setTimeout(
      () => autoSaveProfileForm(latestForm),
      120,
    );
  }
}

function scheduleProfileAutoSave(formElement) {
  clearTimeout(profileAutoSaveTimer);
  if (formElement?.dataset.saveMode === "manual") return;
  profileAutoSaveTimer = setTimeout(
    () => autoSaveProfileForm(formElement),
    PROFILE_AUTO_SAVE_DELAY_MS,
  );
}

async function saveProfileFieldsBeforeEmailChange(
  form,
  profile = activeProfile(),
) {
  const formElement = document.querySelector("#profileForm");
  const saved = await applyProfileFormData(
    {
      ...form,
      confirmPassword: "",
      currentPassword: "",
      email: profile.email,
      newPassword: "",
      passwordWarning: "",
    },
    {
      allowPasswordChange: false,
      commitForm: false,
      notify: false,
      renderAfter: false,
    },
  );

  if (saved && formElement) {
    saveFormDraft(formElement);
    state.formDirty = true;
  }
  return saved;
}

async function saveProfilePhoto(photo, successMessage) {
  clearTimeout(profileAutoSaveTimer);
  profileAutoSaveTimer = null;
  const formElement = document.querySelector("#profileForm");
  const values = profileFormValues(formElement);
  const profile = activeProfile();
  const photoOwner = state.firebase?.uid, photoGeneration = state.syncGeneration || 0;
  const photoSessionCurrent = () => state.firebase?.uid === photoOwner && (state.syncGeneration || 0) === photoGeneration;
  const emailChanged = Boolean(
    values && didEmailChange(profile.email, values.email),
  );
  const valuesToSave = emailChanged
    ? { ...values, email: profile.email }
    : values;

  if (!valuesToSave || !profileValuesAreComplete(valuesToSave)) {
    toast(
      "Complete your profile information before changing the photo.",
      "error",
      "Photo not saved",
    );
    return false;
  }
  if (values.currentPassword || values.newPassword || values.confirmPassword || values.currentPin || values.pin || values.confirmPin) {
    toast(
      "Save or cancel your security changes before changing the photo.",
      "error",
      "Photo not saved",
    );
    return false;
  }

  const previousPhoto = profile.photo;
  if (['name', 'email', 'contact', 'address'].some(field => String(valuesToSave[field] || '').trim() !== String(profile[field] || '').trim())) {
    toast('Save or cancel your profile changes before changing the photo.', 'error', 'Photo not saved');
    return false;
  }
  profile.photo = String(photo || "");
  setSyncStatus("saving", "Saving profile photo");
  const saved = await applyProfileFormData(valuesToSave, {
    allowPasswordChange: false,
    commitForm: false,
    notify: false,
    renderAfter: false,
  });
  if (!photoSessionCurrent()) { profile.photo = previousPhoto; return false; }
  if (!saved) {
    profile.photo = previousPhoto;
    if (emailChanged && formElement) saveFormDraft(formElement);
    setSyncStatus("error", "Photo save failed");
    render();
    return false;
  }

  if (emailChanged) {
    saveFormDraft(formElement);
    state.formDirty = true;
  } else {
    clearFormDraft(formElement);
    state.formDirty = false;
  }
  profileAutoSaveErrorShown = false;
  setSyncStatus("live", "Profile photo saved");
  toast(successMessage);
  render();
  return true;
}

function profilePhotoSource(value) {
  return typeof value === 'string' && value.length <= 175000 && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(value) ? value : '';
}

async function changeProfilePhoto(file, input) {
  const uid = state.firebase?.uid, generation = state.syncGeneration || 0;
  if (!uid || !file || state.profilePhotoOperation?.uid === uid) return;
  const previousSync = { status: state.syncStatus || 'offline', message: state.syncMessage || '' };
  const operation = { uid, label: 'Preparing photo...' }; state.profilePhotoOperation = operation;
  const current = () => state.profilePhotoOperation === operation && state.firebase?.uid === uid && (state.syncGeneration || 0) === generation && state.screen === 'app' && state.page === 'access';
  const controls = () => document.querySelectorAll('[data-change-photo], [data-remove-photo], #profilePhotoInput');
  const showProgress = (label) => {
    operation.label = label;
    document.querySelector('[data-change-photo]')?.setAttribute('aria-busy', 'true');
    const text = document.querySelector('[data-profile-photo-button-label]');
    if (text) text.textContent = label;
  };
  controls().forEach(control => { control.disabled = true; });
  showProgress(operation.label);
  try {
    setSyncStatus('saving', 'Preparing profile photo');
    const photo = await compressProfilePhoto(file, { crop: true, isCurrent: current });
    if (!current()) return;
    if (!photo) { if (state.syncMessage === 'Preparing profile photo') setSyncStatus(previousSync.status, previousSync.message); return; }
    if (!profilePhotoSource(photo)) throw new Error('The profile photo could not be prepared safely. Choose another image.');
    showProgress('Saving photo...');
    const saved = await saveProfilePhoto(photo, 'Profile photo saved.');
    if (!saved && current()) setSyncStatus('error', 'Profile photo not saved');
  } catch (error) {
    if (current()) { setSyncStatus('error', 'Photo save failed'); toast(error.message || 'The profile photo could not be saved.', 'error'); }
  } finally {
    if (input) input.value = '';
    if (state.profilePhotoOperation === operation) {
      delete state.profilePhotoOperation;
      if (state.firebase?.uid === uid && (state.syncGeneration || 0) === generation) {
        controls().forEach(control => { control.disabled = false; });
        document.querySelector('[data-change-photo]')?.removeAttribute('aria-busy');
        const label = document.querySelector('[data-profile-photo-button-label]');
        if (label) label.textContent = profilePhotoSource(activeProfile().photo) ? 'Change Profile Photo' : 'Add Profile Photo';
        if (state.screen === 'app' && state.page === 'access' && document.activeElement === document.body) document.querySelector('[data-change-photo]')?.focus({ preventScroll: true });
      }
    }
  }
}

async function saveDirtyProfileBeforeLogout() {
  const profileForm = document.querySelector("#profileForm");
  if (profileForm?.dataset.saveMode === "manual") {
    if (profileForm.dataset.profileBusy) { toast("Please wait for Save Changes to finish before logging out.", "error"); return false; }
    return cancelProfileChanges(profileForm);
  }
  if (!state.formDirty || !profileForm) return true;

  const form = Object.fromEntries(new FormData(profileForm));
  const profile = activeProfile();
  const passwordError = profilePasswordError(form);
  if (passwordError) {
    form.passwordWarning = passwordError;
    form.currentPassword = "";
    form.newPassword = "";
    form.confirmPassword = "";
  }
  form.email = normalizeEmail(form.email);

  if (didEmailChange(profile.email, form.email)) {
    toast("The sign-in email stays linked to this registered account. Reload your saved profile before continuing.", "error");
    return false;
  }

  const saved = await applyProfileFormData(form, { allowPasswordChange: false });
  if (!saved) {
    saveFormDraft(profileForm);
    toast(
      "Your profile could not sync yet, so the unfinished changes were kept as a draft.",
      "error",
      "Profile not saved",
    );
    return false;
  }
  return true;
}

async function applyVerifiedEmailChange(pending) {
  if (!pending) return;
  if (pending.context === "staffForm") {
    await applyStaffFormData(pending.formData, {
      selectedId: pending.selectedId,
      emailVerified: true,
      oldEmail: pending.oldEmail,
    });
    return;
  }
  if (pending.context === "profileForm") {
    await applyProfileFormData(pending.formData, {
      emailVerified: true,
      oldEmail: pending.oldEmail,
    });
  }
}

function activeProfile() {
  if (state.role === "admin") {
    data.adminProfile ||= structuredClone(cleanDefaults.adminProfile);
    return data.adminProfile;
  }
  data.profile ||= structuredClone(cleanDefaults.profile);
  return data.profile;
}

function profileInitials(name = "") {
  const parts = String(name || "").trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "";
  const names = parts.length > 1 ? [parts[0], parts.at(-1)] : parts;
  return names.map((part) => Array.from(part)[0]).join("").toUpperCase();
}

function currentUser() {
  const profile = activeProfile();
  const fallback = state.role === "admin" ? "Administrator" : "Clinic staff";
  const name = state.firebase?.name || profile.name || state.firebase?.email || fallback;
  return {
    name,
    shortName: name.split(" ")[0] || fallback,
    initials: profileInitials(name) || (state.role === "admin" ? "AD" : "CS"),
    subtitle: state.role === "admin"
      ? "Administrator"
      : clinicJobTitleForAccountType(clinicAccountTypeLabel(profile)),
  };
}

function welcomeUserName() {
  const user = currentUser();
  return user.shortName || user.name;
}

function unreadNotifications() {
  return visibleNotifications().filter((notice) => !notice.read).length;
}

function maskEmail(email = "") {
  const [name = "", domain = ""] = String(email).split("@");
  if (!name || !domain) return "Email unavailable";
  const visible = name.slice(0, 1);
  return `${visible}${"•".repeat(Math.max(4, Math.min(8, name.length - 1)))}@${domain}`;
}

function notificationStorageId(notice = {}) {
  return String(
    notice.id ||
      `${notice.type || "notice"}-${notice.createdAt || ""}-${notice.title || ""}-${notice.message || ""}`,
  ).trim();
}

function notificationTimestampMs(notice = {}) {
  const raw =
    notice.createdAt ||
    notice.timestamp ||
    notice.dateTime ||
    notice.date ||
    0;
  let value = raw;
  if (typeof raw?.toMillis === "function") value = raw.toMillis();
  else if (typeof raw?.seconds === "number") value = raw.seconds * 1000;
  else if (typeof raw?._seconds === "number") value = raw._seconds * 1000;
  const parsed = typeof value === "number" ? value : Date.parse(String(value || ""));
  return Number.isFinite(parsed) && !Number.isNaN(new Date(parsed).getTime()) ? parsed : 0;
}

function notificationTimeLabel(notice = {}) {
  const timestamp = notificationTimestampMs(notice);
  if (!timestamp) return "Time unavailable";
  const diffMs = Date.now() - timestamp;
  const minute = 60 * 1000;
  const hour = 60 * minute;
  const dateTime = new Intl.DateTimeFormat("en-PH", {
    timeZone: "Asia/Manila", month: "short", day: "numeric", year: "numeric",
    hour: "numeric", minute: "2-digit", hour12: true,
  }).format(timestamp);
  if (diffMs >= 0 && diffMs < minute) return `Just now · ${dateTime}`;
  if (diffMs >= minute && diffMs < hour) return `${Math.floor(diffMs / minute)} min ago · ${dateTime}`;
  return dateTime;
}

function notificationRelativeTimeLabel(notice = {}) {
  const timestamp = notificationTimestampMs(notice);
  if (!timestamp) return "Time unavailable";
  const minutes = Math.max(0, Math.floor((Date.now() - timestamp) / 60000));
  if (minutes < 1) return "Now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Intl.DateTimeFormat("en-PH", {
    timeZone: "Asia/Manila", month: "short", day: "numeric",
  }).format(timestamp);
}

function notificationBadgeMarkup(unread) {
  return unread > 0
    ? `<span class="notification-badge" aria-hidden="true">${unread > 99 ? "99+" : unread}</span>`
    : "";
}

function notificationButtonMarkup() {
  const unread = unreadNotifications();
  const label = unread ? `Notifications, ${unread} unread` : "Open notifications";
  return `<button class="notification-btn has-tooltip ${unread ? "has-unread" : ""}" data-notifications data-tooltip="Notifications" aria-label="${label}"><i class="fa-regular fa-bell" aria-hidden="true"></i>${notificationBadgeMarkup(unread)}</button>`;
}

function relatedAppointmentForNotification(notice = {}) {
  const referenceId = String(
    notice.referenceId || notice.refId || notice.appointmentId || "",
  );
  if (!referenceId) return null;
  return (
    data.appointments.find((appointment) =>
      [
        appointment.id,
        appointment.recordKey,
        appointment.appointmentId,
        appointment.referenceNo,
        appointment.referenceNumber,
        appointment.appointmentNumber,
        appointment.ref,
      ]
        .filter(Boolean)
        .map(String)
        .includes(referenceId),
    ) || null
  );
}

function notificationSourceMeta(notice = {}) {
  const appointment = relatedAppointmentForNotification(notice);
  const text = `${notice.title || ""} ${notice.message || ""}`.toLowerCase();
  const source = String(
    appointment?.booking_source ||
      appointment?.bookingSource ||
      appointment?.source ||
      notice.source ||
      "",
  ).toLowerCase();

  if (source === "website" || text.includes("website")) {
    return { className: "website", icon: "fa-globe", label: "Website" };
  }
  if (source === "mobile" || text.includes("mobile app")) {
    return { className: "mobile", icon: "fa-mobile-screen-button", label: "Mobile App" };
  }
  if (source === "walk_in" || source === "walk-in") {
    return { className: "walkin", icon: "fa-hospital-user", label: "Walk-in" };
  }
  if (source === "desktop") {
    return { className: "desktop", icon: "fa-desktop", label: "Desktop" };
  }
  return null;
}

function notificationTypeMeta(notice = {}) {
  const type = String(notice.type || "").toLowerCase();
  const referenceType = String(
    notice.referenceType || notice.refCollection || "",
  ).toLowerCase();
  const text = `${type} ${referenceType} ${notice.title || ""} ${notice.message || ""}`.toLowerCase();
  const reference = referenceType.replace(/[\s_-]/g, "");
  if (["clinicalvisits", "clinicalvisit"].includes(reference)) return { action: "Open Patient Records", className: "visit", icon: "fa-notes-medical", label: "Patient visit" };
  if (reference === "humanchats" || type === "human_chat") return { action: "Open this Chat", className: "human-chat", icon: "fa-comments", label: "Chat Support" };
  if (["inventory", "medicine", "medicines", "supplies", "supply", "supplyinventory"].includes(reference)) return { action: "Open inventory", className: "inventory", icon: "fa-boxes-stacked", label: "Inventory" };
  if (["users", "user", "accounts", "patientprofiles", "mobileaccounts", "staffprofiles"].includes(reference)) return { action: "Open accounts", className: "account", icon: "fa-user-gear", label: "Account" };
  if (["queue", "queueentries"].includes(reference)) return { action: "Open queue", className: "queue", icon: "fa-list-ol", label: "Queue" };
  if (["smpe", "smape", "mape", "medicalrecord", "medicalrecords", "patientmedicalrecord"].includes(reference)) {
    return { action: "Open this Form", className: "record", icon: "fa-file-medical", label: "Medical form" };
  }
  if (["appointment", "appointments", "homeserviceappointment"].includes(reference)) {
    return { action: "Open this Appointment", className: "appointment", icon: "fa-calendar-check", label: "Appointment" };
  }

  if (text.includes("queue")) {
    return { action: "Open queue", className: "queue", icon: "fa-list-ol", label: "Queue" };
  }
  if (text.includes("inventory") || text.includes("stock") || text.includes("medicine") || text.includes("supply") || text.includes("supplies")) {
    return { action: "Open inventory", className: "inventory", icon: "fa-pills", label: "Inventory" };
  }
  if (text.includes("smpe") || text.includes("smape") || text.includes("mape") || text.includes("medicalrecord") || text.includes("medical record") || text.includes("result")) {
    return { action: "Open this Form", className: "record", icon: "fa-file-medical", label: "Medical form" };
  }
  if (text.includes("account") || text.includes("email") || text.includes("profile")) {
    return { action: "Open accounts", className: "account", icon: "fa-user-gear", label: "Account" };
  }
  if (text.includes("payment") || text.includes("invoice") || text.includes("billing")) {
    return { action: "Open appointments", className: "billing", icon: "fa-receipt", label: "Billing" };
  }
  if (text.includes("appointment") || text.includes("schedule") || type === "reminder") {
    return { action: "Open this Appointment", className: "appointment", icon: "fa-calendar-check", label: "Appointment" };
  }
  return { action: "Open", className: "general", icon: "fa-circle-info", label: "System" };
}

function notificationDestinationPage(notice = {}) {
  const typeMeta = notificationTypeMeta(notice);
  if (typeMeta.className === "human-chat") return "human-chat";
  if (typeMeta.className === "visit") return "patient-records";
  if (typeMeta.className === "queue") return "queue";
  if (typeMeta.className === "inventory") return "inventory";
  if (typeMeta.className === "record") return "records";
  if (typeMeta.className === "account") {
    return state.role === "admin" ? /patient|mobile/i.test(`${notice.referenceType || ""} ${notice.title || ""}`) ? "patients" : "accounts" : "access";
  }
  if (["appointment", "billing"].includes(typeMeta.className)) return "appointments";
  return "dashboard";
}

function notificationIsDesktopRelevant(notice = {}) {
  const userId = String(notice.userId || "").trim().toLowerCase();
  const currentIds = new Set(
    [state.firebase?.uid, activeProfile()?.userId, activeProfile()?.id]
      .map((value) => String(value || "").trim().toLowerCase())
      .filter(Boolean),
  );

  return (
    !userId ||
    userId === "desktop-staff" ||
    userId === "desktop" ||
    userId === "staff" ||
    userId === "admin" ||
    currentIds.has(userId)
  );
}

function desktopNotificationDismissals() {
  const key = accountStorageKey(NOTIFICATION_CLEARED_KEY_BASE);
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    const through = typeof saved === "number" ? saved : saved?.through;
    const ids = Array.isArray(saved?.ids) ? saved.ids : [];
    return { through: Number.isSafeInteger(through) && through > 0 ? through : 0, ids };
  } catch {
    return { through: 0, ids: [] };
  }
}

function visibleNotifications() {
  const { through: clearedThrough, ids: clearedIds } = desktopNotificationDismissals();
  const cleared = new Set(clearedIds);
  const deletedIds = readStoredIdSet(accountStorageKey(NOTIFICATION_DELETED_KEY_BASE));
  const readIds = readStoredIdSet(accountStorageKey(NOTIFICATION_READ_KEY_BASE));
  for (const id of data.desktopNotificationReadIds || []) readIds.add(id);

  // Older mobile backends save only a patient-facing notification. Derive the
  // staff alert from the synced booking; stored alerts with this ID take priority.
  const appointmentNotices = (data.appointments || [])
    .filter((appointment) => bookingSourceForAppointment(appointment) === "mobile")
    .map((appointment) => ({
      id: `appointment-${appointment.id}`,
      userId: "desktop-staff", type: "appointment", source: "mobile",
      referenceId: appointment.id, referenceType: "appointment",
      createdAt: appointment.createdAt || appointment.bookedAt,
      title: "New Mobile Appointment",
      message: `${appointment.patientName || "A patient"} requested ${appointment.serviceName || appointment.reason || "a clinic appointment"}.`,
      read: false,
    }));
  const smpeNotices = globalThis.AlphaSmpe?.submissionNotices(data.medicalRecords || [], data.patients || []) || [];
  const chatNotices = new Map();
  return [...new Map([...appointmentNotices, ...smpeNotices, ...(data.notifications || [])].map((notice) => [notificationStorageId(notice), notice])).values()]
    .filter(notice => notificationIsDesktopRelevant(notice) &&
      !cleared.has(notificationStorageId(notice)) &&
      (!clearedThrough || notificationTimestampMs(notice) > clearedThrough))
    .map((notice) => {
      const reference = notice.referenceId || notice.refId;
      if (notice.type !== "human_chat" || !reference) return notice;
      const id = `native_chat_${reference}`, originalId = notificationStorageId(notice), previous = chatNotices.get(id);
      const grouped = previous || { ...notice, id, read: false, isRead: false, chatDeleted: false, chatNoticeIds: [] };
      grouped.chatNoticeIds.push(originalId);
      if (previous && notificationTimestampMs(notice) < notificationTimestampMs(previous)) {
        grouped.createdAt = notice.createdAt; grouped.timestamp = notice.timestamp;
      }
      grouped.read ||= Boolean(notice.read || notice.isRead || readIds.has(originalId));
      grouped.chatDeleted ||= deletedIds.has(originalId);
      chatNotices.set(id, grouped);
      return previous ? null : grouped;
    })
    .filter((notice) => notice && !notice.chatDeleted)
    .filter((notice) => !deletedIds.has(notificationStorageId(notice)))
    .map((notice) => ({
      ...notice,
      read: Boolean(
        notice.read || notice.isRead || readIds.has(notificationStorageId(notice)),
      ),
    }))
    .sort(
      (left, right) =>
        notificationTimestampMs(right) - notificationTimestampMs(left),
    );
}

function markNotificationsReadInDesktop(notifications = visibleNotifications()) {
  const readIds = readStoredIdSet(accountStorageKey(NOTIFICATION_READ_KEY_BASE));
  const cloudIds = new Set();

  notifications.forEach((notice) => {
    const id = notificationStorageId(notice);
    if (id) readIds.add(id);
    if (notice.read !== true && /^[A-Za-z0-9_-]{1,256}$/.test(notice.id || "")) cloudIds.add(String(notice.id));
  });

  writeStoredIdSet(accountStorageKey(NOTIFICATION_READ_KEY_BASE), readIds);
  syncNotificationBadge();
  if (cloudIds.size) void syncDesktopNotificationReadState([...cloudIds].slice(0, STORED_NOTIFICATION_LIMIT));
}

async function syncDesktopNotificationReadState(ids) {
  const owner = state.firebase?.uid, generation = state.syncGeneration;
  if (!owner || !state.firebase?.idToken || !window.AlphaFirebase?.markDesktopNotificationsRead) {
    return;
  }
  try {
    await ensureFirebaseSession();
    if (owner !== state.firebase?.uid || generation !== state.syncGeneration) return;
    await AlphaFirebase.markDesktopNotificationsRead(state.firebase.idToken, ids);
    if (owner === state.firebase?.uid && generation === state.syncGeneration) scheduleRealtimePoll(250);
  } catch (error) {
    if (owner !== state.firebase?.uid || generation !== state.syncGeneration || error.status === 404) return;
    console.warn(error);
    setSyncStatus("error", "Notification sync issue");
  }
}

function notificationModalIsOpen() {
  return Boolean(modalRoot.querySelector(".notification-modal"));
}

function notificationSectionMarkup(notifications = visibleNotifications()) {
  const unread = notifications.filter((notice) => !notice.read).length;
  const undo = state.notificationClearUndo;
  const canUndo = !notifications.length && undo && undo.key === accountStorageKey(NOTIFICATION_CLEARED_KEY_BASE);
  return `<h4>Recent Updates</h4><div class="notification-section-actions">
    <button type="button" class="notification-mark-button" data-notifications-read ${unread ? "" : "disabled"}>Mark as Read</button>
    <button type="button" class="notification-mark-button" ${canUndo ? "data-notifications-undo" : "data-notifications-clear"} ${canUndo || notifications.length ? "" : "disabled"}>${canUndo ? "Undo Clear" : "Clear All"}</button>
  </div>`;
}

function clearDesktopNotifications() {
  if (state.screen !== "app" || !state.firebase?.uid || !notificationModalIsOpen()) return;
  const notifications = visibleNotifications();
  if (!notifications.length) return;
  const key = accountStorageKey(NOTIFICATION_CLEARED_KEY_BASE);
  const current = desktopNotificationDismissals();
  const previous = state.notificationClearUndo?.key === key ? state.notificationClearUndo.previous : current;
  const ids = [...new Set([
    ...notifications.flatMap((notice) => notice.chatNoticeIds || [notificationStorageId(notice)]),
    ...current.ids,
  ])].slice(0, STORED_NOTIFICATION_LIMIT);
  const through = Math.max(current.through, Date.now());
  try {
    localStorage.setItem(key, JSON.stringify({ through, ids }));
  } catch {
    toast("This device could not clear the notifications. Try again.", "error");
    return;
  }
  state.notificationClearUndo = { key, previous };
  refreshNotificationsModal();
  if (state.page === "dashboard") refreshDashboardBlocksInPlace();
  (modalRoot.querySelector("[data-notifications-undo]") || modalRoot.querySelector(".notification-modal .modal-close"))?.focus();
  toast("Desktop notifications cleared.");
}

function undoClearDesktopNotifications() {
  const key = accountStorageKey(NOTIFICATION_CLEARED_KEY_BASE);
  const undo = state.notificationClearUndo;
  if (state.screen !== "app" || !state.firebase?.uid || !notificationModalIsOpen() || undo?.key !== key) return;
  try {
    localStorage.setItem(key, JSON.stringify(undo.previous));
  } catch {
    toast("This device could not restore the notifications. Try again.", "error");
    return;
  }
  delete state.notificationClearUndo;
  refreshNotificationsModal();
  if (state.page === "dashboard") refreshDashboardBlocksInPlace();
  modalRoot.querySelector("[data-notifications-clear]")?.focus();
}

function notificationFooterMarkup(notifications = visibleNotifications()) {
  const notice = notifications.find(item => notificationStorageId(item) === state.notificationDetailId);
  if (notice) {
    const canOpen = canAccessDesktopPage(notificationDestinationPage(notice));
    return '<button type="button" class="btn btn-secondary" data-notification-detail-back>Close</button>' +
      (canOpen ? `<button type="button" class="btn" data-notification-open-record="${esc(notificationStorageId(notice))}">Open</button>` : '<button type="button" class="btn" disabled title="This section is not available for your account.">Open</button>');
  }
  return '<button class="btn" data-close-modal>Done</button>';
}

function returnFromNotificationDetail() {
  if (!notificationModalIsOpen() || !state.notificationDetailId) return false;
  const id = state.notificationDetailId;
  if (state.notificationDetailOrigin === "dashboard") {
    closeModal({ notificationNavigate: true });
    ([...document.querySelectorAll("[data-dashboard-notice]")].find(row => row.dataset.dashboardNotice === id) || document.querySelector("[data-dashboard-recent-activity]"))?.focus({ preventScroll: true });
    return true;
  }
  delete state.notificationDetailId;
  refreshNotificationsModal();
  const list = modalRoot.querySelector(".notification-list");
  if (list) list.scrollTop = state.notificationListScrollTop || 0;
  const rows = [...modalRoot.querySelectorAll("[data-notice-open]")];
  (rows.find(row => row.dataset.noticeOpen === id) || rows[0])?.focus({ preventScroll: true });
  return true;
}

function openNotificationDetail(id, origin = "notifications") {
  const notice = visibleNotifications().find(item => notificationStorageId(item) === id);
  if (!notice) { if (notificationModalIsOpen()) refreshNotificationsModal(); return false; }
  if (origin === "dashboard") showNotifications();
  if (!notificationModalIsOpen()) return false;
  markNotificationsReadInDesktop([notice]);
  state.notificationListScrollTop = modalRoot.querySelector(".notification-list")?.scrollTop || 0;
  state.notificationDetailId = notificationStorageId(notice);
  state.notificationDetailOrigin = origin;
  refreshNotificationsModal();
  const list = modalRoot.querySelector(".notification-list");
  if (list) list.scrollTop = 0;
  modalRoot.querySelector("[data-notification-open-record], [data-notification-detail-back]")?.focus();
  if (state.page === "dashboard") refreshDashboardBlocksInPlace();
  return true;
}

function openNotificationRecord(id) {
  const notice = visibleNotifications().find(item => notificationStorageId(item) === id);
  if (!notice || !notificationModalIsOpen() || state.notificationDetailId !== id) return false;
  const meta = notificationTypeMeta(notice), page = notificationDestinationPage(notice);
  if (!canAccessDesktopPage(page)) return false;
  if (state.formDirty || state.smpeSaving || state.smpeSelection?.editDraft || state.medicineSaving || state.supplySaving || state.supplyStockSaving || state.inventoryDeleteAction?.saving) {
    toast("Save or cancel your current edits first.", "error"); return false;
  }
  if (meta.className === "human-chat") {
    closeModal({ notificationNavigate: true }); state.humanChatId = notice.referenceId || notice.refId || "";
    state.page = "human-chat"; state.sidebarOpen = false; renderAtWorkspaceTop(); return true;
  }
  if (["record", "appointment"].includes(meta.className)) {
    const reference = String(notice.referenceId || notice.refId || (page === "appointments" ? notice.appointmentId : notice.medicalRecordId) || "");
    const record = page === "appointments" ? relatedAppointmentForNotification(notice) : (data.medicalRecords || []).find(item =>
      AlphaSmpe.isSmpe(item) && [item.recordKey, item.id, item.medicalRecordId].filter(Boolean).map(String).includes(reference));
    if (reference && (!record || record.deleted || record.deletedAt)) { toast("This record is no longer available. Refresh Notifications.", "error"); return false; }
    closeModal({ notificationNavigate: true });
    if (page === "records") {
      openMedicalRecordsView(AlphaSmpe.viewFor(AlphaSmpe.formType(record), Boolean(record && AlphaSmpe.completed(record))));
      if (record) openSmpeForm(String(record.recordKey || record.id));
    } else {
      const historical = record && isAppointmentHistoryEntry(record);
      openAppointmentsView(historical ? "history" : "mobile");
      if (record) appointmentDetailsDialog(record.id, { readOnly: Boolean(historical) });
    }
    return true;
  }
  closeModal({ notificationNavigate: true });
  if (page === "inventory") {
    openInventoryView(/suppl/i.test(`${notice.referenceType || ""} ${notice.title || ""} ${notice.message || ""}`) ? "supplies" : "medicine");
  } else if (["accounts", "patients", "access"].includes(page)) {
    openAccountAccess(page === "access" ? "profile" : page);
  } else {
    state.page = page; state.subview = "list"; state.selectedId = null;
    state.search = ""; state.filter = defaultFilterForPage(page); state.sidebarOpen = false;
    renderAtWorkspaceTop();
  }
  return true;
}

function notificationDetailMarkup(notice) {
  const typeMeta = notificationTypeMeta(notice), sourceMeta = notificationSourceMeta(notice);
  const page = notificationDestinationPage(notice);
  const guidance = {
    record: "Open the submitted medical form to review its information and status.",
    appointment: "Open the appointment to view its schedule and current status.",
    "human-chat": "Open Chat Support to read the conversation and respond to the patient.",
    inventory: "Open the inventory to review stock levels and item details.",
    account: "Open the account section to review the relevant account information.",
    visit: "Open Patient Records to find the patient and review their visit history.",
    queue: "Open the queue to review the patient's current position.",
    billing: "Open appointments to review the related billing information.",
    general: "This is a general clinic update. Open returns to your Dashboard.",
  }[typeMeta.className];
  const context = canAccessDesktopPage(page) ? guidance : "This section is not available for your account. Contact an administrator if you need access.";
  const appointment = typeMeta.className === "appointment" ? relatedAppointmentForNotification(notice) : null;
  const appointmentDetails = appointment ? `<section class="notification-related-record"><h4>Related appointment</h4><dl>
    <div><dt>Patient</dt><dd>${esc(appointment.patientName || "Patient")}</dd></div>
    <div><dt>Service</dt><dd>${esc(appointmentServiceName(appointment))}</dd></div>
    <div><dt>Date and time</dt><dd>${esc(appointment.appointmentDate || appointment.date ? fmtDate(appointment.appointmentDate || appointment.date) : "Not scheduled")} · ${esc(appointmentTimeSlotLabel(appointment))}</dd></div>
    <div><dt>Status</dt><dd>${esc(cap(appointmentStatus(appointment).replaceAll("_", " ")))}</dd></div>
  </dl></section>` : "";
  return `<article class="notification-detail" aria-label="Notification details">
    <div class="notification-detail-meta"><span class="notification-detail-type">${esc(typeMeta.label)}${sourceMeta ? ` · ${esc(sourceMeta.label)}` : ""}</span><time>${esc(notificationTimeLabel(notice))}</time></div>
    <h3>${esc(notice.title || "Clinic update")}</h3><p>${esc(notice.message || "You have a clinic update.")}</p>
    <section class="notification-related-record notification-context"><h4>About this update</h4><p>${esc(context)}</p></section>
    ${appointmentDetails}
  </article>`;
}

function notificationRowsMarkup(notifications = visibleNotifications()) {
  if (!notifications.length) {
    return '<div class="notification-empty"><i class="fa-regular fa-bell" aria-hidden="true"></i><strong>No recent updates</strong><p>New clinic notifications will appear here.</p></div>';
  }

  return notifications
    .map((notice) => {
      const typeMeta = notificationTypeMeta(notice);
      const storageId = notificationStorageId(notice);
      const unreadDot = notice.read
        ? ""
        : '<span class="notification-unread-dot" aria-hidden="true"></span>';
      const title = notice.title || "Clinic update";
      const message = notice.message || "You have a clinic update.";
      const timestamp = notificationTimestampMs(notice);

      return `<button class="notification-item notification-${typeMeta.className} ${notice.read ? "is-read" : "is-unread"}" data-notice-open="${esc(storageId)}" aria-label="${esc(`${typeMeta.action}: ${title}. ${message}${notice.read ? "" : " Unread."}`)}">
        <span class="notification-icon" aria-hidden="true"><i class="fa-solid ${typeMeta.icon}"></i>${unreadDot}</span>
        <span class="notification-copy">
          <span class="notification-title-row"><strong title="${esc(title)}">${esc(title)}</strong>
            <time class="notification-time" data-notification-relative data-notification-timestamp="${timestamp}" title="${esc(notificationTimeLabel(notice))}" ${timestamp ? `datetime="${new Date(timestamp).toISOString()}"` : ""}>${esc(notificationRelativeTimeLabel(notice))}</time>
          </span>
          <small class="notification-message" title="${esc(message)}">${esc(message)}</small>
        </span>
      </button>`;
    })
    .join("");
}

function refreshNotificationsModal() {
  if (!notificationModalIsOpen()) return;
  const notifications = visibleNotifications();
  const selected = state.notificationDetailId ? notifications.find(notice => notificationStorageId(notice) === state.notificationDetailId) : null;
  if (state.notificationDetailId && !selected) delete state.notificationDetailId;
  const section = modalRoot.querySelector(".notification-section");
  const list = modalRoot.querySelector(".notification-list");
  const footer = modalRoot.querySelector(".notification-modal .modal-footer");

  if (section) section.innerHTML = selected ? "<h4>Notification details</h4>" : notificationSectionMarkup(notifications);
  if (list) list.innerHTML = selected ? notificationDetailMarkup(selected) : notificationRowsMarkup(notifications);
  if (footer) footer.innerHTML = notificationFooterMarkup(notifications);
  modalRoot.querySelector(".notification-modal .modal-close")?.setAttribute("aria-label", selected ? "Close notification details" : "Close Notifications");
  syncNotificationBadge();
}

function showNotifications() {
  delete state.notificationClearUndo;
  delete state.notificationDetailId;
  delete state.notificationDetailOrigin;
  delete state.notificationListScrollTop;
  const notifications = visibleNotifications();
  showModal({
    title: "Notifications",
    body: `<div class="notification-section">${notificationSectionMarkup(notifications)}</div><div class="notification-list">${notificationRowsMarkup(notifications)}</div>`,
    footer: notificationFooterMarkup(notifications),
    className: "notification-modal",
  });
  modalRoot.querySelector(".notification-modal .modal-close")?.setAttribute("aria-label", "Close Notifications");
}

function openAccountAccess(view = "accounts") {
  const destination = accessViewOptions().some(([id]) => id === view)
    ? view
    : "profile";
  const page = destination === "profile" ? "access" : destination;
  if (!isAccountAccessPage(page)) return;
  if (state.formDirty) {
    return confirmAction(
      "Discard unsaved changes?",
      "Leave this page and discard your unsaved edits?",
      "accessViewDiscard",
      destination,
      "Leave Page",
      true,
    );
  }
  state.page = page;
  state.filter = defaultFilterForPage(page);
  state.search = "";
  state.subview = "list";
  state.selectedId = null;
  state.formDirty = false;
  state.accessMenuOpen = destination !== "profile";
  state.logsMenuOpen = false;
  state.reportsMenuOpen = false;
  state.inventoryMenuOpen = false;
  state.recordsMenuOpen = false;
  state.scheduleMenuOpen = false;
  state.appointmentsMenuOpen = false;
  state.queueMenuOpen = false;
  state.profileOpen = false;
  if (modalRoot.innerHTML) closeModal();
  renderWorkspacePageInPlace();
}

function accessViewOptions() {
  return [
    ["accounts", "fa-user-gear", "Desktop Accounts"],
    ["patients", "fa-hospital-user", "Mobile Accounts"],
  ];
}

function openScheduleView(view = "doctors") {
  state.page = "schedule";
  state.filter = view;
  state.search = "";
  state.subview = "list";
  state.formDirty = false;
  state.scheduleMenuOpen = true;
  state.inventoryMenuOpen = false;
  state.recordsMenuOpen = false;
  state.appointmentsMenuOpen = false;
  state.profileOpen = false;
  renderWorkspacePageInPlace();
}

function openQueueView(view = "ongoing") {
  if (!canAccessDesktopPage("queue")) return false;
  state.page = "queue";
  state.filter = view === "history" ? "history" : "ongoing";
  state.queueHistoryStatusFilter = "all";
  state.queueHistoryServiceFilter = "all";
  state.queueHistoryDateFilter = "";
  state.search = "";
  state.subview = "list";
  state.formDirty = false;
  state.queueMenuOpen = true;
  state.inventoryMenuOpen = false;
  state.recordsMenuOpen = false;
  state.appointmentsMenuOpen = false;
  state.scheduleMenuOpen = false;
  state.accessMenuOpen = false;
  state.profileOpen = false;
  renderWorkspacePageInPlace();
}

function queueViewOptions() {
  return [
    ["ongoing", "fa-list-ol", "Ongoing Queue"],
    ["history", "fa-clock-rotate-left", "Queue History"],
  ];
}

function scheduleViewOptions() {
  return [
    ["doctors", "fa-user-doctor", "Doctor Schedules"],

    ...(state.role === "admin"
      ? [["availability", "fa-clock", "Manage Availability"]]
      : []),
  ];
}

function openAppointmentsView(_view = "history") {
  if (!canAccessDesktopPage("appointments")) return false;
  state.appointmentBookedFilter = "";
  state.appointmentDoctorFilter = "all";
  state.appointmentSourceFilter = "all";
  state.page = "appointments";
  state.appointmentView = "history";
  state.appointmentListView = "history";
  state.filter = "all";
  state.search = "";
  state.subview = "list";
  state.formDirty = false;
  state.appointmentsMenuOpen = false;
  state.recordsMenuOpen = false;
  state.scheduleMenuOpen = false;
  state.accessMenuOpen = false;
  state.profileOpen = false;
  renderWorkspacePageInPlace();
}

function sidebarNavItem([id, icon, label]) {
  const navIcon = name => {
    const paths = {
      dashboard: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
      'human-chat': '<path d="M21 11a8 8 0 0 1-8 8H7l-4 3V7a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4Z"/><path d="M7 9h10M7 13h6"/>',
      'patient-records': '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9Z"/><path d="M14 3v6h6M7 15h3l2-3 2 6 2-3h3"/>',
      records: '<rect x="5" y="4" width="14" height="17" rx="2"/><rect x="9" y="2" width="6" height="4" rx="1"/><path d="M9 11h6M9 15h6"/>',
      access: '<circle cx="9" cy="7" r="3"/><path d="M3 21v-3a6 6 0 0 1 12 0v3M17 4a3 3 0 0 1 0 6M19 14a5 5 0 0 1 3 5v2"/>',
      inventory: '<path d="M4 14 14 4a4.2 4.2 0 0 1 6 6L10 20a4.2 4.2 0 0 1-6-6Z"/><path d="m9 9 6 6"/>',
      reports: '<path d="M3 3v18h18M7 16v-5M12 16V7M17 16v-8"/>',
      logs: '<path d="m12 2 8 4v6c0 5-8 10-8 10S4 17 4 12V6Z"/><path d="m8 12 3 3 5-6"/>',
      desktop: '<rect x="3" y="3" width="18" height="13" rx="2"/><path d="M8 21h8M12 16v5"/>',
      mobile: '<rect x="6" y="2" width="12" height="20" rx="2"/><path d="M10 18h4"/>',
      activity: '<path d="M3 12h4l3-8 4 16 3-8h4"/>',
      approval: '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V2h6v2m-7 9 3 3 5-6"/>',
      history: '<path d="M3 11a9 9 0 1 1 2 7M3 4v7h7M12 7v5l3 2"/>',
      medicine: '<path d="M4 14 14 4a4.2 4.2 0 0 1 6 6L10 20a4.2 4.2 0 0 1-6-6Z"/><path d="m9 9 6 6"/>',
      supplies: '<path d="m12 3 9 5v9l-9 5-9-5V8Zm-9 5 9 5 9-5M12 13v9M7.5 5.5l9 5"/>',
      accounts: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M6 17v-1a3 3 0 0 1 6 0v1M15 9h3M15 13h3"/>',
      patients: '<rect x="6" y="2" width="12" height="20" rx="2"/><path d="M10 18h4"/>',
      chevron: '<path d="m6 9 6 6 6-6"/>',
    };
    return `<svg class="workspace-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${typeof paths[name] === 'string' ? paths[name] : paths.records}</svg>`;
  };
  if (id === "inventory") {
    const pageActive = state.page === "inventory";
    const expanded = Boolean(state.inventoryMenuOpen ?? pageActive);
    const activeView = ["medicine", "supplies"].includes(state.inventoryView) ? state.inventoryView : "medicine";
    return `<li class="records-nav-item inventory-nav-item"><button type="button" class="nav-btn ${expanded ? "expanded" : ""}" data-nav="inventory" aria-expanded="${expanded}" aria-controls="inventoryManagementMenu">${navIcon(id)}${label}<span class="nav-chevron" aria-hidden="true">${navIcon("chevron")}</span></button><div id="inventoryManagementMenu" class="records-subnav inventory-subnav ${expanded ? "open" : ""}" role="group" aria-label="Medicines & Supplies sections">${inventoryViewOptions().map(([view, viewIcon, viewLabel]) => `<button type="button" class="records-subnav-btn inventory-subnav-btn ${pageActive && activeView === view ? "active" : ""}" data-inventory-section="${view}" aria-current="${pageActive && activeView === view ? "page" : "false"}">${navIcon(view)}<span>${viewLabel}</span></button>`).join("")}</div></li>`;
  }
  if (id === "appointments") {
    return `<li><button type="button" class="nav-btn ${state.page === "appointments" ? "active" : ""}" data-nav="appointments">${navIcon(id)}${label}</button></li>`;
  }
  if (id === "records") {
    const pageActive = state.page === "records";
    const expanded = Boolean(state.recordsMenuOpen ?? pageActive);
    const activeView = ["history", "mape_history"].includes(state.medicalRecordsView) ? "history" : "approval";
    return `<li class="records-nav-item"><button type="button" class="nav-btn ${expanded ? "expanded" : ""}" data-nav="records" aria-expanded="${expanded}" aria-controls="medicalRecordsMenu">${navIcon(id)}${label}<span class="nav-chevron" aria-hidden="true">${navIcon("chevron")}</span></button><div id="medicalRecordsMenu" class="records-subnav ${expanded ? "open" : ""}" role="group" aria-label="Medical records sections">${medicalRecordsViewOptions().map(([view, viewIcon, viewLabel]) => `<button type="button" class="records-subnav-btn ${pageActive && activeView === view ? "active" : ""}" data-medical-records-view="${view}" aria-current="${pageActive && activeView === view ? "page" : "false"}">${navIcon(view)}<span>${viewLabel}</span></button>`).join("")}</div></li>`;
  }
  if (id === "reports") {
    const pageActive = state.page === id;
    const expanded = state.reportsMenuOpen ?? pageActive;
    const report = pageActive ? workspaceReportsState() : null;
    const activeCategory = workspaceReportCategory(report?.selection);
    const busy = pageActive && workspaceReportBusy();
    const icons = { all: "reports", visits: "history", forms: "records", patients: "patient-records", stock: "supplies" };
    const sections = workspaceReportNavigation.map(([section, title]) => {
      const active = pageActive && activeCategory === section;
      return `<button type="button" class="records-subnav-btn ${active ? "active" : ""}" data-workspace-report-nav="${section}" aria-current="${active ? "page" : "false"}"${busy ? " disabled" : ""}>${navIcon(icons[section])}<span>${title}</span></button>`;
    }).join("");
    return `<li class="records-nav-item"><button type="button" class="nav-btn ${expanded ? "expanded" : ""}" data-nav="reports" aria-expanded="${expanded}" aria-controls="workspaceReportsMenu">${navIcon(id)}${label}<span class="nav-chevron" aria-hidden="true">${navIcon("chevron")}</span></button><div id="workspaceReportsMenu" class="records-subnav ${expanded ? "open" : ""}" role="group" aria-label="Generate Reports sections">${sections}</div></li>`;
  }
  if (id === "logs") {
    const pageActive = state.page === "logs", expanded = Boolean(state.logsMenuOpen ?? pageActive);
    const section = ["desktop", "mobile", "activity"].includes(state.systemLogSection) ? state.systemLogSection : "desktop";
    return `<li class="records-nav-item system-logs-nav-item"><button type="button" class="nav-btn ${expanded ? "expanded" : ""}" data-nav="logs" aria-expanded="${expanded}" aria-controls="systemLogsMenu">${navIcon(id)}${label}<span class="nav-chevron" aria-hidden="true">${navIcon("chevron")}</span></button><div id="systemLogsMenu" class="records-subnav system-logs-subnav ${expanded ? "open" : ""}" role="group" aria-label="System Logs sections">${[["desktop", "Desktop Logs"], ["mobile", "Mobile Logs"], ["activity", "Activity Logs"]].map(([key, title]) => `<button type="button" class="records-subnav-btn ${pageActive && section === key ? "active" : ""}" data-system-log-section="${key}" aria-current="${pageActive && section === key ? "page" : "false"}" ${state.systemLogExportBusy ? "disabled" : ""}>${navIcon(key)}<span>${title}</span></button>`).join("")}</div></li>`;
  }
  if (id !== "access" && id !== "schedule" && id !== "appointments" && id !== "queue") {
    return `<li><button class="nav-btn ${state.page === id ? "active" : ""}" data-nav="${id}">${navIcon(id)}${label}</button></li>`;
  }

  const isAccess = id === "access";
  const isAppointments = id === "appointments";
  const isQueue = id === "queue";
  const expanded = isAccess
    ? Boolean(state.accessMenuOpen)
    : isAppointments
      ? Boolean(state.appointmentsMenuOpen)
      : isQueue
        ? Boolean(state.queueMenuOpen)
        : Boolean(state.scheduleMenuOpen);
  const optionSet = isAccess
    ? accessViewOptions()
    : isAppointments
      ? appointmentViewOptions()
      : isQueue
        ? queueViewOptions()
        : scheduleViewOptions();
  const validViews = optionSet.map(([view]) => view);
  const fallbackView = isAccess ? "accounts" : isAppointments ? "history" : isQueue ? "ongoing" : "doctors";
  const currentView = isAccess
    ? currentAccountAccessView()
    : isAppointments
      ? "history"
      : state.filter;
  const activeView = validViews.includes(currentView) ? currentView : isAccess ? null : fallbackView;
  const viewDataset = isAccess
    ? "data-access-view"
    : isAppointments
      ? "data-appointment-section"
      : isQueue
        ? "data-queue-view"
        : "data-schedule-view";
  const subnavClass = isAccess
    ? "access-subnav"
    : isAppointments
      ? "appointments-subnav"
      : isQueue
        ? "queue-subnav"
        : "schedule-subnav";
  const subnavButtonClass = isAccess
    ? "access-subnav-btn"
    : isAppointments
      ? "appointments-subnav-btn"
      : isQueue
        ? "queue-subnav-btn"
        : "schedule-subnav-btn";
  const itemClass = isAccess
    ? "access-nav-item"
    : isAppointments
      ? "appointments-nav-item"
      : isQueue
        ? "queue-nav-item"
        : "schedule-nav-item";
  const pageName = isAccess ? "access" : isAppointments ? "appointments" : isQueue ? "queue" : "schedule";
  const pageActive = isAccess ? isAccountAccessPage(state.page) : state.page === id;

  return `<li class="${itemClass}"><button class="nav-btn ${expanded ? "expanded" : ""}" data-nav="${id}" aria-expanded="${expanded}">${navIcon(id)}${label}<span class="nav-chevron" aria-hidden="true">${navIcon("chevron")}</span></button><div class="${subnavClass} ${expanded ? "open" : ""}">${optionSet
      .map(
        ([id, icon, label]) => {
          const count = "";
          const active = activeView === id && (isAccess ? pageActive : state.page === pageName);
          return `<button class="${subnavButtonClass} ${active ? "active" : ""}" ${viewDataset}="${id}">${navIcon(id)}<span>${label}</span>${count}</button>`;
        },
      )
      .join("")}</div></li>`;
}

function renderShell() {
  if (state.screen === "pin-lock") return;
  if (state.page === "queue" || state.page === "appointments" || !canAccessDesktopPage(state.page)) {
    state.page = "dashboard"; state.filter = "all"; state.subview = "list"; state.selectedId = null;
    state.queueMenuOpen = false;
    state.appointmentsMenuOpen = false;
  }
  const previousNavList = document.querySelector(".nav-list");
  if (previousNavList) state.navScrollTop = previousNavList.scrollTop;
  const nav = navByRole[desktopWorkspaceRole()] || navByRole.staff;
  const [title, sub] = workspacePageMeta();
  const user = currentUser();
  const photoSource = profilePhotoSource(activeProfile().photo);
  const avatar = photoSource ? `<img class="profile-avatar-image" data-profile-photo data-fallback="${esc(user.initials || '?')}" src="${photoSource}" alt="${esc(user.name || 'Account')} profile photo">` : esc(user.initials);
  const loadingGeneration = state.syncGeneration || 0;
  const pageContent = renderPage();
  const workspaceLoading = `${renderSyncBadge()}<div class="desktop-workspace-loading" data-desktop-workspace-loading="${loadingGeneration}" role="progressbar" aria-label="Workspace loading" hidden></div>`;
  const markup = `<div class="app-shell${screenTransitionClass()}"><aside class="sidebar ${state.sidebarOpen ? "open" : ""}"><div class="sidebar-brand"><div class="brand-logo-wrap"><img class="brand-logo" src="${appLogoSrc()}" alt="Alpha Star Clinic" /></div></div><ul class="nav-list${state.accessMenuOpen || state.scheduleMenuOpen || state.inventoryMenuOpen || state.logsMenuOpen ? " has-open-subnav" : ""}">${nav.map(sidebarNavItem).join("")}</ul><div class="sidebar-spacer"></div><button class="nav-btn sidebar-logout" data-logout><i class="fa-solid fa-arrow-right-from-bracket"></i>Logout</button></aside><div class="sidebar-overlay ${state.sidebarOpen ? "open" : ""}" data-sidebar-close></div><main class="app-main"><header class="topbar"><button class="menu-toggle" data-menu-toggle aria-label="Open navigation"><i class="fa-solid fa-bars"></i><span class="topbar-action-text">Menu</span></button><div class="page-heading"><h1 title="${esc(title)}">${title}</h1><p>${sub}</p></div><div class="topbar-spacer"></div>${workspaceLoading}${notificationButtonMarkup()}<div class="topbar-profile-wrap"><button class="topbar-profile" data-profile-toggle aria-label="Open profile menu" aria-expanded="${state.profileOpen}"><div class="avatar small">${avatar}</div><div class="profile-meta"><strong>${esc(user.shortName)}</strong><span>${esc(user.subtitle)}</span></div><i class="fa-solid fa-chevron-down profile-chevron"></i></button>${state.profileOpen ? profileMenuMarkup() : ""}</div></header><section class="page-content" id="pageContent">${pageContent}</section></main></div>${state.tvDisplayOpen ? renderTvDisplayMarkup() : ""}`;
  const existingShell = state.tvDisplayOpen && app.querySelector?.(".tv-display") && app.querySelector(".app-shell");
  if (existingShell) {
    const template = document.createElement("template"); template.innerHTML = markup;
    existingShell.replaceWith(template.content.firstElementChild);
  } else app.innerHTML = markup;
  globalThis.AlphaDesktopLoading?.syncWorkspaceProgress();
  syncTvExitControls();
  const navList = document.querySelector(".nav-list");
  if (navList) navList.scrollTop = state.navScrollTop || 0;
  syncWorkspaceHeading();
  updateClock();
  setTimeout(initPage, 0);
}

function syncWorkspaceHeading() {
  const [title, sub] = workspacePageMeta();
  const heading = document.querySelector(".page-heading");
  if (!heading) return;
  heading.classList.toggle("appointment-workspace-heading", state.page === "appointments");
  heading.classList.toggle("queue-workspace-heading", state.page === "queue");
  const titleNode = heading.querySelector("h1");
  const subNode = heading.querySelector("p");
  if (titleNode) {
    titleNode.textContent = title;
    titleNode.title = title;
  }
  if (subNode) subNode.textContent = sub;
}

function themeUiState() {
  const isDark = state.theme === "dark";
  return {
    isDark,
    themeLabel: isDark ? "Light Mode" : "Dark Mode",
    themeIcon: isDark ? "fa-sun" : "fa-moon",
  };
}

function profileMenuMarkup() {
  return `<div class="profile-menu"><button data-profile><i class="fa-regular fa-user"></i>My Profile</button><button data-logout><i class="fa-solid fa-arrow-right-from-bracket"></i>Logout</button><button data-exit-app><i class="fa-solid fa-power-off" aria-hidden="true"></i>Exit App</button></div>`;
}

function syncTopbarProfileMenu() {
  const wrap = document.querySelector(".topbar-profile-wrap");
  const button = wrap?.querySelector(".topbar-profile");
  button?.setAttribute("aria-expanded", String(state.profileOpen));
  wrap?.querySelector(".profile-menu")?.remove();
  if (state.profileOpen && wrap) {
    wrap.insertAdjacentHTML("beforeend", profileMenuMarkup());
  }
}

function closeTopbarProfileMenu(restoreFocus = false) {
  if (!state.profileOpen) return;
  state.profileOpen = false;
  syncTopbarProfileMenu();
  if (restoreFocus) document.querySelector("[data-profile-toggle]")?.focus({ preventScroll: true });
}

function syncThemeControls() {
  const { isDark, themeIcon, themeLabel } = themeUiState();
  document.querySelectorAll("[data-theme-toggle]").forEach((button) => {
    button.setAttribute("aria-label", themeLabel);
    button.setAttribute("aria-pressed", String(isDark));
    button.dataset.tooltip = themeLabel;
    const icon = button.querySelector("i");
    if (icon) icon.className = `fa-regular ${themeIcon}`;
    if (!button.classList.contains("theme-toggle")) {
      button.innerHTML = `<i class="fa-regular ${themeIcon}"></i>${themeLabel}`;
    }
  });
}

function syncNotificationBadge() {
  const button = document.querySelector(".notification-btn");
  if (!button) return;
  button.querySelector(".notification-badge")?.remove();
  const unread = unreadNotifications();
  button.classList.toggle("has-unread", unread > 0);
  button.setAttribute("aria-label", unread ? `Notifications, ${unread} unread` : "Open notifications");
  if (unread) {
    button.insertAdjacentHTML(
      "beforeend",
      notificationBadgeMarkup(unread),
    );
  }
}

function syncSidebarOpen() {
  document
    .querySelector(".sidebar")
    ?.classList.toggle("open", Boolean(state.sidebarOpen));
  document
    .querySelector(".sidebar-overlay")
    ?.classList.toggle("open", Boolean(state.sidebarOpen));
}

function syncWorkspaceSidebar() {
  const sidebarList = document.querySelector(".nav-list");
  const previousScrollTop = sidebarList?.scrollTop || 0;
  document.querySelectorAll(".nav-list [data-nav]").forEach((button) => {
    const id = button.dataset.nav;
    const expanded =
      id === "access"
        ? Boolean(state.accessMenuOpen)
        : id === "schedule"
          ? Boolean(state.scheduleMenuOpen)
          : id === "appointments"
            ? Boolean(state.appointmentsMenuOpen)
            : id === "queue"
            ? Boolean(state.queueMenuOpen)
              : id === "records" ? Boolean(state.recordsMenuOpen ?? (state.page === "records"))
                : id === "inventory" ? Boolean(state.inventoryMenuOpen ?? (state.page === "inventory"))
                  : id === "logs" ? Boolean(state.logsMenuOpen ?? (state.page === "logs"))
                    : id === "reports" ? Boolean(state.reportsMenuOpen ?? (state.page === "reports")) : false;
    const hasSubnav = ["access", "schedule", "appointments", "queue", "records", "inventory", "logs", "reports"].includes(id);
    button.classList.toggle("active", !hasSubnav && state.page === id);
    button.classList.toggle("expanded", expanded);
    if (hasSubnav) {
      button.setAttribute("aria-expanded", String(expanded));
    }
  });
  document
    .querySelector(".access-subnav")
    ?.classList.toggle("open", Boolean(state.accessMenuOpen));
  document
    .querySelector(".schedule-subnav")
    ?.classList.toggle("open", Boolean(state.scheduleMenuOpen));
  document
    .querySelector(".appointments-subnav")
    ?.classList.toggle("open", Boolean(state.appointmentsMenuOpen));
  document
    .querySelector(".queue-subnav")
    ?.classList.toggle("open", Boolean(state.queueMenuOpen));
  document.querySelector("#medicalRecordsMenu")?.classList.toggle("open", Boolean(state.recordsMenuOpen ?? (state.page === "records")));
  document.querySelector(".inventory-subnav")?.classList.toggle("open", Boolean(state.inventoryMenuOpen ?? (state.page === "inventory")));
  document.querySelector(".system-logs-subnav")?.classList.toggle("open", Boolean(state.logsMenuOpen ?? (state.page === "logs")));
  const reportsMenu = document.querySelector("#workspaceReportsMenu");
  if (reportsMenu) {
    reportsMenu.classList.toggle("open", Boolean(state.reportsMenuOpen ?? (state.page === "reports")));
    const report = state.page === "reports" ? workspaceReportsState() : null;
    const category = workspaceReportCategory(report?.selection);
    const busy = Boolean(report && workspaceReportBusy());
    reportsMenu.querySelectorAll("[data-workspace-report-nav]").forEach(button => {
      const active = Boolean(report && button.dataset.workspaceReportNav === category);
      button.classList.toggle("active", active);
      button.setAttribute("aria-current", active ? "page" : "false");
      button.disabled = busy;
    });
  }
  document.querySelectorAll("[data-system-log-section]").forEach(button => {
    const active = state.page === "logs" && button.dataset.systemLogSection === state.systemLogSection;
    button.classList.toggle("active", active);
    button.setAttribute("aria-current", active ? "page" : "false");
    button.disabled = Boolean(state.systemLogExportBusy);
  });
  document.querySelectorAll(".nav-list [data-medical-records-view]").forEach(button => {
    const section = ["history", "mape_history"].includes(state.medicalRecordsView) ? "history" : "approval";
    const active = state.page === "records" && button.dataset.medicalRecordsView === section;
    button.classList.toggle("active", active);
    button.setAttribute("aria-current", active ? "page" : "false");
  });
  document.querySelectorAll("[data-inventory-section]").forEach(button => {
    const active = state.page === "inventory" && button.dataset.inventorySection === state.inventoryView;
    button.classList.toggle("active", active);
    button.setAttribute("aria-current", active ? "page" : "false");
  });
  document.querySelectorAll("[data-access-view]").forEach((button) => {
    button.classList.toggle(
      "active",
      isAccountAccessPage(state.page) && button.dataset.accessView === currentAccountAccessView(),
    );
  });
  document.querySelectorAll("[data-schedule-view]").forEach((button) => {
    button.classList.toggle(
      "active",
      state.page === "schedule" && button.dataset.scheduleView === state.filter,
    );
  });
  document.querySelectorAll("[data-appointment-section]").forEach((button) => {
    button.classList.toggle(
      "active",
      state.page === "appointments" &&
        button.dataset.appointmentSection === (state.appointmentListView === "history" ? "history" : state.appointmentView),
    );
  });
  document.querySelectorAll("[data-queue-view]").forEach((button) => {
    button.classList.toggle(
      "active",
      state.page === "queue" && button.dataset.queueView === (state.filter === "history" ? "history" : "ongoing"),
    );
  });
  document
    .querySelector(".nav-list")
    ?.classList.toggle(
      "has-open-subnav",
      Boolean(
        state.accessMenuOpen ||
          state.scheduleMenuOpen ||
          state.appointmentsMenuOpen ||
          state.queueMenuOpen ||
          state.inventoryMenuOpen ||
          (state.logsMenuOpen ?? (state.page === 'logs')) ||
          (state.reportsMenuOpen ?? (state.page === "reports")) ||
          (state.recordsMenuOpen ?? (state.page === "records")),
      ),
    );
  syncTopbarProfileMenu();
  if (sidebarList) {
    sidebarList.scrollTop = Math.min(previousScrollTop, Math.max(0, sidebarList.scrollHeight - sidebarList.clientHeight));
    state.navScrollTop = sidebarList.scrollTop;
  }
}

function renderWorkspacePageInPlace({ keepWorkspaceScroll = true } = {}) {
  const shell = document.querySelector(".app-shell");
  const pageContent = document.querySelector("#pageContent");
  if (state.screen !== "app" || !shell || !pageContent) {
    render({ keepWorkspaceScroll });
    return;
  }

  const pageChanged = updateRenderedWorkspacePage();
  if (canRefreshHumanChatInPlace(pageChanged)) {
    refreshHumanChatInPlace();
    return;
  }
  if (canRefreshDashboardInPlace(pageChanged)) {
    refreshDashboardInPlace();
    return;
  }
  if (pageChanged || state.page !== "dashboard") {
    destroyDashboardCharts();
  }

  const navList = document.querySelector(".nav-list");
  const appMain = document.querySelector(".app-main");
  const scrollState = {
    navTop: navList?.scrollTop || 0,
    mainTop: appMain?.scrollTop || 0,
    windowTop: window.scrollY || document.documentElement.scrollTop || 0,
  };

  persistViewState();
  syncWorkspaceHeading();
  syncWorkspaceSidebar();
  pageContent.innerHTML = renderPage();
  updateClock();
  setTimeout(initPage, 0);
  clearRenderedScreenTransition();

  if (keepWorkspaceScroll) {
    requestAnimationFrame(() => {
      if (navList) navList.scrollTop = scrollState.navTop;
      appMain?.scrollTo?.({ top: scrollState.mainTop, left: 0, behavior: "auto" });
      window.scrollTo({ top: scrollState.windowTop, left: 0, behavior: "auto" });
    });
  } else {
    resetWorkspaceScroll();
  }

  if (pageChanged && state.firebase?.idToken) {
    scheduleRealtimePoll(1200);
  }
}

function renderPage() {
  if (!canAccessDesktopPage(state.page)) return `<div class="empty card">This page is restricted for your account.</div>`;
  const pages = {
    "human-chat": () => window.AlphaHumanChat.markup(),
    dashboard: renderDashboard,
    accounts: renderAccounts,
    records: renderRecords,
    "patient-records": renderRecords,
    schedule: renderSchedule,
    appointments: renderAppointments,
    queue: renderQueue,
    patients: renderPatients,
    inventory: renderInventory,
    logs: renderSystemLogs,
    reports: () => renderClinicReports(),
    access: renderAccess,
  };
  return (pages[state.page] || renderDashboard)();
}

function metric(icon, value, label, color, soft, note = "") {
  return `<article class="metric-card" style="--metric:${color};--metric-soft:${soft}"><div class="metric-icon"><i class="fa-solid ${icon}"></i></div><strong class="metric-value">${value}</strong><span class="metric-label">${label}</span>${note ? '<small class="metric-note">' + esc(note) + '</small>' : ''}</article>`;
}
function dashboardList(title, rows) {
  const content = rows.length
    ? rows
        .map(
          ([num, name, status]) =>
            `<div class="list-item${String(num || "").length > 8 ? " activity-wide-label" : ""}"><span class="mini-number">${esc(num || "—")}</span><div class="grow"><strong>${esc(name || "Patient")}</strong></div>${statusBadge(status)}</div>`,
        )
        .join("")
    : '<div class="empty"><i class="fa-regular fa-folder-open"></i>No records yet.</div>';
  return `<article class="card dashboard-activity-card"><header class="card-header"><h3>${esc(title)}</h3></header><div class="card-body"><div class="list-stack${rows.length ? "" : " is-empty"}">${content}</div></div></article>`;
}
function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good Morning" : h < 18 ? "Good Afternoon" : "Good Evening";
}

function renderAccountsLegacy() {
  if (state.subview === "form") return renderStaffForm();
  const rows = data.staff.filter(
    (s) =>
      (state.filter === "all" || s.status === state.filter) &&
      `${s.name} ${s.id} ${s.email}`
        .toLowerCase()
        .includes(state.search.toLowerCase()),
  );
  return `<div class="section-head" style="margin-top:0"><div><h2>Staff Account Management</h2><p>${data.staff.length} registered team members</p></div><button class="btn" data-staff-create><i class="fa-solid fa-plus"></i> Create Staff Account</button></div><div class="toolbar"><div class="search-box"><i class="fa-solid fa-magnifying-glass"></i><input data-search value="${state.search}" /></div><div class="tabs">${["all", "active", "inactive"].map((x) => `<button class="tab-btn ${state.filter === x ? "active" : ""}" data-filter="${x}">${cap(x)}</button>`).join("")}</div></div><article class="card table-card"><div class="table-scroll"><table><thead><tr><th>Staff ID</th><th>Full Name</th><th>Role</th><th>Email</th><th>Contact</th><th>Schedule</th><th>Status</th><th>Actions</th></tr></thead><tbody>${rows.map((s) => `<tr><td><strong>${s.id}</strong></td><td><div class="cell-title"><div class="avatar small">${initials(s.name)}</div><strong>${s.name}</strong></div></td><td>${s.role}</td><td>${s.email}</td><td>${s.contact}</td><td>${s.schedule}</td><td>${statusBadge(s.status)}</td><td><div class="actions"><button class="action-btn" title="Edit" data-staff-edit="${s.id}"><i class="fa-solid fa-pen"></i></button><button class="action-btn amber" title="Toggle status" data-staff-toggle="${s.id}"><i class="fa-solid fa-toggle-on"></i></button><button class="action-btn purple" title="Reset password" data-reset-password="${s.id}"><i class="fa-solid fa-key"></i></button><button class="action-btn red" title="Delete" data-staff-delete="${s.id}"><i class="fa-solid fa-trash"></i></button></div></td></tr>`).join("")}</tbody></table></div></article>`;
}
function renderStaffFormLegacy() {
  const item = data.staff.find((s) => s.id === state.selectedId) || {};
  return `<div class="section-head" style="margin-top:0"><div><button class="clinic-back-button btn btn-secondary btn-sm" data-back-list><i class="fa-solid fa-arrow-left"></i> Back</button><h2 style="margin-top:15px">${item.id ? "Edit Staff Account" : "Create Staff Account"}</h2><p>Provide the team member’s account and work details.</p></div></div><form id="staffForm" class="card"><div class="card-body" style="padding-top:22px"><div class="form-row"><div class="form-group"><label>Full Name *</label><input name="name" value="${item.name || ""}" required /></div><div class="form-group"><label>Email Address *</label><input name="email" type="email" value="${item.email || ""}" required /></div></div><div class="form-row"><div class="form-group"><label>Contact Number *</label><input name="contact" value="${item.contact || ""}" required /></div><div class="form-group"><label>Role *</label><select name="role" required>${["Nurse", "Receptionist", "Medical Assistant", "Doctor", "Lab Technician"].map((r) => `<option ${item.role === r ? "selected" : ""}>${r}</option>`).join("")}</select></div></div><div class="form-row"><div class="form-group"><label>Schedule *</label><select name="schedule">${["Morning • 7AM–3PM", "Afternoon • 3PM–11PM", "Night • 11PM–7AM"].map((r) => `<option ${item.schedule === r ? "selected" : ""}>${r}</option>`).join("")}</select></div><div class="form-group"><label>Account Status *</label><select name="status"><option value="active" ${item.status !== "inactive" ? "selected" : ""}>Active</option><option value="inactive" ${item.status === "inactive" ? "selected" : ""}>Inactive</option></select></div></div>${!item.id ? `<div class="form-row"><div class="form-group"><label>Username *</label><input name="username" required /></div><div class="form-group"><label>Temporary Password *</label><div class="input-wrap password-field"><input name="password" type="password" minlength="8" required /><button class="eye-btn" type="button" data-toggle-password aria-label="Show password" aria-pressed="false"><i class="fa-regular fa-eye" aria-hidden="true"></i></button></div></div></div>` : ""}<div style="display:flex;justify-content:flex-end;gap:9px"><button type="button" class="btn btn-secondary" data-back-list>Cancel</button><button class="btn">${item.id ? "Save Changes" : "Create Account"}</button></div></div></form>`;
}

function openClinicAccountCreation() {
  if (state.role !== "admin") {
    toast("Only an administrator can create clinic accounts.", "error");
    return false;
  }
  state.subview = "form";
  state.selectedId = null;
  state.formDirty = false;
  renderAtWorkspaceTop();
  document.querySelector("#clinicAccountName")?.focus({ preventScroll: true });
  return true;
}

function desktopAccountRows() {
  const typeFilter = state.accountTypeFilter || "all";
  const search = state.search.trim().toLowerCase();
  const rows = data.staff.filter(
    (staff) =>
      (state.filter === "all" || staff.status === state.filter) &&
      (typeFilter === "all" || clinicAccountTypeLabel(staff) === typeFilter) &&
      `${staff.name} ${staff.id} ${staff.email} ${clinicAccountTypeLabel(staff)}`
        .toLowerCase()
        .includes(search),
  ).sort((left, right) => String(left.name || "").trim().localeCompare(String(right.name || "").trim(), "en", { sensitivity: "base", numeric: true }));
  const adminNumbers = desktopAdministratorNumbers();
  const countsByType = new Map();
  return rows.map((staff) => {
    const adminNumber = adminNumbers.get(staff.id);
    if (adminNumber) return { staff, displayId: adminNumber };
    const accountType = clinicAccountTypeLabel(staff);
    const number = (countsByType.get(accountType) || 0) + 1;
    countsByType.set(accountType, number);
    const prefix = /^([A-Z]+)-\d+$/i.exec(String(staff.id || ""))?.[1] ||
      ({ Doctor: "DOC", Nurse: "NRS" }[accountType] || "STF");
    const displayId = prefix.toUpperCase() + "-" + String(number).padStart(3, "0");
    return { staff, displayId };
  });
}

function renderAccounts() {
  if (state.role !== "admin") return `<div class="empty card">Administrator access required.</div>`;
  if (state.subview === "form") return renderStaffForm();
  const accountTypes = ["Admin", "Staff", "Doctor"];
  const typeFilter = state.accountTypeFilter || "all";
  const rows = desktopAccountRows();
  const tableRows = rows
    .map(({ staff, displayId }) => {
      const isOwnAccount = Boolean(state.firebase?.uid && staff.userId === state.firebase.uid);
      const photoSource = isOwnAccount ? desktopAccountPhoto(staff) : "";
      const fallback = esc(initials(staff.name) || "?");
      const avatar = photoSource ? `<img class="profile-avatar-image" data-profile-photo data-fallback="${fallback}" src="${photoSource}" alt="">` : fallback;
      return `<tr><td class="account-id-cell"><strong title="${esc(staff.id)}">${esc(displayId)}</strong></td><td><div class="cell-title"><div class="avatar small">${avatar}</div><div><strong title="${esc(staff.name)}">${esc(staff.name)}</strong>${isOwnAccount ? '<small class="account-you">You · signed in</small>' : ""}</div></div></td><td>${statusBadge(clinicAccountTypeLabel(staff).toLowerCase())}</td><td title="${esc(staff.email)}">${esc(staff.email)}</td><td title="${esc(staff.contact || "—")}">${esc(staff.contact || "—")}</td><td>${statusBadge(staff.status)}</td><td class="account-actions-cell"><div class="actions"><button class="btn btn-secondary btn-sm account-edit-button" aria-label="Edit ${esc(staff.name)}" data-staff-edit="${esc(staff.id)}">Edit account</button></div></td></tr>`;
    })
    .join("");

  const counts = accountTypes.map((type) => {
    const count = data.staff.filter((staff) => clinicAccountTypeLabel(staff) === type).length;
    return queueMetric(type === "Admin" ? "fa-user-shield" : type === "Doctor" ? "fa-user-doctor" : type === "Nurse" ? "fa-user-nurse" : "fa-users", count, type === "Staff" ? "Staff" : `${type}s`, type === "Admin" ? "#8b5cf6" : "#0f9f8f");
  }).join("");
  return `<div class="metrics-grid account-stats">${counts}</div>
    <div class="toolbar accounts-toolbar">
      <div class="accounts-toolbar-main">
        <div class="account-search-bar" role="search" aria-label="Search and filter clinic accounts">
          <div class="search-box"><i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i><input data-search aria-label="Search clinic accounts" placeholder="Search accounts" value="${esc(state.search)}" /></div>
          <select data-filter-select data-account-status-filter aria-label="Filter account status">${[["all", "All statuses"], ["active", "Active"], ["inactive", "Inactive"]].map(([value, label]) => `<option value="${value}" ${state.filter === value ? "selected" : ""}>${label}</option>`).join("")}</select>
        </div>
        <select data-account-type-filter aria-label="Filter account type"><option value="all">All account types</option>${accountTypes.map((type) => `<option value="${type}" ${typeFilter === type ? "selected" : ""}>${type}</option>`).join("")}</select>
        <button type="button" class="btn account-create-button" data-staff-create><span class="account-add-icon" aria-hidden="true">+</span><span>Add Account</span></button>
      </div>
    </div>
    <p class="account-results muted">Showing ${rows.length} of ${data.staff.length} registered account${data.staff.length === 1 ? "" : "s"}.</p><article class="card table-card"><div class="table-scroll accounts-scroll" tabindex="0" role="region" aria-label="Registered accounts, scroll for more"><table class="accounts-table"><thead><tr><th>Account ID</th><th>Full Name</th><th>Account Type</th><th>Email</th><th>Contact</th><th>Status</th><th class="account-actions-heading">Actions</th></tr></thead><tbody>${tableRows || '<tr><td colspan="7"><div class="empty">No accounts match these filters. Clear the filters to see other accounts.</div></td></tr>'}</tbody></table></div></article>`;
}

function clinicAccountTypeLabel(account = {}) {
  const canonicalRole = String(account.accountRole || "").trim().toLowerCase();
  const rawValues = [
    account.accountType,
    account.accountRole,
    account.role,
    account.jobTitle,
    account.type,
  ].map((value) => String(value || "").trim().toLowerCase());
  const rawType = rawValues.join(" ");

  if (
    canonicalRole === "admin" ||
    (!canonicalRole && (
      rawValues.includes("admin") ||
      rawType.includes("administrator") ||
      String(account.id || account.accountId || "").startsWith("ADM-")
    ))
  ) {
    return "Admin";
  }

  if (rawValues.includes("doctor") || rawType.includes("physician")) {
    return "Doctor";
  }

  if (rawValues.includes("nurse") || rawType.includes("nursing")) {
    return "Nurse";
  }

  return "Staff";
}

function clinicJobTitleForAccountType(accountType) {
  const label = clinicAccountTypeLabel({ accountType });
  if (label === "Admin") return "System Administrator";
  if (label === "Doctor") return "Doctor";
  if (label === "Nurse") return "Nurse";
  return "Staff";
}

function canDeleteDesktopAccount(account) {
  return Boolean(account?.userId && (clinicAccountTypeLabel(account) !== "Admin" || data.staff.some(other =>
    other.userId && other.userId !== account.userId && clinicAccountTypeLabel(other) === "Admin" && other.status === "active")));
}

function desktopAccountPhoto(account) {
  const isOwnAccount = state.firebase?.uid && account.userId === state.firebase.uid;
  const profile = state.role === "admin" ? data.adminProfile : data.profile;
  return isOwnAccount ? profilePhotoSource(profile?.photo ?? account.photoURL) : "";
}

function desktopAdministratorNumbers() {
  const admins = data.staff.filter(account => clinicAccountTypeLabel(account) === "Admin");
  admins.sort((a, b) => String(a.id).localeCompare(String(b.id), "en", { numeric: true }));
  return new Map(admins.map((account, index) => [account.id, "ADM-" + String(index + 1).padStart(3, "0")]));
}

function renderStaffForm() {
  const item = data.staff.find((staff) => staff.id === state.selectedId) || {};
  const editing = Boolean(item.id);
  const accountType = clinicAccountTypeLabel(item);
  const accountTypeOptions = editing ? [accountType] : ["Staff", "Doctor", "Admin"];
  const canDelete = editing && canDeleteDesktopAccount(item);
  const deleteHint = !item.userId ? "Reload this account before deleting it." : "At least one active administrator must remain.";
  const deleteAccount = editing ? `<div class="account-delete-controls"><button type="button" class="btn btn-danger" data-staff-delete="${esc(item.id)}"${canDelete ? "" : ' disabled aria-describedby="accountDeleteHint"'}><i class="fa-solid fa-trash" aria-hidden="true"></i> Delete Account</button>${canDelete ? "" : `<small id="accountDeleteHint" class="muted">${deleteHint}</small>`}</div>` : "";
  const photo = editing && desktopAccountPhoto(item);
  const placeholder = '<i class="fa-solid fa-user" aria-hidden="true"></i>';
  const avatar = photo ? `<img class="profile-avatar-image" src="${photo}" alt="Profile photo">` : placeholder;
  const displayId = editing
    ? desktopAccountRows().find((row) => row.staff.id === item.id)?.displayId || desktopAdministratorNumbers().get(item.id) || item.id
    : "";
  const accountSummary = editing
    ? `<div class="profile-inline-identity account-edit-summary" aria-label="Account being edited"><div class="avatar">${avatar}</div><h3>${esc(item.name || "Clinic account")}</h3><p class="muted">${esc(accountType === "Admin" ? "Administrator" : clinicJobTitleForAccountType(accountType))} &middot; ${esc(displayId)}</p></div>`
    : "";

  return `${editing ? '<div class="account-edit-shell">' : '<div class="account-create-shell">'}<div class="section-head${editing ? "" : " account-create-heading"}" style="margin-top:0"><div><button class="clinic-back-button btn btn-secondary btn-sm" data-back-list><i class="fa-solid fa-arrow-left" aria-hidden="true"></i> Back</button><h2 style="margin-top:15px">${editing ? "Edit Clinic Account" : "Add Account"}</h2></div>${deleteAccount}</div>
    ${editing ? '<div class="profile-layout profile-update-layout account-edit-layout">' : ""}
    <form id="staffForm" class="card account-edit-form${editing ? "" : " account-create-form"}">${editing ? "" : '<div class="card-header"><h3 id="clinicAccountDetailsTitle">Personal Information</h3></div>'}<div class="card-body"><section class="profile-section" data-account-section="details" aria-labelledby="clinicAccountDetailsTitle">
      ${editing ? accountSummary + '<h3 id="clinicAccountDetailsTitle" class="profile-section-title">Personal Information</h3>' : ""}
      <div class="form-row"><div class="form-group account-floating-field"><input id="clinicAccountName" name="name" autocomplete="name" placeholder=" " value="${esc(item.name || "")}" required /><label for="clinicAccountName">Full Name</label></div><div class="form-group account-floating-field"><input id="clinicAccountEmail" name="email" type="email" autocomplete="email" placeholder=" " value="${esc(item.email || "")}" ${editing ? "readonly" : ""} required /><label for="clinicAccountEmail">Email Address</label>${editing ? '<small class="muted">The sign-in email stays linked to this registered account.</small>' : ""}</div></div>
      <div class="form-row"><div class="form-group account-floating-field"><input id="clinicAccountContact" name="contact" type="tel" autocomplete="tel" placeholder=" " value="${esc(item.contact || "")}" required /><label for="clinicAccountContact">Contact Number</label></div><div class="form-group account-floating-field"><select id="clinicAccountType" name="role" required ${editing ? "disabled" : ""}>${accountTypeOptions.map((role) => `<option ${accountType === role ? "selected" : ""}>${role}</option>`).join("")}</select><label for="clinicAccountType">Account Type</label>${editing ? `<input type="hidden" name="role" value="${accountType}" />` : ""}</div></div>
      <input type="hidden" name="status" value="${esc(item.status || "active")}" />
      </section>
      <section class="profile-section" data-account-section="password" ${editing ? "" : 'data-confirmed="false"'} aria-labelledby="clinicAccountPasswordTitle"><h2 class="account-security-title">Security Settings</h2><h3 id="clinicAccountPasswordTitle" class="profile-section-title">${editing ? "Change Password" : "Create Password"}</h3>
      <div class="form-row"><div class="form-group"><div class="input-wrap password-field account-floating-field"><input id="clinicAccountPassword" name="password" type="password" autocomplete="new-password" placeholder=" " aria-describedby="clinicAccountPasswordRules" minlength="8" maxlength="128" ${editing ? "" : "required"} /><label for="clinicAccountPassword">${editing ? "New Password" : "Password"}</label><button class="eye-btn" type="button" data-toggle-password aria-label="Show password" aria-pressed="false"><i class="fa-regular fa-eye" aria-hidden="true"></i></button></div></div><div class="form-group"><div class="input-wrap password-field account-floating-field"><input id="clinicAccountConfirmPassword" name="confirmPassword" type="password" autocomplete="new-password" placeholder=" " minlength="8" maxlength="128" ${editing ? "" : "required"} /><label for="clinicAccountConfirmPassword">Confirm Password</label><button class="eye-btn" type="button" data-toggle-password aria-label="Show password" aria-pressed="false"><i class="fa-regular fa-eye" aria-hidden="true"></i></button></div></div></div>
      <ul id="clinicAccountPasswordRules" class="reset-password-rules profile-password-rules account-password-rules" aria-label="Password requirements">${desktopAccountPasswordRules().map((rule) => `<li data-account-password-rule="${rule.id}" aria-label="${esc(rule.label)}: not met"><span class="reset-rule-dot" aria-hidden="true"></span><span>${esc(rule.label)}</span></li>`).join("")}</ul>${editing ? '<div class="profile-section-actions account-edit-section-actions"><p class="account-confirm-status" data-account-edit-status aria-live="polite"></p><button class="btn" type="button" data-account-edit-confirm="password" aria-pressed="false" aria-label="Confirm password change">Confirm</button></div>' : '<div class="profile-section-actions account-create-section-actions"><p class="account-confirm-status" data-account-confirm-status="password" aria-live="polite"></p><button class="btn" type="button" data-account-create-confirm="password" aria-describedby="clinicAccountPasswordRules" aria-pressed="false">Confirm</button></div>'}
      </section>
      <section class="profile-section" data-account-section="pin" ${editing ? "" : 'data-confirmed="false"'} aria-labelledby="clinicAccountPinTitle">
      <h3 id="clinicAccountPinTitle" class="profile-section-title">Account PIN</h3>
      <div class="form-row ${editing ? "three" : ""}">
        ${editing ? `<div class="form-group"><div class="input-wrap password-field account-floating-field"><input id="clinicAccountCurrentPin" name="currentPin" type="password" inputmode="numeric" pattern="[0-9]{6}" minlength="6" maxlength="6" autocomplete="off" placeholder=" "><label for="clinicAccountCurrentPin">Your Admin PIN</label><button class="eye-btn" type="button" data-toggle-password data-toggle-label="PIN" aria-label="Show PIN" aria-pressed="false">${desktopResetIcon("eye")}</button></div></div>` : ""}
        <div class="form-group"><div class="input-wrap password-field account-floating-field"><input id="clinicAccountPin" name="pin" type="password" inputmode="numeric" pattern="[0-9]{6}" minlength="6" maxlength="6" autocomplete="off" placeholder=" " ${editing ? "" : "required"}><label for="clinicAccountPin">Create PIN</label><button class="eye-btn" type="button" data-toggle-password data-toggle-label="PIN" aria-label="Show PIN" aria-pressed="false">${editing ? desktopResetIcon("eye") : '<i class="fa-regular fa-eye" aria-hidden="true"></i>'}</button></div></div>
        <div class="form-group"><div class="input-wrap password-field account-floating-field"><input id="clinicAccountConfirmPin" name="confirmPin" type="password" inputmode="numeric" pattern="[0-9]{6}" minlength="6" maxlength="6" autocomplete="off" placeholder=" " ${editing ? "" : "required"}><label for="clinicAccountConfirmPin">Confirm PIN</label><button class="eye-btn" type="button" data-toggle-password data-toggle-label="PIN" aria-label="Show PIN" aria-pressed="false">${editing ? desktopResetIcon("eye") : '<i class="fa-regular fa-eye" aria-hidden="true"></i>'}</button></div></div>
      </div>${editing ? '<div class="profile-section-actions account-edit-section-actions"><p class="account-confirm-status" data-account-edit-status aria-live="polite"></p><button class="btn" type="button" data-account-edit-confirm="pin" aria-pressed="false" aria-label="Confirm account PIN">Confirm</button></div>' : '<div class="profile-section-actions account-create-section-actions"><p class="account-confirm-status" data-account-confirm-status="pin" aria-live="polite"></p><button class="btn" type="button" data-account-create-confirm="pin" aria-pressed="false">Confirm</button></div>'}
      </section>
      <div class="form-actions account-edit-actions"><span class="toolbar-spacer"></span><div class="account-edit-save-actions"><button type="button" class="btn btn-secondary" data-back-list>Cancel</button><button type="submit" class="btn${editing ? "" : " account-create-submit"}"${editing ? ' data-account-edit-save formnovalidate' : ' data-account-create-submit aria-disabled="true" disabled'}>${editing ? "Save Changes" : "Add Account"}</button></div></div>
    </div></form>${editing ? "</div></div>" : "</div>"}`;
}

function renderQueueLegacy() {
  const statuses = [
    "all",
    "waiting",
    "called",
    "in_consultation",
    "completed",
    "skipped",
    "cancelled",
  ];
  const rows = data.queue.filter(
    (q) => state.filter === "all" || q.status === state.filter,
  );
  const serving = data.queue.filter(isQueueEntryServing);
  const next = nextAvailableQueueEntry();
  return `<div class="toolbar"><button class="btn" data-queue-add-patient><i class="fa-solid fa-user-plus"></i> Add Patient</button><button class="btn" data-tv-display><i class="fa-solid fa-tv"></i> TV Display</button><span class="toolbar-spacer"></span></div><div class="metrics-grid queue-stats">${queueMetric("fa-stethoscope", serving.length, "Patients Serving", "#2563eb")}${queueMetric("fa-forward", next?.queueNo || "—", "Next Available", "#06b6d4")}${queueMetric("fa-hourglass-half", queueCount("waiting"), "Total Waiting", "#f59e0b")}${queueMetric("fa-circle-check", queueCount("completed"), "Completed", "#22c55e")}${queueMetric("fa-forward-step", queueCount("skipped"), "Skipped", "#64748b")}</div><div class="section-head"><div><h2>Patient Queue</h2></div></div><div class="tabs" style="margin-bottom:14px">${statuses.map((x) => `<button class="tab-btn ${state.filter === x ? "active" : ""}" data-filter="${x}">${cap(x)}${x !== "all" ? ` (${queueCount(x)})` : ""}</button>`).join("")}</div><article class="card table-card queue-table-card"><div class="table-scroll queue-table-scroll"><table class="queue-table"><colgroup><col class="queue-number-col"><col class="queue-patient-col"><col class="queue-service-col"><col class="queue-floor-col"><col class="queue-room-col"><col class="queue-status-col"><col class="queue-actions-col"></colgroup><thead><tr><th>Queue No.</th><th>Patient Name</th><th>Current Service</th><th>Current Floor</th><th>Room / Department</th><th>Status</th><th class="queue-actions-heading">Actions</th></tr></thead><tbody>${rows.length ? rows.map((q) => `<tr><td><span class="mini-number">${q.queueNo}</span></td><td><strong>${q.patientName}</strong></td><td>${esc(q.serviceName || "Clinic visit")}</td><td><strong>${esc(q.floor || "Unassigned")}</strong></td><td>${esc(q.room || q.department || "—")}</td><td>${statusBadge(q.journeyStatus || q.status)}</td><td class="queue-actions-cell"><div class="actions">${queueActions(q)}</div></td></tr>`).join("") : '<tr><td colspan="7"><div class="empty">No patients in this queue.</div></td></tr>'}</tbody></table></div></article>`;
}
function renderQueue() {
  const queueView = state.filter === "history" ? "history" : "ongoing";
  const ongoingRows = queueRowsForView("ongoing");
  const historyRows = queueRowsForView("history");
  const isHistoryView = queueView === "history";
  const services = isHistoryView ? queueHistoryServiceOptions(historyRows) : [];
  if (isHistoryView) {
    if (!["all", "completed", "cancelled"].includes(state.queueHistoryStatusFilter)) state.queueHistoryStatusFilter = "all";
    if (!["all", ...services].includes(state.queueHistoryServiceFilter)) state.queueHistoryServiceFilter = "all";
  }
  const rows = isHistoryView
    ? queueHistoryRows(historyRows)
    : ongoingRows;
  const serving = data.queue.filter(isQueueEntryServing);
  const called = data.queue.filter((entry) => entry.status === "called" || entry.status === "waiting" && entry.journeyStatus === "proceed_to_floor").length;
  const waiting = data.queue.filter((entry) => entry.status === "waiting" && entry.journeyStatus !== "proceed_to_floor").length;
  const emptyMessage = isHistoryView
    ? "No matching completed or cancelled queue entries."
    : "No patients are currently in the queue.";
  const tableRows = rows.length
    ? rows.map((q) => {
      const date = isHistoryView ? queueHistoryDateKey(q) : "";
      const dateCell = isHistoryView ? `<td class="queue-date-cell" data-label="Queue date">${date ? `<time datetime="${esc(date)}">${esc(AlphaHistoryActivity.dayLabel(date))}</time>` : '<span class="queue-date-empty">Not recorded</span>'}</td>` : "";
      return `<tr><td data-label="Queue No."><span class="mini-number">${esc(q.queueNo)}</span></td><td data-label="Patient Name"><strong>${esc(q.patientName)}</strong></td>${dateCell}<td data-label="Current Service">${esc(q.serviceName || "Clinic visit")}</td><td data-label="Current Floor"><strong>${esc(q.floor || "Unassigned")}</strong></td><td data-label="Room">${esc(q.room || q.department || "—")}</td><td data-label="Status">${statusBadge(isHistoryView ? queueHistoryEntryStatus(q) : queueDisplayStatus(q))}</td><td class="queue-actions-cell" data-label="${isHistoryView ? "Details" : "Actions"}"><div class="actions">${queueActions(q)}</div></td></tr>`;
    }).join("")
    : `<tr class="queue-empty-row"><td colspan="${isHistoryView ? 8 : 7}"><div class="empty">${emptyMessage}</div></td></tr>`;

  const queueTools = !isHistoryView && desktopWorkspaceRole() !== "doctor"
    ? '<div class="queue-page-actions" role="group" aria-label="Queue actions"><button class="btn" data-queue-add-patient>Add Patient</button><button class="btn" data-tv-display>TV Display</button></div>'
    : "";
  const exportActions = isHistoryView
    ? '<div class="system-logs-export-actions queue-history-export-actions" role="group" aria-label="Export filtered queue history">' + [["xlsx", "Excel"], ["pdf", "PDF"]].map(([format, label]) => '<button type="button" class="system-log-export-button" data-queue-history-export="' + format + '" ' + (state.queueHistoryExportBusy || !rows.length ? "disabled" : "") + ' aria-busy="' + (state.queueHistoryExportBusy === format) + '"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><path d="M14 2v6h6M12 11v7m-3-3 3 3 3-3"/></svg><span>' + (state.queueHistoryExportBusy === format ? "Saving..." : "Export to " + label) + '</span></button>').join("") + '</div>'
    : "";
  const topControls = isHistoryView
    ? `<div class="toolbar queue-history-toolbar">
        <div class="queue-history-filter-field queue-history-search"><label for="queueHistorySearch">Search queue history</label><div class="search-box"><i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i><input id="queueHistorySearch" data-search aria-label="Search queue history" placeholder="Search patient, queue number or service..." value="${esc(state.search)}"></div></div>
        <div class="queue-history-filter-field"><label for="queueHistoryStatus">Status</label><select id="queueHistoryStatus" data-queue-history-filter="status"><option value="all">All statuses</option><option value="completed" ${state.queueHistoryStatusFilter === "completed" ? "selected" : ""}>Completed</option><option value="cancelled" ${state.queueHistoryStatusFilter === "cancelled" ? "selected" : ""}>Cancelled</option></select></div>
        <div class="queue-history-filter-field"><label for="queueHistoryService">Service</label><select id="queueHistoryService" data-queue-history-filter="service"><option value="all">All services</option>${services.map(service => `<option value="${esc(service)}" ${state.queueHistoryServiceFilter === service ? "selected" : ""}>${esc(service)}</option>`).join("")}</select></div>
        <div class="queue-history-filter-field"><label for="queueHistoryDate">Queue date</label><input id="queueHistoryDate" type="date" data-queue-history-filter="date" aria-label="Queue date (Asia/Manila)" title="Queue/check-in date (Asia/Manila)" min="0001-01-01" max="9999-12-31" value="${esc(state.queueHistoryDateFilter || "")}"></div>
      </div>`
    : `${queueTools}<div class="metrics-grid queue-stats">${queueMetric("fa-stethoscope", serving.length, "Patients Serving", "#2563eb")}${queueMetric("fa-bullhorn", called, "Patients Called", "#06b6d4")}${queueMetric("fa-hourglass-half", waiting, "Total Waiting", "#f59e0b")}${queueMetric("fa-circle-check", queueCount("completed"), "Completed", "#22c55e")}${queueMetric("fa-ban", queueCount("cancelled"), "Cancelled", "#64748b")}</div>`;
  return `${exportActions}${topControls}<article class="card table-card queue-table-card ${isHistoryView ? "queue-history-table" : ""}"><div class="table-scroll queue-table-scroll"><table class="queue-table"><colgroup><col class="queue-number-col"><col class="queue-patient-col">${isHistoryView ? '<col class="queue-date-col">' : ""}<col class="queue-service-col"><col class="queue-floor-col"><col class="queue-room-col"><col class="queue-status-col"><col class="queue-actions-col"></colgroup><thead><tr><th>Queue No.</th><th>Patient Name</th>${isHistoryView ? '<th scope="col" class="queue-date-heading">Queue date</th>' : ""}<th>Current Service</th><th>Current Floor</th><th>Room / Department</th><th>Status</th><th class="queue-actions-heading">${isHistoryView ? "Details" : "Actions"}</th></tr></thead><tbody>${tableRows}</tbody></table></div></article>`;
}

function queueMetric(icon, value, label, color) {
  return `<article class="card queue-stat"><div class="metric-icon" style="--metric:${color};--metric-soft:${color}15"><i class="fa-solid ${icon}"></i></div><div><strong class="metric-value">${value}</strong><span class="metric-label">${label}</span></div></article>`;
}

async function serviceLocationsDialog() {
  if (state.role !== "admin") return;
  try {
    const result = await AlphaFirebase.serviceCatalog(state.firebase.idToken);
    const rows = result.services || [];
    showModal({title:"Service Locations",wide:true,body:'<p>Select a service to edit its floor and room, or add a service.</p><div class="form-group"><label>Existing service</label><select id="locationExisting"><option value="">Add a service</option>'+rows.map(row=>'<option value="'+esc(row.service_id)+'">'+esc(row.service_name)+'</option>').join('')+'</select></div><form id="serviceLocationForm"><input type="hidden" name="service_id"><div class="form-row">'+[['service_name','Service name'],['floor','Floor'],['room','Room'],['department','Department']].map(([name,label])=>'<div class="form-group"><label>'+label+'</label><input name="'+name+'" required maxlength="160"></div>').join('')+'</div><div class="form-row"><div class="form-group"><label>Estimated duration (minutes)</label><input name="estimated_duration" type="number" min="1" max="480" value="30" required></div><div class="form-group"><label>Status</label><select name="status"><option value="active">Active</option><option value="inactive">Inactive</option></select></div></div><p id="locationError" role="alert"></p></form>',footer:'<button class="btn btn-secondary" data-close-modal>Close</button><button class="btn" type="submit" form="serviceLocationForm">Save Location</button>'});
    document.querySelector('#locationExisting').onchange = event => {
      const row = rows.find(item=>item.service_id === event.target.value) || {};
      const form=document.querySelector('#serviceLocationForm');
      ['service_id','service_name','floor','room','department','estimated_duration','status'].forEach(key=>form.elements.namedItem(key).value = row[key] || (key === 'status' ? 'active' : key === 'estimated_duration' ? 30 : ''));
    };
    document.querySelector('#serviceLocationForm').onsubmit = async event => {
      event.preventDefault(); event.stopImmediatePropagation();
      const values=Object.fromEntries(new FormData(event.target));
      const button=document.querySelector('[form="serviceLocationForm"]'); button.disabled=true;
      try { await AlphaFirebase.saveServiceLocation(state.firebase.idToken,values.service_id || uid('service'),values); toast('Service location saved.'); await serviceLocationsDialog(); }
      catch(error) { document.querySelector('#locationError').textContent=AlphaFirebase.friendlyError(error); }
      finally {button.disabled=false;}
    };
  } catch(error) { toast(AlphaFirebase.friendlyError(error),'error'); }
}

function queueActions(q) {
  if (queueHistoryEntryStatus(q) === "skipped") return "";
  const label = isQueueHistoryEntry(q) ? "View" : "Manage";
  return `<button class="btn btn-secondary btn-sm queue-manage-button" data-queue-manage="${esc(q.id)}">${label}</button>`;
}

function queueActionOptions(q) {
  if (["skipped", "cancelled", "canceled", "completed", "done"].includes(q.status)) return [];
  if (["called", "in_consultation", "in_service", "serving", "in_progress", "being_served", "proceed_to_floor"].includes(q.status) || q.status === "waiting" && q.journeyStatus === "proceed_to_floor") {
    return [["completed", "Complete Queue", "btn-success", "fa-circle-check"]];
  }
  const destinationBusy = isQueueDestinationOccupied(q);
  if (q.appointmentServiceId) return q.status === "waiting" && !destinationBusy ? [["called", "Call Patient", "btn-warning", "fa-bullhorn"]] : [];
  if (q.status === "waiting") return destinationBusy ? [] : [["called", "Call Patient", "btn-warning", "fa-bullhorn"], ["cancelled", "Cancel Queue", "btn-danger", "fa-ban"]];
  return [];
}

function queueDisplayStatus(q) {
  const status = String(q.status || q._canonicalStatus || "").trim().toLowerCase().replace(/[\s-]+/g, "_");
  if (["in_service", "serving", "in_progress", "being_served", "in_consultation"].includes(status)) return "in_consultation";
  if (["completed", "done"].includes(status)) return "completed";
  if (["cancelled", "canceled"].includes(status)) return "cancelled";
  if (["waiting", "called"].includes(status) && ["proceed_to_floor", "transferred_to_next_service"].includes(q.journeyStatus)) return q.journeyStatus;
  return status || q.journeyStatus || "";
}
function queueDetailData(q) {
  // Check-in/creation timestamps describe this ticket, not the current time or
  // its most recent status update. A date-only legacy record has no known time.
  const recordedAt = [q.checkedInAt, q.createdAt].find(value =>
    (typeof value === "number" && value > 0 || typeof value === "string" && /^\d{4}-\d{2}-\d{2}T/.test(value)) && Number.isFinite(new Date(value).getTime()));
  const timestamp = recordedAt ? new Date(recordedAt) : null;
  const legacyDate = typeof q.queueDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(q.queueDate) ? new Date(q.queueDate + "T00:00:00Z") : null;
  const validLegacyDate = legacyDate && Number.isFinite(legacyDate.getTime()) && legacyDate.toISOString().slice(0, 10) === q.queueDate;
  const date = timestamp ? new Intl.DateTimeFormat("en-PH", { timeZone: "Asia/Manila", month: "short", day: "numeric", year: "numeric" }).format(timestamp)
    : validLegacyDate ? new Intl.DateTimeFormat("en-PH", { timeZone: "UTC", month: "short", day: "numeric", year: "numeric" }).format(legacyDate) : "Not recorded";
  const time = timestamp ? new Intl.DateTimeFormat("en-PH", { timeZone: "Asia/Manila", hour: "2-digit", minute: "2-digit", hour12: true }).format(timestamp) : "Not recorded";
  const wait = Number(q.estimatedWaitMinutes || 0);
  return { queueNo: String(q.queueNo || "—"), patientName: String(q.patientName || "Patient"), service: String(q.serviceName || "Clinic service"),
    status: cap(queueDisplayStatus(q)), estimatedWait: Number.isFinite(wait) && wait >= 0 ? `${wait} minutes` : "Not recorded",
    date, time, floor: String(q.floor || "Not assigned"), room: String(q.room || q.department || "Not assigned"), nextService: String(q.nextService || "No next service") };
}
function syncQueueDetailPdfControl() {
  const button = modalRoot.querySelector("[data-queue-detail-pdf]");
  if (!button) return;
  button.disabled = Boolean(state.queueDetailPdfBusy);
  button.setAttribute("aria-busy", String(Boolean(state.queueDetailPdfBusy)));
  button.textContent = state.queueDetailPdfBusy ? "Saving..." : "Export PDF";
}
async function exportQueueDetailPdf(id) {
  const view = state.queueDetailView;
  if (state.screen !== "app" || !["admin", "staff"].includes(state.role) || state.queueDetailPdfBusy || !view?.allowPdf || view.id !== String(id) || !modalRoot.querySelector(".queue-detail-modal")) return false;
  const owner = state.firebase?.uid, generation = state.syncGeneration || 0;
  if (!owner || !state.firebase?.idToken || view.owner !== owner || view.generation !== generation) { toast("Sign in and reopen the queue details before exporting.", "error"); return false; }
  if (!window.desktopBridge?.exportQueueDetailPdf) { toast("Restart Alphastar Desktop to load queue detail PDF exports.", "error"); return false; }
  const operation = {}; state.queueDetailPdfOperation = operation; state.queueDetailPdfBusy = true; syncQueueDetailPdfControl();
  const isCurrent = () => state.screen === "app" && owner === state.firebase?.uid && generation === (state.syncGeneration || 0) && ["admin", "staff"].includes(state.role) && state.queueDetailView === view;
  try {
    const result = await window.desktopBridge.exportQueueDetailPdf({ record: { ...view.record } });
    if (!isCurrent() || result?.canceled) return false;
    if (!result?.ok) throw Error(result?.error || "Queue details could not be saved.");
    toast(result.dialogOpened ? "Android print options opened. Choose a printer or Save as PDF." : "PDF saved: " + result.filename); return true;
  } catch (error) { if (isCurrent()) toast(error.message || "Queue details could not be saved.", "error"); return false; }
  finally { if (state.queueDetailPdfOperation === operation) { state.queueDetailPdfBusy = false; delete state.queueDetailPdfOperation; syncQueueDetailPdfControl(); } }
}
function queueManagementDialog(id, { readOnly = false, refresh = false } = {}) {
  const q = data.queue.find((entry) => String(entry.id) === String(id));
  if (!q) return toast("Queue entry was not found. Refresh the queue and try again.", "error");
  const existing = refresh && state.queueDetailView?.id === String(id) ? modalRoot.querySelector(".queue-detail-modal") : null;
  if (existing) readOnly = state.queueDetailView.allowPdf;
  const actions = readOnly ? [] : queueActionOptions(q);
  const destinationBusy = isQueueDestinationOccupied(q);
  const status = queueDisplayStatus(q);
  const detail = queueDetailData(q);
  if (existing) state.queueDetailView.record = detail;
  else { delete state.queueAction; state.queueDetailView = { id: String(q.id), record: detail, allowPdf: readOnly, owner: state.firebase?.uid || "", generation: state.syncGeneration || 0 }; }
  const actionButtons = actions.map(([nextStatus, label]) => `<button type="button" class="btn queue-detail-action" data-queue-status="${esc(q.id)}" data-status="${nextStatus}">${esc(label)}</button>`).join("");
  const pdfButton = readOnly ? `<button type="button" class="btn btn-secondary" data-queue-detail-pdf="${esc(q.id)}" ${state.queueDetailPdfBusy ? 'disabled aria-busy="true"' : 'aria-busy="false"'}>${state.queueDetailPdfBusy ? "Saving..." : "Export PDF"}</button>` : "";
  const actionNote = !readOnly && destinationBusy && q.status === "waiting" && !actions.some(([next]) => next === "completed")
    ? `<p class="queue-modal-note"><i class="fa-solid fa-circle-info"></i> ${esc(queueDestinationLabel(q))} is currently in use. Choose another destination or wait until it is available.</p>`
    : "";
  const content = {
    title: `Queue ${esc(q.queueNo || "Details")}`,
    wide: true,
    className: "queue-detail-modal",
    body: `<div class="queue-detail-hero"><div><span class="portal-kicker">QUEUE MONITORING</span><h3>${esc(detail.patientName)}</h3><p>${esc(detail.service)}</p></div>${statusBadge(status)}</div><div class="detail-grid">${infoBlock("Queue", [["Queue number", esc(detail.queueNo)], ["Current status", esc(detail.status)], ["Date", esc(detail.date)], ["Time", esc(detail.time)], ["Estimated wait", esc(detail.estimatedWait)]])}${infoBlock("Destination", [["Floor", esc(detail.floor)], ["Room / department", esc(detail.room)], ["Next service", esc(detail.nextService)]])}</div>${actionNote}`,
    footer: `<div class="queue-modal-footer-actions">${pdfButton}${actionButtons}</div><button type="button" class="btn btn-secondary queue-detail-cancel" data-close-modal>Cancel</button>`,
  };
  if (existing) {
    existing.querySelector(".modal-body").innerHTML = content.body;
    existing.querySelector(".modal-footer").innerHTML = content.footer;
    existing.querySelector(".modal-header h3").textContent = `Queue ${q.queueNo || "Details"}`;
  } else showModal(content);
}

function beginQueueActionConfirmation(id, status) {
  const view = state.queueDetailView, modal = modalRoot.querySelector(".queue-detail-modal");
  const entry = data.queue.find(row => String(row.id) === String(id));
  if (state.screen !== "app" || !["admin", "staff"].includes(state.role) || !modal || !view || view.allowPdf || view.id !== String(id) || state.queueAction || !entry) return false;
  if (view.owner !== state.firebase?.uid || view.generation !== (state.syncGeneration || 0)) return false;
  const option = queueActionOptions(entry).find(([next]) => next === status);
  if (!option) { toast("This queue action is no longer available. Refresh the queue.", "error"); return false; }
  state.queueAction = { id: String(id), status, label: option[1], view, owner: state.firebase?.uid, generation: state.syncGeneration || 0,
    beforeStatus: entry.status, serviceId: entry.appointmentServiceId || "", saving: false, error: "" };
  const layer = document.createElement("div"); layer.className = "queue-action-layer";
  modal.append(layer); modal.setAttribute("aria-modal", "false");
  for (const child of modal.children) if (child !== layer) child.inert = true;
  layer.addEventListener("keydown", event => {
    if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); cancelQueueActionConfirmation(); }
    if (event.key !== "Tab") return;
    const buttons = [...layer.querySelectorAll("button:not([disabled])")];
    if (!buttons.length) { event.preventDefault(); event.stopPropagation(); return; }
    const index = buttons.indexOf(document.activeElement);
    if (event.shiftKey && index <= 0 || !event.shiftKey && (index < 0 || index === buttons.length - 1)) {
      event.preventDefault(); buttons[event.shiftKey ? buttons.length - 1 : 0].focus();
    }
    event.stopPropagation();
  });
  renderQueueActionConfirmation(); return true;
}
function renderQueueActionConfirmation() {
  const action = state.queueAction, layer = modalRoot.querySelector(".queue-action-layer");
  if (!action || !layer) return;
  const entry = data.queue.find(row => String(row.id) === action.id);
  const copy = action.status === "completed" && entry?.nextService ? "Complete this queue and all remaining services?"
    : { called: "Call this patient now?", cancelled: "Cancel this patient's queue entry?", completed: "Complete this queue and move it to History?" }[action.status];
  layer.innerHTML = `<section class="queue-action-confirmation" role="alertdialog" aria-modal="true" aria-labelledby="queueActionTitle" aria-describedby="queueActionDescription" aria-busy="${action.saving}" tabindex="-1"><h3 id="queueActionTitle">${esc(action.label)}</h3><p id="queueActionDescription">${esc(copy)}</p>${action.error ? `<p class="queue-action-error" role="alert">${esc(action.error)}</p>` : ""}<div class="queue-action-confirm-buttons"><button type="button" class="btn btn-secondary" data-queue-action-cancel ${action.saving ? "disabled" : ""}>Cancel</button><button type="button" class="btn" data-queue-action-confirm aria-busy="${action.saving}" ${action.saving ? "disabled" : ""}>${action.saving ? "Updating..." : "Confirm"}</button></div></section>`;
  (layer.querySelector("[data-queue-action-cancel]:not([disabled])") || layer.querySelector(".queue-action-confirmation")).focus();
}
function cancelQueueActionConfirmation({ force = false } = {}) {
  const action = state.queueAction, modal = modalRoot.querySelector(".queue-detail-modal");
  if (!action || action.saving && !force || !modal) return false;
  modal.querySelector(".queue-action-layer")?.remove();
  for (const child of modal.children) child.inert = false;
  modal.setAttribute("aria-modal", "true"); delete state.queueAction;
  if (state.queueDetailView === action.view && data.queue.some(row => String(row.id) === action.id)) queueManagementDialog(action.id, { refresh: true });
  (modal.querySelector(`[data-status="${action.status}"]`) || modal.querySelector("[data-queue-status]") || modal.querySelector(".queue-detail-cancel")).focus();
  return true;
}
async function submitQueueActionConfirmation() {
  const action = state.queueAction;
  if (!action || action.saving) return false;
  const isCurrent = () => state.screen === "app" && ["admin", "staff"].includes(state.role) && state.queueAction === action && state.queueDetailView === action.view && action.owner === state.firebase?.uid && action.generation === (state.syncGeneration || 0) && Boolean(modalRoot.querySelector(".queue-action-layer"));
  if (!isCurrent()) return false;
  action.saving = true; action.error = ""; renderQueueActionConfirmation();
  try {
    if (!state.firebase?.idToken || !window.AlphaFirebase?.updateQueueEntry) throw new Error("The secure queue session is unavailable. Sign in again and retry.");
    await renewSecureDesktopSession();
    if (!isCurrent()) return false;
    const entry = data.queue.find(row => String(row.id) === action.id);
    if (!entry || entry.status !== action.beforeStatus || (entry.appointmentServiceId || "") !== action.serviceId || !queueActionOptions(entry).some(([status]) => status === action.status)) throw new Error("This queue changed. Cancel this confirmation to view its latest status.");
    setSyncStatus("saving", "Updating queue");
    const result = await AlphaFirebase.updateQueueEntry(state.firebase.idToken, action.id, {
      estimatedWaitMinutes: Number(entry.estimatedWaitMinutes || 0), status: queueStatusToApi(action.status), appointmentServiceId: entry.appointmentServiceId,
      ...(action.status === "completed" ? { completeQueue: true } : {}),
    });
    if (!isCurrent()) return false;
    const saved = result?.queueEntry || result?.entry;
    if (result?.ok === false || !saved || !["waiting", "called", "in_service", "serving", "in_consultation", "proceed_to_floor", "done", "completed", "cancelled", "canceled"].includes(saved.status)) throw new Error("The server did not confirm the queue update. Cancel and refresh before retrying.");
    if (action.status === "completed" && !["done", "completed"].includes(saved.status)) throw new Error("The server did not complete this queue. Refresh and retry after the queue server is updated.");
    // The authenticated PATCH path uses the canonical record key; legacy
    // records can still return a different embedded id in the saved object.
    const confirmed = { ...entry, ...saved, id: action.id, recordKey: action.id };
    applyAddedQueueEntry(confirmed); save({ sync: false });
    try { await loadFirebaseData({ renderAfter: false, silent: true }); } catch (error) { console.warn(error); }
    if (!isCurrent()) return false;
    applyAddedQueueEntry(confirmed); save({ sync: false });
    setSyncStatus("live", "Queue updated");
    cancelQueueActionConfirmation({ force: true });
    render({ keepWorkspaceScroll: true });
    state.lastFocused = [...document.querySelectorAll("[data-queue-manage]")].find(button => button.dataset.queueManage === action.id) || document.querySelector("[data-queue-add-patient]") || state.lastFocused;
    toast(`Queue status: ${cap(queueDisplayStatus(data.queue.find(row => String(row.id) === action.id) || confirmed))}.`);
    scheduleRealtimePoll(250); return true;
  } catch (error) {
    if (isCurrent()) { action.error = AlphaFirebase.friendlyError(error); action.saving = false; setSyncStatus("error", "Queue update failed"); renderQueueActionConfirmation(); }
    return false;
  } finally {
    action.saving = false;
  }
}

function queueStatusToApi(status) {
  if (status === "in_consultation") return "in_service";
  if (status === "completed") return "done";
  return status;
}

function availableQueueAppointments() {
  const activeQueueStatuses = new Set([
    "waiting",
    "called",
    "in_consultation",
  ]);
  const activeAppointmentIds = new Set();

  data.queue.forEach((entry) => {
    if (!activeQueueStatuses.has(entry.status)) return;
    [entry.appointmentInternalId, entry.appointmentId]
      .filter(Boolean)
      .forEach((value) => activeAppointmentIds.add(String(value)));
  });

  return data.appointments
    .filter(
      (appointment) =>
        !isHomeServiceAppointment(appointment) &&
        appointmentStatus(appointment) === "scheduled" &&
        !activeAppointmentIds.has(String(appointment.id)) &&
        !activeAppointmentIds.has(String(appointment.ref)),
    )
    .sort((left, right) =>
      `${left.date || ""} ${left.time || ""}`.localeCompare(
        `${right.date || ""} ${right.time || ""}`,
      ),
    );
}

function queueAppointmentOptionLabel(appointment) {
  const dateLabel = appointment.date ? fmtDate(appointment.date) : "No date";
  const timeLabel = appointmentTimeSlotLabel(appointment) || "No time";
  return `${appointment.ref || appointment.id} · ${appointment.patientName || "Patient"} · ${appointment.reason || "Clinic visit"} · ${dateLabel} ${timeLabel}`;
}

function makeRandomQueueNo() {
  const queueNumber = Math.max(
    0,
    ...data.queue.map((entry) =>
      Number(entry.queueNumber) || Number(String(entry.queueNo || "").match(/\d+$/)?.[0]) || 0,
    ),
  ) + 1;
  return `A-${String(queueNumber).padStart(3, "0")}`;
}

function queuePatientForSelection(value) {
  if (!value) return null;
  return (data.patients || []).find(patient => patient.userId ? patient.userId === value : patient.clinicRecordId && `clinic:${patient.clinicRecordId}` === value) || null;
}
function queuePatientNameKey(value) {
  return String(value || "").normalize("NFKC").replace(/[\u0000-\u001f\u007f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, 160).toLowerCase();
}
function queueAddPatientConflict(input) {
  const patient = queuePatientForSelection(String(input.userId || ""));
  const name = queuePatientNameKey(input.patientName);
  const entries = patient ? patientQueueVisits(patient) : name ? (data.queue || []).filter(entry => entry && queuePatientNameKey(entry.patientName) === name) : [];
  const entry = entries.find(entry => !entry.deleted && !entry.deletedAt && ["waiting", "queued", "pending", "checked_in", "called", "next", "in_consultation", "in_service", "in_progress", "serving", "being_served", "proceed_to_floor", "transferred_to_next_service"].includes(String(entry.status || entry._canonicalStatus || "waiting").trim().toLowerCase().replace(/[\s-]+/g, "_")));
  if (!entry) return null;
  const reference = entry.queueNo ? ` (${entry.queueNo})` : "";
  return { entry, message: patient
    ? `This patient already has an ongoing queue entry${reference}. Complete or cancel it before adding another.`
    : `A patient with this name already has an ongoing queue entry${reference}. If this is a different patient, select their saved patient record.` };
}
function syncQueueAddPatientAvailability(form, { reset = false, serverConflict = "" } = {}) {
  if (!form) return false;
  if (reset) delete form.dataset.queueConflict;
  if (serverConflict) form.dataset.queueConflict = serverConflict;
  const conflict = queueAddPatientConflict(Object.fromEntries(new FormData(form)));
  const message = conflict?.message || form.dataset.queueConflict || "";
  const warning = form.querySelector("#queueAddPatientError");
  if (warning) { warning.textContent = message; warning.hidden = !message; if (serverConflict) warning.scrollIntoView({ block: "nearest" }); }
  const field = form.elements.namedItem(form.elements.namedItem("userId")?.value ? "userId" : "patientName");
  for (const name of ["userId", "patientName"]) form.elements.namedItem(name)?.removeAttribute("aria-invalid");
  if (message) field?.setAttribute("aria-invalid", "true");
  const submit = document.querySelector('button[form="queueAddForm"]');
  if (submit) submit.disabled = Boolean(message) || form.dataset.queueSaving === "true";
  return Boolean(message);
}
function queueAddPatientDialog() {
  if (desktopWorkspaceRole() === "doctor") return false;
  const patients = [...new Map((data.patients || []).filter(patient => patient.userId || patient.clinicRecordId).map(patient => [patient.userId || `clinic:${patient.clinicRecordId}`, patient])).values()]
    .sort((a, b) => String(a.name || "").localeCompare(String(b.name || ""), "en", { sensitivity: "base", numeric: true }));
  const patientField = `<div class="form-group account-floating-field"><select id="queueRegisteredPatient" name="userId" aria-describedby="queueAddPatientError"><option value=""></option>${patients.map(patient => `<option value="${esc(patient.userId || `clinic:${patient.clinicRecordId}`)}">${esc(patient.name)} (${esc(patient.id)})</option>`).join("")}</select><label for="queueRegisteredPatient">Registered patient</label></div>`;
  const services = [...new Set([...patientBookingServices, ...(data.services || []).map((service) => service.name || service.serviceName).filter(Boolean)])];
  const body = `<form id="queueAddForm" class="form-stack"><input type="hidden" name="queueRequestId" value="queue_${createLocalDesktopId()}" />${patientField}<div class="form-group account-floating-field"><input id="queuePatientName" name="patientName" aria-describedby="queueAddPatientError" autocomplete="name" placeholder=" " required /><label for="queuePatientName">Patient name</label></div><p id="queueAddPatientError" class="queue-add-error" role="alert" hidden></p><div class="form-group account-floating-field"><select id="queueSelectedService" name="serviceName" required><option value=""></option>${services.map(service => `<option value="${esc(service)}">${esc(service)}</option>`).join("")}</select><label for="queueSelectedService">Selected service</label></div><div class="form-row"><div class="form-group account-floating-field"><select id="queueDestinationFloor" name="floor" required><option value=""></option>${["1st Floor", "2nd Floor", "3rd Floor"].map(floor => `<option value="${floor}">${floor}</option>`).join("")}</select><label for="queueDestinationFloor">Destination floor</label></div><div class="form-group account-floating-field"><input id="queueDestinationRoom" name="room" required maxlength="160" placeholder=" " /><label for="queueDestinationRoom">Destination room</label></div></div></form>`;

  showModal({
    title: "Add patient to queue",
    className: "queue-add-modal",
    body,
    footer: `<button class="btn btn-secondary" data-close-modal>Cancel</button><button class="btn" type="submit" form="queueAddForm">Add Patient</button>`,
  });
}

function applyAddedQueueEntry(entry) {
  data.queue ||= [];
  const id = entry.recordKey || entry.id;
  const existing = data.queue.find((row) => row.id === id);
  if (existing && Date.parse(existing.updatedAt || "") > Date.parse(entry.updatedAt || "")) return;
  const row = {
    ...entry, id, _canonicalStatus: entry.status,
    appointmentInternalId: entry.appointmentId || "",
    appointmentId: entry.appointmentNumber || "",
    status: { in_service: "in_consultation", serving: "in_consultation", done: "completed" }[entry.status] || entry.status || "waiting",
  };
  if (existing) Object.assign(existing, row);
  else data.queue.push(row);
}

function smpeData() {
  return AlphaSmpe.collect(data.medicalRecords || [], data.patients || []);
}
function smpeStatusBadge(record) {
  const status = String(record.status || "Pending Review");
  const color = status.toLowerCase() === "rejected" ? "danger" : AlphaSmpe.completed(record) ? "success" : "warning";
  return '<span class="badge badge-' + color + '">' + esc(status) + "</span>";
}
function renderRecords() {
  if (state.page === "patient-records") state.medicalRecordsView = "patients";
  if (state.subview === "smpe_detail") return renderSmpeDetail();
  if (["detail", "add", "edit"].includes(state.subview)) return renderPatientRecordsDirectory();
  if (["approval", "history", "mape", "mape_history"].includes(state.medicalRecordsView)) return renderSmpeDirectory();
  return renderPatientRecordsDirectory();
}
function smpeDirectoryDateKey(value) {
  const raw = typeof value === "string" ? value.trim() : "";
  if (!raw) return "";
  const calendar = raw.match(/^\d{4}-\d{2}-\d{2}(?=$|T| )/)?.[0];
  if (calendar) {
    const day = new Date(calendar + "T00:00:00Z");
    if (calendar.startsWith("0000-") || !Number.isFinite(day.getTime()) || day.toISOString().slice(0, 10) !== calendar) return "";
    if (raw === calendar) return calendar;
  }
  const parsed = new Date(raw);
  if (!Number.isFinite(parsed.getTime())) return "";
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(parsed).map(part => [part.type, part.value]));
  return parts.year.padStart(4, "0") + "-" + parts.month + "-" + parts.day;
}
function filteredSmpeDirectory({ ignoreDate = false } = {}) {
  const history = AlphaSmpe.historyView(state.medicalRecordsView);
  const forms = smpeData();
  const search = state.search.trim().toLowerCase();
  const type = AlphaSmpe.directoryType(state.medicalRecordsView, state.smpeFormTypeFilter);
  // History is month-based. Old day-filter state must never hide archived rows.
  const date = history || ignoreDate ? "" : state[AlphaSmpe.dateFilterKey(state.medicalRecordsView, state.smpeFormTypeFilter)] || "";
  return forms[history ? "history" : "pending"].filter(item =>
    (type === "all" || AlphaSmpe.formType(item.record) === type) &&
    (!history || AlphaClinical.inMonth(item.record.reviewedAt, state.patientFormHistoryMonth || AlphaClinical.month())) &&
    (!date || smpeDirectoryDateKey(AlphaSmpe.clinicReceivedDate(item.record) || AlphaSmpe.submittedAt(item.record)) === date) &&
    [item.patientName, item.patientNo, item.record.medicalRecordId, item.record.status, item.record.reviewerName].join(" ").toLowerCase().includes(search))
    .sort((left, right) => String(left.patientName || "").trim().localeCompare(String(right.patientName || "").trim(), "en", { sensitivity: "base", numeric: true }));
}
function applySmpeDirectoryDateFilter(input) {
  if (state.page !== "records" || !["admin", "staff", "doctor"].includes(state.role) || !["approval", "mape"].includes(state.medicalRecordsView) || !input?.isConnected || input.dataset.smpeDateFilter !== state.medicalRecordsView) return false;
  const body = document.querySelector("#pageContent .smpe-directory tbody");
  if (!body) return false;
  const value = input.value || "";
  if (!input.validity.valid || (value && (!/^\d{4}-\d{2}-\d{2}$/.test(value) || smpeDirectoryDateKey(value) !== value))) {
    input.setAttribute("aria-invalid", "true");
    return false;
  }
  input.removeAttribute("aria-invalid");
  const key = AlphaSmpe.dateFilterKey(state.medicalRecordsView, state.smpeFormTypeFilter);
  if ((state[key] || "") === value) return true;
  state[key] = value;
  // Native date inputs emit changes while typing individual date segments.
  // Update only the results so the calendar, year segment and focus stay intact.
  const next = document.createElement("template");
  next.innerHTML = renderSmpeDirectory();
  body.replaceChildren(...next.content.querySelector(".smpe-directory tbody").childNodes);
  const empty = !filteredSmpeDirectory().length;
  document.querySelectorAll("[data-smpe-history-export]").forEach(button => {
    button.disabled = Boolean(state.smpeHistoryExportBusy) || empty;
  });
  return true;
}
function smpeHistoryExportPayload(format) {
  return { format, examinationType: AlphaSmpe.directoryType(state.medicalRecordsView, state.smpeFormTypeFilter), filters: { search: String(state.search || ""), month: state.patientFormHistoryMonth || AlphaClinical.month() },
    rows: filteredSmpeDirectory().map(item => ({ patientName: item.patientName, patientNo: item.patientNo,
      recordId: String(item.record.medicalRecordId || item.key), examinationType: AlphaSmpe.formType(item.record), revision: AlphaSmpe.revision(item.record),
      submittedAt: AlphaSmpe.submittedAt(item.record), reviewedAt: String(item.record.reviewedAt || ""),
      reviewer: String(item.record.reviewerName || ""), status: String(item.record.status || "") })) };
}
async function downloadSmpeHistory(format) {
  if (state.page !== "records" || !AlphaSmpe.historyView(state.medicalRecordsView) || !["admin", "staff", "doctor"].includes(state.role) || !["xlsx", "pdf"].includes(format) || state.smpeHistoryExportBusy) return false;
  const payload = smpeHistoryExportPayload(format), owner = state.firebase?.uid, generation = state.syncGeneration || 0;
  if (!payload.rows.length) { toast("No matching medical form history to export.", "error"); return false; }
  if (!window.desktopBridge?.downloadSmpeHistory) { toast("Restart Alphastar Desktop to load medical form history exports.", "error"); return false; }
  const operation = {}; state.smpeHistoryExportOperation = operation; state.smpeHistoryExportBusy = format;
  const syncControls = () => document.querySelectorAll("[data-smpe-history-export]").forEach(button => {
    button.disabled = Boolean(state.smpeHistoryExportBusy) || !filteredSmpeDirectory().length;
    button.setAttribute("aria-busy", String(state.smpeHistoryExportBusy === button.dataset.smpeHistoryExport));
    button.querySelector("span").textContent = state.smpeHistoryExportBusy === button.dataset.smpeHistoryExport ? "Saving..." : button.dataset.smpeHistoryExport === "xlsx" ? "Export to Excel" : "Export to PDF";
  });
  syncControls();
  try {
    const result = await window.desktopBridge.downloadSmpeHistory(payload);
    if (state.firebase?.uid !== owner || (state.syncGeneration || 0) !== generation) return false;
    if (result?.canceled) return false;
    if (!result?.ok) throw new Error(result?.error || "medical form history could not be saved.");
    toast(result.dialogOpened ? "Android print options opened. Choose a printer or Save as PDF." : (format === "xlsx" ? "Excel" : "PDF") + " saved: " + result.filename); return true;
  } catch (error) {
    if (state.firebase?.uid === owner && (state.syncGeneration || 0) === generation) toast(error.message || "medical form history could not be saved.", "error");
    return false;
  } finally {
    if (state.smpeHistoryExportOperation === operation) { state.smpeHistoryExportBusy = ""; delete state.smpeHistoryExportOperation; syncControls(); }
  }
}
function renderSmpeDirectory() {
  const history=AlphaSmpe.historyView(state.medicalRecordsView),type=AlphaSmpe.directoryType(state.medicalRecordsView,state.smpeFormTypeFilter),label=type==='all'?'medical':type.toUpperCase();
  const rows=filteredSmpeDirectory(),date=state[AlphaSmpe.dateFilterKey(state.medicalRecordsView,state.smpeFormTypeFilter)]||"";
  const typeFilter='<select data-smpe-type-filter aria-label="'+(history?'Patient form history type':'Patient form type')+'">'+['all','smape','mape'].map(formType=>'<option value="'+formType+'" '+(type===formType?'selected':'')+'>'+(formType==='all'?'All forms':formType.toUpperCase())+'</option>').join('')+'</select>';
  const exports=history?'<div class="system-logs-export-actions smpe-history-export-actions" role="group" aria-label="Export filtered '+label+' history">'+[['xlsx','Excel'],['pdf','PDF']].map(([format,title])=>'<button type="button" class="system-log-export-button" data-smpe-history-export="'+format+'" '+(state.smpeHistoryExportBusy||!rows.length?'disabled':'')+' aria-busy="'+(state.smpeHistoryExportBusy===format)+'"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><path d="M14 2v6h6M12 11v7m-3-3 3 3 3-3"/></svg><span>'+(state.smpeHistoryExportBusy===format?'Saving...':'Export to '+title)+'</span></button>').join('')+'</div>':'';
  return (history?'<div class="smpe-review-header">'+exports+'</div>':'')+'<div class="toolbar smpe-directory-toolbar"><div class="search-box"><i class="fa-solid fa-magnifying-glass"></i><input data-search aria-label="Search '+label+' forms" placeholder="Search patient, record ID or status" value="'+esc(state.search)+'"></div>'+typeFilter+(history?renderRecordMonthFilter("forms"):'<input class="smpe-directory-date" type="date" data-smpe-date-filter="'+state.medicalRecordsView+'" aria-label="Submitted date (Asia/Manila)" value="'+esc(date)+'">')+'</div>'+
    '<article class="card table-card"><div class="table-scroll smpe-directory-scroll" role="region" aria-label="'+label+' forms" tabindex="0"><table class="smpe-directory'+(history?' smpe-directory-history':'')+'"><thead><tr><th scope="col" class="record-row-number">No.</th><th>Patient</th><th>FORM RECORD</th><th>Submitted</th>'+(history?'<th>Completed Review</th>':'')+'<th>Status</th>'+(history?'':'<th>Actions</th>')+'</tr></thead><tbody>'+
    (rows.length ? rows.map((item, rowIndex) => {
      const received = history ? "" : AlphaSmpe.clinicReceivedDate(item.record);
      const submitted = esc(AlphaSmpe.date(received || AlphaSmpe.submittedAt(item.record)));
      const receivedLabel = received ? '<small>Received by clinic</small>' : "";
      return '<tr data-smpe-record="'+esc(item.key)+'"><td class="record-row-number" data-label="No.">'+(rowIndex + 1)+'</td><td><strong>'+esc(item.patientName)+'</strong><small>'+esc(item.patientNo)+'</small></td><td><strong>'+esc(item.record.medicalRecordId||item.key)+'</strong></td><td>'+submitted+receivedLabel+'</td>'+(history?'<td>'+esc(AlphaSmpe.date(item.record.reviewedAt))+'<small>'+esc(item.record.reviewerName||'Reviewer not recorded')+'</small></td>':'')+'<td>'+smpeStatusBadge(item.record)+'</td>'+(history?'':'<td><button class="btn btn-secondary btn-sm" data-smpe-open="'+esc(item.key)+'" data-smpe-version="">Review Form</button></td>')+'</tr>';
    }).join('') : '<tr><td colspan="6"><div class="empty">No matching '+label+' forms.</div></td></tr>')+'</tbody></table></div></article>';
}
function renderPatientSmpeCards(patient) {
  const records = (data.medicalRecords || patient.submittedMedicalRecords || []).filter(record => AlphaSmpe.belongsTo(record, patient) && AlphaSmpe.isSmpe(record));
  const add = ['admin', 'staff'].includes(state.role) && (patient.userId || patient.clinicRecordId) ? '<button type="button" class="btn btn-sm" data-smpe-add><span class="account-add-icon" aria-hidden="true">+</span><span>' + (records.length ? 'Add New Form' : 'Add Form') + '</span></button>' : '';
  const toolbar = '<div class="patient-forms-toolbar"><h3>Medical Form</h3>' + add + '</div>';
  if (!records.length) return toolbar + '<div class="empty card"><i class="fa-solid fa-file-medical"></i>No medical form yet.</div>';
  return toolbar + '<div class="smpe-patient-cards">' + records.map(record => '<article class="card patient-medical-forms-card"><section class="card-body patient-medical-form-entry"><div class="patient-form-heading"><h3>' + esc(AlphaSmpe.formMeta(record).title.toUpperCase()) + '</h3></div><p class="patient-form-reference">' +
    esc(AlphaSmpe.displayReference(record.medicalRecordId || record.recordKey || record.id)) + "</p>" + smpeStatusBadge(record) +
    '<dl class="patient-form-dates"><div><dt>Submitted</dt><dd>' + esc(AlphaSmpe.date(AlphaSmpe.submittedAt(record))) + '</dd></div><div><dt>Reviewed</dt><dd>' + esc(AlphaSmpe.date(record.reviewedAt)) + '</dd></div></dl><div class="actions"><button class="btn btn-sm" data-smpe-open="' +
    esc(record.recordKey || record.id) + '">View Form</button>' +
    "</div></section></article>").join("") + "</div>";
}
function openSmpeForm(key, version = "") {
  if (state.smpeSaving) return toast("Please wait for the medical form save to finish.");
  if (state.smpeSelection?.editDraft) return toast("Save or cancel your medical form edits before opening another version.");
  const forms = smpeData();
  const item = version ? forms.history.find(item => item.key === key && item.ref === version) :
    forms.pending.find(item => item.key === key) || forms.history.find(item => item.key === key && item.ref === AlphaSmpe.versionRef((data.medicalRecords || []).find(record => record.recordKey === key || record.id === key)));
  if (!item) return toast("This medical form is no longer available. Refresh the records.", "error");
  const patient = state.page === "patient-records" && data.patients.find(patient => patient.id === state.selectedId && AlphaSmpe.belongsTo(item.record, patient));
  const previousReturn = state.smpeSelection?.patientReturn || state.smpeSelection?.previousFormReturn?.patientReturn;
  let patientReturn = null;
  if (patient) {
    const samePatient = previousReturn?.patientId === patient.id && previousReturn.userId === patient.userId && previousReturn.clinicRecordId === patient.clinicRecordId;
    patientReturn = samePatient ? previousReturn : { patientId: patient.id, userId: patient.userId, ...(patient.clinicRecordId ? { clinicRecordId: patient.clinicRecordId } : {}), search: state.search };
  }
  state.smpeSelection = JSON.parse(JSON.stringify({ ...item, historical: Boolean(version) || AlphaSmpe.completed(item.record), ...(patientReturn ? { patientReturn } : {}) }));
  if (state.page !== "patient-records") state.page = "records";
  state.subview = "smpe_detail";
  state.search = "";
  return renderAtWorkspaceTop();
}
function backFromSmpeForm(discard = false) {
  if (state.smpeSaving) return toast("Please wait for the review to finish saving.");
  const selected = state.smpeSelection, origin = selected?.patientReturn || selected?.previousFormReturn?.patientReturn;
  const changedDraft = selected?.editDraft && JSON.stringify(selected.editDraft) !== JSON.stringify(selected.followUpSource ? AlphaSmpe.editDraft(selected.record) : AlphaSmpe.fullEditDraft(selected.record));
  if (selected && !discard && (state.formDirty || selected.photoBusy || changedDraft)) {
    state.smpeBackRequest = { selected, owner: state.firebase?.uid, generation: state.syncGeneration || 0 };
    return confirmAction('Discard unsaved changes?', 'Your form changes have not been saved. Discard them and go back?', 'smpeBackDiscard', selected?.key || '', 'Discard', true);
  }
  const patient = state.page === "patient-records" && data.patients.find(patient =>
    patient.id === (origin?.patientId || state.selectedId) && AlphaSmpe.belongsTo(selected?.record || {}, patient) && (!origin || (patient.userId === origin.userId && patient.clinicRecordId === origin.clinicRecordId)));
  delete state.smpeBackRequest;
  state.smpeSelection = null;
  state.formDirty = false;
  if (patient) {
    state.selectedId = patient.id; state.subview = "detail"; state.filter = "medical_forms";
    state.search = origin?.search || "";
  } else {
    state.subview = "list";
    if (state.page === "patient-records") state.selectedId = null;
  }
  return renderAtWorkspaceTop();
}
function addPatientMedicalForm(type = "") {
  const patient = data.patients.find(patient => patient.id === state.selectedId);
  if (state.page !== 'patient-records' || !['admin', 'staff'].includes(state.role) || !patient || !(patient.userId || patient.clinicRecordId) || state.smpeSaving || state.smpeSelection?.editDraft) return;
  if (!state.firebase?.idToken) return toast('Sign in before adding a medical form.', 'error');
  const previous = (data.medicalRecords || []).filter(record => AlphaSmpe.isSmpe(record) && AlphaSmpe.belongsTo(record, patient)).sort((a, b) =>
    (Date.parse(b.updatedAt || b.lastEditedAt || AlphaSmpe.submittedAt(b)) || 0) - (Date.parse(a.updatedAt || a.lastEditedAt || AlphaSmpe.submittedAt(a)) || 0) || AlphaSmpe.revision(b) - AlphaSmpe.revision(a))[0];
  if (previous) type = AlphaSmpe.formType(previous);
  if (!['smape', 'mape'].includes(type)) return showModal({ title: 'Add Medical Form', body: '<p>Choose the form for this patient.</p><div class="smpe-new-type-options"><button type="button" class="btn btn-secondary" data-smpe-new-type="smape">Student Medical &amp; Physical Examination</button><button type="button" class="btn btn-secondary" data-smpe-new-type="mape">Medical &amp; Physical Examination (Non-student)</button></div>', footer: '<button type="button" class="btn btn-secondary" data-close-modal>Cancel</button>' });
  closeModal();
  const personal = previous?.personalBackground || {};
  const key = 'form_' + crypto.randomUUID().replace(/-/g, '');
  const record = { id: key, recordKey: key, ...(patient.userId ? { userId: patient.userId } : { clinicRecordId: patient.clinicRecordId }), examinationType: type, source: 'desktop', clinicEntered: true, patientSubmitted: Boolean(patient.userId), recordType: 'patient_medical_record', status: 'New Form', revision: 1,
    personalBackground: { firstName: personal.firstName || '', lastName: personal.lastName || '', middleName: personal.middleName || '', dateOfBirth: patient.birthdate || personal.dateOfBirth || '', age: String(patient.age || personal.age || ''), sex: patient.sex || personal.sex || '', contactNumber: patient.contact || personal.contactNumber || '', emailAddress: patient.email || personal.emailAddress || '', presentAddress: patient.address || personal.presentAddress || '' }, medicalHistory: {}, medicalHistoryDetails: {}, physicalAssessment: {}, ...(previous?.patientPhoto ? { patientPhoto: previous.patientPhoto } : {}) };
  if (previous) {
    for (const section of ['personalBackground', 'medicalHistory', 'medicalHistoryDetails']) record[section] = JSON.parse(JSON.stringify(previous[section] || {}));
  }
  state.smpeSelection = { key, record, creating: true, ...(previous ? { followUpSource: { key: previous.recordKey || previous.id, revision: AlphaSmpe.revision(previous), submittedAt: AlphaSmpe.submittedAt(previous) } } : {}), historical: false, patientName: patient.name, patientNo: patient.id, patientReturn: { patientId: patient.id, userId: patient.userId, clinicRecordId: patient.clinicRecordId, search: state.search }, editDraft: previous ? AlphaSmpe.editDraft(record) : AlphaSmpe.fullEditDraft(record) };
  state.subview = 'smpe_detail'; state.formDirty = false;
  renderAtWorkspaceTop();
}
function confirmDeletePatientForm() {
  const selected = state.smpeSelection;
  if (!selected || selected.creating || selected.previousFormReturn || !['admin', 'staff', 'doctor'].includes(state.role) || state.smpeSaving || selected.editDraft || !state.firebase?.idToken) return;
  state.smpeDeleteRequest = { key: selected.key, ref: selected.ref, owner: state.firebase.uid, generation: state.syncGeneration || 0 };
  showModal({ title: 'Delete this form?', body: '<p>Remove this medical form from active records? The saved audit history will be retained. The patient profile and clinical visits will not be deleted.</p>', footer: '<button type="button" class="btn btn-secondary" data-close-modal>Cancel</button><button type="button" class="btn btn-danger" data-smpe-delete-confirm>Delete Form</button>' });
}
async function deletePatientMedicalForm() {
  const selected = state.smpeSelection, request = state.smpeDeleteRequest;
  if (!selected || !request || request.key !== selected.key || request.ref !== selected.ref || !['admin', 'staff', 'doctor'].includes(state.role) || state.smpeSaving || selected.editDraft || selected.previousFormReturn || !state.firebase?.idToken || !window.AlphaFirebase?.deletePatientMedicalForm) return;
  const isCurrent = () => state.firebase?.uid === request.owner && (state.syncGeneration || 0) === request.generation;
  if (!isCurrent()) return;
  closeModal(); state.smpeSaving = true;
  const operation = {}; state.smpeSaveOperation = operation;
  try {
    await renewSecureDesktopSession(); if (!isCurrent()) return;
    const result = await AlphaFirebase.deletePatientMedicalForm(state.firebase.idToken, selected.key, { expectedRevision: AlphaSmpe.revision(selected.record), expectedSubmittedAt: AlphaSmpe.submittedAt(selected.record), confirm: true });
    if (!isCurrent()) return;
    if (!result?.ok || result.record?.recordKey !== selected.key || !result.record.deletedAt) throw new Error('The server did not confirm deletion. Refresh this form before trying again.');
    const index = data.medicalRecords.findIndex(record => (record.recordKey || record.id) === selected.key);
    if (index >= 0) data.medicalRecords[index] = result.record;
    const patient = data.patients.find(patient => AlphaSmpe.belongsTo(result.record, patient));
    if (patient && result.record.firstApprovedAt) patient.firstApprovedAt = result.record.firstApprovedAt;
    AlphaFirebase.invalidateClinicData(['medicalRecords', 'notifications', 'auditLogs']);
    state.smpeSaving = false; state.formDirty = false;
    if (state.smpeSelection === selected) backFromSmpeForm();
    toast('Form removed. The patient profile and visit records were kept.'); scheduleRealtimePoll(250);
  } catch (error) { if (isCurrent()) toast(AlphaFirebase.friendlyError(error), 'error'); }
  finally { if (state.smpeSaveOperation === operation) { state.smpeSaving = false; delete state.smpeSaveOperation; } if (state.smpeDeleteRequest === request) delete state.smpeDeleteRequest; if (isCurrent() && state.smpeSelection === selected) renderWorkspacePageInPlace(); }
}
async function attachPatientFormPhoto(file) {
  const selected = state.smpeSelection, draft = selected?.editDraft;
  if (!draft || selected.followUpSource || state.smpeSaving || selected.photoBusy || !file) return;
  if (!['image/jpeg', 'image/png'].includes(file.type) || file.size > 6 * 1024 * 1024) return toast('Choose a JPEG or PNG photo smaller than 6 MB.', 'error');
  selected.photoBusy = true;
  const form = document.getElementById("smpeEditForm");
  form?.querySelectorAll("[data-smpe-photo], [data-smpe-photo-remove], button[type=submit]").forEach(control => { control.disabled = true; });
  const status = form?.querySelector("[data-smpe-photo-loading]");
  if (status) status.hidden = false;
  let bitmap;
  try {
    bitmap = await createImageBitmap(file);
    if (!bitmap.width || bitmap.width !== bitmap.height) throw new Error('Choose a square 1 × 1 patient photo.');
    const canvas = document.createElement('canvas'); canvas.width = canvas.height = Math.min(bitmap.width, 400);
    canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const photo = canvas.toDataURL('image/jpeg', 0.8);
    if (photo.length > 180000) throw new Error('Choose a smaller photo.');
    if (state.smpeSelection === selected && selected.editDraft === draft) { draft.patientPhoto = photo; state.formDirty = true; }
  } catch (error) { if (state.smpeSelection === selected) toast(error.message || 'The photo could not be opened.', 'error'); }
  finally { bitmap?.close(); selected.photoBusy = false; if (state.smpeSelection === selected) renderWorkspacePageInPlace(); }
}
function showPreviousSmpeForms() {
  const selected = state.smpeSelection;
  if (!selected || state.smpeSaving || selected.editDraft) return;
  const rows = AlphaSmpe.previousForms(data.medicalRecords || [], selected);
  const label = AlphaSmpe.formMeta(selected.record).title;
  showModal({
    title: "Previous " + label + " Forms",
    body: '<div class="smpe-previous-forms">' + (rows.length ? rows.map(item =>
      '<article class="smpe-previous-form"><div><strong>' + esc(AlphaSmpe.displayReference(item.record.medicalRecordId || item.key)) +
      '</strong><span>Submitted: ' + esc(AlphaSmpe.date(AlphaSmpe.submittedAt(item.record))) +
      '</span><span>Saved: ' + esc(AlphaSmpe.date(item.record.lastEditedAt || item.record.reviewedAt || item.record.updatedAt)) +
      '</span></div><button class="btn btn-secondary btn-sm" data-smpe-previous-open="' + esc(item.key) + '" data-smpe-version="' + esc(item.ref) + '" ' +
      (item.key === selected.key && item.ref === selected.ref ? 'disabled' : '') + '>' + (item.key === selected.key && item.ref === selected.ref ? 'Viewing' : 'View Form') + '</button></article>').join('') :
      '<p class="empty">No previous completed forms.</p>') + '</div>',
    footer: '<button type="button" class="btn btn-secondary" data-close-modal>Close</button>',
    className: "smpe-previous-modal",
  });
}
function openPreviousSmpeForm(key, ref) {
  const selected = state.smpeSelection;
  if (!selected || selected.editDraft || state.smpeSaving) return;
  if (!AlphaSmpe.previousForms(data.medicalRecords || [], selected).some(item => item.key === key && item.ref === ref)) return;
  const origin = selected.previousFormReturn || JSON.parse(JSON.stringify(selected));
  closeModal();
  const rows = smpeData().history;
  const item = rows.find(row => row.key === key && row.ref === ref && AlphaSmpe.belongsTo(row.record, selected.record) && AlphaSmpe.formType(row.record) === AlphaSmpe.formType(selected.record));
  if (!item) return toast("This previous form is no longer available.", "error");
  state.smpeSelection = JSON.parse(JSON.stringify({ ...item, historical: true, previousFormReturn: origin }));
  state.subview = "smpe_detail";
  state.formDirty = false;
  renderAtWorkspaceTop();
}
function returnFromPreviousSmpeForm() {
  const selected = state.smpeSelection;
  if (!selected?.previousFormReturn || state.smpeSaving || selected.editDraft) return;
  state.smpeSelection = selected.previousFormReturn;
  state.formDirty = Boolean(state.smpeSelection.reviewRemarks || state.smpeSelection.reviewConfirmed);
  renderAtWorkspaceTop();
}
function renderSmpeDetail() {
  const item = state.smpeSelection;
  if (!item) { state.subview = "list"; return renderRecords(); }
  const record = item.record;
  const live = (data.medicalRecords || []).find(candidate => (candidate.recordKey || candidate.id) === item.key && candidate.userId === record.userId && candidate.clinicRecordId === record.clinicRecordId && AlphaSmpe.isSmpe(candidate));
  const changed = !item.creating && (!live || AlphaSmpe.versionRef(live) !== AlphaSmpe.versionRef(record) || String(live.updatedAt || "") !== String(record.updatedAt || ""));
  const editing = Boolean(item.editDraft);
  const mayEdit = ["admin", "staff", "doctor"].includes(state.role) && !item.previousFormReturn;
  const canEdit = mayEdit && !state.smpeSaving;
  const canReview = !item.historical && !AlphaSmpe.completed(record) && ["admin", "staff"].includes(state.role);
  const inApproval = state.page === "records" && !AlphaSmpe.historyView(state.medicalRecordsView) && !item.creating && !item.historical;
  const received = inApproval ? AlphaSmpe.clinicReceivedDate(record) : "";
  const submittedLabel = received ? "Received by clinic" : "Submitted";
  const submitted = item.creating ? "Not submitted yet" : AlphaSmpe.date(received || AlphaSmpe.submittedAt(record));
  const approvalIssue = AlphaSmpe.approvalIssue(record);
  const canApprove = canReview && !changed && !state.smpeSaving && Boolean(state.firebase?.idToken) && !editing && !approvalIssue;
  const downloadStatus = String(record.status || "").toLowerCase();
  const canDownload = !editing && ["approved", "reviewed", "completed"].includes(downloadStatus) && Boolean(record.reviewedAt);
  const editor = editing ? '<form id="smpeEditForm" class="card smpe-form-record smpe-editor" autocomplete="off" novalidate><fieldset ' +
    (changed || state.smpeSaving ? "disabled" : "") + '><legend class="smpe-screen-reader-only">' + (item.followUpSource ? 'Enter vital signs for a new form' : 'Edit patient information, medical history and vital signs') + '</legend>' +
    (item.followUpSource ? '<p class="clinical-field-hint" role="note">Patient information, medical history and the attached photo will be copied from the saved form. Enter new vital signs below. The original form will be kept.</p><section class="smpe-full-section"><h3>Vital Signs</h3>' + AlphaSmpe.editorHtml(item.editDraft) + '</section>' : AlphaSmpe.fullEditorHtml(record, item.editDraft, { photoBusy: item.photoBusy })) +
    '</fieldset><p class="text-danger" data-smpe-edit-error role="alert">' + esc(item.editError || "") + '</p><div class="smpe-edit-actions"><button type="button" class="btn btn-secondary" data-smpe-edit-cancel ' +
    (state.smpeSaving ? "disabled" : "") + '>Cancel</button><button class="btn" type="submit" data-smpe-edit-save aria-busy="' + Boolean(state.smpeSaving) + '" ' + (!canEdit || changed || item.photoBusy ? "disabled" : "") + '>' +
    (state.smpeSaving ? '<i class="fa-solid fa-circle-notch fa-spin" aria-hidden="true"></i> Saving Changes...' : '<i class="fa-solid fa-floppy-disk" aria-hidden="true"></i> ' + (item.creating ? "Save Form" : "Save Changes")) + '</button></div></form>' :
    '<article class="card smpe-form-record" aria-label="Patient medical form record">' + AlphaSmpe.recordFormHtml(record) + '</article>';
  return '<div class="smpe-document"><div class="smpe-detail-toolbar"><button class="clinic-back-button btn btn-secondary btn-sm" data-smpe-back><i class="fa-solid fa-arrow-left" aria-hidden="true"></i> Back</button><div class="smpe-detail-actions">' +
    (item.previousFormReturn ? '<button type="button" class="clinic-back-button btn btn-secondary btn-sm" data-smpe-current>Back to Current Form</button>' : '') +
    (!editing && !item.creating && mayEdit ? '<button type="button" class="btn btn-sm" data-smpe-edit ' + (!canEdit ? 'disabled' : '') + '>Edit Form</button><button type="button" class="btn btn-sm" data-smpe-delete ' + (!canEdit || changed || !state.firebase?.idToken ? 'disabled' : '') + '>Delete Form</button>' : '') +
    (canDownload ? '<button class="btn" data-smpe-pdf><i class="fa-solid fa-file-pdf"></i> Export to PDF</button>' : "") + '</div></div>' +
    '<section class="smpe-record-shell" aria-labelledby="smpeRecordTitle"><header class="card smpe-record-heading"><h2 id="smpeRecordTitle">' + esc(state.page === "patient-records" ? AlphaSmpe.formMeta(record).title.toUpperCase() : AlphaSmpe.formMeta(record).title) + '</h2><p class="smpe-record-owner"><strong>' + esc(item.patientName) + '</strong><span>' + esc(item.patientNo) + '</span></p>' +
    '<div class="smpe-metadata"><div><span>Record ID</span><strong>' + esc(item.creating ? 'Assigned on save' : AlphaSmpe.displayReference(record.medicalRecordId || item.key)) + "</strong></div><div><span>Last saved</span><strong>" +
    esc(item.creating ? 'Not saved yet' : AlphaSmpe.date(record.updatedAt || AlphaSmpe.submittedAt(record))) + "</strong></div><div><span>" + submittedLabel + "</span><strong>" + esc(submitted) +
    "</strong></div><div><span>Status</span>" + smpeStatusBadge(record) + "</div></div>" +
    (record.lastEditedBy ? '<div class="smpe-edit-provenance"><strong>Clinic correction</strong><span>' + esc(record.lastEditorName || "Clinic staff") + ' · ' + esc(AlphaSmpe.date(record.lastEditedAt)) + '</span>' + (record.lastEditReason ? '<p>' + esc(record.lastEditReason) + '</p>' : '') + '</div>' : "") + '</header>' +
    (!item.historical && changed ? '<div class="smpe-alert" role="alert">This form changed after you opened it. Saving and approval are disabled. Save no further changes to this version. <button class="btn btn-secondary btn-sm" data-smpe-latest ' + (editing ? 'disabled title="Cancel the draft before opening the latest form."' : "") + '>Open Latest Form</button></div>' : "") +
    (!editing && canReview && !changed && approvalIssue ? '<div class="smpe-alert" role="alert"><span>Vital Signs and Physical Examination are required. ' + esc(approvalIssue.message) + '</span><button type="button" class="btn btn-secondary btn-sm" data-smpe-enter-measurements ' + (!canEdit ? 'disabled' : '') + '>Enter Measurements</button></div>' : '') +
    editor +
    (editing || !canReview ? "" :
      '<form id="smpeReviewForm" class="card smpe-review-summary"><h3>Clinic Review</h3><p class="muted">Approval records review of this submission. It is not a signed medical clearance.</p>' +
      '<div class="form-group"><label for="smpeRemarks">Review remarks (optional)</label><textarea id="smpeRemarks" name="remarks" rows="3" maxlength="2000" placeholder="Add notes about this review." ' +
      (state.smpeSaving ? "disabled" : "") + ">" + esc(item.reviewRemarks || "") + '</textarea></div><div class="smpe-review-check"><input id="smpeReviewConfirmed" type="checkbox" name="reviewConfirmed" required aria-labelledby="smpeReviewConfirmationText" ' +
      (item.reviewConfirmed ? "checked " : "") + (!canApprove ? "disabled" : "") + "><label for=\"smpeReviewConfirmed\" id=\"smpeReviewConfirmationText\" class=\"smpe-review-check-text\">I have checked this patient's current " + esc(AlphaSmpe.formMeta(record).title) + ' form.</label></div><div class="form-actions"><button class="btn" type="submit" ' +
      (!canApprove ? "disabled" : "") + '>' + (state.smpeSaving ? '<i class="fa-solid fa-circle-notch fa-spin" aria-hidden="true"></i> Saving Review...' : 'Approve & Complete') +
      '</button></div><p class="text-danger" data-smpe-error role="alert"></p></form>') + '</section></div>';
}
async function startSmpeEdit(focusMeasurements = false) {
  const item = state.smpeSelection;
  if (!item || item.previousFormReturn || state.smpeSaving) return;
  if (!["admin", "staff", "doctor"].includes(state.role)) return toast("Only authorized clinic personnel can edit this form.", "error");
  if (!state.firebase?.idToken) {
    try {
      await ensureFirebaseSession();
    } catch {
      // The message below gives the user the next safe action.
    }
    if (state.smpeSelection !== item || state.smpeSaving) return;
    if (!state.firebase?.idToken) return toast("Your session has expired. Please sign in again before editing the form.", "error");
  }
  const live = (data.medicalRecords || []).find(record => (record.recordKey || record.id) === item.key && record.userId === item.record.userId && record.clinicRecordId === item.record.clinicRecordId && AlphaSmpe.isSmpe(record));
  if (!live) return toast("This patient form is no longer available. Refresh the records and try again.", "error");
  if (AlphaSmpe.versionRef(live) !== AlphaSmpe.versionRef(item.record) || String(live.updatedAt || "") !== String(item.record.updatedAt || "")) {
    item.record = AlphaSmpe.formSnapshot(live);
    item.ref = AlphaSmpe.versionRef(live);
    item.historical = AlphaSmpe.completed(live);
    item.reviewConfirmed = false;
    const patient = (data.patients || []).find(candidate => AlphaSmpe.belongsTo(live, candidate));
    if (patient) {
      item.patientName = AlphaSmpe.name(live, patient);
      item.patientNo = patient.patientNo || patient.id || item.patientNo;
    }
  }
  if (!item.editDraft) item.editDraft = AlphaSmpe.fullEditDraft(item.record);
  item.editError = "";
  state.formDirty = false;
  renderWorkspacePageInPlace({ keepWorkspaceScroll: false });
  requestAnimationFrame(() => {
    if (state.smpeSelection !== item) return;
    const form = document.getElementById("smpeEditForm");
    const issue = focusMeasurements && AlphaSmpe.approvalIssue(item.record);
    if (issue && focusSmpeEditIssue(form, { name: "physicalAssessment." + issue.field, message: issue.message })) return;
    form?.querySelector("input")?.focus({ preventScroll: true });
  });
}
function cancelSmpeEdit(discard = false) {
  if (state.smpeSaving || !state.smpeSelection) return;
  if (state.formDirty && !discard) return confirmAction('Discard unsaved changes?', 'Your form changes have not been saved.', 'smpeCancelEdit', state.smpeSelection.key, 'Discard', true);
  delete state.smpeSelection.editDraft;
  delete state.smpeSelection.editError;
  state.formDirty = Boolean(state.smpeSelection.reviewRemarks || state.smpeSelection.reviewConfirmed);
  if (state.smpeSelection.creating) return backFromSmpeForm();
  renderWorkspacePageInPlace({ keepWorkspaceScroll: false });
}
function revealSmpeSaveAfterVitals(event) {
  if (event.defaultPrevented || event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) return;
  if (event.type === "wheel" ? event.deltaY <= Math.abs(event.deltaX) : event.key !== "PageDown") return;
  if (event.target.closest?.("textarea, select")) return;

  const form = event.currentTarget;
  const measurements = "[data-smpe-measurements]";
  if (!event.target.closest?.(measurements) && !form.contains(document.activeElement?.closest(measurements))) return;
  const saveButton = form.querySelector("[data-smpe-edit-save]:enabled");
  if (!saveButton) return;

  form.removeEventListener("wheel", revealSmpeSaveAfterVitals);
  form.removeEventListener("keydown", revealSmpeSaveAfterVitals);
  event.preventDefault();
  saveButton.scrollIntoView({
    block: "nearest",
    behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
  });
}
function updateSmpeEditDraft(target) {
  const form = target.closest?.("#smpeEditForm");
  if (!form || !state.smpeSelection?.editDraft) return false;
  if (state.smpeSaving) return true;
  const draft = state.smpeSelection.editDraft;
  if (target.name === "reason") draft.reason = target.value;
  else {
    const section = target.dataset.smpeSection, field = target.dataset.smpeField;
    if (state.smpeSelection.followUpSource && section !== 'physicalAssessment') return true;
    const fields = AlphaSmpe.fullEditFields(state.smpeSelection.record);
    if (section !== 'medicalHistoryDetails' && (!Object.hasOwn(fields, section) || !fields[section].some(([key]) => key === field))) return true;
    if (section === 'medicalHistoryDetails' && !fields.medicalHistory.some(([key]) => key === field)) return true;
    if (section === "physicalAssessment" && field !== "remarks" && !state.smpeSelection.creating && draft[section][field] !== target.value) {
      form.addEventListener("wheel", revealSmpeSaveAfterVitals, { passive: false });
      form.addEventListener("keydown", revealSmpeSaveAfterVitals);
    }
    draft[section][field] = target.value;
  }
  state.smpeSelection.editError = "";
  const error = target.form?.querySelector("[data-smpe-edit-error]");
  if (error) error.textContent = "";
  if (target.hasAttribute?.('data-smpe-invalid')) {
    target.setCustomValidity(''); target.removeAttribute('aria-invalid'); target.removeAttribute('data-smpe-invalid');
    const hintId = target.dataset.smpeErrorHint;
    if (hintId) { document.getElementById(hintId)?.remove(); target.setAttribute('aria-describedby', (target.getAttribute('aria-describedby') || '').split(/\s+/).filter(id => id !== hintId).join(' ')); delete target.dataset.smpeErrorHint; }
  }
  state.formDirty = true;
  return true;
}
function focusSmpeEditIssue(form, issue) {
  const field = form?.elements.namedItem(issue?.name);
  if (!field?.focus) return false;
  field.setCustomValidity(issue.message); field.setAttribute('aria-invalid', 'true'); field.setAttribute('data-smpe-invalid', '');
  const id = 'smpe-field-error-' + issue.name.replace(/[^a-z0-9_-]/gi, '-');
  let hint = document.getElementById(id);
  if (!hint) { hint = document.createElement('small'); hint.id = id; hint.className = 'smpe-field-error'; field.parentElement.append(hint); }
  hint.textContent = issue.message; field.dataset.smpeErrorHint = id;
  field.setAttribute('aria-describedby', [...new Set((field.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean).concat(id))].join(' '));
  field.focus({ preventScroll: true }); field.scrollIntoView({ block: 'center', behavior: 'instant' });
  return true;
}
async function submitSmpeEdit(form) {
  if (state.smpeSaving || state.smpeSelection?.photoBusy) return;
  const selected = state.smpeSelection;
  if (!selected?.editDraft || selected.previousFormReturn || !["admin", "staff", "doctor"].includes(state.role) || !state.firebase?.idToken || !(selected.creating ? window.AlphaFirebase?.createPatientMedicalForm : window.AlphaFirebase?.updatePatientMedicalForm)) return toast("Medical form editing is unavailable. Sign in again or update the desktop backend.", "error");
  const issue = AlphaSmpe.fullEditIssue(selected.editDraft, Date.now(), { vitalsOnly: Boolean(selected.followUpSource) });
  if (issue) { selected.editError = issue.message; focusSmpeEditIssue(form, issue); return; }
  if (!form.reportValidity()) { const field = form.querySelector(':invalid'); if (field) focusSmpeEditIssue(form, { name: field.name, message: field.validationMessage }); return; }
  const focusedName = form.contains?.(document.activeElement) ? document.activeElement.name : '';
  let saveIssue = null;
  const input = selected.creating && selected.followUpSource
    ? { ...(selected.record.userId ? { userId: selected.record.userId } : { clinicRecordId: selected.record.clinicRecordId }), sourceFormKey: selected.followUpSource.key, expectedSourceRevision: selected.followUpSource.revision, expectedSourceSubmittedAt: selected.followUpSource.submittedAt, physicalAssessment: JSON.parse(JSON.stringify(selected.editDraft.physicalAssessment)) }
    : { ...(selected.creating ? { ...(selected.record.userId ? { userId: selected.record.userId } : { clinicRecordId: selected.record.clinicRecordId }), examinationType: AlphaSmpe.formType(selected.record) } : { expectedRevision: AlphaSmpe.revision(selected.record), expectedSubmittedAt: AlphaSmpe.submittedAt(selected.record) }), ...JSON.parse(JSON.stringify(selected.editDraft)) };
  const reviewerUid = state.firebase.uid, generation = state.syncGeneration || 0;
  const isCurrent = () => state.firebase?.uid === reviewerUid && (state.syncGeneration || 0) === generation;
  const operation = {}; state.smpeSaveOperation = operation;
  state.smpeSaving = true;
  form.querySelector("fieldset").disabled = true;
  form.querySelectorAll("button").forEach(button => { button.disabled = true; });
  const saveButton = form.querySelector('[type="submit"]');
  saveButton.ariaBusy = "true";
  saveButton.innerHTML = '<i class="fa-solid fa-circle-notch fa-spin" aria-hidden="true"></i> Saving Changes...';
  try {
    await renewSecureDesktopSession();
    if (!isCurrent()) return;
    const result = await (selected.creating ? AlphaFirebase.createPatientMedicalForm : AlphaFirebase.updatePatientMedicalForm)(state.firebase.idToken, selected.key, input);
    if (!isCurrent()) return;
    if (!AlphaSmpe.isSmpe(result?.record) || result.record.recordKey !== selected.key || result.record.userId !== selected.record.userId || result.record.clinicRecordId !== selected.record.clinicRecordId) throw new Error("The saved form could not be verified. Reopen the latest version.");
    const index = (data.medicalRecords || []).findIndex(record => (record.recordKey || record.id) === selected.key);
    if (index >= 0) data.medicalRecords[index] = result.record;
    else (data.medicalRecords ||= []).push(result.record);
    selected.record = AlphaSmpe.formSnapshot(result.record);
    selected.ref = AlphaSmpe.versionRef(result.record);
    const patient = (data.patients || []).find(patient => AlphaSmpe.belongsTo(result.record, patient));
    selected.patientName = AlphaSmpe.name(result.record, patient);
    if (patient && /^(approved|completed|reviewed)$/i.test(String(result.record.status))) {
      patient.name = selected.patientName;
      if (result.record.firstApprovedAt) patient.firstApprovedAt = result.record.firstApprovedAt;
      for (const [key, field] of [['birthdate', 'dateOfBirth'], ['sex', 'sex'], ['contact', 'contactNumber'], ['address', 'presentAddress']]) if (Object.hasOwn(result.record.personalBackground || {}, field)) patient[key] = result.record.personalBackground[field];
    }
    selected.creating = false; selected.historical = AlphaSmpe.completed(result.record);
    delete selected.followUpSource;
    selected.reviewConfirmed = false;
    delete selected.editDraft;
    delete selected.editError;
    if (state.smpeSelection === selected) state.formDirty = Boolean(selected.reviewRemarks);
    AlphaFirebase.invalidateClinicData(["medicalRecords", "patientProfiles", "notifications", "auditLogs"]);
    if (patient) window.AlphaClinicalWorkspace?.invalidatePatient?.(patient);
    toast(result.unchanged ? "No form values changed." : "Medical form saved.");
    scheduleRealtimePoll(250);
  } catch (error) {
    if (!isCurrent()) return;
    selected.editError = window.AlphaFirebase?.friendlyError(error) || "The medical form changes could not be saved. Try again.";
    const message = String(error.message || ''), measurement = message.match(/measurement for (\w+)/i);
    const name = measurement ? 'physicalAssessment.' + measurement[1] : /blood pressure/i.test(message) ? 'physicalAssessment.bloodPressure' : /age from/i.test(message) ? 'personalBackground.age' : /date of birth/i.test(message) ? 'personalBackground.dateOfBirth' : /email address/i.test(message) ? 'personalBackground.emailAddress' : /valid sex/i.test(message) ? 'personalBackground.sex' : '';
    if (name && form.elements.namedItem(name)) saveIssue = { name, message: selected.editError };
    toast(selected.editError, "error");
    if (["SMPE_STALE", "SMPE_COMPLETED"].includes(error.code)) { AlphaFirebase.invalidateClinicData(["medicalRecords"]); scheduleRealtimePoll(250); }
  } finally {
    if (state.smpeSaveOperation === operation) { state.smpeSaving = false; delete state.smpeSaveOperation; }
    if (isCurrent() && ["records", "patient-records"].includes(state.page) && state.smpeSelection === selected) {
      if (selected.editDraft) {
        renderWorkspacePageInPlace();
        requestAnimationFrame(() => { if (state.smpeSelection !== selected) return; const next = document.getElementById('smpeEditForm'); if (saveIssue) focusSmpeEditIssue(next, saveIssue); else next?.elements.namedItem(focusedName)?.focus({ preventScroll: true }); });
      } else renderAtWorkspaceTop();
    }
  }
}
async function submitSmpeReview(form) {
  if (state.smpeSaving) return;
  const selected = state.smpeSelection;
  if (selected?.editDraft) return toast("Save or cancel the medical form changes before approving this form.", "error");
  if (!selected || selected.historical || !["admin", "staff"].includes(state.role) || !state.firebase?.idToken || !window.AlphaFirebase?.approveSmpeRecord) return toast("Sign in with a clinic account authorized to approve forms.", "error");
  const live = (data.medicalRecords || []).find(record => (record.recordKey || record.id) === selected.key && AlphaSmpe.belongsTo(record, selected.record) && AlphaSmpe.isSmpe(record));
  if (!live || AlphaSmpe.versionRef(live) !== selected.ref || String(live.updatedAt || "") !== String(selected.record.updatedAt || "") || AlphaSmpe.completed(live)) {
    return toast("Open the latest pending form before approving.", "error");
  }
  const approvalIssue = AlphaSmpe.approvalIssue(selected.record);
  if (approvalIssue) {
    const errorLabel = form.querySelector("[data-smpe-error]");
    if (errorLabel) errorLabel.textContent = "Complete all Vital Signs and Physical Examination measurements before approval. " + approvalIssue.message;
    return toast(approvalIssue.message, "error");
  }
  if (!form.reportValidity()) return;
  const input = { expectedRevision: AlphaSmpe.revision(selected.record), expectedSubmittedAt: AlphaSmpe.submittedAt(selected.record), remarks: form.elements.remarks.value.trim() };
  const reviewerUid = state.firebase.uid;
  const button = form.querySelector('[type="submit"]');
  state.smpeSaving = true;
  button.disabled = true;
  button.textContent = "Saving Review...";
  const errorLabel = form.querySelector("[data-smpe-error]");
  try {
    await renewSecureDesktopSession();
    if (!state.firebase?.idToken || state.firebase.uid !== reviewerUid) throw new Error("The signed-in account changed. Open and review this form again.");
    const result = await AlphaFirebase.approveSmpeRecord(state.firebase.idToken, selected.key, input);
    const index = (data.medicalRecords || []).findIndex(record => (record.recordKey || record.id) === selected.key);
    if (index >= 0) data.medicalRecords[index] = result.record;
    markNotificationsReadInDesktop([{ id: "smpe-" + selected.key + "-r" + input.expectedRevision }]);
    AlphaFirebase.invalidateClinicData(["medicalRecords", "notifications", "auditLogs"]);
    // Never overwrite another page if the user navigated while the request ran.
    if (state.page === "records" && state.smpeSelection === selected) {
      state.medicalRecordsView = AlphaSmpe.viewFor(AlphaSmpe.formType(result.record), true); state.subview = "list"; state.smpeSelection = null;
      renderAtWorkspaceTop();
    }
    toast(result.duplicate ? "This form was already reviewed. It is in history." : AlphaSmpe.formMeta(result.record).label + " approved and moved to history. The patient has been notified.");
    scheduleRealtimePoll(250);
  } catch (error) {
    const message = window.AlphaFirebase?.friendlyError(error) || error.message || "The review could not be saved.";
    if (errorLabel?.isConnected) errorLabel.textContent = message;
    toast(message, "error");
    // Keep the viewed answers, checkbox and remarks intact; do not approve a
    // newly received version automatically after a conflict or network retry.
    if (error.code === "SMPE_STALE") {
      AlphaFirebase.invalidateClinicData(["medicalRecords"]);
      scheduleRealtimePoll(250);
    }
  } finally {
    state.smpeSaving = false;
    if (button?.isConnected) {
      const current = (data.medicalRecords || []).find(record => (record.recordKey || record.id) === selected.key);
      button.disabled = !current || !AlphaSmpe.isSmpe(current) || AlphaSmpe.versionRef(current) !== selected.ref || String(current.updatedAt || "") !== String(selected.record.updatedAt || "") || AlphaSmpe.completed(current) || Boolean(AlphaSmpe.approvalIssue(current));
      button.textContent = "Approve & Complete";
    }
  }
}
async function downloadSelectedSmpePdf(button) {
  const selected = state.smpeSelection;
  const downloadStatus = String(selected?.record?.status || "").toLowerCase();
  const canDownload = ["approved", "reviewed", "completed"].includes(downloadStatus) && Boolean(selected?.record?.reviewedAt);
  if (!canDownload) return toast("Approve and complete the medical form review before exporting the PDF.", "error");
  if (selected?.editDraft || state.smpeSaving) return toast("Save or cancel changes before exporting the saved medical form.", "error");
  if (!selected || !window.desktopBridge?.downloadSmpePdf) return toast("PDF export is available in the desktop app.", "error");
  button.disabled = true;
  try {
    const result = await window.desktopBridge.downloadSmpePdf({ record: { ...selected.record, recordKey: selected.key }, patient: {
      name: selected.patientName, patientNo: selected.patientNo,
    } });
    if (result?.ok) toast(result.dialogOpened ? "Android print options opened. Choose a printer or Save as PDF." : "PDF saved: " + result.filename);
    else if (!result?.canceled) toast(result?.error || "PDF could not be saved.", "error");
  } catch { toast("PDF could not be saved. Please try again.", "error"); }
  finally { if (button.isConnected) button.disabled = false; }
}
function filteredPatientRecords() {
  return monthlyPatientRecords().filter((p) =>
    `${p.name} ${p.id} ${p.email || ""} ${p.contact || ""}`.toLowerCase().includes(String(state.search || "").trim().toLowerCase()),
  ).sort((left, right) => String(left.name || "").trim().localeCompare(String(right.name || "").trim(), "en", { sensitivity: "base", numeric: true }));
}
function monthlyPatientRecords(selected = state.patientRecordsMonth || AlphaClinical.month()) {
  return AlphaClinical.directory(data.patients, data.medicalRecords || [], selected);
}
function renderPatientMonthSelector() {
  return renderRecordMonthFilter("patients");
}
function renderRecordMonthFilter(kind) {
  const key = kind === "patients" ? "patientRecordsMonth" : "patientFormHistoryMonth";
  const selected = state[key] || AlphaClinical.month();
  const scope = ["all", "undated"].includes(selected) ? selected : "month";
  const label = kind === "patients" ? "Registration" : "Completed review";
  return '<div class="record-month-filter"><select data-record-month-scope="' + kind + '" aria-label="' + label + ' archive">' + [["month", "By month"], ["all", "All months"], ["undated", "Undated records"]].map(([value, title]) => '<option value="' + value + '" ' + (scope === value ? 'selected' : '') + '>' + title + '</option>').join('') + '</select><input type="month" min="0001-01" max="9999-12" data-record-month="' + kind + '" aria-label="' + label + ' month" title="Choose a month to view its archived records" value="' + (scope === "month" ? esc(selected) : '') + '" ' + (scope === "month" ? '' : 'disabled') + '></div>';
}
function applyRecordMonthFilter(input) {
  const kind = input?.dataset.recordMonth || input?.dataset.recordMonthScope;
  const patients = kind === "patients";
  if (!["patients", "forms"].includes(kind) || !input.isConnected || state.screen !== "app" || (state.subview || "list") !== "list") return false;
  if (patients ? !["admin", "staff", "doctor"].includes(state.role) || !(state.page === "patient-records" || state.page === "records" && state.medicalRecordsView === "patients") : !["admin", "staff", "doctor"].includes(state.role) || state.page !== "records" || !AlphaSmpe.historyView(state.medicalRecordsView)) return false;
  if (!input.closest(patients ? "#pageContent .patient-records-toolbar" : "#pageContent .smpe-directory-toolbar")) return false;
  const isMonth = input.hasAttribute("data-record-month");
  const value = isMonth ? input.value || "all" : input.value === "month" ? "" : input.value;
  if (!input.validity.valid || (isMonth ? value !== "all" && !/^(?!0000)\d{4}-(0[1-9]|1[0-2])$/.test(value) : !["", "all", "undated"].includes(value))) return false;
  state[patients ? "patientRecordsMonth" : "patientFormHistoryMonth"] = value === AlphaClinical.month() ? "" : value;
  // A selected month replaces any narrower day filter from a previous archive.
  if (!patients) for (const prefix of ["allForms", "smpe", "mape"]) state[prefix + "HistoryDateFilter"] = "";
  const next = document.createElement("template");
  next.innerHTML = patients ? renderPatientRecordsDirectory() : renderSmpeDirectory();
  const selector = patients ? ".patient-records-table tbody" : ".smpe-directory tbody";
  document.querySelector("#pageContent " + selector).replaceChildren(...next.content.querySelector(selector).childNodes);
  // Preserve the native calendar and focused year/month segment while typing.
  const group = input.closest(".record-month-filter");
  const fresh = next.content.querySelector(".record-month-filter");
  group.querySelector("select").value = fresh.querySelector("select").value;
  const monthInput = group.querySelector("input");
  monthInput.disabled = fresh.querySelector("input").disabled;
  monthInput.value = fresh.querySelector("input").value;
  if (patients) syncPatientRecordsExportControls();
  else {
    document.querySelectorAll("[data-smpe-history-export]").forEach(button => { button.disabled = Boolean(state.smpeHistoryExportBusy) || !filteredSmpeDirectory().length; });
  }
  return true;
}
function refreshClinicalRecordMonth() {
  const current = AlphaClinical.month();
  if (!state.clinicalCalendarMonth) { state.clinicalCalendarMonth = current; return false; }
  if (current === state.clinicalCalendarMonth || state.screen !== "app" || state.formDirty || state.smpeSaving || state.smpeSelection?.editDraft || modalRoot.childElementCount || state.patientRecordsExportBusy || state.smpeHistoryExportBusy) return false;
  state.clinicalCalendarMonth = current;
  if (!state.patientFormHistoryMonth) for (const prefix of ["allForms", "smpe", "mape"]) state[prefix + "HistoryDateFilter"] = "";
  const directory = (state.subview || "list") === "list" && (state.page === "patient-records" || state.page === "records" && (state.medicalRecordsView === "patients" || AlphaSmpe.historyView(state.medicalRecordsView)));
  if (!directory && state.page !== "dashboard") return false;
  render({ keepWorkspaceScroll: true });
  return true;
}
function initClinicalRecordsWorkspace() {
  document.addEventListener("change", event => {
    if (event.target.matches("[data-record-month], [data-record-month-scope]")) applyRecordMonthFilter(event.target);
  });
  state.clinicalCalendarMonth = AlphaClinical.month();
  setInterval(refreshClinicalRecordMonth, 1000);
  window.addEventListener("focus", refreshClinicalRecordMonth);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) refreshClinicalRecordMonth(); });
  AlphaClinicalWorkspace.init({
    api: AlphaFirebase,
    session: () => state.screen === "app" && state.firebase?.uid && ["admin","staff","doctor"].includes(state.role) ? { uid: state.firebase.uid, token: state.firebase.idToken, generation: state.syncGeneration || 0 } : null,
    patient: () => data.patients.find(patient => patient.id === state.selectedId),
    isSelected: id => state.screen === "app" && state.subview === "detail" && state.selectedId === id,
    isHistoryActive: () => state.page === "patient-records" && state.subview === "detail" && state.filter === "clinical_history",
    invalidate: id => { if (state.screen === "app" && state.subview === "detail" && state.selectedId === id) render(); },
    showHistory: id => { if (state.screen === "app" && state.subview === "detail" && state.selectedId === id) { state.filter = "clinical_history"; render(); } },
    showModal, closeModal, toast,
  });
}
function patientRecordsExportPayload(format) {
  return {format,filters:{month:state.patientRecordsMonth || AlphaClinical.month(),search:String(state.search || "").trim()},rows:filteredPatientRecords().map(p=>({patientId:String(p.id || ""),fullName:String(p.name || ""),age:p.age == null ? "" : String(p.age),sex:String(p.sex || ""),contact:String(p.contact || ""),email:String(p.email || "")}))};
}
function syncPatientRecordsExportControls() {
  const busy=state.patientRecordsExportBusy,hasRows=filteredPatientRecords().length>0;
  document.querySelectorAll("[data-patient-records-export]").forEach(button=>{
    button.disabled=Boolean(busy)||!hasRows;
    button.setAttribute("aria-busy",String(busy===button.dataset.patientRecordsExport));
    button.querySelector("span").textContent=busy===button.dataset.patientRecordsExport?"Saving...":button.dataset.patientRecordsExport==="xlsx"?"Export to Excel":"Export to PDF";
  });
}
async function exportPatientRecords(format) {
  if(state.screen!=="app"||!(state.page==="patient-records"||state.page==="records"&&(state.medicalRecordsView||"patients")==="patients")||(state.subview||"list")!=="list"||!["admin","staff"].includes(state.role)||!["xlsx","pdf"].includes(format)||state.patientRecordsExportBusy)return false;
  const owner=state.firebase?.uid,generation=state.syncGeneration||0;
  if(!owner||!state.firebase?.idToken){toast("Sign in with an authorized clinic account before exporting patient records.","error");return false;}
  const payload=patientRecordsExportPayload(format);
  if(!payload.rows.length){toast("No matching patient records to export.","error");return false;}
  if(!window.desktopBridge?.exportPatientRecords){toast("Restart Alphastar Desktop to load patient records exports.","error");return false;}
  const isCurrent=()=>state.screen==="app"&&owner===state.firebase?.uid&&generation===(state.syncGeneration||0)&&["admin","staff"].includes(state.role);
  const operation={};state.patientRecordsExportOperation=operation;state.patientRecordsExportBusy=format;syncPatientRecordsExportControls();
  try{
    const result=await window.desktopBridge.exportPatientRecords(payload);
    if(!isCurrent()||result?.canceled)return false;
    if(!result?.ok)throw Error(result?.error||"Patient records could not be saved.");
    toast(result.dialogOpened ? "Android print options opened. Choose a printer or Save as PDF." : (format==="xlsx"?"Excel":"PDF")+" saved: "+result.filename);return true;
  }catch(error){if(isCurrent())toast(error.message||"Patient records could not be saved.","error");return false;}
  finally{if(state.patientRecordsExportOperation===operation){state.patientRecordsExportBusy="";delete state.patientRecordsExportOperation;syncPatientRecordsExportControls();}}
}
function renderPatientRecordsDirectory() {
  if (state.subview === "detail") return renderPatientDetail();
  if (["add", "edit"].includes(state.subview)) return renderPatientForm();
  const rows = filteredPatientRecords();
  const exports='<div class="system-logs-export-actions patient-records-export-actions" role="group" aria-label="Export filtered patient records">'+[["xlsx","Excel"],["pdf","PDF"]].map(([format,label])=>'<button type="button" class="system-log-export-button" data-patient-records-export="'+format+'" '+(state.patientRecordsExportBusy||!rows.length?'disabled':'')+' aria-busy="'+(state.patientRecordsExportBusy===format)+'"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M14 2H6a2 2 0 0 0-2-2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><path d="M14 2v6h6M12 11v7m-3-3 3 3 3-3"/></svg><span>'+(state.patientRecordsExportBusy===format?'Saving...':'Export to '+label)+'</span></button>').join('')+'</div>';
  return `${exports}<div class="toolbar patient-records-toolbar"><div class="search-box"><i class="fa-solid fa-magnifying-glass"></i><input data-search aria-label="Search patient records" placeholder="Search by name, patient ID, email or contact..." value="${esc(state.search)}" /></div>${renderPatientMonthSelector()}${state.role === "admin" ? '<button class="btn patient-records-add" data-patient-add><i class="fa-solid fa-user-plus"></i> Add Patient</button>' : ""}</div><article class="card table-card"><div class="table-scroll patient-records-scroll" tabindex="0" role="region" aria-label="Scrollable patient records"><table class="patient-records-table"><colgroup><col class="record-number-col"><col class="patient-id-col"><col class="patient-name-col"><col class="patient-age-col"><col class="patient-sex-col"><col class="patient-contact-col"><col class="patient-email-col"><col class="patient-actions-col"></colgroup><thead><tr><th scope="col" class="record-row-number">No.</th><th scope="col">Patient ID</th><th scope="col">Full Name</th><th scope="col">Age</th><th scope="col">Sex</th><th scope="col">Contact</th><th scope="col">Email Address</th><th scope="col">View Records</th></tr></thead><tbody>${rows.length ? rows.map((p, rowIndex) => `<tr><td class="record-row-number" data-label="No.">${rowIndex + 1}</td><td><strong>${esc(p.id)}</strong></td><td><div class="cell-title"><div class="avatar small">${esc(initials(p.name))}</div><strong>${esc(p.name)}</strong></div></td><td>${esc(AlphaSmpe.text(p.age))}</td><td>${esc(AlphaSmpe.text(p.sex))}</td><td>${esc(AlphaSmpe.text(p.contact))}</td><td>${esc(AlphaSmpe.text(p.email))}</td><td><button class="action-btn patient-record-view" aria-label="View records for ${esc(p.name)}" data-patient-view="${esc(p.id)}"><i class="fa-solid fa-eye" aria-hidden="true"></i> View</button></td></tr>`).join("") : '<tr><td colspan="8"><div class="empty"><i class="fa-solid fa-folder-open"></i>No matching patient records.</div></td></tr>'}</tbody></table></div></article>`;
}
function renderPatientForm() {
  const patient =
    data.patients.find((item) => item.id === state.selectedId) || {};
  const editing = Boolean(patient.id);
  const option = (value, current) =>
    `<option ${current === value ? "selected" : ""}>${value}</option>`;
  return `<div class="section-head" style="margin-top:0"><div><button class="clinic-back-button btn btn-secondary btn-sm" data-back-list><i class="fa-solid fa-arrow-left"></i> Back</button><h2 style="margin-top:15px">Patient Information</h2></div></div>
    <form id="patientForm" class="card"><div class="card-body" style="padding-top:22px">
      <div class="form-row">
        <div class="form-group account-floating-field"><input id="patientName" name="name" autocomplete="name" placeholder=" " value="${esc(patient.name || "")}" required /><label for="patientName">Full Name</label></div>
        <div class="form-group account-floating-field"><input id="patientBirthdate" name="birthdate" type="date" autocomplete="bday" max="${new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date())}" value="${esc(patient.birthdate || "")}" required /><label for="patientBirthdate">Date of Birth</label></div>
      </div>
      <div class="form-row">
        <div class="form-group account-floating-field"><select id="patientSex" name="sex" autocomplete="sex"><option value="">Not provided</option>${["Female", "Male", "Intersex", "Other", "Prefer not to say"].map((value) => option(value, patient.sex)).join("")}</select><label for="patientSex">Sex</label></div>
        <div class="form-group account-floating-field"><input id="patientContact" name="contact" type="tel" autocomplete="tel" placeholder=" " value="${esc(patient.contact || "")}" required /><label for="patientContact">Contact</label></div>
      </div>
      <div class="form-row">
        <div class="form-group account-floating-field"><input id="patientEmail" name="email" type="email" autocomplete="email" maxlength="254" placeholder=" " value="${esc(patient.email || "")}" ${patient.userId ? "readonly" : ""} /><label for="patientEmail">Email Address${patient.userId ? "" : " (optional)"}</label></div>
        <div class="form-group account-floating-field"><input id="patientAddress" name="address" autocomplete="street-address" placeholder=" " value="${esc(patient.address || "")}" required /><label for="patientAddress">Address</label></div>
      </div>
      <div class="form-actions"><button type="button" class="btn btn-secondary" data-back-list>Cancel</button><button class="btn">${editing ? "Save Changes" : "Save Patient Record"}</button></div>
    </div></form>`;
}
function selectPatientRecordAccount(form) {
  const patient = data.patients.find(item => item.userId && item.userId === form.elements.userId?.value);
  const local = data.patients.find(item => item.id === state.selectedId);
  if (form.elements.confirmPatientLink) form.elements.confirmPatientLink.checked = false;
  const fill = (field, value) => {
    const control = form.elements[field];
    control.value = value;
    control.dispatchEvent(new Event("input", { bubbles: true }));
  };
  const fields = ["name", "birthdate", "sex", "contact", "email", "address"];
  if (!local?.id) {
    if (patient && !form.elements.email.readOnly) form._clinicPatientDraft = Object.fromEntries(fields.map(field => [field, form.elements[field].value]));
    for (const field of fields) fill(field, (patient || form._clinicPatientDraft)?.[field] || "");
  } else {
    fill("email", patient?.email || "");
  }
  form.elements.email.readOnly = Boolean(patient || local?.id);
  state.formDirty = true;
  saveFormDraft(form);
}
async function savePatientRecordForm(form) {
  if (state.patientRecordSaving?.owner === state.firebase?.uid) return;
  if (state.role !== "admin") return toast("Only an administrator can update patient contact details.", "error");
  const found = data.patients.find(patient => patient.id === state.selectedId);
  const values = Object.fromEntries(new FormData(form));
  const uid = found?.userId || '';
  const account = data.patients.find(patient => patient.userId && patient.userId === uid);
  const clinicOnly = !uid;
  if (!clinicOnly && !account) return toast("Select the patient's registered mobile account before saving.", "error");
  if (!clinicOnly && found && !found.userId && values.confirmPatientLink !== "on") return toast("Confirm that the selected account belongs to this patient.", "error");
  if (!state.firebase?.idToken || !(clinicOnly ? window.AlphaFirebase?.saveClinicPatientRecord : window.AlphaFirebase?.updatePatientProfile)) return toast("Connect and sign in before saving this patient record.", "error");
  const patch = { fullName: String(values.name || "").trim(), birthDate: String(values.birthdate || ""), gender: String(values.sex || ""), phone: String(values.contact || "").trim(), address: String(values.address || "").trim() };
  const owner = state.firebase.uid, generation = state.syncGeneration || 0;
  const isCurrent = () => state.firebase?.uid === owner && (state.syncGeneration || 0) === generation;
  const controls = [...form.querySelectorAll("input,select,button")].map(control => [control, control.disabled]);
  const submit = form.querySelector('button:not([type="button"])'), label = submit?.innerHTML;
  const operation = { owner, generation };
  state.patientRecordSaving = operation;
  controls.forEach(([control]) => { control.disabled = true; });
  if (submit) submit.textContent = "Saving...";
  try {
    await ensureFirebaseSession();
    if (!isCurrent()) return;
    let result, savedPatient = account;
    if (clinicOnly) {
      // Keep the random reference on this form so a failed/lost reply can be
      // retried without creating a second patient. It is never an Auth UID.
      const recordId = found?.clinicRecordId || (form.dataset.clinicRecordId ||= "clinic_" + crypto.randomUUID().replace(/-/g, ""));
      result = await AlphaFirebase.saveClinicPatientRecord(state.firebase.idToken, recordId, { ...patch, email: String(values.email || "").trim() });
    } else {
      result = await AlphaFirebase.updatePatientProfile(state.firebase.idToken, uid, patch);
    }
    if (!isCurrent()) return;
    if (clinicOnly) {
      if (found && !found.clinicRecordId) {
        data.patientLinkArchive ||= [];
        data.patientLinkArchive.push({ original: structuredClone(found), clinicRecordId: result.saved.clinicRecordId, migratedAt: new Date().toISOString() });
      }
      savedPatient = found || data.patients.find(patient => patient.clinicRecordId === result.saved.clinicRecordId);
      if (!savedPatient) { savedPatient = {}; data.patients.push(savedPatient); }
    } else if (found && !found.userId) {
      data.patientLinkArchive ||= [];
      data.patientLinkArchive.push({ original: structuredClone(found), linkedUserId: uid, linkedAt: new Date().toISOString() });
      data.patients = data.patients.filter(patient => patient !== found);
    }
    Object.assign(savedPatient, result.saved);
    savedPatient.age = AlphaFirebase.patientAgeFromBirthDate(savedPatient.birthdate);
    save({ sync: false });
    markFormDraftCommitted(form);
    state.selectedId = savedPatient.id;
    state.subview = "list";
    state.formDirty = false;
    state.liveChangePending = true;
    if (!found) { state.search = ''; state.patientRecordsMonth = ''; }
    toast(clinicOnly ? "Patient record saved." : found && !found.userId ? "Patient record linked and saved. The original local record was kept as a backup." : "Patient record saved to Firebase.");
    render();
    scheduleRealtimePoll(250);
  } catch (error) {
    if (isCurrent()) toast(AlphaFirebase.friendlyError(error), "error");
  } finally {
    if (state.patientRecordSaving === operation) state.patientRecordSaving = false;
    controls.forEach(([control, disabled]) => { if (control.isConnected) control.disabled = disabled; });
    if (submit?.isConnected) submit.innerHTML = label;
  }
}
function renderPatientDetail() {
  const p =
    data.patients.find((x) => x.id === state.selectedId);
  if (p && !p.userId && !p.clinicRecordId && state.role === "admin") return renderPatientForm();
  if (!p || p.desktopRecordRemovedAt) {
    // The open selection may disappear during a refresh. Never throw, or
    // silently replace the selected patient's detail with another patient.
    return '<article class="card"><div class="card-body"><h2>Patient record unavailable</h2>' +
      '<p>The selected patient is no longer available in the latest records. Return to the directory to choose a patient.</p>' +
      '<button class="clinic-back-button btn btn-secondary" data-back-list><i class="fa-solid fa-arrow-left"></i> Back to Patient Records</button></div></article>';
  }
  const tab = ["info", "medical_forms", "clinical_history"].includes(state.filter) ? state.filter : "info";
  const edit = p.clinicRecordId && state.role === "admin" ? `<button class="btn btn-secondary btn-sm" data-patient-edit="${esc(p.id)}">Edit Patient</button>` : "";
  const remove = state.role === "admin" && (p.clinicRecordId || p.userId) ? '<button type="button" class="btn btn-danger btn-sm" data-patient-record-delete><i class="fa-solid fa-trash" aria-hidden="true"></i> Delete Patient</button>' : "";
  return `<div class="patient-record-detail"><div class="patient-detail-navigation"><button class="clinic-back-button btn btn-secondary btn-sm" data-back-list><i class="fa-solid fa-arrow-left" aria-hidden="true"></i> Back</button></div><header class="card patient-detail-header"><div class="patient-detail-identity"><div class="avatar" aria-hidden="true">${esc(initials(p.name))}</div><div><h2>${esc(p.name)}</h2><p class="patient-detail-id">${esc(p.id)}</p><p>${esc(AlphaSmpe.text(p.email))}</p></div></div><div class="patient-detail-actions">${edit}${remove}${p.userId || p.clinicRecordId ? '<button class="btn" data-clinical-action>Select Services</button>' : ""}</div></header><div class="tabs patient-detail-tabs" role="group" aria-label="Patient record sections">${[
    ["info", "Patient Information"],
    ["medical_forms", "Medical Form"],
    ["clinical_history", "Patient Visit History"],
  ]
    .map(
      ([id, label]) =>
        `<button class="tab-btn ${tab === id ? "active" : ""}" data-detail-filter="${id}" aria-pressed="${tab === id}">${label}</button>`,
    )
    .join("")}</div>${patientDetailTab(p, tab)}</div>`;
}
function confirmPatientRecordDeletion() {
  if (state.role !== "admin" || state.page !== "patient-records" || state.subview !== "detail") return;
  const patient = data.patients.find(row => row.id === state.selectedId);
  if (!patient || patient.desktopRecordRemovedAt || !(patient.clinicRecordId || patient.userId)) return;
  confirmAction("Delete patient record?", `Remove <strong>${esc(patient.name)}</strong> from the desktop Patient Records directory. Clinic history and mobile access will be retained.`, "deletePatientRecord", esc(patient.id), "Delete Patient", true);
}

async function removeSelectedPatientRecord(id) {
  if (state.patientRecordDeleting || state.role !== "admin" || state.page !== "patient-records" || state.subview !== "detail" || String(state.selectedId) !== id) return;
  const patient = data.patients.find(row => String(row.id) === id);
  const owner = state.firebase?.uid;
  if (!patient || patient.desktopRecordRemovedAt || !owner || !window.AlphaFirebase?.deletePatientRecord) return;
  const generation = state.syncGeneration;
  const dialogButton = modalRoot.querySelector('[data-confirm="deletePatientRecord"]');
  state.patientRecordDeleting = true;
  if (dialogButton) { dialogButton.disabled = true; dialogButton.textContent = "Deleting?"; }
  try {
    await renewSecureDesktopSession();
    if (state.firebase?.uid !== owner || state.syncGeneration !== generation) return;
    const result = await AlphaFirebase.deletePatientRecord(state.firebase.idToken, patient);
    if (state.firebase?.uid !== owner || state.syncGeneration !== generation) return;
    for (const row of data.patients) {
      if (row.userId === result.recordId || row.clinicRecordId === result.recordId) row.desktopRecordRemovedAt = result.removedAt;
    }
    state.patientRecordDeleting = false;
    closeModal({ preserveDraft: false });
    state.subview = "list";
    state.selectedId = null;
    save({ sync: false });
    render();
    scheduleRealtimePoll(250);
    toast("Patient removed from Patient Records.");
  } catch (error) {
    if (state.firebase?.uid === owner && state.syncGeneration === generation) toast(AlphaFirebase.friendlyError(error), "error");
  } finally {
    state.patientRecordDeleting = false;
    if (dialogButton?.isConnected) { dialogButton.disabled = false; dialogButton.textContent = "Delete Patient"; }
  }
}

function patientSubmittedRecords(patient) {
  const records = Array.isArray(data.medicalRecords) ? data.medicalRecords : patient.submittedMedicalRecords || [];
  return records.filter(record => AlphaSmpe.belongsTo(record, patient) && AlphaSmpe.isSmpe(record));
}
function patientQueueVisits(patient) {
  return (data.queue || []).filter(entry => {
    if (!entry || entry.deleted || entry.deletedAt) return false;
    const owners = [entry.userId, entry.patientUserId].filter(Boolean);
    // Explicit identities take precedence. Never match a patient by name,
    // email, phone, queue number or a conflicting fallback public identifier.
    if (owners.length) return !entry.clinicRecordId && Boolean(patient.userId) && owners.every(id => id === patient.userId);
    if (entry.clinicRecordId) return Boolean(patient.clinicRecordId) && entry.clinicRecordId === patient.clinicRecordId;
    const publicIds = [entry.patientNo, entry.patientId, entry.patientNumber].filter(Boolean);
    return publicIds.length > 0 && publicIds.every(id => id === patient.id || id === patient.patientNo);
  }).sort((a, b) => (Date.parse(b.checkedInAt || b.createdAt || b.queueDate || "") || 0) - (Date.parse(a.checkedInAt || a.createdAt || a.queueDate || "") || 0));
}
function patientDetailTab(p, tab) {
  if (tab === "clinical_history") return AlphaClinicalWorkspace.render(p);
  if (tab === "medical_forms") return '<section class="patient-background-records" aria-label="Medical Form">' + renderPatientSmpeCards(p) + '</section>';
  const detail = value => esc(AlphaSmpe.text(value));
  return `<div class="summary-split medical-patient-summary"><article class="card patient-summary"><h3 class="patient-info-title"><i class="fa-solid fa-user" aria-hidden="true"></i> Personal Details</h3><div class="info-list">${infoRow("Age", detail(p.age))}${infoRow("Sex", detail(p.sex))}${infoRow("Date of Birth", p.birthdate ? esc(fmtDate(p.birthdate)) : "Not provided")}</div></article><article class="card patient-information-card"><div class="card-body"><section class="info-block patient-information-block"><h4 class="patient-info-title"><i class="fa-solid fa-address-card" aria-hidden="true"></i> Contact Information</h4><div class="info-list">${infoRow("Phone", detail(p.contact))}${infoRow("Email Address", detail(p.email))}${infoRow("Address", detail(p.address))}</div></section></div></article></div>`;
}
function infoRow(label, value) {
  return `<div class="info-row"><span>${label}</span><strong>${value || "—"}</strong></div>`;
}

function renderSchedule() {
  const validTabs = scheduleViewOptions().map(([id]) => id);
  const tab = validTabs.includes(state.filter) ? state.filter : "doctors";
  return `${tab === "doctors" ? doctorSchedules() : tab === "calendar" ? appointmentCalendar() : availabilityForm()}`;
}
function doctorSchedules() {
  const selectedDoctor = state.scheduleDoctor || "all";
  const doctorNames = [...new Set(data.schedules.map((s) => s.doctor).filter(Boolean))].sort();
  const schedules = data.schedules.filter(
    (schedule) =>
      selectedDoctor === "all" ||
      schedule.doctor === selectedDoctor,
  );
  const totalSlots = data.schedules.reduce((sum, s) => sum + Number(s.slots || 0), 0);
  const totalBooked = data.schedules.reduce((sum, s) => sum + Number(s.booked || 0), 0);
  const availableDoctors = data.schedules.filter((s) => s.status === "available").length;
  const todaySchedules = data.schedules.filter((s) => s.date === todayISO).length;
  const summary = `<div class="metrics-grid queue-stats schedule-stats">${queueMetric("fa-user-doctor", doctorNames.length, "Doctors Listed", "#0f9f8f")}${queueMetric("fa-stethoscope", availableDoctors, "Available Today", "#22c55e")}${queueMetric("fa-calendar-day", todaySchedules, "Schedules Today", "#14b8a6")}${queueMetric("fa-chair", `${totalBooked}/${totalSlots}`, "Booked Slots", "#f59e0b")}</div>`;
  const controls = `<div class="section-head"><div><h2>Doctor Schedules</h2></div><div class="schedule-actions">${state.role === "admin" ? '<button class="btn" data-schedule-add><i class="fa-solid fa-plus"></i> Add Doctor Schedule</button>' : ""}<select data-doctor-filter style="width:auto"><option value="all">All doctors</option>${doctorNames.map((doctor) => `<option value="${esc(doctor)}" ${selectedDoctor === doctor ? "selected" : ""}>${esc(doctor)}</option>`).join("")}</select></div></div>`;
  const cards = schedules.length
    ? schedules
        .map((schedule) => {
          const s = {
            ...schedule,
            end: formatClockTime(schedule.end || "06:00"),
            start: formatClockTime(schedule.start || "07:00"),
          };
          const slots = Math.max(Number(s.slots || 0), 1);
          const booked = Math.min(Number(s.booked || 0), slots);
          const percent = Math.min(100, Math.round((booked / slots) * 100));
          const actions = `<div class="doctor-actions"><button class="btn btn-secondary btn-sm" data-schedule-details="${esc(s.id)}"><i class="fa-solid fa-eye"></i> View</button></div>`;
          return `<article class="card doctor-card"><div class="doctor-top"><div class="avatar">${initials((s.doctor || "Doctor").replace("Dr. ", ""))}</div><div style="flex:1"><h3>${esc(s.doctor || "Unnamed Doctor")}</h3><p>${esc(s.specialty || "General Medicine")}</p></div>${statusBadge(s.status || "available")}</div><div class="doctor-meta"><div><span>Date</span><strong>${fmtDate(s.date || todayISO, { month: "short", day: "numeric" })}</strong></div><div><span>Clinic Hours</span><strong>${esc(s.start || "07:00")}–${esc(s.end || "06:00")}</strong></div><div><span>Room</span><strong>${esc(s.room || "TBA")}</strong></div><div><span>Booked</span><strong>${booked} of ${slots}</strong></div></div><div class="progress" aria-label="${percent}% booked"><span style="width:${percent}%"></span></div>${actions}</article>`;
        })
        .join("")
    : '<div class="empty card schedule-empty"><i class="fa-regular fa-calendar-xmark"></i><strong>No doctor schedules yet.</strong><span>Add a doctor schedule to share availability with staff.</span></div>';
  return `${summary}${controls}<div class="doctor-grid">${cards}</div>`;
}

function scheduleDetailsDialog(id) {
  const schedule = data.schedules.find((item) => String(item.id) === String(id));
  if (!schedule) return toast("This schedule is no longer available. Refresh the list.", "error");
  const fields = [
    ["Doctor", schedule.doctor || "Not specified"],
    ["Specialty", schedule.specialty || "Not specified"],
    ["Date", schedule.date ? fmtDate(schedule.date, { month: "long", day: "numeric", year: "numeric" }) : "Not specified"],
    ["Clinic hours", schedule.start && schedule.end ? `${formatClockTime(schedule.start)} – ${formatClockTime(schedule.end)}` : "Not specified"],
    ["Room", schedule.room || "Not specified"],
    ["Booked slots", `${Number(schedule.booked || 0)} of ${Number(schedule.slots || 0)}`],
    ["Status", cap(schedule.status || "Not specified")],
  ];
  showModal({
    title: "Doctor Schedule Details",
    className: "doctor-schedule-details-modal",
    body: `<dl class="doctor-schedule-details">${fields.map(([label, value]) => `<div><dt>${esc(label)}</dt><dd>${esc(value)}</dd></div>`).join("")}</dl>`,
    footer: `<button class="btn btn-secondary" data-close-modal>Close</button>${state.role === "admin" ? `<button class="btn" data-schedule-edit="${esc(schedule.id)}"><i class="fa-solid fa-pen"></i> Edit Schedule</button><button class="btn btn-danger" data-schedule-delete="${esc(schedule.id)}"><i class="fa-solid fa-trash"></i> Delete Schedule</button>` : ""}`,
  });
}

function assignableScheduleDoctors() {
  return data.staff.filter((account) => account.userId && clinicAccountTypeLabel(account) === "Doctor" && account.status === "active")
    .sort((a, b) => String(a.name).localeCompare(String(b.name)));
}

function scheduleDialog(id = "") {
  if (state.role !== "admin") {
    return toast("Only administrators can manage doctor schedules.", "error");
  }
  const item =
    data.schedules.find((schedule) => schedule.id === id) || {
      id: "",
      doctor: "",
      specialty: "",
      date: todayISO,
      start: data.availability?.opening || "07:00",
      end: data.availability?.closing || "06:00",
      room: "",
      booked: 0,
      slots: data.availability?.slots || 4,
      status: "available",
    };
  const doctors = assignableScheduleDoctors();
  const legacyMatches = item.doctorId ? [] : doctors.filter((doctor) => doctor.name === item.doctor);
  const assignedId = item.doctorId || (legacyMatches.length === 1 ? legacyMatches[0].userId : "");
  showModal({
    title: item.id ? "Edit Doctor Schedule" : "Add Doctor Schedule",
    wide: true,
    body: `<form id="scheduleForm" data-schedule-id="${esc(item.id)}"><div class="form-row"><div class="form-group"><label for="scheduleDoctor">Assign Doctor *</label><select id="scheduleDoctor" name="doctorId" required><option value="">Select a registered doctor</option>${doctors.map((doctor) => `<option value="${esc(doctor.userId)}" ${doctor.userId === assignedId ? "selected" : ""}>${esc(doctor.name)} (${esc(doctor.accountId || doctor.id)})</option>`).join("")}</select>${doctors.length ? "" : '<small class="muted">Create or activate a Doctor account in Account Management first.</small>'}</div><div class="form-group"><label>Specialty *</label><input name="specialty" value="${esc(item.specialty)}" required></div></div><div class="form-row three"><div class="form-group"><label>Date *</label><input name="date" type="date" value="${esc(item.date || todayISO)}" required></div><div class="form-group"><label>Start Time *</label><input name="start" type="time" value="${esc(item.start || "07:00")}" required></div><div class="form-group"><label>End Time *</label><input name="end" type="time" value="${esc(item.end || "06:00")}" required></div></div><div class="form-row three"><div class="form-group"><label>Room *</label><input name="room" value="${esc(item.room)}" required></div><div class="form-group"><label>Total Slots *</label><input name="slots" type="number" min="1" max="50" value="${Number(item.slots || 4)}" required></div><div class="form-group"><label>Booked Slots</label><input name="booked" type="number" min="0" max="50" value="${Number(item.booked || 0)}"></div></div><div class="form-group"><label>Status *</label><select name="status"><option value="available" ${item.status !== "unavailable" && item.status !== "day_off" ? "selected" : ""}>Available</option><option value="unavailable" ${item.status === "unavailable" ? "selected" : ""}>Unavailable</option><option value="day_off" ${item.status === "day_off" ? "selected" : ""}>Day Off</option></select></div></form>`,
    footer: `<button class="btn btn-secondary" data-close-modal>Cancel</button><button class="btn" type="submit" form="scheduleForm">${item.id ? "Save Changes" : "Add Schedule"}</button>`,
  });
}

function saveScheduleForm(formElement) {
  if (state.role !== "admin") return toast("Only administrators can manage doctor schedules.", "error");
  const fd = Object.fromEntries(new FormData(formElement));
  const selectedId = formElement.dataset.scheduleId || "";
  const slots = Number(fd.slots || 0);
  const booked = Number(fd.booked || 0);
  const assignedDoctor = assignableScheduleDoctors().find((account) => account.userId === fd.doctorId);
  if (!assignedDoctor) return toast("Select an active registered Doctor account.", "error");
  const doctor = assignedDoctor.name;
  const specialty = String(fd.specialty || "").trim();
  const room = String(fd.room || "").trim();

  if (!doctor || !specialty || !fd.date || !fd.start || !fd.end || !room) {
    return toast("Please complete all doctor schedule details.", "error");
  }
  if (fd.start === fd.end) {
    return toast("Start and end time cannot be the same.", "error");
  }
  if (!slots || slots < 1) {
    return toast("Total slots must be at least 1.", "error");
  }
  if (booked < 0 || booked > slots) {
    return toast("Booked slots cannot be higher than total slots.", "error");
  }

  const now = new Date().toISOString();
  const payload = {
    doctorId: assignedDoctor.userId,
    doctor,
    specialty,
    date: fd.date,
    start: fd.start,
    end: fd.end,
    room,
    booked,
    slots,
    status: fd.status || "available",
    updatedAt: now,
  };
  const existing = data.schedules.find((schedule) => schedule.id === selectedId);
  if (existing) {
    Object.assign(existing, payload);
  } else {
    data.schedules.push({
      id: uid("SCH"),
      ...payload,
      createdAt: now,
    });
  }
  state.scheduleDoctor = "all";
  state.filter = "doctors";
  markFormDraftCommitted(formElement);
  state.formDirty = false;
  save();
  closeModal({ preserveDraft: false });
  toast(existing ? "Doctor schedule updated." : "Doctor schedule added.");
  return render();
}

function appointmentCalendar() {
  const today = bookingScheduleToday();
  const start = new Date(`${today}T00:00:00Z`);
  start.setUTCDate(start.getUTCDate() - (start.getUTCDay() + 6) % 7 + (Number(state.calendarOffset) || 0) * 7);
  const dates = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(start);
    date.setUTCDate(date.getUTCDate() + index);
    return date.toISOString().slice(0, 10);
  });
  const label = (date) => new Intl.DateTimeFormat("en-PH", {
    timeZone: "UTC", month: "short", day: "numeric", year: "numeric",
  }).format(new Date(`${date}T00:00:00Z`));
  const rows = data.appointments.filter((appointment) =>
    dates.includes(appointment.date) && !appointment.deletedAt
  ).sort((a, b) => normalizeClockInput(appointmentStartTime(a)).localeCompare(normalizeClockInput(appointmentStartTime(b))));
  const hours = Array.from({ length: 24 }, (_, hour) => hour);
  return `<div class="section-head"><div><h2>Appointment Schedule</h2><p>${label(dates[0])} – ${label(dates[6])} · Philippine time · ${rows.length} appointments</p></div><div><button class="btn btn-secondary btn-icon" data-calendar-shift="-1" aria-label="Previous week"><i class="fa-solid fa-chevron-left"></i></button> <button class="btn btn-secondary btn-sm" data-calendar-today>Today</button> <button class="btn btn-secondary btn-icon" data-calendar-shift="1" aria-label="Next week"><i class="fa-solid fa-chevron-right"></i></button></div></div>${rows.length ? "" : '<p class="empty">No appointments scheduled for this week.</p>'}<article class="card table-scroll calendar-scroll"><div class="week-grid"><div class="week-head">Time</div>${dates.map((date) => `<div class="week-head">${new Intl.DateTimeFormat("en-PH", { timeZone: "UTC", weekday: "short", month: "short", day: "numeric" }).format(new Date(`${date}T00:00:00Z`))}</div>`).join("")}${hours.flatMap((hour) => [`<div class="time-cell">${hour % 12 || 12}:00 ${hour < 12 ? "AM" : "PM"}</div>`, ...dates.map((date) => `<div>${rows.filter((appointment) => appointment.date === date && Number(normalizeClockInput(appointmentStartTime(appointment)).split(":")[0]) === hour).map((appointment) => `<button class="booking-pill booking-button" data-appointment-view="${esc(appointment.id)}">${esc(appointmentPatientDisplay(appointment).patientName)}<br>${esc(appointmentTimeSlotLabel(appointment))}<br>${esc(appointment.serviceName || appointment.reason || "Clinic visit")} · ${esc(appointmentStatus(appointment))}</button>`).join("")}</div>`)]).join("")}</div></article>`;
}
// Service and date availability shares the patient booking API.
// Keep the IDs and order aligned with Alphastar Mobile's patientBookingServices.
const mobileHomeServiceOffers = [
  { id: "vaccination_services", name: "Vaccination Services" },
  { id: "check_up_bata_matanda", name: "Check-Up Bata-Matanda" },
  { id: "anti_rabies_vaccine", name: "Anti-Rabies Vaccine" },
  { id: "anti_tetanus_toxoid", name: "Anti-Tetanus Toxoid" },
];

function homeServiceOfferCatalog() {
  const catalog = data.services || [];
  const normalize = value => String(value || "").toLowerCase().replace(/[^a-z0-9]/g, "");
  return mobileHomeServiceOffers.map(offer => {
    const service = catalog.find(row => (row.service_id || row.id) === offer.id)
      || catalog.find(row => normalize(row.service_name || row.name || row.serviceName) === normalize(offer.name));
    // No cached catalog is not proof that a service is active or bookable.
    return { ...offer, available: catalog.length ? service?.status === "active" : null };
  });
}

function homeServiceFilterNames() {
  return mobileHomeServiceOffers.map(offer => offer.name);
}

function homeServiceOffersMarkup(appointments, history = false) {
  return `<section class="home-service-offers" aria-labelledby="homeServiceOffersTitle"><div class="home-service-offers-heading"><h3 id="homeServiceOffersTitle">Mobile home-service offers</h3><p>Select a service to filter ${history ? "past bookings" : "requests"}. Availability follows the mobile service catalog.</p></div><div class="home-service-offer-grid">${homeServiceOfferCatalog().map(offer => {
    const selected = state.appointmentServiceFilter === offer.name;
    const count = appointments.filter(appointment => appointmentServiceName(appointment) === offer.name && isAppointmentHistoryEntry(appointment) === history).length;
    const availability = offer.available === null ? "Availability not loaded" : offer.available ? "Active in mobile app" : "Not active in mobile catalog";
    return `<button class="home-service-offer${selected ? " selected" : ""}" type="button" data-home-service-filter="${esc(offer.name)}" aria-pressed="${selected}"><strong>${esc(offer.name)}</strong><span>${count} ${history ? "past booking" : "request"}${count === 1 ? "" : "s"}</span><small>${availability}</small></button>`;
  }).join("")}</div></section>`;
}

// Clinic/walk-in services remain available outside the mobile home-service flow.
const patientBookingServices = [
  "Check-Up Bata-Matanda", "Complete Laboratory", "Digital X-Ray", "ECG", "2D Echo",
  "Drug Test", "Ultrasound with Transvaginal", "Pap Smear", "Circumcision (Tuli)",
  "School Package", "Buntis Package", "Anti-Rabies Vaccine", "Anti-Tetanus Toxoid",
  "Employment Package", "Blood Chemistry Promo Package (8 Tests)", "Home Service Available",
];

function bookingScheduleToday() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Manila", year: "numeric", month: "2-digit", day: "2-digit",
  }).format(new Date());
}

function bookingScheduleState() {
  const owner = String(state.firebase?.uid || "");
  if (!state.bookingSchedule || state.bookingSchedule.owner !== owner) {
    state.bookingSchedule = {
      owner, serviceName: mobileHomeServiceOffers[0].name, date: bookingScheduleToday(),
      rows: [], revision: 0, loadedKey: "", loading: false, saving: false,
      dirty: false, error: "", notice: "", request: 0,
      calendarMonth: bookingScheduleToday().slice(0, 7), calendar: null,
      refreshPending: false, nextRefreshAt: 0,
    };
  }
  return state.bookingSchedule;
}

function bookingScheduleKey(editor = bookingScheduleState()) {
  return `${editor.date}::${editor.serviceName}`;
}

function refreshBookingScheduleIfNeeded(now = Date.now()) {
  if (state.screen !== "app" || state.role !== "admin" || state.page !== "appointments" || state.appointmentView !== "slots" || !state.firebase?.idToken) return;
  const editor = bookingScheduleState();
  if (editor.loading || editor.saving || editor.dirty) return;
  if (editor.refreshPending || editor.loadedKey && now >= (editor.nextRefreshAt || 0)) void loadBookingSchedule();
}

function bookingSlotState(row, date) {
  if (Number(row.bookedCount) > 0) return ["reserved", "Reserved"];
  if (row.closed) return ["closed", "Closed"];
  if (Date.parse(date + "T" + row.startTime + ":00+08:00") <= Date.now()) return ["passed", "Passed"];
  return row.status === "available" && Number(row.remaining) > 0 ? ["available", "Available"] : ["unavailable", "Unavailable"];
}

function serviceSlotScheduleForm() {
  const editor = bookingScheduleState();
  const serviceNames = [...new Set([...mobileHomeServiceOffers.map(offer => offer.name), ...(editor.serviceName && editor.serviceName !== "all" ? [editor.serviceName] : [])])];
  const busy = editor.loading || editor.saving, allServices = editor.serviceName === "all";
  const ready = editor.loadedKey === bookingScheduleKey(editor), blocked = busy || !ready || Boolean(editor.error) && !editor.dirty;
  const available = new Set(editor.rows.filter(row => bookingSlotState(row, editor.date)[0] === "available").map(row => row.startTime)).size;
  const reserved = Number(editor.dailyBookedCount || 0);
  return `<form id="serviceSlotScheduleForm" class="card service-slot-editor" aria-label="Edit appointment schedule" aria-busy="${busy}"><div class="card-body">
    <div class="service-slot-heading"><h2>Booking windows</h2></div>
    <div class="form-row service-slot-selectors">
      <div class="form-group"><label for="bookingScheduleService">Service</label><select id="bookingScheduleService" ${busy || editor.dirty ? "disabled" : ""}><option value="all" ${allServices ? "selected" : ""}>All services</option>${serviceNames.map(name => `<option value="${esc(name)}" ${name === editor.serviceName ? "selected" : ""}>${esc(name)}</option>`).join("")}</select></div>
      <div class="form-group"><label>Date</label><div class="service-slot-selected-date">${esc(fmtDate(editor.date))}</div></div>
    </div>
    ${bookingScheduleCalendarMarkup(editor, busy || editor.dirty)}
    <div class="service-slot-feedback" role="status" aria-live="polite">${editor.error ? `<span class="service-slot-error">${esc(editor.error)}</span>` : esc(editor.notice)}</div>
    ${ready ? `<div class="service-slot-summary" aria-label="Shared home-service availability"><span>Reserved <strong>${reserved} / 3</strong></span><span>Available windows <strong>${available}</strong></span>${reserved >= 3 ? '<span class="booking-slot-status reserved">Fully Booked</span>' : ""}</div>
      <div class="table-scroll service-slot-table-wrap"><table class="service-slot-table service-slot-compact-table ${allServices ? "service-slot-all-table" : ""}"><thead><tr>${allServices ? '<th scope="col">Service</th>' : ""}<th scope="col">Time window</th><th scope="col">Reserved</th><th scope="col">Status</th>${allServices ? "" : '<th scope="col">Booking</th>'}</tr></thead><tbody>${editor.rows.map((row, index) => allServices ? serviceSlotAllRowMarkup(row) : serviceSlotRowMarkup(row, index, blocked)).join("") || '<tr><td colspan="4" class="service-slot-empty">No booking windows for this date.</td></tr>'}</tbody></table></div>` : '<div class="service-slot-empty">Loading booking windows…</div>'}
    <div class="form-actions service-slot-actions"><button type="button" class="btn btn-secondary btn-sm" data-booking-slot-reload ${busy ? "disabled" : ""}>${editor.dirty ? "Discard changes / Reload" : "Refresh"}</button>${allServices ? "" : `<button type="submit" class="btn" data-booking-slot-save ${blocked || !editor.dirty ? "disabled" : ""}>${editor.saving ? "Saving..." : "Save booking windows"}</button>`}</div>
  </div></form>`;
}

function serviceSlotAllRowMarkup(row) {
  const editor = bookingScheduleState(), [status, label] = bookingSlotState(row, editor.date);
  return `<tr class="service-slot-${status}"><td data-label="Service"><button type="button" class="service-slot-service-link" data-booking-edit-service="${esc(row.serviceName)}" ${editor.loading || editor.saving ? "disabled" : ""}>${esc(row.serviceName)}</button></td><td data-label="Time window">${esc(formatClockTime(row.startTime))} – ${esc(formatClockTime(row.endTime))}</td><td data-label="Reserved"><span class="service-slot-booked">${Number(row.bookedCount || 0)} / 1</span></td><td data-label="Status"><span class="booking-slot-status ${status}">${label}</span></td></tr>`;
}

function serviceSlotRowMarkup(row, index, busy) {
  const editor = bookingScheduleState(), [status, label] = bookingSlotState(row, editor.date);
  const passed = Date.parse(editor.date + "T" + row.startTime + ":00+08:00") <= Date.now();
  return `<tr class="service-slot-${status}"><td data-label="Time window"><span class="service-slot-time-label">${esc(formatClockTime(row.startTime))} – ${esc(formatClockTime(row.endTime))}</span></td><td data-label="Reserved"><span class="service-slot-booked">${Number(row.bookedCount || 0)} / 1</span></td><td data-label="Status"><span class="booking-slot-status ${status}">${label}</span></td><td data-label="Booking"><button type="button" class="btn btn-secondary btn-sm service-slot-toggle" data-booking-slot-toggle="${index}" aria-label="${row.closed ? "Reopen" : "Close"} ${esc(formatClockTime(row.startTime))} booking window" ${busy || passed ? "disabled" : ""}>${row.closed ? "Reopen" : "Close"}</button></td></tr>`;
}

function repaintBookingSchedule() {
  const form = document.querySelector("#serviceSlotScheduleForm");
  if (form) form.outerHTML = serviceSlotScheduleForm();
}

function bookingScheduleCalendarMarkup(editor, disabled) {
  const month = editor.calendarMonth || editor.date.slice(0, 7), today = bookingScheduleToday();
  const first = new Date(month + "-01T00:00:00Z"), length = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  const title = first.toLocaleDateString("en-PH", { month: "long", year: "numeric", timeZone: "UTC" });
  const current = editor.calendar?.month === month && editor.calendar?.serviceName === editor.serviceName ? editor.calendar : null;
  const days = Array.from({ length: first.getUTCDay() }, () => '<span aria-hidden="true"></span>').concat(Array.from({ length }, (_, index) => {
    const date = month + "-" + String(index + 1).padStart(2, "0"), info = current?.days.find(day => day.date === date);
    const unavailable = date < today || info?.status !== "available";
    const full = info?.status === "full", label = date + (full ? ", fully booked" : info?.status === "unavailable" ? ", unavailable" : "");
    return `<button type="button" class="service-slot-day ${unavailable ? "is-unavailable" : ""} ${date === editor.date ? "is-selected" : ""}" data-booking-calendar-day="${date}" aria-label="${label}" aria-pressed="${date === editor.date}" title="${full ? "Fully booked — select to review slots" : label}" ${disabled || date < today || !current ? "disabled" : ""}>${index + 1}</button>`;
  })).join("");
  return `<div class="service-slot-calendar"><div class="service-slot-calendar-head"><button type="button" class="btn btn-secondary btn-sm" data-booking-calendar-month="-1" aria-label="Previous month" ${disabled || month <= today.slice(0, 7) ? "disabled" : ""}>‹</button><strong>${esc(title)}</strong><button type="button" class="btn btn-secondary btn-sm" data-booking-calendar-month="1" aria-label="Next month" ${disabled ? "disabled" : ""}>›</button></div><div class="service-slot-calendar-grid">${["Sun","Mon","Tue","Wed","Thu","Fri","Sat"].map(day => "<span>" + day + "</span>").join("")}${days}</div></div>`;
}

function markBookingScheduleDirty() {
  const editor = bookingScheduleState();
  if (editor.serviceName === "all") return;
  editor.dirty = true;
  editor.error = "";
  editor.notice = "Unsaved changes.";
  document.querySelectorAll("#bookingScheduleService, #bookingScheduleDate, [data-booking-calendar-day], [data-booking-calendar-month]").forEach((input) => { input.disabled = true; });
  const saveButton = document.querySelector("[data-booking-slot-save]");
  if (saveButton) saveButton.disabled = false;
  const reloadButton = document.querySelector("[data-booking-slot-reload]");
  if (reloadButton) reloadButton.textContent = "Discard changes / Reload";
  const feedback = document.querySelector(".service-slot-feedback");
  if (feedback) feedback.textContent = editor.notice;
}

async function loadBookingSchedule({ discard = false, forceCalendar = false } = {}) {
  if (state.role !== "admin" || state.screen !== "app") return;
  const editor = bookingScheduleState();
  if (editor.loading || editor.saving || editor.dirty && !discard) return;
  if (!editor.serviceName || !/^\d{4}-\d{2}-\d{2}$/.test(editor.date)) return;
  const key = bookingScheduleKey(editor), serviceName = editor.serviceName, date = editor.date;
  const month = editor.calendarMonth || date.slice(0, 7), request = ++editor.request;
  const refreshCalendar = forceCalendar || discard || editor.refreshPending || Date.now() >= (editor.nextRefreshAt || 0);
  const cachedCalendar = !refreshCalendar && editor.calendar?.month === month && editor.calendar?.serviceName === serviceName ? editor.calendar : null;
  editor.loading = true; editor.error = ""; editor.refreshPending = false; editor.nextRefreshAt = Date.now() + 30000;
  repaintBookingSchedule();
  try {
    await ensureFirebaseSession();
    if (editor !== state.bookingSchedule || editor.owner !== String(state.firebase?.uid || "")) return;
    const token = state.firebase.idToken;
    let result, calendar;
    if (serviceName === "all") {
      const services = mobileHomeServiceOffers.map(offer => offer.name);
      const [slotResults, calendarResults] = await Promise.all([
        Promise.all(services.map(service => AlphaFirebase.loadBookingSlots(token, service, date, true))),
        cachedCalendar ? null : Promise.all(services.map(service => AlphaFirebase.loadBookingCalendar(token, service, month))),
      ]);
      result = { ...(slotResults[0] || {}), slots: slotResults.flatMap(response => (response.slots || []).map(slot => ({ ...slot, serviceName: response.serviceName })))
        .sort((left, right) => services.indexOf(left.serviceName) - services.indexOf(right.serviceName) || left.startTime.localeCompare(right.startTime)) };
      calendar = cachedCalendar || { ...calendarResults[0], serviceName: "all", days: (calendarResults[0]?.days || []).map(day => {
        const serviceDays = calendarResults.map(response => response.days?.find(item => item.date === day.date)).filter(Boolean);
        return { ...day, status: serviceDays.some(item => item.status === "available") ? "available"
          : serviceDays.length && serviceDays.every(item => item.status === "full") ? "full" : "unavailable" };
      }) };
    } else {
      [result, calendar] = await Promise.all([
        AlphaFirebase.loadBookingSlots(token, serviceName, date, true),
        cachedCalendar || AlphaFirebase.loadBookingCalendar(token, serviceName, month),
      ]);
    }
    if (editor !== state.bookingSchedule || request !== editor.request || editor.owner !== String(state.firebase?.uid || "") || key !== bookingScheduleKey(editor) || month !== editor.calendarMonth || state.role !== "admin") return;
    editor.rows = (result.slots || []).map(row => ({ ...row }));
    editor.calendar = { ...calendar, days: (calendar.days || []).map(day => ({ ...day })) };
    editor.dailyBookedCount = result.dailyBookedCount; editor.dailyRemaining = result.dailyRemaining;
    editor.revision = Number(result.revision || 0); editor.loadedKey = key; editor.dirty = false; editor.notice = "";
    const day = editor.calendar.days.find(day => day.date === date);
    if (day) Object.assign(day, { bookedCount: result.dailyBookedCount, remaining: new Set(editor.rows.filter(row => row.status === "available" && !row.closed).map(row => row.startTime)).size,
      status: editor.rows.some(row => row.status === "available" && !row.closed) ? "available" : result.dailyRemaining === 0 || editor.rows.some(row => row.status === "full") ? "full" : "unavailable" });
  } catch (error) {
    if (editor === state.bookingSchedule && request === editor.request) editor.error = AlphaFirebase.friendlyError(error);
  } finally {
    editor.loading = false;
    if (editor === state.bookingSchedule) repaintBookingSchedule();
  }
}

function validateBookingScheduleRows(rows) {
  const sorted = [...rows].sort((left, right) => left.startTime.localeCompare(right.startTime));
  for (let index = 0; index < sorted.length; index++) {
    const row = sorted[index];
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(row.startTime) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(row.endTime) || row.endTime <= row.startTime) {
      return "Each time slot must end after it starts.";
    }
    const capacity = Number(row.capacity);
    if (![["07:00", "09:00"], ["09:00", "11:00"], ["13:00", "15:00"]].some(([start, end]) => row.startTime === start && row.endTime === end) || row.isBreak || capacity !== 1) return "Use the three fixed home-service windows with one patient per slot.";
    if (capacity < Number(row.bookedCount || 0)) return "Capacity cannot be less than the number already booked.";
    if (index && sorted[index - 1].endTime > row.startTime) return "Time slots and breaks must not overlap.";
  }
  return "";
}

async function saveBookingSchedule() {
  const editor = bookingScheduleState();
  if (state.role !== "admin" || editor.serviceName === "all" || editor.saving || editor.loading || !editor.dirty || editor.loadedKey !== bookingScheduleKey(editor)) return;
  const error = validateBookingScheduleRows(editor.rows);
  if (error) { editor.error = error; repaintBookingSchedule(); return; }
  editor.saving = true;
  editor.error = "";
  repaintBookingSchedule();
  try {
    await ensureFirebaseSession();
    if (editor !== state.bookingSchedule || editor.owner !== String(state.firebase?.uid || "") || state.role !== "admin") return;
    const result = await AlphaFirebase.saveBookingSchedule(state.firebase.idToken, {
      serviceName: editor.serviceName, date: editor.date, revision: editor.revision, mode: "home_service",
      slots: editor.rows.map((row) => ({ startTime: row.startTime, endTime: row.endTime, capacity: Number(row.capacity), isBreak: Boolean(row.isBreak), closed: Boolean(row.closed) })),
    });
    if (editor !== state.bookingSchedule || editor.owner !== String(state.firebase?.uid || "")) return;
    editor.rows = (result.slots || []).map((row) => ({ ...row }));
    editor.dailyBookedCount = result.dailyBookedCount;
    editor.dailyRemaining = result.dailyRemaining;
    editor.revision = Number(result.revision || 0);
    editor.dirty = false;
    const day = editor.calendar?.days.find(day => day.date === editor.date);
    if (day) Object.assign(day, { bookedCount: result.dailyBookedCount, remaining: result.dailyRemaining,
      status: result.slots.some(slot => slot.status === "available") ? "available" : result.dailyRemaining === 0 || result.slots.some(slot => slot.status === "full") ? "full" : "unavailable" });
    editor.nextRefreshAt = Date.now() + 30000;
    editor.notice = "Booking windows saved.";
    toast("Booking windows saved.");
  } catch (saveError) {
    if (editor === state.bookingSchedule) editor.error = `${AlphaFirebase.friendlyError(saveError)} Your changes are still here; reload to check the latest schedule.`;
  } finally {
    editor.saving = false;
    if (editor === state.bookingSchedule) repaintBookingSchedule();
  }
}

function handleBookingScheduleClick(target) {
  if (state.screen !== "app" || state.role !== "admin" || target.disabled) return false;
  const editor = bookingScheduleState();
  if (target.matches("[data-booking-slot-reload]")) { void loadBookingSchedule({ discard: true }); return true; }
  if (editor.loading || editor.saving) return true;
  if (target.matches("[data-booking-edit-service]")) {
    if (editor.dirty || !mobileHomeServiceOffers.some(offer => offer.name === target.dataset.bookingEditService)) return true;
    editor.serviceName = target.dataset.bookingEditService; editor.loadedKey = ""; editor.rows = []; void loadBookingSchedule(); return true;
  }
  if (target.matches("[data-booking-calendar-day], [data-booking-calendar-month]")) {
    if (editor.dirty) return true;
    if (target.dataset.bookingCalendarDay) {
      if (target.dataset.bookingCalendarDay === editor.date && editor.loadedKey === bookingScheduleKey(editor)) return true;
      editor.date = target.dataset.bookingCalendarDay;
      editor.calendarMonth = editor.date.slice(0, 7);
    } else {
      const offset = Number(target.dataset.bookingCalendarMonth);
      if (![1, -1].includes(offset)) return true;
      const month = new Date((editor.calendarMonth || editor.date.slice(0, 7)) + "-01T00:00:00Z");
      month.setUTCMonth(month.getUTCMonth() + offset);
      const monthKey = month.toISOString().slice(0, 7), today = bookingScheduleToday();
      if (monthKey < today.slice(0, 7)) return true;
      const lastDay = new Date(Date.UTC(month.getUTCFullYear(), month.getUTCMonth() + 1, 0)).getUTCDate();
      const date = monthKey + "-" + String(Math.min(Number(editor.date.slice(8)) || 1, lastDay)).padStart(2, "0");
      editor.calendarMonth = monthKey; editor.date = date < today ? today : date;
    }
    editor.loadedKey = ""; void loadBookingSchedule(); return true;
  }
  if (target.matches("[data-booking-slot-add], [data-booking-slot-remove]")) return true;
  if (!target.matches("[data-booking-slot-toggle]")) return false;
  if (editor.serviceName === "all" || editor.error || editor.loadedKey !== bookingScheduleKey(editor)) return true;
  const row = editor.rows[Number(target.dataset.bookingSlotToggle)];
  if (!row || row.isBreak || Date.parse(editor.date + "T" + row.startTime + ":00+08:00") <= Date.now()) return true;
  row.closed = !row.closed;
  markBookingScheduleDirty(); repaintBookingSchedule(); return true;
}

function handleBookingScheduleInput(target) {
  // Window times and capacity are fixed by the shared home-service policy.
  return target.matches("[data-booking-slot-field]");
}

function handleBookingScheduleSelection(target) {
  if (!["bookingScheduleService", "bookingScheduleDate"].includes(target.id)) return false;
  if (state.role !== "admin" || state.screen !== "app" || target.disabled) return true;
  const editor = bookingScheduleState();
  if (editor.dirty || editor.saving || editor.loading) return true;
  if (target.id === "bookingScheduleService") {
    if (target.value !== "all" && !mobileHomeServiceOffers.some(offer => offer.name === target.value) && target.value !== editor.serviceName) return true;
    editor.serviceName = target.value;
  } else {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(target.value) || target.value < bookingScheduleToday()) return true;
    editor.date = target.value; editor.calendarMonth = target.value.slice(0, 7);
  }
  editor.loadedKey = "";
  editor.rows = [];
  void loadBookingSchedule();
  return true;
}

function availabilityForm() {
  const settings = data.availability;
  return `<form id="availabilityForm" class="card"><div class="card-header"><h3>Clinic Availability Settings</h3></div><div class="card-body"><div class="form-group"><label>Operating Days</label><div class="tabs availability-days" style="justify-content:space-between">${["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day) => `<label class="check-label"><input type="checkbox" name="days" value="${day}" ${settings.days.includes(day) ? "checked" : ""}> ${day}</label>`).join("")}</div></div><div class="form-row three"><div class="form-group"><label>Opening Time</label><input name="opening" type="time" value="${settings.opening}" required></div><div class="form-group"><label>Closing Time</label><input name="closing" type="time" value="${settings.closing}" required></div><div class="form-group"><label>Slots Per Hour</label><input name="slots" type="number" value="${settings.slots}" min="1" max="10" required></div></div><div class="form-group"><label>Unavailable Dates</label><div class="unavailable-dates">${settings.unavailable.map((date) => `<button type="button" class="badge badge-danger date-chip" data-remove-unavailable="${date}" title="Remove date">${fmtDate(date)} <i class="fa-solid fa-xmark"></i></button>`).join("")}<input id="unavailableDate" type="date"><button type="button" class="btn btn-secondary btn-sm" data-add-unavailable><i class="fa-solid fa-plus"></i> Add Date</button></div></div><div class="form-actions"><button class="btn"><i class="fa-solid fa-floppy-disk"></i> Save Availability</button></div></div></form>`;
}

function appointmentHistoryRows() {
  return appointmentFilteredRows().filter(isAppointmentHistoryEntry).sort((left, right) => String(left.patientName || "").trim().localeCompare(String(right.patientName || "").trim(), "en", { sensitivity: "base", numeric: true }));
}
function appointmentHistoryExportPayload(format) {
  return { format,
    filters: { search: String(state.search || ""), source: state.appointmentSourceFilter || "all", dateMode: state.appointmentDateMode || "all", date: state.appointmentDateFilter || "", dateFrom: state.appointmentDateFrom || "", dateTo: state.appointmentDateTo || "", bookedDate: state.appointmentBookedFilter || "", status: state.appointmentStatusFilter || "all", service: state.appointmentServiceFilter || "all", doctor: state.appointmentDoctorFilter || "all" },
    rows: appointmentHistoryRows().map(appointment => ({ patientName: String(appointment.patientName || ""), patientNo: String(appointment.patientNo || appointment.patientUserId || "No account ID"),
      appointmentId: String(appointment.ref || appointment.appointmentNumber || appointment.id || ""), service: appointmentServiceName(appointment), date: String(appointment.date || ""), time: appointmentTimeSlotLabel(appointment), status: cap(appointmentStatus(appointment).replaceAll("_", " ")) })),
  };
}
function appointmentDetailPdfPayload(id) {
  const record = appointmentHistoryRows().find(item => String(item.id) === String(id) && isHomeServiceAppointment(item));
  if (!record) return null;
  const a = appointmentPatientDisplay(record);
  const status = appointmentStatus(a);
  const creator = [...(data.patients || []), ...(data.staff || [])].find(row =>
    a.createdBy && [row.userId, row.id].includes(a.createdBy));
  return { format: "pdf", scope: "appointment", appointment: {
    appointmentId: String(a.ref || a.appointmentNumber || a.id || ""),
    patientName: String(a.patientName || "Patient"), patientId: String(a.patientNo || "Not available"),
    email: String(a.email || "Not provided"), phone: String(a.phone || "Not provided"), address: String(a.homeServiceAddress || "Not provided"),
    service: appointmentServiceName(a), provider: String(a.doctor || "Not recorded"),
    date: a.appointmentDate || a.date ? fmtDate(a.appointmentDate || a.date) : "Not scheduled",
    time: appointmentTimeSlotLabel(a), bookingSource: bookingSourceConfig(bookingSourceForAppointment(a)).label,
    status: cap(isHomeServiceAppointment(a) && ["scheduled", "checked_in"].includes(status) ? "approved" : status.replaceAll("_", " ")),
    bookedAt: appointmentRecordTimestamp(a.bookedAt || a.createdAt), createdBy: String(creator?.name || a.createdByName || (a.createdBy && a.createdBy === (a.userId || a.patientUserId) ? a.patientName : "Not available")),
    completedAt: status === "completed" ? appointmentRecordTimestamp(a.completedAt) : "",
    cancelledAt: status === "cancelled" ? appointmentRecordTimestamp(a.cancelledAt || a.canceledAt) : "",
    expiredAt: status === "expired" ? appointmentRecordTimestamp(a.expiredAt) : "",
    updatedAt: appointmentRecordTimestamp(a.updatedAt), notes: String(a.notes || "No notes saved"),
    cancellationReason: String(a.cancellationReason || a.decisionReason || "Not recorded"),
  } };
}
function syncAppointmentHistoryExportControls() {
  const busy = state.appointmentHistoryExportBusy, allowed = ["admin", "staff"].includes(state.role) && appointmentHistoryRows().length > 0;
  document.querySelectorAll("[data-appointment-history-export]").forEach(button => {
    const format = button.dataset.appointmentHistoryExport;
    button.disabled = Boolean(busy) || !allowed;
    button.setAttribute("aria-busy", String(busy === format));
    button.querySelector("span").textContent = busy === format ? "Saving..." : format === "xlsx" ? "Export to Excel" : "Export to PDF";
  });
  const detailAllowed = state.page === "appointments" && state.appointmentListView === "history" && ["admin", "staff"].includes(state.role);
  document.querySelectorAll("[data-appointment-detail-pdf]").forEach(button => {
    button.disabled = Boolean(busy) || !detailAllowed;
    button.setAttribute("aria-busy", String(busy === "pdf"));
    button.textContent = busy === "pdf" ? "Saving..." : "Export PDF";
  });
}
async function exportAppointmentHistory(format, appointmentId = "") {
  if (state.page !== "appointments" || state.appointmentListView !== "history" || state.appointmentView === "slots" || !["admin", "staff"].includes(state.role) || !["xlsx", "pdf"].includes(format) || state.appointmentHistoryExportBusy) return false;
  if (appointmentId && format !== "pdf") return false;
  const payload = appointmentId ? appointmentDetailPdfPayload(appointmentId) : appointmentHistoryExportPayload(format), owner = state.firebase?.uid, generation = state.syncGeneration || 0;
  if (!payload || appointmentId && !payload.appointment || !appointmentId && !payload.rows.length) { toast("No matching home service history to export.", "error"); return false; }
  if (!window.desktopBridge?.exportAppointmentHistory) { toast("Restart Alphastar Desktop to load home service history exports.", "error"); return false; }
  const operation = {}; state.appointmentHistoryExportOperation = operation; state.appointmentHistoryExportBusy = format;
  const isCurrent = () => state.firebase?.uid === owner && (state.syncGeneration || 0) === generation && ["admin", "staff"].includes(state.role);
  syncAppointmentHistoryExportControls();
  try {
    const result = await window.desktopBridge.exportAppointmentHistory(payload);
    if (!isCurrent() || result?.canceled) return false;
    if (!result?.ok) throw new Error(result?.error || "Home service history could not be saved.");
    toast(result.dialogOpened ? "Android print options opened. Choose a printer or Save as PDF." : (format === "xlsx" ? "Excel" : "PDF") + " saved: " + result.filename); return true;
  } catch (error) {
    if (isCurrent()) toast(error.message || "Home service history could not be saved.", "error");
    return false;
  } finally {
    if (state.appointmentHistoryExportOperation === operation) { state.appointmentHistoryExportBusy = ""; delete state.appointmentHistoryExportOperation; syncAppointmentHistoryExportControls(); }
  }
}
function renderAppointments() {
  if (state.appointmentView === "slots" && state.role === "admin") return serviceSlotScheduleForm();
  const statuses = [
    "pending",
    "confirmed",
    "checked_in",
    "in_queue",
    "in_consultation",
    "completed",
    "cancelled",
    "rejected",
    "approved",
    "reschedule_requested",
  ];
  const rows = appointmentFilteredRows();
  const view = state.appointmentView || "all";
  const viewCopy = {
    all: ["Mobile Appointments", ""],
    mobile: ["Mobile Appointments", ""],
  };
  const [title, subtitle] = viewCopy[view] || viewCopy.all;
  const quickFilters = [
    ["all", "All"],
    ["today", "Today"],
    ["tomorrow", "Tomorrow"],
    ["this_week", "This Week"],
    "pending",
    "confirmed",
    "cancelled",
    "completed",
  ];
  const sourceMetrics = [
    ["mobile", "fa-mobile-screen-button", "Mobile App"],
  ];
  const services = uniqueAppointmentValues(
    (appointment) => appointment.reason || appointment.serviceName,
  );
  const doctors = uniqueAppointmentValues((appointment) => appointment.doctor);
  const rowsMarkup = rows.length
    ? rows
        .map((appointment) => {
          const source = bookingSourceForAppointment(appointment);
          const sourceLabel = bookingSourceConfig(source).label;
          const accountLabel =
            appointment.patientNo ||
            appointment.patientUserId ||
            "No account ID";
          const bookedDate = appointmentBookedDate(appointment);
          return `<tr>
            <td>${bookingSourceBadge(appointment)}</td>
            <td><strong>${esc(appointment.ref || appointment.appointmentNumber || appointment.id)}</strong><small>${esc(sourceLabel)}</small></td>
            <td><div class="cell-title"><div class="avatar small">${initials(appointment.patientName)}</div><div><strong>${esc(appointment.patientName)}</strong><small>${esc(accountLabel)}</small></div></div></td>
            <td>${esc(appointment.phone || "—")}</td>
            <td>${esc(appointment.email || "—")}</td>
            <td><strong>${esc(appointment.reason || appointment.serviceName || "Clinic service")}</strong>${appointment.notes ? `<small>${esc(appointment.notes)}</small>` : ""}</td>
            <td>${esc(appointment.doctor || "Clinic team")}</td>
            <td>${appointment.date ? fmtDate(appointment.date) : "Not scheduled"}</td>
            <td>${esc(appointment.time || "—")}</td>
            <td>${bookedDate ? fmtDate(bookedDate) : "—"}</td>
            <td>${statusBadge(appointment.status)}</td>
            <td><div class="actions appointment-actions"><button class="action-btn" title="View appointment details" data-appointment-view="${esc(appointment.id)}"><i class="fa-solid fa-eye"></i></button></div></td>
          </tr>`;
        })
        .join("")
    : '<tr><td colspan="12"><div class="empty"><i class="fa-regular fa-calendar-xmark"></i>No matching appointments for this view.</div></td></tr>';

  return `<div class="metrics-grid appointment-source-metrics">${sourceMetrics
    .map(([id, icon, label]) => {
      const config = bookingSourceConfig(id);
      return metric(icon, appointmentSourceCount(id), label, config.color, config.soft);
    })
    .join("")}</div>
    <div class="section-head"><div><h2>${title}</h2></div></div>
    <div class="toolbar appointment-toolbar">
      <div class="search-box"><i class="fa-solid fa-magnifying-glass"></i><input data-search value="${esc(state.search)}" /></div>
      <select data-appointment-filter="source"><option value="all">All sources</option>${[
        ["mobile", "Mobile App"],
      ]
        .map(([id, label]) => `<option value="${id}" ${state.appointmentSourceFilter === id ? "selected" : ""}>${label}</option>`)
        .join("")}</select>
      <input type="date" title="Appointment date" data-appointment-filter="date" value="${esc(state.appointmentDateFilter)}">
      <input type="date" title="Date booked" data-appointment-filter="booked" value="${esc(state.appointmentBookedFilter)}">
      <select data-appointment-filter="status"><option value="all">All appointment statuses</option>${statuses.map((status) => `<option value="${status}" ${state.appointmentStatusFilter === status ? "selected" : ""}>${cap(status)}</option>`).join("")}</select>
      <select data-appointment-filter="service"><option value="all">All services</option>${services.map((service) => `<option value="${esc(service)}" ${state.appointmentServiceFilter === service ? "selected" : ""}>${esc(service)}</option>`).join("")}</select>
      <select data-appointment-filter="doctor"><option value="all">All doctors</option>${doctors.map((doctor) => `<option value="${esc(doctor)}" ${state.appointmentDoctorFilter === doctor ? "selected" : ""}>${esc(doctor)}</option>`).join("")}</select>
      <select data-appointment-badge-mode title="Sidebar count mode">${[
        ["total", "Badge counts: Total"],
        ["today", "Badge counts: Today"],
        ["pending", "Badge counts: Pending"],
        ["new", "Badge counts: New/Unread"],
      ]
        .map(([id, label]) => `<option value="${id}" ${state.appointmentBadgeMode === id ? "selected" : ""}>${label}</option>`)
        .join("")}</select>
    </div>
    <div class="tabs appointment-quick-tabs">${quickFilters
      .map((filter) => {
        const id = Array.isArray(filter) ? filter[0] : filter;
        const label = Array.isArray(filter) ? filter[1] : cap(filter);
        return `<button class="tab-btn ${state.appointmentQuickFilter === id ? "active" : ""}" data-appointment-quick="${id}">${label}</button>`;
      })
      .join("")}</div>
    <article class="card table-card appointments-table"><div class="table-scroll" tabindex="0" role="region" aria-label="Appointments list, scroll to see more appointments"><table><thead><tr><th>Source</th><th>Reference</th><th>Patient</th><th>Contact</th><th>Email</th><th>Service / Notes</th><th>Doctor</th><th>Date</th><th>Time</th><th>Booked</th><th>Appointment</th><th>Actions</th></tr></thead><tbody>${rowsMarkup}</tbody></table></div></article>`;
}
function appointmentActions(a) {
  const shared = `<button class="action-btn cyan" title="Contact patient" data-contact-patient="${esc(a.id)}"><i class="fa-solid fa-message"></i></button><button class="action-btn" title="Home service history" data-appointment-history="${esc(a.id)}"><i class="fa-solid fa-clock-rotate-left"></i></button>`;
  const canManageAppointments = ["admin", "staff"].includes(state.role);
  if (canManageAppointments && ["pending", "approved"].includes(a.status)) {
    return `<button class="action-btn green" title="Confirm appointment" data-appointment-status="${esc(a.id)}" data-status="confirmed"><i class="fa-solid fa-check"></i></button><button class="action-btn amber" title="Reschedule" data-reschedule="${esc(a.id)}"><i class="fa-solid fa-rotate"></i></button><button class="action-btn red" title="Cancel appointment" data-cancel-appointment="${esc(a.id)}"><i class="fa-solid fa-ban"></i></button>${shared}`;
  }
  if (canManageAppointments && a.status === "confirmed") {
    return `<button class="action-btn green" title="Check in and add to queue" data-appointment-arrived="${esc(a.id)}"><i class="fa-solid fa-user-check"></i></button><button class="action-btn amber" title="Reschedule" data-reschedule="${esc(a.id)}"><i class="fa-solid fa-rotate"></i></button><button class="action-btn red" title="Cancel appointment" data-cancel-appointment="${esc(a.id)}"><i class="fa-solid fa-ban"></i></button>${shared}`;
  }
  return shared;
}
function contactPatientDialog(id) {
  const selected = data.appointments.find((item) => String(item.id) === String(id));
  if (!selected) return toast("Appointment was not found.", "error");
  if (isHomeServiceAppointment(selected) && appointmentStatus(selected) === "pending") return false;
  const appointment = appointmentPatientDisplay(selected);
  const email = appointment.email || "";
  const phone = appointment.phone || "";
  const title = `Contact ${esc(appointment.patientName || "Patient")}`;
  const body = `<div class="info-list">${infoRow("Booking source", esc(bookingSourceConfig(bookingSourceForAppointment(appointment)).label))}${infoRow("Phone", esc(phone || "No phone saved"))}${infoRow("Email", esc(email || "No email saved"))}${infoRow("Notes", esc(appointment.notes || "No patient concern notes."))}</div>`;
  const links = `${phone ? `<a class="btn" href="tel:${esc(phone)}">Call</a>` : ""}${email ? `<a class="btn" href="mailto:${esc(email)}?subject=${encodeURIComponent(`Alpha Star Appointment ${appointment.appointmentNumber || appointment.ref || ""}`)}">Email</a>` : ""}`;
  if (modalRoot.querySelector(".appointment-manage-modal")) return beginAppointmentContact(id, { title, body, links });
  showModal({
    title, body,
    footer: `<button class="btn btn-secondary" data-close-modal>Close</button>${links}`,
  });
}

function appointmentContactIsCurrent(contact = state.appointmentContact) {
  return Boolean(contact && state.screen === "app" && ["admin", "staff"].includes(state.role) && state.firebase?.idToken &&
    contact.owner === state.firebase.uid && contact.generation === (state.syncGeneration || 0) &&
    state.appointmentDetailView === contact.view && modalRoot.querySelector(".appointment-manage-modal") === contact.modal);
}
function beginAppointmentContact(id, { title, body, links }) {
  const view = state.appointmentDetailView, modal = modalRoot.querySelector(".appointment-manage-modal");
  if (!view || view.id !== String(id) || !modal || state.appointmentAction || state.appointmentContact) return false;
  const contact = { view, modal, owner: view.owner, generation: view.generation };
  if (!appointmentContactIsCurrent(contact)) return false;
  const layer = document.createElement("div"); layer.className = "queue-action-layer appointment-contact-layer";
  layer.innerHTML = `<section class="queue-action-confirmation appointment-contact-confirmation" role="dialog" aria-modal="true" aria-labelledby="appointmentContactTitle" tabindex="-1"><div class="appointment-contact-header"><h3 id="appointmentContactTitle">${title}</h3><button type="button" class="modal-close" data-appointment-contact-close aria-label="Close contact details"></button></div>${body}<div class="queue-action-confirm-buttons"><button type="button" class="btn btn-secondary" data-appointment-contact-close>Close</button>${links}</div></section>`;
  contact.layer = layer; state.appointmentContact = contact;
  modal.append(layer); modal.setAttribute("aria-modal", "false");
  for (const child of modal.children) if (child !== layer) child.inert = true;
  layer.addEventListener("keydown", event => {
    if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); closeAppointmentContact(); return; }
    if (event.key !== "Tab") return;
    const controls = [...layer.querySelectorAll("button:not([disabled]), a[href]")];
    const index = controls.indexOf(document.activeElement);
    if (event.shiftKey && index <= 0 || !event.shiftKey && (index < 0 || index === controls.length - 1)) {
      event.preventDefault(); controls[event.shiftKey ? controls.length - 1 : 0]?.focus();
    }
    event.stopPropagation();
  });
  layer.querySelector(".queue-action-confirm-buttons button").focus();
  return true;
}
function closeAppointmentContact() {
  const contact = state.appointmentContact;
  if (!contact) return false;
  const current = appointmentContactIsCurrent(contact);
  delete state.appointmentContact;
  contact.layer.remove();
  if (modalRoot.querySelector(".appointment-manage-modal") !== contact.modal || state.appointmentDetailView !== contact.view) return false;
  if (!current) { closeModal({ preserveDraft: false }); return true; }
  for (const child of contact.modal.children) child.inert = false;
  contact.modal.setAttribute("aria-modal", "true");
  if (data.appointments.some(row => String(row.id) === contact.view.id)) appointmentDetailsDialog(contact.view.id, { refresh: true });
  (contact.modal.querySelector("[data-contact-patient]") || contact.modal.querySelector("[data-close-modal]"))?.focus();
  return true;
}

function appointmentHistoryDialog(id) {
  const appointment = data.appointments.find((item) => String(item.id) === String(id));
  if (!appointment) return toast("Appointment was not found.", "error");
  const logRows = data.auditLogs
    .filter(
      (log) =>
        String(log.targetId || "") === String(id) ||
        String(log.referenceId || "") === String(id),
    )
    .sort((left, right) => new Date(right.createdAt || 0) - new Date(left.createdAt || 0));
  const rows = logRows.length
    ? logRows
        .map(
          (log) =>
            `<div class="list-item"><div class="metric-icon"><i class="fa-solid fa-clock-rotate-left"></i></div><div class="grow"><strong>${esc(log.summary || log.action || "Appointment update")}</strong><small>${fmtDateTime(log.createdAt || log.updatedAt)} · ${esc(log.actorName || log.actorRole || "System")}</small></div></div>`,
        )
        .join("")
    : `<div class="list-item"><div class="metric-icon"><i class="fa-solid fa-calendar-plus"></i></div><div class="grow"><strong>Appointment created</strong><small>${appointmentBookedDate(appointment) ? fmtDate(appointmentBookedDate(appointment)) : "Date not available"} · ${bookingSourceConfig(bookingSourceForAppointment(appointment)).label}</small></div></div>`;
  showModal({
    title: `History for ${appointment.ref || appointment.id}`,
    wide: true,
    body: `<div class="list-stack">${rows}</div>`,
    footer: `<button class="btn" data-close-modal>Done</button>`,
  });
}

function appointmentSlotSettings() {
  const settings = {
    ...(data.availability || {}),
    maxBookingsPerSlot: Number(
      data.availability?.maxBookingsPerSlot || data.availability?.slots || 5,
    ),
    slotMinutes: 60,
  };
  if (window.AlphaFirestoreAppointments?.normalizeSettings) {
    return AlphaFirestoreAppointments.normalizeSettings(settings);
  }
  return settings;
}

function appointmentSlotsForDate(dateValue, excludeAppointmentId = "") {
  if (!dateValue) return [];
  if (window.AlphaFirestoreAppointments?.buildSlotsForDate) {
    return AlphaFirestoreAppointments.buildSlotsForDate(dateValue, data.appointments, {
      excludeAppointmentId,
      settings: appointmentSlotSettings(),
    });
  }
  const settings = appointmentSlotSettings();
  const opening = normalizeClockInput(settings.opening || "07:00");
  const closing = normalizeClockInput(settings.closing || "18:00");
  if (!opening || !closing) return [];
  const [openHour, openMinute] = opening.split(":").map(Number);
  const [closeHour, closeMinute] = closing.split(":").map(Number);
  const open = openHour * 60 + openMinute;
  const close = closeHour * 60 + closeMinute;
  const slots = [];
  for (let start = open; start + 60 <= close; start += 60) {
    const startTime = `${String(Math.floor(start / 60)).padStart(2, "0")}:${String(start % 60).padStart(2, "0")}`;
    const end = start + 60;
    const endTime = `${String(Math.floor(end / 60)).padStart(2, "0")}:${String(end % 60).padStart(2, "0")}`;
    const timeSlotId = `${dateValue}_${startTime.replace(":", "")}_${endTime.replace(":", "")}`;
    const bookedCount = data.appointments.filter(
      (appointment) =>
        String(appointment.id) !== String(excludeAppointmentId || "") &&
        appointment.date === dateValue &&
        normalizeClockInput(appointmentStartTime(appointment)) === startTime &&
        !["cancelled", "no_show"].includes(appointmentStatus(appointment)),
    ).length;
    const remaining = Math.max(0, Number(settings.maxBookingsPerSlot || 5) - bookedCount);
    const expired =
      dateValue === todayISO &&
      end <= new Date().getHours() * 60 + new Date().getMinutes();
    const status = expired
      ? "expired"
      : remaining <= 0
        ? "full"
        : remaining === 1
          ? "few"
          : "available";
    slots.push({
      bookedCount,
      date: dateValue,
      endTime,
      label: `${formatClockTime(startTime)} - ${formatClockTime(endTime)}`,
      maxBookingsPerSlot: Number(settings.maxBookingsPerSlot || 5),
      remaining,
      selectable: ["available", "few"].includes(status),
      startTime,
      status,
      timeSlotId,
    });
  }
  return slots;
}

function appointmentSlotOptionsMarkup(dateValue, selectedSlotId = "", excludeAppointmentId = "") {
  const slots = appointmentSlotsForDate(dateValue, excludeAppointmentId);
  if (!slots.length) return `<option value="">No appointment slots available</option>`;
  return `<option value="">Select available 1-hour slot</option>${slots
    .map((slot) => {
      const statusText =
        slot.status === "full"
          ? "FULL"
          : slot.status === "expired"
            ? "Expired"
            : slot.status === "closed"
              ? "Closed"
              : slot.remaining === 1
                ? "1 slot left"
                : `${slot.remaining} slots left`;
      return `<option value="${esc(`${slot.timeSlotId}|${slot.startTime}|${slot.endTime}`)}" ${slot.timeSlotId === selectedSlotId ? "selected" : ""} ${slot.selectable ? "" : "disabled"}>${esc(slot.label)} — ${statusText}</option>`;
    })
    .join("")}`;
}

function mergeCanonicalAppointments(canonical = [], legacy = []) {
  const merged = new Map(legacy.map((row) => [String(row.id), row]));
  canonical.forEach((row) => {
    const previous = merged.get(String(row.id)) || {};
    const source = bookingSourceForAppointment(row);
    const bookingSource = source === "unknown" ? bookingSourceForAppointment(previous) : source;
    merged.set(String(row.id), {
      ...previous, ...row,
      bookingSource, booking_source: bookingSource, source: bookingSource,
      date: row.date || previous.date || "",
      time: row.time || previous.time || "",
      _firestoreAppointment: false, _realtimeAppointment: true,
    });
  });
  return [...merged.values()];
}

function appointmentScheduledAt(date, startTime) {
  return new Date(`${date}T${startTime}:00+08:00`).toISOString();
}

function appointmentReferences(appointment = {}) {
  return new Set(
    [
      appointment.id,
      appointment.recordKey,
      appointment.appointmentId,
      appointment.appointmentNumber,
      appointment.ref,
      appointment.referenceId,
    ]
      .filter(Boolean)
      .map((value) => String(value)),
  );
}

async function resolveLiveAppointment(appointment) {
  const references = appointmentReferences(appointment);
  await ensureFirebaseSession();
  const directAppointment = await AlphaFirebase.getLiveAppointment?.(
    state.firebase?.idToken,
    [...references],
  );
  if (directAppointment) return directAppointment;
  await loadFirebaseData({ renderAfter: false, silent: true });
  return (data.appointments || []).find((candidate) =>
    [...appointmentReferences(candidate)].some((reference) => references.has(reference)),
  );
}

function applyAppointmentResponse(appointment, liveAppointment, response) {
  const updated = response?.appointment;
  if (!updated || typeof updated !== "object") {
    throw new Error("The server did not return the updated appointment. Refresh the appointment list.");
  }
  const recordKey = String(liveAppointment.recordKey || liveAppointment.id);
  const references = new Set([
    ...appointmentReferences(appointment),
    ...appointmentReferences(liveAppointment),
  ]);
  const target = data.appointments.find((candidate) =>
    [...appointmentReferences(candidate)].some((reference) => references.has(reference)),
  ) || appointment;
  const canonicalStatus = updated.status || updated.appointmentStatus;
  const merged = { ...liveAppointment, ...updated };
  Object.assign(target, merged, {
    // An older embedded id in the API response must not replace the RTDB key
    // used by subsequent staff actions.
    id: recordKey,
    recordKey,
    _canonicalStatus: canonicalStatus,
    _realtimeAppointment: true,
    _firestoreAppointment: false,
    status: normalizeAppointmentStatus(canonicalStatus),
    appointmentStatus: normalizeAppointmentStatus(canonicalStatus),
    date: merged.appointmentDate || merged.date || target.date || "",
    time: appointmentTimeSlotLabel(merged),
  });
  if (!Object.prototype.hasOwnProperty.call(updated, "requestedScheduledAt")) {
    delete target.requestedScheduledAt;
  }
  if (!data.appointments.includes(target)) data.appointments.push(target);
  AlphaFirebase.invalidateClinicData?.(["appointments", "queueEntries", "notifications", "auditLogs", "schedules"]);
  return { ...response, appointment: target };
}

async function persistAppointmentDecision(appointment, status, reason = "", destination = {}) {
  const liveAppointment = await resolveLiveAppointment(appointment);
  if (!liveAppointment) {
    throw new Error("This appointment is no longer in the live schedule. It has been removed from the Desktop list.");
  }
  await ensureFirebaseSession();
  const response = await AlphaFirebase.updateAppointmentDecision(state.firebase.idToken, liveAppointment.id, {
    status,
    reason,
    destinationFloor: destination.floor ?? liveAppointment.destinationFloor ?? "",
    destinationRoom: destination.room ?? liveAppointment.destinationRoom ?? "",
  });
  return applyAppointmentResponse(appointment, liveAppointment, response);
}

async function persistAppointmentReschedule(appointment, date, startTime) {
  const liveAppointment = await resolveLiveAppointment(appointment);
  if (!liveAppointment) {
    throw new Error("This appointment is no longer in the live schedule. It has been removed from the Desktop list.");
  }
  await ensureFirebaseSession();
  const response = await AlphaFirebase.rescheduleAppointment(state.firebase.idToken, liveAppointment.id, {
    scheduledAt: appointmentScheduledAt(date, startTime), reason: "Rescheduled by clinic staff.",
  });
  return applyAppointmentResponse(appointment, liveAppointment, response);
}

async function approveRequestedAppointmentReschedule(appointment, destination) {
  const liveAppointment = await resolveLiveAppointment(appointment);
  if (!liveAppointment) {
    throw new Error("This appointment is no longer in the live schedule. It has been removed from the Desktop list.");
  }
  await ensureFirebaseSession();
  const response = await AlphaFirebase.rescheduleAppointment(state.firebase.idToken, liveAppointment.id, {
    scheduledAt: liveAppointment.requestedScheduledAt,
    reason: "Patient reschedule request approved by clinic staff.",
    destinationFloor: destination.floor,
    destinationRoom: destination.room,
  });
  return applyAppointmentResponse(appointment, liveAppointment, response);
}

async function updateAppointmentSlotSelect(dateInputId, slotSelectId, excludeAppointmentId = "") {
  const dateInput = document.querySelector(`#${dateInputId}`);
  const dateValue = dateInput?.value || "";
  const slotSelect = document.querySelector(`#${slotSelectId}`);
  if (!slotSelect) return;
  const appointment = data.appointments.find((item) => String(item.id) === String(excludeAppointmentId));
  const serviceName = document.querySelector("#desktopAppointmentService")?.value || appointment?.serviceName || appointment?.reason || "";
  const request = String(Number(slotSelect.dataset.slotRequest || 0) + 1);
  slotSelect.dataset.slotRequest = request;
  slotSelect.disabled = true;
  slotSelect.innerHTML = `<option value="">${serviceName && dateValue ? "Loading available times..." : "Select a service and date first"}</option>`;
  if (!serviceName || !dateValue) return;
  try {
    await ensureFirebaseSession();
    const homeService = Boolean(appointment && isHomeServiceAppointment(appointment));
    const response = await AlphaFirebase.loadBookingSlots(state.firebase.idToken, serviceName, dateValue, homeService, homeService ? excludeAppointmentId : "");
    if (document.querySelector(`#${slotSelectId}`) !== slotSelect || slotSelect.dataset.slotRequest !== request) return;
    const slots = (response.slots || []).filter((slot) => !slot.isBreak);
    slotSelect.innerHTML = `<option value="">${slots.length ? "Select an available time" : "No time slots for this service and date"}</option>` + slots.map((slot) => {
      const available = !slot.closed && slot.status === "available" && slot.remaining > 0;
      const value = `${slot.id || slot.timeSlotId}|${slot.startTime}|${slot.endTime}`;
      return `<option value="${esc(value)}" ${available ? "" : "disabled"}>${esc(formatClockTime(slot.startTime))} to ${esc(formatClockTime(slot.endTime))}${available ? ` (${Number(slot.remaining)} available)` : slot.status === "full" ? " (Fully booked)" : " (Unavailable)"}</option>`;
    }).join("");
    slotSelect.disabled = false;
  } catch (error) {
    if (document.querySelector(`#${slotSelectId}`) !== slotSelect || slotSelect.dataset.slotRequest !== request) return;
    slotSelect.innerHTML = `<option value="">Could not load available times</option>`;
    toast(AlphaFirebase.friendlyError(error), "error");
  }
}

function fillDesktopAppointmentPatient(userId) {
  const patient = data.patients.find((item) => String(item.userId) === String(userId));
  const form = document.querySelector("#desktopAppointmentForm");
  if (!form) return;
  for (const [name, value] of Object.entries({patientName:patient?.name || "", contactNumber:patient?.contact || "", email:patient?.email || "",patientId:patient?.id || ""})) {
    const control = form.elements.namedItem(name);
    if (control) control.value = value;
  }
}

function appointmentModalActions(a) {
  const currentStatus = appointmentStatus(a);
  if (!["admin", "staff"].includes(state.role)) return "";
  if (isHomeServiceAppointment(a)) return homeAppointmentActionOptions(a).map(([action, label]) =>
    `<button type="button" class="btn" data-home-appointment-action="${action}" data-appointment-id="${esc(a.id)}">${esc(label)}</button>`).join("");
  if (currentStatus === "pending") {
    return `<button class="btn btn-success" data-appointment-status="${esc(a.id)}" data-status="scheduled"><i class="fa-solid fa-check"></i> Schedule</button><button class="btn btn-secondary" data-reschedule="${esc(a.id)}"><i class="fa-solid fa-rotate"></i> Reschedule</button><button class="btn btn-danger" data-cancel-appointment="${esc(a.id)}"><i class="fa-solid fa-ban"></i> Cancel</button>`;
  }
  if (currentStatus === "reschedule_requested") {
    return `<button class="btn btn-success" data-appointment-status="${esc(a.id)}" data-status="scheduled"><i class="fa-solid fa-check"></i> Approve Requested Time</button><button class="btn btn-secondary" data-reschedule="${esc(a.id)}"><i class="fa-solid fa-rotate"></i> Choose Another Time</button><button class="btn btn-danger" data-cancel-appointment="${esc(a.id)}"><i class="fa-solid fa-ban"></i> Cancel</button>`;
  }
  if (currentStatus === "scheduled") {
    return `<button class="btn btn-success" data-appointment-status="${esc(a.id)}" data-status="checked_in"><i class="fa-solid fa-user-check"></i> Check In</button><button class="btn btn-secondary" data-reschedule="${esc(a.id)}"><i class="fa-solid fa-rotate"></i> Reschedule</button><button class="btn btn-danger" data-cancel-appointment="${esc(a.id)}"><i class="fa-solid fa-ban"></i> Cancel</button>${appointmentEndHasPassed(a) ? `<button class="btn btn-danger" data-appointment-status="${esc(a.id)}" data-status="no_show"><i class="fa-solid fa-user-slash"></i> No Show</button>` : ""}`;
  }
  if (currentStatus === "checked_in") {
    return `<button class="btn btn-success" data-appointment-status="${esc(a.id)}" data-status="in_progress"><i class="fa-solid fa-play"></i> Start Service</button><button class="btn btn-danger" data-cancel-appointment="${esc(a.id)}"><i class="fa-solid fa-ban"></i> Cancel</button>`;
  }
  if (currentStatus === "in_progress") {
    return `<button class="btn btn-success" data-appointment-status="${esc(a.id)}" data-status="completed"><i class="fa-solid fa-circle-check"></i> Complete Appointment</button>`;
  }
  return "";
}

function appointmentActions(a) {
  if (isHomeServiceAppointment(a)) return `<button type="button" class="btn btn-secondary btn-sm appointment-view-button" data-appointment-view="${esc(a.id)}">${isAppointmentHistoryEntry(a) ? "View" : "Manage"}</button>`;
  const shared = `<button class="action-btn cyan" title="Contact" data-contact-patient="${esc(a.id)}"><i class="fa-solid fa-message"></i></button><button class="action-btn" title="History" data-appointment-history="${esc(a.id)}"><i class="fa-solid fa-clock-rotate-left"></i></button>`;
  if (!["admin", "staff"].includes(state.role)) return shared;
  const currentStatus = appointmentStatus(a);
  if (currentStatus === "pending") {
    return `<button class="action-btn green" title="Schedule" data-appointment-status="${esc(a.id)}" data-status="scheduled"><i class="fa-solid fa-check"></i></button><button class="action-btn amber" title="Reschedule" data-reschedule="${esc(a.id)}"><i class="fa-solid fa-rotate"></i></button><button class="action-btn red" title="Cancel" data-cancel-appointment="${esc(a.id)}"><i class="fa-solid fa-ban"></i></button>${shared}`;
  }
  if (currentStatus === "reschedule_requested") {
    return `<button class="action-btn green" title="Approve requested time" data-appointment-status="${esc(a.id)}" data-status="scheduled"><i class="fa-solid fa-check"></i></button><button class="action-btn amber" title="Choose another time" data-reschedule="${esc(a.id)}"><i class="fa-solid fa-rotate"></i></button><button class="action-btn red" title="Cancel" data-cancel-appointment="${esc(a.id)}"><i class="fa-solid fa-ban"></i></button>${shared}`;
  }
  if (currentStatus === "scheduled") {
    return `<button class="action-btn green" title="Check In" data-appointment-status="${esc(a.id)}" data-status="checked_in"><i class="fa-solid fa-user-check"></i></button><button class="action-btn amber" title="Reschedule" data-reschedule="${esc(a.id)}"><i class="fa-solid fa-rotate"></i></button><button class="action-btn red" title="Cancel" data-cancel-appointment="${esc(a.id)}"><i class="fa-solid fa-ban"></i></button>${appointmentEndHasPassed(a) ? `<button class="action-btn red" title="No Show" data-appointment-status="${esc(a.id)}" data-status="no_show"><i class="fa-solid fa-user-slash"></i></button>` : ""}${shared}`;
  }
  if (currentStatus === "checked_in") {
    return `<button class="action-btn green" title="Start Service" data-appointment-status="${esc(a.id)}" data-status="in_progress"><i class="fa-solid fa-play"></i></button><button class="action-btn red" title="Cancel" data-cancel-appointment="${esc(a.id)}"><i class="fa-solid fa-ban"></i></button>${shared}`;
  }
  if (currentStatus === "in_progress") {
    return `<button class="action-btn green" title="Complete" data-appointment-status="${esc(a.id)}" data-status="completed"><i class="fa-solid fa-circle-check"></i></button>${shared}`;
  }
  return shared;
}

function appointmentRecordTimestamp(value) {
  if (!value || !["string", "number"].includes(typeof value)) return "Not recorded";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Not recorded";
  return new Intl.DateTimeFormat("en-PH", { timeZone: "Asia/Manila", dateStyle: "medium", timeStyle: "short", hour12: true }).format(date);
}

function appointmentDetailsDialog(id, { refresh = false, readOnly = false } = {}) {
  const selectedAppointment = data.appointments.find(
    (item) => String(item.id) === String(id),
  );
  if (!selectedAppointment) return toast("Appointment was not found.", "error");
  const a = {
    ...appointmentPatientDisplay(selectedAppointment),
    serviceName: appointmentServiceName(selectedAppointment),
    reason: appointmentServiceName(selectedAppointment),
    status: appointmentStatus(selectedAppointment),
    date: selectedAppointment.appointmentDate || selectedAppointment.date || "",
    time: appointmentTimeSlotLabel(selectedAppointment),
  };
  const creator = [...(data.patients || []), ...(data.staff || [])].find((row) =>
    a.createdBy && [row.userId, row.id].includes(a.createdBy));
  const creatorName = creator?.name || a.createdByName ||
    (a.createdBy && a.createdBy === (a.userId || a.patientUserId) ? a.patientName : "Not available");
  const homeService = isHomeServiceAppointment(a);
  const existing = refresh && state.appointmentDetailView?.id === String(id) ? modalRoot.querySelector(".appointment-manage-modal") : null;
  readOnly = Boolean(readOnly || homeService || state.page === "appointments" || isAppointmentHistoryEntry(a) || existing && state.appointmentDetailView.readOnly);
  const queueStyle = homeService || readOnly;
  if (queueStyle && !existing) {
    delete state.appointmentAction;
    delete state.appointmentContact;
    state.appointmentDetailView = { id: String(id), readOnly, owner: state.firebase?.uid || "", generation: state.syncGeneration || 0 };
  }
  if (existing) state.appointmentDetailView.readOnly = readOnly;
  const homeServiceHistory = homeService && readOnly;
  const appointmentReference = esc(a.appointmentNumber || a.ref || "Number unavailable");
  const content = {
    title: homeServiceHistory ? "Appointment details" : `Appointment ${appointmentReference}`,
    wide: true,
    className: "appointment-detail-modal" + (queueStyle ? " appointment-manage-modal" : "") + (homeService ? " home-appointment-manage-modal" : "") + (readOnly ? " appointment-history-detail-modal" : ""),
    body: `<div class="appointment-detail-hero"><div><span class="portal-kicker">${readOnly ? homeService ? "APPOINTMENT RECORD" : "APPOINTMENT HISTORY" : "APPOINTMENT DETAILS"}</span>${homeServiceHistory ? `<span class="appointment-detail-reference" aria-label="Appointment reference">${appointmentReference}</span>` : ""}<h3>${esc(a.patientName || "Patient")}</h3><p>${esc(a.reason || a.serviceName || "Clinic service")} &middot; ${a.date ? fmtDate(a.date) : "Not scheduled"} &middot; ${esc(a.time)}</p></div><div class="appointment-detail-badges">${bookingSourceBadge(a)}${appointmentStatusBadge(a)}</div></div><div class="detail-grid">${infoBlock("Patient information", [
      ["Patient name", esc(a.patientName || "Patient")],
      ["Patient ID", esc(a.patientNo || "Not available")],
      ["Email", esc(a.email || "—")],
      ["Contact number", a.phone ? `<a href="tel:${esc(String(a.phone).replace(/[^+0-9]/g, ""))}">${esc(a.phone)}</a>` : "Not provided"],
      ...(isHomeServiceAppointment(a) ? [["Home-service address", esc(a.homeServiceAddress || "Not provided")]] : []),
    ])}${infoBlock("Schedule", [
      ["Selected service", esc(a.reason || a.serviceName || "Clinic service")],
      ["Doctor / provider", esc(a.doctor || (readOnly ? "Not recorded" : "Clinic team"))],
      ["Appointment date", a.date ? fmtDate(a.date) : "Not scheduled"],
      ["Time slot", esc(a.time)],
      ...(a.onTheWayAt ? [["Staff departed", appointmentRecordTimestamp(a.onTheWayAt)]] : []),
      ...(a.staffUpdate ? [["Latest staff update", esc(a.staffUpdate)]] : []),
    ])}${infoBlock(readOnly ? "History record" : "System", [
      ["Booking source", bookingSourceConfig(bookingSourceForAppointment(a)).label],
      ["Appointment status", cap(homeService && ["scheduled", "checked_in"].includes(a.status) ? "approved" : a.status)],
      ["Date booked", queueStyle ? appointmentRecordTimestamp(a.bookedAt || a.createdAt) : a.bookedAt || a.createdAt ? fmtDateTime(a.bookedAt || a.createdAt) : "—"],
      ["Created by", esc(creatorName)],
      ...(readOnly ? [
        ...(a.status === "completed" ? [["Completed on", appointmentRecordTimestamp(a.completedAt)]] : []),
        ...(a.status === "cancelled" ? [["Cancelled on", appointmentRecordTimestamp(a.cancelledAt || a.canceledAt)]] : []),
        ...(a.status === "expired" ? [["Expired on", appointmentRecordTimestamp(a.expiredAt)]] : []),
        ["Last updated", appointmentRecordTimestamp(a.updatedAt)],
      ] : []),
    ])}${infoBlock("Notes", [
      ["Patient concerns", esc(a.notes || "No notes saved")],
      ["Cancellation reason", esc(a.cancellationReason || a.decisionReason || "—")],
    ])}</div>`,
    footer: queueStyle
      ? `<div class="queue-modal-footer-actions">${readOnly ? "" : appointmentModalActions(a)}${!homeService || a.status !== "pending" ? `<button type="button" class="btn btn-secondary" data-contact-patient="${esc(a.id)}">Contact</button>` : ""}${readOnly && homeService && state.page === "appointments" && state.appointmentListView === "history" && ["admin", "staff"].includes(state.role) ? `<button type="button" class="btn btn-secondary" data-appointment-detail-pdf="${esc(a.id)}">Export PDF</button>` : ""}</div><button type="button" class="btn btn-secondary home-appointment-cancel" data-close-modal>Cancel</button>`
      : `<button class="btn btn-secondary" data-close-modal>Close</button>${appointmentModalActions(a)}<button class="btn btn-secondary" data-contact-patient="${esc(a.id)}"><i class="fa-solid fa-message"></i> Contact</button><button class="btn btn-secondary" data-appointment-history="${esc(a.id)}"><i class="fa-solid fa-clock-rotate-left"></i> History</button>`,
  };
  if (existing) {
    existing.classList.toggle("appointment-history-detail-modal", readOnly);
    existing.querySelector(".modal-body").innerHTML = content.body;
    existing.querySelector(".modal-footer").innerHTML = content.footer;
    existing.querySelector(".modal-header h3").innerHTML = content.title;
  } else showModal(content);
}

function homeAppointmentActionOptions(appointment) {
  if (!["admin", "staff"].includes(state.role) || !isHomeServiceAppointment(appointment)) return [];
  const status = appointmentStatus(appointment);
  if (status === "pending") return [["approve", "Approve"], ["reschedule", "Reschedule"], ["cancel", "Cancel Appointment"]];
  if (status === "reschedule_requested") return [["approve", "Approve Requested Time"], ["reschedule", "Choose Another Time"], ["cancel", "Cancel Appointment"]];
  if (status === "scheduled" || status === "checked_in") return [
    ...((Number.isFinite(Date.parse(appointment.scheduledAt || "")) ? new Date(Date.parse(appointment.scheduledAt) + 8 * 3600000).toISOString().slice(0, 10) : appointment.appointmentDate || appointment.date) === bookingScheduleToday() ? [["on_the_way", "On the Way"]] : []),
    ["update", "Send Appointment Update"], ["complete", "Complete Appointment"]];
  if (status === "on_the_way") return [["update", "Send Appointment Update"], ["complete", "Complete Appointment"]];
  if (status === "in_progress") return [["complete", "Complete Appointment"]];
  return [];
}
function homeAppointmentActionRevision(appointment) {
  return JSON.stringify([appointmentStatus(appointment), appointment.requestedScheduledAt || "", appointment.updatedAt || "", appointment.scheduledAt || "", appointment.date || appointment.appointmentDate || ""]);
}
function homeAppointmentUpdateMessage(appointment = {}) {
  const text = (value, limit) => String(value || "").replace(/[<>\u0000-\u001f]/g, " ").replace(/\s+/g, " ").trim().slice(0, limit);
  const name = text(appointment.patientName, 60);
  const service = text(appointment.serviceName || appointment.reason, 120);
  const reference = text(appointment.appointmentNumber || appointment.ref, 64);
  const savedTime = String(appointment.scheduledAt || "");
  const date = String(appointment.appointmentDate || appointment.date || ""), start = String(appointment.startTime || "");
  const instant = /(?:Z|[+-]\d{2}:\d{2})$/i.test(savedTime) ? Date.parse(savedTime)
    : /^\d{4}-\d{2}-\d{2}$/.test(date) && /^\d{2}:\d{2}$/.test(start) ? Date.parse(`${date}T${start}:00+08:00`) : NaN;
  const schedule = Number.isFinite(instant) ? new Intl.DateTimeFormat("en-PH", { timeZone: "Asia/Manila", dateStyle: "medium", timeStyle: "short", hour12: true }).format(new Date(instant)) : "";
  const onTheWay = String(appointment.status || appointment.appointmentStatus || "").toLowerCase().replace(/[\s-]+/g, "_") === "on_the_way";
  return [`Hello${name ? ` ${name}` : ""}.`,
    `This is an update about your ${service ? service + " " : ""}home-service appointment${schedule ? ` on ${schedule}` : ""}.`,
    onTheWay ? "Our staff is on the way to your address. Please keep your phone available." : "Please keep your phone available for staff coordination.",
    reference ? `Reference: ${reference}.` : ""].filter(Boolean).join(" ").slice(0, 500);
}
function beginHomeAppointmentAction(id, type) {
  const view = state.appointmentDetailView, modal = modalRoot.querySelector(".home-appointment-manage-modal");
  const appointment = data.appointments.find(row => String(row.id) === String(id));
  if (state.screen !== "app" || !modal || !view || view.readOnly || view.id !== String(id) || state.appointmentAction || state.appointmentContact || !appointment || !state.firebase?.idToken) return false;
  if (view.owner !== state.firebase.uid || view.generation !== (state.syncGeneration || 0)) return false;
  const option = homeAppointmentActionOptions(appointment).find(([action]) => action === type);
  if (!option) return false;
  const savedTime = Date.parse(appointment.scheduledAt || "");
  const savedDate = Number.isFinite(savedTime) ? new Date(savedTime + 8 * 3600000).toISOString().slice(0, 10) : appointment.appointmentDate || appointment.date || bookingScheduleToday();
  state.appointmentAction = { id: String(id), type, label: option[1], view, modal, owner: view.owner, generation: view.generation,
    beforeStatus: appointmentStatus(appointment), revision: homeAppointmentActionRevision(appointment), requestedAt: appointment.requestedScheduledAt || "",
    requestId: `home_update_${Date.now()}_${Math.random().toString(36).slice(2)}`,
    date: savedDate < bookingScheduleToday() ? bookingScheduleToday() : savedDate, slot: "", reason: type === "update" ? homeAppointmentUpdateMessage(appointment) : "", saving: false, error: "" };
  const layer = document.createElement("div"); layer.className = "queue-action-layer appointment-action-layer";
  modal.append(layer); modal.setAttribute("aria-modal", "false");
  for (const child of modal.children) if (child !== layer) child.inert = true;
  layer.addEventListener("keydown", event => {
    if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); cancelHomeAppointmentAction(); }
    if (event.key !== "Tab") return;
    const controls = [...layer.querySelectorAll("button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled])")];
    if (!controls.length) { event.preventDefault(); event.stopPropagation(); return; }
    const index = controls.indexOf(document.activeElement);
    if (event.shiftKey && index <= 0 || !event.shiftKey && (index < 0 || index === controls.length - 1)) {
      event.preventDefault(); controls[event.shiftKey ? controls.length - 1 : 0].focus();
    }
    event.stopPropagation();
  });
  renderHomeAppointmentAction(); return true;
}
function renderHomeAppointmentAction() {
  const action = state.appointmentAction, layer = modalRoot.querySelector(".appointment-action-layer");
  if (!action || !layer) return;
  const copy = action.type === "approve" ? action.requestedAt ? `Approve the patient's requested time: ${fmtDateTime(action.requestedAt)}?` : "Approve this home-service appointment and notify the patient?"
    : action.type === "on_the_way" ? "Confirm that staff are departing for the patient's address now. This notifies the patient that staff are on the way."
    : action.type === "update" ? "Edit the message before sending."
    : action.type === "complete" ? "Mark this home-service appointment as completed? The saved record will be retained."
      : action.type === "cancel" ? "Cancel this home-service appointment? The saved record will be retained."
        : "Choose another available date and time for this home-service appointment.";
  const disabled = action.saving ? "disabled" : "";
  const fields = action.type === "update" ? `<div class="form-group"><label for="homeAppointmentReason">Message to patient</label><textarea id="homeAppointmentReason" rows="5" maxlength="500" required ${disabled}>${esc(action.reason)}</textarea></div>`
    : action.type === "cancel" ? `<div class="form-group"><label for="homeAppointmentReason">Cancellation reason (optional)</label><textarea id="homeAppointmentReason" maxlength="1000" ${disabled}>${esc(action.reason)}</textarea></div>`
    : action.type === "reschedule" ? `<div class="form-group"><label for="newDate">New date</label><input id="newDate" type="date" min="${bookingScheduleToday()}" value="${esc(action.date)}" data-slot-date-target="newSlot" data-slot-exclude="${esc(action.id)}" ${disabled}></div><div class="form-group"><label for="newSlot">Available time</label><select id="newSlot" disabled><option value="">Loading available times...</option></select></div>` : "";
  layer.innerHTML = `<section class="queue-action-confirmation appointment-action-confirmation" role="alertdialog" aria-modal="true" aria-labelledby="homeAppointmentActionTitle" aria-describedby="homeAppointmentActionDescription" aria-busy="${action.saving}" tabindex="-1"><h3 id="homeAppointmentActionTitle">${esc(action.label)}</h3><p id="homeAppointmentActionDescription">${esc(copy)}</p>${fields}${action.error ? `<p class="queue-action-error" role="alert">${esc(action.error)}</p>` : ""}<div class="queue-action-confirm-buttons"><button type="button" class="btn btn-secondary" data-home-appointment-action-cancel ${disabled}>Cancel</button><button type="button" class="btn" data-home-appointment-action-confirm aria-busy="${action.saving}" ${disabled}>${action.saving ? "Updating..." : "Confirm"}</button></div></section>`;
  (layer.querySelector("[data-home-appointment-action-cancel]:not([disabled])") || layer.querySelector(".appointment-action-confirmation")).focus();
  if (action.type === "reschedule" && !action.saving) {
    void updateAppointmentSlotSelect("newDate", "newSlot", action.id).then(() => {
      if (state.appointmentAction !== action || !layer.isConnected) return;
      const select = layer.querySelector("#newSlot");
      if ([...select.options].some(option => option.value === action.slot && !option.disabled)) select.value = action.slot;
    });
  }
}
function cancelHomeAppointmentAction({ force = false } = {}) {
  const action = state.appointmentAction, modal = modalRoot.querySelector(".home-appointment-manage-modal");
  if (!action || action.saving && !force || !modal || modal !== action.modal) return false;
  modal.querySelector(".appointment-action-layer")?.remove();
  for (const child of modal.children) child.inert = false;
  modal.setAttribute("aria-modal", "true"); delete state.appointmentAction;
  if (state.appointmentDetailView === action.view && data.appointments.some(row => String(row.id) === action.view.id)) appointmentDetailsDialog(action.view.id, { refresh: true });
  (modal.querySelector(`[data-home-appointment-action="${action.type}"]`) || modal.querySelector("[data-home-appointment-action]") || modal.querySelector(".home-appointment-cancel")).focus();
  return true;
}
async function submitHomeAppointmentAction() {
  const action = state.appointmentAction;
  if (!action || action.saving) return false;
  const isCurrent = () => state.screen === "app" && ["admin", "staff"].includes(state.role) && !action.view.readOnly && state.appointmentAction === action && state.appointmentDetailView === action.view &&
    action.owner === state.firebase?.uid && action.generation === (state.syncGeneration || 0) && modalRoot.querySelector(".home-appointment-manage-modal") === action.modal;
  if (!isCurrent()) return false;
  const reasonInput = action.modal.querySelector("#homeAppointmentReason");
  if (reasonInput) action.reason = reasonInput.value.trim();
  const dateInput = action.modal.querySelector("#newDate");
  if (dateInput) action.date = dateInput.value;
  const selected = action.modal.querySelector("#newSlot");
  if (selected) action.slot = selected.value;
  const validSlot = selected && !selected.disabled && selected.value && !selected.selectedOptions[0]?.disabled;
  action.saving = true; action.error = ""; renderHomeAppointmentAction();
  try {
    if (!window.AlphaFirebase?.getLiveAppointment || !state.firebase?.idToken) throw Error("The secure appointment session is unavailable. Sign in again and retry.");
    if (action.type === "reschedule" && (!validSlot || !/^\d{4}-\d{2}-\d{2}$/.test(action.date) || action.date < bookingScheduleToday())) throw Error("Choose an available date and time slot.");
    if (action.type === "update" && (!action.reason || action.reason.length > 500)) throw Error("Enter an appointment update of 1–500 characters.");
    await ensureFirebaseSession(); if (!isCurrent()) return false;
    const entry = data.appointments.find(row => String(row.id) === action.id);
    if (!entry || homeAppointmentActionRevision(entry) !== action.revision || !homeAppointmentActionOptions(entry).some(([type]) => type === action.type)) {
      throw Error("This appointment changed. Cancel this confirmation to view its latest status.");
    }
    const references = appointmentReferences(entry);
    const live = await AlphaFirebase.getLiveAppointment(state.firebase.idToken, [...references]);
    if (!isCurrent()) return false;
    if (!live || ![...appointmentReferences(live)].some(reference => references.has(reference)) || !isHomeServiceAppointment(live)) throw Error("The home-service appointment is no longer available. Cancel and refresh the list.");
    if (appointmentStatus(live) !== action.beforeStatus || (live.requestedScheduledAt || "") !== action.requestedAt || entry.updatedAt && live.updatedAt && entry.updatedAt !== live.updatedAt) {
      const refreshed = applyAppointmentResponse(entry, live, { ok: true, appointment: live });
      action.view.id = String(refreshed.appointment.id);
      throw Error("This appointment changed. Cancel this confirmation to view its latest status.");
    }
    const key = String(live.recordKey || live.id);
    setSyncStatus("saving", "Updating appointment");
    let result;
    if (action.type === "reschedule" || action.type === "approve" && action.beforeStatus === "reschedule_requested") {
      const startTime = action.slot.split("|")[1];
      const scheduledAt = action.type === "reschedule" ? appointmentScheduledAt(action.date, startTime) : live.requestedScheduledAt;
      if (!scheduledAt) throw Error("This reschedule request has no valid requested time. Choose another time instead.");
      result = await AlphaFirebase.rescheduleAppointment(state.firebase.idToken, key, { scheduledAt, expectedUpdatedAt: live.updatedAt, reason: "Home-service reschedule approved by clinic staff.", destinationFloor: "", destinationRoom: "" });
    } else if (action.type === "update") {
      result = await AlphaFirebase.sendAppointmentUpdate(state.firebase.idToken, key, { requestId: action.requestId, message: action.reason, expectedUpdatedAt: live.updatedAt });
    } else {
      result = await AlphaFirebase.updateAppointmentDecision(state.firebase.idToken, key, { status: { approve: "approved", complete: "completed", cancel: "cancelled" }[action.type],
        ...(action.type === "on_the_way" ? { status: "on_the_way" } : {}), expectedUpdatedAt: live.updatedAt,
        reason: action.type === "cancel" ? action.reason : "", destinationFloor: "", destinationRoom: "" });
    }
    if (!isCurrent()) return false;
    const saved = result?.appointment, expected = action.type === "update" ? action.beforeStatus : { approve: "scheduled", reschedule: "scheduled", complete: "completed", cancel: "cancelled", on_the_way: "on_the_way" }[action.type];
    const liveReferences = appointmentReferences(live);
    if (result?.ok !== true || !saved || appointmentStatus(saved) !== expected || ![...appointmentReferences(saved)].some(reference => liveReferences.has(reference)) ||
      saved.userId && live.userId && saved.userId !== live.userId) throw Error("The server did not confirm this appointment update. Cancel and refresh before retrying.");
    const confirmed = applyAppointmentResponse(entry, { ...live, id: key, recordKey: key }, result);
    action.view.id = String(confirmed.appointment.id);
    state.pendingRemoteData = null; state.liveChangePending = true;
    save({ sync: false }); setSyncStatus("live", "Appointment updated");
    cancelHomeAppointmentAction({ force: true }); render({ keepWorkspaceScroll: true });
    toast(action.type === "update" ? "Appointment update saved and queued for the patient." : action.type === "on_the_way" ? "Staff departure recorded and patient notified." : action.type === "complete" ? "Home-service appointment completed." : action.type === "cancel" ? "Home-service appointment cancelled." : "Home-service appointment approved and the patient was notified.");
    scheduleRealtimePoll(250); return true;
  } catch (error) {
    if (isCurrent()) { action.error = AlphaFirebase.friendlyError(error); action.saving = false; setSyncStatus("error", "Appointment update failed"); renderHomeAppointmentAction(); }
    return false;
  } finally { action.saving = false; }
}

function appointmentCancelDialog(id) {
  const appointment = data.appointments.find((item) => String(item.id) === String(id));
  if (!appointment) return toast("Appointment was not found.", "error");
  showModal({
    title: `Cancel ${esc(appointment.ref || appointment.id)}?`,
    body: `<p class="confirm-copy">This keeps the appointment record for history and reports.</p><div class="form-group"><label>Cancellation reason <span class="muted">(optional)</span></label><textarea id="decisionReason"></textarea></div>`,
    footer: `<button class="btn btn-secondary" data-close-modal>Keep Appointment</button><button class="btn btn-danger" data-confirm="appointmentCancel" data-id="${esc(id)}">Cancel Appointment</button>`,
  });
}

function appointmentDestinationDialog(id, status) {
  const appointment = data.appointments.find((item) => String(item.id) === String(id));
  if (!appointment) return toast("Appointment was not found.", "error");
  if (isHomeServiceAppointment(appointment)) {
    return confirmAction("Approve home-service appointment?", "Confirm this home visit and notify the patient. A clinic floor, room and queue number are not needed.", "appointmentApprove", `${id}|${status}`, "Approve & Notify Patient");
  }
  const requestedTime = appointmentStatus(appointment) === "reschedule_requested" && appointment.requestedScheduledAt
    ? `<p class="confirm-copy"><strong>Requested new time:</strong> ${esc(fmtDateTime(appointment.requestedScheduledAt))}</p>`
    : "";
  showModal({
    title: `<span class="appointment-approval-action">Approve</span><span class="appointment-approval-reference">${esc(appointment.ref || appointment.id)}?</span>`,
    className: "appointment-approval-modal",
    body: `<p class="confirm-copy">Choose the patient destination before approval. Both fields are required.</p>${requestedTime}<div class="form-row"><div class="form-group"><label>Destination floor *</label><select id="appointmentDestinationFloor" required><option value="">Select a floor</option><option value="1st Floor" ${appointment.destinationFloor === "1st Floor" ? "selected" : ""}>1st Floor</option><option value="2nd Floor" ${appointment.destinationFloor === "2nd Floor" ? "selected" : ""}>2nd Floor</option><option value="3rd Floor" ${appointment.destinationFloor === "3rd Floor" ? "selected" : ""}>3rd Floor</option></select></div><div class="form-group"><label>Destination room *</label><input id="appointmentDestinationRoom" required maxlength="160" value="${esc(appointment.destinationRoom || "")}" placeholder="e.g. Room 101"></div></div>`,
    footer: `<button class="btn btn-secondary" data-close-modal>Cancel</button><button class="btn" data-confirm="appointmentApprove" data-id="${esc(id)}|${esc(status)}">Approve & Notify Patient</button>`,
  });
}

function appointmentRescheduleDialog(id) {
  const appointment = data.appointments.find((item) => String(item.id) === String(id));
  if (!appointment) return toast("Appointment was not found.", "error");
  const dateValue = appointment.date || todayISO;
  const selectedSlotId = appointment.timeSlotId || "";
  showModal({
    title: "Reschedule Appointment",
    wide: true,
    body: `<div class="form-row"><div class="form-group"><label>New Date</label><input type="date" id="newDate" min="${todayISO}" value="${esc(dateValue)}" data-slot-date-target="newSlot" data-slot-exclude="${esc(id)}"></div><div class="form-group"><label>Available Time Slot</label><select id="newSlot" disabled><option value="">Loading available times...</option></select></div></div><p class="muted">Available times follow the selected service schedule. Break times are hidden.</p>`,
    footer: `<button class="btn btn-secondary" data-close-modal>Cancel</button><button class="btn" data-confirm="reschedule" data-id="${esc(id)}">Save Schedule</button>`,
  });
  void updateAppointmentSlotSelect("newDate", "newSlot", id);
}

function appointmentAddDialog() {
  const dateValue = bookingScheduleToday();
  const services = [...new Set([...patientBookingServices, ...(data.services || []).map((service) => service.name || service.serviceName).filter(Boolean)])];
  const patients = (data.patients || []).filter((patient) => patient.userId && patient.status !== "inactive");
  const doctors = uniqueAppointmentValues((appointment) => appointment.doctor);
  const serviceOptions = services.length
    ? services
        .map((service) => `<option value="${esc(service)}">${esc(service)}</option>`)
        .join("")
    : ["CBC", "Urinalysis", "X-Ray", "Blood Chemistry", "Clinic Visit"]
        .map((service) => `<option value="${esc(service)}">${esc(service)}</option>`)
        .join("");
  const doctorOptions = doctors.length
    ? doctors
        .map((doctor) => `<option value="${esc(doctor)}">${esc(doctor)}</option>`)
        .join("")
    : `<option value="Clinic team">Clinic team</option>`;
  showModal({
    title: "Add Appointment",
    wide: true,
    body: `<form id="desktopAppointmentForm" class="form-stack"><div class="form-group"><label for="desktopAppointmentPatient">Registered patient *</label><select id="desktopAppointmentPatient" name="userId" required><option value="">Select a registered patient</option>${patients.map((patient) => `<option value="${esc(patient.userId)}">${esc(patient.name)} (${esc(patient.patientNo || patient.id)})</option>`).join("")}</select></div><div class="form-row"><div class="form-group"><label>Patient name *</label><input name="patientName" required></div><div class="form-group"><label>Contact number *</label><input name="contactNumber" required></div></div><div class="form-row"><div class="form-group"><label>Email</label><input name="email" type="email"></div><div class="form-group"><label>Patient ID <span class="muted">(optional)</span></label><input name="patientId"></div></div><div class="form-row"><div class="form-group"><label>Service *</label><select id="desktopAppointmentService" name="serviceName" required>${serviceOptions}</select></div><div class="form-group"><label>Doctor / provider</label><select name="doctor">${doctorOptions}</select></div></div><div class="form-row"><div class="form-group"><label>Appointment date *</label><input id="desktopAppointmentDate" name="appointmentDate" type="date" min="${bookingScheduleToday()}" value="${dateValue}" data-slot-date-target="desktopAppointmentSlot" required></div><div class="form-group"><label>Available time slot *</label><select id="desktopAppointmentSlot" name="slot" required disabled><option value="">Loading available times...</option></select></div></div><div class="form-group"><label>Notes / concerns</label><textarea name="notes"></textarea></div></form>`,
    footer: `<button class="btn btn-secondary" data-close-modal>Cancel</button><button class="btn" type="submit" form="desktopAppointmentForm"><i class="fa-solid fa-calendar-plus"></i> Save Appointment</button>`,
  });
  void updateAppointmentSlotSelect("desktopAppointmentDate", "desktopAppointmentSlot");
}

async function addCheckedInAppointmentToQueue(appointment = {}) {
  if (isHomeServiceAppointment(appointment)) return false;
  const activeStatuses = new Set(["waiting", "called", "in_consultation"]);
  const referenceValues = [
    appointment.id,
    appointment.ref,
    appointment.appointmentNumber,
  ]
    .filter(Boolean)
    .map(String);
  const alreadyQueued = data.queue.some(
    (entry) =>
      activeStatuses.has(entry.status) &&
      referenceValues.some(
        (value) =>
          String(entry.appointmentInternalId || "") === value ||
          String(entry.appointmentId || "") === value,
      ),
  );
  if (alreadyQueued) return false;

  if (!appointment.id || !state.firebase?.idToken || !window.AlphaFirebase?.createQueueEntry) {
    throw new Error("The secure queue session is unavailable. Reload the desktop app and try again.");
  }
  await renewSecureDesktopSession();
  const result = await AlphaFirebase.createQueueEntry(state.firebase.idToken, {
    appointmentId: appointment.id,
    userId: appointment.userId || appointment.patientUserId || "",
    serviceName: appointment.serviceName || appointment.reason || "Clinic Visit",
    estimatedWaitMinutes: 0,
    patientName: appointment.patientName || "Patient",
  });
  await loadFirebaseData({ renderAfter: false, silent: true });
  return !result?.duplicate;
}

function renderAppointments() {
  const appointmentListView = "history";
  state.appointmentListView = appointmentListView;
  state.appointmentView = "history";
  state.appointmentSourceFilter = "all";
  const services = homeServiceFilterNames();
  if (!["all", ...services].includes(state.appointmentServiceFilter)) {
    state.appointmentServiceFilter = "all";
  }
  const statuses = ["pending", "confirmed", "approved", "reschedule_requested", "scheduled", "checked_in", "in_queue", "on_the_way", "in_progress", "in_consultation", "completed", "cancelled", "expired", "no_show", "rejected"];
  if (state.appointmentStatusFilter === "checked_in") state.appointmentStatusFilter = "scheduled";
  if (!["all", ...statuses].includes(state.appointmentStatusFilter)) {
    state.appointmentStatusFilter = "all";
  }
  const filteredRows = appointmentFilteredRows();
  const rows = filteredRows;
  rows.sort((left, right) => String(right.date || right.createdAt || "").localeCompare(String(left.date || left.createdAt || "")));
  const exportActions = ["admin", "staff"].includes(state.role)
    ? '<div class="system-logs-export-actions" role="group" aria-label="Export filtered home service history">' + [["xlsx", "Excel"], ["pdf", "PDF"]].map(([format, label]) => '<button type="button" class="system-log-export-button" data-appointment-history-export="' + format + '" ' + (state.appointmentHistoryExportBusy || !rows.length ? "disabled" : "") + ' aria-busy="' + (state.appointmentHistoryExportBusy === format) + '"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><path d="M14 2v6h6M12 11v7m-3-3 3 3 3-3"/></svg><span>' + (state.appointmentHistoryExportBusy === format ? "Saving..." : "Export to " + label) + '</span></button>').join("") + '</div>' : "";
  const view = "history";
  const dateInputs =
    state.appointmentDateMode === "custom_date"
      ? `<div class="appointment-filter-field"><label for="appointmentDateFrom">Appointment date</label><input id="appointmentDateFrom" type="date" data-appointment-filter="dateFrom" value="${esc(state.appointmentDateFrom)}"></div>`
      : state.appointmentDateMode === "custom_range"
        ? `<div class="appointment-filter-field"><label for="appointmentDateFrom">From date</label><input id="appointmentDateFrom" type="date" data-appointment-filter="dateFrom" value="${esc(state.appointmentDateFrom)}"></div><div class="appointment-filter-field"><label for="appointmentDateTo">To date</label><input id="appointmentDateTo" type="date" data-appointment-filter="dateTo" value="${esc(state.appointmentDateTo)}"></div>`
        : "";
  const rowsMarkup = rows.length
    ? rows
        .map((appointment) => {
          const accountLabel =
            appointment.patientNo ||
            appointment.patientUserId ||
            "No account ID";
          return `<tr>
            <td><div class="cell-title"><div class="avatar small">${initials(appointment.patientName)}</div><div><strong>${esc(appointment.patientName)}</strong><small>${esc(accountLabel)}</small></div></div></td>
            <td><strong>${esc(appointmentServiceName(appointment))}</strong><small>${esc(appointment.ref || appointment.appointmentNumber || appointment.id)}</small></td>
            <td>${appointment.date ? fmtDate(appointment.date) : "Not scheduled"}</td>
            <td>${esc(appointmentTimeSlotLabel(appointment))}</td>
            
            <td>${appointmentStatusBadge(appointment)}</td>
            <td class="appointment-actions-cell"><div class="actions appointment-actions"><button class="btn btn-secondary btn-sm appointment-view-button" data-appointment-view="${esc(appointment.id)}" data-appointment-read-only="true">View</button></div></td>
          </tr>`;
        })
        .join("")
    : `<tr><td colspan="6"><div class="empty"><i class="fa-regular fa-calendar-xmark"></i>No appointment records found.</div></td></tr>`;

  return `<div class="appointments-page">
    ${exportActions}
    <div class="toolbar appointment-toolbar home-service-toolbar">
      <div class="appointment-filter-field appointment-search-field"><label for="homeAppointmentSearch">Search appointments</label><div class="search-box"><i class="fa-solid fa-magnifying-glass"></i><input id="homeAppointmentSearch" data-search placeholder="Search patient, appointment ID or service..." value="${esc(state.search)}" /></div></div>
      <div class="appointment-filter-field"><label for="homeAppointmentDateFilter">Date</label><select id="homeAppointmentDateFilter" data-appointment-filter="dateMode"><option value="all">All dates</option>${[
        ["today", "Today"],
        ["tomorrow", "Tomorrow"],
        ["this_week", "This Week"],
        ["custom_date", "Custom Date"],
        ["custom_range", "Custom Date Range"],
      ]
        .map(([id, label]) => `<option value="${id}" ${state.appointmentDateMode === id ? "selected" : ""}>${label}</option>`)
        .join("")}</select></div>
      ${dateInputs}
      <div class="appointment-filter-field"><label for="homeAppointmentStatusFilter">Status</label><select id="homeAppointmentStatusFilter" data-appointment-filter="status"><option value="all">All statuses</option>${statuses.map((status) => `<option value="${status}" ${state.appointmentStatusFilter === status ? "selected" : ""}>${["scheduled", "checked_in"].includes(status) ? "Approved" : cap(status.replaceAll("_", " "))}</option>`).join("")}</select></div>
      <div class="appointment-filter-field"><label for="homeAppointmentServiceFilter">Home-service offer</label><select id="homeAppointmentServiceFilter" data-appointment-filter="service"><option value="all">All services</option>${services.map((service) => `<option value="${esc(service)}" ${state.appointmentServiceFilter === service ? "selected" : ""}>${esc(service)}</option>`).join("")}</select></div>
    </div>
    <article class="card table-card appointments-table home-service-appointments-table"><div class="table-scroll" tabindex="0" role="region" aria-label="Home-service appointments, scroll to see more appointments"><table><thead><tr><th>Patient Name</th><th>Service / Appointment ID</th><th>Appointment Date</th><th>Time Slot</th><th>Status</th><th>Actions</th></tr></thead><tbody>${rowsMarkup}</tbody></table></div></article>
  </div>`;
}

async function changePatientAccountAccess(userId, mode) {
  const patient = data.patients.find(item => item.userId === userId);
  if (!patient || !userId || !["enable", "disable"].includes(mode)) {
    closeModal();
    return toast("Patient account was not found. Refresh and try again.", "error");
  }
  if (state.role !== "admin" || !state.firebase?.idToken || !window.AlphaFirebase?.updatePatientAccountAccess) {
    closeModal();
    return toast("Administrator access is required to change a patient account.", "error");
  }
  const pending = state.patientAccessPending ||= new Map();
  if (pending.has(userId)) return false;
  const enabled = mode === "enable";
  const owner = state.firebase.uid, generation = state.syncGeneration || 0;
  const isCurrent = () => owner === state.firebase?.uid && generation === (state.syncGeneration || 0) && state.role === "admin";
  const renderDirectory = () => {
    if (state.page !== "patients") return;
    const previous = document.querySelector(".patients-scroll");
    const position = previous ? { top: previous.scrollTop, left: previous.scrollLeft } : null;
    renderWorkspacePageInPlace();
    const current = document.querySelector(".patients-scroll");
    if (current && position) {
      current.scrollTop = position.top;
      current.scrollLeft = position.left;
    }
  };
  const controller = new AbortController(), operation = { mode, owner };
  pending.set(userId, operation);
  state.patientAccessRevision = (state.patientAccessRevision || 0) + 1;
  closeModal();
  renderDirectory();
  setSyncStatus("saving", enabled ? "Enabling account" : "Disabling account");
  let timer;
  const timeoutError = Object.assign(new Error("The account update could not be confirmed in time. Checking the latest status; do not assume the account changed yet."), { code: "PATIENT_ACCESS_TIMEOUT" });
  try {
    const result = await Promise.race([
      (async () => {
        // Existing sessions are already verified by the backend on every request.
        // Refresh an expiring session, without forcing another custom-token exchange.
        const ready = await ensureFirebaseSession();
        if (!isCurrent() || controller.signal.aborted) return null;
        if (!ready) throw new Error("Your session expired. Please sign in again.");
        return AlphaFirebase.updatePatientAccountAccess(state.firebase.idToken, userId, enabled, { signal: controller.signal });
      })(),
      new Promise((_, reject) => { timer = setTimeout(() => { controller.abort(); reject(timeoutError); }, 25_000); }),
    ]);
    if (!isCurrent()) return false;
    if (result?.ok !== true || result.account?.userId !== userId || result.account?.disabled !== !enabled) {
      throw new Error("The server did not confirm the account update. Checking the latest status.");
    }
    // Live updates can replace the original row while the request is running.
    const current = data.patients.find(item => item.userId === userId);
    if (current) {
      current.accessStatus = result.account.disabled ? "disabled" : "active";
      current.status = current.accessStatus;
    }
    save({ sync: false });
    setSyncStatus("live", "Account access updated");
    toast(`${patient.name}'s account is now ${enabled ? "enabled" : "disabled"}.`);
    return true;
  } catch (error) {
    if (!isCurrent()) return false;
    setSyncStatus("error", "Checking account status");
    toast(AlphaFirebase.friendlyError(error), "error");
    return false;
  } finally {
    clearTimeout(timer);
    if (pending.get(userId) === operation) pending.delete(userId);
    if (isCurrent()) {
      state.patientAccessRevision = (state.patientAccessRevision || 0) + 1;
      state.pendingRemoteData = null;
      AlphaFirebase.invalidateClinicData?.(["users", "patientProfiles", "auditLogs"]);
      state.liveChangePending = true;
      renderDirectory();
      scheduleRealtimePoll(250);
    }
  }
}

function renderPatients() {
  const rows = data.patients.filter(
    (p) =>
      (state.filter === "all" || p.status === state.filter) &&
      `${p.name} ${p.id} ${p.email}`
        .toLowerCase()
        .includes(state.search.toLowerCase()),
  );
  return `<div class="section-head" style="margin-top:0"><div><h2>Patient Account Directory</h2></div></div><div class="toolbar"><div class="search-box"><i class="fa-solid fa-magnifying-glass"></i><input data-search value="${state.search}"></div><div class="tabs">${["all", "active", "inactive"].map((x) => `<button class="tab-btn ${state.filter === x ? "active" : ""}" data-filter="${x}">${cap(x)}</button>`).join("")}</div></div><article class="card table-card"><div class="table-scroll"><table><thead><tr><th>Patient ID</th><th>Full Name</th><th>Email</th><th>Contact</th><th>Last Appointment</th><th>Status</th><th>Action</th></tr></thead><tbody>${rows.map((p) => `<tr><td><strong>${p.id}</strong></td><td><div class="cell-title"><div class="avatar small">${initials(p.name)}</div><strong>${p.name}</strong></div></td><td>${p.email}</td><td>${p.contact}</td><td>${fmtDate(p.last)}</td><td>${statusBadge(p.status)}</td><td><button class="btn btn-ghost btn-sm" data-patient-profile="${p.id}"><i class="fa-solid fa-eye"></i> View</button></td></tr>`).join("")}</tbody></table></div></article>`;
}

function resolveSystemLogActor(log = {}) {
  const action = normalizeSystemLogAction(log);
  const actionRole = /(?:^|_)(patient|staff|admin|doctor|nurse|receptionist)(?=_|$)/.exec(action)?.[1] || "";
  const actorId = String(
    log.actorId || log.userId || log.performedById || log.patientId || "",
  ).trim();
  const cachedActor =
    data.staff.find((staff) => staff.userId === actorId) ||
    data.patients.find((patient) => patient.userId === actorId) ||
    (state.firebase?.uid === actorId ? activeProfile() : null) ||
    {};
  const actorRole = String(
    log.actorRole ||
      log.role ||
      log.performedByRole ||
      actionRole ||
      cachedActor.accountRole ||
      cachedActor.role ||
      (actorId ? "user" : "system"),
  ).toLowerCase();
  const fallbackNames = {
    admin: "Clinic Administrator",
    doctor: "Clinic Doctor",
    nurse: "Clinic Nurse",
    patient: "Patient",
    staff: "Clinic Staff",
    system: "Alphastar System",
  };
  const actorName =
    (log.actorName !== "Patient" ? log.actorName : "") ||
    log.userName ||
    log.performedByName ||
    cachedActor.name ||
    log.patientName ||
    fallbackNames[actorRole] ||
    (actorId ? "Clinic Account" : "Alphastar System");
  const actorEmail =
    log.actorEmail ||
    log.userEmail ||
    log.performedByEmail ||
    cachedActor.email ||
    "";

  return {
    ...log,
    action,
    actionLabel: systemLogActionLabel(log.auditVersion === 1 ? action : log.actionLabel || action),
    actorEmail,
    actorId,
    actorName,
    actorRole,
    createdAt: normalizeSystemLogDate(log.createdAt || log.timestamp),
    role: actorRole,
    source: normalizeSystemLogSource(log.source || log.details?.source || (action === "patient_login" ? "mobile" : "")),
    status: String(log.status || "success").toLowerCase(),
    summary: log.summary || `${actorName} - ${systemLogActionLabel(action)}`,
    targetId: log.targetId || log.appointmentId || actorId || "",
    targetCollection: log.targetCollection || log.targetType || "",
    type: log.type || action,
    userEmail: log.userEmail || actorEmail,
    userId: log.userId || actorId,
    userName: log.userName || actorName,
  };
}

function normalizeSystemLogAction(log = {}) {
  return String(log.action || log.type || "system_event")
    .trim()
    .toLowerCase()
    .replace(/[.\s-]+/g, "_");
}

function systemLogActionLabel(action = "") {
  const normalized = String(action || "system_event")
    .trim()
    .toLowerCase()
    .replace(/[.\s-]+/g, "_");
  const labels = {
    desktop_login: "Desktop Sign-in Verified",
    desktop_pin_verified: "Desktop PIN Verified",
    desktop_pin_failed: "Desktop PIN Check Failed",
    desktop_logout: "Desktop Sign-out",
    account_updated: "Account Updated",
    appointment_cancelled: "Appointment Cancelled",
    appointment_checked_in: "Patient Checked In",
    appointment_completed: "Appointment Completed",
    appointment_created: "Appointment Created",
    appointment_in_progress: "Service Started",
    appointment_rescheduled: "Appointment Rescheduled",
    patient_account_created: "Patient Account Created",
    patient_record_created: "Patient Record Created",
    patient_record_updated: "Patient Record Updated",
    patient_profile_updated: "Patient Profile Updated",
    patient_login: "Patient Sign-in Verified",
    patient_logout: "Patient Sign-out Requested",
    patient_authenticator_enabled: "Authenticator Enabled",
    patient_authenticator_disabled: "Authenticator Disabled",
    patient_pin_created: "Account PIN Created",
    patient_pin_verified: "Account PIN Verified",
    patient_pin_failed: "Account PIN Check Failed",
    patient_pin_changed: "Account PIN Changed",
    patient_pin_reset: "Account PIN Reset",
    patient_password_changed: "Password Changed",
    patient_password_reset: "Password Reset",
    patient_medical_record_submitted: "Medical Form Submitted",
    patient_medical_record_updated: "Medical Form Updated",
    smpe_submitted: "Medical Form Submitted",
    smpe_updated: "Medical Form Updated",
    smpe_approved: "Medical Form Approved",
    medical_record_created: "Medical Record Created",
    staff_profile_updated: "Staff Profile Updated",
    service_started: "Service Started",
  };
  return labels[normalized] || cap(normalized || "system_event");
}

function systemLogActionIcon(action = "") {
  const normalized = String(action || "system_event")
    .trim()
    .toLowerCase()
    .replace(/[.\s-]+/g, "_");
  if (normalized.includes("login")) return "fa-right-to-bracket";
  if (normalized.includes("logout")) return "fa-right-from-bracket";
  if (normalized.includes("appointment") || normalized.includes("schedule")) {
    return "fa-calendar-check";
  }
  if (normalized.includes("profile")) return "fa-user-pen";
  if (normalized.includes("account")) return "fa-user-gear";
  if (normalized.includes("service")) return "fa-stethoscope";
  return "fa-shield-halved";
}

function normalizeSystemLogSource(source = "") {
  const normalized = String(source || "desktop")
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_");
  if (["mobile", "mobile_app", "patient_app"].includes(normalized)) return "mobile";
  if (["website", "web", "public_web"].includes(normalized)) return "website";
  if (["desktop", "staff", "clinic", "admin"].includes(normalized)) return "desktop";
  return normalized || "desktop";
}

function normalizeSystemLogDate(value) {
  if (!value) return "";
  if (typeof value === "string") return value;
  if (typeof value === "number") return new Date(value).toISOString();
  if (value instanceof Date) return value.toISOString();
  if (typeof value?.toDate === "function") return value.toDate().toISOString();
  if (typeof value?.seconds === "number") {
    return new Date(value.seconds * 1000).toISOString();
  }
  return String(value || "");
}

function systemLogSourceBadge(source = "") {
  const normalized = normalizeSystemLogSource(source);
  const configs = {
    desktop: {
      badge: "source-desktop",
      icon: "",
      label: "Desktop",
    },
    mobile: {
      badge: "source-mobile",
      icon: "",
      label: "Mobile",
    },
    website: {
      badge: "source-website",
      icon: "fa-globe",
      label: "Website",
    },
  };
  const config = configs[normalized] || {
    badge: "source-unknown",
    icon: "fa-circle-question",
    label: cap(normalized || "unknown"),
  };
  return `<span class="source-badge ${config.badge}">${config.icon ? `<i class="fa-solid ${config.icon}"></i>` : ""}${esc(config.label)}</span>`;
}

function systemLogSummaryText(log = {}) {
  const label = String(log.actionLabel || "").trim();
  let summary = String(log.summary || "System activity recorded.")
    .replace(/\s+/g, " ")
    .trim();

  if (label && summary.toLowerCase().startsWith(label.toLowerCase())) {
    summary = summary.slice(label.length).replace(/^[-:–\s]+/, "").trim();
  }

  if (normalizeSystemLogAction(log) === "staff_profile_updated") {
    summary = summary.replace(
      /^Staff member\s+[A-Za-z0-9_-]+\s+updated profile fields:\s*/i,
      "Updated profile fields: ",
    );
  }

  return summary || "System activity recorded.";
}

function systemLogMatchesAction(log = {}, filter = "all") {
  if (filter === "all") return true;
  const action = normalizeSystemLogAction(log);
  const label = String(log.actionLabel || "").toLowerCase();
  if (filter === "registration") return /^(patient_account_created|clinic_patient_created|patient_record_created)$/.test(action);
  if (filter === "authentication") return systemLogLogin(log) || /(?:^|_)logout(?:_|$)|(?:^|_)pin_(verified|failed)$/.test(action);
  if (filter === "security") return /authenticator_(enabled|disabled)|(?:^|_)pin_(created|changed|reset)$|password_(changed|reset)|two_factor|mfa|email_change/.test(action);
  if (filter === "medical_records") return /smpe|smape|mape|medical_record|medical_form/.test(action);
  if (filter === "clinical_visits") return /clinical_|visit_|result_|laboratory/.test(action) || /clinicalvisit|clinical_visit/i.test(log.targetType || '');
  if (filter === "inventory") return /inventory|medicine|supply|supplies|stock/.test(action) || /inventory|supplies/i.test(log.targetType || '');
  if (filter === "support") return /chat|support/.test(action) || /humanchat/i.test(log.targetType || '');
  if (filter === "login") return systemLogLogin(log);
  if (filter === "logout") return action.includes("logout");
  if (filter === "service_started") {
    return action === "service_started" || action === "appointment_in_progress";
  }
  if (filter === "account_updated") {
    return /account|profile/.test(action) || label.includes("account");
  }
  return action === filter;
}

function systemLogDateKey(log = {}) {
  const createdAt = normalizeSystemLogDate(log.createdAt);
  const parsed = new Date(createdAt);
  return Number.isNaN(parsed.getTime()) ? "" : new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Manila", year: "numeric", month: "2-digit", day: "2-digit",
  }).format(parsed);
}

function systemLogDetailValue(value) {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "object") {
    return `<code>${esc(JSON.stringify(value))}</code>`;
  }
  return esc(value);
}

function systemLogDetailsDialog(id) {
  if (state.role !== 'admin' || state.page !== 'logs') return false;
  const log = data.auditLogs.map(resolveSystemLogActor).find(
    (item) => currentSystemLog(item) && String(item.id || "") === String(id || ""),
  );
  if (!log) {
    toast("System log was not found.", "error");
    return;
  }
  const details =
    log.details && typeof log.details === "object" && !Array.isArray(log.details)
      ? log.details
      : {};
  const detailRows = Object.entries(details)
    .filter(([key]) => !/password|pin|token|otp|code|secret|credential/i.test(key))
    .map(([key, value]) => infoRow(({ authProvider: "Sign-in Method", verification: "Verification",
      medicalRecordId: "Medical Record Number", revision: "Revision", reason: "Reason" })[key] || cap(key), systemLogDetailValue(value)))
    .join("");

  const appointment = (data.appointments || []).find((row) =>
    [row.id, row.ref, row.appointmentNumber].filter(Boolean).some((value) =>
      [log.appointmentId, log.targetId].filter(Boolean).includes(value)));
  const account = [...(data.patients || []), ...(data.staff || [])].find((row) =>
    [row.userId, row.id].filter(Boolean).includes(log.actorId));
  const appointmentNumber = appointment?.appointmentNumber || appointment?.ref || details.appointmentNumber || (/^APT-/i.test(String(log.targetId || "")) ? log.targetId : "") || "Not available";
  const accountNumber = account?.patientNo || account?.accountId || account?.id || "Not available";
  showModal({
    title: "System Log Details",
    className: "system-log-detail-modal",
    wide: true,
    body: `<div class="detail-grid">${infoBlock("Activity", [
      ["Action", esc(log.actionLabel)],
      ["Status", statusBadge(log.status)],
      ["Source", systemLogSourceBadge(log.source)],
      ["Date and Time", esc(fmtDateTime(log.createdAt))],
    ])}${infoBlock("User", [
      ["Name", esc(log.actorName)],
      ["Email", esc(log.actorEmail || "—")],
      ["Role", esc(cap(log.actorRole || "user"))],
      ["Account Number", esc(accountNumber)],
    ])}${infoBlock("Target", [
      ["Target Collection", esc(log.targetCollection || "—")],
      ["Target ID", esc(log.targetId || "—")],
      ["Appointment Number", esc(appointmentNumber)],
      ["Patient", esc(log.patientName || log.userName || (log.actorRole === "patient" ? log.actorName : "") || "—")],
    ])}<div class="info-block"><h4>Details</h4><div class="info-list">${infoRow("Summary", esc(log.summary || "System activity recorded."))}${detailRows}</div></div></div>`,
    footer: `<button class="btn" data-close-modal>Done</button>`,
  });
}

function openSystemLogSection(section = 'desktop') {
  if (state.screen !== 'app' || state.role !== 'admin' || !canAccessDesktopPage('logs') || !['desktop', 'mobile', 'activity'].includes(section)) return false;
  if (state.systemLogExportBusy || state.smpeSaving || state.medicineSaving || state.supplySaving || state.supplyStockSaving || state.inventoryDeleteAction?.saving || document.querySelector('#profileForm')?.dataset.profileBusy || state.profilePhotoOperation) {
    toast('Please finish the current save, photo update or export before opening another section.', 'error'); return false;
  }
  if (state.formDirty) {
    state.systemLogNavRequest = { section, owner: state.firebase?.uid, generation: state.syncGeneration || 0 };
    persistVisibleFormDrafts();
    return confirmAction('Discard unsaved changes?', 'Leave this page and discard your unsaved edits?', 'systemLogSectionDiscard', section, 'Leave Page', true);
  }
  const samePage = state.page === 'logs';
  state.page = 'logs'; state.systemLogSection = section; state.systemLogSourceFilter = 'all';
  state.systemLogActionFilter = section === 'activity' ? 'all' : 'login';
  state.logsMenuOpen = true; state.recordsMenuOpen = false; state.inventoryMenuOpen = false;
  state.reportsMenuOpen = false;
  state.accessMenuOpen = false; state.queueMenuOpen = false; state.scheduleMenuOpen = false; state.appointmentsMenuOpen = false;
  state.subview = 'list'; state.filter = 'all'; if (!samePage) state.search = '';
  state.selectedId = null; state.smpeSelection = null; state.sidebarOpen = false; state.profileOpen = false;
  delete state.systemLogNavRequest;
  if (modalRoot.innerHTML) closeModal({ preserveDraft: false });
  renderAtWorkspaceTop(); return true;
}

function systemLogSectionValue() {
  return ['desktop', 'mobile', 'activity'].includes(state.systemLogSection) ? state.systemLogSection : state.systemLogSourceFilter === 'mobile' ? 'mobile' : 'desktop';
}

function currentSystemLog(log = {}) {
  const module = [log.action, log.type, log.targetType, log.referenceType, log.actionLabel].filter(Boolean).join('_').toLowerCase().replace(/[\s-]+/g, '_');
  return !/appointment|reschedul|(?:^|_)(?:queue|schedule|scheduling|schedules|doctor_availability|unavailable_date)(?:_|$)|home_service|(?:^|_)service_started(?:_|$)/.test(module);
}

function systemLogLogin(log = {}) {
  // Match sign-in events, not PIN checks, sign-outs or login-setting changes.
  return /^(?:(?:desktop|mobile|security|patient|staff|admin|doctor|nurse|receptionist|user|account)_)*(?:login|signin|sign_in|logged_in|signed_in)(?:_(?:success|successful|succeeded|verified|completed|failed|failure|attempt|attempted|denied|blocked|rejected))?$/.test(normalizeSystemLogAction(log));
}

function systemLogActivity(log = {}) {
  // All recorded activity from the two current platforms, including sign-ins.
  return currentSystemLog(log) && ['desktop', 'mobile'].includes(log.source);
}

function systemLogActionOptions() {
  return [['all', 'All actions'], ['registration', 'Patient Registration'], ['authentication', 'Authentication / PIN Checks'], ['security', 'Security Changes'], ['medical_records', 'Medical Forms'], ['clinical_visits', 'Patient Visits & Results'], ['inventory', 'Medicine & Supply Inventory'], ['support', 'Chat Support'], ['login', 'Login'], ['logout', 'Logout'], ['account_updated', 'Account Updates']];
}

function filteredSystemLogs(logs = (data.auditLogs || []).map(resolveSystemLogActor).sort(
    (a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0),
  ), { ignoreDate = false } = {}) {
  const section = systemLogSectionValue();
  const roleFilter = state.systemLogRoleFilter || "all";
  const actionFilter = section === 'activity' ? state.systemLogActionFilter || "all" : "all";
  const sourceFilter = ["mobile", "desktop"].includes(state.systemLogSourceFilter) ? state.systemLogSourceFilter : "all";
  const dateFilter = ignoreDate ? "" : state.systemLogDateFilter || "";
  return logs.filter((log) => {
    if (!currentSystemLog(log)) return false;
    if (section === 'activity' ? !systemLogActivity(log) : log.source !== section || !systemLogLogin(log)) return false;
    const matchesRole = roleFilter === "all" || log.actorRole === roleFilter;
    const matchesAction = systemLogMatchesAction(log, actionFilter);
    const matchesSource = section !== 'activity' || sourceFilter === "all" || log.source === sourceFilter;
    const matchesDate = !dateFilter || systemLogDateKey(log) === dateFilter;
    const searchable = [
      log.actorName,
      log.actorEmail,
      log.summary,
      log.targetId,
      log.source,
      log.type,
      log.action,
      log.actionLabel,
      log.actorRole,
    ]
      .join(" ")
      .toLowerCase();
    return (
      matchesRole &&
      matchesAction &&
      matchesSource &&
      matchesDate &&
      searchable.includes(String(state.search || "").toLowerCase())
    );
  });
}

function applySystemLogDateFilter(input) {
  if (state.page !== "logs" || state.role !== "admin" || !input?.isConnected) return false;
  const body = document.querySelector("#pageContent .system-logs-table tbody");
  if (!body) return false;
  const value = input.value || "";
  if (!input.validity.valid || value && !AlphaHistoryActivity.validDay(value)) {
    input.setAttribute("aria-invalid", "true");
    return false;
  }
  input.removeAttribute("aria-invalid");
  if ((state.systemLogDateFilter || "") === value) return true;
  state.systemLogDateFilter = value;
  // Keep the native calendar and year segment alive during manual entry.
  const next = document.createElement("template");
  next.innerHTML = renderSystemLogs();
  body.replaceWith(next.content.querySelector(".system-logs-table tbody"));
  const metrics = document.querySelector("#pageContent .system-logs-metrics");
  const nextMetrics = next.content.querySelector(".system-logs-metrics");
  if (metrics && nextMetrics) metrics.replaceWith(nextMetrics);
  syncSystemLogExportControls();
  return true;
}

function systemLogExportPayload(format) {
  return { format,
    filters: { section: systemLogSectionValue(), search: String(state.search || ""), role: state.systemLogRoleFilter || "all", action: systemLogSectionValue() === 'activity' ? state.systemLogActionFilter || "all" : "login", source: systemLogSectionValue() === 'activity' ? ["mobile", "desktop"].includes(state.systemLogSourceFilter) ? state.systemLogSourceFilter : "all" : systemLogSectionValue(), date: state.systemLogDateFilter || "" },
    rows: filteredSystemLogs().map(log => ({ id: String(log.id || ""), actorName: String(log.actorName || ""), actorEmail: String(log.actorEmail || ""), actorRole: String(log.actorRole || "user"),
      actionLabel: String(log.actionLabel || "System activity"), summary: systemLogSummaryText(log), source: String(log.source || "desktop"), status: String(log.status || "success"), createdAt: String(log.createdAt || "") })),
  };
}

function syncSystemLogExportControls() {
  const busy = state.systemLogExportBusy;
  const hasRows = state.role === "admin" && filteredSystemLogs().length > 0;
  document.querySelectorAll("[data-system-log-export]").forEach(button => {
    button.disabled = Boolean(busy) || !hasRows;
    button.setAttribute("aria-busy", String(busy === button.dataset.systemLogExport));
    button.querySelector("span").textContent = busy === button.dataset.systemLogExport ? "Saving..." : button.dataset.systemLogExport === "xlsx" ? "Export to Excel" : "Export to PDF";
  });
}

async function downloadSystemLogs(format) {
  if (state.role !== "admin" || state.page !== "logs" || !["xlsx", "pdf"].includes(format) || state.systemLogExportBusy) return false;
  const payload = systemLogExportPayload(format), owner = state.firebase?.uid;
  if (!payload.rows.length) { toast("No matching system logs to export.", "error"); return false; }
  if (!window.desktopBridge?.downloadSystemLogs) { toast("Log exports are available in Alphastar Desktop. Restart the app to load this update.", "error"); return false; }
  state.systemLogExportBusy = format;
  const operation = {};
  state.systemLogExportOperation = operation;
  syncSystemLogExportControls();
  try {
    const result = await window.desktopBridge.downloadSystemLogs(payload);
    if (state.firebase?.uid !== owner) return false;
    if (result?.canceled) return false;
    if (!result?.ok) throw new Error(result?.error || "The system logs could not be saved.");
    toast(result.dialogOpened ? "Android print options opened. Choose a printer or Save as PDF." : `${format === "xlsx" ? "Excel" : "PDF"} saved: ${result.filename}`);
    return true;
  } catch (error) {
    if (state.firebase?.uid === owner) toast(error.message || "The system logs could not be saved. Please try again.", "error");
    return false;
  } finally {
    if (state.systemLogExportOperation === operation) {
      state.systemLogExportBusy = ""; delete state.systemLogExportOperation;
      syncSystemLogExportControls();
    }
  }
}

function renderSystemLogs() {
  if (state.role !== "admin") {
    return `<article class="card"><div class="empty"><i class="fa-solid fa-lock"></i>System logs are visible to administrators only.</div></article>`;
  }
  if (!["all", "mobile", "desktop"].includes(state.systemLogSourceFilter)) state.systemLogSourceFilter = "all";
  const logs = (data.auditLogs || []).map(resolveSystemLogActor).sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
  const section = systemLogSectionValue(); state.systemLogSection = section;
  const actionOptions = systemLogActionOptions();
  if (section !== 'activity') state.systemLogActionFilter = 'login';
  else if (!actionOptions.some(([key]) => key === state.systemLogActionFilter)) state.systemLogActionFilter = 'all';
  const rows = filteredSystemLogs(logs);
  const roleFilter = state.systemLogRoleFilter || "all", actionFilter = state.systemLogActionFilter || "all", sourceFilter = state.systemLogSourceFilter || "all", dateFilter = state.systemLogDateFilter || "";
  const exportDisabled = state.systemLogExportBusy || !rows.length ? "disabled" : "";
  const exportActions = `<div class="system-logs-export-actions" role="group" aria-label="Export filtered system logs">${[["xlsx", "Excel"], ["pdf", "PDF"]].map(([format, label]) => `<button type="button" class="system-log-export-button" data-system-log-export="${format}" ${exportDisabled} aria-busy="${state.systemLogExportBusy === format}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><path d="M14 2v6h6M12 11v7m-3-3 3 3 3-3"/></svg><span>${state.systemLogExportBusy === format ? "Saving..." : `Export to ${label}`}</span></button>`).join("")}</div>`;
  const logToday = systemLogDateKey({ createdAt: new Date().toISOString() });
  const todayLogs = rows.filter(log => systemLogDateKey(log) === logToday).length;
  const desktopLogs = rows.filter(log => log.source === 'desktop').length;
  const mobileLogs = rows.filter(log => log.source === 'mobile').length;
  const loginLogs = rows.filter(systemLogLogin);
  const successfulLogins = loginLogs.filter(log => /^(success|successful|succeeded|ok)$/.test(log.status)).length;
  const failedLogins = loginLogs.filter(log => /^(error|failed|failure|denied|blocked|rejected)$/.test(log.status)).length;
  const metrics = section === 'activity'
    ? queueMetric("fa-shield-halved", rows.length, "Total Activities", "#0f9f8f") + queueMetric("fa-right-to-bracket", loginLogs.length, "Total Logins", "#0f9f8f") + queueMetric("fa-desktop", desktopLogs, "Desktop Activities", "#14b8a6") + queueMetric("fa-mobile-screen", mobileLogs, "Mobile Activities", "#2563eb") + queueMetric("fa-clock", todayLogs, "Activities Today", "#22c55e")
    : queueMetric("fa-right-to-bracket", loginLogs.length, "Total Logins", "#0f9f8f") + queueMetric("fa-circle-check", successfulLogins, "Successful Logins", "#14b8a6") + queueMetric("fa-circle-xmark", failedLogins, "Failed Logins", "#ef4444") + queueMetric("fa-clock", todayLogs, "Logins Today", "#22c55e");
  const roleOptions = ["all", "patient", "staff", "doctor", "admin"];
  const sourceOptions = ["all", "mobile", "desktop"];

  const body = rows.length
    ? rows
        .map(
          (log) => {
            const summary = systemLogSummaryText(log);
            return `<tr class="system-log-row"><td class="system-log-user-cell"><div class="cell-title system-log-user"><div class="avatar small">${initials(log.actorName)}</div><div><strong>${esc(log.actorName)}</strong><small>${esc(log.actorEmail || "No email saved")}</small></div></div></td><td class="system-log-role-cell">${statusBadge(log.actorRole || "user")}</td><td class="system-log-action-cell"><div class="system-log-action"><div class="system-log-action-head"><strong>${esc(log.actionLabel)}</strong></div><small>${esc(summary)}</small></div></td><td class="system-log-source-cell">${systemLogSourceBadge(log.source)}</td><td class="system-log-status-cell">${statusBadge(log.status || "success")}</td><td class="system-log-date-cell"><strong>${fmtDateTime(log.createdAt)}</strong></td><td class="system-log-details-cell"><button class="btn btn-ghost btn-sm" data-log-view="${esc(log.id || "")}"><i class="fa-solid fa-eye"></i> View</button></td></tr>`;
          },
        )
        .join("")
    : '<tr><td colspan="7"><div class="empty"><i class="fa-regular fa-clipboard"></i>No system logs found.</div></td></tr>';

  return `<div class="system-log-page-head">${exportActions}</div><div class="metrics-grid queue-stats system-logs-metrics${section === "activity" ? " system-logs-metrics-activity" : ""}">${metrics}</div><div class="toolbar system-logs-toolbar"><div class="search-box"><i class="fa-solid fa-magnifying-glass"></i><input data-search aria-label="Search system logs" placeholder="Search system logs..." value="${esc(state.search)}"></div><select data-system-log-filter="role"><option value="all">All roles</option>${roleOptions.filter((role) => role !== "all").map((role) => `<option value="${role}" ${roleFilter === role ? "selected" : ""}>${cap(role)}</option>`).join("")}</select>${section === "activity" ? `<select data-system-log-filter="action">${actionOptions.map(([value, label]) => `<option value="${value}" ${actionFilter === value ? "selected" : ""}>${label}</option>`).join("")}</select>` : ""}${section === "activity" ? `<select data-system-log-filter="source"><option value="all">All sources</option>${sourceOptions.filter((source) => source !== "all").map((source) => `<option value="${source}" ${sourceFilter === source ? "selected" : ""}>${cap(source)}</option>`).join("")}</select>` : ""}<input data-system-log-filter="date" type="date" aria-label="Activity date (Asia/Manila)" title="Activity date (Asia/Manila)" min="0001-01-01" max="9999-12-31" value="${esc(dateFilter)}" style="width:auto"></div><article id="systemLogsPanel" class="card table-card system-logs-card"><div class="table-scroll" tabindex="0" role="region" aria-label="System logs, scroll for more details"><table class="system-logs-table"><colgroup><col class="log-user-col"><col class="log-role-col"><col class="log-action-col"><col class="log-source-col"><col class="log-status-col"><col class="log-date-col"><col class="log-details-col"></colgroup><thead><tr><th>User</th><th>Role</th><th>Action</th><th>Source</th><th>Status</th><th>Date / Time</th><th>Details</th></tr></thead><tbody>${body}</tbody></table></div></article>`;
}

function supplyDisplayId(id) {
  const value = String(id || "").trim();
  const numeric = /^SUP[\s-]*(\d+)$/i.exec(value);
  return numeric ? "SUP " + numeric[1].replace(/^0+(?=\d)/, "").padStart(3, "0") : value.replace(/-/g, " ");
}
function inventoryStockExportRows(kind = "medicine") {
  const supply = kind === "supply";
  const items = supply ? data.supplies : data.inventory;
  const filter = state.filter || "all";
  const search = String(state.search || "").trim().toLowerCase();
  const matchingStock = filter === "all" ? items : items.filter(item => item && stockStatus(item) === filter);
  return AlphaWorkspaceReports.numberedStockItems(matchingStock, kind).filter(item => {
    const details = supply ? [supplyDisplayId(item.id), item.unit] : [item.generic];
    return [item.displayId, item.id, item.name, item.category, item.supplier, item.location, ...details]
      .join(" ").toLowerCase().includes(search);
  });
}
function inventoryStockExportPayload(format, kind = "medicine") {
  const rows = inventoryStockExportRows(kind);
  return { format, kind, stockFilter: state.filter || "all", rows: rows.map(item => ({
    [kind === "supply" ? "supplyId" : "medicineId"]: item.displayId,
    [kind === "supply" ? "supply" : "medicine"]: String(item.name || ""),
    ...(kind === "medicine" ? { generic: String(item.generic || ""), expiry: String(item.expiry || "") } : {}),
    category: String(item.category || "None"), stock: item.stock, unit: String(item.unit || ""),
    reorder: item.reorder, supplier: String(item.supplier || ""), location: String(item.location || ""),
  })) };
}
function syncInventoryStockExportControls() {
  const busy = state.inventoryStockExportBusy;
  document.querySelectorAll("[data-inventory-stock-export], [data-supply-stock-export]").forEach(button => {
    const kind = button.hasAttribute("data-supply-stock-export") ? "supply" : "medicine";
    const format = button.dataset.inventoryStockExport || button.dataset.supplyStockExport;
    const hasRows = inventoryStockExportRows(kind).length > 0;
    button.disabled = Boolean(busy) || !hasRows;
    button.setAttribute("aria-busy", String(busy === format && state.inventoryStockExportKind === kind));
    button.querySelector("span").textContent = busy === format && state.inventoryStockExportKind === kind ? "Saving..." : format === "xlsx" ? "Export to Excel" : "Export to PDF";
  });
}
async function exportInventoryStock(format, kind = "medicine") {
  const view = kind === "supply" ? "supplies" : "medicine";
  const itemLabel = kind === "supply" ? "supply" : "medicine";
  if (state.screen !== "app" || state.page !== "inventory" || state.inventoryView !== view || (state.subview || "list") !== "list" || !["admin", "staff"].includes(state.role) || !["xlsx", "pdf"].includes(format) || state.inventoryStockExportBusy) return false;
  const owner = state.firebase?.uid, generation = state.syncGeneration || 0;
  if (!owner || !state.firebase?.idToken) { toast(`Sign in with an authorized clinic account before exporting ${itemLabel} stock.`, "error"); return false; }
  const payload = inventoryStockExportPayload(format, kind);
  if (!payload.rows.length) { toast(`No ${kind === "supply" ? "supplies" : "medicines"} to export.`, "error"); return false; }
  if (!window.desktopBridge?.exportInventoryStock) { toast("Restart Alphastar Desktop to load inventory exports.", "error"); return false; }
  const isCurrent = () => state.screen === "app" && state.page === "inventory" && state.inventoryView === view && owner === state.firebase?.uid && generation === (state.syncGeneration || 0) && ["admin", "staff"].includes(state.role);
  const operation = {}; state.inventoryStockExportOperation = operation; state.inventoryStockExportBusy = format; state.inventoryStockExportKind = kind;
  syncInventoryStockExportControls();
  try {
    const result = await window.desktopBridge.exportInventoryStock(payload);
    if (!isCurrent() || result?.canceled) return false;
    if (!result?.ok) throw Error(result?.error || `${cap(itemLabel)} stock could not be exported.`);
    toast(result.dialogOpened ? "Android print options opened. Choose a printer or Save as PDF." : (format === "xlsx" ? "Excel" : "PDF") + " saved: " + result.filename); return true;
  } catch (error) { if (isCurrent()) toast(error.message || `${cap(itemLabel)} stock could not be exported.`, "error"); return false; }
  finally {
    if (state.inventoryStockExportOperation === operation) {
      state.inventoryStockExportBusy = ""; state.inventoryStockExportKind = ""; delete state.inventoryStockExportOperation;
      syncInventoryStockExportControls();
    }
  }
}

function filteredSupplies() {
  return inventoryStockExportRows("supply");
}
function renderSupplyInventory() {
  if (state.subview === "supply_form") return renderSupplyForm();
  if (state.subview === "supply_stock") return renderSupplyStock();
  const rows = filteredSupplies();
  const low = data.supplies.filter(item => stockStatus(item) === "low_stock").length;
  const out = data.supplies.filter(item => stockStatus(item) === "out_of_stock").length;
  const hasStockRows = rows.length > 0;
  const body = rows.length ? rows.map(item => `<tr><td class="supply-id-cell" data-label="Supply ID"><strong title="${esc(supplyDisplayId(item.id))}">${esc(item.displayId)}</strong></td><td class="supply-name-cell" data-label="Supply"><strong title="${esc(item.name)}">${esc(item.name)}</strong></td><td data-label="Category">${esc(item.category || "None")}</td><td data-label="Stock"><strong class="stock-number ${Number(item.stock) === 0 ? "text-danger" : Number(item.stock) <= Number(item.reorder || 0) ? "text-warning" : "text-success"}">${Number(item.stock || 0)}</strong></td><td data-label="Unit">${esc(item.unit || "Not recorded")}</td><td data-label="Reorder">${Number(item.reorder || 0)}</td><td data-label="Supplier"><span class="inventory-supplier-name" title="${esc(item.supplier || "Not recorded")}">${esc(item.supplier || "Not recorded")}</span></td><td data-label="Storage Location"><span class="inventory-location-name" title="${esc(item.location || "Not recorded")}">${esc(item.location || "Not recorded")}</span></td><td class="supply-status-cell" data-label="Status"><div class="supply-status-control">${statusBadge(stockStatus(item))}</div></td><td class="supply-actions-cell" data-label="Actions"><div class="actions"><button type="button" class="btn btn-secondary btn-sm supply-manage-button" data-supply-manage="${esc(item.id)}">Manage</button></div></td></tr>`).join("")
    : `<tr><td colspan="10"><div class="empty"><i class="fa-solid fa-box-open"></i>${data.supplies.length ? "No supplies match your search or stock filter." : "No supplies recorded yet."}</div></td></tr>`;
  const exportActions = ["admin", "staff"].includes(state.role)
    ? '<div class="system-logs-export-actions inventory-stock-export-actions" role="group" aria-label="Export supply inventory">' + [["xlsx", "Excel"], ["pdf", "PDF"]].map(([format, label]) => '<button type="button" class="system-log-export-button" data-supply-stock-export="' + format + '" ' + (state.inventoryStockExportBusy || !hasStockRows ? "disabled" : "") + ' aria-busy="' + (state.inventoryStockExportBusy === format && state.inventoryStockExportKind === "supply") + '"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><path d="M14 2v6h6M12 11v7m-3-3 3 3 3-3"/></svg><span>' + (state.inventoryStockExportBusy === format && state.inventoryStockExportKind === "supply" ? "Saving..." : "Export to " + label) + '</span></button>').join("") + "</div>"
    : "";
  return `<div class="metrics-grid queue-stats inventory-metrics">${queueMetric("fa-boxes-stacked", data.supplies.length, "Total Supplies", "#2563eb")}${queueMetric("fa-circle-check", data.supplies.length - low - out, "In Stock", "#22c55e")}${queueMetric("fa-triangle-exclamation", low, "Low Stock", "#f59e0b")}${queueMetric("fa-circle-xmark", out, "Out of Stock", "#ef4444")}</div><div class="section-head inventory-section-head"><div><h2>Supply Inventory</h2></div><div class="inventory-page-actions">${exportActions}${state.role === "admin" ? '<button type="button" class="btn" data-supply-add><span class="account-add-icon" aria-hidden="true">+</span><span>Add Supply</span></button>' : ""}</div></div><div class="toolbar supply-inventory-toolbar"><div class="search-box"><i class="fa-solid fa-magnifying-glass"></i><input data-search aria-label="Search supply inventory" placeholder="Search supply, category, supplier or location..." value="${esc(state.search)}"></div><select data-filter-select aria-label="Supply stock status"><option value="all">All stock status</option>${["in_stock", "low_stock", "out_of_stock"].map(value => `<option value="${value}" ${state.filter === value ? "selected" : ""}>${cap(value)}</option>`).join("")}</select></div><article class="card table-card supply-table-card"><div class="table-scroll" role="region" aria-label="Supply inventory" tabindex="0"><table class="supply-inventory-table"><thead><tr><th scope="col">Supply ID</th><th scope="col">Supply</th><th scope="col">Category</th><th scope="col">Stock</th><th scope="col">Unit</th><th scope="col">Reorder</th><th scope="col">Supplier</th><th scope="col">Storage Location</th><th scope="col">Status</th><th scope="col">Actions</th></tr></thead><tbody>${body}</tbody></table></div></article>`;
}
function renderSupplyForm() {
  const item = data.supplies.find(row => String(row.id) === String(state.selectedId)) || {};
  const editing = Boolean(item.id);
  if (state.role !== "admin") return '<article class="card"><div class="empty"><i class="fa-solid fa-lock"></i>Only an administrator can add or edit supply details.</div></article>';
  const stockControl = editing
    ? `<div class="supply-current-stock"><span>Current stock</span><strong>${Number(item.stock || 0)} ${esc(item.unit || "units")}</strong><small>Use Add Stock or Remove Stock to update.</small></div>`
    : `<div class="form-group account-floating-field"><input id="supplyStock" name="stock" type="number" min="0" step="1" value="0" required><label for="supplyStock">Starting stock</label></div>`;
  return `<div class="section-head" style="margin-top:0"><div><button type="button" class="clinic-back-button btn btn-secondary btn-sm" data-supply-back><i class="fa-solid fa-arrow-left" aria-hidden="true"></i> Back</button><h2 style="margin-top:15px">${editing ? "Edit Supply" : "Add Supply"}</h2></div></div><form id="supplyForm" class="card"><div class="card-body supply-form-body"><div class="form-row"><div class="form-group account-floating-field"><input id="supplyName" name="name" placeholder=" " maxlength="160" value="${esc(item.name || "")}" required><label for="supplyName">Supply name</label></div><div class="form-group account-floating-field"><input id="supplyCategory" name="category" placeholder=" " maxlength="80" value="${esc(item.category || "")}"><label for="supplyCategory">Category</label></div></div><div class="form-row"><div class="form-group account-floating-field"><input id="supplyUnit" name="unit" placeholder=" " maxlength="40" value="${esc(item.unit || "")}"><label for="supplyUnit">Unit (optional)</label></div><div class="form-group account-floating-field"><input id="supplyReorder" name="reorder" type="number" min="0" step="1" value="${Number(item.reorder || 0)}" required><label for="supplyReorder">Reorder level</label></div>${stockControl}</div><div class="form-row"><div class="form-group account-floating-field"><input id="supplySupplier" name="supplier" placeholder=" " maxlength="160" value="${esc(item.supplier || "")}"><label for="supplySupplier">Supplier</label></div><div class="form-group account-floating-field"><input id="supplyLocation" name="location" placeholder=" " maxlength="160" value="${esc(item.location || "")}"><label for="supplyLocation">Storage location</label></div></div><div class="form-actions"><button type="button" class="btn btn-secondary" data-supply-back>Cancel</button><button type="submit" class="btn" aria-busy="${Boolean(state.supplySaving)}" ${state.supplySaving ? "disabled" : ""}>${state.supplySaving ? "Saving..." : editing ? "Save Changes" : "Add Supply"}</button></div></div></form>`;
}
function returnFromSupplyView() {
  if (!canAccessDesktopPage("inventory") || state.page !== "inventory" || state.inventoryView !== "supplies") return false;
  if (state.supplySaving || state.supplyStockSaving) return toast("Please wait for the supply changes to finish saving.");
  if (state.formDirty) {
    persistVisibleFormDrafts();
    return confirmAction("Discard unsaved changes?", "Your changes have not been saved. Discard them and go back?", "supplyBackDiscard", "yes", "Discard", true);
  }
  const wasForm = state.subview === "supply_form", editing = wasForm && data.supplies.some(item => String(item.id) === String(state.selectedId));
  state.formDirty = false; state.supplyStockSaving = false; delete state.supplyStockRequestId;
  const id = state.selectedId, manage = !wasForm || editing;
  state.subview = "list"; state.selectedId = null;
  renderAtWorkspaceTop();
  return manage ? supplyDetailDialog(id) : true;
}
function renderSupplyManage() {
  const item = data.supplies.find(row => String(row.id) === String(state.selectedId));
  if (!item) return '<article class="card"><div class="empty">Supply record unavailable.</div><button type="button" class="clinic-back-button btn btn-secondary" data-supply-list><i class="fa-solid fa-arrow-left" aria-hidden="true"></i> Back</button></article>';
  return '<div class="inventory-detail-hero"><div><span class="portal-kicker">SUPPLY INVENTORY</span><h3>' + esc(item.name) + '</h3><span class="inventory-detail-reference"><span>Supply ID:</span><strong>' + esc(supplyDisplayId(item.id)) + '</strong></span></div>' + statusBadge(stockStatus(item)) +
    '</div><div class="detail-grid inventory-detail-grid"><div class="inventory-detail-column">' +
    infoBlock("Supply information", [["Supply name", esc(item.name)], ["Category", esc(item.category || "None")], ["Unit", esc(item.unit || "Not recorded")]]) +
    infoBlock("Storage", [["Supplier", esc(item.supplier || "Not recorded")], ["Storage Location", esc(item.location || "Not recorded")]]) +
    '</div>' + infoBlock("Stock", [["Available", Number(item.stock || 0) + ' ' + esc(item.unit || "units")], ["Reorder level", String(Number(item.reorder || 0))], ["Status", cap(stockStatus(item))]]) + '</div>';
}
function supplyDetailDialog(id, { refresh = false } = {}) {
  if (state.screen !== "app" || state.page !== "inventory" || state.inventoryView !== "supplies" || !["admin", "staff", "doctor"].includes(state.role) || state.inventoryDeleteAction) return false;
  const item = data.supplies.find(row => String(row.id) === String(id));
  if (!item) return toast("Supply record unavailable.", "error");
  state.selectedId = String(id); state.subview = "list";
  const content = { title: "Manage Supply", wide: true, className: "inventory-detail-modal supply-detail-modal",
    body: renderSupplyManage(),
    footer: '<div class="inventory-dialog-actions">' + (["admin", "staff"].includes(state.role) ? '<button type="button" class="btn" data-supply-stock="add">Add Stock</button><button type="button" class="btn btn-secondary" data-supply-stock="remove" ' + (Number(item.stock) > 0 ? '' : 'disabled') + '>Remove Stock</button>' : '') +
      (state.role === 'admin' ? '<button type="button" class="btn btn-secondary" data-supply-edit="' + esc(item.id) + '">Edit Supply</button>' : '') +
      (["admin", "doctor"].includes(desktopWorkspaceRole()) ? '<button type="button" class="btn btn-danger" data-supply-delete="' + esc(item.id) + '">Delete Supply</button>' : '') + '</div><button type="button" class="btn btn-secondary" data-close-modal>Close</button>' };
  const existing = refresh && state.supplyDetailView?.id === String(id) ? modalRoot.querySelector('.supply-detail-modal') : null;
  if (existing) { existing.querySelector('.modal-body').innerHTML = content.body; existing.querySelector('.modal-footer').innerHTML = content.footer; }
  else { showModal(content); state.supplyDetailView = { id: String(id), owner: state.firebase?.uid, generation: state.syncGeneration || 0 }; }
  return true;
}
function renderSupplyStock() {
  const item = data.supplies.find(row => String(row.id) === String(state.selectedId));
  if (!item || !["add", "remove"].includes(state.supplyStockMode)) return '<article class="card"><div class="empty">Select a supply record to manage stock.</div><button type="button" class="clinic-back-button btn btn-secondary" data-supply-list><i class="fa-solid fa-arrow-left" aria-hidden="true"></i> Back</button></article>';
  const label = state.supplyStockMode === "add" ? "Add Stock" : "Remove Stock";
  return `<div class="section-head" style="margin-top:0"><div><button type="button" class="clinic-back-button btn btn-secondary btn-sm" data-supply-back><i class="fa-solid fa-arrow-left" aria-hidden="true"></i> Back</button><h2 style="margin-top:15px">${label}</h2></div></div><form id="supplyStockForm" class="card"><div class="card-body supply-stock-body"><h3>${esc(item.name)}</h3><p class="muted">${esc(supplyDisplayId(item.id))} · ${Number(item.stock || 0)} ${esc(item.unit || "units")} available</p><div class="form-group"><label for="supplyStockQuantity">Quantity</label><input id="supplyStockQuantity" name="quantity" type="number" min="1" max="${state.supplyStockMode === "add" ? 9999 : Math.min(9999, Number(item.stock || 0))}" step="1" value="1" required ${state.supplyStockSaving ? "disabled" : ""}></div><div class="form-actions"><button type="button" class="btn btn-secondary" data-supply-back ${state.supplyStockSaving ? "disabled" : ""}>Cancel</button><button type="submit" class="btn" aria-busy="${Boolean(state.supplyStockSaving)}" ${state.supplyStockSaving ? "disabled" : ""}>${state.supplyStockSaving ? "Saving..." : label}</button></div></div></form>`;
}
function inventoryItemIdentity(item) {
  return [item.name, item.unit].map(value => String(value || "").normalize("NFKC").replace(/\s+/g, " ").trim().toLowerCase()).join("\u0000");
}
function duplicateInventoryItem(items, item, exceptId = "") {
  const key = inventoryItemIdentity(item);
  return items.some(row => !row.deleted && !row.deletedAt && String(row.id) !== String(exceptId) && inventoryItemIdentity(row) === key);
}
async function saveSupplyForm(form) {
  if (state.supplySaving) return;
  if (state.role !== "admin") return toast("Only an administrator can add or edit supply details.", "error");
  const values = Object.fromEntries(new FormData(form));
  const editing = (data.supplies || []).some(item => String(item.id) === String(state.selectedId));
  const stock = editing ? undefined : Number(values.stock), reorder = Number(values.reorder);
  if (!editing && (!Number.isSafeInteger(stock) || stock < 0) || !Number.isSafeInteger(reorder) || reorder < 0) return toast("Stock and reorder levels must be whole, non-negative numbers.", "error");
  const owner = state.firebase?.uid, generation = state.syncGeneration || 0;
  if (!owner || !state.firebase?.idToken || !(editing ? window.AlphaFirebase?.saveSupplyItem : window.AlphaFirebase?.createSupplyItem)) return toast("Sign in as an administrator and update the desktop backend before saving supplies.", "error");
  const id = editing ? String(state.selectedId) : (form.dataset.inventoryCreationRequest ||= "supply_" + crypto.randomUUID());
  const patch = { name: String(values.name || "").trim(), category: String(values.category || "").trim(), unit: String(values.unit || "").trim() || "Units", ...(editing ? {} : { stock }), reorder, supplier: String(values.supplier || "").trim(), location: String(values.location || "").trim() };
  if (!patch.name) return toast("Enter a supply name.", "error");
  const previous = editing && data.supplies.find(row => String(row.id) === id);
  if ((!previous || inventoryItemIdentity(previous) !== inventoryItemIdentity(patch)) && duplicateInventoryItem(data.supplies, patch, editing ? id : "")) return toast("This supply already exists. Use Manage to add stock or edit its details.", "error");
  const operation = {};
  const selected = state.selectedId;
  const isCurrent = () => state.supplySaving === operation && owner === state.firebase?.uid && generation === (state.syncGeneration || 0) &&
    state.role === "admin" && state.screen === "app" && state.page === "inventory" && state.inventoryView === "supplies" && state.subview === "supply_form" && selected === state.selectedId && form.isConnected;
  state.supplySaving = operation;
  const restoreControls = showSupplySaveProgress(form);
  try {
    await ensureFirebaseSession();
    if (!isCurrent()) return;
    const result = editing ? await window.AlphaFirebase.saveSupplyItem(state.firebase.idToken, id, patch) : await window.AlphaFirebase.createSupplyItem(state.firebase.idToken, id, patch);
    if (!isCurrent()) return;
    if (result?.ok !== true || !result.item?.id || (editing ? result.item.id !== id : result.requestId !== id || !/^SUP-\d{4,}$/.test(result.item.id))) throw Error("The server did not confirm this supply record. Keep the form open and retry.");
    const savedId = result.item.id, current = data.supplies.find(item => String(item.id) === savedId);
    if (current) Object.assign(current, result.item); else data.supplies.push(result.item);
    state.pendingRemoteData = null; state.liveChangePending = true; save({ sync: false });
    clearFormDraft(form); state.supplySaving = false; state.subview = "list"; state.selectedId = editing ? savedId : null; state.formDirty = false;
    if (!editing) { state.search = ""; state.filter = "all"; }
    toast(editing ? "Supply updated." : "Supply added to inventory."); renderAtWorkspaceTop(); if (editing) supplyDetailDialog(savedId); scheduleRealtimePoll(250);
  } catch (error) { if (isCurrent()) toast(AlphaFirebase.friendlyError(error), "error"); }
  finally {
    if (state.supplySaving === operation) state.supplySaving = false;
    restoreControls();
  }
}
async function submitSupplyStockForm(form) {
  if (state.supplyStockSaving) return;
  const item = data.supplies.find(row => String(row.id) === String(state.selectedId)), mode = state.supplyStockMode;
  const owner = state.firebase?.uid, generation = state.syncGeneration || 0;
  const quantity = Number(new FormData(form).get("quantity"));
  if (!item || !["add", "remove"].includes(mode)) return toast("Supply record unavailable.", "error");
  if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > 9999 || mode === "remove" && quantity > Number(item.stock || 0)) return toast("Enter a whole quantity available in stock.", "error");
  if (!["admin", "staff"].includes(state.role) || !owner || !state.firebase?.idToken || !window.AlphaFirebase?.updateSupplyStock) return toast("Sign in as authorized staff and update the desktop backend before changing supply stock.", "error");
  const requestId = state.supplyStockRequestId ||= "supply_" + Date.now() + "_" + Math.random().toString(36).slice(2);
  const operation = {};
  const isCurrent = () => state.supplyStockSaving === operation && owner === state.firebase?.uid && generation === (state.syncGeneration || 0) &&
    ["admin", "staff"].includes(state.role) && state.screen === "app" && state.page === "inventory" && state.inventoryView === "supplies" && state.subview === "supply_stock" && String(state.selectedId) === String(item.id) && state.supplyStockMode === mode && form.isConnected;
  state.supplyStockSaving = operation;
  const restoreControls = showSupplySaveProgress(form);
  try {
    await ensureFirebaseSession();
    if (!isCurrent()) return;
    const result = await window.AlphaFirebase.updateSupplyStock(state.firebase.idToken, item.id, { requestId, mode, quantity });
    if (!isCurrent()) return;
    Object.assign(item, result.item);
    data.supplyTransactions = [result.transaction, ...(data.supplyTransactions || []).filter(row => row.id !== result.transaction.id)];
    state.pendingRemoteData = null; state.liveChangePending = true; save({ sync: false });
    delete state.supplyStockRequestId; state.supplyStockSaving = false; state.subview = "list"; state.formDirty = false;
    toast("Supply stock updated."); renderAtWorkspaceTop(); supplyDetailDialog(item.id); scheduleRealtimePoll(250);
  } catch (error) { if (isCurrent()) toast(AlphaFirebase.friendlyError(error), "error"); }
  finally {
    if (state.supplyStockSaving === operation) state.supplyStockSaving = false;
    restoreControls();
  }
}

function showSupplySaveProgress(form) {
  const controls = [...form.querySelectorAll("input,button")].map(control => [control, control.disabled]);
  const submit = form.querySelector('button[type="submit"]');
  const label = submit.textContent;
  controls.forEach(([control]) => { control.disabled = true; });
  submit.textContent = "Saving...";
  submit.setAttribute("aria-busy", "true");
  return () => {
    controls.forEach(([control, disabled]) => { if (control.isConnected) control.disabled = disabled; });
    if (submit.isConnected) { submit.textContent = label; submit.setAttribute("aria-busy", "false"); }
  };
}

function renderInventory() {
  if (state.inventoryView === "supplies") return renderSupplyInventory();
  if (state.subview === "form") return renderInventoryForm();
  if (state.subview === "transactions") return renderTransactions();
  const hasStockRows = inventoryStockExportRows().length > 0;
  const low = data.inventory.filter(
    (i) => stockStatus(i) === "low_stock",
  ).length;
  const out = data.inventory.filter((i) => i.stock === 0).length;
  const rows = data.inventory.filter(
    (i) =>
      (state.filter === "all" || stockStatus(i) === state.filter) &&
      [i.name, i.generic, i.id, i.category, i.supplier, i.location].join(" ")
        .toLowerCase()
        .includes(state.search.toLowerCase()),
  );
  return `<div class="metrics-grid queue-stats inventory-metrics">${queueMetric("fa-boxes-stacked", data.inventory.length, "Total Items", "#2563eb")}${queueMetric("fa-circle-check", data.inventory.length - low - out, "In Stock", "#22c55e")}${queueMetric("fa-triangle-exclamation", low, "Low Stock", "#f59e0b")}${queueMetric("fa-circle-xmark", out, "Out of Stock", "#ef4444")}</div><div class="section-head"><div><h2>Medicine Stock</h2></div><div>${state.role === "admin" ? '<button class="btn" data-inventory-add><i class="fa-solid fa-plus"></i> Add Medicine</button> ' : ""}</div></div><div class="toolbar"><div class="search-box"><i class="fa-solid fa-magnifying-glass"></i><input data-search value="${state.search}"></div><select data-filter-select><option value="all">All stock status</option>${["in_stock", "low_stock", "out_of_stock"].map((s) => `<option value="${s}" ${state.filter === s ? "selected" : ""}>${cap(s)}</option>`).join("")}</select></div><article class="card table-card"><div class="table-scroll"><table><thead><tr><th>Med ID</th><th>Medicine</th><th>Category</th><th>Stock</th><th>Unit</th><th>Reorder</th><th>Expiry</th><th>Supplier</th><th>Status</th><th>Actions</th></tr></thead><tbody>${rows.map((i) => `<tr><td><strong>${i.id}</strong></td><td><div class="cell-title"><div class="metric-icon"><i class="fa-solid fa-pills"></i></div><div><strong>${i.name}</strong><small>${i.generic}</small></div></div></td><td>${i.category}</td><td><span class="stock-number ${i.stock === 0 ? "text-danger" : i.stock <= i.reorder ? "text-warning" : "text-success"}">${i.stock}</span></td><td>${i.unit}</td><td>${i.reorder}</td><td class="${new Date(i.expiry) < new Date("2026-10-02") ? "expiry-warn" : ""}">${new Date(i.expiry) < new Date("2026-10-02") ? "⚠ " : ""}${fmtDate(i.expiry, { month: "short", day: "numeric", year: "2-digit" })}</td><td>${i.supplier}</td><td>${statusBadge(stockStatus(i))}</td><td><div class="actions">${inventoryActions(i)}</div></td></tr>`).join("")}</tbody></table></div></article>`;
}
function inventoryActions(i) {
  return `<button type="button" class="btn btn-secondary btn-sm inventory-manage-button" data-inventory-view="${esc(i.id)}" aria-label="Manage ${esc(i.name)}">Manage</button>`;
}
async function saveMedicineForm(form) {
  if (state.medicineSaving) return;
  const owner = state.firebase?.uid, generation = state.syncGeneration || 0;
  if (state.role !== "admin" || !owner || !state.firebase?.idToken) return toast("Sign in as an administrator before saving medicine.", "error");
  const item = data.inventory.find(row => row.id === state.selectedId), patch = Object.fromEntries(new FormData(form));
  if ((!item || inventoryItemIdentity(item) !== inventoryItemIdentity(patch)) && duplicateInventoryItem(data.inventory, patch, item?.id || "")) return toast("This medicine already exists. Use Manage to add stock or edit its details.", "error");
  patch.stock = Number(patch.stock); patch.reorder = Number(patch.reorder);
  if (![patch.stock, patch.reorder].every(value => Number.isSafeInteger(value) && value >= 0)) return toast("Stock and reorder levels must be whole, non-negative numbers.", "error");
  const api = item ? window.AlphaFirebase?.saveMedicineItem : window.AlphaFirebase?.createMedicineItem;
  if (!api) return toast("Update the desktop app and backend before saving medicine. Your form has been kept.", "error");
  const id = item?.id || (form.dataset.inventoryCreationRequest ||= "medicine_" + crypto.randomUUID());
  const operation = { owner, generation }; state.medicineSaving = operation;
  const isCurrent = () => state.screen === "app" && state.page === "inventory" && state.inventoryView === "medicine" && state.subview === "form" && form.isConnected !== false && state.role === "admin" && state.firebase?.uid === owner && generation === (state.syncGeneration || 0) && state.medicineSaving === operation;
  const controls = [...form.querySelectorAll("input,select,button")].map(control => [control, control.disabled]);
  controls.forEach(([control]) => { control.disabled = true; });
  try {
    await ensureFirebaseSession(); if (!isCurrent()) return;
    const result = await api(state.firebase.idToken, id, patch);
    if (!isCurrent()) return;
    if (result?.ok !== true || !result.item?.id || (item ? result.item.id !== id : result.requestId !== id || !/^MED-\d{3,}$/.test(result.item.id))) throw Error("The server did not confirm this medicine record. Keep the form open and retry.");
    const current = data.inventory.find(row => row.id === result.item.id);
    if (current) Object.assign(current, result.item); else data.inventory.push(result.item);
    state.pendingRemoteData = null; state.liveChangePending = true; save({ sync: false }); clearFormDraft(form);
    state.formDirty = false; state.subview = "list"; state.selectedId = null;
    if (!item) { state.search = ""; state.filter = "all"; }
    renderAtWorkspaceTop(); if (item) inventoryDetailDialog(result.item.id); scheduleRealtimePoll(250); toast(item ? "Medicine updated." : "Medicine added to inventory.");
  } catch (error) { if (isCurrent()) toast(AlphaFirebase.friendlyError(error), "error"); }
  finally { if (state.medicineSaving === operation) delete state.medicineSaving; controls.forEach(([control, disabled]) => { if (control.isConnected) control.disabled = disabled; }); }
}
function returnToMedicineManage() {
  if (state.medicineSaving) return toast("Please wait for the medicine changes to finish saving.");
  if (state.screen !== "app" || state.page !== "inventory" || state.inventoryView !== "medicine" || state.subview !== "form" || state.role !== "admin" || !state.selectedId) return false;
  const id = String(state.selectedId);
  if (state.formDirty) {
    persistVisibleFormDrafts();
    return confirmAction("Discard unsaved changes?", "Your changes have not been saved. Discard them and return to Manage Medicine?", "medicineBackDiscard", id, "Discard", true);
  }
  state.formDirty = false;
  state.subview = "list";
  state.selectedId = null;
  renderAtWorkspaceTop();
  if (data.inventory.some(item => String(item.id) === id)) return inventoryDetailDialog(id);
  toast("This medicine is no longer available. The inventory list has been refreshed.", "error");
  return false;
}
function renderInventoryForm() {
  const i = data.inventory.find((x) => x.id === state.selectedId) || {};
  const categories = new Set(["None", "Analgesic", "Antibiotic", "Antihistamine", "Bronchodilator", "Antidiabetic", "Antihypertensive", "Antacid"]);
  const units = new Set(["Tablets", "Capsules", "Pieces", "Bottles", "Ampoules", "Vials"]);
  if (i.category) categories.add(i.category);
  if (i.unit) units.add(i.unit);
  return `<div class="section-head inventory-section-head" style="margin-top:0"><div><button class="clinic-back-button btn btn-secondary btn-sm" data-back-list><i class="fa-solid fa-arrow-left" aria-hidden="true"></i> Back</button><h2 style="margin-top:15px">${i.id ? "Edit Medicine" : "Add Medicine"}</h2></div></div>
    <form id="inventoryForm" class="card"><div class="card-body" style="padding-top:22px">
      ${i.sampleData === true ? '<p class="inventory-sample-note">Demo record: stock and expiry dates are fictional sample values, not physical clinic stock.</p>' : ""}
      <div class="inventory-medicine-fields">
        <div class="form-group account-floating-field"><input id="medicineName" name="name" placeholder=" " value="${esc(i.name || "")}" required><label for="medicineName">Medicine Name</label></div>
        <div class="form-group account-floating-field"><input id="medicineGeneric" name="generic" placeholder=" " maxlength="160" value="${esc(i.generic || "")}"><label for="medicineGeneric">Generic Name (optional)</label></div>
        <div class="form-group account-floating-field"><select id="medicineCategory" name="category">${[...categories].map((x) => `<option value="${esc(x)}"${(i.category || "None") === x ? " selected" : ""}>${esc(x)}</option>`).join("")}</select><label for="medicineCategory">Category</label></div>
        <div class="form-group account-floating-field"><input id="medicineStock" name="stock" type="number" min="0" placeholder=" " value="${esc(i.stock ?? 0)}" required><label for="medicineStock">Current Stock</label></div>
        <div class="form-group account-floating-field"><select id="medicineUnit" name="unit">${[...units].map((x) => `<option value="${esc(x)}"${i.unit === x ? " selected" : ""}>${esc(x)}</option>`).join("")}</select><label for="medicineUnit">Unit</label></div>
        <div class="form-group account-floating-field"><input id="medicineReorder" name="reorder" type="number" min="0" placeholder=" " value="${esc(i.reorder ?? 20)}" required><label for="medicineReorder">Reorder Level</label></div>
        <div class="form-group account-floating-field"><input id="medicineSupplier" name="supplier" placeholder=" " maxlength="160" value="${esc(i.supplier || "")}"><label for="medicineSupplier">Supplier</label></div>
        <div class="form-group account-floating-field"><input id="medicineExpiry" name="expiry" type="date" placeholder=" " value="${esc(i.expiry || "")}"><label for="medicineExpiry">Expiry Date (optional)</label></div>
        <div class="form-group account-floating-field"><input id="medicineLocation" name="location" placeholder=" " maxlength="160" value="${esc(i.location || "")}"><label for="medicineLocation">Storage Location</label></div>
      </div>
      <div class="inventory-form-actions"><button type="button" class="btn btn-secondary" data-back-list>Cancel</button><button class="btn" aria-busy="${Boolean(state.medicineSaving)}" ${state.medicineSaving ? "disabled" : ""}>${state.medicineSaving ? "Saving..." : i.id ? "Save Changes" : "Add Medicine"}</button></div>
    </div></form>`;
}
function renderTransactions() {
  return `<div class="section-head" style="margin-top:0"><div><button class="clinic-back-button btn btn-secondary btn-sm" data-back-list><i class="fa-solid fa-arrow-left"></i> Inventory</button><h2 style="margin-top:15px">Transaction History</h2><p>Complete stock movement audit trail</p></div><button class="btn" data-print><i class="fa-solid fa-print"></i> Print Report</button></div><article class="card table-card"><div class="table-scroll"><table><thead><tr><th>Txn ID</th><th>Medicine</th><th>Type</th><th>Quantity</th><th>Date</th><th>Performed By</th><th>Remarks</th></tr></thead><tbody>${data.transactions.map((t) => `<tr><td><strong>${t.id}</strong></td><td>${t.medicine}</td><td>${statusBadge(t.type === "restock" ? "active" : t.type === "expired" ? "rejected" : "confirmed")}</td><td class="${t.quantity > 0 ? "text-success" : "text-danger"}"><strong>${t.quantity > 0 ? "+" : ""}${t.quantity}</strong></td><td>${t.date}</td><td>${t.by}</td><td>${t.remarks}</td></tr>`).join("")}</tbody></table></div></article>`;
}

function renderAccess() {
  return profileView();
}
function profileView() {
  const profile = activeProfile();
  const photoSource = profilePhotoSource(profile.photo), photoBusy = Boolean(state.profilePhotoOperation && state.profilePhotoOperation.uid === state.firebase?.uid);
  const roleTitle =
    state.role === "admin"
      ? "Administrator"
      : clinicJobTitleForAccountType(clinicAccountTypeLabel(profile));
  const roleCode = profile.accountId || "ID pending";
  const avatar = `<div class="avatar" aria-label="${esc(profile.name || "Account")} ${photoSource ? 'profile photo' : 'initials'}">${photoSource ? `<img class="profile-avatar-image" data-profile-photo data-fallback="${esc(profileInitials(profile.name) || '?')}" src="${photoSource}" alt="${esc(profile.name || 'Account')} profile photo">` : esc(profileInitials(profile.name) || '?')}</div>`;
  return `<div class="profile-layout profile-update-layout">
    <form id="profileForm" class="card" autocomplete="off" data-save-mode="manual" data-profile-owner="${esc(state.firebase?.uid || "")}" data-profile-role="${esc(state.role)}"><div class="card-body">
      <section class="profile-section" data-profile-section="details" aria-labelledby="profileDetailsTitle">
      <div class="profile-inline-identity" aria-label="Signed-in account">${avatar}<h3>${esc(profile.name)}</h3><p class="muted">${esc(roleTitle)} &middot; ${esc(roleCode)}</p><div class="profile-photo-actions"><input id="profilePhotoInput" type="file" accept="image/jpeg,image/png,image/webp" hidden ${photoBusy ? 'disabled' : ''}><button type="button" class="btn btn-secondary btn-sm" data-change-photo aria-controls="profilePhotoInput" aria-busy="${photoBusy}" ${photoBusy ? 'disabled' : ''}><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M9 4h6l2 3h4v13H3V7h4Z"/><circle cx="12" cy="13" r="4"/></svg><span data-profile-photo-button-label>${photoBusy ? state.profilePhotoOperation.label : photoSource ? 'Change Profile Photo' : 'Add Profile Photo'}</span></button>${profile.photo ? `<button type="button" class="btn btn-secondary btn-sm" data-remove-photo ${photoBusy ? 'disabled' : ''}>Remove Photo</button>` : ''}</div><small class="muted profile-photo-help">JPEG, PNG or WebP, up to 8 MB.</small></div>
      <h3 id="profileDetailsTitle" class="profile-section-title">Personal Information</h3>
      <div class="form-row">
        <div class="form-group account-floating-field"><input id="profileName" name="name" placeholder=" " value="${esc(profile.name)}" required><label for="profileName">Full Name</label></div>
        <div class="form-group account-floating-field"><input id="profileEmail" name="email" type="email" placeholder=" " value="${esc(profile.email)}" aria-describedby="profileEmailHelp" readonly required><label for="profileEmail">Email</label><small id="profileEmailHelp" class="muted">The sign-in email stays linked to this registered account.</small></div>
      </div>
      <div class="form-row">
        <div class="form-group account-floating-field"><input id="profileContact" name="contact" type="tel" placeholder=" " value="${esc(profile.contact)}" required><label for="profileContact">Contact</label></div>
        <div class="form-group account-floating-field"><input id="profileAddress" name="address" placeholder=" " value="${esc(profile.address)}" required><label for="profileAddress">Address</label></div>
      </div>
      </section>
      <section class="profile-section" data-profile-section="password" aria-labelledby="profilePasswordTitle">
      <h2 class="account-security-title">Security Settings</h2>
      <h3 id="profilePasswordTitle" class="profile-section-title">Change Password</h3>
      <div class="form-row three">
        <div class="form-group"><div class="input-wrap password-field account-floating-field"><input id="profileCurrentPassword" name="currentPassword" type="password" placeholder=" " autocomplete="off" data-lpignore="true"><label for="profileCurrentPassword">Current Password</label><button class="eye-btn" type="button" data-toggle-password aria-label="Show password" aria-pressed="false"><i class="fa-regular fa-eye" aria-hidden="true"></i></button></div></div>
        <div class="form-group"><div class="input-wrap password-field account-floating-field"><input id="profileNewPassword" name="newPassword" type="password" placeholder=" " minlength="8" autocomplete="off" data-lpignore="true" aria-describedby="profilePasswordRules"><label for="profileNewPassword">New Password</label><button class="eye-btn" type="button" data-toggle-password aria-label="Show password" aria-pressed="false"><i class="fa-regular fa-eye" aria-hidden="true"></i></button></div></div>
        <div class="form-group"><div class="input-wrap password-field account-floating-field"><input id="profileConfirmPassword" name="confirmPassword" type="password" placeholder=" " minlength="8" autocomplete="off" data-lpignore="true"><label for="profileConfirmPassword">Confirm Password</label><button class="eye-btn" type="button" data-toggle-password aria-label="Show password" aria-pressed="false"><i class="fa-regular fa-eye" aria-hidden="true"></i></button></div></div>
      </div>
      <ul id="profilePasswordRules" class="reset-password-rules profile-password-rules" aria-label="New password requirements">${desktopAccountPasswordRules().map(rule => `<li data-profile-password-rule="${rule.id}" aria-label="${esc(rule.label)}: not met"><span class="reset-rule-dot" aria-hidden="true"></span><span>${esc(rule.label)}</span></li>`).join("")}</ul>
      <div class="profile-section-actions profile-confirm-actions"><p class="profile-confirm-status" data-profile-confirm-status aria-live="polite"></p><button class="btn" type="button" data-profile-action="password" aria-label="Confirm password change" aria-pressed="false"><i class="fa-solid fa-check" aria-hidden="true"></i> Confirm</button></div>
      </section>
      <section class="profile-section" data-profile-section="pin" aria-labelledby="profilePinTitle">
      <h3 id="profilePinTitle" class="profile-section-title">Account PIN</h3>
      <div class="form-row three">
        <div class="form-group"><div class="input-wrap password-field account-floating-field"><input id="profileCurrentPin" name="currentPin" type="password" inputmode="numeric" pattern="[0-9]{6}" minlength="6" maxlength="6" autocomplete="off" placeholder=" "><label for="profileCurrentPin">Current PIN</label><button class="eye-btn" type="button" data-toggle-password data-toggle-label="PIN" aria-label="Show PIN" aria-pressed="false">${desktopResetIcon("eye")}</button></div></div>
        <div class="form-group"><div class="input-wrap password-field account-floating-field"><input id="profilePin" name="pin" type="password" inputmode="numeric" pattern="[0-9]{6}" minlength="6" maxlength="6" autocomplete="off" placeholder=" "><label for="profilePin">Create PIN</label><button class="eye-btn" type="button" data-toggle-password data-toggle-label="PIN" aria-label="Show PIN" aria-pressed="false">${desktopResetIcon("eye")}</button></div></div>
        <div class="form-group"><div class="input-wrap password-field account-floating-field"><input id="profileConfirmPin" name="confirmPin" type="password" inputmode="numeric" pattern="[0-9]{6}" minlength="6" maxlength="6" autocomplete="off" placeholder=" "><label for="profileConfirmPin">Confirm PIN</label><button class="eye-btn" type="button" data-toggle-password data-toggle-label="PIN" aria-label="Show PIN" aria-pressed="false">${desktopResetIcon("eye")}</button></div></div>
      </div>
      <div class="profile-section-actions profile-confirm-actions"><p class="profile-confirm-status" data-profile-confirm-status aria-live="polite"></p><button class="btn" type="button" data-profile-action="pin" aria-label="Confirm account PIN" aria-pressed="false"><i class="fa-solid fa-check" aria-hidden="true"></i> Confirm</button></div>
      </section>
      <div class="form-actions profile-save-actions"><button class="btn btn-secondary" type="button" data-profile-cancel>Cancel</button><button class="btn" type="submit" formnovalidate disabled aria-disabled="true" data-profile-save><i class="fa-solid fa-floppy-disk" aria-hidden="true"></i> Save Changes</button></div>
    </div></form></div>`;
}

function initPage() {
  mountHumanChat();
  if (state.page === "dashboard") initDashboardMonthlyScroll();
  if (document.querySelector("#serviceSlotScheduleForm")) {
    const editor = bookingScheduleState();
    if (!editor.loadedKey && !editor.loading && !editor.error) void loadBookingSchedule();
  }
  if (state.page === "access") updateClock();
  if (state.page === "queue") {
    document.querySelectorAll(".queue-table").forEach((table) => {
      [...table.querySelectorAll("thead th")]
        .find((heading) => heading.textContent.includes("Room / Department"))
        ?.replaceChildren("Room");
    });
  }
  restoreVisibleFormDrafts();
}
window.addEventListener("resize", initDashboardMonthlyScroll);

function destroyDashboardCharts() {
  Object.values(state.chartMap || {}).forEach((chart) => chart?.destroy?.());
  state.chartMap = {};
  state.charts = [];
}

function updateClock() {
  refreshBookingScheduleIfNeeded();
  const now = new Date();
  const value = now.toLocaleTimeString("en-PH", {
    hour: "2-digit",
    hour12: true,
    minute: "2-digit",
    second: "2-digit",
  });
  const showTopbarDateTime = false;
  const topbarDateTime = document.querySelector(".topbar-datetime");
  if (topbarDateTime) topbarDateTime.hidden = !showTopbarDateTime;
  const top = document.querySelector("#liveClock");
  if (top) top.textContent = showTopbarDateTime ? `TIME: ${value}` : "";
  const topDate = document.querySelector("#liveDate");
  if (topDate) {
    topDate.textContent = showTopbarDateTime
      ? `DATE: ${compactDateLabel(now)}`
      : "";
  }
  const tvClock = document.querySelector("#tvClock");
  if (tvClock) tvClock.textContent = `TIME: ${now.toLocaleTimeString("en-PH", { hour: "2-digit", hour12: true, minute: "2-digit", second: "2-digit", timeZone: "Asia/Manila" })}`;
  if (!tvClock && state.screen === "app" && state.firebase?.uid) tvQueueDisplayModel();
  if (tvClock) updateTvQueuePages();
  const tvDate = document.querySelector("#tvDate");
  if (tvDate) {
    const dateValue = now.toLocaleDateString("en-PH", {
      month: "short",
      day: "numeric",
      year: "numeric",
      timeZone: "Asia/Manila",
    });
    const weekdayValue = now.toLocaleDateString("en-PH", {
      weekday: "long",
      timeZone: "Asia/Manila",
    });
    tvDate.textContent = `DATE: ${dateValue} - ${weekdayValue}`;
  }
  const big = document.querySelector("#bigClock");
  if (big) big.textContent = value;
  const date = document.querySelector("#bigDate");
  if (date)
    date.textContent = now.toLocaleDateString("en-PH", {
      weekday: "long",
      month: "long",
      day: "numeric",
      year: "numeric",
    });
}
setInterval(updateClock, 1000);
setInterval(() => {
  document.querySelectorAll("time[data-notification-timestamp]").forEach((node) => {
    const notice = { createdAt: Number(node.dataset.notificationTimestamp) };
    node.textContent = node.hasAttribute("data-notification-relative")
      ? notificationRelativeTimeLabel(notice)
      : notificationTimeLabel(notice);
    node.title = notificationTimeLabel(notice);
  });
}, 15000);
function guardDesktopActivity(event) {
  // Also block synthetic events aimed at the retained, inert workspace.
  if (state.screen === "pin-lock" && !event.target.closest?.("#desktopPinLockRoot")) {
    event.preventDefault(); event.stopImmediatePropagation(); return;
  }
  if (state.screen !== "app" || !desktopIdleGuard.active) return;
  if (!desktopIdleGuard.check()) {
    event.preventDefault(); event.stopImmediatePropagation(); return;
  }
  if (event.isTrusted && !document.hidden) desktopIdleGuard.touch(state.firebase?.uid);
}
for (const name of ["pointerdown", "keydown", "input", "wheel", "click", "submit"]) {
  document.addEventListener(name, guardDesktopActivity, { capture: true, passive: false });
}
window.addEventListener("focus", () => {
  if (desktopIdleGuard.active) desktopIdleGuard.check();
  if (state.screen === "password-reset") updateDesktopPasswordResetCountdown();
});
document.addEventListener("visibilitychange", () => {
  if (desktopIdleGuard.active) desktopIdleGuard.check();
  if (state.screen === "password-reset") updateDesktopPasswordResetCountdown();
  if (state.screen !== "app" || !state.firebase?.idToken) return;
  scheduleRealtimePoll(document.hidden ? REALTIME_SYNC_HIDDEN_MS : 500);
});
document.addEventListener("focusout", () => {
  if (state.screen === "app" && state.pendingRemoteData) setTimeout(() => applyPendingRemoteData(), 0);
});
window.addEventListener("online", () => {
  if (state.screen !== "app" || !state.firebase?.idToken) return;
  AlphaFirebase.invalidateClinicData?.();
  startRealtimeSync();
  if (state.localChangesPending) void syncFirebaseData();
});
window.addEventListener("offline", () => {
  if (state.screen !== "app") return;
  stopRealtimeSync();
  setSyncStatus("offline", "Offline - showing cached data");
});
window.addEventListener("beforeunload", persistVisibleFormDrafts);

function showTvDisplayLegacy() {
  const serving =
    data.queue.find((q) => q.status === "in_consultation") || data.queue[0];
  const next =
    data.queue.find((q) => q.status === "called") ||
    data.queue.find((q) => q.status === "waiting");
  const waiting = data.queue.filter((q) => q.status === "waiting").slice(0, 7);
  app.insertAdjacentHTML(
    "beforeend",
    `<section class="tv-display"><header class="tv-top"><div class="tv-brand"><div class="logo-mini"><i class="fa-solid fa-shield-heart"></i></div> ALPHA STAR CLINIC</div><div><time id="tvClock" class="live-clock" style="color:white"></time> &nbsp; <button class="btn btn-secondary btn-sm" data-exit-tv>Exit Display</button></div></header><div class="tv-grid"><article class="tv-panel"><div class="tv-label">NOW SERVING</div><div class="serving-circle">${serving.queueNo}</div><div class="serving-name"><h2>${serving.patientName}</h2><p>${serving.doctor}</p>${statusBadge("in_consultation")}</div></article><article class="tv-panel"><div class="tv-label">NEXT CALLED</div><div class="tv-next"><span>PLEASE GET READY</span><strong>${next?.queueNo || "—"}</strong><small>${next?.patientName || "No patient waiting"}</small></div><div class="tv-stats">${[
      ["Waiting", queueCount("waiting")],
      ["Completed", queueCount("completed")],
      ["Called", queueCount("called")],
      ["In Consult", queueCount("in_consultation")],
    ]
      .map(
        ([l, v]) =>
          `<div class="tv-stat"><strong>${v}</strong><span>${l}</span></div>`,
      )
      .join(
        "",
      )}</div><p style="margin:28px 0 0;text-align:center;color:#7eecb2"><i class="pulse" style="display:inline-block"></i>&nbsp; Queue is updating live</p></article><article class="tv-panel"><div class="tv-label">PATIENTS WAITING</div><div class="waiting-list">${waiting.map((q, i) => `<div class="waiting-item"><span class="mini-number">${i + 1}</span><div style="flex:1"><strong>${q.queueNo} · ${q.patientName}</strong><small style="display:block;color:#9db4ce">${q.doctor}</small></div>${statusBadge("waiting")}</div>`).join("")}</div></article></div><footer class="tv-ticker"><i class="fa-solid fa-bullhorn text-warning"></i> Please keep your queue number visible and proceed to the consultation room when called.</footer></section>`,
  );
}

function filteredPatientAccounts(now = Date.now()) {
  const inactiveAfterMs = 7 * 24 * 60 * 60 * 1000;
  const directoryStatus = (patient) => {
    if (patient.accessStatus === "disabled" || patient.status === "disabled") return "disabled";
    const lastActivity = new Date(patient.lastActivityAt || "").getTime();
    return Number.isFinite(lastActivity) && now - lastActivity >= inactiveAfterMs
      ? "inactive"
      : "active";
  };
  return data.patients
    .filter(patient => !patient.clinicRecordId)
    .map((patient) => ({ ...patient, directoryStatus: directoryStatus(patient) }))
    .filter(
      (patient) =>
        ((state.filter || "all") === "all" || patient.directoryStatus === state.filter) &&
        `${patient.name} ${patient.id} ${patient.email || ""} ${patient.contact || ""} ${patient.directoryStatus}`
          .toLowerCase()
          .includes(String(state.search || "").trim().toLowerCase()),
    ).sort((left, right) => String(left.name || "").trim().localeCompare(String(right.name || "").trim(), "en", { sensitivity: "base", numeric: true }));
}
function patientAccountsExportPayload(format) {
  return { format, filters: { search: String(state.search || "").trim(), status: state.filter || "all" },
    rows: filteredPatientAccounts().map(patient => ({
      patientId: String(patient.id || ""), fullName: String(patient.name || ""), email: String(patient.email || ""), contact: String(patient.contact || ""),
      lastActivityAt: patient.lastActivityAt && Number.isFinite(new Date(patient.lastActivityAt).getTime()) ? new Date(patient.lastActivityAt).toISOString() : "",
      status: patient.directoryStatus,
    })) };
}
function syncPatientAccountsExportControls() {
  const busy = state.patientAccountsExportBusy, allowed = state.role === "admin" && filteredPatientAccounts().length > 0;
  document.querySelectorAll("[data-patient-accounts-export]").forEach(button => {
    const format = button.dataset.patientAccountsExport;
    button.disabled = Boolean(busy) || !allowed;
    button.setAttribute("aria-busy", String(busy === format));
    button.querySelector("span").textContent = busy === format ? "Saving..." : format === "xlsx" ? "Export to Excel" : "Export to PDF";
  });
}
async function exportPatientAccounts(format) {
  if (state.screen !== "app" || state.page !== "patients" || state.role !== "admin" || !["xlsx", "pdf"].includes(format) || state.patientAccountsExportBusy) return false;
  const owner = state.firebase?.uid, generation = state.syncGeneration || 0;
  if (!owner || !state.firebase?.idToken) { toast("Sign in as an administrator before exporting patient accounts.", "error"); return false; }
  const payload = patientAccountsExportPayload(format);
  if (!payload.rows.length) { toast("No matching patient accounts to export.", "error"); return false; }
  if (!window.desktopBridge?.exportPatientAccounts) { toast("Restart Alphastar Desktop to load patient account exports.", "error"); return false; }
  const isCurrent = () => state.screen === "app" && owner === state.firebase?.uid && generation === (state.syncGeneration || 0) && state.role === "admin";
  const operation = {}; state.patientAccountsExportOperation = operation; state.patientAccountsExportBusy = format;
  syncPatientAccountsExportControls();
  try {
    const result = await window.desktopBridge.exportPatientAccounts(payload);
    if (!isCurrent() || result?.canceled) return false;
    if (!result?.ok) throw Error(result?.error || "Patient accounts could not be saved.");
    toast(result.dialogOpened ? "Android print options opened. Choose a printer or Save as PDF." : (format === "xlsx" ? "Excel" : "PDF") + " saved: " + result.filename); return true;
  } catch (error) { if (isCurrent()) toast(error.message || "Patient accounts could not be saved.", "error"); return false; }
  finally {
    if (state.patientAccountsExportOperation === operation) { state.patientAccountsExportBusy = ""; delete state.patientAccountsExportOperation; syncPatientAccountsExportControls(); }
  }
}
function renderPatients() {
  const rows = filteredPatientAccounts();
  const totalMobileAccounts = data.patients.filter(patient => !patient.clinicRecordId).length;
  const accountSummary = `<div class="metrics-grid mobile-account-stats" role="group" aria-label="Mobile account summary"><article class="card queue-stat">
    <div class="metric-icon" style="--metric:#0f9f8f;--metric-soft:#0f9f8f15"><svg viewBox="0 0 24 24" width="39" height="39" fill="currentColor" aria-hidden="true" focusable="false"><circle cx="12" cy="7" r="3"/><circle cx="4.5" cy="5.5" r="2.5"/><circle cx="19.5" cy="5.5" r="2.5"/><path d="M5 20v-2a7 7 0 0 1 14 0v2H5ZM0 14v-1a5 5 0 0 1 7.5-4.33 9 9 0 0 0-3.1 5.33H0Zm24 0h-4.4a9 9 0 0 0-3.1-5.33A5 5 0 0 1 24 13v1Z"/></svg></div>
    <div><strong class="metric-value">${totalMobileAccounts}</strong><span class="metric-label">Mobile Accounts</span></div>
  </article></div>`;
  const exportActions = state.role === "admin" ? '<div class="system-logs-export-actions patient-accounts-export-actions" role="group" aria-label="Export filtered patient accounts">' + [["xlsx", "Excel"], ["pdf", "PDF"]].map(([format, label]) => '<button type="button" class="system-log-export-button" data-patient-accounts-export="' + format + '" ' + (state.patientAccountsExportBusy || !rows.length ? "disabled" : "") + ' aria-busy="' + (state.patientAccountsExportBusy === format) + '"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><path d="M14 2v6h6M12 11v7m-3-3 3 3 3-3"/></svg><span>' + (state.patientAccountsExportBusy === format ? "Saving..." : "Export to " + label) + '</span></button>').join("") + '</div>' : "";
  const body = rows.length
    ? rows
        .map(
          (patient, rowIndex) => {
            const activityDate = new Date(patient.lastActivityAt || "");
            const activityLabel = Number.isFinite(activityDate.getTime()) ? new Intl.DateTimeFormat("en-PH", { timeZone: "Asia/Manila", month: "short", day: "numeric", year: "numeric" }).format(activityDate) : "Not recorded";
            return `<tr data-patient-account="${esc(patient.userId)}"><td class="record-row-number" data-label="No.">${rowIndex + 1}</td><td><strong>${esc(patient.id)}</strong></td><td><div class="cell-title"><div class="avatar small">${initials(patient.name)}</div><strong>${esc(patient.name)}</strong></div></td><td>${esc(patient.email)}</td><td>${esc(patient.contact)}</td><td>${esc(activityLabel)}</td><td>${statusBadge(patient.directoryStatus)}</td></tr>`;
          },
        )
        .join("")
    : '<tr><td colspan="7"><div class="empty"><i class="fa-regular fa-folder-open"></i>No patient accounts yet.</div></td></tr>';

  return `<div class="mobile-accounts-summary-row">${accountSummary}${exportActions}</div><div class="toolbar patient-accounts-toolbar"><div class="search-box"><i class="fa-solid fa-magnifying-glass"></i><input data-search aria-label="Search patient accounts" placeholder="Search by patient ID, name, email or contact..." value="${esc(state.search)}"></div><select data-filter-select aria-label="Mobile account status">${["all", "active", "inactive", "disabled"].map((x) => `<option value="${x}" ${state.filter === x ? "selected" : ""}>${x === "all" ? "All statuses" : cap(x)}</option>`).join("")}</select></div><article class="card table-card"><div class="table-scroll patients-scroll" tabindex="0" role="region" aria-label="Patient accounts, scroll to see more patients"><table class="patient-accounts-table"><thead><tr><th scope="col" class="record-row-number">No.</th><th>Patient ID</th><th>Full Name</th><th>Email</th><th>Contact</th><th>Last Mobile Activity</th><th>Status</th></tr></thead><tbody>${body}</tbody></table></div></article>`;
}

function renderInventory() {
  if (state.inventoryView === "supplies") return renderSupplyInventory();
  if (state.subview === "form") return renderInventoryForm();
  if (state.subview === "transactions") return renderTransactions();
  const low = data.inventory.filter(
    (i) => stockStatus(i) === "low_stock",
  ).length;
  const out = data.inventory.filter((i) => stockStatus(i) === "out_of_stock").length;
  const rows = inventoryStockExportRows();
  const hasStockRows = rows.length > 0;
  const body = rows.length
    ? rows
        .map(
          (i) =>
            `<tr><td class="inventory-id-cell" data-label="Medicine ID"><strong title="${esc(i.id)}">${esc(i.displayId)}</strong></td><td class="inventory-medicine-cell" data-label="Medicine"><div class="cell-title inventory-medicine-name"><div><strong title="${esc(i.name)}">${esc(i.name)}</strong><small title="${esc(i.generic)}">${esc(i.generic)}</small></div></div></td><td data-label="Category">${esc(i.category || "None")}</td><td data-label="Stock"><span class="stock-number ${i.stock === 0 ? "text-danger" : i.stock <= i.reorder ? "text-warning" : "text-success"}">${i.stock}</span></td><td data-label="Unit">${esc(i.unit)}</td><td data-label="Reorder">${i.reorder}</td><td data-label="Expiry">${fmtDate(i.expiry, { month: "short", day: "numeric", year: "2-digit" })}</td><td class="inventory-supplier-cell" data-label="Supplier"><span class="inventory-supplier-name" title="${esc(i.supplier || "Not recorded")}">${esc(i.supplier || "Not recorded")}</span></td><td class="inventory-location-cell" data-label="Storage Location"><span class="inventory-location-name" title="${esc(i.location || "Not recorded")}">${esc(i.location || "Not recorded")}</span></td><td class="inventory-status-cell" data-label="Status">${statusBadge(stockStatus(i))}</td><td class="inventory-actions-cell" data-label="Actions"><div class="actions">${inventoryActions(i)}</div></td></tr>`,
        )
        .join("")
    : `<tr class="inventory-empty-row"><td colspan="11"><div class="empty"><i class="fa-solid fa-box-open"></i>${data.inventory.length ? "No medicines match your search or stock filter." : state.role === "admin" ? "No medicines yet. Use Add Medicine to start inventory." : "No medicines recorded."}</div></td></tr>`;

  const exportActions = ["admin", "staff"].includes(state.role)
    ? '<div class="system-logs-export-actions inventory-stock-export-actions" role="group" aria-label="Export medicine inventory">' + [["xlsx", "Excel"], ["pdf", "PDF"]].map(([format, label]) => '<button type="button" class="system-log-export-button" data-inventory-stock-export="' + format + '" ' + (state.inventoryStockExportBusy || !hasStockRows ? "disabled" : "") + ' aria-busy="' + (state.inventoryStockExportBusy === format && state.inventoryStockExportKind === "medicine") + '"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><path d="M14 2v6h6M12 11v7m-3-3 3 3 3-3"/></svg><span>' + (state.inventoryStockExportBusy === format && state.inventoryStockExportKind === "medicine" ? "Saving..." : "Export to " + label) + '</span></button>').join("") + "</div>"
    : "";
  return `<div class="metrics-grid queue-stats inventory-metrics">${queueMetric("fa-boxes-stacked", data.inventory.length, "Total Items", "#2563eb")}${queueMetric("fa-circle-check", data.inventory.length - low - out, "In Stock", "#22c55e")}${queueMetric("fa-triangle-exclamation", low, "Low Stock", "#f59e0b")}${queueMetric("fa-circle-xmark", out, "Out of Stock", "#ef4444")}</div><div class="section-head inventory-section-head"><div><h2>Medicine Stock</h2></div><div class="inventory-page-actions">${exportActions}${state.role === "admin" ? '<button type="button" class="btn" data-inventory-add><span class="account-add-icon" aria-hidden="true">+</span><span>Add Medicine</span></button>' : ""}</div></div><div class="toolbar"><div class="search-box"><i class="fa-solid fa-magnifying-glass"></i><input data-search aria-label="Search medicine inventory" placeholder="Search medicine ID, name, supplier or location..." value="${esc(state.search)}"></div><select data-filter-select aria-label="Stock status"><option value="all">All stock status</option>${["in_stock", "low_stock", "out_of_stock"].map((s) => `<option value="${s}" ${state.filter === s ? "selected" : ""}>${cap(s)}</option>`).join("")}</select></div><article class="card table-card inventory-table-card"><div class="table-scroll" role="region" aria-label="Medicine inventory" tabindex="0"><table class="inventory-table"><thead><tr><th scope="col">Medicine ID</th><th scope="col">Medicine</th><th scope="col">Category</th><th scope="col">Stock</th><th scope="col">Unit</th><th scope="col">Reorder</th><th scope="col">Expiry</th><th scope="col">Supplier</th><th scope="col">Storage Location</th><th scope="col">Status</th><th scope="col">Actions</th></tr></thead><tbody>${body}</tbody></table></div></article>`;
}

function renderTransactions() {
  const body = data.transactions.length
    ? data.transactions
        .map(
          (t) =>
            `<tr><td><strong>${t.id}</strong></td><td>${esc(t.medicine || t.medicineName || "")}</td><td>${statusBadge(t.type === "restock" ? "active" : t.type === "expired" ? "rejected" : "confirmed")}</td><td class="${t.quantity > 0 ? "text-success" : "text-danger"}"><strong>${t.quantity > 0 ? "+" : ""}${t.quantity}</strong></td><td>${esc(t.date || t.createdAt || "")}</td><td>${esc(t.by || t.performedBy || "")}</td><td>${esc(t.remarks || "")}</td></tr>`,
        )
        .join("")
    : '<tr><td colspan="7"><div class="empty"><i class="fa-regular fa-clock"></i>No inventory transactions yet.</div></td></tr>';

  return `<div class="section-head" style="margin-top:0"><div><button class="clinic-back-button btn btn-secondary btn-sm" data-back-list><i class="fa-solid fa-arrow-left"></i> Inventory</button><h2 style="margin-top:15px">Transaction History</h2><p>Complete stock movement audit trail</p></div><button class="btn" data-print><i class="fa-solid fa-print"></i> Print Report</button></div><article class="card table-card"><div class="table-scroll"><table><thead><tr><th>Txn ID</th><th>Medicine</th><th>Type</th><th>Quantity</th><th>Date</th><th>Performed By</th><th>Remarks</th></tr></thead><tbody>${body}</tbody></table></div></article>`;
}

function showTvDisplayLegacyEscaped() {
  const serving = data.queue.find((q) => q.status === "in_consultation") || {
    queueNo: "—",
    patientName: "No patient serving",
    doctor: "Queue is clear",
  };
  const next =
    data.queue.find((q) => q.status === "called") ||
    data.queue.find((q) => q.status === "waiting");
  const waiting = data.queue.filter((q) => q.status === "waiting").slice(0, 7);
  app.insertAdjacentHTML(
    "beforeend",
    `<section class="tv-display"><header class="tv-top"><div class="tv-brand"><div class="logo-mini"><i class="fa-solid fa-shield-heart"></i></div> ALPHA STAR CLINIC</div><div><time id="tvClock" class="live-clock" style="color:white"></time> &nbsp; <button class="btn btn-secondary btn-sm" data-exit-tv>Exit Display</button></div></header><div class="tv-grid"><article class="tv-panel"><div class="tv-label">NOW SERVING</div><div class="serving-circle">${serving.queueNo}</div><div class="serving-name"><h2>${esc(serving.patientName)}</h2><p>${esc(serving.doctor)}</p>${statusBadge(serving.queueNo === "—" ? "waiting" : "in_consultation")}</div></article><article class="tv-panel"><div class="tv-label">NEXT CALLED</div><div class="tv-next"><span>PLEASE GET READY</span><strong>${next?.queueNo || "—"}</strong><small>${next?.patientName || "No patient waiting"}</small></div><div class="tv-stats">${[["Waiting", queueCount("waiting")], ["Completed", queueCount("completed")], ["Called", queueCount("called")], ["In Consult", queueCount("in_consultation")]].map(([label, value]) => `<div class="tv-stat"><strong>${value}</strong><span>${label}</span></div>`).join("")}</div><p style="margin:28px 0 0;text-align:center;color:#7eecb2"><i class="pulse" style="display:inline-block"></i>&nbsp; Queue is updating live</p></article><article class="tv-panel"><div class="tv-label">PATIENTS WAITING</div><div class="waiting-list">${waiting.length ? waiting.map((q, i) => `<div class="waiting-item"><span class="mini-number">${i + 1}</span><div style="flex:1"><strong>${q.queueNo} · ${esc(q.patientName)}</strong><small style="display:block;color:#9db4ce">${esc(q.doctor)}</small></div>${statusBadge("waiting")}</div>`).join("") : '<div class="empty" style="color:#9db4ce"><i class="fa-regular fa-circle-check"></i>No patients waiting.</div>'}</div></article></div><footer class="tv-ticker"><i class="fa-solid fa-bullhorn text-warning"></i> Please keep your queue number visible and proceed to the consultation room when called.</footer></section>`,
  );
}

function renderTvDisplayMarkup() {
  const activeServing = data.queue.find((q) => q.status === "in_consultation");
  const serving = activeServing || {
    queueNo: "—",
    patientName: "No patient serving",
    doctor: "Queue is clear",
  };
  const next =
    data.queue.find((q) => q.status === "called") ||
    data.queue.find((q) => q.status === "waiting");
  const waiting = data.queue.filter((q) => q.status === "waiting").slice(0, 7);
  const stats = [
    ["Waiting", queueCount("waiting")],
    ["Completed", queueCount("completed")],
    ["Called", queueCount("called")],
    ["In Consult", queueCount("in_consultation")],
  ];
  const waitingRows = waiting.length
    ? waiting
        .map(
          (q, i) =>
            `<div class="waiting-item"><span class="mini-number">${i + 1}</span><div class="grow"><strong>${esc(q.queueNo)} · ${esc(q.patientName)}</strong><small>${esc(q.doctor)}</small></div>${statusBadge("waiting")}</div>`,
        )
        .join("")
    : '<div class="empty tv-empty"><i class="fa-regular fa-circle-check"></i>No patients waiting.</div>';

  return `<section class="tv-display" role="dialog" aria-label="Queue TV Display"><header class="tv-top"><div class="tv-brand"><img class="tv-brand-logo" src="${appLogoSrc()}" alt="Alpha Star Laboratory" /><span>Queue Display</span></div><div class="tv-actions"><time id="tvClock" class="tv-clock"></time><button class="btn btn-secondary btn-sm" data-exit-tv><i class="fa-solid fa-xmark"></i> Exit Display</button></div></header><div class="tv-grid"><article class="tv-panel tv-serving-panel"><div class="tv-label">Now Serving</div><div class="serving-circle">${esc(serving.queueNo)}</div><div class="serving-name"><h2>${esc(serving.patientName)}</h2><p>${esc(serving.doctor)}</p>${statusBadge(activeServing ? "in_consultation" : "waiting")}</div></article><article class="tv-panel"><div class="tv-label">Next Patient</div><div class="tv-next"><span>Please get ready</span><strong>${esc(next?.queueNo || "—")}</strong><small>${esc(next?.patientName || "No patient waiting")}</small></div><div class="tv-stats">${stats.map(([label, value]) => `<div class="tv-stat"><strong>${value}</strong><span>${label}</span></div>`).join("")}</div><p class="tv-live-note"><i class="pulse"></i> Queue is updating live</p></article><article class="tv-panel"><div class="tv-label">Patients Waiting</div><div class="waiting-list">${waitingRows}</div></article></div><footer class="tv-ticker"><i class="fa-solid fa-bullhorn text-warning"></i> Please keep your queue number visible and proceed to the consultation room when called.</footer></section>`;
}

function tvQueueGroups(entries = data.queue) {
  // Presentation only: never change queue statuses, order or destination capacity.
  const seen = new Set();
  const current = entries.filter((entry) => {
    if (!entry || entry.deleted || entry.deletedAt || seen.has(entry.id || entry)) return false;
    seen.add(entry.id || entry);
    return true;
  }).sort((left, right) => {
    const leftTime = Date.parse(left.checkedInAt || left.createdAt || ""), rightTime = Date.parse(right.checkedInAt || right.createdAt || "");
    if (Number.isFinite(leftTime) && Number.isFinite(rightTime) && leftTime !== rightTime) return leftTime - rightTime;
    const leftSequence = Number(left.sequence), rightSequence = Number(right.sequence);
    return Number.isFinite(leftSequence) && Number.isFinite(rightSequence) ? leftSequence - rightSequence : 0;
  });
  const called = current.filter(isQueueEntryCalled);
  const waiting = current.filter((entry) => entry.status === "waiting" && !isQueueEntryCalled(entry));
  return { called, waiting };
}

function tvQueueDisplayModel(now = Date.now()) {
  const groups = tvQueueGroups();
  return { called: tvCalledDisplay.select(groups.called, state.firebase?.uid, now), waiting: groups.waiting };
}

function tvQueueTicketMarkup(row, called = false) {
  return `<article class="tv-queue-ticket${called ? " is-called" : ""}" data-tv-queue-id="${esc(row.recordKey || row.id || row.queueNo || "")}"><strong class="tv-ticket-number">${esc(row.queueNo || "\u2014")}</strong><div class="tv-ticket-destination"><strong>${esc(String(row.floor || "").trim() || "Check reception")}</strong><span>${esc(String(row.room || "").trim() || "Check reception")}</span></div></article>`;
}

function syncTvQueueTickets(list, rows, called) {
  if (!rows.length) {
    if (!list.querySelector(".tv-queue-empty")) list.innerHTML = `<div class="tv-queue-empty">${called ? "No called patients" : "No waiting patients"}</div>`;
    return;
  }
  list.querySelector(".tv-queue-empty")?.remove();
  const existing = new Map([...list.children].map(node => [node.dataset.tvQueueId, node]));
  rows.forEach((row, index) => {
    const key = String(row.recordKey || row.id || row.queueNo || ""), markup = tvQueueTicketMarkup(row, called);
    let node = existing.get(key);
    if (!node) {
      const template = document.createElement("template"); template.innerHTML = markup; node = template.content.firstElementChild;
      node.classList.add("tv-ticket-enter"); node.style.setProperty("--tv-entry-delay", `${Math.min(index, 4) * 25}ms`);
    } else if (node.__tvMarkup !== markup) {
      const template = document.createElement("template"); template.innerHTML = markup;
      if (node.innerHTML !== template.content.firstElementChild.innerHTML) node.innerHTML = template.content.firstElementChild.innerHTML;
    }
    node.__tvMarkup = markup; existing.delete(key);
    if (list.children[index] !== node) list.insertBefore(node, list.children[index] || null);
  });
  for (const node of existing.values()) node.remove();
}

function renderTvDisplayMarkup() {
  const groups = tvQueueDisplayModel();
  const panels = [["called", "Called"], ["waiting", "Patients Waiting"]].map(([kind, label]) => {
    const page = AlphaTvQueueDisplay.page(groups[kind], 0);
    return `<section class="tv-panel tv-queue-panel" data-tv-kind="${kind}"><header class="tv-queue-heading"><h2>${label}</h2><span data-tv-total>${page.total}</span><span data-tv-page-indicator></span></header><div class="tv-queue-list" data-tv-page-size="15">${page.rows.map(row => tvQueueTicketMarkup(row, kind === "called")).join("") || `<div class="tv-queue-empty">${kind === "called" ? "No called patients" : "No waiting patients"}</div>`}</div></section>`;
  }).join("");
  const offers = '<div class="tv-offer-frame">' + [1, 2, 3].map((number, index) => `<figure class="tv-offer-slide${index === 0 ? " is-active" : ""}" data-tv-offer="${number}" aria-hidden="${index !== 0}"><img src="./assets/offers/offer${number}.jpg" alt="Alphastar Offer ${number}" /></figure>`).join("") + '</div>';
  return `<section class="tv-display" role="dialog" aria-modal="true" aria-label="Queue TV Display" tabindex="-1"><header class="tv-top"><div class="tv-brand"><img class="tv-brand-logo" src="${appLogoSrc()}" alt="Alpha Star Laboratory" /></div><div class="tv-datetime"><time id="tvClock" class="tv-clock"></time><time id="tvDate" class="tv-date"></time></div><div class="tv-actions"><button type="button" class="btn btn-secondary btn-sm tv-exit-button" data-exit-tv aria-label="Exit TV display" title="Exit TV display"><span aria-hidden="true">&times;</span></button><img class="tv-idle-logo" src="${dashboardLogoSrc()}" alt="" aria-hidden="true" /></div></header><div class="tv-content"><div class="tv-grid tv-queue-grid">${panels}</div><aside class="tv-panel tv-offers" aria-label="Alphastar offers">${offers}</aside></div><footer class="tv-ticker">Wait for your number to be called. Proceed to the floor and room shown.</footer></section>`;
}

function resetTvExitControls() {
  clearTimeout(tvExitHideTimer);
  tvExitHideTimer = null;
  tvExitVisibleUntil = 0;
  const button = document.querySelector(".tv-display [data-exit-tv]");
  if (button) { button.classList.add("is-idle-hidden"); button.tabIndex = -1; button.setAttribute("aria-hidden", "true"); }
}
function updateTvQueuePages(now = Date.now()) {
  const display = document.querySelector(".tv-display");
  if (!display) return;
  const tick = Math.floor(Math.max(0, now - tvQueuePageStartedAt) / 10000);
  const groups = tvQueueDisplayModel(now);
  for (const panel of display.querySelectorAll(".tv-queue-panel")) {
    const kind = panel.dataset.tvKind, list = panel.querySelector(".tv-queue-list"), style = getComputedStyle(list);
    const columns = Math.max(1, style.gridTemplateColumns.split(" ").length), height = parseFloat(style.gridAutoRows), gap = parseFloat(style.rowGap) || 0;
    const capacity = columns * Math.max(1, Math.floor((list.clientHeight + gap) / (height + gap)));
    const page = AlphaTvQueueDisplay.page(groups[kind], tick, capacity);
    list.dataset.tvPageSize = String(page.size);
    syncTvQueueTickets(list, page.rows, kind === "called");
    panel.querySelector("[data-tv-total]").textContent = String(page.total);
    panel.querySelector("[data-tv-page-indicator]").textContent = page.pages > 1 ? `${page.index + 1} / ${page.pages}` : "";
  }
  const offers = [...display.querySelectorAll("[data-tv-offer]")];
  offers.forEach((slide, index) => {
    const active = index === tick % offers.length;
    slide.classList.toggle("is-active", active);
    slide.setAttribute("aria-hidden", String(!active));
  });
}
window.addEventListener("resize", () => updateTvQueuePages());
function syncTvExitControls() {
  clearTimeout(tvExitHideTimer); tvExitHideTimer = null;
  const display = state.screen === "app" && state.tvDisplayOpen ? document.querySelector(".tv-display") : null;
  const button = display?.querySelector("[data-exit-tv]");
  if (!button) { resetTvExitControls(); return; }
  // Keep the existing deadline across queue refreshes; only user activity
  // reveals the X again. Hiding just the button keeps the date/clock steady.
  const remaining = tvExitVisibleUntil - Date.now(), visible = remaining > 0;
  if (!visible && document.activeElement === button) display.focus({ preventScroll: true });
  button.classList.toggle("is-idle-hidden", !visible);
  button.tabIndex = visible ? 0 : -1;
  button.setAttribute("aria-hidden", String(!visible));
  if (visible) tvExitHideTimer = setTimeout(syncTvExitControls, remaining);
}
function revealTvExitControls(event) {
  if (state.screen !== "app" || !state.tvDisplayOpen) return;
  const display = document.querySelector(".tv-display"), button = display?.querySelector("[data-exit-tv]");
  if (!button) return;
  const wasHidden = button.classList.contains("is-idle-hidden");
  tvExitVisibleUntil = Date.now() + TV_EXIT_IDLE_MS;
  syncTvExitControls();
  if (event.type === "keydown" && (wasHidden || !display.contains(document.activeElement) || event.key === "Tab")) {
    // The first key wakes the control, never activates a hidden exit or a
    // workspace field behind the TV overlay. Tab stays on this sole control.
    event.preventDefault(); event.stopPropagation(); button.focus({ preventScroll: true });
  } else if (event.type === "keydown" && document.activeElement === button && ["Enter", " "].includes(event.key)) {
    event.preventDefault(); event.stopPropagation();
    // Holding the wake-up key must not immediately dismiss the TV overlay.
    if (!event.repeat) closeTvDisplay();
  }
}
document.addEventListener("mousemove", revealTvExitControls, { capture: true, passive: true });
document.addEventListener("pointerdown", revealTvExitControls, { capture: true, passive: true });
document.addEventListener("keydown", revealTvExitControls, { capture: true });

function showTvDisplay() {
  if (state.screen !== "app" || !["admin", "staff"].includes(state.role) || desktopWorkspaceRole() === "doctor" || !state.firebase?.uid) return false;
  const owner = state.firebase.uid, key = `${DESKTOP_ACTIVITY_KEY_BASE}:${owner}`;
  if (!state.tvDisplayOpen) {
    // An expired workspace cannot enter TV mode to bypass PIN. Keep the last
    // real staff activity in memory only, so public viewing never renews it.
    if (desktopIdleGuard.active && !desktopIdleGuard.check()) return false;
    tvQueuePageStartedAt = Date.now();
    tvIdleResumeContext = { owner, lastActivity: desktopIdleGuard.active && desktopIdleGuard.owner === owner
      ? desktopIdleGuard.lastActivity : Number(storedValue(key)) };
  }
  desktopIdleGuard.stop();
  // Reload/relaunch in public display mode must still require verification.
  removeStoredValue(key);
  state.tvDisplayOpen = true;
  tvExitVisibleUntil = Date.now() + TV_EXIT_IDLE_MS;
  render();
  updateClock();
  document.querySelector(".tv-display")?.focus({ preventScroll: true });
  return true;
}

function closeTvDisplay() {
  if (state.screen !== "app" || !state.tvDisplayOpen || !state.firebase?.uid) return false;
  const context = tvIdleResumeContext;
  tvIdleResumeContext = null;
  state.tvDisplayOpen = false;
  resetTvExitControls();
  // Check the original deadline before exposing the workspace. Public mouse /
  // keyboard input may reveal X, but cannot clear an already expired session.
  // Capture the launcher so both a short exit and a verified unlock restore it.
  document.querySelector("[data-tv-display]")?.focus({ preventScroll: true });
  const owner = state.firebase.uid;
  if (context?.owner !== owner) lockDesktopWorkspace();
  else if (desktopIdleGuard.start(owner, context.lastActivity)) {
    setAuthenticationValue(`${DESKTOP_ACTIVITY_KEY_BASE}:${owner}`, String(context.lastActivity), state.rememberMe);
  }
  document.querySelector(".tv-display")?.remove();
  return true;
}

window.addEventListener("click", (e) => {
  if (state.profileOpen && !e.target.closest?.(".topbar-profile-wrap")) closeTopbarProfileMenu();
}, true);

document.addEventListener("click", (e) => {
  const pinEntry = e.target.closest?.(".pin-entry");
  if (pinEntry) {
    const input = pinEntry.querySelector("#staffLoginPin");
    if (!input || input.disabled || input.form?.inert) return;
    input.focus();
    if (e.detail > 0 || e.target.hasAttribute?.("data-pin-slot")) {
      const slots = [...pinEntry.querySelectorAll(".pin-slot")];
      const index = slots.reduce((nearest, slot, index) => {
        const box = slot.getBoundingClientRect(), previous = slots[nearest].getBoundingClientRect();
        return Math.abs(e.clientX - box.left - box.width / 2) < Math.abs(e.clientX - previous.left - previous.width / 2) ? index : nearest;
      }, 0);
      const offset = Math.min(index, input.value.length);
      input.setSelectionRange(offset, Math.min(offset + 1, input.value.length));
    }
    syncDesktopPinSlots(input);
    return;
  }
  const pinButton = e.target.closest?.("[data-pin-help], [data-pin-logout], [data-pin-logout-cancel], [data-pin-logout-confirm]");
  if (pinButton && desktopPinAction(pinButton)) return;
  if (e.target.matches(".inventory-stock-layer")) return cancelInventoryStockAction();
  if (e.target.matches(".appointment-contact-layer")) return closeAppointmentContact();
  if (e.target.matches(".appointment-action-layer")) return cancelHomeAppointmentAction();
  if (e.target.matches(".queue-action-layer")) return cancelQueueActionConfirmation();
  if (e.target.matches("[data-modal-backdrop]")) return closeModal();

  const t = e.target.closest(
    "button,[data-nav],[data-close-modal],[data-confirm],[data-return-login],[data-password-reset-login],[data-profile],[data-profile-toggle],[data-theme-toggle],[data-sidebar-close],[data-exit-tv]",
  );
  if (!t) return;
  const loading = globalThis.AlphaDesktopLoading;
  return loading ? loading.run(t, () => handleDesktopControl(e, t)) : handleDesktopControl(e, t);
});

function handleDesktopControl(e, t) {
  if (state.profileOpen && t.closest?.(".profile-menu")) closeTopbarProfileMenu(true);
  if (t.matches("[data-inventory-stock-cancel]")) return cancelInventoryStockAction();
  if (t.matches("[data-supply-add]")) {
    if (state.role !== "admin") return toast("Only an administrator can add supplies.", "error");
    state.selectedId = null; state.subview = "supply_form"; state.formDirty = false;
    clearFormDraft({ id: "supplyForm" });
    return renderAtWorkspaceTop();
  }
  if (t.dataset.supplyManage) {
    if (!data.supplies.some(item => String(item.id) === t.dataset.supplyManage)) return toast("Supply record unavailable.", "error");
    state.formDirty = false;
    return supplyDetailDialog(t.dataset.supplyManage);
  }
  if (t.dataset.supplyEdit) {
    if (state.role !== "admin") return toast("Only an administrator can edit supply details.", "error");
    closeModal();
    state.selectedId = t.dataset.supplyEdit; state.subview = "supply_form"; state.formDirty = false;
    return renderAtWorkspaceTop();
  }
  if (t.dataset.supplyStock) {
    const item = data.supplies.find(row => String(row.id) === String(state.selectedId));
    if (!item || !["add", "remove"].includes(t.dataset.supplyStock)) return toast("Supply record unavailable.", "error");
    if (!new Set(["admin", "staff"]).has(state.role)) return toast("This stock action is not available for your account.", "error");
    if (t.dataset.supplyStock === "remove" && Number(item.stock) < 1) return toast("This supply is out of stock.", "error");
    closeModal();
    state.supplyStockMode = t.dataset.supplyStock; state.supplyStockSaving = false; delete state.supplyStockRequestId;
    state.subview = "supply_stock"; state.formDirty = false;
    return renderAtWorkspaceTop();
  }
  if (t.dataset.supplyDelete) return confirmInventoryDeletion("supply", t.dataset.supplyDelete);
  if (t.matches("[data-inventory-delete-cancel]")) return cancelInventoryDeletion();
  if (t.matches("[data-inventory-delete-confirm]")) return submitInventoryDeletion();
  if (t.matches("[data-supply-back]")) return returnFromSupplyView();
  if (t.matches("[data-supply-list]")) {
    state.subview = "list"; state.selectedId = null; state.formDirty = false; state.supplyStockSaving = false; delete state.supplyStockRequestId;
    return renderAtWorkspaceTop();
  }
  if (t.matches("[data-dashboard-month]")) return openDashboardMonth(t);
  if (t.matches("[data-dashboard-year-shift]")) return changeDashboardAnalyticsYear(t.dataset.dashboardYearShift);
  if (t.matches("[data-history-activity-date]")) return selectHistoryActivityDate(t);
  if (t.closest("#serviceSlotScheduleForm") && handleBookingScheduleClick(t)) return;
  if (t.matches("[data-close-modal]")) return closeModal();
  if (t.matches("[data-notification-detail-back]")) {
    return returnFromNotificationDetail();
  }
  if (t.dataset.notificationOpenRecord) return openNotificationRecord(t.dataset.notificationOpenRecord);
  if (t.dataset.dashboardNotice) return openNotificationDetail(t.dataset.dashboardNotice, "dashboard");
  if (t.matches("[data-appointment-contact-close]")) return closeAppointmentContact();
  if (t.matches("[data-home-appointment-action-cancel]")) return cancelHomeAppointmentAction();
  if (t.matches("[data-home-appointment-action-confirm]")) return submitHomeAppointmentAction();
  if (t.dataset.homeAppointmentAction) return beginHomeAppointmentAction(t.dataset.appointmentId, t.dataset.homeAppointmentAction);
  if (t.matches("[data-password-reset-login]")) {
    return returnToLoginAfterPasswordResetSuccess();
  }
  if (t.matches("[data-exit-app]"))
    return showDesktopExitConfirmation();
  if (t.matches("[data-notifications]")) return showNotifications();
  if (t.matches("[data-theme-toggle]")) {
    const nextTheme = state.theme === "dark" ? "light" : "dark";
    state.profileOpen = false;
    setTheme(nextTheme);
    syncLogoImages();
    syncThemeControls();
    syncTopbarProfileMenu();
    toast(`${nextTheme === "dark" ? "Dark" : "Light"} mode enabled.`);
    return;
  }
  if (t.matches("[data-notifications-read]")) {
    markNotificationsReadInDesktop();
    showNotifications();
    return;
  }
  if (t.matches("[data-notifications-clear]")) return clearDesktopNotifications();
  if (t.matches("[data-notifications-undo]")) return undoClearDesktopNotifications();
  if (t.dataset.accessView) {
    t.blur?.();
    return openAccountAccess(t.dataset.accessView);
  }
  if (t.dataset.scheduleView) {
    t.blur?.();
    return openScheduleView(t.dataset.scheduleView);
  }
  if (t.dataset.queueView) {
    t.blur?.();
    return openQueueView(t.dataset.queueView);
  }
  if (t.dataset.appointmentSection) {
    t.blur?.();
    return openAppointmentsView(t.dataset.appointmentSection);
  }
  if (t.dataset.homeServiceFilter && state.page === "appointments") {
    state.appointmentServiceFilter = state.appointmentServiceFilter === t.dataset.homeServiceFilter ? "all" : t.dataset.homeServiceFilter;
    t.blur?.();
    return renderWorkspacePageInPlace();
  }
  if (t.dataset.noticeOpen) {
    return openNotificationDetail(t.dataset.noticeOpen);
  }
  if (t.dataset.medicalRecordsView) {
    return openMedicalRecordsView(t.dataset.medicalRecordsView);
  }
  if (t.matches("[data-smpe-previous]")) return showPreviousSmpeForms();
  if (t.dataset.smpePreviousOpen) return openPreviousSmpeForm(t.dataset.smpePreviousOpen, t.dataset.smpeVersion || "");
  if (t.matches("[data-smpe-current]")) return returnFromPreviousSmpeForm();
  if (t.dataset.smpeOpen) return openSmpeForm(t.dataset.smpeOpen, t.dataset.smpeVersion || "");
  if (t.matches("[data-smpe-back]")) {
    const selected = state.smpeSelection;
    return selected?.editDraft && !selected.creating ? cancelSmpeEdit() : backFromSmpeForm();
  }
  if (t.matches("[data-smpe-add]")) return addPatientMedicalForm();
  if (t.matches("[data-smpe-new-type]")) return addPatientMedicalForm(t.dataset.smpeNewType);
  if (t.matches("[data-smpe-delete]")) return confirmDeletePatientForm();
  if (t.matches("[data-smpe-delete-confirm]")) return deletePatientMedicalForm();
  if (t.matches("[data-smpe-photo-remove]") && state.smpeSelection?.editDraft && !state.smpeSaving) { state.smpeSelection.editDraft.patientPhoto = ''; state.formDirty = true; return renderWorkspacePageInPlace(); }
  if (t.matches("[data-smpe-edit], [data-smpe-enter-measurements]")) return startSmpeEdit(t.hasAttribute("data-smpe-enter-measurements"));
  if (t.matches("[data-smpe-edit-cancel]")) return cancelSmpeEdit();
  if (t.matches("[data-smpe-latest]")) return openSmpeForm(state.smpeSelection?.key);
  if (t.matches("[data-smpe-pdf]")) return downloadSelectedSmpePdf(t);
  if (t.matches("[data-system-log-export]")) return downloadSystemLogs(t.dataset.systemLogExport);
  if (t.matches('[data-system-log-section]')) return openSystemLogSection(t.dataset.systemLogSection);
  if (t.matches("[data-smpe-history-export]")) return downloadSmpeHistory(t.dataset.smpeHistoryExport);
  if (t.matches("[data-patient-record-delete]")) return confirmPatientRecordDeletion();
  if (t.matches("[data-patient-records-export]")) return exportPatientRecords(t.dataset.patientRecordsExport);
  if (t.matches("[data-inventory-stock-export]")) return exportInventoryStock(t.dataset.inventoryStockExport);
  if (t.matches("[data-supply-stock-export]")) return exportInventoryStock(t.dataset.supplyStockExport, "supply");
  if (t.matches("[data-patient-accounts-export]")) return exportPatientAccounts(t.dataset.patientAccountsExport);
  if (t.matches("[data-queue-history-export]")) return exportQueueHistory(t.dataset.queueHistoryExport);
  if (t.matches("[data-queue-detail-pdf]")) return exportQueueDetailPdf(t.dataset.queueDetailPdf);
  if (t.matches("[data-appointment-detail-pdf]")) return exportAppointmentHistory("pdf", t.dataset.appointmentDetailPdf);
  if (t.matches("[data-appointment-history-export]")) return exportAppointmentHistory(t.dataset.appointmentHistoryExport);
  if (t.matches("[data-clinic-report-generate]")) {
    return usesWorkspaceDetailReport() ? runWorkspaceReport("generate") : generateClinicReport();
  }
  if (t.matches('[data-clinic-report-export], [data-clinic-report-print]')) {
    const output = t.hasAttribute("data-clinic-report-print") ? "print" : t.dataset.clinicReportExport;
    return usesWorkspaceDetailReport() ? runWorkspaceReport(output) : exportClinicReport(output);
  }
  if (t.matches("[data-workspace-report-nav]")) return openWorkspaceReportSection(t.dataset.workspaceReportNav);
  if (t.matches("[data-workspace-report-filter]")) return selectWorkspaceReportFilter(t.dataset.workspaceReportFilter);
  if (t.matches("[data-clinic-report-kind]")) {
    if (state.page !== "reports" || !canAccessClinicReports() || workspaceReportBusy() ||
        !["daily", "weekly", "monthly"].includes(t.dataset.clinicReportKind)) return;
    if (state.clinicReportKind === t.dataset.clinicReportKind) return;
    state.clinicReportKind = t.dataset.clinicReportKind;
    state.clinicReportError = "";
    const report = workspaceReportsState();
    report.error = "";
    report.outputError = "";
    report.snapshot = null;
    return renderWorkspacePageInPlace();
  }
  if (t.matches("[data-smpe-show-notes]")) {
    const notes = t.closest(".smpe-form-record")?.querySelector("#smpeFormNotes");
    if (notes) showModal({ title: "Form Details", body: notes.innerHTML, footer: '<button type="button" class="btn btn-secondary" data-close-modal>Close</button>' });
    return;
  }
  if (t.matches("[data-smpe-refresh]")) {
    AlphaFirebase.invalidateClinicData(["medicalRecords", "notifications", "patientProfiles", "users"]);
    return loadFirebaseData({ renderAfter: true, showToast: true });
  }
  if (t.dataset.loginMode) {
    saveRememberedLogin(document.querySelector("#loginEmail")?.value || "", Boolean(document.querySelector("#rememberLogin")?.checked));
    selectRememberedLoginMode(t.dataset.loginMode);
    state.passwordResetEmail = "";
    state.screen = "login";
    return render();
  }
  if (t.matches("[data-forgot-password]")) {
    const email = normalizeEmail(document.querySelector("#loginEmail")?.value || "");
    clearDesktopPasswordReset();
    state.passwordResetEmail = email;
    state.screen = "password-reset";
    return render();
  }
  if (t.matches("[data-reset-resend]")) return submitDesktopPasswordReset(t.closest("form"), { resend: true });
  if (t.matches("[data-reset-start-over]")) {
    if (desktopPasswordResetBusy) return;
    const email = desktopPasswordReset.email || "";
    clearDesktopPasswordReset();
    desktopPasswordReset = { email };
    return renderPasswordReset();
  }
  if (t.matches("[data-service-locations]")) return serviceLocationsDialog();
  if (t.matches("[data-toggle-password]")) {
    const input = t.closest(".input-wrap")?.querySelector("input");
    if (!input) return;
    const visible = input.type === "password";
    input.type = visible ? "text" : "password";
    const label = t.dataset.toggleLabel || (input.inputMode === "numeric" ? "PIN" : "password");
    t.setAttribute("aria-label", `${visible ? "Hide" : "Show"} ${label}`);
    t.setAttribute("aria-pressed", String(visible));
    t.innerHTML = t.closest("#passwordResetForm") || t.querySelector("svg") ? desktopResetIcon(visible ? "eye-off" : "eye") :
      '<i class="fa-regular ' + (visible ? 'fa-eye-slash' : 'fa-eye') + '" aria-hidden="true"></i>';
    return;
  }
  if (t.matches("[data-account-create-confirm]")) {
    return confirmClinicAccountCreationSection(
      t.closest("#staffForm"),
      t.dataset.accountCreateConfirm,
    );
  }
  if (t.matches("[data-account-edit-confirm]")) return submitClinicAccountEditSection(t.closest("#staffForm"), t.dataset.accountEditConfirm);
  if (t.matches("[data-profile-action]")) return confirmProfileSection(t.closest("#profileForm"), t.dataset.profileAction);
  if (t.matches("[data-profile-cancel]")) return cancelProfileChanges(t.closest("#profileForm"));
  if (t.id === "resendOtp") {
    resetOtpSession();
    render();
    return sendCurrentOtpEmail({ showToast: true });
  }
  if (t.id === "resendEmailChangeOtp") {
    const pending = state.pendingEmailChange;
    if (!pending) return;
    pending.challengeToken = "";
    updateEmailChangeCountdown();
    return sendEmailChangeOtp({ showToast: true });
  }
  if (t.id === "resendAccountVerificationOtp") {
    const pending = state.pendingAccountVerification;
    if (!pending || pending.busy || pending.resendSeconds > 0) return;
    return sendAccountVerificationOtp();
  }
  if (t.matches("[data-return-login]")) {
    if (state.screen === "password-reset") clearDesktopPasswordReset();
    if (passwordResetRedirectTimer) {
      clearTimeout(passwordResetRedirectTimer);
      passwordResetRedirectTimer = null;
    }
    state.passwordResetEmail = "";
    state.screen = "login";
    resetOtpSession();
    clearFirebaseSession();
    return render();
  }
  if (t.dataset.nav === "signup") {
    state.screen = "signup";
    return render();
  }
  if (t.dataset.nav) {
    if (!canAccessDesktopPage(t.dataset.nav)) return;
    if (t.dataset.nav === "reports") {
      state.reportsMenuOpen = !(state.reportsMenuOpen ?? (state.page === "reports"));
      state.logsMenuOpen = false;
      state.inventoryMenuOpen = false;
      state.recordsMenuOpen = false;
      state.accessMenuOpen = false;
      state.queueMenuOpen = false;
      state.appointmentsMenuOpen = false;
      state.scheduleMenuOpen = false;
      state.profileOpen = false;
      syncWorkspaceSidebar();
      if (state.reportsMenuOpen) {
        const navList = t.closest(".nav-list");
        const lastReport = document.querySelector("#workspaceReportsMenu > button:last-child");
        if (navList && lastReport) {
          const listBounds = navList.getBoundingClientRect();
          const clipped = lastReport.getBoundingClientRect().bottom - listBounds.bottom;
          const visibleAbove = t.getBoundingClientRect().top - listBounds.top;
          navList.scrollTop += Math.max(0, Math.min(clipped, visibleAbove));
        }
      }
      return;
    }
    if (t.dataset.nav === 'logs') {
      state.logsMenuOpen = !(state.logsMenuOpen ?? (state.page === 'logs'));
      state.recordsMenuOpen = false; state.inventoryMenuOpen = false; state.accessMenuOpen = false;
      state.queueMenuOpen = false; state.appointmentsMenuOpen = false; state.scheduleMenuOpen = false; state.profileOpen = false;
      state.reportsMenuOpen = false;
      t.blur?.(); return syncWorkspaceSidebar();
    }
    if (t.dataset.nav === "inventory") {
      // Expanding navigation keeps the current form and its unsaved changes.
      state.inventoryMenuOpen = !(state.inventoryMenuOpen ?? (state.page === "inventory"));
      state.logsMenuOpen = false;
      state.reportsMenuOpen = false;
      state.recordsMenuOpen = false;
      state.queueMenuOpen = false;
      state.appointmentsMenuOpen = false;
      state.scheduleMenuOpen = false;
      state.accessMenuOpen = false;
      state.profileOpen = false;
      t.blur?.();
      return syncWorkspaceSidebar();
    }
    if (t.dataset.nav === "records") {
      if (!canAccessDesktopPage("records")) return;
      // Opening navigation must not select a page, reset a record, or discard edits.
      state.recordsMenuOpen = !(state.recordsMenuOpen ?? (state.page === "records"));
      state.logsMenuOpen = false;
      state.reportsMenuOpen = false;
      state.inventoryMenuOpen = false;
      state.queueMenuOpen = false;
      state.appointmentsMenuOpen = false;
      state.scheduleMenuOpen = false;
      state.accessMenuOpen = false;
      state.profileOpen = false;
      t.blur?.();
      return syncWorkspaceSidebar();
    }
    if (t.dataset.nav === "queue") {
      if (state.formDirty) {
        return confirmAction(
          "Discard unsaved changes?",
          "Leave this page and open queue monitoring options?",
          "queueMenuDiscard",
          "yes",
          "Open Options",
          true,
        );
      }
      state.queueMenuOpen = !state.queueMenuOpen;
      state.logsMenuOpen = false;
      state.inventoryMenuOpen = false;
      state.recordsMenuOpen = false;
      state.appointmentsMenuOpen = false;
      state.scheduleMenuOpen = false;
      state.accessMenuOpen = false;
      state.profileOpen = false;
      t.blur?.();
      return syncWorkspaceSidebar();
    }
    if (t.dataset.nav === "schedule") {
      if (state.formDirty) {
        return confirmAction(
          "Discard unsaved changes?",
          "Leave this page and open schedule viewing options?",
          "scheduleMenuDiscard",
          "yes",
          "Open Options",
          true,
        );
      }
      const wasScheduleMenuOpen = state.scheduleMenuOpen;
      state.scheduleMenuOpen = !wasScheduleMenuOpen;
      state.logsMenuOpen = false;
      state.inventoryMenuOpen = false;
      state.recordsMenuOpen = false;
      state.queueMenuOpen = false;
      state.appointmentsMenuOpen = false;
      state.profileOpen = false;
      t.blur?.();
      return syncWorkspaceSidebar();
    }
    if (t.dataset.nav === "access") {
      // Expanding navigation does not leave the current form or discard edits.
      const wasAccessMenuOpen = state.accessMenuOpen;
      state.accessMenuOpen = !wasAccessMenuOpen;
      state.logsMenuOpen = false;
      state.reportsMenuOpen = false;
      state.inventoryMenuOpen = false;
      state.recordsMenuOpen = false;
      state.queueMenuOpen = false;
      state.appointmentsMenuOpen = false;
      state.profileOpen = false;
      t.blur?.();
      return syncWorkspaceSidebar();
    }
    if (state.formDirty) {
      state.pendingNav = t.dataset.nav;
      return confirmAction(
        "Discard unsaved changes?",
        "Leave this page and discard your unsaved edits?",
        "navigateDiscard",
        t.dataset.nav,
        "Leave Page",
        true,
      );
    }
    state.page = t.dataset.nav;
    state.logsMenuOpen = false;
    state.reportsMenuOpen = false;
    if (state.page === "patient-records") {
      state.medicalRecordsView = "patients";
      state.smpeSelection = null;
    }
    if (state.page === "records" && !["approval", "history", "mape", "mape_history"].includes(state.medicalRecordsView)) state.medicalRecordsView = "approval";
    state.recordsMenuOpen = false;
    state.inventoryMenuOpen = false;
    state.filter = t.dataset.filter || defaultFilterForPage(state.page);
    state.search = "";
    state.subview = "list";
    state.formDirty = false;
    state.sidebarOpen = false;
    state.accessMenuOpen = false;
    state.scheduleMenuOpen = false;
    state.appointmentsMenuOpen = false;
    state.queueMenuOpen = false;
    return renderAtWorkspaceTop();
  }
  if (t.dataset.inventorySection) return openInventoryView(t.dataset.inventorySection);
  if (t.matches("[data-menu-toggle]")) {
    state.sidebarOpen = !state.sidebarOpen;
    return syncSidebarOpen();
  }
  if (t.matches("[data-sidebar-close]")) {
    state.sidebarOpen = false;
    return syncSidebarOpen();
  }
  if (t.matches("[data-profile-toggle]")) {
    state.profileOpen = !state.profileOpen;
    return syncTopbarProfileMenu();
  }
  if (t.matches("[data-profile]")) {
    state.page = "access";
    state.logsMenuOpen = false;
    state.reportsMenuOpen = false;
    state.profileOpen = false;
    state.sidebarOpen = false;
    state.accessMenuOpen = false;
    state.recordsMenuOpen = false;
    state.scheduleMenuOpen = false;
    state.appointmentsMenuOpen = false;
    state.filter = "profile";
    renderAtWorkspaceTop();
    return refreshCanonicalOwnProfile({ renderAfter: true });
  }
  if (t.matches("[data-logout]")) return showWorkspaceLogoutConfirmation();
  if (t.matches("[data-staff-create]")) {
    return openClinicAccountCreation();
  }
  if (t.dataset.staffEdit) {
    state.subview = "form";
    state.selectedId = t.dataset.staffEdit;
    state.formDirty = false;
    return render();
  }
  if (t.dataset.staffToggle) {
    const s = data.staff.find((x) => x.id === t.dataset.staffToggle);
    const next = s.status === "active" ? "inactive" : "active";
    return confirmAction(
      `${cap(next)} staff account?`,
      `${esc(s.name)} will be marked as <strong>${cap(next)}</strong>.`,
      "toggleStaff",
      s.id,
      cap(next),
      next === "inactive",
    );
  }
  if (t.dataset.resetPassword) {
    const staff = data.staff.find(
      (item) => item.id === t.dataset.resetPassword,
    );
    return confirmAction(
      "Send password reset email?",
      `Send a secure password reset link to <strong>${esc(staff.email)}</strong>?`,
      "resetPassword",
      staff.id,
      "Send Reset Link",
    );
  }
  if (t.dataset.staffDelete)
    return confirmAction(
      "Delete staff account?",
      'This permanently removes the selected account’s sign-in and profile. An OTP will be sent to your registered administrator email.<span id="accountDeleteRequestError" class="auth-error" role="alert"></span>',
      "requestAccountDeletion",
      t.dataset.staffDelete,
      "Send OTP",
      true,
    );
  if (t.matches("[data-back-list]")) {
    if (state.medicineSaving) return toast("Please wait for the medicine changes to finish saving.");
    if (state.patientRecordSaving && document.querySelector('#patientForm')) return toast('Please wait for the patient record to finish saving.');
    if (state.page === "inventory" && state.inventoryView === "medicine" && state.subview === "form" && state.selectedId) return returnToMedicineManage();
    if (state.formDirty)
      return confirmAction(
        "Discard unsaved changes?",
        "Your edits have not been saved.",
        "discardForm",
        "yes",
        "Discard",
        true,
      );
    state.subview = "list";
    state.selectedId = null;
    return render();
  }
  if (t.dataset.filter) {
    if (state.formDirty)
      return confirmAction(
        "Discard unsaved changes?",
        "Switch tabs and discard your unsaved edits?",
        "filterDiscard",
        t.dataset.filter,
        "Switch Tab",
        true,
      );
    state.filter = t.dataset.filter;
    return render();
  }
  if (t.dataset.detailFilter) {
    state.filter = t.dataset.detailFilter;
    return render();
  }
  if (t.dataset.appointmentListView) {
    state.appointmentListView = "history";
    state.appointmentStatusFilter = "all";
    return render();
  }
  if (t.dataset.appointmentQuick) {
    state.appointmentQuickFilter = t.dataset.appointmentQuick;
    return render();
  }
  if (t.matches("[data-clear-appointment-notice]")) {
    state.firestoreAppointmentNotice = 0;
    return render();
  }
  if (t.matches("[data-appointment-add]")) return appointmentAddDialog();
  if (t.dataset.appointmentView) return appointmentDetailsDialog(t.dataset.appointmentView, { readOnly: t.dataset.appointmentReadOnly === "true" });
  if (t.dataset.appointmentStatus) {
    const nextStatus = t.dataset.status;
    const label =
      nextStatus === "checked_in"
        ? "Check In"
        : nextStatus === "in_progress"
          ? "Start Service"
          : nextStatus === "completed"
            ? "Complete Appointment"
            : nextStatus === "no_show"
              ? "Mark No Show"
              : cap(nextStatus);
    return confirmAction(
      `${label}?`,
      `This appointment will be marked as <strong>${cap(nextStatus)}</strong>.`,
      "appointmentStatus",
      `${t.dataset.appointmentStatus}|${nextStatus}`,
      label,
      ["cancelled", "no_show"].includes(nextStatus),
    );
  }
  if (t.dataset.cancelAppointment) {
    return appointmentCancelDialog(t.dataset.cancelAppointment);
  }
  if (t.dataset.reschedule) {
    return appointmentRescheduleDialog(t.dataset.reschedule);
  }
  if (t.dataset.logView) {
    return systemLogDetailsDialog(t.dataset.logView);
  }
  if (t.matches("[data-patient-add]")) {
    state.subview = "add";
    state.selectedId = null;
    state.formDirty = false;
    return render();
  }
  if (t.dataset.patientEdit) {
    state.subview = "edit";
    state.selectedId = t.dataset.patientEdit;
    state.formDirty = false;
    return render();
  }
  if (t.dataset.patientView) {
    state.selectedId = t.dataset.patientView;
    state.subview = "detail";
    state.filter = t.dataset.detailTab || "info";
    return render();
  }
  if (t.dataset.patientAccess) {
    if (state.patientAccessPending?.has(t.dataset.patientAccess)) return;
    const patient = data.patients.find((item) => item.userId === t.dataset.patientAccess);
    if (!patient) return toast("Patient account was not found. Refresh and try again.", "error");
    const enabling = t.dataset.patientAccessMode === "enable";
    return confirmAction(
      `${enabling ? "Enable" : "Disable"} patient account?`,
      enabling
        ? `<strong>${esc(patient.name)}</strong> will be allowed to sign in again.`
        : `<strong>${esc(patient.name)}</strong> will be signed out and blocked from signing in until an administrator enables the account.`,
      "togglePatientAccess",
      `${patient.userId}|${enabling ? "enable" : "disable"}`,
      enabling ? "Enable Account" : "Disable Account",
      !enabling,
    );
  }
  if (t.dataset.patientProfile) {
    state.page = "patient-records";
    state.medicalRecordsView = "patients";
    state.selectedId = t.dataset.patientProfile;
    state.subview = "detail";
    state.filter = "info";
    return renderAtWorkspaceTop();
  }
  if (t.matches("[data-queue-add-patient]")) return queueAddPatientDialog();
  if (t.dataset.queueManage) return queueManagementDialog(t.dataset.queueManage);
  if (t.dataset.patientQueueView) {
    const patient = data.patients.find(item => item.id === state.selectedId);
    if (state.page !== "records" || !["admin", "staff"].includes(state.role) || !patient || !patientQueueVisits(patient).some(entry => String(entry.id) === t.dataset.patientQueueView)) return;
    return queueManagementDialog(t.dataset.patientQueueView, { readOnly: true });
  }
  if (t.matches("[data-queue-action-cancel]")) return cancelQueueActionConfirmation();
  if (t.matches("[data-queue-action-confirm]")) return submitQueueActionConfirmation();
  if (t.dataset.queueStatus) return beginQueueActionConfirmation(t.dataset.queueStatus, t.dataset.status);
  if (t.matches("[data-refresh-firebase]")) {
    return loadFirebaseData({ showToast: true, renderAfter: true });
  }
  if (t.matches("[data-refresh]")) {
    return loadFirebaseData({ showToast: true, renderAfter: true });
  }
  if (t.matches("[data-tv-display]")) return showTvDisplay();
  if (t.matches("[data-exit-tv]")) {
    closeTvDisplay();
    return;
  }
  if (t.matches("[data-schedule-add]")) return scheduleDialog();
  if (t.dataset.scheduleDetails) return scheduleDetailsDialog(t.dataset.scheduleDetails);
  if (t.dataset.scheduleEdit) return scheduleDialog(t.dataset.scheduleEdit);
  if (t.dataset.scheduleDelete) {
    const schedule = data.schedules.find(
      (item) => item.id === t.dataset.scheduleDelete,
    );
    return confirmAction(
      "Delete doctor schedule?",
      `Remove ${esc(schedule?.doctor || "this doctor schedule")} from Schedule Viewing?`,
      "deleteSchedule",
      t.dataset.scheduleDelete,
      "Delete",
      true,
    );
  }
  if (t.dataset.appointmentView) {
    const selectedAppointment = data.appointments.find(
      (x) => x.id === t.dataset.appointmentView,
    );
    if (!selectedAppointment) return toast("Appointment was not found.", "error");
    const a = {
      ...selectedAppointment,
      time: formatClockTime(selectedAppointment?.time),
    };
    return showModal({
      title: `Appointment ${a.ref}`,
      body: `<div class="detail-grid">${infoBlock("Patient details", [
        ["Patient", a.patientName],
        ["Patient account ID", a.patientNo || a.patientUserId || "Guest / no account"],
        ["Contact number", a.phone || "—"],
        ["Email address", a.email || "—"],
        ["Reason", a.reason],
        ["Notes / concerns", a.notes || "—"],
      ])}${infoBlock("Schedule", [
        ["Doctor", a.doctor],
        ["Date", a.date ? fmtDate(a.date) : "Not scheduled"],
        ["Time", a.time],
        ["Status", cap(a.status)],
        ["Booking source", bookingSourceConfig(bookingSourceForAppointment(a)).label],
        ["Date booked", appointmentBookedDate(a) ? fmtDate(appointmentBookedDate(a)) : "—"],
        ...(a.decisionReason ? [["Decision reason", a.decisionReason]] : []),
      ])}])}</div>`,
    });
  }
  if (t.dataset.contactPatient) {
    return contactPatientDialog(t.dataset.contactPatient);
  }
  if (t.dataset.appointmentHistory) {
    return appointmentHistoryDialog(t.dataset.appointmentHistory);
  }
  if (t.dataset.appointmentStatus && ["approved", "confirmed", "scheduled"].includes(t.dataset.status) && appointmentStatus(data.appointments.find((item) => String(item.id) === String(t.dataset.appointmentStatus))) === "pending")
    return appointmentDestinationDialog(t.dataset.appointmentStatus, t.dataset.status);
  if (t.dataset.appointmentStatus)
    return confirmAction(
      `${cap(t.dataset.status)} appointment?`,
      `This booking will be marked as <strong>${cap(t.dataset.status)}</strong>.`,
      "appointmentStatus",
      `${t.dataset.appointmentStatus}|${t.dataset.status}`,
      cap(t.dataset.status),
      t.dataset.status === "rejected",
    );
  if (t.dataset.rejectAppointment)
    return appointmentDecisionDialog(t.dataset.rejectAppointment, "rejected");
  if (t.dataset.cancelAppointment)
    return appointmentDecisionDialog(t.dataset.cancelAppointment, "cancelled");
  if (t.dataset.appointmentArrived)
    return confirmAction(
      "Mark patient as arrived?",
      "The patient will be added to today’s waiting queue.",
      "arrived",
      t.dataset.appointmentArrived,
      "Mark Arrived",
    );
  if (t.dataset.reschedule) {
    showModal({
      title: "Reschedule Appointment",
      body: `<div class="form-row"><div class="form-group"><label>New Date</label><input type="date" id="newDate" min="${todayISO}" value="${todayISO}"></div><div class="form-group"><label>New Time</label><input type="time" id="newTime" value="10:00"></div></div>`,
      footer: `<button class="btn btn-secondary" data-close-modal>Cancel</button><button class="btn" data-confirm="reschedule" data-id="${t.dataset.reschedule}">Save Schedule</button>`,
    });
    return;
  }
  if (t.matches("[data-inventory-add]")) {
    if (state.role !== "admin") return toast("Only Admin can add medicines.", "error");
    state.subview = "form";
    state.selectedId = null;
    state.formDirty = false;
    clearFormDraft({ id: "inventoryForm" });
    return render();
  }
  if (t.dataset.inventoryEdit) {
    if (state.inventoryStockAction) return false;
    if (state.role !== "admin") return toast("Only Admin can edit medicine details.", "error");
    closeModal();
    state.subview = "form";
    state.selectedId = t.dataset.inventoryEdit;
    state.formDirty = false;
    return render();
  }
  if (t.dataset.inventoryView)
    return inventoryDetailDialog(t.dataset.inventoryView);
  if (t.dataset.inventoryDelete) {
    return confirmInventoryDeletion("medicine", t.dataset.inventoryDelete);
  }
  if (t.matches("[data-transactions]")) {
    state.subview = "transactions";
    return render();
  }
  if (t.dataset.stock) return stockDialog(t.dataset.stock, t.dataset.mode);
  if (t.matches("[data-print]")) {
    window.print();
    return;
  }
  if (t.matches("[data-add-consultation]"))
    return consultationDialog(t.dataset.addConsultation);
  if (t.matches("[data-add-lab]")) return labDialog(t.dataset.addLab);
  if (t.matches("[data-add-prescription]"))
    return prescriptionDialog(t.dataset.addPrescription);
  if (t.matches("[data-dtr-apply]")) {
    const from = document.querySelector("#dtrFrom")?.value;
    const to = document.querySelector("#dtrTo")?.value;
    if (!from || !to || from > to)
      return toast("Choose a valid DTR date range.", "error");
    state.dtrFrom = from;
    state.dtrTo = to;
    toast("DTR date range applied.");
    return render();
  }
  if (t.matches("[data-change-photo]"))
    return document.querySelector("#profilePhotoInput")?.click();
  if (t.matches("[data-remove-photo]"))
    return confirmAction(
      "Remove profile photo?",
      "Your initials will be shown instead.",
      "removePhoto",
      "yes",
      "Remove",
      true,
    );
  if (t.dataset.attendance) {
    const mode = t.dataset.attendance;
    return confirmAction(
      mode === "in" ? "Record time in?" : "Record time out?",
      mode === "in"
        ? "Your attendance session will begin now."
        : "Your active attendance session will end now.",
      "attendance",
      mode,
      mode === "in" ? "Time In" : "Time Out",
      mode === "out",
    );
  }
  if (t.dataset.calendarShift) {
    state.calendarOffset += Number(t.dataset.calendarShift);
    return render();
  }
  if (t.matches("[data-calendar-today]")) {
    state.calendarOffset = 0;
    return render();
  }

  if (t.matches("[data-add-unavailable]")) {
    const date = document.querySelector("#unavailableDate")?.value;
    if (!date) return toast("Select a date to block.", "error");
    if (!data.availability.unavailable.includes(date)) {
      data.availability.unavailable.push(date);
      const input = document.querySelector("#unavailableDate");
      input.insertAdjacentHTML(
        "beforebegin",
        `<button type="button" class="badge badge-danger date-chip" data-remove-unavailable="${date}" title="Remove date">${fmtDate(date)} <i class="fa-solid fa-xmark"></i></button>`,
      );
    }
    save();
    document.querySelector("#unavailableDate").value = "";
    toast("Unavailable date added.");
    return;
  }
  if (t.dataset.removeUnavailable)
    return confirmAction(
      "Remove unavailable date?",
      `${fmtDate(t.dataset.removeUnavailable)} will become bookable again.`,
      "removeUnavailable",
      t.dataset.removeUnavailable,
      "Remove",
    );
  if (t.dataset.confirm) return handleConfirm(t.dataset.confirm, t.dataset.id);
}

// Moving the caret updates the visual box without submitting the PIN again.
for (const name of ["focusin", "focusout", "keyup", "select"]) {
  document.addEventListener(name, (event) => {
    if (event.target.id === "staffLoginPin") syncDesktopPinSlots(event.target, name === "focusout" ? false : document.activeElement === event.target);
  }, true);
}

document.addEventListener("toggle", (e) => {
  const kind = e.target.dataset?.historyActivityOpen;
  if (!e.target.isConnected || !["queue", "smpe", "home", "logs"].includes(kind)) return;
  state.historyActivityExpanded ||= {};
  state.historyActivityExpanded[kind] = e.target.open;
}, true);

document.addEventListener("input", (e) => {
  if (e.target.matches("[data-dashboard-analytics-year]")) {
    if (e.target.validity.valid && e.target.value) changeDashboardAnalyticsYear(e.target.value);
    return;
  }
  if (e.target.matches('[data-system-log-filter="date"]')) return applySystemLogDateFilter(e.target);
  if (e.target.matches('[data-queue-history-filter="date"]')) return applyQueueHistoryDateFilter(e.target);
  if (e.target.matches("[data-smpe-date-filter]")) return applySmpeDirectoryDateFilter(e.target);
  if (e.target.form?.id === "queueAddForm") syncQueueAddPatientAvailability(e.target.form, { reset: true });
  if (e.target.closest("#passwordResetForm")) {
    const error = e.target.closest("form").querySelector("#passwordResetError");
    if (error) error.textContent = "";
    if (e.target.id === "resetOtp") e.target.value = e.target.value.replace(/\D/g, "").slice(0, 6);
    if (["resetNewPassword", "resetConfirmPassword"].includes(e.target.id)) updateDesktopResetPasswordRules();
    return;
  }
  if (e.target.id === "staffLoginPin") return updateDesktopPinEntry(e.target);
  if (e.target.id === "staffLoginConfirmPin") { e.target.value = e.target.value.replace(/\D/g, "").slice(0, 6); return; }
  if (["profileNewPassword", "profileConfirmPassword"].includes(e.target.id)) updateProfilePasswordRules(e.target.form);
  if (["clinicAccountPassword", "clinicAccountConfirmPassword"].includes(e.target.id)) {
    updateClinicAccountPasswordRules(e.target.form);
    resetClinicAccountCreationConfirmation(e.target.form, "password");
  }
  if (["clinicAccountPin", "clinicAccountConfirmPin"].includes(e.target.id)) {
    e.target.value = e.target.value.replace(/\D/g, "").slice(0, 6);
    resetClinicAccountCreationConfirmation(e.target.form, "pin");
  }
  if (e.target.form?.id === "staffForm" && !e.target.form.classList.contains("account-create-form")) {
    resetClinicAccountEditConfirmation(e.target.form, e.target.closest("[data-account-section]")?.dataset.accountSection);
    syncClinicAccountEditSaveState(e.target.form);
  }
  if (updateSmpeEditDraft(e.target)) return;
  if (e.target.closest("#smpeReviewForm") && e.target.name === "remarks" && state.smpeSelection) {
    state.smpeSelection.reviewRemarks = e.target.value;
    return;
  }
  if (handleBookingScheduleInput(e.target)) return;
  if (e.target.id === "loginEmail" && state.rememberMe) {
    saveRememberedLogin(e.target.value, true);
  }
  if (e.target.matches("[data-search]")) {
    state.search = e.target.value;
    clearTimeout(window.searchTimer);
    const searchInput = e.target;
    const searchPage = state.page;
    window.searchTimer = setTimeout(() => {
      if (!searchInput.isConnected || state.page !== searchPage || state.screen !== "app") return;
      const focused = document.activeElement === searchInput;
      const start = searchInput.selectionStart;
      const end = searchInput.selectionEnd;
      const direction = searchInput.selectionDirection;
      renderWorkspacePageInPlace();
      if (focused) {
        const replacement = document.querySelector("#pageContent [data-search]");
        replacement?.focus({ preventScroll: true });
        if (replacement && start !== null && end !== null) {
          replacement.setSelectionRange(start, end, direction || "none");
        }
      }
    }, 180);
  }
  if (e.target.classList.contains("otp-input")) {
    e.target.value = e.target.value.replace(/\D/g, "");
    if (e.target.value) e.target.nextElementSibling?.focus();
    if (e.target.classList.contains("account-verification-otp-input")) {
      const error = document.querySelector("#accountVerificationError");
      if (error) error.textContent = "";
      syncAccountVerificationControls();
    }
  }
  const draftForm =
    e.target.id === "unavailableDate" ? null : editableDraftForm(e.target);
  if (draftForm) {
    state.formDirty = true;
    scheduleFormDraftSave(draftForm);
    if (draftForm.id === "profileForm") {
      resetProfileConfirmation(draftForm, e.target.closest("[data-profile-section]")?.dataset.profileSection);
      syncProfileSaveState(draftForm);
    }
  }
});
document.addEventListener("change", async (e) => {
  if (e.target.matches("[data-dashboard-analytics-year]")) {
    if (e.target.validity.valid && e.target.value) changeDashboardAnalyticsYear(e.target.value);
    return;
  }
  if (e.target.matches('[data-clinic-report-date]')) {
    if (state.page !== "reports" || !canAccessClinicReports() || workspaceReportBusy()) return;
    state.clinicReportDate = e.target.value ? e.target.value + (e.target.type === "month" ? "-01" : "") : "";
    state.clinicReportError = "";
    const report = workspaceReportsState();
    report.error = "";
    report.outputError = "";
    report.snapshot = null;
    return renderWorkspacePageInPlace();
  }
  if (e.target.matches("[data-smpe-date-filter]")) {
    return applySmpeDirectoryDateFilter(e.target);
  }
  if (e.target.matches("[data-smpe-type-filter]")) {
    if (state.page !== "records" || !["all", "smape", "mape"].includes(e.target.value)) return;
    return openMedicalRecordsView(AlphaSmpe.viewFor(e.target.value, AlphaSmpe.historyView(state.medicalRecordsView)), e.target.value);
  }
  if (e.target.form?.id === "staffForm" && !e.target.form.classList.contains("account-create-form")) {
    resetClinicAccountEditConfirmation(e.target.form, e.target.closest("[data-account-section]")?.dataset.accountSection);
    syncClinicAccountEditSaveState(e.target.form);
  }
  if (e.target.matches('[data-smpe-photo]')) { void attachPatientFormPhoto(e.target.files?.[0]); return; }
  if (e.target.matches("[data-queue-history-filter]")) {
    if (state.page !== "queue" || state.filter !== "history") return;
    if (e.target.dataset.queueHistoryFilter === "date") return applyQueueHistoryDateFilter(e.target);
    if (e.target.dataset.queueHistoryFilter === "status") state.queueHistoryStatusFilter = e.target.value || "all";
    if (e.target.dataset.queueHistoryFilter === "service") state.queueHistoryServiceFilter = e.target.value || "all";
    return renderWorkspacePageInPlace();
  }
  if (updateSmpeEditDraft(e.target)) return;
  if (e.target.closest("#smpeReviewForm") && e.target.name === "reviewConfirmed" && state.smpeSelection) {
    state.smpeSelection.reviewConfirmed = e.target.checked;
    return;
  }
  if (handleBookingScheduleSelection(e.target)) return;
  if (e.target.matches('#queueAddForm select[name="userId"]')) {
    const patient = queuePatientForSelection(e.target.value);
    const nameControl = e.target.form.elements.namedItem("patientName");
    nameControl.value = patient?.name || "";
    nameControl.readOnly = Boolean(patient);
    nameControl.dispatchEvent(new Event("input", { bubbles: true }));
  }
  if (e.target.form?.id === "queueAddForm") syncQueueAddPatientAvailability(e.target.form, { reset: true });
  if (e.target.id === "desktopAppointmentPatient") return fillDesktopAppointmentPatient(e.target.value);
  if (e.target.id === "desktopAppointmentService") return updateAppointmentSlotSelect("desktopAppointmentDate", "desktopAppointmentSlot");
  if (e.target.id === "rememberLogin") {
    state.rememberMe = Boolean(e.target.checked);
    const email =
      document.querySelector("#loginEmail")?.value ||
      state.rememberedLoginEmail ||
      "";
    saveRememberedLogin(email, state.rememberMe);
    if (!state.rememberMe) {
      localStorage.removeItem(APP_SESSION_KEY);
      localStorage.removeItem(APP_ROLE_KEY);
      localStorage.removeItem(FIREBASE_SESSION_KEY);
    }
    return;
  }
  if (e.target.matches("[data-slot-date-target]")) {
    updateAppointmentSlotSelect(
      e.target.id,
      e.target.dataset.slotDateTarget,
      e.target.dataset.slotExclude || "",
    );
    return;
  }
  if (e.target.matches("[data-filter-select]")) {
    state.filter = e.target.value;
    render();
  }
  if (e.target.matches("[data-account-type-filter]")) {
    state.accountTypeFilter = e.target.value;
    render();
  }
  if (e.target.matches("[data-appointment-filter]")) {
    const filterName = e.target.dataset.appointmentFilter;
    const value = e.target.value;
    if (filterName === "source") state.appointmentSourceFilter = value;
    if (filterName === "date") state.appointmentDateFilter = value;
    if (filterName === "dateMode") {
      state.appointmentDateMode = value || "all";
      state.appointmentDateFilter = "";
      if (state.appointmentDateMode === "custom_date" && !state.appointmentDateFrom) {
        state.appointmentDateFrom = todayISO;
      }
      if (state.appointmentDateMode === "custom_range") {
        state.appointmentDateFrom ||= todayISO;
        state.appointmentDateTo ||= state.appointmentDateFrom;
      }
    }
    if (filterName === "dateFrom") state.appointmentDateFrom = value;
    if (filterName === "dateTo") state.appointmentDateTo = value;
    if (filterName === "booked") state.appointmentBookedFilter = value;
    if (filterName === "status") state.appointmentStatusFilter = value;
    if (filterName === "service") state.appointmentServiceFilter = value;
    if (filterName === "doctor") state.appointmentDoctorFilter = value;
    render();
  }
  if (e.target.matches("[data-system-log-filter]")) {
    const filterName = e.target.dataset.systemLogFilter;
    if (filterName === "date") return applySystemLogDateFilter(e.target);
    const value = e.target.value || (filterName === "date" ? "" : "all");
    if (filterName === "role") state.systemLogRoleFilter = value;
    if (filterName === "action") state.systemLogActionFilter = value;
    if (filterName === "source") state.systemLogSourceFilter = value;
    render();
  }
  if (e.target.matches("[data-appointment-badge-mode]")) {
    state.appointmentBadgeMode = e.target.value || "total";
    render();
  }
  if (e.target.matches("[data-doctor-filter]")) {
    state.scheduleDoctor = e.target.value;
    render();
  }
  if (e.target.id === "profilePhotoInput" && e.target.files?.[0]) {
    return void changeProfilePhoto(e.target.files[0], e.target);
  }
  const draftForm =
    e.target.id === "unavailableDate" ? null : editableDraftForm(e.target);
  if (draftForm) {
    state.formDirty = true;
    saveFormDraft(draftForm);
    if (draftForm.id === "profileForm") {
      resetProfileConfirmation(draftForm, e.target.closest("[data-profile-section]")?.dataset.profileSection);
      syncProfileSaveState(draftForm);
    }
  }
});
document.addEventListener('error', event => {
  const image = event.target;
  if (image?.matches?.('img[data-profile-photo]') && image.isConnected) image.parentElement.textContent = image.dataset.fallback || '?';
}, true);

document.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.isComposing && e.target.matches("#staffForm.account-edit-form:not(.account-create-form) input")) {
    e.preventDefault();
    const section = e.target.closest("[data-account-section]")?.dataset.accountSection;
    // Match Update Profile: Enter verifies a section; only Save Changes commits it.
    if (section === "password" || section === "pin") confirmClinicAccountEditSection(e.target.form, section);
    return;
  }
  if (e.key === "Enter" && !e.isComposing && e.target.matches("#profileForm input")) {
    e.preventDefault();
    const section = e.target.closest("[data-profile-section]")?.dataset.profileSection;
    // Enter in a security field checks that section; only the footer submits changes.
    if (section === "password" || section === "pin") confirmProfileSection(e.target.form, section);
    return;
  }
  if (e.key === "Escape" && !e.defaultPrevented && !e.repeat && !e.isComposing) {
    if (document.querySelector(".tv-display")) {
      return;
    }
    if (modalRoot.innerHTML) {
      e.preventDefault();
      closeModal();
      return;
    }
    if (state.profileOpen) {
      e.preventDefault();
      return closeTopbarProfileMenu(true);
    }
    if (state.screen === "login") {
      e.preventDefault();
      return showDesktopExitConfirmation();
    }
    if (state.screen === "app") {
      e.preventDefault();
      return showWorkspaceLogoutConfirmation();
    }
  }
  if (
    e.target.classList.contains("otp-input") &&
    e.key === "Backspace" &&
    !e.target.value
  )
    e.target.previousElementSibling?.focus();
});
document.addEventListener("paste", (e) => {
  if (e.target.classList.contains("otp-input")) {
    e.preventDefault();
    const inputs = [...e.target.closest("form").querySelectorAll(".otp-input")];
    const code = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, inputs.length);
    inputs.forEach((input, index) => { input.value = code[index] || ""; });
    inputs[Math.min(code.length, inputs.length - 1)]?.focus();
    if (e.target.classList.contains("account-verification-otp-input")) syncAccountVerificationControls();
  }
});

document.addEventListener("submit", (e) => {
  e.preventDefault();
  const loading = globalThis.AlphaDesktopLoading;
  if (!loading || e.target.id === "otpForm") return handleDesktopSubmit(e);
  const submitter = e.submitter || [...(e.target.elements || [])].find(control => control.type === "submit" && !control.disabled);
  return loading.run(submitter, () => handleDesktopSubmit(e), e.target);
});

async function handleDesktopSubmit(e) {
  if (e.target.id === "serviceSlotScheduleForm") { e.preventDefault(); return saveBookingSchedule(); }
  e.preventDefault();
  if (e.target.id === "smpeEditForm") { await submitSmpeEdit(e.target); return; }
  if (e.target.id === "smpeReviewForm") {
    await submitSmpeReview(e.target);
    return;
  }
  if (e.target.id === "accountDeleteOtpForm") {
    const pending = state.pendingAccountDeletion;
    const code = [...document.querySelectorAll(".account-delete-otp-input")]
      .map((input) => input.value)
      .join("");
    const error = document.querySelector("#accountDeleteError");
    const submit = document.querySelector('button[form="accountDeleteOtpForm"]');
    if (!pending?.userId || !pending.challengeToken) {
      if (error) error.textContent = "Request a new deletion code before continuing.";
      return;
    }
    if (!/^\d{6}$/.test(code)) {
      if (error) error.textContent = "Please enter the complete 6-digit deletion code.";
      return;
    }
    if (!state.firebase?.idToken || !window.AlphaFirebase?.deleteStaffAccount) {
      if (error) error.textContent = "The secure clinic account session is unavailable. Please sign in again and retry.";
      return;
    }
    submit.disabled = true;
    submit.innerHTML = '<i class="fa-solid fa-circle-notch fa-spin"></i> Deleting...';
    try {
      await ensureFirebaseSession();
      if (state.pendingAccountDeletion !== pending) return;
      await AlphaFirebase.deleteStaffAccount(
        state.firebase.idToken,
        pending.userId,
        { challengeToken: pending.challengeToken, code },
      );
      const deletedName = pending.name;
      const deletedOwnAccount = pending.userId === state.firebase.uid;
      data.staff = data.staff.filter((staff) => staff.userId !== pending.userId);
      closeModal({ preserveDraft: false });
      save({ sync: false });
      if (deletedOwnAccount) {
        completeDesktopLogout();
        toast("Your Desktop Account was deleted.");
        return;
      }
      state.subview = "list";
      state.selectedId = "";
      setSyncStatus("live", "Account deleted");
      toast(`${deletedName} was deleted from Desktop Accounts.`);
      render();
      scheduleRealtimePoll(250);
    } catch (deleteError) {
      console.warn(deleteError);
      submit.disabled = false;
      submit.innerHTML = '<i class="fa-solid fa-trash"></i> Delete Account';
      if (error) error.textContent = AlphaFirebase.friendlyError(deleteError).replace(/PIN code/gi, "OTP");
    }
    return;
  }
  if (e.target.id === "accountVerificationOtpForm") return submitAccountCreationOtp(e.target);
  if (e.target.id === "emailChangeOtpForm") {
    const pending = state.pendingEmailChange;
    if (!pending) return;
    const code = [...document.querySelectorAll(".email-change-otp-input")]
      .map((input) => input.value)
      .join("");
    const error = document.querySelector("#emailChangeError");
    const submit = document.querySelector(
      'button[form="emailChangeOtpForm"]',
    );

    if (pending.seconds === 0) {
      error.textContent = "This code has expired. Please request a new one.";
      return;
    }
    if (!/^\d{6}$/.test(code)) {
      error.textContent = "Please enter the complete 6-digit PIN code.";
      return;
    }
    if (!pending.challengeToken) {
      error.textContent = "Request a new PIN code before continuing.";
      return;
    }

    submit.disabled = true;
    submit.innerHTML =
      '<i class="fa-solid fa-circle-notch fa-spin"></i> Verifying...';

    try {
      await ensureFirebaseSession();
      const verified = await AlphaFirebase.verifyStaffEmailChange(
        state.firebase.idToken,
        pending.challengeToken,
        code,
        {
          newEmail: pending.newEmail,
          targetUserId: pending.targetUserId,
        },
      );

      if (verified.customToken) {
        const secureSession = await AlphaFirebase.signInWithCustomToken(
          verified.customToken,
        );
        persistFirebaseSession({
          ...state.firebase,
          ...secureSession,
          desktopTwoFactor: true,
          email: verified.email || pending.newEmail,
          expiresAt: Date.now() + secureSession.expiresIn * 1000,
        });
      }

      await applyVerifiedEmailChange(pending);
      closeModal();
    } catch (error) {
      console.warn(error);
      submit.disabled = false;
      submit.innerHTML = '<i class="fa-solid fa-shield-check"></i> Verify Email';
      const friendly = window.AlphaFirebase?.friendlyError
        ? AlphaFirebase.friendlyError(error)
        : String(error?.message || error);
      errorMessage(error);
      document.querySelector("#emailChangeError").textContent = friendly;
      toast(friendly, "error");
    }
    return;
  }
  if (e.target.id === "queueAddForm") {
    if (desktopWorkspaceRole() === "doctor") return;
    const queueForm = e.target;
    const fd = Object.fromEntries(new FormData(e.target));
    const selectedPatient = queuePatientForSelection(String(fd.userId || ""));
    if (fd.userId && !selectedPatient) { toast("The selected patient is no longer available. Reopen the form and choose again.", "error"); return; }
    const patientName = String(fd.patientName || "").trim();
    const serviceName = String(fd.serviceName || "").trim();
    const floor = String(fd.floor || "").trim();
    const room = String(fd.room || "").trim();
    const submit =
      e.submitter || document.querySelector('button[form="queueAddForm"]');
    if (submit?.disabled) return;
    if (syncQueueAddPatientAvailability(queueForm)) return;

    if (!patientName) {
      toast("Enter the patient name first.", "error");
      return;
    }
    if (!serviceName) {
      toast("Select the patient's service first.", "error");
      return;
    }
    if (!["1st Floor", "2nd Floor", "3rd Floor"].includes(floor) || !room) {
      toast("Choose the destination floor and enter the room first.", "error");
      return;
    }
    if (
      !state.firebase?.idToken ||
      !window.AlphaFirebase?.createQueueEntry
    ) {
      toast(
        "The secure Firebase queue session is unavailable. Reload the desktop app and try again.",
        "error",
      );
      return;
    }

    queueForm.dataset.queueSaving = "true";
    if (submit) {
      submit.disabled = true;
      submit.textContent = "Adding...";
    }
    setSyncStatus("saving", "Adding to queue");

    try {
      await renewSecureDesktopSession();
      if (syncQueueAddPatientAvailability(queueForm)) { setSyncStatus("live", "Queue unchanged"); return; }
      const result = await AlphaFirebase.createQueueEntry(
        state.firebase.idToken,
        {
          ...(selectedPatient?.userId ? { userId: selectedPatient.userId } : selectedPatient?.clinicRecordId ? { clinicRecordId: selectedPatient.clinicRecordId } : {}),
          id: String(fd.queueRequestId || ""),
          serviceName,
          floor,
          room,
          patientName,
        },
      );
      const savedEntry = result?.queueEntry || result?.entry;
      if (!savedEntry?.id || !savedEntry?.queueNo) throw new Error("The queue was not confirmed by the server. Please try again.");
      if (selectedPatient?.clinicRecordId && (savedEntry.clinicRecordId !== selectedPatient.clinicRecordId || savedEntry.userId)) {
        throw new Error("The backend did not confirm the clinic patient link. Update the backend and refresh the queue before retrying.");
      }
      if (result?.duplicate && String(savedEntry.id) !== String(fd.queueRequestId)) {
        applyAddedQueueEntry(savedEntry);
        const error = new Error(`This patient already has an ongoing queue entry (${savedEntry.queueNo}). Complete or cancel it before adding another.`);
        error.code = "QUEUE_PATIENT_ALREADY_QUEUED";
        throw error;
      }
      closeModal({ preserveDraft: false });
      await loadFirebaseData({ renderAfter: false, silent: true });
      applyAddedQueueEntry(savedEntry);
      state.filter = "all";
      setSyncStatus("live", "Queue updated");
      const savedQueueNo =
        result?.queueEntry?.queueNo ||
        (result?.queueEntry?.queueNumber
          ? `A-${String(Number(result.queueEntry.queueNumber)).padStart(3, "0")}`
          : savedEntry.queueNo);
      toast(
        result?.duplicate
          ? `${patientName} is already in the queue as ${savedQueueNo}.`
          : `${patientName} added to the queue as ${savedQueueNo}.`,
      );
      render();
      scheduleRealtimePoll(250);
    } catch (error) {
      console.warn(error);
      if (error.code === "QUEUE_PATIENT_ALREADY_QUEUED") {
        setSyncStatus("live", "Queue unchanged");
        if (queueForm.isConnected) syncQueueAddPatientAvailability(queueForm, { serverConflict: error.message });
      } else {
        setSyncStatus("error", "Queue update failed");
        toast(AlphaFirebase.friendlyError(error), "error");
      }
    } finally {
      delete queueForm.dataset.queueSaving;
      if (queueForm.isConnected) {
        if (submit) submit.textContent = "Add Patient";
        syncQueueAddPatientAvailability(queueForm);
      }
    }
    return;
  }
  if (e.target.id === "desktopAppointmentForm") {
    const fd = Object.fromEntries(new FormData(e.target));
    const submit =
      e.submitter || e.target.querySelector('button[type="submit"]');
    const [timeSlotId = "", startTime = "", endTime = ""] = String(
      fd.slot || "",
    ).split("|");

    const patient = data.patients.find((item) => item.userId === fd.userId && item.status !== "inactive");
    if (!patient) { toast("Choose a registered patient before saving the appointment.", "error"); return; }
    if (!fd.patientName || !fd.contactNumber || !fd.serviceName || !fd.appointmentDate || !timeSlotId) {
      toast("Complete the patient, service, date, and available time slot first.", "error");
      return;
    }
    if (!window.AlphaFirebase?.createAppointment) {
      toast("Realtime appointment service is still connecting. Try again in a moment.", "error");
      return;
    }

    if (submit) {
      submit.disabled = true;
      submit.innerHTML =
        '<i class="fa-solid fa-circle-notch fa-spin"></i> Saving...';
    }
    setSyncStatus("saving", "Saving appointment");

    try {
      await ensureFirebaseSession();
      e.target.dataset.requestId ||= 'desktop-' + (window.crypto?.randomUUID?.() || Date.now() + '-' + Math.random().toString(36).slice(2));
      await AlphaFirebase.createAppointment(state.firebase.idToken, {
        requestId: e.target.dataset.requestId, userId: patient.userId,
        scheduledAt: appointmentScheduledAt(fd.appointmentDate, startTime),
        serviceName: fd.serviceName, contactNumber: fd.contactNumber,
        doctor: fd.doctor || 'Clinic team', email: fd.email || '',
        notes: fd.notes || '', patientName: patient.name, patientId: patient.id,
        startTime, endTime, timeSlotId, bookingSource: 'desktop',
      });
      await loadFirebaseData({renderAfter:false,silent:true});
      closeModal({ preserveDraft: false });
      setSyncStatus("live", "Appointments live");
      toast("Desktop appointment saved.");
    } catch (error) {
      console.warn(error);
      setSyncStatus("error", "Appointment save failed");
      toast(error.message || "The appointment could not be saved.", "error");
      if (submit) {
        submit.disabled = false;
        submit.innerHTML =
          '<i class="fa-solid fa-calendar-plus"></i> Save Appointment';
      }
    }
    return;
  }
  if (e.target.id === "passwordResetForm") return submitDesktopPasswordReset(e.target);
  if (e.target.id === "loginForm") {
    const email = document.querySelector("#loginEmail").value;
    const pw = document.querySelector("#loginPassword").value;
    const error = document.querySelector("#loginError");
    const submit = e.target.querySelector('button[type="submit"]');
    state.passwordResetEmail = "";
    state.rememberMe = Boolean(
      document.querySelector("#rememberLogin")?.checked,
    );
    if (!state.rememberMe) {
      localStorage.removeItem(APP_SESSION_KEY);
      localStorage.removeItem(APP_ROLE_KEY);
      localStorage.removeItem(FIREBASE_SESSION_KEY);
    }
    if (!email.includes("@") || pw.length < 6) {
      error.textContent = "Please enter a valid email and password.";
      return;
    }
    saveRememberedLogin(email, state.rememberMe);

    if (!window.AlphaFirebase?.configured()) {
      error.textContent =
        window.AlphaFirebase?.configurationError?.() ||
        "Firebase is not configured for this desktop app. Restart Electron after updating .env.";
      return;
    }

    submit.disabled = true;
    submit.innerHTML =
      '<i class="fa-solid fa-circle-notch fa-spin"></i> Connecting...';
    error.textContent = "";

    try {
      const requestedRole = state.loginMode === "admin" ? "admin" : "staff";
      const auth = await AlphaFirebase.signIn(email.trim(), pw, requestedRole);
      const profile = await AlphaFirebase.getUserProfile(
        auth.idToken,
        auth.uid,
        auth.accountProfile,
      );
      if (state.loginMode !== requestedRole || state.screen !== "login" || !e.target.isConnected) return;
      const accountRole = String(profile?.role || "").toLowerCase();

      if (!accountRole) {
        throw new Error("This Firebase account has no Alpha Star role.");
      }

      if (
        profile.status &&
        String(profile.status).toLowerCase() !== "active"
      ) {
        throw new Error("This account is inactive.");
      }

      if (!["admin", "staff"].includes(accountRole)) {
        throw new Error(
          "This account is not authorized to use the Alphastar desktop system.",
        );
      }

      if (accountRole !== requestedRole) {
        throw new Error(
          requestedRole === "admin"
            ? "This login is for administrator accounts only. Please use a registered admin email."
            : "This login is for staff accounts only. Administrators must use Admin Login.",
        );
      }

      state.loginMode = accountRole;
      state.role = accountRole;
      setAuthenticationValue(APP_ROLE_KEY, state.role, state.rememberMe);
      const profileEmail = normalizeEmail(profile.email || auth.email || email);
      saveRememberedLogin(profileEmail, state.rememberMe, accountRole);
      const profileName =
        profile.displayName || profile.name || email.split("@")[0] || email;
      if (profile.role === "admin") {
        data.adminProfile ||= structuredClone(cleanDefaults.adminProfile);
        data.adminProfile.name = profileName;
        data.adminProfile.email = profileEmail;
      }
      persistFirebaseSession({
        ...auth,
        email: profileEmail,
        role: accountRole,
        name: profileName,
        linkedId: profile.linkedId || "",
        expiresAt: Date.now() + auth.expiresIn * 1000,
      });
      resetOtpSession();
      await sendCurrentOtpEmail();
      state.screen = "otp";
      render();
    } catch (loginError) {
      console.warn(loginError);
      clearFirebaseSession();
      const message = AlphaFirebase.friendlyError(loginError);
      error.textContent = message === "Invalid credentials"
        ? "The server rejected this email or password. Check your details or select Forgot password?"
        : message;
      void updateLoginConnection();
    } finally {
      submit.disabled = false;
      submit.innerHTML = 'Sign In <i class="fa-solid fa-arrow-right"></i>';
    }
    return;
  }
  if (e.target.id === "otpForm") return submitDesktopPin(e.target, e.submitter);
  if (e.target.id === "staffForm") {
    if (!e.target.classList.contains("account-create-form")) {
      if (!e.submitter?.matches("[data-account-edit-save]")) return;
      return submitClinicAccountEditSection(e.target, "details");
    }
    const fd = cleanStaffFormData(Object.fromEntries(new FormData(e.target)));
    const found = data.staff.find((s) => s.id === state.selectedId);
    if (!fd.name || !validEmail(fd.email) || !fd.contact || !fd.role)
      return toast("Please complete the clinic account details.", "error");
    if (!found) {
      if (!syncClinicAccountCreationControls(e.target)) {
        return toast("Confirm the password and PIN before adding the account.", "error");
      }
      const passwordError = clinicAccountPasswordError(fd.password, fd.confirmPassword, { required: true });
      if (passwordError) return toast(passwordError, "error");
      if (!/^\d{6}$/.test(fd.pin || "") || fd.pin !== fd.confirmPin) return toast("Create and confirm the same 6-digit PIN.", "error");
      const submit =
        e.submitter || e.target.querySelector('button[type="submit"]');
      if (!submit) {
        toast(
          "The create-account button is unavailable. Please reopen this form and try again.",
          "error",
        );
        return;
      }
      submit.disabled = true;
      submit.innerHTML =
        '<i class="fa-solid fa-circle-notch fa-spin"></i> Sending OTP...';
      try {
        await beginAccountCreationVerification({ formData: fd, email: fd.email, name: fd.name });
      } catch (createError) {
        console.warn(createError);
        toast(AlphaFirebase.friendlyError(createError), "error");
      } finally {
        submit.disabled = false;
        submit.textContent = "Add Account";
      }
      return;
    }
    if (didEmailChange(found.email, fd.email)) {
      toast("The sign-in email cannot be changed from account management. Reload this account's saved details.", "error");
      return;
    }
    return toast("Reopen Add Account before creating an account.", "error");
  }
  if (e.target.id === "signupForm") {
    const fd = Object.fromEntries(new FormData(e.target));
    const name = (fd.name || "").trim();
    const email = (fd.email || "").trim();
    const password = fd.password || "";
    const error = document.querySelector("#signupError");
    const submit = e.target.querySelector('button[type="submit"]');

    if (!name || !email.includes("@") || password.length < 6) {
      error.textContent =
        "Please enter your full name, a valid email, and a password with at least 6 characters.";
      return;
    }

    submit.disabled = true;
    submit.innerHTML =
      '<i class="fa-solid fa-circle-notch fa-spin"></i> Creating account...';
    error.textContent = "";

    try {
      const auth = await AlphaFirebase.signUp(email, password, name);

      await AlphaFirebase.getUserProfile(auth.idToken, auth.uid).then(
        (profile) => {
          if (!profile?.role) {
            throw new Error("No role assigned to this account.");
          }
          state.role = profile.role;
          setAuthenticationValue(APP_ROLE_KEY, state.role, state.rememberMe);
          persistFirebaseSession({
            ...auth,
            role: profile.role,
            name: profile.name || name || email,
            linkedId: profile.linkedId || "",
            expiresAt: Date.now() + auth.expiresIn * 1000,
          });
        },
      );

      await loadFirebaseData();

      startSession();
    } catch (signupError) {
      console.warn(signupError);
      clearFirebaseSession();
      error.textContent = AlphaFirebase.friendlyError(signupError);
      submit.disabled = false;
      submit.innerHTML = "Create Account";
    }
    return;
  }
  if (e.target.id === "patientForm") {
    return savePatientRecordForm(e.target);
  }
  if (e.target.id === "supplyForm") {
    e.preventDefault();
    return saveSupplyForm(e.target);
  }
  if (e.target.id === "supplyStockForm") {
    e.preventDefault();
    return submitSupplyStockForm(e.target);
  }
  if (e.target.id === "inventoryForm") {
    return saveMedicineForm(e.target);
  }
  if (e.target.id === "scheduleForm") {
    return saveScheduleForm(e.target);
  }
  if (e.target.id === "availabilityForm") {
    const form = new FormData(e.target);
    const opening = form.get("opening");
    const closing = form.get("closing");
    if (opening === closing)
      return toast("Opening and closing time cannot be the same.", "error");
    data.availability.days = form.getAll("days");
    data.availability.opening = opening;
    data.availability.closing = closing;
    data.availability.slots = Number(form.get("slots"));
    save();
    markFormDraftCommitted(e.target);
    state.formDirty = false;
    toast("Clinic availability saved.");
    return;
  }
  if (e.target.id === "profileForm") {
    if (!e.submitter?.matches("[data-profile-save]")) return;
    return submitProfileChanges(e.target);
  }
}

function startSession() {
  transitionScreen(
    () => {
      state.screen = "app";
      resetWorkspaceNavigation();
      persistAppSession(state.role);
      startDesktopIdleTimer({ verified: true });
    },
    {
      mode: "workspace",
      workspaceTop: true,
      afterRender: () => {
        startRealtimeSync();
        toast(`Welcome to Alpha Star Clinic, ${welcomeUserName()}!`);
      },
    },
  );
}

async function resumeFirebaseSession() {
  if (state.screen !== "app" || !state.firebase?.refreshToken) return;
  const owner = state.firebase.uid;
  const generation = state.syncGeneration || 0;
  const isCurrent = () => owner === state.firebase?.uid && generation === (state.syncGeneration || 0);
  const finishLoading = globalThis.AlphaDesktopLoading?.beginWorkspaceLoad(generation);
  try {
    setSyncStatus("connecting", "Connecting");
    await ensureFirebaseSession();
    if (!isCurrent()) return;
    await loadFirebaseData({ renderAfter: true, silent: true });
    if (!isCurrent()) return;
    startRealtimeSync();
    showResumedWelcomeToast();
  } catch (error) {
    if (!isCurrent()) return;
    console.warn(error);
    if (![401, 403].includes(error.status) && !/TOKEN_EXPIRED|INVALID_REFRESH_TOKEN|USER_DISABLED|USER_NOT_FOUND/.test(String(error.message || ""))) {
      setSyncStatus("offline", "Connection unavailable - showing cached data");
      scheduleRealtimePoll(REALTIME_SYNC_FAST_MS);
      return;
    }
    clearAppSession();
    clearFirebaseSession();
    state.screen = "login";
    render();
    toast("Please sign in again to reconnect Firebase.", "error");
  } finally {
    finishLoading?.();
  }
}

function desktopPinAuthenticationRevoked(error) {
  return /INVALID_REFRESH_TOKEN|USER_DISABLED|USER_NOT_FOUND|TOKEN_EXPIRED|INVALID_ID_TOKEN|STAFF_PIN_ACCOUNT_INVALID/.test(
    String(error?.code || "") + " " + String(error?.message || ""));
}

async function resumeDesktopPinSession() {
  if (state.screen !== "otp" || state.pinConfigured !== null) return;
  const owner = state.firebase?.uid, generation = state.syncGeneration || 0;
  const attemptRevision = state.pinAttemptRevision || 0;
  const isCurrent = () => owner && owner === state.firebase?.uid && generation === (state.syncGeneration || 0) &&
    attemptRevision === (state.pinAttemptRevision || 0) && state.screen === "otp";
  try {
    if (!(await ensureFirebaseSession()) || !isCurrent()) return;
    const result = await AlphaFirebase.startStaffTwoFactor(state.firebase.idToken);
    if (!isCurrent()) return;
    state.pinConfigured = result.configured === true;
    persistFirebaseSession({ ...state.firebase, desktopPinConfigured: state.pinConfigured });
    if (!state.pinVerifying) renderOtp();
  } catch (error) {
    if (!isCurrent()) return;
    if (desktopPinAuthenticationRevoked(error)) {
      clearAppSession(); clearFirebaseSession(); state.screen = "login"; render();
      toast("Your account session expired. Please sign in again.", "error");
    } else {
      const hint = document.querySelector("#otpError");
      if (hint) hint.textContent = AlphaFirebase.friendlyError(error);
    }
  }
}

function showResumedWelcomeToast() {
  if (!resumedAppLaunch || resumedWelcomeToastShown) return;
  resumedWelcomeToastShown = true;
  setTimeout(() => {
    if (state.screen === "app") {
      toast(`Welcome back to Alpha Star Clinic, ${welcomeUserName()}!`);
    }
  }, 350);
}

function renderDashboard() {
  const overview = dashboardOverviewModel();
  if (desktopWorkspaceRole() === "doctor") return renderDoctorDashboard(overview);
  const userName = currentUser().shortName;
  const dashboardUser = currentUser();
  const dashboardProfile = activeProfile();
  const portalLogo = `<img class="welcome-brand-logo" src="${esc(dashboardLogoSrc())}" alt="Alphastar logo" />`;
  const portalTitle = state.role === "admin"
    ? "ALPHASTAR ADMIN PORTAL"
    : "ALPHASTAR STAFF PORTAL";
  const portalAccount =
    dashboardProfile.accountId ||
    dashboardProfile.id ||
    state.firebase?.uid ||
    "Alpha Star";
  const portalRole =
    state.role === "admin" ? "Administrator" : dashboardUser.subtitle || "Clinic Staff";
  const analytics = AlphaDashboardOverview.renderPerformance(overview);
  const accounts = dashboardAccountCounts();
  const metrics = [
    ["fa-file-waveform", monthlyPatientRecords(AlphaClinical.month()).length, "Patient Records"],
    ["fa-users-gear", accounts.total, "Registered Clinic Accounts"],
    ["fa-file-circle-check", overview.pendingForms, "Pending Medical Forms"],
    ["fa-pills", overview.stock.length, "Medicines"],
    ["fa-boxes-stacked", overview.supplyStock.length, "Supplies"],
    ["fa-triangle-exclamation", overview.alerts.length + overview.supplyAlerts.length, "Stock Alerts"],
  ].map(([icon, count, label], index) => metric(icon, count, label, "#0f766e", "#d4f4ed", index === 0 ? "Registered this month" : index === 1 ? `${accounts.clinic} clinic · ${accounts.patients} patients` : "")).join("");
  return `<div class="dashboard-page" data-dashboard-role="${esc(state.role)}"><div class="dashboard-welcome-sticky"><div class="welcome-banner"><div class="welcome-copy"><span class="portal-kicker">${portalTitle}</span><h2>Welcome back, ${esc(userName)}!</h2><div class="portal-pills"><span>ACCOUNT: ${esc(portalAccount)}</span><span>ROLE: ${esc(portalRole)}</span></div></div><div class="welcome-brand">${portalLogo}</div></div></div><div class="dashboard-scroll-content"><div class="metrics-grid">${metrics}</div>${analytics}${renderDashboardMonthlyAnalytics()}${renderDashboardRecentActivity()}</div></div>`;
}

function renderDoctorDashboard(overview = dashboardOverviewModel()) {
  const user = currentUser(), profile = activeProfile();
  return `<div class="dashboard-page" data-dashboard-role="doctor"><div class="dashboard-welcome-sticky"><div class="welcome-banner"><div class="welcome-copy"><span class="portal-kicker">ALPHASTAR DOCTOR PORTAL</span><h2>Welcome back, ${esc(user.shortName)}!</h2><div class="portal-pills"><span>ACCOUNT: ${esc(profile.accountId || profile.id || state.firebase?.uid || "Alpha Star")}</span><span>ROLE: Doctor</span></div></div><div class="welcome-brand"><img class="welcome-brand-logo" src="${esc(dashboardLogoSrc())}" alt="Alphastar logo" /></div></div></div><div class="dashboard-scroll-content">${AlphaDashboardOverview.renderPerformance(overview)}${renderDashboardRecentActivity()}</div></div>`;
}

function infoBlock(title, rows) {
  return `<div class="info-block"><h4>${title}</h4><div class="info-list">${rows.map((r) => infoRow(...r)).join("")}</div></div>`;
}
function stockDialog(id, mode) {
  const item = data.inventory.find(row => String(row.id) === String(id)), view = state.inventoryDetailView;
  if (!item) return toast("Medicine record was not found.", "error");
  if (state.screen !== "app" || !["admin", "staff"].includes(state.role) || !["add", "remove"].includes(mode)) return toast("This stock action is not available for your account.", "error");
  const modal = modalRoot.querySelector(".inventory-detail-modal");
  if (!modal || !view || view.id !== String(id) || view.owner !== state.firebase?.uid || view.generation !== (state.syncGeneration || 0) || state.inventoryStockAction || !state.firebase?.idToken) return false;
  if (mode === "remove" && !(Number(item.stock) > 0)) return toast("This medicine is out of stock.", "error");
  state.inventoryStockAction = { id: String(id), mode, view, modal, owner: view.owner, generation: view.generation, quantity: "1",
    requestId: "inventory_" + Date.now() + "_" + Math.random().toString(36).slice(2), saving: false, error: "" };
  const layer = document.createElement("div"); layer.className = "queue-action-layer inventory-stock-layer";
  modal.append(layer); modal.setAttribute("aria-modal", "false");
  for (const child of modal.children) if (child !== layer) child.inert = true;
  layer.addEventListener("keydown", event => {
    if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); cancelInventoryStockAction(); return; }
    if (event.key !== "Tab") return;
    const controls = [...layer.querySelectorAll("button:not([disabled]), input:not([disabled])")], index = controls.indexOf(document.activeElement);
    if (!controls.length) { event.preventDefault(); return; }
    if (event.shiftKey && index <= 0 || !event.shiftKey && (index < 0 || index === controls.length - 1)) { event.preventDefault(); controls[event.shiftKey ? controls.length - 1 : 0].focus(); }
    event.stopPropagation();
  });
  renderInventoryStockAction(); return true;
}
function renderInventoryStockAction() {
  const action = state.inventoryStockAction, layer = modalRoot.querySelector(".inventory-stock-layer");
  const item = data.inventory.find(row => String(row.id) === action?.id);
  if (!action || !layer || !item) return;
  const label = action.mode === "add" ? "Add Stock" : "Remove Stock", disabled = action.saving ? "disabled" : "";
  layer.innerHTML = `<section class="queue-action-confirmation inventory-stock-confirmation" role="alertdialog" aria-modal="true" aria-labelledby="inventoryStockTitle" aria-busy="${action.saving}" tabindex="-1"><header class="inventory-stock-heading"><h3 id="inventoryStockTitle">${label}</h3><button type="button" class="modal-close" data-inventory-stock-cancel aria-label="Back to Manage" ${disabled}></button></header><div class="inventory-stock-summary"><strong>${esc(item.name)}</strong><span>${esc(item.id)} · ${Number(item.stock)} ${esc(item.unit || "units")}</span></div><form id="inventoryStockForm"><div class="form-group"><label for="stockQty">Quantity</label><input id="stockQty" type="number" min="1" step="1" max="${action.mode === "add" ? 9999 : Math.min(9999, Number(item.stock))}" value="${esc(action.quantity)}" required ${disabled}></div>${action.error ? `<p class="queue-action-error" role="alert">${esc(action.error)}</p>` : ""}<div class="queue-action-confirm-buttons"><button type="button" class="btn btn-secondary" data-inventory-stock-cancel ${disabled}>Cancel</button><button type="submit" class="btn" aria-busy="${action.saving}" ${disabled}>${action.saving ? "Saving..." : label}</button></div></form></section>`;
  layer.querySelector("form").addEventListener("submit", event => { event.preventDefault(); event.stopImmediatePropagation(); void submitInventoryStockAction(); });
  layer.querySelector("#stockQty").addEventListener("input", event => { action.quantity = event.target.value; });
  (layer.querySelector("#stockQty:not([disabled])") || layer.querySelector("section")).focus();
}
function cancelInventoryStockAction({ force = false } = {}) {
  const action = state.inventoryStockAction, modal = modalRoot.querySelector(".inventory-detail-modal");
  if (!action || action.saving && !force || modal !== action.modal) return false;
  modal.querySelector(".inventory-stock-layer")?.remove();
  for (const child of modal.children) child.inert = false;
  modal.setAttribute("aria-modal", "true"); delete state.inventoryStockAction;
  if (state.inventoryDetailView === action.view && data.inventory.some(row => String(row.id) === action.id)) inventoryDetailDialog(action.id, { refresh: true });
  (modal.querySelector('[data-mode="' + action.mode + '"]:not([disabled])') || modal.querySelector("[data-close-modal]"))?.focus();
  return true;
}
async function submitInventoryStockAction() {
  const action = state.inventoryStockAction;
  if (!action || action.saving) return false;
  const isCurrent = () => state.screen === "app" && ["admin", "staff"].includes(state.role) && state.inventoryStockAction === action && state.inventoryDetailView === action.view && action.owner === state.firebase?.uid && action.generation === (state.syncGeneration || 0) && modalRoot.querySelector(".inventory-detail-modal") === action.modal;
  if (!isCurrent()) return false;
  action.quantity = action.modal.querySelector("#stockQty")?.value || action.quantity;
  const quantity = Number(action.quantity);
  action.saving = true; action.error = ""; renderInventoryStockAction();
  try {
    if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > 9999) throw Error("Enter a whole quantity from 1 to 9,999.");
    if (!state.firebase?.idToken || !window.AlphaFirebase?.updateInventoryStock) throw Error("Restart or update the clinic backend before saving stock.");
    await ensureFirebaseSession(); if (!isCurrent()) return false;
    const result = await AlphaFirebase.updateInventoryStock(state.firebase.idToken, action.id, { requestId: action.requestId, mode: action.mode, quantity });
    if (!isCurrent()) return false;
    if (result?.ok !== true || result.item?.id !== action.id || !Number.isSafeInteger(result.item.stock) || result.item.stock < 0 || !result.transaction?.id || result.transaction.medicineId !== action.id || result.transaction.requestId !== action.requestId || result.transaction.quantity !== (action.mode === "add" ? quantity : -quantity)) throw Error("The server did not confirm this stock change. Retry this request or refresh Manage.");
    const item = data.inventory.find(row => String(row.id) === action.id);
    if (!item) throw Error("Medicine record was removed. Close Manage and refresh inventory.");
    Object.assign(item, result.item);
    data.transactions = [result.transaction, ...data.transactions.filter(row => row.id !== result.transaction.id)];
    state.pendingRemoteData = null; state.liveChangePending = true;
    save({ sync: false }); setSyncStatus("live", "Stock updated");
    cancelInventoryStockAction({ force: true }); render({ keepWorkspaceScroll: true }); scheduleRealtimePoll(250);
    toast("Stock updated."); return true;
  } catch (error) {
    if (isCurrent()) { action.saving = false; action.error = AlphaFirebase.friendlyError(error); renderInventoryStockAction(); }
    return false;
  } finally { action.saving = false; }
}
function consultationDialog(patientId) {
  showModal({
    title: "Add Consultation",
    wide: true,
    body: `<div class="form-row three"><div class="form-group"><label>Date *</label><input id="consultDate" type="date" value="${todayISO}" required></div><div class="form-group"><label>Time *</label><input id="consultTime" type="time" value="09:00" required></div><div class="form-group"><label>Doctor *</label><input id="consultDoctor" required></div></div><div class="form-row"><div class="form-group"><label>Chief Complaint *</label><textarea id="consultComplaint" required></textarea></div><div class="form-group"><label>Vitals</label><textarea id="consultVitals"></textarea></div></div><div class="form-row"><div class="form-group"><label>Findings & Diagnosis *</label><textarea id="consultFindings" required></textarea></div><div class="form-group"><label>Treatment & Recommendation *</label><textarea id="consultTreatment" required></textarea></div></div>`,
    footer: `<button class="btn btn-secondary" data-close-modal>Cancel</button><button class="btn" data-confirm="consultation" data-id="${patientId}"><i class="fa-solid fa-floppy-disk"></i> Save Consultation</button>`,
  });
}
function labDialog(patientId) {
  showModal({
    title: "Add Lab Result",
    body: `<div class="form-row"><div class="form-group"><label>Test Name *</label><input id="labTest" required></div><div class="form-group"><label>Test Date *</label><input id="labDate" type="date" value="${todayISO}" required></div></div><div class="form-group"><label>Result *</label><textarea id="labResult" required></textarea></div><div class="form-row"><div class="form-group"><label>Remarks</label><input id="labRemarks"></div><div class="form-group"><label>Doctor *</label><input id="labDoctor" required></div></div>`,
    footer: `<button class="btn btn-secondary" data-close-modal>Cancel</button><button class="btn" data-confirm="lab" data-id="${patientId}"><i class="fa-solid fa-floppy-disk"></i> Save Result</button>`,
  });
}
function prescriptionDialog(patientId) {
  showModal({
    title: "Add Prescription",
    wide: true,
    body: `<div class="form-row three"><div class="form-group"><label>Medicine *</label><input id="rxMedicine" required></div><div class="form-group"><label>Dosage *</label><input id="rxDosage" required></div><div class="form-group"><label>Frequency *</label><input id="rxFrequency" required></div></div><div class="form-row three"><div class="form-group"><label>Duration *</label><input id="rxDuration" required></div><div class="form-group"><label>Prescribed By *</label><input id="rxDoctor" required></div><div class="form-group"><label>Date *</label><input id="rxDate" type="date" value="${todayISO}" required></div></div><div class="form-group"><label>Instructions</label><textarea id="rxInstructions"></textarea></div>`,
    footer: `<button class="btn btn-secondary" data-close-modal>Cancel</button><button class="btn" data-confirm="prescription" data-id="${patientId}"><i class="fa-solid fa-floppy-disk"></i> Save Prescription</button>`,
  });
}
function confirmInventoryDeletion(kind, id) {
  if (state.screen !== "app" || state.page !== "inventory" || !["admin", "doctor"].includes(desktopWorkspaceRole()) || !state.firebase?.idToken || state.inventoryDeleteAction || state.inventoryStockAction) return false;
  const collection = kind === "supply" ? "supplies" : "inventory", view = kind === "supply" ? state.supplyDetailView : state.inventoryDetailView;
  const modal = modalRoot.querySelector(kind === "supply" ? ".supply-detail-modal" : ".inventory-detail-modal:not(.supply-detail-modal)");
  const item = data[collection].find(row => String(row.id) === String(id));
  if (!item || !modal || view?.id !== String(id) || view.owner !== state.firebase.uid || view.generation !== (state.syncGeneration || 0)) return false;
  state.inventoryDeleteAction = { kind, id: String(id), collection, modal, owner: view.owner, generation: view.generation, saving: false, error: "" };
  const layer = document.createElement("div"); layer.className = "queue-action-layer inventory-delete-layer";
  modal.append(layer); modal.setAttribute("aria-modal", "false");
  for (const child of modal.children) if (child !== layer) child.inert = true;
  layer.addEventListener("keydown", event => {
    if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); cancelInventoryDeletion(); }
    if (event.key === "Tab") {
      const controls = [...layer.querySelectorAll("button:not([disabled])")], index = controls.indexOf(document.activeElement);
      if (!controls.length) { event.preventDefault(); return; }
      if (event.shiftKey && index <= 0 || !event.shiftKey && (index < 0 || index === controls.length - 1)) { event.preventDefault(); controls[event.shiftKey ? controls.length - 1 : 0].focus(); }
      event.stopPropagation();
    }
  });
  renderInventoryDeletion(); return true;
}
function renderInventoryDeletion() {
  const action = state.inventoryDeleteAction, layer = action?.modal.querySelector(".inventory-delete-layer");
  if (!action || !layer) return;
  const label = action.kind === "supply" ? "Supply" : "Medicine", item = data[action.collection].find(row => String(row.id) === action.id);
  const reference = action.kind === "supply" ? supplyDisplayId(action.id) : action.id;
  const disabled = action.saving ? "disabled" : "";
  layer.innerHTML = '<section class="queue-action-confirmation inventory-stock-confirmation" role="alertdialog" aria-modal="true" aria-labelledby="inventoryDeleteTitle" tabindex="-1"><h3 id="inventoryDeleteTitle">Delete ' + label + '?</h3><p class="confirm-copy">Remove <strong>' + esc(item?.name || reference) + '</strong> (' + esc(reference) + ') from active inventory? Stock transaction history will be kept.</p>' + (action.error ? '<p class="queue-action-error" role="alert">' + esc(action.error) + '</p>' : '') + '<div class="queue-action-confirm-buttons"><button type="button" class="btn btn-secondary" data-inventory-delete-cancel ' + disabled + '>Cancel</button><button type="button" class="btn btn-danger" data-inventory-delete-confirm aria-busy="' + action.saving + '" ' + disabled + '>' + (action.saving ? 'Deleting...' : 'Delete ' + label) + '</button></div></section>';
  (layer.querySelector("[data-inventory-delete-cancel]:not([disabled])") || layer.querySelector("section"))?.focus();
}
function cancelInventoryDeletion() {
  const action = state.inventoryDeleteAction;
  if (!action || action.saving) return false;
  action.modal.querySelector(".inventory-delete-layer")?.remove();
  for (const child of action.modal.children) child.inert = false;
  action.modal.setAttribute("aria-modal", "true"); delete state.inventoryDeleteAction;
  action.modal.querySelector(action.kind === "supply" ? "[data-supply-delete]" : "[data-inventory-delete]")?.focus(); return true;
}
async function submitInventoryDeletion() {
  const action = state.inventoryDeleteAction;
  if (!action || action.saving) return false;
  const isCurrent = () => state.screen === "app" && state.page === "inventory" && state.inventoryView === (action.kind === "supply" ? "supplies" : "medicine") && ["admin", "doctor"].includes(desktopWorkspaceRole()) && state.inventoryDeleteAction === action && action.owner === state.firebase?.uid && action.generation === (state.syncGeneration || 0) && action.modal.isConnected;
  if (!isCurrent()) return false;
  action.saving = true; action.error = ""; renderInventoryDeletion();
  try {
    const api = action.kind === "supply" ? window.AlphaFirebase?.deleteSupplyItem : window.AlphaFirebase?.deleteMedicineItem;
    if (!api) throw Error("Update the desktop app and backend before deleting inventory.");
    await ensureFirebaseSession(); if (!isCurrent()) return false;
    const result = await api(state.firebase.idToken, action.id);
    if (!isCurrent()) return false;
    if (result?.ok !== true || result.id !== action.id) throw Error("The server did not confirm deletion. Refresh and try again.");
    data[action.collection] = data[action.collection].filter(row => String(row.id) !== action.id);
    state.pendingRemoteData = null; state.liveChangePending = true; save({ sync: false });
    action.saving = false; cancelInventoryDeletion(); closeModal(); state.subview = "list"; state.selectedId = null;
    render({ keepWorkspaceScroll: true }); scheduleRealtimePoll(250);
    toast((action.kind === "supply" ? "Supply" : "Medicine") + " deleted. Stock history has been kept."); return true;
  } catch (error) { if (isCurrent()) { action.saving = false; action.error = AlphaFirebase.friendlyError(error); renderInventoryDeletion(); } }
  finally {
    if (state.inventoryDeleteAction === action && !isCurrent()) {
      delete state.inventoryDeleteAction;
      action.modal.closest(".modal-backdrop")?.remove();
      if (state.inventoryDetailView?.owner === action.owner) delete state.inventoryDetailView;
      if (state.supplyDetailView?.owner === action.owner) delete state.supplyDetailView;
    }
  }
  return false;
}
function inventoryDetailDialog(id, { refresh = false } = {}) {
  const item = data.inventory.find(entry => String(entry.id) === String(id));
  if (!item) return toast("Medicine record was not found.", "error");
  if (state.screen !== "app" || !["admin", "staff", "doctor"].includes(state.role)) return false;
  const existing = refresh && state.inventoryDetailView?.id === String(id) ? modalRoot.querySelector(".inventory-detail-modal") : null;
  if (state.inventoryDeleteAction || !existing && state.inventoryStockAction) return false;
  const reference = esc(item.id), noStock = !(Number(item.stock) > 0);
  const actions = `${["admin", "staff"].includes(state.role) ? `<button type="button" class="btn" data-stock="${reference}" data-mode="add">Add Stock</button><button type="button" class="btn btn-secondary" data-stock="${reference}" data-mode="remove" ${noStock ? 'disabled title="Out of stock"' : ""}>Remove Stock</button>` : ""}${state.role === "admin" ? `<button type="button" class="btn btn-secondary" data-inventory-edit="${reference}">Edit Medicine</button>` : ""}${["admin", "doctor"].includes(desktopWorkspaceRole()) ? `<button type="button" class="btn btn-danger" data-inventory-delete="${reference}">Delete Medicine</button>` : ""}`;
  const content = {
    title: "Manage Medicine", wide: true, className: "inventory-detail-modal",
    body: `<div class="inventory-detail-hero"><div><span class="portal-kicker">MEDICINE INVENTORY</span><h3>${esc(item.name)}</h3><span class="inventory-detail-reference"><span>Medicine ID:</span><strong>${reference}</strong></span></div>${statusBadge(stockStatus(item))}</div>${item.sampleData === true ? '<p class="inventory-sample-note">Demo record: stock and expiry dates are fictional sample values, not physical clinic stock.</p>' : ""}<div class="detail-grid inventory-detail-grid"><div class="inventory-detail-column">${infoBlock("Medicine information", [["Medicine name", esc(item.name)], ["Generic name", esc(item.generic || "Not recorded")], ["Category", esc(item.category || "None")], ["Unit", esc(item.unit || "Not recorded")]])}${infoBlock("Supply", [["Supplier", esc(item.supplier || "Not recorded")], ["Expiration", fmtDate(item.expiry)], ["Storage Location", esc(item.location || "Not recorded")]])}</div>${infoBlock("Stock", [["Available", `${item.stock} ${esc(item.unit || "units")}`], ["Reorder level", item.reorder], ["Status", cap(stockStatus(item))]])}</div>`,
    footer: `<div class="inventory-dialog-actions">${actions}</div><button type="button" class="btn btn-secondary" data-close-modal>Close</button>`,
  };
  if (existing) { existing.querySelector(".modal-body").innerHTML = content.body; existing.querySelector(".modal-footer").innerHTML = content.footer; }
  else {
    showModal(content);
    state.inventoryDetailView = { id: String(id), owner: state.firebase?.uid || "", generation: state.syncGeneration || 0 };
  }
  return true;
}
function appointmentDecisionDialog(id, mode) {
  const appointment = data.appointments.find((item) => item.id === id);
  const rejecting = mode === "rejected";
  showModal({
    title: rejecting
      ? `Reject ${appointment.ref}?`
      : `Cancel ${appointment.ref}?`,
    body: `<p class="confirm-copy">${rejecting ? "Explain why this appointment cannot be approved." : "Enter a reason so staff can communicate the cancellation clearly."}</p><div class="form-group"><label>${rejecting ? "Rejection" : "Cancellation"} reason *</label><textarea id="decisionReason" minlength="5" required></textarea></div>`,
    footer: `<button class="btn btn-secondary" data-close-modal>Keep Appointment</button><button class="btn btn-danger" data-confirm="appointmentDecision" data-id="${id}|${mode}">${rejecting ? "Reject" : "Cancel Appointment"}</button>`,
  });
}
async function handleConfirm(action, id) {
  if (action === "deletePatientRecord") return removeSelectedPatientRecord(id);
  if (action === 'smpeBackDiscard') {
    const request = state.smpeBackRequest;
    if (!request || request.selected !== state.smpeSelection || request.selected?.key !== id || request.owner !== state.firebase?.uid || request.generation !== (state.syncGeneration || 0)) return closeModal();
    if (state.smpeSaving) return toast('Please wait for the medical form save to finish.');
    closeModal({ preserveDraft: false });
    return backFromSmpeForm(true);
  }
  if (action === 'smpeCancelEdit') { if (state.smpeSelection?.key === id) { closeModal(); return cancelSmpeEdit(true); } return closeModal(); }
  if (action === "exitApp") {
    persistVisibleFormDrafts();
    closeModal();
    if (window.desktopBridge?.exitApp) return window.desktopBridge.exitApp();
    window.close();
    return;
  }
  if (action === "logout") {
    persistVisibleFormDrafts();
    closeModal();
    if (!(await saveDirtyProfileBeforeLogout())) return;
    clearTimeout(remoteSaveTimer);
    if (
      state.firebase?.idToken &&
      window.AlphaFirebase &&
      state.localChangesPending
    ) {
      await syncFirebaseData();
      if (state.localChangesPending) {
        toast(
          "Your latest changes are waiting to sync. Reconnect before signing out.",
          "error",
        );
        return;
      }
    }
    if (state.firebase?.idToken && window.AlphaFirebase?.logoutStaffSession) {
      await AlphaFirebase.logoutStaffSession(
        state.firebase.idToken,
        currentDesktopSession(),
      ).catch((error) => console.warn("Desktop session logout failed:", error));
    }
    return completeDesktopLogout();
  }
  if (action === "discardForm") {
    clearVisibleFormDrafts();
    state.formDirty = false;
    state.subview = "list";
    state.selectedId = null;
    closeModal();
    return render();
  }
  if (action === "navigateDiscard") {
    clearVisibleFormDrafts();
    state.formDirty = false;
    state.page = id;
    state.logsMenuOpen = state.page === 'logs';
    state.reportsMenuOpen = false;
    state.recordsMenuOpen = state.page === "records";
    if (state.page === "patient-records") state.medicalRecordsView = "patients";
    if (state.page === "records") {
      if (!["approval", "history", "mape", "mape_history"].includes(state.medicalRecordsView)) state.medicalRecordsView = "approval";
      state.smpeSelection = null;
    }
    state.filter = id === "schedule" ? "doctors" : "all";
    state.search = "";
    state.subview = "list";
    state.selectedId = null;
    state.pendingNav = null;
    state.appointmentsMenuOpen = false;
    closeModal();
    return renderAtWorkspaceTop();
  }
  if (action === "workspaceReportDiscard") return openWorkspaceReportSection(id, true);
  if (action === "accessViewDiscard") {
    clearVisibleFormDrafts();
    state.formDirty = false;
    return openAccountAccess(id);
  }
  if (action === "inventoryViewDiscard") {
    if (!canAccessDesktopPage("inventory") || !inventoryViewOptions().some(([view]) => view === id)) return;
    if (state.supplySaving || state.supplyStockSaving) return toast("Please wait for the supply changes to finish saving.");
    clearVisibleFormDrafts();
    state.formDirty = false;
    closeModal({ preserveDraft: false });
    return openInventoryView(id);
  }
  if (action === 'systemLogSectionDiscard') {
    const request = state.systemLogNavRequest;
    if (!request || request.section !== id || request.owner !== state.firebase?.uid || request.generation !== (state.syncGeneration || 0) || state.screen !== 'app' || state.role !== 'admin' || !canAccessDesktopPage('logs')) return false;
    if (state.systemLogExportBusy || state.smpeSaving || state.medicineSaving || state.supplySaving || state.supplyStockSaving || state.inventoryDeleteAction?.saving || document.querySelector('#profileForm')?.dataset.profileBusy || state.profilePhotoOperation) return false;
    clearVisibleFormDrafts(); state.formDirty = false; closeModal({ preserveDraft: false });
    return openSystemLogSection(id);
  }
  if (action === "supplyBackDiscard") {
    if (!canAccessDesktopPage("inventory") || state.page !== "inventory" || state.inventoryView !== "supplies") return;
    if (state.supplySaving || state.supplyStockSaving) return toast("Please wait for the supply changes to finish saving.");
    clearVisibleFormDrafts();
    state.formDirty = false;
    closeModal({ preserveDraft: false });
    return returnFromSupplyView();
  }
  if (action === "medicineBackDiscard") {
    if (state.screen !== "app" || state.page !== "inventory" || state.inventoryView !== "medicine" || state.subview !== "form" || state.role !== "admin" || !state.selectedId || String(state.selectedId) !== String(id)) return false;
    clearVisibleFormDrafts();
    state.formDirty = false;
    closeModal({ preserveDraft: false });
    return returnToMedicineManage();
  }
  if (action === "medicalRecordsViewDiscard") {
    clearVisibleFormDrafts();
    state.formDirty = false;
    return openMedicalRecordsView(id);
  }
  if (action === "scheduleMenuDiscard") {
    clearVisibleFormDrafts();
    state.formDirty = false;
    state.page = "schedule";
    state.filter = "doctors";
    state.search = "";
    state.subview = "list";
    state.selectedId = null;
    closeModal();
    state.scheduleMenuOpen = true;
    state.recordsMenuOpen = false;
    state.accessMenuOpen = false;
    state.appointmentsMenuOpen = false;
    return render();
  }
  if (action === "appointmentsMenuDiscard") {
    clearVisibleFormDrafts();
    state.formDirty = false;
    state.page = "appointments";
    state.filter = "all";
    state.search = "";
    state.subview = "list";
    state.selectedId = null;
    state.appointmentView = "mobile";
    closeModal();
    state.recordsMenuOpen = false;
    state.appointmentsMenuOpen = false;
    state.scheduleMenuOpen = false;
    state.accessMenuOpen = false;
    return render();
  }
  if (action === "filterDiscard") {
    clearVisibleFormDrafts();
    state.formDirty = false;
    state.filter = id;
    closeModal();
    return render();
  }
  if (action === "toggleStaff") {
    const staff = data.staff.find((item) => item.id === id);
    if (!staff) return toast("Staff account was not found.", "error");
    if (
      !staff.userId ||
      !state.firebase?.idToken ||
      !window.AlphaFirebase?.updateStaffAccount
    ) {
      closeModal();
      toast(
        "This account is not connected to the secure Firebase staff record. Reload the account list and try again.",
        "error",
      );
      return;
    }
    const nextStatus = staff.status === "active" ? "inactive" : "active";
    closeModal();
    setSyncStatus("saving", "Saving account");
    try {
      await renewSecureDesktopSession();
      const accountType = clinicAccountTypeLabel(staff);
      const result = await AlphaFirebase.updateStaffAccount(
        state.firebase.idToken,
        staff.userId,
        {
          address: staff.address || "",
          contact: staff.contact || "",
          jobTitle: clinicJobTitleForAccountType(accountType),
          name: staff.name || "",
          photoURL: staff.photoURL || "",
          schedule: staff.schedule || "",
          status: nextStatus,
        },
      );
      const savedProfile = result?.profile || {};
      const savedStatus =
        savedProfile.status ||
        (savedProfile.active === false ? "inactive" : nextStatus);
      Object.assign(staff, {
        active: savedStatus !== "inactive",
        accountId:
          savedProfile.publicId ||
          savedProfile.accountId ||
          savedProfile.adminId ||
          savedProfile.doctorId ||
          savedProfile.nurseId ||
          savedProfile.staffId ||
          staff.accountId ||
          staff.id,
        contact: savedProfile.contact ?? staff.contact,
        name: savedProfile.name ?? staff.name,
        role: savedProfile.jobTitle ?? staff.role,
        schedule: savedProfile.schedule ?? staff.schedule,
        status: savedStatus === "inactive" ? "inactive" : "active",
      });
      save({ sync: false });
      setSyncStatus("live", "Account saved");
      toast(`${staff.name} is now ${staff.status}.`);
      render();
      scheduleRealtimePoll(250);
    } catch (error) {
      console.warn(error);
      setSyncStatus("error", "Account save failed");
      toast(AlphaFirebase.friendlyError(error), "error");
    }
    return;
  }
  if (action === "togglePatientAccess") {
    const [userId, mode] = String(id || "").split("|");
    return changePatientAccountAccess(userId, mode);
  }
  if (action === "resetPassword") {
    const staff = data.staff.find((item) => item.id === id);
    if (!staff?.email) {
      closeModal();
      toast("This account does not have a valid reset email.", "error");
      return;
    }
    closeModal();
    try {
      await AlphaFirebase.requestPasswordReset(staff.email);
      toast(`Password reset link sent to ${staff.email}.`);
    } catch (resetError) {
      console.warn(resetError);
      toast(AlphaFirebase.friendlyError(resetError), "error");
    }
    return;
  }
  if (action === "requestAccountDeletion") return beginStaffAccountDeletion(id);
  if (action === "deleteStaff") {
    closeModal();
    toast(
      "Clinic accounts are saved in Firebase Authentication. To remove access safely, mark the account inactive instead.",
      "error",
    );
    return;
  }
  if (action === "deleteInventory") {
    return false;
  }
  if (action === "deleteSchedule") {
    data.schedules = data.schedules.filter((x) => x.id !== id);
    if (
      state.scheduleDoctor !== "all" &&
      !data.schedules.some((schedule) => schedule.doctor === state.scheduleDoctor)
    ) {
      state.scheduleDoctor = "all";
    }
    save();
    closeModal();
    toast("Doctor schedule deleted.");
    return render();
  }
  if (action === "queueStatus") {
    const [qid, status] = id.split("|");
    return beginQueueActionConfirmation(qid, status);
  }
  if (action === "appointmentStatus") {
    const [aid, status] = id.split("|");
    const appointment = data.appointments.find((x) => String(x.id) === String(aid));
    if (!appointment) {
      closeModal();
      toast("Appointment was not found.", "error");
      return;
    }
    // A new booking or a patient reschedule request must never reach the
    // approval API without the staff-selected destination.
    if (
      ["pending", "reschedule_requested"].includes(appointmentStatus(appointment)) &&
      ["approved", "confirmed", "scheduled"].includes(status)
    ) {
      closeModal();
      return appointmentDestinationDialog(aid, status);
    }
    closeModal();
    setSyncStatus("saving", "Updating appointment");
    try {
      const response = await persistAppointmentDecision(appointment, status);
      if (["checked_in", "in_progress", "in_service", "in_consultation", "serving"].includes(status)) await addCheckedInAppointmentToQueue(response.appointment);
      save({ sync: false });
      setSyncStatus("live", "Appointments live");
      toast(`Appointment marked ${cap(response.appointment.status)}.`);
      return render();
    } catch (error) {
      console.warn(error);
      setSyncStatus("error", "Appointment update failed");
      toast(error.message || "The appointment could not be updated.", "error");
      return render();
    }
  }
  if (action === "appointmentApprove") {
    const [aid, status] = id.split("|");
    const appointment = data.appointments.find((item) => String(item.id) === String(aid));
    const floor = document.querySelector("#appointmentDestinationFloor")?.value.trim() || "";
    const room = document.querySelector("#appointmentDestinationRoom")?.value.trim() || "";
    if (!appointment) return toast("Appointment was not found.", "error");
    const homeService = isHomeServiceAppointment(appointment);
    if (!homeService && (!floor || !room)) return toast("Choose a destination floor and enter the destination room.", "error");
    const isRescheduleRequest = appointmentStatus(appointment) === "reschedule_requested";
    if (isRescheduleRequest && !appointment.requestedScheduledAt) {
      return toast("This reschedule request has no requested date and time. Choose another time instead.", "error");
    }
    closeModal();
    setSyncStatus("saving", "Approving appointment");
    try {
      isRescheduleRequest
        ? await approveRequestedAppointmentReschedule(appointment, { floor, room })
        : await persistAppointmentDecision(appointment, status, "", { floor, room });
      save({ sync: false });
      setSyncStatus("live", "Patient notified");
      toast(homeService ? "Home-service appointment approved and the patient was notified." : "Appointment approved and the patient was notified of the destination.");
      return render();
    } catch (error) {
      console.warn(error);
      setSyncStatus("error", "Appointment approval failed");
      toast(error.message || "The appointment could not be approved.", "error");
      return render();
    }
  }
  if (action === "appointmentCancel") {
    const appointment = data.appointments.find((x) => String(x.id) === String(id));
    const reason = document.querySelector("#decisionReason")?.value.trim() || "";
    if (!appointment) {
      closeModal();
      toast("Appointment was not found.", "error");
      return;
    }
    closeModal();
    setSyncStatus("saving", "Cancelling appointment");
    try {
      await persistAppointmentDecision(appointment, "cancelled", reason);
      save({ sync: false });
      setSyncStatus("live", "Appointments live");
      toast("Appointment cancelled.");
      return render();
    } catch (error) {
      console.warn(error);
      setSyncStatus("error", "Appointment cancel failed");
      toast(error.message || "The appointment could not be cancelled.", "error");
      return render();
    }
  }
  if (action === "appointmentDecision") {
    const [appointmentId, status] = id.split("|");
    const reason = document.querySelector("#decisionReason")?.value.trim();
    if (!reason || reason.length < 5)
      return toast("Enter a clear reason with at least 5 characters.", "error");
    const appointment = data.appointments.find(
      (item) => item.id === appointmentId,
    );
    if (!appointment) return toast("Appointment was not found.", "error");
    closeModal();
    setSyncStatus("saving", "Updating appointment");
    try {
      await persistAppointmentDecision(appointment, status, reason);
      save({ sync: false });
      setSyncStatus("live", "Appointments live");
      toast(`Appointment ${status}.`);
    } catch (error) {
      setSyncStatus("error", "Appointment update failed");
      toast(error.message || "The appointment could not be updated.", "error");
    }
    return render();
  }
  if (action === "arrived") {
    const a = data.appointments.find((x) => x.id === id);
    if (!a) {
      closeModal();
      toast("Appointment was not found.", "error");
      return render();
    }
    closeModal();
    setSyncStatus("saving", "Checking in patient");
    try {
      const response = await persistAppointmentDecision(a, "checked_in");
      await addCheckedInAppointmentToQueue(response.appointment);
      await loadFirebaseData({ renderAfter: false, silent: true });
      setSyncStatus("live", "Appointments live");
      toast("Patient check-in recorded.");
      scheduleRealtimePoll(250);
    } catch (error) {
      setSyncStatus("error", "Check-in failed");
      toast(error.message || "Could not check in the patient. Please try again.", "error");
    }
    return render();
  }
  if (action === "stock") {
    const pending = state.inventoryStockAction;
    if (!pending || id !== pending.id + "|" + pending.mode) return false;
    return submitInventoryStockAction();
  }
  if (action === "reschedule") {
    const a = data.appointments.find((x) => x.id === id);
    const newDate = document.querySelector("#newDate")?.value;
    const [timeSlotId = "", startTime = "", endTime = ""] = String(
      document.querySelector("#newSlot")?.value || "",
    ).split("|");
    if (!a) {
      closeModal();
      toast("Appointment was not found.", "error");
      return;
    }
    if (!newDate || !timeSlotId || !startTime || !endTime)
      return toast("Choose an available appointment date and time slot.", "error");
    closeModal();
    setSyncStatus("saving", "Rescheduling appointment");
    try {
      await persistAppointmentReschedule(a, newDate, startTime);
      save({ sync: false });
      setSyncStatus("live", "Appointments live");
      toast("Appointment rescheduled.");
      return render();
    } catch (error) {
      console.warn(error);
      setSyncStatus("error", "Reschedule failed");
      toast(error.message || "The appointment could not be rescheduled.", "error");
      return render();
    }
  }
  if (action === "attendance") {
    const now = new Date().toLocaleTimeString("en-PH", {
      hour: "2-digit",
      hour12: true,
      minute: "2-digit",
    });
    if (id === "in") {
      state.timeIn = now;
      state.timeOut = "";
      localStorage.setItem("alpha-time-in", state.timeIn);
      localStorage.removeItem("alpha-time-out");
      closeModal();
      toast("Time in recorded successfully.");
    } else {
      state.timeOut = now;
      state.timeIn = "";
      localStorage.setItem("alpha-time-out", state.timeOut);
      localStorage.removeItem("alpha-time-in");
      closeModal();
      toast("Time out recorded successfully.");
    }
    return render();
  }
  if (action === "removePhoto") {
    closeModal();
    await saveProfilePhoto("", "Profile photo removed.");
    return;
  }
  if (action === "removeUnavailable") {
    data.availability.unavailable = data.availability.unavailable.filter(
      (date) => date !== id,
    );
    save();
    closeModal();
    toast("Unavailable date removed.");
    document.querySelector(`[data-remove-unavailable="${id}"]`)?.remove();
    return;
  }
  if (action === "consultation") {
    const patient = data.patients.find((item) => item.id === id);
    const entry = {
      id: uid("CONS"),
      date: document.querySelector("#consultDate")?.value,
      time: formatClockTime(document.querySelector("#consultTime")?.value),
      doctor: document.querySelector("#consultDoctor")?.value.trim(),
      complaint: document.querySelector("#consultComplaint")?.value.trim(),
      vitals: document.querySelector("#consultVitals")?.value.trim(),
      findings: document.querySelector("#consultFindings")?.value.trim(),
      treatment: document.querySelector("#consultTreatment")?.value.trim(),
    };
    if (
      !entry.date ||
      !entry.time ||
      !entry.doctor ||
      !entry.complaint ||
      !entry.findings ||
      !entry.treatment
    )
      return toast("Complete all required consultation fields.", "error");
    patient.consultations.unshift(entry);
    patient.last = entry.date;
    save();
    closeModal();
    toast("Consultation added to patient history.");
    return render();
  }
  if (action === "lab") {
    const patient = data.patients.find((item) => item.id === id);
    const entry = {
      id: uid("LAB"),
      test: document.querySelector("#labTest")?.value.trim(),
      date: document.querySelector("#labDate")?.value,
      result: document.querySelector("#labResult")?.value.trim(),
      remarks:
        document.querySelector("#labRemarks")?.value.trim() || "No remarks",
      doctor: document.querySelector("#labDoctor")?.value.trim(),
    };
    if (!entry.test || !entry.date || !entry.result || !entry.doctor)
      return toast("Complete all required laboratory fields.", "error");
    patient.labs.unshift(entry);
    save();
    closeModal();
    toast("Laboratory result saved.");
    return render();
  }
  if (action === "prescription") {
    const patient = data.patients.find((item) => item.id === id);
    const entry = {
      id: uid("RX"),
      medicine: document.querySelector("#rxMedicine")?.value.trim(),
      dosage: document.querySelector("#rxDosage")?.value.trim(),
      frequency: document.querySelector("#rxFrequency")?.value.trim(),
      duration: document.querySelector("#rxDuration")?.value.trim(),
      instructions:
        document.querySelector("#rxInstructions")?.value.trim() ||
        "As directed",
      doctor: document.querySelector("#rxDoctor")?.value.trim(),
      date: document.querySelector("#rxDate")?.value,
    };
    if (
      !entry.medicine ||
      !entry.dosage ||
      !entry.frequency ||
      !entry.duration ||
      !entry.doctor ||
      !entry.date
    )
      return toast("Complete all required prescription fields.", "error");
    patient.prescriptions.unshift(entry);
    save();
    closeModal();
    toast("Prescription saved.");
    return render();
  }
  if (action === "generic") {
    closeModal();
    toast(id);
    return render();
  }
}

function startDesktopApp() {
  try {
    // Check before the first clinical workspace render, including F5/relaunch.
    if (state.screen === "app") startDesktopIdleTimer();
    render();
    resumeFirebaseSession();
    resumeDesktopPinSession();
  } catch (error) {
    console.error("Alpha Star desktop failed to render after reload.", error);
    clearAppSession();
    state.screen = state.firebase?.uid && state.firebase?.refreshToken ? "otp" : "login";
    state.page = "dashboard";
    state.filter = "all";
    try {
      if (state.screen === "otp") renderOtp(); else renderFirebaseLogin();
      toast(state.screen === "otp" ? "The saved screen was reset. Enter your PIN to continue." : "The saved screen was reset. Please sign in again.", "error");
    } catch {
      app.innerHTML = `<main class="auth-page"><section class="auth-card"><h1 class="auth-title">Alpha Star Clinic</h1><p class="auth-subtitle">Please restart the desktop app and sign in again.</p></section></main>`;
    }
  }
}

initClinicalRecordsWorkspace();
startDesktopApp();

