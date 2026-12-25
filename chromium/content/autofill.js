const ext = globalThis.browser ?? globalThis.chrome;

async function extractOcrFromImg(imgId = 'cool-img') {
  const img = document.getElementById(imgId);
  if (!img) {
    throw new Error(`Image #${imgId} was not found.`);
  }
  if (!img.complete) {
    await new Promise((resolve, reject) => {
      const cleanup = () => {
        img.removeEventListener("load", onLoad);
        img.removeEventListener("error", onError);
      };
      const onLoad = () => {
        cleanup();
        resolve();
      };
      const onError = () => {
        cleanup();
        reject(new Error(`Image #${imgId} failed to load.`));
      };

      img.addEventListener("load", onLoad, { once: true });
      img.addEventListener("error", onError, { once: true });
    });
  }
  if (img.naturalWidth === 0) {
    throw new Error(`Image #${imgId} is not loaded.`);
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
  return response.text.replace(/[^a-zA-Z0-9]/g, "");
}

let ocrToastHost = null;
let ocrToastMessage = null;
let ocrToastLiveRegion = null;
let ocrToastReturnFocus = null;

function ensureOcrToastLiveRegion() {
  if (ocrToastLiveRegion?.isConnected) return;

  ocrToastLiveRegion = document.createElement("div");
  ocrToastLiveRegion.setAttribute("role", "status");
  ocrToastLiveRegion.setAttribute("aria-live", "polite");
  ocrToastLiveRegion.setAttribute("aria-atomic", "true");
  ocrToastLiveRegion.style.cssText =
    "position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap;border:0";
  document.documentElement.append(ocrToastLiveRegion);
}

function showOcrWarningToast(message) {
  ensureOcrToastLiveRegion();
  if (!ocrToastHost?.contains(document.activeElement)) {
    ocrToastReturnFocus = document.activeElement;
  }
  ocrToastLiveRegion.textContent = "";
  requestAnimationFrame(() => {
    if (ocrToastLiveRegion?.isConnected) {
      ocrToastLiveRegion.textContent = message;
    }
  });

  if (!ocrToastHost || !ocrToastHost.isConnected) {
    const host = document.createElement("div");
    const shadow = host.attachShadow({ mode: "open" });
    const style = document.createElement("style");
    style.textContent = `
      :host {
        all: initial;
        display: block;
        position: fixed;
        inset: auto 16px 16px auto;
        z-index: 2147483647;
        max-width: calc(100vw - 32px);
        font-family: system-ui, sans-serif;
      }
      :host([popover]) {
        margin: 0;
        padding: 0;
        border: 0;
        overflow: visible;
        background: transparent;
        color: inherit;
      }
      .toast {
        display: flex;
        align-items: flex-start;
        gap: 12px;
        width: min(360px, calc(100vw - 32px));
        padding: 12px;
        border: 1px solid #c2410c;
        border-radius: 8px;
        background: #fff7ed;
        color: #7c2d12;
        box-shadow: 0 4px 16px rgb(0 0 0 / 20%);
        font-size: 14px;
        line-height: 1.4;
      }
      .message {
        flex: 1;
        margin: 0;
      }
      button {
        flex: none;
        min-height: 32px;
        padding: 4px 8px;
        border: 1px solid #9a3412;
        border-radius: 5px;
        background: transparent;
        color: inherit;
        font: inherit;
        cursor: pointer;
      }
      button:focus-visible {
        outline: 3px solid #0b57d0;
        outline-offset: 2px;
      }
    `;

    const toast = document.createElement("div");
    toast.className = "toast";
    toast.setAttribute("role", "region");
    toast.setAttribute("aria-label", "OCR warning");

    ocrToastMessage = document.createElement("p");
    ocrToastMessage.className = "message";
    ocrToastMessage.setAttribute("aria-hidden", "true");
    const dismissButton = document.createElement("button");
    dismissButton.type = "button";
    dismissButton.textContent = "Dismiss";
    dismissButton.setAttribute("aria-label", "Dismiss OCR warning");
    dismissButton.addEventListener("click", hideOcrWarningToast);

    toast.append(ocrToastMessage, dismissButton);
    shadow.append(style, toast);
    if (typeof host.showPopover === "function") {
      host.setAttribute("popover", "manual");
    }

    ocrToastHost = host;
    document.documentElement.append(ocrToastHost);
  }

  ocrToastMessage.textContent = message;
  if (
    typeof ocrToastHost.showPopover === "function" &&
    !ocrToastHost.matches(":popover-open")
  ) {
    ocrToastHost.showPopover();
  }
}

function hideOcrWarningToast() {
  if (!ocrToastHost) return;

  const restoreFocus = ocrToastHost.contains(document.activeElement);
  if (
    typeof ocrToastHost.hidePopover === "function" &&
    ocrToastHost.matches(":popover-open")
  ) {
    ocrToastHost.hidePopover();
  } else {
    ocrToastHost.remove();
  }

  if (ocrToastLiveRegion?.isConnected) {
    ocrToastLiveRegion.textContent = "";
  }
  if (
    restoreFocus &&
    ocrToastReturnFocus instanceof HTMLElement &&
    ocrToastReturnFocus !== document.body &&
    ocrToastReturnFocus.isConnected
  ) {
    ocrToastReturnFocus.focus();
  }
}

const SITE_CONFIGS = [
  {
    matchHost(hostname) {
      return (
        hostname === "online.umt.edu.pk" ||
        hostname.endsWith(".online.umt.edu.pk")
      );
    },
    idSelector: "student_id",
    passwordSelector: "Password",
    extraSelector: "SecurityCode",
    ocrImageId: "captchaImg",
    removeElementId: "portal-guard-overlay",
    getPassword(settings) {
      return settings.pass1;
    },
  },
  {
    matchHost(hostname) {
      return (
        hostname === "lms.umt.edu.pk" ||
        hostname.endsWith(".lms.umt.edu.pk")
      );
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

if (!siteConfig) {
  console.warn(
    "[Portal Autofill] No site configuration for hostname:",
    window.location.hostname
  );
}

if (siteConfig) {
  let currentSettings = null;
  let dataConsentRequired = true;
  let currentOcrResult = "";
  let ocrRequestPending = false;
  let ocrRequestId = 0;
  let missingFieldsLogged = false;
  let missingOcrTargetLogged = false;
  let ocrFillLogged = false;
  let observer = null;
  let rafPending = false;

  const nativeValueSetter = Object.getOwnPropertyDescriptor(
    window.HTMLInputElement.prototype,
    "value"
  )?.set;

  function hasDataConsent() {
    return !dataConsentRequired || currentSettings?.dataConsent === true;
  }

  function getLoginPassword(settings) {
    if (!settings) return "";
    const password = siteConfig.getPassword(settings);
    return typeof password === "string" ? password : "";
  }

  function hasLoginCredentials(settings) {
    return (
      typeof settings?.userId === "string" &&
      settings.userId.trim().length > 0 &&
      getLoginPassword(settings).length > 0
    );
  }

  function hasGroqApiKey(settings) {
    return (
      typeof settings?.apiKey === "string" && settings.apiKey.trim().length > 0
    );
  }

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
    if (!currentSettings || !currentSettings.enabled || !hasDataConsent()) {
      return;
    }
    if (hasLoginCredentials(currentSettings)) {
      const idInput = document.getElementById(siteConfig.idSelector);
      const passInput = document.getElementById(siteConfig.passwordSelector);

      if (!idInput || !passInput) {
        if (!missingFieldsLogged) {
          console.warn("[Portal Autofill] Waiting for login fields:", {
            idSelector: siteConfig.idSelector,
            idFound: Boolean(idInput),
            passwordSelector: siteConfig.passwordSelector,
            passwordFound: Boolean(passInput),
          });
          missingFieldsLogged = true;
        }
      } else {
        missingFieldsLogged = false;
      }

      if (idInput) {
        setInputValue(idInput, currentSettings.userId);
      }
      if (passInput) {
        setInputValue(passInput, getLoginPassword(currentSettings));
      }
    } else {
      missingFieldsLogged = false;
    }

    if (
      siteConfig.extraSelector &&
      currentOcrResult &&
      hasGroqApiKey(currentSettings)
    ) {
      const extraInput = document.getElementById(siteConfig.extraSelector);
      if (extraInput) {
        setInputValue(extraInput, currentOcrResult);
        if (!ocrFillLogged) {
          console.info(
            "[Portal Autofill] OCR result filled into:",
            siteConfig.extraSelector
          );
          ocrFillLogged = true;
        }
      } else if (!missingOcrTargetLogged) {
        console.warn(
          "[Portal Autofill] Waiting for OCR target field:",
          siteConfig.extraSelector
        );
        missingOcrTargetLogged = true;
      }
    }
  }

  function removeUnwantedElement() {
    if (siteConfig.removeElementId) {
      document.getElementById(siteConfig.removeElementId)?.remove();
    }
  }

  function clearPreviousLoginCredentials(settings) {
    const idInput = document.getElementById(siteConfig.idSelector);
    const passInput = document.getElementById(siteConfig.passwordSelector);
    const password = getLoginPassword(settings);
    if (idInput?.value === settings.userId) {
      setInputValue(idInput, "");
    }
    if (password && passInput?.value === password) {
      setInputValue(passInput, "");
    }
  }

  function cancelOcr() {
    ocrRequestId += 1;
    ocrRequestPending = false;
  }

  function clearOcrResult() {
    const previousResult = currentOcrResult;
    currentOcrResult = "";
    if (!siteConfig.extraSelector) return;

    const input = document.getElementById(siteConfig.extraSelector);
    if (previousResult && input?.value === previousResult) {
      setInputValue(input, "");
    }
    hideOcrWarningToast();
  }

  async function runOcr() {
    if (
      !siteConfig.extraSelector ||
      !currentSettings?.enabled ||
      !hasDataConsent() ||
      !hasGroqApiKey(currentSettings) ||
      ocrRequestPending
    ) {
      return;
    }

    ocrRequestPending = true;
    const requestId = ++ocrRequestId;
    try {
      const cleanedResult = await extractOcrFromImg(siteConfig.ocrImageId);
      if (
        requestId !== ocrRequestId ||
        !currentSettings?.enabled ||
        !hasDataConsent() ||
        !hasGroqApiKey(currentSettings)
      ) {
        return;
      }
      if (cleanedResult.length !== 5) {
        console.warn("[Portal Autofill] OCR result has unexpected length:", {
          expected: 5,
          actual: cleanedResult.length,
        });
        showOcrWarningToast(
          "OCR result may be incorrect. The code should be 5 letters or numbers; check it before submitting."
        );
      } else {
        hideOcrWarningToast();
      }
      currentOcrResult = cleanedResult;
      applyAutofill();
    } catch (err) {
      if (requestId === ocrRequestId) {
        console.error("[Portal Autofill] OCR failed:", err);
      }
    } finally {
      if (requestId === ocrRequestId) {
        ocrRequestPending = false;
      }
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
    removeUnwantedElement();
    observer = new MutationObserver(() => {
      removeUnwantedElement();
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
      const consentStatus = await ext.runtime.sendMessage({
        type: "PORTAL_AUTOFILL_GET_DATA_CONSENT_STATUS",
      });
      if (consentStatus?.error) {
        throw new Error(consentStatus.error);
      }
      if (typeof consentStatus?.required !== "boolean") {
        throw new Error("Could not determine the required data consent.");
      }
      dataConsentRequired = consentStatus.required;

      currentSettings = await ext.storage.local.get({
        userId: "",
        pass1: "",
        pass2: "",
        apiKey: "",
        samePass: false,
        dataConsent: false,
        enabled: false,
      });

      console.info("[Portal Autofill] Initialized:", {
        hostname: window.location.hostname,
        enabled: currentSettings.enabled,
        dataConsentRequired,
      });

      if (currentSettings.enabled && hasDataConsent()) {
        applyAutofill();
        ensureObserver();
        await runOcr();
      } else if (currentSettings.enabled) {
        console.info(
          "[Portal Autofill] Waiting for data-use consent before autofilling."
        );
      } else {
        console.info("[Portal Autofill] Autofill is inactive.");
      }
    } catch (err) {
      console.error("[Portal Autofill] Failed to initialize:", err);
    }
  }

  ext.storage.onChanged.addListener((changes, areaName) => {
    if (areaName !== "local" || !currentSettings) return;

    const wasEnabled = currentSettings.enabled;
    const previousSettings = { ...currentSettings };
    const hadDataConsent = currentSettings.dataConsent;
    const apiKeyChanged = Object.hasOwn(changes, "apiKey");
    for (const [key, change] of Object.entries(changes)) {
      currentSettings[key] = change.newValue;
    }

    if (
      wasEnabled &&
      hasLoginCredentials(previousSettings) &&
      (!hasLoginCredentials(currentSettings) || !hasDataConsent())
    ) {
      clearPreviousLoginCredentials(previousSettings);
    }

    if (apiKeyChanged) {
      cancelOcr();
      clearOcrResult();
    }

    if (currentSettings.enabled && hasDataConsent()) {
      applyAutofill();
      ensureObserver();
      if (
        !wasEnabled ||
        apiKeyChanged ||
        (!hadDataConsent && currentSettings.dataConsent)
      ) {
        void runOcr();
      }
    } else {
      cancelOcr();
      if (dataConsentRequired && !hasDataConsent()) {
        clearOcrResult();
      }
      stopObserver();
    }
  });

  if (siteConfig.extraSelector) {
    ensureOcrToastLiveRegion();
  }
  init();
}
