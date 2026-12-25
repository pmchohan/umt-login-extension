const ext = globalThis.browser ?? globalThis.chrome;

const form = document.getElementById("settings-form");
const userIdInput = document.getElementById("user-id");
const pass1Input = document.getElementById("pass1");
const pass2Input = document.getElementById("pass2");
const apiKeyInput = document.getElementById("api-key");
const samePassCheckbox = document.getElementById("same-pass");
const legacyDataConsentField = document.getElementById("legacy-data-consent");
const dataConsentCheckbox = document.getElementById("data-consent");
const pass2ToggleBtn = document.querySelector('.toggle-vis[data-target="pass2"]');
const statusBadge = document.getElementById("status-badge");
const toggleBtn = document.getElementById("toggle-btn");
const messageEl = document.getElementById("message");

let isEnabled = false;
let legacyDataConsentRequired = true;
let messageTimer = null;

function showMessage(text, isError = false) {
  messageEl.textContent = text;
  messageEl.classList.toggle("error", isError);
  if (messageTimer) {
    clearTimeout(messageTimer);
  }
  messageTimer = setTimeout(() => {
    messageEl.textContent = "";
    messageEl.classList.remove("error");
  }, 2500);
}

function syncPass2State() {
  const checked = samePassCheckbox.checked;
  pass2Input.disabled = checked;
  pass2ToggleBtn.disabled = checked;
  if (checked) {
    pass2Input.value = pass1Input.value;
  }
}

function updateActiveUI(enabled) {
  isEnabled = Boolean(enabled);
  statusBadge.textContent = isEnabled ? "Active" : "Inactive";
  statusBadge.classList.toggle("badge-active", isEnabled);
  statusBadge.classList.toggle("badge-inactive", !isEnabled);

  toggleBtn.textContent = isEnabled ? "Deactivate" : "Activate";
  toggleBtn.classList.toggle("btn-danger", isEnabled);
  toggleBtn.classList.toggle("btn-primary", !isEnabled);
}

function getFormValues() {
  const samePass = samePassCheckbox.checked;
  const pass1 = pass1Input.value;
  return {
    userId: userIdInput.value.trim(),
    pass1,
    pass2: samePass ? pass1 : pass2Input.value,
    apiKey: apiKeyInput.value.trim(),
    samePass,
    dataConsent: dataConsentCheckbox.checked,
  };
}

function hasConfiguredFeature(settings) {
  const hasPortalCredentials = Boolean(settings.userId && settings.pass1);
  const lmsPassword = settings.samePass ? settings.pass1 : settings.pass2;
  const hasLmsCredentials = Boolean(settings.userId && lmsPassword);
  return hasPortalCredentials || hasLmsCredentials || Boolean(settings.apiKey);
}

async function loadSettings() {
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
    legacyDataConsentRequired = consentStatus.required;
    legacyDataConsentField.hidden = !legacyDataConsentRequired;

    const data = await ext.storage.local.get({
      userId: "",
      pass1: "",
      pass2: "",
      apiKey: "",
      samePass: false,
      dataConsent: false,
      enabled: false,
    });

    userIdInput.value = data.userId;
    pass1Input.value = data.pass1;
    apiKeyInput.value = data.apiKey;
    dataConsentCheckbox.checked = Boolean(data.dataConsent);
    samePassCheckbox.checked = Boolean(data.samePass);
    pass2Input.value = data.samePass ? data.pass1 : data.pass2;
    syncPass2State();
    if (legacyDataConsentRequired && !data.dataConsent && data.enabled) {
      data.enabled = false;
      await ext.storage.local.set({ enabled: false });
      showMessage("Autofill paused until you accept data use.", true);
    }
    updateActiveUI(data.enabled);
  } catch (err) {
    legacyDataConsentRequired = true;
    legacyDataConsentField.hidden = false;
    showMessage(`Failed to load settings: ${err.message}`, true);
  }
}

async function saveSettings(extra = {}) {
  const wasEnabled = isEnabled;
  const settings = { ...getFormValues(), ...extra };
  const shouldDeactivate =
    (legacyDataConsentRequired && !settings.dataConsent) ||
    ((settings.enabled ?? wasEnabled) && !hasConfiguredFeature(settings));
  if (shouldDeactivate) {
    settings.enabled = false;
  }
  await ext.storage.local.set(settings);
  if (shouldDeactivate || settings.enabled === false) {
    updateActiveUI(false);
  }
  return settings;
}

samePassCheckbox.addEventListener("change", () => {
  syncPass2State();
});

pass1Input.addEventListener("input", () => {
  if (samePassCheckbox.checked) {
    pass2Input.value = pass1Input.value;
  }
});

for (const btn of document.querySelectorAll(".toggle-vis")) {
  btn.addEventListener("click", () => {
    const target = document.getElementById(btn.dataset.target);
    if (!target) return;
    const willShow = target.type === "password";
    target.type = willShow ? "text" : "password";
    btn.setAttribute("aria-pressed", String(willShow));
    const labelSpan = btn.querySelector(".toggle-text");
    if (labelSpan) {
      labelSpan.textContent = willShow ? "Hide" : "Show";
    }
  });
}

const fieldHelpDetails = document.querySelectorAll(".field-help");

document.addEventListener("keydown", (event) => {
  if (event.key !== "Escape") return;
  for (const details of fieldHelpDetails) {
    details.open = false;
  }
});

document.addEventListener("click", (event) => {
  for (const details of fieldHelpDetails) {
    if (details.open && !details.contains(event.target)) {
      details.open = false;
    }
  }
});

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  try {
    const wasEnabled = isEnabled;
    const settings = await saveSettings();
    if (legacyDataConsentRequired && !settings.dataConsent) {
      showMessage("Settings saved. Accept data use before activating.", true);
    } else if (wasEnabled && settings.enabled === false) {
      showMessage(
        "Autofill stopped. Configure login credentials or Groq OCR to activate.",
        true
      );
    } else {
      showMessage("Settings saved locally.");
    }
  } catch (err) {
    showMessage(`Failed to save: ${err.message}`, true);
  }
});

toggleBtn.addEventListener("click", async () => {
  try {
    const nextEnabled = !isEnabled;
    if (nextEnabled) {
      if (legacyDataConsentRequired && !dataConsentCheckbox.checked) {
        showMessage("Accept data use before activating on this Firefox version.", true);
        return;
      }
      if (!hasConfiguredFeature(getFormValues())) {
        showMessage(
          "Configure ID and a site password, or a Groq API key for OCR.",
          true
        );
        return;
      }
    }
    await saveSettings({ enabled: nextEnabled });
    updateActiveUI(nextEnabled);
    showMessage(nextEnabled ? "Extension activated." : "Extension deactivated.");
  } catch (err) {
    showMessage(`Failed to update state: ${err.message}`, true);
  }
});

loadSettings();
