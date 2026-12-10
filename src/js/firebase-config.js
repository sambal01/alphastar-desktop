const alphaRuntimeConfig =
  window.desktopBridge?.getRuntimeConfig?.() ?? {};

const fallbackFirebaseConfig = {
  apiKey: "AIzaSyDovlYRntcWR9RbPRVE3Bvtj_zxy14houI",
  appId: "1:269434063894:web:877eebdb44ead72c837937",
  authDomain: "alpha-star-clinic-mobile.firebaseapp.com",
  databaseURL: "https://alpha-star-clinic-mobile-default-rtdb.firebaseio.com/",
  messagingSenderId: "269434063894",
  projectId: "alpha-star-clinic-mobile",
  storageBucket: "alpha-star-clinic-mobile.firebasestorage.app",
};

function mergeNonEmptyConfig(fallback, runtime) {
  const config = { ...fallback };
  Object.entries(runtime || {}).forEach(([key, value]) => {
    if (value !== undefined && value !== null && String(value).trim()) {
      config[key] = value;
    }
  });
  return config;
}

window.alphaFirebaseConfig = mergeNonEmptyConfig(
  fallbackFirebaseConfig,
  alphaRuntimeConfig.firebase,
);
window.alphaApiBaseUrl =
  alphaRuntimeConfig.apiBaseUrl || "http://127.0.0.1:4100/api";
window.alphaAuthApiBaseUrl = alphaRuntimeConfig.authApiBaseUrl || window.alphaApiBaseUrl;
