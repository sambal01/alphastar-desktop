(function () {
  const EXPECTED_PROJECT_ID = "alpha-star-clinic-mobile";
  const config = window.alphaFirebaseConfig || {};
  const apiBaseUrl = String(window.alphaApiBaseUrl || "").replace(/\/+$/, "");
  const authBase = "https://identitytoolkit.googleapis.com/v1";
  const databaseBase = String(config.databaseURL || "").replace(/\/+$/, "");
  let lastSnapshot = null;
  let snapshotOwner = "";
  const collectionCache = window.AlphaLiveSync.createCollectionCache();
  const clinicCollections = ["users", "patientProfiles", "staff", "appointments", "appointmentServices", "queueEntries", "medicalRecords", "notifications", "services", "schedules", "clinicSettings", "inventory", "stockTransactions", "auditLogs"];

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

  function firebaseUidFromIdToken(idToken = "") {
    try {
      const payloadSegment = String(idToken).split(".")[1];
      if (!payloadSegment) return "";
      const normalized = payloadSegment.replace(/-/g, "+").replace(/_/g, "/");
      const padded = normalized.padEnd(
        Math.ceil(normalized.length / 4) * 4,
        "=",
      );
      const payload = JSON.parse(atob(padded));
      return String(payload.user_id || payload.sub || "");
    } catch {
      return "";
    }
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
    let response;
    try {
      response = await fetch(url, {
        ...options,
        headers: {
          "Content-Type": "application/json",
          ...(options.headers || {}),
        },
      });
    } catch (error) {
      const nextError = new Error(`${requestTargetLabel(url)} is unreachable.`);
      nextError.code = "NETWORK_UNREACHABLE";
      nextError.cause = error;
      throw nextError;
    }
    const body = await response.json().catch(() => ({}));

    if (!response.ok) {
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
    const { retryOnNetworkFailure = false, ...requestOptions } = options;
    const request = {
      ...requestOptions,
      headers: {
        Authorization: `Bearer ${idToken}`,
        ...(requestOptions.headers || {}),
      },
    };
    try {
      return await jsonRequest(`${apiBaseUrl}${path}`, request);
    } catch (error) {
      if (!retryOnNetworkFailure || error?.code !== "NETWORK_UNREACHABLE") throw error;
      // The Electron window can finish loading a moment before its local
      // backend is ready, or while it is being restarted. Queue creation uses
      // a stable request id, so repeating this one request is safe.
      await new Promise((resolve) => setTimeout(resolve, 500));
      return jsonRequest(`${apiBaseUrl}${path}`, request);
    }
  }

  async function publicApiRequest(path, options = {}) {
    assertConfigured();
    return jsonRequest(`${apiBaseUrl}${path}`, options);
  }

  async function signIn(email, password, audience = "staff") {
    assertConfigured();
    const result = await publicApiRequest("/auth/login", {
      body: JSON.stringify({
        audience,
        email: String(email || "").trim().toLowerCase(),
        password,
      }),
      method: "POST",
    });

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
    return publicApiRequest("/password-reset/send", {
      body: JSON.stringify({
        audience: "staff",
        email: String(email || "").trim().toLowerCase(),
      }),
      method: "POST",
    });
  }

  async function verifyRegisteredAccount(email, audience = "staff") {
    return publicApiRequest("/auth/account-status", {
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
    const response = await fetch(
      `https://securetoken.googleapis.com/v1/token?key=${encodeURIComponent(config.apiKey)}`,
      {
        body: form.toString(),
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        method: "POST",
      },
    );
    const body = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw Object.assign(new Error(body?.error?.message || "TOKEN_EXPIRED"), { status: response.status });
    }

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
    return apiRequest("/staff-auth/session/renew", idToken, {
      body: JSON.stringify({
        deviceId: session.deviceId || "",
        sessionId: session.sessionId || "",
      }),
      method: "POST",
      retryOnNetworkFailure: true,
    });
  }

  async function logoutStaffSession(idToken, session = {}) {
    return apiRequest("/staff-auth/session/logout", idToken, {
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
    _uid,
    idToken,
    _email,
    displayName = "",
  ) {
    return apiRequest("/staff/profile", idToken, {
      body: JSON.stringify({
        ...(displayName ? { name: displayName } : {}),
      }),
      method: "PATCH",
    });
  }

  async function updateOwnProfile(idToken, input = {}) {
    return apiRequest("/staff/profile", idToken, {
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

  function mapPatients(users, profiles, appointments, medicalRecords) {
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
        const latestSubmittedMedicalRecord = submittedMedicalRecords[0] || {};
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
      scheduleValues,
      notificationValues,
      transactionValues,
      clinicSettings,
      auditValues,
      medicalRecordValues,
      serviceValues,
    ] = await Promise.all([
      read("users"),
      read("patientProfiles"),
      read("staff"),
      read("queueEntries"),
      read("appointments"),
      read("inventory"),
      read("schedules"),
      read("notifications"),
      read("stockTransactions"),
      read("clinicSettings"),
      role === "admin" ? read("auditLogs") : Promise.resolve(null),
      read("medicalRecords"),
      read("services"),
    ]);
    const users = rows(userValues);
    const profiles = rows(profileValues, { preserveRecordKey: true });
    const appointments = rows(appointmentValues, { preserveRecordKey: true });
    const appointmentsById = new Map(
      appointments.map((appointment) => [appointment.recordKey || appointment.id, appointment]),
    );
    const records = rows(medicalRecordValues, { preserveRecordKey: true });
    const patients = mapPatients(users, profiles, appointments, records);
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
      inventory: rows(inventoryValues),
      medicalRecords: records,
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
      transactions: rows(transactionValues).map((item) => ({
        ...item,
        date: item.date || dateTimeLabel(item.createdAt),
      })),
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
    const saved = { id: profile.patientNumber, patientNo: profile.patientNumber, clinicRecordId: recordId, userId: "", name: profile.fullName,
      birthdate: profile.birthDate, age: ageFromBirthDate(profile.birthDate), sex: profile.gender, contact: profile.phone, email: profile.email || "", address: profile.address, status: "active", accessStatus: "active" };
    if (snapshotOwner === owner) invalidateClinicData(["patientProfiles", "auditLogs"]);
    return { ...result, saved };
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
        body: JSON.stringify(record.payload),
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
    const health = await publicApiRequest("/health", { method: "GET", cache: "no-store" });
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
    return apiRequest(`/staff-auth/pin/recovery/${step}`, idToken, {
      method: "POST", body: JSON.stringify(payload),
    });
  }

  async function startStaffTwoFactor(idToken) {
    await requireStaffPinBackend();
    return apiRequest("/staff-auth/start", idToken, {
      body: "{}",
      method: "POST",
    });
  }

  async function createStaffAccount(idToken, input) {
    await requireStaffAccountVerificationBackend();
    return apiRequest("/staff/accounts", idToken, {
      body: JSON.stringify(input),
      method: "POST",
    });
  }

  async function startStaffAccountDeletion(idToken, staffUserId) {
    return apiRequest(
      `/staff/accounts/${encodeURIComponent(String(staffUserId || ""))}/deletion-code`,
      idToken,
      { body: "{}", method: "POST" },
    );
  }

  async function deleteStaffAccount(idToken, staffUserId, input) {
    return apiRequest(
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
    return apiRequest("/staff-auth/account-verification/start", idToken, {
      body: JSON.stringify({
        accountType: input?.accountType || input?.role || "",
        email: input?.email || "",
        name: input?.name || input?.fullName || "",
      }),
      method: "POST",
    });
  }

  async function verifyStaffAccountVerification(idToken, input) {
    return apiRequest("/staff-auth/account-verification/verify", idToken, {
      body: JSON.stringify({
        challengeToken: input?.challengeToken || "",
        code: input?.code || "",
        email: input?.email || "",
      }),
      method: "POST",
    });
  }

  async function updateStaffAccount(idToken, userId, input) {
    return apiRequest(
      `/staff/accounts/${encodeURIComponent(String(userId || ""))}`,
      idToken,
      {
        body: JSON.stringify(input),
        method: "PATCH",
      },
    );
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

  async function markDesktopNotificationsRead(idToken) {
    return apiRequest("/staff/notifications/read-all", idToken, {
      method: "PATCH",
    });
  }


  async function verifyStaffTwoFactor(idToken, _challengeToken, pin, deviceId) {
    await requireStaffPinBackend();
    return apiRequest("/staff-auth/verify", idToken, {
      body: JSON.stringify({ pin, deviceId }),
      method: "POST",
    });
  }
  async function createStaffPin(idToken, pin, confirmPin) {
    await requireStaffPinBackend();
    return apiRequest("/staff-auth/pin/create", idToken, { method: "POST", body: JSON.stringify({ pin, confirmPin }) });
  }
  async function verifyStaffPin(idToken, currentPin) {
    await requireStaffPinBackend();
    return apiRequest("/staff-auth/pin/check", idToken, {
      method: "POST", body: JSON.stringify({ currentPin }),
    });
  }
  async function changeStaffPin(idToken, currentPin, pin, confirmPin) {
    await requireStaffPinBackend();
    return apiRequest("/staff-auth/pin/change", idToken, { method: "POST", body: JSON.stringify({ currentPin, pin, confirmPin }) });
  }
  async function resetStaffAccountPin(idToken, userId, currentPin, pin, confirmPin) {
    await requireStaffPinBackend();
    return apiRequest("/staff/accounts/" + encodeURIComponent(userId) + "/pin", idToken,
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
    patientAgeFromBirthDate: ageFromBirthDate,
    approveSmpeRecord: (token, key, input) => apiRequest("/staff/medical-records/" + encodeURIComponent(key) + "/review", token, { method: "PATCH", body: JSON.stringify(input) }),
    updateSmpeRecord: (token, key, input) => apiRequest("/staff/medical-records/" + encodeURIComponent(key) + "/assessment", token, { method: "PATCH", body: JSON.stringify(input) }),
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
    friendlyError,
    getUserProfile,
    loadClinicData,
    loadOwnProfile,
    logoutStaffSession,
    markDesktopNotificationsRead,
    refreshSession,
    passwordResetOtp: (step, input) => publicApiRequest(`/password-reset/otp/${step}`, { method: "POST", body: JSON.stringify(input) }),
    requestPasswordReset,
    resolveSessionUid: sessionUid,
    renewStaffSession,
    saveClinicData,
    updatePatientProfile,
    saveClinicPatientRecord,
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
