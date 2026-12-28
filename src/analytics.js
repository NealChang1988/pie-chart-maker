window.dataLayer = window.dataLayer || [];
function gtag() {
  window.dataLayer.push(arguments);
}

gtag("consent", "default", {
  ad_storage: "denied",
  ad_user_data: "denied",
  ad_personalization: "denied",
  analytics_storage: "granted",
});

const cleanUrl = window.location.origin + window.location.pathname;
let cleanReferrer = "";
if (document.referrer) {
  try {
    const referrerUrl = new URL(document.referrer);
    cleanReferrer = referrerUrl.origin + referrerUrl.pathname;
  } catch {
    cleanReferrer = "";
  }
}

gtag("set", {
  allow_google_signals: false,
  allow_ad_personalization_signals: false,
  restricted_data_processing: true,
  page_location: cleanUrl,
  page_path: window.location.pathname,
  page_referrer: cleanReferrer,
});

gtag("js", new Date());

gtag("config", "G-G07XBX47VB", {
  page_location: cleanUrl,
  page_path: window.location.pathname,
  page_referrer: cleanReferrer,
  send_page_view: true,
  allow_google_signals: false,
  allow_ad_personalization_signals: false,
});

const gaScript = document.createElement("script");
gaScript.async = true;
gaScript.src = "https://www.googletagmanager.com/gtag/js?id=G-G07XBX47VB";
document.head.appendChild(gaScript);
