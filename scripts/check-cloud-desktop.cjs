const api = "https://alphastar-staff-api.onrender.com/api";

async function readStatus(path) {
  try {
    const response = await fetch(api + path, {
      cache: "no-store",
      signal: AbortSignal.timeout(65_000),
    });
    return {
      status: response.status,
      body: await response.json().catch(() => null),
    };
  } catch (error) {
    return { status: error.name === "TimeoutError" ? "Timed out" : "Unavailable", body: null };
  }
}

async function checkDesktopCloud() {
  const [health, firebase, workspace] = await Promise.all([
    readStatus("/health"),
    readStatus("/ready/firebase"),
    readStatus("/ready?email=1"),
  ]);
  const capabilities = health.body?.capabilities;
  const checks = [
    ["Render API", health.body?.ok === true, health.status],
    ["Realtime Database", firebase.body?.realtimeDatabase === true, firebase.status],
    ["Cloud Firestore", firebase.body?.firestore === true, firebase.status],
    ["Clinical visits and reports", workspace.body?.clinicalWorkflow >= 3 && workspace.body?.clinicalVisitHistoryReports === true, workspace.status],
    ["Supply inventory", capabilities?.supplyInventory === 1, health.status],
    ["Desktop notifications", capabilities?.desktopNotifications === 1, health.status],
    ["Firebase reset-link fallback", capabilities?.desktopPasswordResetLink === 1, health.status],
  ];

  for (const [name, passed, status] of checks) {
    const detail = status === 200 ? "Unavailable on the current deployment" : status;
    console.log(`${passed ? "PASS" : "FAIL"}  ${name}${passed ? "" : ` (${detail})`}`);
  }

  if (workspace.body?.otpEmailConfigured === true) {
    console.log("INFO  OTP email settings are present. A separate inbox test verifies delivery.");
  } else if (workspace.body?.otpEmailConfigured === false) {
    console.log("CHECK OTP email settings are incomplete. Password recovery can use the Firebase reset link.");
  }
  const brevoStatus = {
    "sender-active": "Brevo recognizes the configured sender.",
    "sender-inactive-or-unlisted": "Brevo does not recognize the configured sender as active.",
    "outbound-ip-rejected": "Brevo rejects the Render outbound IP.",
    "key-rejected": "Brevo rejected the configured API key.",
    "sender-check-forbidden": "The current API key cannot verify Brevo senders.",
    "brevo-unavailable": "The Brevo sender check did not complete.",
  }[workspace.body?.otpEmailStatus];
  if (brevoStatus) console.log("INFO  " + brevoStatus);
  if (checks.some(([, passed]) => !passed)) process.exitCode = 1;
}

void checkDesktopCloud();
