const ext = globalThis.browser ?? globalThis.chrome;

const form = document.getElementById("settings-form");
const userIdInput = document.getElementById("user-id");
const pass1Input = document.getElementById("pass1");
const pass2Input = document.getElementById("pass2");
const apiKeyInput = document.getElementById("api-key");
const samePassCheckbox = document.getElementById("same-pass");
const pass2ToggleBtn = document.querySelector('.toggle-vis[data-target="pass2"]');
const statusBadge = document.getElementById("status-badge");
const toggleBtn = document.getElementById("toggle-btn");
const messageEl = document.getElementById("message");

let isEnabled = false;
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
  };
}

async function loadSettings() {
  try {
    const data = await ext.storage.local.get({
      userId: "",
      pass1: "",
      pass2: "",
      apiKey: "",
      samePass: false,
      enabled: false,
    });

    userIdInput.value = data.userId;
    pass1Input.value = data.pass1;
    apiKeyInput.value = data.apiKey;
    samePassCheckbox.checked = Boolean(data.samePass);
    pass2Input.value = data.samePass ? data.pass1 : data.pass2;
    syncPass2State();
    updateActiveUI(data.enabled);
  } catch (err) {
    showMessage(`Failed to load settings: ${err.message}`, true);
  }
}

async function saveSettings(extra = {}) {
  const values = getFormValues();
  await ext.storage.local.set({ ...values, ...extra });
  return values;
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
    await saveSettings();
    showMessage("Settings saved locally.");
  } catch (err) {
    showMessage(`Failed to save: ${err.message}`, true);
  }
});

toggleBtn.addEventListener("click", async () => {
  try {
    const nextEnabled = !isEnabled;
    if (nextEnabled) {
      const { userId, pass1, pass2, samePass } = getFormValues();
      if (!userId || !pass1 || (!samePass && !pass2)) {
        showMessage("Fill in ID and password(s) before activating.", true);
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
