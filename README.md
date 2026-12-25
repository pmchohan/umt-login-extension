# Portal Autofill

![Manifest V3](https://img.shields.io/badge/Manifest-V3-4285F4?logo=googlechrome&logoColor=white) ![Firefox](https://img.shields.io/badge/Firefox-109+-FF7139?logo=firefoxbrowser&logoColor=white) ![Version](https://img.shields.io/badge/version-1.0.0-blue)

A lightweight, cross-browser Manifest V3 extension for Chromium and Firefox that stores login credentials locally and autofills the UMT online portal and LMS. While active on `online.umt.edu.pk`, it sends the `captchaImg` image to Groq for OCR and fills the `SecurityCode` input.

<details>
<summary>Table of Contents</summary>

- [Quick Start](#quick-start)
- [Features](#features)
- [Usage](#usage)
- [Project Structure](#project-structure)
- [Privacy & Permissions](#privacy--permissions)
- [License](#license)

</details>

## Quick Start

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

3. Load the extension in your browser:
   - **Chromium (Chrome / Brave / Edge):** Open `chrome://extensions`, enable **Developer mode**, click **Load unpacked**, and select `chromium/`.
   - **Firefox:** Open `about:debugging#/runtime/this-firefox`, click **Load Temporary Add-on...**, and select `firefox/manifest.json`.

4. Open the **Portal Autofill** popup, enter your ID and password(s), use **Help** for Groq API-key setup, click **Save**, then click **Activate**.

## Features

- **Cross-browser Manifest V3:** Shared background, popup, and content-script sources build into separate, ready-to-load `chromium/` and `firefox/` packages.
- **Local settings:** Credentials, the optional Groq API key, and state live in browser `storage.local`.
- **OCR on the UMT portal:** While active, extracts text from `#captchaImg`, removes non-alphanumeric characters, and fills the full cleaned result into `#SecurityCode`. A persistent warning appears if the cleaned result is not exactly five characters.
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
│   └── build-extensions.mjs   # Copies shared files into both packages
└── README.md
```

## Privacy & Permissions

- **`storage`:** Saves your ID, passwords, Groq API key, checkbox preference, and active/inactive state locally.
- **`https://api.groq.com/*`:** Allows the background script to send the `#captchaImg` image and API key to Groq while the extension is active on the UMT portal.
- **Login-page access:** Content scripts are scoped to the UMT online portal login and LMS login URLs.

## License

No license file has been added yet. Add a `LICENSE` file in the repository root to define terms of use.
