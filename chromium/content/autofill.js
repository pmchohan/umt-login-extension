const ext = globalThis.browser ?? globalThis.chrome;

async function extractOcrFromImg(imgId = 'cool-img') {
  const img = document.getElementById(imgId);
  if (!img || !img.complete || img.naturalWidth === 0) {
    throw new Error('Image is not loaded yet');
  }

  // 1. img -> canvas -> dataUrl (locks the exact frame on screen)
  const canvas = document.createElement('canvas');
  canvas.width = img.naturalWidth;
  canvas.height = img.naturalHeight;
  canvas.getContext('2d').drawImage(img, 0, 0);
  const imageDataUrl = canvas.toDataURL('image/png');

  const response = await ext.runtime.sendMessage({
    type: "PORTAL_AUTOFILL_EXTRACT_OCR",
    imageDataUrl,
  });
  if (response?.error) {
    throw new Error(response.error);
  }
  if (typeof response?.text !== "string") {
    throw new Error("OCR request returned an invalid response.");
  }
  return response.text;
}

const SITE_CONFIGS = [
  {
    matchHost(hostname) {
      return hostname === "abc.xyz" || hostname.endsWith(".abc.xyz");
    },
    idSelector: "student_id",
    passwordSelector: "Password",
    getPassword(settings) {
      return settings.pass1;
    },
  },
  {
    matchHost(hostname) {
      return hostname === "abc2.xyz" || hostname.endsWith(".abc2.xyz");
    },
    idSelector: "username",
    passwordSelector: "password",
    getPassword(settings) {
      return settings.samePass ? settings.pass1 : settings.pass2;
    },
  },
];

const siteConfig = SITE_CONFIGS.find((cfg) =>
  cfg.matchHost(window.location.hostname.toLowerCase())
);

if (siteConfig) {
  let currentSettings = null;
  let observer = null;
  let rafPending = false;

  const nativeValueSetter = Object.getOwnPropertyDescriptor(
    window.HTMLInputElement.prototype,
    "value"
  )?.set;

  function setInputValue(input, value) {
    if (!input || typeof value !== "string" || input.value === value) {
      return;
    }
    if (nativeValueSetter) {
      nativeValueSetter.call(input, value);
    } else {
      input.value = value;
    }
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.dispatchEvent(new Event("change", { bubbles: true }));
  }

  function applyAutofill() {
    if (!currentSettings || !currentSettings.enabled) {
      return;
    }
    const idInput = document.getElementById(siteConfig.idSelector);
    const passInput = document.getElementById(siteConfig.passwordSelector);
    const targetPassword = siteConfig.getPassword(currentSettings);

    if (idInput && currentSettings.userId) {
      setInputValue(idInput, currentSettings.userId);
    }
    if (passInput && targetPassword) {
      setInputValue(passInput, targetPassword);
    }
  }

  function scheduleAutofill() {
    if (rafPending) return;
    rafPending = true;
    requestAnimationFrame(() => {
      rafPending = false;
      applyAutofill();
    });
  }

  function ensureObserver() {
    if (observer || !document.documentElement) return;
    observer = new MutationObserver(() => {
      scheduleAutofill();
    });
    observer.observe(document.documentElement, {
      childList: true,
      subtree: true,
    });
  }

  function stopObserver() {
    if (observer) {
      observer.disconnect();
      observer = null;
    }
  }

  async function init() {
    try {
      currentSettings = await ext.storage.local.get({
        userId: "",
        pass1: "",
        pass2: "",
        samePass: false,
        enabled: false,
      });

      if (currentSettings.enabled) {
        applyAutofill();
        ensureObserver();
      }
    } catch (err) {
      console.error("[Portal Autofill] Failed to load settings:", err);
    }
  }

  ext.storage.onChanged.addListener((changes, areaName) => {
    if (areaName !== "local" || !currentSettings) return;

    for (const [key, change] of Object.entries(changes)) {
      currentSettings[key] = change.newValue;
    }

    if (currentSettings.enabled) {
      applyAutofill();
      ensureObserver();
    } else {
      stopObserver();
    }
  });

  init();
}
