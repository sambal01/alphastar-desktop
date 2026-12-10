(function () {
  const EXPECTED_PROJECT_ID = "alpha-star-clinic-mobile";
  const config = window.alphaFirebaseConfig || {};
  const apiBaseUrl = String(window.alphaApiBaseUrl || "").replace(/\/+$/, "");
  const authApiBaseUrl = String(window.alphaAuthApiBaseUrl || apiBaseUrl).replace(/\/+$/, "");
  const usesHostedStaffApi = authApiBaseUrl === "https://alphastar-staff-api.onrender.com/api";
  const loginConnectionLabel = usesHostedStaffApi
    ? "Cloud sign-in"
    : /^http:\/\/(?:127\.0\.0\.1|localhost)(?=[:/]|$)/i.test(authApiBaseUrl)
      ? "Local sign-in"
      : "Configured sign-in";
  const CLOUD_STARTUP_TIMEOUT_MS = 65000;
  const authBase = "https://identitytoolkit.googleapis.com/v1";
  const databaseBase = String(config.databaseURL || "").replace(/\/+$/, "");
  let lastSnapshot = null;
  let snapshotOwner = "";
  const collectionCache = window.AlphaLiveSync.createCollectionCache();
  const clinicCollections = ["users", "patientProfiles", "desktopPatientRecordRemovals", "staff", "appointments", "appointmentServices", "queueEntries", "medicalRecords", "notifications", "desktopNotificationReads", "services", "schedules", "clinicSettings", "inventory", "supplies", "stockTransactions", "supplyStockTransactions", "auditLogs"];

  function invalidateClinicData(paths = clinicCollections) {
    collectionCache.invalidate(paths.filter((path) => clinicCollections.includes(path)));
  }

  function resetClinicCache() {
    collectionCache.reset();
    lastSnapshot = null;
    snapshotOwner = "";
  }

  function acceptClinicData(remote) {
    lastSnapshot = clone(remote);
  }

  function clone(value) {
    return value === undefined ? undefined : JSON.parse(JSON.stringify(value));
  }

  function firebaseIdTokenClaims(idToken = "") {
    try {
      const payloadSegment = String(idToken).split(".")[1];
      if (!payloadSegment) return null;
      const normalized = payloadSegment.replace(/-/g, "+").replace(/_/g, "/");
      const padded = normalized.padEnd(
        Math.ceil(normalized.length / 4) * 4,
        "=",
      );
      return JSON.parse(atob(padded));
    } catch {
      return null;
    }
  }

  function firebaseUidFromIdToken(idToken) {
    const claims = firebaseIdTokenClaims(idToken);
    return String(claims?.user_id || claims?.sub || "");
  }

  function sessionUid(result = {}) {
    const session = result && typeof result === "object" ? result : {};
    return String(
      session.localId ||
        session.local_id ||
        session.user_id ||
        firebaseUidFromIdToken(session.idToken || session.id_token) ||
        "",
    );
  }

  function requiredSessionUid(result = {}) {
    const uid = sessionUid(result);

    if (!uid) {
      throw new Error(
        "Firebase session is missing its user identifier. Please sign in again.",
      );
    }

    return uid;
  }

  function configured() {
    return Boolean(
      config.apiKey &&
        config.projectId === EXPECTED_PROJECT_ID &&
        config.authDomain === `${EXPECTED_PROJECT_ID}.firebaseapp.com` &&
        databaseBase ===
          "https://alpha-star-clinic-mobile-default-rtdb.firebaseio.com" &&
        apiBaseUrl,
    );
  }

  function configurationError() {
    const missing = [
      ["FIREBASE_API_KEY", config.apiKey],
      ["FIREBASE_PROJECT_ID", config.projectId],
      ["FIREBASE_AUTH_DOMAIN", config.authDomain],
      ["FIREBASE_DATABASE_URL", databaseBase],
      ["ALPHASTAR_API_BASE_URL", apiBaseUrl],
    ]
      .filter(([, value]) => !value)
      .map(([name]) => name);

    if (missing.length > 0) {
      return `Missing desktop configuration: ${missing.join(", ")}. Restart the desktop app after updating .env.`;
    }
    if (config.projectId !== EXPECTED_PROJECT_ID) {
      return `Desktop is using ${config.projectId}; it must use ${EXPECTED_PROJECT_ID}.`;
    }
    if (config.authDomain !== `${EXPECTED_PROJECT_ID}.firebaseapp.com`) {
      return "FIREBASE_AUTH_DOMAIN does not match the canonical Firebase project.";
    }
    if (
      databaseBase !==
      "https://alpha-star-clinic-mobile-default-rtdb.firebaseio.com"
    ) {
      return "FIREBASE_DATABASE_URL does not match the canonical Realtime Database.";
    }
    return "";
  }

  function assertConfigured() {
    if (!configured()) {
      throw new Error(
        "Desktop Firebase must use the complete alpha-star-clinic-mobile configuration from .env.",
      );
    }
  }

  function requestTargetLabel(url = "") {
    const value = String(url || "");
    if (authApiBaseUrl && value.startsWith(authApiBaseUrl)) {
      return `Alphastar API at ${authApiBaseUrl}`;
    }
    if (apiBaseUrl && value.startsWith(apiBaseUrl)) {
      return `Alphastar API at ${apiBaseUrl}`;
    }
    if (databaseBase && value.startsWith(databaseBase)) {
      return "Firebase Realtime Database";
    }
    if (
      value.includes("identitytoolkit.googleapis.com") ||
      value.includes("securetoken.googleapis.com")
    ) {
      return "Firebase Authentication";
    }
    return "Network service";
  }

  async function jsonRequest(url, options = {}) {
    const method = String(options.method || "GET").toUpperCase();
    const writes = method !== "GET" && method !== "HEAD";
    const signal = options.signal ?? globalThis.AbortSignal?.timeout(writes ? 45000 : 30000);
    const connectionError = cause => {
      if (signal?.aborted) {
        const timedOut = signal.reason?.name === "TimeoutError";
        const message = timedOut && writes
          ? "The clinic server did not confirm the change in time. Refresh the record before retrying."
          : timedOut ? "The clinic request timed out. Check your connection and try again." : "The clinic request was canceled.";
        return Object.assign(new Error(message), { code: timedOut ? "REQUEST_TIMEOUT" : "REQUEST_ABORTED", cause });
      }
      return Object.assign(new Error(`${requestTargetLabel(url)} is unreachable.`), { code: "NETWORK_UNREACHABLE", cause });
    };
    let response;
    try {
      response = await fetch(url, {
        ...options,
        signal,
        headers: {
          "Content-Type": "application/json",
          ...(options.headers || {}),
        },
      });
    } catch (error) { throw connectionError(error); }
    const invalidResponse = cause => Object.assign(new Error(writes
      ? "The clinic server did not confirm the change. Refresh the record before retrying."
      : "The clinic server sent an unreadable response. Try reloading the data."), { code: "INVALID_SERVER_RESPONSE", cause });
    const body = await response.json().catch(error => {
      if (signal?.aborted) throw connectionError(error);
      if (response.ok) throw invalidResponse(error);
      return {};
    });

    if (response.ok && writes && (!body || typeof body !== "object" || Array.isArray(body))) throw invalidResponse();

    if (!response.ok || (writes && body?.ok === false)) {
      const responseError =
        typeof body?.error === "string" ? body.error : body?.error?.message;
      const requestError = new Error(
        body?.message ||
          responseError ||
          body?.error?.status ||
          `Request failed with status ${response.status}.`,
      );
      requestError.status = response.status;
      requestError.code = body?.code || body?.error?.code || "";
      if (Number.isFinite(Number(body?.resendAfterSeconds))) {
        requestError.resendAfterSeconds = Number(body.resendAfterSeconds);
      }
      throw requestError;
    }

    return body;
  }

  async function apiRequest(path, idToken, options = {}) {
    assertConfigured();
    const { retryOnNetworkFailure = false, useSignInBackend = false, ...requestOptions } = options;
    const request = {
      ...requestOptions,
      headers: {
        Authorization: `Bearer ${idToken}`,
        ...(requestOptions.headers || {}),
      },
    };
    const send = useSignInBackend ? () => loginApiRequest(path, request) : () => jsonRequest(`${apiBaseUrl}${path}`, request);
    try {
      return await send();
    } catch (error) {
      if (!retryOnNetworkFailure || error?.code !== "NETWORK_UNREACHABLE") throw error;
      // Only callers with retry-safe operations opt in to a retry.
      await new Promise((resolve) => setTimeout(resolve, 500));
      return send();
    }
  }

  async function publicApiRequest(path, options = {}) {
    assertConfigured();
    return jsonRequest(`${apiBaseUrl}${path}`, options);
  }

  async function loginApiRequest(path, options = {}) {
    assertConfigured();
    const signal = options.signal ?? (usesHostedStaffApi ? globalThis.AbortSignal?.timeout(CLOUD_STARTUP_TIMEOUT_MS) : undefined);
    try {
      return await jsonRequest(`${authApiBaseUrl}${path}`, { ...options, signal });
    } catch (error) {
      if (error.code !== "REQUEST_TIMEOUT") throw error;
      throw Object.assign(new Error("The sign-in server took too long to respond. Check your connection and try again."), { code: error.code });
    }
  }

  function staffAuthRequest(path, idToken, options) {
    return apiRequest(path, idToken, { ...options, useSignInBackend: true });
  }

  let pendingLoginConnection;
  function checkLoginConnection() {
    pendingLoginConnection ||= readLoginConnection().finally(() => { pendingLoginConnection = null; });
    return pendingLoginConnection;
  }

  async function readLoginConnection() {
    try {
      const result = await loginApiRequest(usesHostedStaffApi ? "/ready/firebase" : "/health", {
        cache: "no-store",
        signal: globalThis.AbortSignal?.timeout(usesHostedStaffApi ? CLOUD_STARTUP_TIMEOUT_MS : 5000),
      });
      const ready = result?.ok === true &&
        (!usesHostedStaffApi || (result.realtimeDatabase === true && result.firestore === true));
      return { ready, message: ready ? "Connection ready" : "Connection checks failed" };
    } catch (error) {
      const retryable = usesHostedStaffApi && (
        [502, 503, 504].includes(error.status) || ["REQUEST_TIMEOUT", "NETWORK_UNREACHABLE"].includes(error.code)
      );
      let message = friendlyError(error);
      if (error.code === "REQUEST_TIMEOUT") message = "Connection check timed out";
      else if (usesHostedStaffApi && error.status === 503) message = "Firebase is temporarily unavailable";
      return { ready: false, message, retryable };
    }
  }

  let clinicalBackendCheckedUntil = 0;
  async function clinicalRequest(path, token, options = {}) {
    if (Date.now() >= clinicalBackendCheckedUntil) {
      const outdated = () => Object.assign(new Error("The medical-record backend needs an update. Completely exit and reopen Alphastar Desktop; Ctrl+R does not restart its backend. For a hosted backend, deploy the updated clinical workflow. Your saved drafts are kept."), { code: "CLINICAL_BACKEND_OUTDATED", status: 503 });
      let ready;
      try { ready = await publicApiRequest("/ready"); }
      catch (error) { if ([404, 501].includes(error.status)) throw outdated(); throw error; }
      if (!ready?.ok || !Number.isSafeInteger(ready.clinicalWorkflow) || ready.clinicalWorkflow < 2 || !ready.clinicalMultiService) throw outdated();
      clinicalBackendCheckedUntil = Date.now() + 60000;
    }
    return apiRequest(path, token, options);
  }

  async function clinicalVisitHistoryReport(token, month) {
    const outdated = () => Object.assign(new Error("Patient Visit History reports need the latest clinic backend. Completely exit and reopen Alphastar Desktop; for a hosted backend, deploy the latest desktop backend."), { code: "CLINICAL_REPORT_BACKEND_OUTDATED", status: 503 });
    let ready;
    try { ready = await publicApiRequest("/ready"); }
    catch (error) { if ([404, 501].includes(error.status)) throw outdated(); throw error; }
    if (!ready?.ok || !Number.isSafeInteger(ready.clinicalWorkflow) || ready.clinicalWorkflow < 3 || ready.clinicalVisitHistoryReports !== true) throw outdated();
    return apiRequest("/staff/clinical-records/report?" + new URLSearchParams({ month }).toString(), token);
  }

  async function signIn(email, password, audience = "staff") {
    assertConfigured();
    if (authApiBaseUrl === apiBaseUrl && window.desktopBridge?.ensureLocalApi && !(await window.desktopBridge.ensureLocalApi())) {
      throw new Error("The clinic sign-in service could not start. Select Sign In to retry.");
    }
    const result = await loginApiRequest("/auth/login", {
      body: JSON.stringify({
        audience,
        email: String(email || "").trim().toLowerCase(),
        password,
      }),
      method: "POST",
    });

    if (usesHostedStaffApi) {
      const claims = firebaseIdTokenClaims(result.idToken);
      if (claims?.aud !== EXPECTED_PROJECT_ID || claims?.iss !== `https://securetoken.google.com/${EXPECTED_PROJECT_ID}`) {
        throw new Error("The hosted staff API returned a sign-in session for a different Firebase project. Check the Firebase settings in Render.");
      }
    }

    return {
      email: result.email,
      accountProfile: result.accountProfile || null,
      expiresIn: Number(result.expiresIn || 3600),
      idToken: result.idToken,
      refreshToken: result.refreshToken,
      uid: requiredSessionUid(result),
    };
  }

  async function signUp() {
    throw new Error(
      "Desktop public signup is disabled. Create staff accounts through the trusted administrator invitation tool.",
    );
  }

  async function requestPasswordReset(email) {
    return loginApiRequest("/password-reset/send", {
      body: JSON.stringify({
        audience: "staff",
        email: String(email || "").trim().toLowerCase(),
      }),
      method: "POST",
    });
  }

  async function verifyRegisteredAccount(email, audience = "staff") {
    return loginApiRequest("/auth/account-status", {
      body: JSON.stringify({
        audience,
        email: String(email || "").trim().toLowerCase(),
      }),
      method: "POST",
    });
  }

  async function refreshSession(refreshToken) {
    assertConfigured();
    const form = new URLSearchParams({
      grant_type: "refresh_token",
      refresh_token: refreshToken,
    });
    const body = await jsonRequest(
      `https://securetoken.googleapis.com/v1/token?key=${encodeURIComponent(config.apiKey)}`,
      {
        body: form.toString(),
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        method: "POST",
      },
    );
    return {
      expiresIn: Number(body.expires_in || 3600),
      idToken: body.id_token,
      refreshToken: body.refresh_token,
      uid: requiredSessionUid(body),
    };
  }

  async function signInWithCustomToken(customToken) {
    assertConfigured();
    const result = await jsonRequest(
      `${authBase}/accounts:signInWithCustomToken?key=${encodeURIComponent(config.apiKey)}`,
      {
        body: JSON.stringify({
          returnSecureToken: true,
          token: customToken,
        }),
        method: "POST",
      },
    );

    return {
      expiresIn: Number(result.expiresIn || 3600),
      idToken: result.idToken,
      refreshToken: result.refreshToken,
      uid: requiredSessionUid(result),
    };
  }

  async function renewStaffSession(idToken, session = {}) {
    return staffAuthRequest("/staff-auth/session/renew", idToken, {
      body: JSON.stringify({
        deviceId: session.deviceId || "",
        sessionId: session.sessionId || "",
      }),
      method: "POST",
      retryOnNetworkFailure: true,
    });
  }

  async function logoutStaffSession(idToken, session = {}) {
    return staffAuthRequest("/staff-auth/session/logout", idToken, {
      body: JSON.stringify({
        deviceId: session.deviceId || "",
        sessionId: session.sessionId || "",
      }),
      method: "POST",
    });
  }

  async function verifyStaffPassword(email, currentPassword, expectedUid) {
    const verified = await signIn(email, currentPassword);
    if (!expectedUid || verified.uid !== expectedUid) {
      throw new Error("This password does not match your signed-in account. Please sign in again.");
    }
    // Never persist this temporary sign-in or replace the desktop's 2FA session.
    return { verified: true };
  }

  async function changePassword(
    email,
    currentPassword,
    newPassword,
    secureIdToken,
    desktopSession = {},
  ) {
    assertConfigured();

    // Prepare a replacement 2FA session before Firebase revokes refresh tokens.
    const reauthenticated = await signIn(email, currentPassword);
    const expectedUid = firebaseUidFromIdToken(secureIdToken);
    if (!expectedUid || reauthenticated.uid !== expectedUid) {
      throw new Error("This password does not match your signed-in account. Please sign in again.");
    }
    const renewal = await renewStaffSession(secureIdToken, desktopSession);

    await jsonRequest(
      `${authBase}/accounts:update?key=${encodeURIComponent(config.apiKey)}`,
      {
        body: JSON.stringify({
          idToken: reauthenticated.idToken,
          password: newPassword,
          returnSecureToken: true,
        }),
        method: "POST",
      },
    );

    const secureSession = await signInWithCustomToken(renewal.customToken);
    return {
      ...secureSession,
      desktopDeviceId: renewal.deviceId || desktopSession.deviceId || "",
      desktopSessionId: renewal.sessionId || desktopSession.sessionId || "",
      desktopTwoFactor: true,
    };
  }

  function encodedPath(path) {
    return String(path)
      .split("/")
      .filter(Boolean)
      .map(encodeURIComponent)
      .join("/");
  }

  async function databaseGet(path, idToken) {
    assertConfigured();
    return jsonRequest(
      `${databaseBase}/${encodedPath(path)}.json?auth=${encodeURIComponent(idToken)}`,
    );
  }

  function rows(value, { preserveRecordKey = false } = {}) {
    if (!value || typeof value !== "object" || Array.isArray(value)) {
      return [];
    }

    return Object.entries(value).map(([id, record]) => ({
      id,
      ...(record && typeof record === "object" ? record : {}),
      ...(preserveRecordKey ? { recordKey: id } : {}),
    }));
  }

  function withoutSampleStock(snapshot) {
    const stock = {};
    for (const [items, movements] of [["inventory", "transactions"], ["supplies", "supplyTransactions"]]) {
      const records = Array.isArray(snapshot[items]) ? snapshot[items] : [];
      const transactions = Array.isArray(snapshot[movements]) ? snapshot[movements] : [];
      const sampleIds = new Set(records.filter(row => row?.sampleData === true && row.id).map(row => String(row.id)));
      stock[items] = records.filter(row => row && row.sampleData !== true);
      stock[movements] = transactions.filter(row => row && row.sampleData !== true && !sampleIds.has(String(row.itemId)));
    }
    return stock;
  }

  async function getUserProfile(idToken, uid, verifiedProfile = null) {
    const databaseProfile = await databaseGet(`users/${uid}`, idToken);
    const profile = {
      ...(databaseProfile || {}),
      ...(verifiedProfile?.role ? { role: verifiedProfile.role } : {}),
      ...(verifiedProfile?.accountStatus
        ? { accountStatus: verifiedProfile.accountStatus }
        : {}),
    };

    if (!databaseProfile && !verifiedProfile) {
      throw new Error(
        "Your login was verified, but its desktop account profile could not be found. Ask an administrator to restore the linked staff account.",
      );
    }

    return {
      ...profile,
      displayName: profile.fullName || profile.displayName || profile.name || "",
      name: profile.fullName || profile.displayName || profile.name || "",
      status: clinicAccountStatus(profile),
      uid,
    };
  }

  async function updateUserProfileEmail(
    uid,
    idToken,
    _email,
    displayName = "",
  ) {
    const result = await apiRequest("/staff/profile", idToken, {
      body: JSON.stringify({
        ...(displayName ? { name: displayName } : {}),
      }),
      method: "PATCH",
    });
    return confirmStaffProfile(result, uid);
  }

  async function updateOwnProfile(idToken, input = {}) {
    const result = await apiRequest("/staff/profile", idToken, {
      body: JSON.stringify({
        address: String(input.address || "").trim(),
        contact: String(input.contact || "").trim(),
        name: String(input.name || "").trim(),
        ...(input.photoURL !== undefined
          ? { photoURL: String(input.photoURL || "") }
          : {}),
        ...(input.schedule !== undefined
          ? { schedule: String(input.schedule || "").trim() }
          : {}),
      }),
      method: "PATCH",
    });
    return confirmStaffProfile(result, firebaseUidFromIdToken(idToken));
  }

  function confirmStaffProfile(result, uid) {
    if (!uid || result?.ok !== true || result.profile?.userId !== uid) {
      throw new Error("The clinic server did not confirm this account change. Refresh the account before retrying.");
    }
    invalidateClinicData(["users", "staff", "auditLogs"]);
    return result;
  }

  function validDate(value) {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : date;
  }

  function dateOnly(value) {
    return validDate(value)?.toISOString().slice(0, 10) || "";
  }

  function dateTimeLabel(value) {
    const date = validDate(value);
    if (!date) return "";
    return date.toLocaleString("en-PH", {
      dateStyle: "medium",
      hour12: true,
      timeStyle: "short",
    });
  }

  function timeOnly(value) {
    const date = validDate(value);
    if (!date) return "";
    return date.toLocaleTimeString("en-PH", {
      hour: "2-digit",
      hour12: true,
      minute: "2-digit",
    });
  }

  function normalizeBookingSource(value) {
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

  function ageFromBirthDate(value, asOf) {
    const birth = String(value || "").trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(birth)) return "";
    const parsed = new Date(birth + "T00:00:00Z");
    if (!Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== birth) return "";
    const today = asOf || new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
    if (!/^\d{4}-\d{2}-\d{2}$/.test(today) || birth > today) return "";
    const age = Number(today.slice(0, 4)) - Number(birth.slice(0, 4)) - (today.slice(5) < birth.slice(5) ? 1 : 0);
    return age >= 0 && age <= 150 ? age : "";
  }

  const patientText = (...values) => values.find(value => typeof value === "string" && value.trim())?.trim() || "";

  function latestDate(values) {
    return values
      .map((value) => validDate(value)?.getTime() || 0)
      .sort((left, right) => right - left)[0];
  }

  function recordToLegacy(record) {
    const base = {
      _canonicalRecord: true,
      date: dateOnly(record.recordedAt),
      doctor: record.clinicianName || "Alphastar Clinic",
      id: record.id,
      recordedAt: record.recordedAt,
    };
    const type = String(record.recordType || "").toLowerCase();

    if (type.includes("prescription")) {
      return {
        collection: "prescriptions",
        value: {
          ...base,
          dosage: "",
          duration: "",
          frequency: "",
          instructions: record.summary,
          medicine: record.title,
        },
      };
    }

    if (type.includes("consult")) {
      return {
        collection: "consultations",
        value: {
          ...base,
          complaint: record.title,
          findings: record.summary,
          time: timeOnly(record.recordedAt),
          treatment: "",
          vitals: "",
        },
      };
    }

    return {
      collection: "labs",
      value: {
        ...base,
        remarks: record.summary,
        result: record.summary,
        test: record.title,
      },
    };
  }

  function mapPatients(users, profiles, appointments, medicalRecords, staffRecords = []) {
    const staffUids = new Set(staffRecords.flatMap(staff => [staff.recordKey, staff.uid, staff.userId, staff.id]).filter(Boolean));
    for (const user of users) {
      if (user.admin === true || user.staff === true || [user.role, user.accountRole, user.userRole].some(role => ["admin", "staff", "doctor", "nurse", "receptionist"].includes(String(role || "").toLowerCase()))) staffUids.add(user.id);
    }
    const profilesByUid = new Map(
      profiles.map((profile) => [profile.recordKind === "clinic_only" ? profile.recordKey || profile.recordId : profile.userId || profile.id, profile]),
    );
    const usersByUid = new Map(users.map((user) => [user.id, user]));
    const patientUids = new Set();

    users
      .filter((user) => String(user.role || "").toLowerCase() === "patient")
      .forEach((user) => patientUids.add(user.id));
    profiles.forEach((profile) => {
      const uid = profile.recordKind === "clinic_only" ? profile.recordKey || profile.recordId : profile.userId || profile.id;
      const profileRole = String(profile.role || profile.accountRole || "patient").toLowerCase();
      if (uid && (!profile.role || profileRole === "patient")) patientUids.add(uid);
    });

    return Array.from(patientUids)
      .filter(uid => !staffUids.has(uid) || profilesByUid.get(uid)?.recordKind === "clinic_only")
      .map((uid) => {
        const profile = profilesByUid.get(uid) || {};
        const clinicOnly = profile.recordKind === "clinic_only";
        const user = clinicOnly ? {} : usersByUid.get(uid) || {};
        const records = clinicOnly ? [] : medicalRecords.filter(
          (record) => record.userId === uid,
        );
        const submittedMedicalRecords = records
          .filter((record) => record.patientSubmitted === true && !record.deleted && !record.deletedAt && String(record.recordType || "").toLowerCase() === "patient_medical_record")
          .sort((left, right) =>
            (validDate(right.submittedAt || right.recordedAt)?.getTime() || 0) -
            (validDate(left.submittedAt || left.recordedAt)?.getTime() || 0),
          );
        const reviewedVersions = submittedMedicalRecords.flatMap(record => [record, ...Object.values(record.reviewHistory || {}), ...Object.values(record.revisionHistory || {})])
          .filter(record => ["approved", "completed", "reviewed"].includes(String(record?.status || "").toLowerCase()))
          .sort((a,b) => (Date.parse(b.reviewedAt || "") || 0) - (Date.parse(a.reviewedAt || "") || 0));
        const latestSubmittedMedicalRecord = reviewedVersions[0] || submittedMedicalRecords[0] || {};
        const submittedPersonalBackground = latestSubmittedMedicalRecord.personalBackground || {};
        const history = {
          consultations: [],
          labs: [],
          prescriptions: [],
        };

        records.filter((record) => String(record.recordType || "").toLowerCase() !== "patient_medical_record").forEach((record) => {
          const mapped = recordToLegacy(record);
          history[mapped.collection].push(mapped.value);
        });

        for (const collection of Object.keys(history)) {
          history[collection].sort(
            (left, right) =>
              (validDate(right.recordedAt)?.getTime() || 0) -
              (validDate(left.recordedAt)?.getTime() || 0),
          );
        }

        const patientAppointments = clinicOnly ? [] : appointments.filter(
          (appointment) => appointment.userId === uid,
        );
        const lastTimestamp = latestDate([
          ...patientAppointments.map((item) => item.scheduledAt),
          ...records.map((item) => item.recordedAt),
        ]);

        const patientName =
          profile.fullName ||
          profile.name ||
          user.fullName ||
          user.name ||
          [submittedPersonalBackground.firstName, submittedPersonalBackground.middleName, submittedPersonalBackground.lastName].filter(Boolean).join(" ") ||
          patientAppointments.find((appointment) => appointment.guestName || appointment.patientName)
            ?.guestName ||
          patientAppointments.find((appointment) => appointment.patientName)?.patientName ||
          "Patient";
        const contact = patientText(profile.contactNumber, profile.contactPhone, profile.mobileNumber, profile.phone,
          user.contactNumber, user.contactPhone, user.mobileNumber, user.phone, submittedPersonalBackground.contactNumber);
        const email = patientText(user.email, profile.email, profile.userEmail, profile.contactEmail, submittedPersonalBackground.emailAddress);
        const birthdate = [profile.birthDate, profile.dateOfBirth, profile.birthdate, submittedPersonalBackground.dateOfBirth]
          .find(value => ageFromBirthDate(value) !== "") || "";
        const calculatedAge = ageFromBirthDate(birthdate);
        const reportedAge = String(submittedPersonalBackground.age ?? "").trim();
        const sex = patientText(profile.gender, profile.sex, submittedPersonalBackground.sex, user.gender, user.sex);
        const displaySex = ({ f: "Female", female: "Female", m: "Male", male: "Male", intersex: "Intersex", other: "Other", "prefer not to say": "Prefer not to say" })[sex.toLowerCase()] || sex;
        const patientNumber =
          profile.patientNumber ||
          user.publicId ||
          user.patientNumber ||
          `PAT-${String(uid).slice(-6).toUpperCase()}`;
        const accountStatus = String(
          user.accountStatus || profile.accountStatus || "",
        ).toLowerCase();
        const accessStatus =
          user.disabled === true ||
          profile.disabled === true ||
          user.active === false ||
          profile.active === false ||
          ["inactive", "disabled", "suspended", "blocked"].includes(accountStatus)
            ? "disabled"
            : "active";
        const lastActivityAt = patientText(
          user.lastActivityAt,
          profile.lastActivityAt,
          user.lastLoginAt,
          profile.lastLoginAt,
        );

        return {
          ...history,
          address: patientText(profile.address) || [profile.houseNumber, profile.street, profile.village, profile.barangay, profile.city, profile.province, profile.zipCode].filter(value => typeof value === "string" && value.trim()).map(value => value.trim()).join(", ") || patientText(submittedPersonalBackground.address),
          age: calculatedAge !== "" ? calculatedAge : /^(0|[1-9]\d{0,2})$/.test(reportedAge) && Number(reportedAge) <= 150 ? Number(reportedAge) : "",
          allergies: profile.allergies || "",
          birthdate,
          blood: profile.bloodType || "",
          conditions: profile.conditions || "",
          contact,
          email,
          history: profile.conditions || "",
          id: patientNumber,
          last: lastTimestamp
            ? new Date(lastTimestamp).toISOString().slice(0, 10)
            : "",
          lastActivityAt,
          name: patientName,
          patientNo: patientNumber,
          sex: displaySex,
          submittedMedicalRecords,
          clinicRegisteredAt: clinicOnly ? profile.createdAt || profile.registeredAt || "" : "",
          firstApprovedAt: clinicOnly ? '' : profile.firstApprovedAt || '',
          accessStatus,
          status: accessStatus,
          userId: clinicOnly ? "" : uid,
          ...(clinicOnly ? { clinicRecordId: uid } : {}),
        };
      })
      .sort((left, right) => left.name.localeCompare(right.name));
  }

  function mapAppointments(items, patientsByUid) {
    return items.map((appointment) => {
      const patient = patientsByUid.get(appointment.userId || appointment.patientUserId);
      const guestName = appointment.guestName || appointment.fullName || "";
      const bookingSource = normalizeBookingSource(
        appointment.bookingSource ||
          appointment.booking_source ||
          appointment.source ||
          (String(appointment.id || "").startsWith("web_") ? "website" : String(appointment.id || "").startsWith("mobile_") ? "mobile" : ""),
      );
      return {
        ...appointment,
        _canonicalStatus: appointment.status,
        _realtimeAppointment: true,
        _firestoreAppointment: false,
        bookedAt: appointment.createdAt || appointment.bookedAt || "",
        bookingSource,
        booking_source: bookingSource,
        date: appointment.appointmentDate || appointment.date || (validDate(appointment.scheduledAt)
          ? new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila", year: "numeric", month: "2-digit", day: "2-digit" }).format(validDate(appointment.scheduledAt)) : ""),
        doctor: appointment.doctor || "Clinic team",
        email: patient?.email || appointment.guestEmail || appointment.email || "",
        // Actions must address the Realtime Database record key. Older
        // appointments can contain a different embedded id, which would
        // otherwise make completion report a false "Appointment not found".
        id: appointment.recordKey || appointment.id,
        patientName: patient?.name || appointment.patientName || guestName || "Patient",
        patientNo: patient?.patientNo || "",
        patientUserId: appointment.userId || appointment.patientUserId || "",
        phone: patient?.contact || appointment.contactNumber || appointment.guestPhone || appointment.phone || "",
        reason: appointment.serviceName || "Clinic visit",
        ref: appointment.appointmentNumber || "ID pending",
        source: bookingSource,
        time: appointment.startTime || appointment.time || timeOnly(appointment.scheduledAt),
      };
    });
  }

  function queueStatusToLegacy(status) {
    if (status === "in_service") return "in_consultation";
    if (status === "done") return "completed";
    return status;
  }

  function mapQueue(items, patientsByUid, appointmentsById) {
    return items.map((entry) => ({
      ...entry,
      _canonicalStatus: entry.status,
      appointmentId:
        entry.appointmentNumber ||
        appointmentsById.get(entry.appointmentId)?.appointmentNumber ||
        "ID pending",
      appointmentInternalId: entry.appointmentId,
      serviceName: entry.serviceName || appointmentsById.get(entry.appointmentId)?.serviceName || "Clinic Visit",
      checkInTime: timeOnly(entry.checkedInAt || entry.createdAt),
      doctor:
        entry.doctor ||
        appointmentsById.get(entry.appointmentId)?.doctor ||
        "Clinic team",
      // Queue actions must address the Realtime Database record key. Older
      // queue records can contain a different embedded id, which otherwise
      // produces a false "Queue entry not found" response on update.
      id: entry.recordKey || entry.id,
      patientName:
        entry.patientName ||
        patientsByUid.get(entry.userId)?.name ||
        appointmentsById.get(entry.appointmentId)?.guestName ||
        appointmentsById.get(entry.appointmentId)?.fullName ||
        "Patient",
      queueNo:
        entry.queueNo ||
        `A-${String(Number(entry.queueNumber || 0)).padStart(3, "0")}`,
      status: queueStatusToLegacy(entry.status),
    }));
  }

  function canonicalClinicAccountType(...values) {
    const raw = values
      .map((value) => String(value || "").trim().toLowerCase())
      .filter(Boolean);
    const joined = raw.join(" ");

    if (raw.includes("admin") || joined.includes("administrator")) {
      return "admin";
    }
    if (raw.includes("doctor") || joined.includes("physician")) {
      return "doctor";
    }
    if (raw.includes("nurse") || joined.includes("nursing")) {
      return "nurse";
    }
    return "staff";
  }

  function clinicAccountStatus(user = {}) {
    if (user.active === false) return "inactive";
    return String(user.accountStatus || user.status || "inactive").toLowerCase() === "active"
      ? "active"
      : "inactive";
  }

  function clinicJobTitleForAccountType(accountType) {
    const normalized = canonicalClinicAccountType(accountType);
    if (normalized === "admin") return "System Administrator";
    if (normalized === "doctor") return "Doctor";
    if (normalized === "nurse") return "Nurse";
    return "Staff";
  }

  function mapStaff(users, staffRows) {
    const staffByUid = new Map(
      staffRows.map((item) => [item.userId || item.id, item]),
    );

    return users
      .filter((user) => ["admin", "staff"].includes(user.role))
      .map((user) => {
        const profile = staffByUid.get(user.id) || {};
        const publicId =
          user.publicId ||
          profile.publicId ||
          (user.role === "admin"
            ? profile.adminId
            : profile.doctorId || profile.nurseId || profile.staffId) ||
          "ID pending";
        const inferredType = canonicalClinicAccountType(
          user.role === "admin" ? "admin" : "",
          user.accountType,
          profile.accountType,
          profile.jobTitle,
          profile.role,
        );
        const accountType = user.role === "admin" ? "admin" : inferredType === "admin" ? "staff" : inferredType;
        const status = clinicAccountStatus(user);
        return {
          ...profile,
          accountId: publicId,
          accountRole: user.role,
          accountType,
          active: status === "active",
          contact: profile.contact || "",
          email: user.email || "",
          id: publicId,
          name: profile.name || user.fullName || "Clinic staff",
          role: profile.jobTitle || clinicJobTitleForAccountType(accountType),
          status,
          userId: user.id,
        };
      });
  }

  function mapOwnProfile(
    signedInUser = {},
    signedInStaff = {},
    uid = "",
    role = "staff",
  ) {
    return {
      accountId:
        signedInUser.publicId ||
        signedInStaff.publicId ||
        signedInStaff.adminId ||
        signedInStaff.doctorId ||
        signedInStaff.nurseId ||
        signedInStaff.staffId ||
        signedInStaff.accountId ||
        "ID pending",
      accountType: canonicalClinicAccountType(
        role === "admin" ? "admin" : "",
        signedInStaff.accountType,
        signedInUser.accountType,
        signedInStaff.jobTitle,
        signedInStaff.role,
      ),
      accountRole: role,
      address: signedInStaff.address || "Alphastar Clinic",
      contact: signedInStaff.contact || "",
      email: signedInUser.email || signedInStaff.email || "",
      jobTitle:
        signedInStaff.jobTitle ||
        clinicJobTitleForAccountType(
          signedInStaff.accountType ||
            signedInUser.accountType ||
            signedInStaff.role ||
            role,
        ),
      name:
        signedInStaff.name ||
        signedInUser.fullName ||
        "",
      photo: signedInStaff.photoURL || "",
      schedule: signedInStaff.schedule || "",
      userId: uid,
    };
  }

  async function loadOwnProfile(idToken, uid, role = "staff") {
    if (!uid) {
      throw new Error(
        "Firebase session is missing its user identifier. Please sign in again.",
      );
    }

    const [signedInUser, signedInStaff] = await Promise.all([
      databaseGet(`users/${uid}`, idToken),
      databaseGet(`staff/${uid}`, idToken),
    ]);

    return mapOwnProfile(
      signedInUser || {},
      signedInStaff || {},
      uid,
      role,
    );
  }

  async function loadClinicData(idToken, uid, role = "staff", { incremental = false } = {}) {
    if (!uid) {
      throw new Error(
        "Firebase session is missing its user identifier. Please sign in again.",
      );
    }

    const owner = `${config.projectId}:${uid}:${role}`;
    if (snapshotOwner !== owner) { lastSnapshot = null; snapshotOwner = owner; }
    collectionCache.selectOwner(owner);
    const read = (path) => collectionCache.read(path, () => databaseGet(path, idToken), !incremental);
    const [
      userValues,
      profileValues,
      staffValues,
      queueValues,
      appointmentValues,
      inventoryValues,
      supplyValues,
      supplyTransactionValues,
      scheduleValues,
      notificationValues,
      desktopNotificationReadIds,
      transactionValues,
      clinicSettings,
      auditValues,
      medicalRecordValues,
      serviceValues,
      removedPatientRecords,
    ] = await Promise.all([
      read("users"),
      read("patientProfiles"),
      read("staff"),
      read("queueEntries"),
      read("appointments"),
      read("inventory"),
      read("supplies"),
      read("supplyStockTransactions"),
      read("schedules"),
      read("notifications"),
      collectionCache.read("desktopNotificationReads", () => loadDesktopNotificationReadIds(idToken), !incremental),
      read("stockTransactions"),
      read("clinicSettings"),
      role === "admin" ? read("auditLogs") : Promise.resolve(null),
      read("medicalRecords"),
      read("services"),
      collectionCache.read("desktopPatientRecordRemovals", () => loadPatientRecordRemovals(idToken), !incremental),
    ]);
    const users = rows(userValues);
    const profiles = rows(profileValues, { preserveRecordKey: true });
    const appointments = rows(appointmentValues, { preserveRecordKey: true });
    const appointmentsById = new Map(
      appointments.map((appointment) => [appointment.recordKey || appointment.id, appointment]),
    );
    const records = rows(medicalRecordValues, { preserveRecordKey: true });
    const patients = mapPatients(users, profiles, appointments, records, rows(staffValues, { preserveRecordKey: true }));
    for (const patient of patients) {
      const recordId = patient.clinicRecordId || patient.userId;
      if (Object.hasOwn(removedPatientRecords, recordId)) patient.desktopRecordRemovedAt = removedPatientRecords[recordId];
    }
    const patientsByUid = new Map(
      patients.filter(patient => patient.userId).map((patient) => [patient.userId, patient]),
    );
    const staff = mapStaff(users, rows(staffValues));
    const usersByUid = new Map(users.map((user) => [user.id, user]));
    const staffByUid = new Map(staff.map((item) => [item.userId, item]));
    const queue = mapQueue(
      rows(queueValues, { preserveRecordKey: true }),
      patientsByUid,
      appointmentsById,
    );
    const signedInUser = users.find((user) => user.id === uid) || {};
    const signedInStaff = staff.find((item) => item.userId === uid) || {};
    const profile = mapOwnProfile(
      signedInUser,
      signedInStaff,
      uid,
      role,
    );
    const publicTargets = new Map([
      ...users.map((user) => [user.id, user.publicId || "User"]),
      ...appointments.map((appointment) => [
        appointment.id,
        appointment.appointmentNumber || "Appointment",
      ]),
      ...queue.map((entry) => [entry.id, entry.queueNo]),
    ]);
    const settings =
      clinicSettings && typeof clinicSettings === "object"
        ? clinicSettings
        : {};
    const defaultClinicDays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
    const legacyDefaultHours =
      settings.opening === "08:00" && settings.closing === "17:00";
    const clinicDays =
      Array.isArray(settings.days) && settings.days.includes("Sun")
        ? settings.days
        : defaultClinicDays;
    const remote = {
      adminProfile: role === "admin" ? profile : undefined,
      appointments: mapAppointments(appointments, patientsByUid),
      auditLogs: rows(auditValues).map((item) => {
        const actorId = String(item.actorId || item.userId || "").trim();
        const actorUser = usersByUid.get(actorId) || {};
        const actorStaff = staffByUid.get(actorId) || {};
        const actorRole = String(
          item.actorRole ||
            actorUser.role ||
            actorStaff.accountRole ||
            actorStaff.role ||
            "system",
        );
        const fallbackNames = {
          admin: "Clinic Administrator",
          doctor: "Clinic Doctor",
          nurse: "Clinic Nurse",
          patient: "Patient",
          staff: "Clinic Staff",
          system: "Alphastar System",
        };

        return {
          ...item,
          actorEmail:
            item.actorEmail || actorUser.email || actorStaff.email || "",
          actorId,
          actorName:
            item.actorName ||
            actorStaff.name ||
            actorUser.fullName ||
            actorUser.name ||
            fallbackNames[actorRole.toLowerCase()] ||
            (actorId ? "Clinic Account" : "Alphastar System"),
          actorRole,
          canonicalTargetId: item.targetId,
          targetId:
            publicTargets.get(item.targetId) ||
            item.targetId || "",
        };
      }),
      availability: {
        closing: legacyDefaultHours ? "06:00" : settings.closing || "06:00",
        days: clinicDays,
        opening: legacyDefaultHours ? "07:00" : settings.opening || "07:00",
        slots: Number(settings.slots || 4),
        unavailable: settings.unavailable || [],
      },
      ...withoutSampleStock({
        inventory: rows(inventoryValues),
        supplies: rows(supplyValues),
        transactions: rows(transactionValues).map(item => ({ ...item, date: item.date || dateTimeLabel(item.createdAt) })),
        supplyTransactions: rows(supplyTransactionValues),
      }),
      medicalRecords: records,
      desktopNotificationReadIds,
      notifications: rows(notificationValues).map((item) => ({
        ...item,
        read: Boolean(item.isRead),
        refCollection: item.referenceType,
        refId: item.referenceId,
      })),
      patients,
      profile,
      queue,
      schedules: rows(scheduleValues),
      services: rows(serviceValues),
      staff,
    };

    return remote;
  }

  function mapById(items) {
    return new Map((items || []).map((item) => [String(item.id), item]));
  }

  function sameFields(left, right, fields) {
    return fields.every(
      (field) =>
        JSON.stringify(left?.[field] ?? null) ===
        JSON.stringify(right?.[field] ?? null),
    );
  }

  function timeTo24Hour(value) {
    const text = String(value || "").trim();
    const match = text.match(/^(\d{1,2}):(\d{2})(?::\d{2})?\s*(AM|PM)?$/i);
    if (!match) return text.slice(0, 5);
    let hour = Number(match[1]);
    const minute = match[2];
    const period = String(match[3] || "").toUpperCase();
    if (period === "PM" && hour !== 12) hour += 12;
    if (period === "AM" && hour === 12) hour = 0;
    return `${String(hour).padStart(2, "0")}:${minute}`;
  }

  function scheduledAtFromLegacy(item) {
    const date = String(item.appointmentDate || item.date || '').trim();
    const time = item.startTime || timeTo24Hour(item.time || '08:00');
    if (!date) return item.scheduledAt || '';
    const parsed = new Date(date + 'T' + time + ':00+08:00');
    return Number.isNaN(parsed.getTime()) ? item.scheduledAt || '' : parsed.toISOString();
  }

  function appointmentStatusToCanonical(status) {
    if (status === "approved") return "confirmed";
    if (status === "checked_in") return "confirmed";
    return status;
  }

  function queueStatusToCanonical(status) {
    if (status === "in_consultation") return "in_service";
    if (status === "completed") return "done";
    return status;
  }

  async function inventoryRequest(idToken, id, options) {
    let result;
    try {
      result = await apiRequest(`/staff/manage/inventory/${encodeURIComponent(id)}`, idToken, options);
    } catch (error) {
      if (error.status === 404) {
        throw Object.assign(new Error("The inventory backend needs an update. Completely exit and reopen Alphastar Desktop; reloading the window does not restart its backend. If using a hosted desktop backend, publish the updated backend first. Your local changes are kept."), { code: "INVENTORY_BACKEND_OUTDATED", status: 404 });
      }
      throw error;
    }
    const confirmedId = options.method === "DELETE" ? result?.id : result?.item?.id;
    if (result?.ok !== true || confirmedId !== String(id)) {
      throw new Error("The server did not confirm the inventory save. Your local changes are kept; try again.");
    }
    return result;
  }

  async function createInventoryItem(idToken, kind, requestId, input) {
    const collection = kind === "supply" ? "supplies" : "inventory", owner = snapshotOwner, baseline = lastSnapshot;
    let result;
    try { result = await apiRequest("/staff/manage/" + collection, idToken, { method: "POST", body: JSON.stringify({ requestId, item: input }) }); }
    catch (error) {
      if ([404, 501].includes(error.status)) throw new Error("Update and restart the desktop backend before adding inventory. Your form has been kept.");
      throw error;
    }
    const pattern = kind === "supply" ? /^SUP-\d{4,}$/ : /^MED-\d{3,}$/;
    if (result?.ok !== true || result.requestId !== requestId || !pattern.test(result.item?.id || "")) throw new Error("The server did not confirm the new inventory record. Keep this form open and retry.");
    if (snapshotOwner === owner && lastSnapshot === baseline && baseline) baseline[collection] = [...(baseline[collection] || []).filter(row => row.id !== result.item.id), clone(result.item)];
    invalidateClinicData([collection, "auditLogs"]);
    return result;
  }
  async function saveMedicineItem(idToken, id, input) {
    const owner = snapshotOwner, baseline = lastSnapshot;
    const result = await inventoryRequest(idToken, id, { method: "PUT", body: JSON.stringify(input) });
    if (snapshotOwner === owner && lastSnapshot === baseline && baseline) baseline.inventory = (baseline.inventory || []).map(row => row.id === id ? { ...row, ...clone(result.item) } : row);
    invalidateClinicData(["inventory", "auditLogs"]); return result;
  }
  async function deleteInventoryItem(idToken, kind, id) {
    const collection = kind === "supply" ? "supplies" : "inventory", owner = snapshotOwner, baseline = lastSnapshot;
    const result = await apiRequest("/staff/manage/" + collection + "/" + encodeURIComponent(id), idToken, { method: "DELETE" });
    if (result?.ok !== true || result.id !== id) throw new Error("The server did not confirm deletion. Refresh the inventory and try again.");
    if (snapshotOwner === owner && lastSnapshot === baseline && baseline) baseline[collection] = (baseline[collection] || []).filter(row => row.id !== id);
    invalidateClinicData([collection, "auditLogs"]); return result;
  }
  async function supplyRequest(idToken, id, input) {
    const owner = snapshotOwner, baseline = lastSnapshot;
    let result;
    try { result = await apiRequest(`/staff/manage/supplies/${encodeURIComponent(id)}`, idToken, { method: "PUT", body: JSON.stringify(input) }); }
    catch (error) {
      if (error.status === 404) throw Object.assign(new Error("The Supply Inventory backend needs an update. Completely exit and reopen Alphastar Desktop; if hosted, publish the updated backend first. Your saved values are kept."), { code: "SUPPLY_BACKEND_OUTDATED", status: 404 });
      throw error;
    }
    if (result?.ok !== true || result.item?.id !== String(id)) throw new Error("The server did not confirm the supply save. Your values are kept; try again.");
    if (lastSnapshot === baseline && baseline && snapshotOwner === owner) baseline.supplies = (baseline.supplies || []).some(item => String(item.id) === String(id))
      ? lastSnapshot.supplies.map(item => String(item.id) === String(id) ? { ...item, ...clone(result.item) } : item)
      : [...(lastSnapshot.supplies || []), clone(result.item)];
    invalidateClinicData(["supplies", "auditLogs"]);
    return result;
  }

  async function updateSupplyStock(idToken, supplyId, input) {
    const owner = snapshotOwner, baseline = lastSnapshot;
    let result;
    try { result = await apiRequest("/staff/manage/supplies/" + encodeURIComponent(supplyId) + "/stock", idToken, { method: "POST", body: JSON.stringify(input) }); }
    catch (error) {
      if ([404, 501].includes(error.status) && error.code !== "SUPPLY_NOT_FOUND") throw Object.assign(new Error("Completely exit and reopen Alphastar Desktop to load Supply Inventory. If hosted, publish its updated backend first. Your stock quantity is kept."), { code: "SUPPLY_BACKEND_OUTDATED", status: error.status });
      throw error;
    }
    const quantity = input.mode === "add" ? input.quantity : -input.quantity;
    if (result?.ok !== true || result.item?.id !== supplyId || !Number.isSafeInteger(result.item.stock) || result.item.stock < 0 || result.transaction?.supplyId !== supplyId || result.transaction?.quantity !== quantity || result.transaction?.requestId !== input.requestId || !result.transaction?.id) throw new Error("The server did not confirm this supply stock change. Retry after refreshing the supply record.");
    if (snapshotOwner === owner && lastSnapshot === baseline && baseline) {
      baseline.supplies = (baseline.supplies || []).map(row => row.id === supplyId ? { ...row, ...clone(result.item) } : row);
      baseline.supplyTransactions = [clone(result.transaction), ...(baseline.supplyTransactions || []).filter(row => row.id !== result.transaction.id)];
    }
    invalidateClinicData(["supplies", "supplyStockTransactions", "auditLogs"]);
    return result;
  }

  async function syncManagedCollection(
    collection,
    currentItems,
    previousItems,
    fields,
    idToken,
    allowDelete,
  ) {
    const previousById = mapById(previousItems);
    const currentById = mapById(currentItems);
    const request = (id, options) => collection === "inventory"
      ? inventoryRequest(idToken, id, options)
      : apiRequest(`/staff/manage/${collection}/${encodeURIComponent(id)}`, idToken, options);

    for (const item of currentItems || []) {
      const previous = previousById.get(String(item.id));
      if (!previous || !sameFields(item, previous, fields)) {
        await request(
          item.id,
          {
            body: JSON.stringify(
              Object.fromEntries(
                fields
                  .filter((field) => Object.hasOwn(item, field))
                  .map((field) => [field, item[field]]),
              ),
            ),
            method: "PUT",
          },
        );
      }
    }

    if (allowDelete) {
      for (const previous of previousItems || []) {
        if (!currentById.has(String(previous.id))) {
          await request(
            previous.id,
            { method: "DELETE" },
          );
        }
      }
    }
  }

  async function syncPatients(data, previous, idToken) {
    const priorByUser = new Map(
      (previous.patients || []).map((item) => [item.userId, item]),
    );
    const fields = [
      "name",
      "contact",
      "address",
      "birthdate",
      "sex",
    ];

    for (const patient of data.patients || []) {
      // Old Add Patient forms created local-only drafts. Keep those locally;
      // never invent a UID, auto-match by name, or block unrelated clinic saves.
      if (!patient.userId) continue;
      const prior = priorByUser.get(patient.userId);
      if (!prior || !sameFields(patient, prior, fields)) {
        const names = { name: "fullName", contact: "phone", address: "address", birthdate: "birthDate", sex: "gender" };
        const patch = Object.fromEntries(fields.filter(field => !prior || !sameFields(patient, prior, [field])).map(field => [names[field], String(patient[field] || "")]));
        await updatePatientProfile(idToken, patient.userId, patch);
      }
    }
  }

  async function updatePatientProfile(idToken, userId, input) {
    if (!/^[A-Za-z0-9_-]{1,128}$/.test(String(userId || "")) || ["__proto__", "constructor", "prototype"].includes(userId)) throw new Error("Select a registered patient account.");
    const owner = snapshotOwner;
    const result = await apiRequest(`/staff/patients/${encodeURIComponent(userId)}`, idToken, { method: "PATCH", body: JSON.stringify(input) });
    if (result?.ok !== true || result.profile?.userId !== userId) throw new Error("The server did not confirm the patient save. Keep this form open and try again.");
    const names = { fullName: "name", phone: "contact", address: "address", birthDate: "birthdate", gender: "sex" };
    const saved = Object.fromEntries(Object.entries(names).filter(([key]) => Object.hasOwn(result.profile, key)).map(([key, field]) => [field, result.profile[key]]));
    if (lastSnapshot && snapshotOwner === owner) {
      const patient = lastSnapshot.patients?.find(item => item.userId === userId);
      if (patient) Object.assign(patient, saved);
      invalidateClinicData(["patientProfiles", "auditLogs"]);
    }
    return { ...result, saved };
  }

  async function saveClinicPatientRecord(idToken, recordId, input) {
    if (!/^clinic_[a-f0-9]{32}$/.test(String(recordId || ""))) throw new Error("The clinic record reference is invalid. Reopen the form and try again.");
    const owner = snapshotOwner;
    const result = await apiRequest(`/staff/clinic-patients/${encodeURIComponent(recordId)}`, idToken, { method: "PUT", body: JSON.stringify(input) });
    const profile = result?.profile;
    if (result?.ok !== true || profile?.recordId !== recordId || profile.recordKind !== "clinic_only" || profile.userId || !profile.patientNumber) {
      throw new Error("The server did not confirm the patient save. Keep this form open and try again.");
    }
    const saved = { id: profile.patientNumber, patientNo: profile.patientNumber, clinicRecordId: recordId, clinicRegisteredAt: profile.createdAt || '', userId: "", name: profile.fullName,
      birthdate: profile.birthDate, age: ageFromBirthDate(profile.birthDate), sex: profile.gender, contact: profile.phone, email: profile.email || "", address: profile.address, status: "active", accessStatus: "active" };
    if (snapshotOwner === owner) invalidateClinicData(["patientProfiles", "auditLogs"]);
    return { ...result, saved };
  }

  async function loadPatientRecordRemovals(idToken) {
    try {
      const result = await apiRequest("/staff/patient-record-removals", idToken);
      if (result.ok !== true || !result.removals || typeof result.removals !== "object") throw new Error("The server did not confirm the patient record removals.");
      return result.removals;
    } catch (error) {
      if ([404, 501].includes(error.status)) return {};
      throw error;
    }
  }

  async function deletePatientRecord(idToken, patient) {
    const recordId = patient.clinicRecordId || patient.userId;
    if (!recordId) throw new Error("Select a saved patient record.");
    const owner = snapshotOwner;
    const result = await apiRequest(`/staff/patient-records/${encodeURIComponent(recordId)}`, idToken, {
      method: "DELETE",
      body: JSON.stringify({ kind: patient.clinicRecordId ? "clinic" : "registered", confirm: true }),
    });
    if (result?.ok !== true || result.recordId !== recordId || !Number.isFinite(Date.parse(result.removedAt))) {
      throw new Error("The server did not confirm removal of this patient record.");
    }
    if (snapshotOwner === owner) invalidateClinicData(["desktopPatientRecordRemovals", "auditLogs"]);
    return result;
  }

  async function syncAppointments(data, previous, idToken) {
    const priorById = mapById(previous.appointments);

    for (const appointment of data.appointments || []) {
      if (appointment._firestoreAppointment) {
        continue;
      }
      const prior = priorById.get(String(appointment.id));
      const scheduledAt = scheduledAtFromLegacy(appointment);

      if (!prior) {
        if (!appointment.userId && !appointment.patientUserId) {
          throw new Error(
            `Appointment ${appointment.ref || appointment.id} is not linked to a canonical patient UID.`,
          );
        }
        await apiRequest("/staff/appointments", idToken, {
          body: JSON.stringify({
            bookingSource: appointment.bookingSource || appointment.booking_source || "desktop",
            doctor: appointment.doctor || null,
            doctorId: appointment.doctorId || null,
            notes: appointment.notes || null,
            requestId: `desktop-${String(appointment.id).replace(/[^A-Za-z0-9_-]/g, "-")}`,
            scheduledAt,
            serviceId: appointment.serviceId || null,
            serviceName: appointment.serviceName || appointment.reason,
            userId: appointment.userId || appointment.patientUserId,
          }),
          headers: {
            "Idempotency-Key": `desktop-${String(appointment.id).replace(/[^A-Za-z0-9_-]/g, "-")}`,
          },
          method: "POST",
        });
        continue;
      }

      const priorCanonical =
        prior._canonicalStatus ||
        appointmentStatusToCanonical(prior.status);
      const nextCanonical = appointmentStatusToCanonical(appointment.status);

      if (
        nextCanonical !== priorCanonical &&
        appointment.status !== "checked_in"
      ) {
        await apiRequest(
          `/staff/appointments/${encodeURIComponent(appointment.id)}/decision`,
          idToken,
          {
            body: JSON.stringify({
              reason: appointment.decisionReason || null,
              status: nextCanonical,
              destinationFloor: appointment.destinationFloor || "",
              destinationRoom: appointment.destinationRoom || "",
            }),
            method: "PATCH",
          },
        );
      }

      if (
        scheduledAt &&
        scheduledAt !== scheduledAtFromLegacy(prior) &&
        !["cancelled", "rejected", "completed"].includes(nextCanonical)
      ) {
        await apiRequest(
          `/staff/appointments/${encodeURIComponent(appointment.id)}/schedule`,
          idToken,
          {
            body: JSON.stringify({
              reason: appointment.decisionReason || null,
              scheduledAt,
            }),
            method: "PATCH",
          },
        );
      }
    }
  }

  async function syncQueue(data, previous, idToken) {
    const priorById = mapById(previous.queue);

    for (const entry of data.queue || []) {
      const prior = priorById.get(String(entry.id));
      if (!prior) {
        const appointmentId =
          entry.appointmentInternalId ||
          (entry.appointmentId && entry.appointmentId !== "Walk-in"
            ? entry.appointmentId
            : "");
        if (!appointmentId) {
          await apiRequest("/staff/queue", idToken, {
            body: JSON.stringify({
              id: entry.id,
              serviceName: entry.serviceName || "Clinic Visit",
              userId: entry.userId || "",
              estimatedWaitMinutes: Number(entry.estimatedWaitMinutes || 0),
              patientName: entry.patientName || "Walk-in Patient",
              queueNo: entry.queueNo || "",
            }),
            method: "POST",
          });
          continue;
        }
        await apiRequest("/staff/queue", idToken, {
          body: JSON.stringify({
            id: entry.id,
            appointmentId,
            serviceName: entry.serviceName || "Clinic Visit",
            userId: entry.userId || "",
            estimatedWaitMinutes: Number(entry.estimatedWaitMinutes || 0),
            patientName: entry.patientName || "",
            queueNo: entry.queueNo || "",
          }),
          method: "POST",
        });
        continue;
      }

      const priorStatus =
        prior._canonicalStatus || queueStatusToCanonical(prior.status);
      const nextStatus = queueStatusToCanonical(entry.status);
      const priorEstimate = Number(prior.estimatedWaitMinutes || 0);
      const nextEstimate = Number(entry.estimatedWaitMinutes || 0);

      if (priorStatus !== nextStatus || priorEstimate !== nextEstimate) {
        await apiRequest(
          `/staff/queue/${encodeURIComponent(entry.id)}`,
          idToken,
          {
            body: JSON.stringify({
              estimatedWaitMinutes: nextEstimate,
              status: nextStatus,
            }),
            method: "PATCH",
          },
        );
      }
    }
  }

  function flattenPatientRecords(patients) {
    const output = [];
    for (const patient of patients || []) {
      for (const record of patient.labs || []) {
        output.push({
          id: record.id,
          payload: {
            clinicianName: record.doctor || null,
            recordedAt: record.date,
            recordType: "laboratory",
            summary: record.result || record.remarks,
            title: record.test,
            userId: patient.userId,
          },
        });
      }
      for (const record of patient.consultations || []) {
        output.push({
          id: record.id,
          payload: {
            clinicianName: record.doctor || null,
            recordedAt: record.date,
            recordType: "consultation",
            summary: [
              record.complaint,
              record.findings,
              record.treatment,
            ]
              .filter(Boolean)
              .join("\n"),
            title: record.complaint || "Consultation",
            userId: patient.userId,
          },
        });
      }
      for (const record of patient.prescriptions || []) {
        output.push({
          id: record.id,
          payload: {
            clinicianName: record.doctor || null,
            recordedAt: record.date,
            recordType: "prescription",
            summary: [
              record.dosage,
              record.frequency,
              record.duration,
              record.instructions,
            ]
              .filter(Boolean)
              .join(" - "),
            title: record.medicine || "Prescription",
            userId: patient.userId,
          },
        });
      }
    }
    return output;
  }

  async function syncMedicalRecords(data, previous, idToken) {
    const previousIds = new Set(
      flattenPatientRecords(previous.patients).map((item) => String(item.id)),
    );

    for (const record of flattenPatientRecords(data.patients)) {
      if (
        !record.id ||
        previousIds.has(String(record.id)) ||
        !record.payload.userId
      ) {
        continue;
      }
      await apiRequest("/staff/medical-records", idToken, {
        body: JSON.stringify({ ...record.payload, id: record.id }),
        method: "POST",
      });
    }
  }

  async function syncNotifications(data, previous, idToken) {
    const previousIds = new Set(
      (previous.notifications || []).map((item) => String(item.id)),
    );

    for (const notification of data.notifications || []) {
      if (
        previousIds.has(String(notification.id)) ||
        !notification.userId
      ) {
        continue;
      }
      await apiRequest("/staff/notifications", idToken, {
        body: JSON.stringify({
          id: notification.id,
          message: notification.message,
          referenceId: notification.referenceId || notification.refId || null,
          referenceType:
            notification.referenceType ||
            notification.refCollection ||
            null,
          title: notification.title,
          type: notification.type || "general",
          userId: notification.userId,
        }),
        method: "POST",
      });
    }
  }

  async function syncTransactions(data, previous, idToken) {
    const previousIds = new Set(
      (previous.transactions || []).map((item) => String(item.id)),
    );

    for (const transaction of data.transactions || []) {
      if (previousIds.has(String(transaction.id))) continue;
      const inventoryItem = (data.inventory || []).find(
        (item) => item.name === transaction.medicine,
      );
      await apiRequest("/staff/stock-transactions", idToken, {
        body: JSON.stringify({
          by: transaction.by,
          id: transaction.id,
          itemId: inventoryItem?.id || null,
          medicine: transaction.medicine,
          quantity: Number(transaction.quantity),
          remarks: transaction.remarks,
          type: transaction.type,
        }),
        method: "POST",
      });
    }
  }

  async function syncOwnProfile(data, previous, idToken, uid, role) {
    const fields = ["name", "contact", "address", "photo"];
    const profileKey = role === "admin" ? "adminProfile" : "profile";
    const profile = data[profileKey] || {};
    const previousProfile = previous[profileKey] || {};

    if (!sameFields(profile, previousProfile, fields)) {
      await apiRequest("/staff/profile", idToken, {
        body: JSON.stringify({
          address: profile.address || "",
          contact: profile.contact || "",
          name: profile.name || "",
          photoURL: profile.photo || "",
        }),
        method: "PATCH",
      });
    }

    const previousStaffIds = new Set(
      (previous.staff || []).map((item) => String(item.userId || item.id)),
    );
    const unsafeNewStaff = (data.staff || []).find(
      (item) => !previousStaffIds.has(String(item.userId || item.id)),
    );
    if (unsafeNewStaff) {
      throw new Error(
        `Staff ${unsafeNewStaff.name || unsafeNewStaff.id} needs a canonical Firebase Auth invitation before the profile can be saved.`,
      );
    }

    const ownStaff = (data.staff || []).find(
      (item) => item.userId === uid || item.id === uid,
    );
    const previousOwn = (previous.staff || []).find(
      (item) => item.userId === uid || item.id === uid,
    );
    if (
      ownStaff &&
      previousOwn &&
      !sameFields(ownStaff, previousOwn, [
        "name",
        "contact",
        "address",
        "photoURL",
        "schedule",
      ])
    ) {
      await apiRequest("/staff/profile", idToken, {
        body: JSON.stringify({
          address: ownStaff.address || "",
          contact: ownStaff.contact || "",
          name: ownStaff.name || "",
          photoURL: ownStaff.photoURL || "",
          schedule: ownStaff.schedule || "",
        }),
        method: "PATCH",
      });
    }

    for (const staff of data.staff || []) {
      const staffUserId = String(staff.userId || staff.id || "");
      if (!staffUserId || staffUserId === uid) continue;
      const previousStaff = (previous.staff || []).find(
        (item) => String(item.userId || item.id) === staffUserId,
      );
      if (
        previousStaff &&
        !sameFields(staff, previousStaff, [
          "name",
          "contact",
          "address",
          "photoURL",
          "schedule",
          "role",
          "status",
        ])
      ) {
        await apiRequest(
          `/staff/accounts/${encodeURIComponent(staffUserId)}`,
          idToken,
          {
            body: JSON.stringify({
              address: staff.address || "",
              contact: staff.contact || "",
              jobTitle: staff.role || "",
              name: staff.name || "",
              photoURL: staff.photoURL || "",
              schedule: staff.schedule || "",
              status: staff.status || (staff.active ? "active" : "inactive"),
            }),
            method: "PATCH",
          },
        );
      }
    }
  }

  async function saveClinicData(idToken, role, data, uid) {
    const owner = `${config.projectId}:${uid}:${role}`;
    if (!lastSnapshot) {
      throw new Error(
        "Realtime data has not finished loading. Please wait and save again.",
      );
    }
    if (snapshotOwner !== owner) throw new Error("The account changed. Reload your saved data before making changes.");
    const previous = lastSnapshot;

    // Account forms use dedicated API routes. Never let a stale workspace
    // snapshot overwrite a canonical profile during logout synchronization.
    await syncPatients(data, previous, idToken);
    await syncQueue(data, previous, idToken);
    await syncManagedCollection(
      "inventory",
      data.inventory,
      previous.inventory,
      [
        "name",
        "generic",
        "category",
        "unit",
        "stock",
        "reorder",
        "cost",
        "price",
        "supplier",
        "expiry",
        "location",
        "status",
      ],
      idToken,
      role === "admin",
    );
    await syncManagedCollection("supplies", data.supplies, previous.supplies, ["name", "category", "unit", "stock", "reorder", "supplier", "location"], idToken, false);
    await syncManagedCollection(
      "schedules",
      data.schedules,
      previous.schedules,
      [
        "doctor",
        "specialty",
        "date",
        "start",
        "end",
        "room",
        "booked",
        "slots",
        "status",
        "serviceId",
        "active",
      ],
      idToken,
      role === "admin",
    );

    if (
      role === "admin" &&
      !sameFields(data.availability, previous.availability, [
        "opening",
        "closing",
        "days",
        "slots",
        "unavailable",
      ])
    ) {
      await apiRequest("/staff/clinic-settings", idToken, {
        body: JSON.stringify(data.availability || {}),
        method: "PUT",
      });
    }

    await syncAppointments(data, previous, idToken);
    await syncMedicalRecords(data, previous, idToken);
    await syncNotifications(data, previous, idToken);
    await syncTransactions(data, previous, idToken);
    if (snapshotOwner === owner) {
      lastSnapshot = clone(data);
      invalidateClinicData();
    }
  }

  async function requireStaffPinBackend() {
    const health = await loginApiRequest("/health", { method: "GET", cache: "no-store" });
    if (health.service !== "alphastar-desktop-backend") {
      throw Object.assign(new Error("This app is connected to a different backend. Configure ALPHASTAR_API_BASE_URL to use the updated Alphastar desktop backend."), { code: "STAFF_PIN_BACKEND_MISMATCH" });
    }
    if (health.capabilities?.staffAccountPin !== 1) {
      throw Object.assign(new Error("The desktop backend is running an older version without saved PIN support. Completely exit and reopen Alphastar Desktop to restart its backend. Ctrl+R alone does not restart the backend."), { code: "STAFF_PIN_BACKEND_OUTDATED" });
    }
    return health;
  }

  async function recoverStaffPin(idToken, step, input = {}) {
    const fields = {
      send: ["email"],
      verify: ["email", "challengeToken", "code"],
      confirm: ["email", "resetToken", "pin", "confirmPin"],
    };
    if (!Object.hasOwn(fields, step)) throw new Error("Choose a valid PIN recovery step.");
    const health = await requireStaffPinBackend();
    if (health.capabilities?.staffPinRecovery !== 1) {
      throw Object.assign(new Error("The desktop backend needs an update for Forgot PIN. Completely exit and reopen Alphastar Desktop to restart its backend. Ctrl+R alone does not restart the backend."), { code: "STAFF_PIN_RECOVERY_BACKEND_OUTDATED" });
    }
    const payload = {};
    for (const field of fields[step]) {
      if (typeof input[field] === "string") payload[field] = input[field];
    }
    return staffAuthRequest(`/staff-auth/pin/recovery/${step}`, idToken, {
      method: "POST", body: JSON.stringify(payload),
    });
  }

  async function startStaffTwoFactor(idToken) {
    await requireStaffPinBackend();
    return staffAuthRequest("/staff-auth/start", idToken, {
      body: "{}",
      method: "POST",
    });
  }

  async function createStaffAccount(idToken, input) {
    await requireStaffAccountVerificationBackend();
    return staffAuthRequest("/staff/accounts", idToken, {
      body: JSON.stringify(input),
      method: "POST",
    });
  }

  async function startStaffAccountDeletion(idToken, staffUserId) {
    return staffAuthRequest(
      `/staff/accounts/${encodeURIComponent(String(staffUserId || ""))}/deletion-code`,
      idToken,
      { body: "{}", method: "POST" },
    );
  }

  async function deleteStaffAccount(idToken, staffUserId, input) {
    return staffAuthRequest(
      `/staff/accounts/${encodeURIComponent(String(staffUserId || ""))}`,
      idToken,
      { body: JSON.stringify(input || {}), method: "DELETE" },
    );
  }

  async function requireStaffAccountVerificationBackend() {
    const health = await requireStaffPinBackend();
    if (health.capabilities?.staffAccountVerification !== 1) {
      throw Object.assign(new Error("Restart Alphastar Desktop to load the account email-verification update. If using a hosted backend, publish the updated desktop backend first."), { code: "STAFF_ACCOUNT_VERIFICATION_BACKEND_OUTDATED" });
    }
  }

  async function startStaffAccountVerification(idToken, input) {
    await requireStaffAccountVerificationBackend();
    return staffAuthRequest("/staff-auth/account-verification/start", idToken, {
      body: JSON.stringify({
        accountType: input?.accountType || input?.role || "",
        email: input?.email || "",
        name: input?.name || input?.fullName || "",
      }),
      method: "POST",
    });
  }

  async function verifyStaffAccountVerification(idToken, input) {
    return staffAuthRequest("/staff-auth/account-verification/verify", idToken, {
      body: JSON.stringify({
        challengeToken: input?.challengeToken || "",
        code: input?.code || "",
        email: input?.email || "",
      }),
      method: "POST",
    });
  }

  async function updateStaffAccount(idToken, userId, input) {
    const uid = String(userId || "");
    const result = await apiRequest(
      `/staff/accounts/${encodeURIComponent(uid)}`,
      idToken,
      {
        body: JSON.stringify(input),
        method: "PATCH",
      },
    );
    return confirmStaffProfile(result, uid);
  }

  async function updatePatientAccountAccess(idToken, userId, enabled, options = {}) {
    const controller = new AbortController();
    let timedOut = false;
    const abort = () => controller.abort();
    if (options.signal?.aborted) abort();
    else options.signal?.addEventListener("abort", abort, { once: true });
    const timer = setTimeout(() => { timedOut = true; controller.abort(); }, 20_000);
    try {
      const result = await apiRequest(
        `/staff/patient-accounts/${encodeURIComponent(String(userId || ""))}/access`,
        idToken,
        { body: JSON.stringify({ enabled: Boolean(enabled) }), method: "PATCH", signal: controller.signal, cache: "no-store" },
      );
      if (timedOut) throw new Error("Patient access request timed out.");
      return result;
    } catch (error) {
      if (timedOut) throw Object.assign(new Error("The account update is taking too long. Checking the latest status; it may already have been saved."), { code: "PATIENT_ACCESS_TIMEOUT", cause: error });
      throw error;
    } finally {
      clearTimeout(timer);
      options.signal?.removeEventListener("abort", abort);
      // Re-read authoritative access flags, including after an uncertain network result.
      invalidateClinicData(["users", "patientProfiles", "auditLogs"]);
    }
  }

  async function createQueueEntry(idToken, input) {
    const result = await apiRequest("/staff/queue", idToken, {
      body: JSON.stringify(input),
      method: "POST",
      retryOnNetworkFailure: true,
    });
    invalidateClinicData(["queueEntries", "appointments", "appointmentServices", "auditLogs"]);
    return result;
  }

  async function updateQueueEntry(idToken, queueId, input) {
    const result = await apiRequest(
      `/staff/queue/${encodeURIComponent(String(queueId || ""))}`,
      idToken,
      {
        body: JSON.stringify(input),
        method: "PATCH",
      },
    );
    invalidateClinicData(["queueEntries", "appointments", "appointmentServices", "notifications", "auditLogs"]);
    return result;
  }

  async function loadDesktopNotificationReadIds(idToken) {
    try {
      const result = await apiRequest("/staff/notifications/read-state", idToken, {
        signal: AbortSignal.timeout(2000),
      });
      return Array.isArray(result.ids) ? result.ids : [];
    } catch {
      // Notification preferences are optional while an older backend is running.
      return [];
    }
  }

  async function markDesktopNotificationsRead(idToken, ids) {
    const result = await apiRequest("/staff/notifications/read-state", idToken, {
      method: "PATCH",
      body: JSON.stringify({ ids }),
      signal: AbortSignal.timeout(6000),
    });
    invalidateClinicData(["desktopNotificationReads"]);
    return result;
  }


  async function verifyStaffTwoFactor(idToken, _challengeToken, pin, deviceId, flow = "login") {
    await requireStaffPinBackend();
    return staffAuthRequest("/staff-auth/verify", idToken, {
      body: JSON.stringify({ pin, deviceId, flow: flow === "unlock" ? "unlock" : "login" }),
      method: "POST",
    });
  }
  async function createStaffPin(idToken, pin, confirmPin) {
    await requireStaffPinBackend();
    return staffAuthRequest("/staff-auth/pin/create", idToken, { method: "POST", body: JSON.stringify({ pin, confirmPin }) });
  }
  async function verifyStaffPin(idToken, currentPin) {
    await requireStaffPinBackend();
    return staffAuthRequest("/staff-auth/pin/check", idToken, {
      method: "POST", body: JSON.stringify({ currentPin }),
    });
  }
  async function changeStaffPin(idToken, currentPin, pin, confirmPin) {
    await requireStaffPinBackend();
    return staffAuthRequest("/staff-auth/pin/change", idToken, { method: "POST", body: JSON.stringify({ currentPin, pin, confirmPin }) });
  }
  async function resetStaffAccountPin(idToken, userId, currentPin, pin, confirmPin) {
    await requireStaffPinBackend();
    return staffAuthRequest("/staff/accounts/" + encodeURIComponent(userId) + "/pin", idToken,
      { method: "POST", body: JSON.stringify({ currentPin, pin, confirmPin }) });
  }

  async function startStaffEmailChange(idToken, newEmail, targetUserId = "") {
    return apiRequest("/staff-auth/email-change/start", idToken, {
      body: JSON.stringify({
        newEmail,
        ...(targetUserId ? { targetUserId } : {}),
      }),
      method: "POST",
    });
  }

  async function verifyStaffEmailChange(idToken, challengeToken, code, options = {}) {
    return apiRequest("/staff-auth/email-change/verify", idToken, {
      body: JSON.stringify({
        challengeToken,
        code,
        newEmail: options.newEmail || "",
        targetUserId: options.targetUserId || "",
      }),
      method: "POST",
    });
  }

  function subscribeClinicData(idToken, onChange, onError) {
    assertConfigured();
    return window.AlphaLiveSync.subscribe({
      url: apiBaseUrl + "/staff/sync/stream",
      token: idToken,
      onChange(paths) {
        invalidateClinicData(paths);
        onChange?.(paths);
      },
      onError,
    });
  }

  function friendlyError(error) {
    const message = String(error?.message || error || "");
    const normalizedMessage = message.toLowerCase();
    if (
      normalizedMessage.includes("not registered") ||
      normalizedMessage.includes("does not exist") ||
      normalizedMessage.includes("not existing")
    ) {
      return message;
    }
    if (
      normalizedMessage.includes("gmail smtp is not configured") ||
      normalizedMessage.includes("unable to send email from gmail") ||
      normalizedMessage.includes("unable to send the security code from gmail") ||
      normalizedMessage.includes("unable to send the reset link from gmail") ||
      normalizedMessage.includes("unable to send the password reset")
    ) {
      return "Cannot send email yet. Add the Gmail app password in alphastar-desktop/backend/.env, then restart the desktop backend.";
    }
    if (error?.code === "AUTH_CODE_COOLDOWN") {
      return message;
    }
    if (error?.code === "AUTH_CODE_RATE_LIMIT") {
      return "Too many PIN code requests. Please try again later.";
    }
    if (error?.code === "AUTH_CODE_EXPIRED") {
      return "This PIN code has expired. Please request a new PIN code.";
    }
    if (error?.code === "AUTH_CODE_ALREADY_USED") {
      return "This PIN code was already used. Please request a new PIN code if needed.";
    }
    if (error?.code === "AUTH_CODE_REPLACED") {
      return "A newer PIN code was requested. Please use the latest email.";
    }
    if (error?.code === "AUTH_CODE_INCORRECT") {
      return "Incorrect PIN code. Please check the latest email and try again.";
    }
    if (
      normalizedMessage.includes("invalid credentials") ||
      message.includes("INVALID_LOGIN_CREDENTIALS") ||
      message.includes("INVALID_PASSWORD") ||
      message.includes("EMAIL_NOT_FOUND")
    ) {
      return "Invalid credentials";
    }
    if (message.includes("USER_DISABLED")) return "This account is disabled.";
    if (message.includes("EMAIL_EXISTS")) {
      return "That email is already used by another Firebase account.";
    }
    if (
      message.includes("CREDENTIAL_TOO_OLD_LOGIN_AGAIN") ||
      message.includes("TOKEN_EXPIRED") ||
      message.includes("INVALID_ID_TOKEN")
    ) {
      return "Your session expired. Please sign in again.";
    }
    if (message.includes("OPERATION_NOT_ALLOWED")) {
      return "Email/password sign-in is disabled in Firebase Authentication.";
    }
    if (
      message.includes("PERMISSION_DENIED") ||
      message.includes("Permission denied")
    ) {
      return "Your Alphastar role does not permit that action.";
    }
    if (
      message.includes("RESOURCE_EXHAUSTED") ||
      message.toLowerCase().includes("quota")
    ) {
      return "Firebase quota is temporarily exhausted. Your local display cache remains available.";
    }
    if (
      message.includes("Alphastar API at") &&
      message.includes("is unreachable")
    ) {
      if (usesHostedStaffApi && message.includes(authApiBaseUrl)) {
        return "The hosted clinic sign-in service is unreachable. Check your internet connection and try again.";
      }
      return `${message} Make sure the backend is running, then restart the desktop app.`;
    }
    if (
      message.includes("Firebase Authentication is unreachable") ||
      message.includes("Firebase Realtime Database is unreachable")
    ) {
      return `${message} Check your internet connection and Firebase project settings.`;
    }
    if (
      message.includes("Failed to fetch") ||
      message.includes("Network request failed")
    ) {
      return "Cannot reach Firebase or the Alphastar API. Check the backend and internet connection.";
    }
    return message.replace(/\b(?:account verification OTP|security verification code|security code|verification code|OTP)\b/gi, "PIN code") || "Alphastar request failed.";
  }

  async function loadBookingSlots(idToken, serviceName, date, homeService = false, excludedId = "") {
    const search = new URLSearchParams({ service: serviceName, date, ...(homeService ? { mode: "home_service" } : {}), ...(excludedId ? { exclude: excludedId } : {}) });
    const result = await apiRequest('/booking/slots?' + search.toString(), idToken);
    if (homeService && (result.homeServicePolicy !== "two-hour-v1" || result.mode !== "home_service" || result.dailyCapacity !== 3 || result.slotCapacity !== 1 || result.serviceName !== serviceName || result.date !== date || !Array.isArray(result.slots))) {
      throw Object.assign(new Error("Home-service availability needs a server update. Restart or update the clinic backend, then reload slots."), { code: "BOOKING_BACKEND_OUTDATED" });
    }
    return result;
  }
  async function loadBookingCalendar(idToken, serviceName, month) {
    const search = new URLSearchParams({ service: serviceName, month });
    const result = await apiRequest('/booking/calendar?' + search.toString(), idToken);
    if (result.homeServicePolicy !== "two-hour-v1" || result.dailyCapacity !== 3 || result.serviceName !== serviceName || result.month !== month || !Array.isArray(result.days)) {
      throw Object.assign(new Error("Home-service availability needs a server update. Restart or update the clinic backend, then reload slots."), { code: "BOOKING_BACKEND_OUTDATED" });
    }
    return result;
  }

  async function saveBookingSchedule(idToken, schedule) {
    const result = await apiRequest('/booking/schedule', idToken, {
      method: 'POST', body: JSON.stringify(schedule),
    });
    if (schedule.mode === "home_service" && (!result || result.mode !== "home_service" || result.homeServicePolicy !== "two-hour-v1" || result.dailyCapacity !== 3 || result.slotCapacity !== 1 || result.serviceName !== schedule.serviceName || result.date !== schedule.date || result.revision !== Number(schedule.revision) + 1 || !Array.isArray(result.slots))) {
      throw Object.assign(new Error("The server did not confirm this home-service schedule. Reload slots to check the saved schedule."), { code: "BOOKING_SAVE_UNCONFIRMED" });
    }
    return result;
  }

  async function createAppointment(idToken, input) {
    return apiRequest('/staff/appointments', idToken, {
      method: 'POST', body: JSON.stringify(input), headers: {'Idempotency-Key': input.requestId},
    });
  }
  async function updateAppointmentDecision(idToken, appointmentId, input) {
    return apiRequest('/staff/appointments/' + encodeURIComponent(appointmentId) + '/decision', idToken, {method:'PATCH',body:JSON.stringify(input)});
  }

  async function sendAppointmentUpdate(idToken, appointmentId, input) {
    return apiRequest('/staff/appointments/' + encodeURIComponent(appointmentId) + '/update', idToken, { method: 'POST', body: JSON.stringify(input) });
  }
  async function getLiveAppointment(idToken, referenceValues = []) {
    const references = new Set(
      (Array.isArray(referenceValues) ? referenceValues : [referenceValues])
        .filter(Boolean)
        .map((value) => String(value)),
    );
    if (!references.size) return null;

    // This intentionally bypasses the collection cache. Staff decisions must
    // always use the current RTDB record key, even while a background sync is
    // still applying a previous snapshot.
    const appointment = rows(
      await databaseGet("appointments", idToken),
      { preserveRecordKey: true },
    ).find((candidate) =>
      [
        candidate.recordKey,
        candidate.id,
        candidate.appointmentId,
        candidate.appointmentNumber,
        candidate.ref,
        candidate.referenceId,
      ]
        .filter(Boolean)
        .some((value) => references.has(String(value))),
    );
    if (!appointment) return null;
    return {
      ...appointment,
      id: appointment.recordKey || appointment.id,
      _firestoreAppointment: false,
      _realtimeAppointment: true,
    };
  }
  async function rescheduleAppointment(idToken, appointmentId, input) {
    return apiRequest('/staff/appointments/' + encodeURIComponent(appointmentId) + '/schedule', idToken, {method:'PATCH',body:JSON.stringify(input)});
  }
  async function updateInventoryStock(idToken, medicineId, input) {
    const owner = snapshotOwner, baseline = lastSnapshot;
    let result;
    try { result = await apiRequest("/staff/manage/inventory/" + encodeURIComponent(medicineId) + "/stock", idToken, { method: "POST", body: JSON.stringify(input) }); }
    catch (error) {
      if ([404, 501].includes(error.status) && error.code !== "INVENTORY_NOT_FOUND") throw Object.assign(new Error("Completely exit and reopen Alphastar Desktop to load the stock update. If using a hosted backend, publish its updated inventory routes first. Your quantity has been kept."), { code: "INVENTORY_BACKEND_OUTDATED", status: error.status });
      throw error;
    }
    const quantity = input.mode === "add" ? input.quantity : -input.quantity;
    if (result?.ok !== true || result.item?.id !== medicineId || !Number.isSafeInteger(result.item.stock) || result.item.stock < 0 || result.transaction?.medicineId !== medicineId || result.transaction?.quantity !== quantity || result.transaction?.requestId !== input.requestId || !result.transaction?.id) throw new Error("The server did not confirm this stock change. Refresh Manage before retrying.");
    if (snapshotOwner === owner && lastSnapshot === baseline && baseline) {
      baseline.inventory = (baseline.inventory || []).map(row => row.id === medicineId ? { ...row, ...clone(result.item) } : row);
      baseline.transactions = [clone(result.transaction), ...(baseline.transactions || []).filter(row => row.id !== result.transaction.id)];
    }
    invalidateClinicData(["inventory", "stockTransactions", "auditLogs"]);
    return result;
  }
  window.AlphaFirebase = {
    humanChats: (token, before = "") => apiRequest("/staff/human-chats" + (before ? "?before=" + encodeURIComponent(before) : ""), token),
    humanChatUnread: token => apiRequest("/staff/human-chats/unread", token),
    humanChat: (token, id, before = "") => apiRequest("/staff/human-chats/" + encodeURIComponent(id) + (before ? "?before=" + encodeURIComponent(before) : ""), token),
    humanChatSend: (token, id, text, clientId, cycle) => apiRequest("/staff/human-chats/" + encodeURIComponent(id) + "/messages", token, { method: "POST", body: JSON.stringify({ text, clientId, cycle }) }),
    humanChatConnect: (token, id, cycle, identity) => apiRequest("/staff/human-chats/" + encodeURIComponent(id) + "/connect", token, { method: "POST", body: JSON.stringify({ cycle, identity }) }),
    humanChatTyping: (token, id, body) => apiRequest("/staff/human-chats/" + encodeURIComponent(id) + "/typing", token, { method: "POST", body: JSON.stringify(body) }),
    humanChatRead: (token, id, sequence) => apiRequest("/staff/human-chats/" + encodeURIComponent(id) + "/read", token, { method: "POST", body: JSON.stringify({ sequence }) }),
    humanChatEnd: (token, id, cycle) => apiRequest("/staff/human-chats/" + encodeURIComponent(id) + "/end", token, { method: "POST", body: JSON.stringify({ cycle }) }),
    updateInventoryStock,
    createMedicineItem: (token, requestId, input) => createInventoryItem(token, "medicine", requestId, input),
    createSupplyItem: (token, requestId, input) => createInventoryItem(token, "supply", requestId, input),
    saveMedicineItem,
    deleteMedicineItem: (token, id) => deleteInventoryItem(token, "medicine", id),
    deleteSupplyItem: (token, id) => deleteInventoryItem(token, "supply", id),
    saveSupplyItem: supplyRequest,
    updateSupplyStock,
    patientAgeFromBirthDate: ageFromBirthDate,
    approveSmpeRecord: (token, key, input) => apiRequest("/staff/medical-records/" + encodeURIComponent(key) + "/review", token, { method: "PATCH", body: JSON.stringify(input) }),
    updateSmpeRecord: (token, key, input) => apiRequest("/staff/medical-records/" + encodeURIComponent(key) + "/assessment", token, { method: "PATCH", body: JSON.stringify(input) }),
    createPatientMedicalForm: (token, key, input) => apiRequest('/staff/medical-records/' + encodeURIComponent(key), token, { method: 'PUT', body: JSON.stringify(input) }),
    updatePatientMedicalForm: (token, key, input) => apiRequest('/staff/medical-records/' + encodeURIComponent(key) + '/form', token, { method: 'PATCH', body: JSON.stringify(input) }),
    deletePatientMedicalForm: (token, key, input) => apiRequest('/staff/medical-records/' + encodeURIComponent(key) + '/form', token, { method: 'DELETE', body: JSON.stringify(input) }),
    clinicalRecords: (token, patient) => clinicalRequest("/staff/clinical-records?" + new URLSearchParams(patient).toString(), token),
    clinicalVisitHistoryReport,
    createClinicalRecord: (token, input) => clinicalRequest("/staff/clinical-records", token, { method: "POST", body: JSON.stringify(input) }),
    saveClinicalRecord: (token, id, input) => clinicalRequest("/staff/clinical-records/" + encodeURIComponent(id), token, { method: "PUT", body: JSON.stringify(input) }),
    releaseClinicalRecord: (token, id, input) => clinicalRequest("/staff/clinical-records/" + encodeURIComponent(id) + "/release", token, { method: "POST", body: JSON.stringify(input) }),
    attachClinicalFile: (token, id, input) => clinicalRequest("/staff/clinical-records/" + encodeURIComponent(id) + "/attachments", token, { method: "POST", body: JSON.stringify(input) }),
    clinicalAttachment: (token, id, fileId) => clinicalRequest("/staff/clinical-records/" + encodeURIComponent(id) + "/attachments/" + encodeURIComponent(fileId), token),
    deleteClinicalRecord: (token, id, input) => clinicalRequest("/staff/clinical-records/" + encodeURIComponent(id) + "/delete", token, { method: "POST", body: JSON.stringify(input) }),
    acceptClinicData,
    invalidateClinicData,
    resetClinicCache,
    createAppointment,
    updateAppointmentDecision,
    sendAppointmentUpdate,
    rescheduleAppointment,
    loadBookingSlots,
    loadBookingCalendar,
    saveBookingSchedule,
    changePassword,
    verifyStaffPassword,
    verifyStaffPin,
    configurationError,
    configured,
    createQueueEntry,
    getLiveAppointment,
    createStaffAccount,
    deleteStaffAccount,
    startStaffAccountVerification,
    checkLoginConnection,
    loginConnectionLabel,
    friendlyError,
    getUserProfile,
    loadClinicData,
    withoutSampleStock,
    loadOwnProfile,
    logoutStaffSession,
    markDesktopNotificationsRead,
    refreshSession,
    passwordResetOtp: (step, input) => loginApiRequest(`/password-reset/otp/${step}`, {
      method: "POST",
      body: JSON.stringify(step === "send" ? { ...input, acceptResetLink: true } : input),
    }),
    requestPasswordReset,
    resolveSessionUid: sessionUid,
    renewStaffSession,
    saveClinicData,
    updatePatientProfile,
    saveClinicPatientRecord,
    deletePatientRecord,
    signIn,
    signInWithCustomToken,
    signUp,
    startStaffAccountDeletion,
    startStaffEmailChange,
    startStaffTwoFactor,
    subscribeClinicData,
    updateOwnProfile,
    serviceCatalog: (token) => apiRequest("/services", token),
    saveServiceLocation: (token, id, input) => apiRequest("/staff/services/" + encodeURIComponent(id), token, {method:"PATCH",body:JSON.stringify(input)}),
    updateQueueEntry,
    updatePatientAccountAccess,
    updateStaffAccount,
    updateUserProfileEmail,
    verifyRegisteredAccount,
    verifyStaffAccountVerification,
    verifyStaffEmailChange,
    verifyStaffTwoFactor,
    createStaffPin,
    changeStaffPin,
    resetStaffAccountPin,
    recoverStaffPin,
  };
})();
