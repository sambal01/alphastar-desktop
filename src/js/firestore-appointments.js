import { getApp, getApps, initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getAuth,
  signInWithCustomToken as firebaseSignInWithCustomToken,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  collection,
  doc,
  getDoc,
  getFirestore,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  where,
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const APPOINTMENTS_COLLECTION = "appointments";
const SLOTS_COLLECTION = "appointmentSlots";
const AUDIT_COLLECTION = "auditLogs";
const SETTINGS_COLLECTION = "appointmentSettings";
const SETTINGS_DOCUMENT = "main";
const FALLBACK_SETTINGS_DOCUMENT = "default";
const CLINIC_TIME_ZONE = "Asia/Manila";

const DEFAULT_SETTINGS = {
  days: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
  opening: "07:00",
  closing: "18:00",
  maxBookingsPerSlot: 5,
  slotMinutes: 60,
  unavailable: [],
};

let firebaseApp;
let firestoreDb;
let firebaseAuth;

function config() {
  return window.alphaFirebaseConfig || {};
}

function configured() {
  const current = config();
  return Boolean(current.apiKey && current.projectId && current.appId);
}

function initFirebase() {
  if (!configured()) {
    throw new Error("Missing Firebase configuration for Firestore appointments.");
  }
  firebaseApp = firebaseApp || (getApps().length ? getApp() : initializeApp(config()));
  firestoreDb = firestoreDb || getFirestore(firebaseApp);
  firebaseAuth = firebaseAuth || getAuth(firebaseApp);
  return { auth: firebaseAuth, db: firestoreDb };
}

async function signInWithCustomToken(customToken) {
  const { auth } = initFirebase();
  if (!customToken) {
    if (auth.currentUser) return auth.currentUser;
    throw new Error("A secure desktop Firebase session is required for appointments.");
  }
  const credential = await firebaseSignInWithCustomToken(auth, customToken);
  return credential.user;
}

function normalizeTime(value = "") {
  const rawValue = String(value || "").trim();
  if (!rawValue) return "";
  const direct = rawValue.match(/^(\d{1,2}):(\d{2})$/);
  if (direct) {
    const hour = Number(direct[1]);
    const minute = Number(direct[2]);
    if (hour >= 0 && hour <= 23 && minute >= 0 && minute <= 59) {
      return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
    }
  }
  const meridiemMatch = rawValue.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (meridiemMatch) {
    let hour = Number(meridiemMatch[1]);
    const minute = Number(meridiemMatch[2]);
    const meridiem = meridiemMatch[3].toUpperCase();
    if (meridiem === "PM" && hour < 12) hour += 12;
    if (meridiem === "AM" && hour === 12) hour = 0;
    return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
  }
  const parsed = new Date(rawValue);
  if (Number.isNaN(parsed.getTime())) return "";
  return `${String(parsed.getHours()).padStart(2, "0")}:${String(parsed.getMinutes()).padStart(2, "0")}`;
}

function toMinutes(value = "") {
  const normalized = normalizeTime(value);
  const [hour = "0", minute = "0"] = normalized.split(":");
  return Number(hour) * 60 + Number(minute);
}

function fromMinutes(totalMinutes = 0) {
  const bounded = Math.max(0, Math.min(24 * 60, Number(totalMinutes) || 0));
  const hour = Math.floor(bounded / 60);
  const minute = bounded % 60;
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

function formatTime(value = "") {
  const normalized = normalizeTime(value);
  if (!normalized) return "";
  return new Intl.DateTimeFormat("en-PH", {
    hour: "numeric",
    hour12: true,
    minute: "2-digit",
    timeZone: CLINIC_TIME_ZONE,
  }).format(new Date(`2000-01-01T${normalized}:00+08:00`));
}

function addMinutes(value = "", minutes = 60) {
  const normalized = normalizeTime(value);
  if (!normalized) return "";
  return fromMinutes(toMinutes(normalized) + Number(minutes || 0));
}

function dateOnly(value = "") {
  if (!value) return "";
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return value;
  }
  const date = value?.toDate ? value.toDate() : new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-CA", {
    day: "2-digit",
    month: "2-digit",
    timeZone: CLINIC_TIME_ZONE,
    year: "numeric",
  }).format(date);
}

function timestampToIso(value) {
  if (!value) return "";
  if (typeof value === "string") return value;
  if (value instanceof Date) return value.toISOString();
  if (typeof value.toDate === "function") return value.toDate().toISOString();
  if (typeof value.seconds === "number") {
    return new Date(value.seconds * 1000).toISOString();
  }
  return "";
}

function dayKey(dateValue = "") {
  const date = new Date(`${dateValue}T00:00:00+08:00`);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-US", {
    timeZone: CLINIC_TIME_ZONE,
    weekday: "short",
  }).format(date);
}

function clinicDateToday() {
  return new Intl.DateTimeFormat("en-CA", {
    day: "2-digit",
    month: "2-digit",
    timeZone: CLINIC_TIME_ZONE,
    year: "numeric",
  }).format(new Date());
}

function clinicNowMinutes() {
  const parts = new Intl.DateTimeFormat("en-US", {
    hour: "2-digit",
    hour12: false,
    minute: "2-digit",
    timeZone: CLINIC_TIME_ZONE,
  }).formatToParts(new Date());
  const hour = Number(parts.find((part) => part.type === "hour")?.value || 0);
  const minute = Number(parts.find((part) => part.type === "minute")?.value || 0);
  return hour * 60 + minute;
}

function safeIdPart(value = "") {
  return String(value || "")
    .trim()
    .replace(/[^A-Za-z0-9_-]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

function slotIdFor(dateValue = "", startTime = "", endTime = "") {
  const datePart = safeIdPart(dateValue);
  const startPart = safeIdPart(normalizeTime(startTime).replace(":", ""));
  const endPart = safeIdPart(normalizeTime(endTime).replace(":", ""));
  return `${datePart}_${startPart}_${endPart}`;
}

function normalizeBookingSource(value = "") {
  const normalized = String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_");
  if (["website", "web", "public_web", "public"].includes(normalized)) return "website";
  if (["mobile", "mobile_app", "app", "patient_app"].includes(normalized)) return "mobile";
  if (["desktop", "staff", "staff_created", "clinic_staff"].includes(normalized)) return "desktop";
  if (["walk_in", "walkin", "walk_in_desktop", "onsite"].includes(normalized)) return "walk_in";
  return "unknown";
}

function normalizeAppointmentStatus(value = "") {
  const normalized = String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_");
  if (!normalized) return "pending";
  if (["approved", "confirmed", "scheduled", "accepted"].includes(normalized)) return "scheduled";
  if (["checkedin", "checked_in", "arrived", "in_queue"].includes(normalized)) return "checked_in";
  if (["in_progress", "in_consultation", "in_service", "serving"].includes(normalized)) return "in_progress";
  if (["done", "finished", "complete", "completed"].includes(normalized)) return "completed";
  if (["cancelled", "canceled", "rejected"].includes(normalized)) return "cancelled";
  if (["no_show", "noshow"].includes(normalized)) return "no_show";
  return normalized;
}

function isActiveBookingStatus(status = "") {
  return !["cancelled", "no_show", "rejected", "void", "failed"].includes(
    normalizeAppointmentStatus(status),
  );
}

function normalizeSettings(value = {}) {
  const settings = { ...DEFAULT_SETTINGS, ...(value || {}) };
  const slotMinutes = Number(settings.slotMinutes || settings.slotDurationMinutes || 60);
  const maxBookingsPerSlot = Number(
    settings.maxBookingsPerSlot ||
      settings.maxBookings ||
      settings.slotCapacity ||
      settings.capacity ||
      settings.slots ||
      DEFAULT_SETTINGS.maxBookingsPerSlot,
  );
  return {
    ...settings,
    closing: normalizeTime(settings.closing) || DEFAULT_SETTINGS.closing,
    days: Array.isArray(settings.days) && settings.days.length ? settings.days : DEFAULT_SETTINGS.days,
    maxBookingsPerSlot: Number.isFinite(maxBookingsPerSlot) && maxBookingsPerSlot > 0 ? maxBookingsPerSlot : DEFAULT_SETTINGS.maxBookingsPerSlot,
    opening: normalizeTime(settings.opening) || DEFAULT_SETTINGS.opening,
    slotMinutes: Number.isFinite(slotMinutes) && slotMinutes > 0 ? slotMinutes : DEFAULT_SETTINGS.slotMinutes,
    unavailable: Array.isArray(settings.unavailable || settings.closedDates)
      ? settings.unavailable || settings.closedDates
      : [],
  };
}

async function loadSettings() {
  const { db } = initFirebase();
  try {
    const snapshot = await getDoc(doc(db, SETTINGS_COLLECTION, SETTINGS_DOCUMENT));
    if (snapshot.exists()) {
      return normalizeSettings(snapshot.data());
    }
    const fallbackSnapshot = await getDoc(doc(db, SETTINGS_COLLECTION, FALLBACK_SETTINGS_DOCUMENT));
    return normalizeSettings(fallbackSnapshot.exists() ? fallbackSnapshot.data() : {});
  } catch (error) {
    console.warn("Unable to load appointment settings; using defaults.", error);
    return normalizeSettings();
  }
}

function appointmentIdsFromSlot(slot = {}) {
  if (Array.isArray(slot.appointmentIds)) return [...new Set(slot.appointmentIds.map(String))];
  if (Array.isArray(slot.appointments)) return [...new Set(slot.appointments.map(String))];
  return [];
}

function slotIsExpired(dateValue = "", endTime = "") {
  if (dateValue !== clinicDateToday()) return false;
  return toMinutes(endTime) <= clinicNowMinutes();
}

function buildSlotsForDate(dateValue, appointments = [], options = {}) {
  const settings = normalizeSettings(options.settings || {});
  const openMinutes = toMinutes(settings.opening);
  const closeMinutes = toMinutes(settings.closing);
  const isClosedDay =
    !settings.days.includes(dayKey(dateValue)) ||
    settings.unavailable.includes(dateValue) ||
    closeMinutes <= openMinutes;
  const slots = [];

  for (
    let start = openMinutes;
    start + settings.slotMinutes <= closeMinutes;
    start += settings.slotMinutes
  ) {
    const startTime = fromMinutes(start);
    const endTime = fromMinutes(start + settings.slotMinutes);
    const timeSlotId = slotIdFor(dateValue, startTime, endTime);
    const activeBookings = appointments.filter((appointment) => {
      if (String(appointment.id || "") === String(options.excludeAppointmentId || "")) {
        return false;
      }
      const appointmentDate =
        appointment.appointmentDate || appointment.date || dateOnly(appointment.scheduledAt);
      const appointmentStart = normalizeTime(appointment.startTime || appointment.time);
      const appointmentSlotId =
        appointment.timeSlotId ||
        (appointmentDate && appointmentStart
          ? slotIdFor(
              appointmentDate,
              appointmentStart,
              appointment.endTime || addMinutes(appointmentStart, settings.slotMinutes),
            )
          : "");
      return (
        appointmentDate === dateValue &&
        appointmentSlotId === timeSlotId &&
        isActiveBookingStatus(appointment.status || appointment.appointmentStatus)
      );
    }).length;
    const maxBookings = settings.maxBookingsPerSlot;
    const remaining = Math.max(0, maxBookings - activeBookings);
    const expired = slotIsExpired(dateValue, endTime);
    const status = isClosedDay
      ? "closed"
      : expired
        ? "expired"
        : activeBookings >= maxBookings
          ? "full"
          : remaining <= 1
            ? "few"
            : "available";

    slots.push({
      bookedCount: activeBookings,
      date: dateValue,
      endTime,
      label: `${formatTime(startTime)} - ${formatTime(endTime)}`,
      maxBookingsPerSlot: maxBookings,
      remaining,
      selectable: ["available", "few"].includes(status),
      startTime,
      status,
      timeSlotId,
    });
  }

  return slots;
}

function appointmentEndHasPassed(appointment = {}) {
  const dateValue = appointment.appointmentDate || appointment.date || dateOnly(appointment.scheduledAt);
  const endTime =
    appointment.endTime ||
    addMinutes(appointment.startTime || appointment.time || "", DEFAULT_SETTINGS.slotMinutes);
  if (!dateValue || !endTime) return false;
  if (dateValue < clinicDateToday()) return true;
  if (dateValue > clinicDateToday()) return false;
  return slotIsExpired(dateValue, endTime);
}

function scheduledIso(dateValue = "", startTime = "") {
  const normalized = normalizeTime(startTime);
  if (!dateValue || !normalized) return "";
  return new Date(`${dateValue}T${normalized}:00+08:00`).toISOString();
}

function mapAppointmentDoc(snapshot) {
  const appointment = snapshot.data() || {};
  const scheduledAtIso = timestampToIso(appointment.scheduledAt);
  const appointmentDate =
    appointment.appointmentDate ||
    appointment.date ||
    dateOnly(scheduledAtIso);
  const startTime = normalizeTime(
    appointment.startTime ||
      appointment.time ||
      (scheduledAtIso ? new Date(scheduledAtIso).toLocaleTimeString("en-PH", {
        hour: "2-digit",
        hour12: false,
        minute: "2-digit",
        timeZone: CLINIC_TIME_ZONE,
      }) : ""),
  );
  const endTime = normalizeTime(
    appointment.endTime ||
      appointment.end_time ||
      addMinutes(startTime, DEFAULT_SETTINGS.slotMinutes),
  );
  const bookingSource = normalizeBookingSource(
    appointment.bookingSource ||
      appointment.booking_source ||
      appointment.source ||
      (String(snapshot.id || "").startsWith("web_") ? "website" : String(snapshot.id || "").startsWith("mobile_") ? "mobile" : ""),
  );
  const status = normalizeAppointmentStatus(
    appointment.status || appointment.appointmentStatus,
  );
  const patientName =
    appointment.patientName ||
    appointment.guestName ||
    appointment.fullName ||
    appointment.name ||
    "Patient";
  const phone =
    appointment.contactNumber ||
    appointment.contactPhone ||
    appointment.guestPhone ||
    appointment.phone ||
    appointment.contact ||
    "";
  const email =
    appointment.email ||
    appointment.contactEmail ||
    appointment.guestEmail ||
    appointment.patientEmail ||
    "";
  const serviceName =
    appointment.serviceName ||
    appointment.reason ||
    appointment.selectedService ||
    appointment.service ||
    "Clinic service";

  return {
    ...appointment,
    _canonicalStatus: appointment.status,
    _firestoreAppointment: true,
    appointmentDate,
    appointmentStatus: status,
    bookedAt: timestampToIso(appointment.createdAt) || appointment.bookedAt || "",
    bookingSource,
    booking_source: bookingSource,
    contactNumber: phone,
    date: appointmentDate,
    doctor: appointment.doctorName || appointment.doctor || appointment.physicianName || "Clinic team",
    email,
    endTime,
    id: snapshot.id,
    notes: appointment.notes || appointment.concerns || "",
    patientName,
    patientNo:
      appointment.patientNo ||
      appointment.patientId ||
      appointment.patientUserId ||
      appointment.userId ||
      "",
    patientUserId: appointment.patientUserId || appointment.userId || "",
    phone,
    reason: serviceName,
    ref: appointment.appointmentNumber || appointment.ref || snapshot.id,
    scheduledAt: appointment.scheduledAt || scheduledAtIso,
    serviceName,
    source: bookingSource,
    startTime,
    status,
    time: startTime,
    timeSlotId:
      appointment.timeSlotId ||
      (appointmentDate && startTime && endTime ? slotIdFor(appointmentDate, startTime, endTime) : ""),
  };
}

function sortAppointments(appointments = []) {
  return [...appointments].sort((left, right) => {
    const leftDate = `${left.date || ""} ${normalizeTime(left.startTime || left.time || "")}`;
    const rightDate = `${right.date || ""} ${normalizeTime(right.startTime || right.time || "")}`;
    return leftDate.localeCompare(rightDate);
  });
}

function subscribeAppointments(onChange, onError) {
  const { db } = initFirebase();
  const appointmentsQuery = query(collection(db, APPOINTMENTS_COLLECTION));
  return onSnapshot(
    appointmentsQuery,
    (snapshot) => {
      const appointments = sortAppointments(snapshot.docs.map(mapAppointmentDoc));
      onChange?.(appointments, {
        fromCache: snapshot.metadata.fromCache,
        size: appointments.length,
      });
    },
    (error) => {
      onError?.(error);
    },
  );
}

function actorPayload(actor = {}) {
  return {
    actorEmail: actor.email || "",
    actorId: actor.uid || actor.id || "",
    actorName: actor.name || "Clinic Staff",
    actorRole: actor.role || "staff",
  };
}

function auditActionLabel(action = "") {
  const labels = {
    appointment_cancelled: "Appointment Cancelled",
    appointment_checked_in: "Patient Checked In",
    appointment_completed: "Appointment Completed",
    appointment_created: "Appointment Created",
    appointment_in_progress: "Service Started",
    appointment_no_show: "Appointment Marked No Show",
    appointment_rescheduled: "Appointment Rescheduled",
    appointment_scheduled: "Appointment Scheduled",
  };
  return labels[action] || action.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

async function writeAuditLog(action, appointment = {}, actor = {}, details = {}) {
  const { db } = initFirebase();
  const logRef = doc(collection(db, AUDIT_COLLECTION));
  const actorDetails = actorPayload(actor);
  await setDoc(logRef, {
    action,
    actionLabel: auditActionLabel(action),
    appointmentId: appointment.id || "",
    appointmentReference: appointment.appointmentNumber || appointment.ref || "",
    createdAt: serverTimestamp(),
    details,
    patientName:
      appointment.patientName ||
      appointment.guestName ||
      appointment.fullName ||
      "",
    performedByEmail: actorDetails.actorEmail,
    performedById: actorDetails.actorId,
    performedByName: actorDetails.actorName,
    performedByRole: actorDetails.actorRole,
    role: actorDetails.actorRole,
    source: "desktop",
    status: "success",
    summary: details.summary || action.replaceAll("_", " "),
    targetCollection: APPOINTMENTS_COLLECTION,
    targetId: appointment.id || "",
    type: action,
    ...actorDetails,
  }).catch((error) => {
    console.warn("Appointment audit log was not saved.", error);
  });
}

function mapAuditLogDoc(snapshot) {
  const log = snapshot.data() || {};
  return {
    ...log,
    action: log.action || log.type || "system_event",
    actionLabel: log.actionLabel || auditActionLabel(log.action || log.type || "system_event"),
    actorEmail: log.actorEmail || log.userEmail || log.performedByEmail || "",
    actorId: log.actorId || log.userId || log.performedById || "",
    actorName: log.actorName || log.userName || log.performedByName || log.patientName || "Alphastar System",
    actorRole: log.actorRole || log.role || log.performedByRole || "system",
    createdAt: timestampToIso(log.createdAt) || new Date().toISOString(),
    id: snapshot.id,
    source: log.source || "desktop",
    status: log.status || "success",
    summary: log.summary || auditActionLabel(log.action || log.type || "system_event"),
    targetId: log.targetId || log.appointmentId || log.userId || "",
    type: log.type || log.action || "system_event",
  };
}

function subscribeAuditLogs(onChange, onError, limitCount = 150) {
  const { db } = initFirebase();
  return onSnapshot(
    query(
      collection(db, AUDIT_COLLECTION),
      orderBy("createdAt", "desc"),
      limit(Number(limitCount) || 150),
    ),
    (snapshot) => {
      onChange?.(snapshot.docs.map(mapAuditLogDoc), {
        fromCache: snapshot.metadata.fromCache,
        size: snapshot.size,
      });
    },
    (error) => onError?.(error),
  );
}

function updateTimestampForStatus(status) {
  return {
    checked_in: "checkedInAt",
    completed: "completedAt",
    in_progress: "serviceStartedAt",
    no_show: "noShowAt",
    scheduled: "scheduledConfirmedAt",
  }[normalizeAppointmentStatus(status)];
}

function assertTransition(currentStatus, nextStatus, appointment) {
  const current = normalizeAppointmentStatus(currentStatus);
  const next = normalizeAppointmentStatus(nextStatus);
  const allowed = {
    checked_in: ["in_progress", "cancelled"],
    completed: [],
    in_progress: ["completed", "cancelled"],
    no_show: [],
    pending: ["scheduled", "cancelled", "no_show"],
    scheduled: ["checked_in", "cancelled", "no_show"],
  };
  if (next === current) return;
  if (next === "no_show" && !appointmentEndHasPassed(appointment)) {
    throw new Error("No Show is only available after the appointment time has passed.");
  }
  if (!(allowed[current] || []).includes(next)) {
    throw new Error(`Cannot change ${current.replaceAll("_", " ")} to ${next.replaceAll("_", " ")}.`);
  }
}

async function removeAppointmentFromSlot(transaction, slotId = "", appointmentId = "") {
  if (!slotId || !appointmentId) return;
  const { db } = initFirebase();
  const slotRef = doc(db, SLOTS_COLLECTION, slotId);
  const slotSnapshot = await transaction.get(slotRef);
  if (!slotSnapshot.exists()) return;
  const ids = appointmentIdsFromSlot(slotSnapshot.data()).filter(
    (id) => id !== appointmentId,
  );
  transaction.set(
    slotRef,
    {
      appointmentIds: ids,
      bookedCount: Math.max(0, Number(slotSnapshot.data().bookedCount || ids.length + 1) - 1),
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  );
}

async function validateAndReserveSlot(transaction, slotInput, options = {}) {
  const { db } = initFirebase();
  const settings = normalizeSettings(options.settings || (await loadSettings()));
  const appointmentDate = slotInput.appointmentDate || slotInput.date;
  const startTime = normalizeTime(slotInput.startTime);
  const endTime = normalizeTime(slotInput.endTime || addMinutes(startTime, settings.slotMinutes));
  const timeSlotId = slotInput.timeSlotId || slotIdFor(appointmentDate, startTime, endTime);
  const generatedSlot = buildSlotsForDate(appointmentDate, [], { settings }).find(
    (slot) => slot.timeSlotId === timeSlotId,
  );

  if (!generatedSlot || !generatedSlot.selectable) {
    const message =
      generatedSlot?.status === "full"
        ? "Sorry, this time slot is already full. Please select another available time."
        : "This time slot is closed or has already passed. Please select another available time.";
    throw new Error(message);
  }

  const slotRef = doc(db, SLOTS_COLLECTION, timeSlotId);
  const slotSnapshot = await transaction.get(slotRef);
  const slotData = slotSnapshot.exists() ? slotSnapshot.data() : {};
  const excludedId = String(options.excludeAppointmentId || "");
  const rawSlotIds = appointmentIdsFromSlot(slotData);
  const excludedAlreadyReserved = Boolean(
    excludedId && rawSlotIds.includes(excludedId),
  );
  const slotIds = rawSlotIds.filter((id) => id !== excludedId);
  const activeQuery = query(
    collection(db, APPOINTMENTS_COLLECTION),
    where("timeSlotId", "==", timeSlotId),
  );
  const activeSnapshot = await transaction.get(activeQuery);
  const activeIds = activeSnapshot.docs
    .filter((appointmentDoc) => appointmentDoc.id !== String(options.excludeAppointmentId || ""))
    .filter((appointmentDoc) =>
      isActiveBookingStatus(
        appointmentDoc.data().status || appointmentDoc.data().appointmentStatus,
      ),
    )
    .map((appointmentDoc) => appointmentDoc.id);
  const activeCount = Math.max(
    Math.max(0, Number(slotData.bookedCount || 0) - (excludedAlreadyReserved ? 1 : 0)),
    slotIds.length,
    activeIds.length,
  );

  if (activeCount >= settings.maxBookingsPerSlot) {
    throw new Error("Sorry, this time slot is already full. Please select another available time.");
  }

  const nextIds = [...new Set([...slotIds, ...activeIds, options.appointmentId].filter(Boolean).map(String))];
  transaction.set(
    slotRef,
    {
      appointmentIds: nextIds,
      bookedCount: activeCount + 1,
      date: appointmentDate,
      endTime,
      label: `${formatTime(startTime)} - ${formatTime(endTime)}`,
      maxBookingsPerSlot: settings.maxBookingsPerSlot,
      slotMinutes: settings.slotMinutes,
      startTime,
      status: activeCount + 1 >= settings.maxBookingsPerSlot ? "full" : "available",
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  );

  return { appointmentDate, endTime, settings, startTime, timeSlotId };
}

async function updateStatus(appointmentId, nextStatus, actor = {}, extra = {}) {
  const { db } = initFirebase();
  const normalizedNextStatus = normalizeAppointmentStatus(nextStatus);
  let updatedAppointment = null;

  await runTransaction(db, async (transaction) => {
    const appointmentRef = doc(db, APPOINTMENTS_COLLECTION, appointmentId);
    const appointmentSnapshot = await transaction.get(appointmentRef);
    if (!appointmentSnapshot.exists()) throw new Error("Appointment was not found.");

    const appointment = { id: appointmentSnapshot.id, ...appointmentSnapshot.data() };
    const currentStatus = normalizeAppointmentStatus(
      appointment.status || appointment.appointmentStatus,
    );
    assertTransition(currentStatus, normalizedNextStatus, appointment);

    const timestampField = updateTimestampForStatus(normalizedNextStatus);
    if (currentStatus === "pending" && normalizedNextStatus === "scheduled") {
      const appointmentDate =
        appointment.appointmentDate || appointment.date || dateOnly(appointment.scheduledAt);
      const startTime = normalizeTime(appointment.startTime || appointment.time);
      const endTime = normalizeTime(
        appointment.endTime || addMinutes(startTime, DEFAULT_SETTINGS.slotMinutes),
      );
      if (appointmentDate && startTime && endTime) {
        await validateAndReserveSlot(
          transaction,
          {
            appointmentDate,
            endTime,
            startTime,
            timeSlotId:
              appointment.timeSlotId ||
              slotIdFor(appointmentDate, startTime, endTime),
          },
          {
            appointmentId: appointmentSnapshot.id,
            excludeAppointmentId: appointmentSnapshot.id,
          },
        );
      }
    }
    const patch = {
      appointmentStatus: normalizedNextStatus,
      status: normalizedNextStatus,
      updatedAt: serverTimestamp(),
      updatedBy: actor.uid || actor.id || "",
      updatedByName: actor.name || "Clinic Staff",
    };
    if (timestampField) patch[timestampField] = serverTimestamp();
    if (normalizedNextStatus === "cancelled") {
      patch.cancelledAt = serverTimestamp();
      patch.cancellationReason = extra.cancellationReason || "";
      patch.decisionReason = extra.cancellationReason || "";
    }
    if (normalizedNextStatus === "no_show") {
      patch.noShowAt = serverTimestamp();
    }

    if (["cancelled", "no_show"].includes(normalizedNextStatus)) {
      await removeAppointmentFromSlot(
        transaction,
        appointment.timeSlotId,
        appointmentSnapshot.id,
      );
    }

    transaction.update(appointmentRef, patch);
    updatedAppointment = { ...appointment, ...patch, status: normalizedNextStatus };
  });

  await writeAuditLog(`appointment_${normalizedNextStatus}`, updatedAppointment, actor, {
    cancellationReason: extra.cancellationReason || "",
    summary: `Appointment marked ${normalizedNextStatus.replaceAll("_", " ")}.`,
  });
  return updatedAppointment;
}

async function cancelAppointment(appointmentId, actor = {}, reason = "") {
  return updateStatus(appointmentId, "cancelled", actor, {
    cancellationReason: reason,
  });
}

async function rescheduleAppointment(appointmentId, slotInput = {}, actor = {}) {
  const { db } = initFirebase();
  let updatedAppointment = null;

  await runTransaction(db, async (transaction) => {
    const appointmentRef = doc(db, APPOINTMENTS_COLLECTION, appointmentId);
    const appointmentSnapshot = await transaction.get(appointmentRef);
    if (!appointmentSnapshot.exists()) throw new Error("Appointment was not found.");
    const appointment = { id: appointmentSnapshot.id, ...appointmentSnapshot.data() };
    const currentStatus = normalizeAppointmentStatus(
      appointment.status || appointment.appointmentStatus,
    );

    if (!["pending", "scheduled"].includes(currentStatus)) {
      throw new Error("Only pending or scheduled appointments can be rescheduled.");
    }

    const settings = await loadSettings();
    const appointmentDate = slotInput.appointmentDate || slotInput.date;
    const startTime = normalizeTime(slotInput.startTime);
    const endTime = normalizeTime(slotInput.endTime || addMinutes(startTime, settings.slotMinutes));
    const timeSlotId = slotInput.timeSlotId || slotIdFor(appointmentDate, startTime, endTime);
    const oldSlotId = appointment.timeSlotId || "";

    if (!appointmentDate || !startTime || !endTime) {
      throw new Error("Choose a valid appointment date and time slot.");
    }

    const generatedSlot = buildSlotsForDate(appointmentDate, [], { settings }).find(
      (slot) => slot.timeSlotId === timeSlotId,
    );
    if (!generatedSlot || !generatedSlot.selectable) {
      throw new Error("This time slot is closed or has already passed. Please select another available time.");
    }

    if (oldSlotId !== timeSlotId) {
      const oldSlotRef = oldSlotId ? doc(db, SLOTS_COLLECTION, oldSlotId) : null;
      const newSlotRef = doc(db, SLOTS_COLLECTION, timeSlotId);
      const oldSlotSnapshot = oldSlotRef ? await transaction.get(oldSlotRef) : null;
      const newSlotSnapshot = await transaction.get(newSlotRef);
      const activeQuery = query(
        collection(db, APPOINTMENTS_COLLECTION),
        where("timeSlotId", "==", timeSlotId),
      );
      const activeSnapshot = await transaction.get(activeQuery);
      const newSlotData = newSlotSnapshot.exists() ? newSlotSnapshot.data() : {};
      const rawSlotIds = appointmentIdsFromSlot(newSlotData);
      const excludedAlreadyReserved = rawSlotIds.includes(String(appointmentId));
      const slotIds = rawSlotIds.filter((id) => id !== String(appointmentId));
      const activeIds = activeSnapshot.docs
        .filter((appointmentDoc) => appointmentDoc.id !== String(appointmentId))
        .filter((appointmentDoc) =>
          isActiveBookingStatus(
            appointmentDoc.data().status || appointmentDoc.data().appointmentStatus,
          ),
        )
        .map((appointmentDoc) => appointmentDoc.id);
      const activeCount = Math.max(
        Math.max(0, Number(newSlotData.bookedCount || 0) - (excludedAlreadyReserved ? 1 : 0)),
        slotIds.length,
        activeIds.length,
      );

      if (activeCount >= settings.maxBookingsPerSlot) {
        throw new Error("Sorry, this time slot is already full. Please select another available time.");
      }

      const nextIds = [
        ...new Set([...slotIds, ...activeIds, appointmentId].filter(Boolean).map(String)),
      ];
      transaction.set(
        newSlotRef,
        {
          appointmentIds: nextIds,
          bookedCount: activeCount + 1,
          date: appointmentDate,
          endTime,
          label: `${formatTime(startTime)} - ${formatTime(endTime)}`,
          maxBookingsPerSlot: settings.maxBookingsPerSlot,
          slotMinutes: settings.slotMinutes,
          startTime,
          status:
            activeCount + 1 >= settings.maxBookingsPerSlot ? "full" : "available",
          updatedAt: serverTimestamp(),
        },
        { merge: true },
      );

      if (oldSlotRef && oldSlotSnapshot?.exists()) {
        const oldSlotData = oldSlotSnapshot.data();
        const oldIds = appointmentIdsFromSlot(oldSlotData).filter(
          (id) => id !== String(appointmentId),
        );
        transaction.set(
          oldSlotRef,
          {
            appointmentIds: oldIds,
            bookedCount: Math.max(
              0,
              Number(oldSlotData.bookedCount || oldIds.length + 1) - 1,
            ),
            updatedAt: serverTimestamp(),
          },
          { merge: true },
        );
      }
    }

    const patch = {
      appointmentDate,
      date: appointmentDate,
      endTime,
      previousAppointmentDate: appointment.appointmentDate || appointment.date || "",
      previousEndTime: appointment.endTime || "",
      previousStartTime: appointment.startTime || appointment.time || "",
      rescheduledAt: serverTimestamp(),
      scheduledAt: scheduledIso(appointmentDate, startTime),
      startTime,
      time: startTime,
      timeSlotId,
      updatedAt: serverTimestamp(),
      updatedBy: actor.uid || actor.id || "",
      updatedByName: actor.name || "Clinic Staff",
    };
    transaction.update(appointmentRef, patch);
    updatedAppointment = { ...appointment, ...patch };
  });

  await writeAuditLog("appointment_rescheduled", updatedAppointment, actor, {
    summary: "Appointment rescheduled.",
  });
  return updatedAppointment;
}

async function createDesktopAppointment(input = {}, actor = {}) {
  const { db } = initFirebase();
  const appointmentId = `desktop_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  let savedAppointment = null;

  await runTransaction(db, async (transaction) => {
    const settings = await loadSettings();
    const patientName = String(input.patientName || "").trim();
    const contactNumber = String(input.contactNumber || input.phone || "").trim();
    const serviceName = String(input.serviceName || input.reason || "").trim();
    const appointmentDate = input.appointmentDate || input.date;
    const startTime = normalizeTime(input.startTime);
    const endTime = normalizeTime(input.endTime || addMinutes(startTime, settings.slotMinutes));
    const timeSlotId = input.timeSlotId || slotIdFor(appointmentDate, startTime, endTime);

    if (!patientName || !contactNumber || !serviceName || !appointmentDate || !startTime || !endTime) {
      throw new Error("Complete the patient, service, date, and available time slot before saving.");
    }

    await validateAndReserveSlot(
      transaction,
      { appointmentDate, endTime, startTime, timeSlotId },
      { appointmentId, settings },
    );

    const appointmentNumber = `APT-DESK-${String(Date.now()).slice(-8)}`;
    savedAppointment = {
      appointmentDate,
      appointmentNumber,
      appointmentStatus: "scheduled",
      bookingSource: "desktop",
      booking_source: "desktop",
      contactNumber,
      createdAt: serverTimestamp(),
      createdBy: actor.uid || actor.id || "",
      createdByName: actor.name || "Clinic Staff",
      date: appointmentDate,
      doctor: input.doctor || "Clinic team",
      email: String(input.email || "").trim(),
      endTime,
      notes: String(input.notes || "").trim(),
      patientId: String(input.patientId || "").trim(),
      patientName,
      patientUserId: String(input.patientUserId || "").trim(),
      phone: contactNumber,
      reason: serviceName,
      scheduledAt: scheduledIso(appointmentDate, startTime),
      serviceId: String(input.serviceId || "").trim(),
      serviceName,
      source: "desktop",
      startTime,
      status: "scheduled",
      time: startTime,
      timeSlotId,
      updatedAt: serverTimestamp(),
    };
    transaction.set(doc(db, APPOINTMENTS_COLLECTION, appointmentId), savedAppointment);
  });

  await writeAuditLog(
    "appointment_created",
    { id: appointmentId, ...savedAppointment },
    actor,
    { summary: "Desktop appointment created." },
  );
  return { id: appointmentId, ...savedAppointment };
}

window.AlphaFirestoreAppointments = {
  APPOINTMENTS_COLLECTION,
  SLOTS_COLLECTION,
  appointmentEndHasPassed,
  buildSlotsForDate,
  configured,
  createDesktopAppointment,
  formatTime,
  loadSettings,
  normalizeAppointmentStatus,
  normalizeBookingSource,
  normalizeSettings,
  normalizeTime,
  rescheduleAppointment,
  signInWithCustomToken,
  slotIdFor,
  subscribeAuditLogs,
  subscribeAppointments,
  updateStatus,
  cancelAppointment,
};

window.dispatchEvent(new CustomEvent("alphastar-firestore-appointments-ready"));
