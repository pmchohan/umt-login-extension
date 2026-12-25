# Portal Autofill

![Manifest V3](https://img.shields.io/badge/Manifest-V3-4285F4?logo=googlechrome&logoColor=white) ![Firefox](https://img.shields.io/badge/Firefox-109+-FF7139?logo=firefoxbrowser&logoColor=white) ![Version](https://img.shields.io/badge/version-1.0.0-blue)

A lightweight, cross-browser Manifest V3 extension for Chromium and Firefox that stores login credentials locally and autofills the UMT online portal and LMS. While active on `online.umt.edu.pk`, it sends the `captchaImg` image to Groq for OCR and fills the `SecurityCode` input.

<details>
<summary>Table of Contents</summary>

- [How to Use](#how-to-use)
- [Quick Start for devs](#quick-start-for-devs)
- [Features](#features)
- [Usage](#usage)
- [Project Structure](#project-structure)
- [Privacy & Permissions](#privacy--permissions)
- [License](#license)

</details>

## How to Use

just download the latest release and extract the zip.

**DISCLAIMER:** zips contain files directly in root so you may want to create a folder first.

### for chromium based browsers (like chrome, brave, ms edge etc.):
- Open `chrome://extensions` or click **extensions** -> **manage extensions**
- enable **Developer mode**
- click **Load unpacked**
- select extracted folder

### for firefox based browsers (like zen, waterfox etc.):
- Open `about:debugging`
- go to **This Firefox**
- click **Load Temporary Add-on…**
- open extracted folder and select **manifest.json**


Open the **Portal Autofill** popup and configure the feature(s) you want: an ID plus the relevant site password for login autofill, and/or a Groq API key for CAPTCHA OCR. Use **Help** for API-key setup, click **Save**, then **Activate**. At least one complete login pair or the API key is required.

If you don't want it to fill username, password just leave that blank in extension popup.

## Quick Start (for Devs)

1. Clone the repository:

```bash
git clone https://github.com/pmchohan/umt-login-extension.git
cd umt-login-extension
```

2. Build the browser packages from the shared sources:

```bash
node scripts/build-extensions.mjs
```

Edit files under `shared/`, then rerun this command to update both packages. Browser-specific manifests remain in their respective directories.

3. Create distributable ZIPs:

```bash
node scripts/build-zips.mjs
```

This syncs the shared sources, then creates `builds/portal-autofill-chromium.zip` and `builds/portal-autofill-firefox.zip` using `web-ext`. It requires Node.js/npm and may download `web-ext` the first time. The `builds/` directory is gitignored; rerun the script after making changes.

## Features

- **Cross-browser Manifest V3:** Shared background, popup, and content-script sources build into separate, ready-to-load `chromium/` and `firefox/` packages.
- **Local settings:** Credentials, the optional Groq API key, consent preference, and active/inactive state live in browser `storage.local`.
- **OCR on the UMT portal:** When active with a Groq API key, extracts text from `#captchaImg`, removes non-alphanumeric characters, and fills the full cleaned result into `#SecurityCode`. A persistent warning appears if the cleaned result is not exactly five characters.
- **Optional features:** Portal login autofill needs the student ID and portal password; LMS login autofill needs the ID and LMS password (or the shared-password option). Groq OCR needs only an API key. At least one complete login pair or the API key is required to activate.
- **Popup help:** Includes a Groq API-key setup page and keyboard-accessible help toggletips for the settings fields.
- **Shared password option:** Toggle **Use same password for LMS?** to disable and automatically mirror Password 2 from Password 1.
- **Live activation toggle:** Activate or deactivate autofill from the popup; open tabs react immediately via `storage.onChanged`.
- **Dynamic form support:** Uses the native `HTMLInputElement` value setter with `input`/`change` events and a `requestAnimationFrame`-throttled `MutationObserver` for dynamically rendered inputs.
- **Accessible & theme-aware UI:** Supports light and dark color schemes, high-contrast `:focus-visible` outlines, explicit form labels, and `aria-pressed` password visibility toggles.

## Usage

After clicking **Activate**, the extension automatically populates matching fields when you visit the configured domains:

| Domain | ID Field | Password Field | Stored Password Used | OCR |
| --- | --- | --- | --- | --- |
| `online.umt.edu.pk/Account/Login` | `#student_id` | `#Password` | Password 1 | `#captchaImg` result goes to `#SecurityCode` |
| `lms.umt.edu.pk/login/index.php` | `#username` | `#password` | Password 2 (or Password 1 if synced) | — |

To change domains or field IDs, edit the `matches` array in both `manifest.json` files and `SITE_CONFIGS` in `shared/content/autofill.js`.

Credential autofill is independent per site: missing either the student ID or that site's password skips credential filling on that site. Leaving the Groq API key blank skips CAPTCHA OCR and `SecurityCode` filling.

## Project Structure

```text
.
├── chromium/
│   ├── manifest.json          # Chromium Manifest V3 config (browser-specific)
│   ├── background.js          # Generated from shared/
│   ├── content/
│   │   └── autofill.js        # Generated from shared/
│   └── popup/
│       ├── popup.html         # Generated from shared/
│       ├── help.html          # Generated from shared/
│       ├── popup.css
│       └── popup.js
├── firefox/
│   ├── manifest.json          # Firefox Manifest V3 config (browser-specific)
│   ├── background.js          # Generated from shared/
│   ├── content/
│   │   └── autofill.js        # Generated from shared/
│   └── popup/
│       ├── popup.html
│       ├── help.html
│       ├── popup.css
│       └── popup.js
├── shared/                    # Edit shared extension code here
│   ├── background.js
│   ├── content/
│   │   └── autofill.js
│   └── popup/
│       ├── popup.html
│       ├── help.html
│       ├── popup.css
│       └── popup.js
├── scripts/
│   ├── build-extensions.mjs   # Copies shared files into both packages
│   └── build-zips.mjs         # Builds Chromium and Firefox ZIPs under builds/
├── builds/                    # Generated ZIPs; ignored by Git
└── README.md
```

## Privacy & Permissions

- **`storage`:** Saves your ID, passwords, Groq API key, consent preference, and active/inactive state locally.
- **`https://api.groq.com/*`:** Allows the background script to send the `#captchaImg` image and API key to Groq while the extension is active on the UMT portal.
- **Login-page access:** Content scripts are scoped to the UMT online portal login and LMS login URLs.
- **Firefox data consent:** The Firefox package declares authentication information, student identifiers, and CAPTCHA images as required data categories. Firefox versions without Mozilla's built-in data-consent prompt show a popup consent checkbox and keep autofill inactive until consent is given.

## License

No license file has been added yet. Add a `LICENSE` file in the repository root to define terms of use.
