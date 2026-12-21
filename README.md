# WA Privacy (formerly Privacy Extension for WhatsApp Web)

**100% free, ad-free, MIT open source privacy extension for WhatsApp Web.** Blur chats, profile photos, Status thumbnails, media previews, and the typing box by default, hover to reveal anything instantly, or lock WhatsApp Web with a local password.

Built for open offices, coworking spaces, libraries, classrooms, and live screen sharing.

- **Install on Chrome Web Store:** [WA Privacy on Chrome Web Store](https://chromewebstore.google.com/detail/mbbjlemibgmlklcjopkdoocegdgopigf)
- **Install on Microsoft Edge Add-ons:** [WA Privacy on Microsoft Edge Add-ons](https://microsoftedge.microsoft.com/addons/detail/wa-privacy-blur-chat-l/efmbhheoghpjkainblbiebmhneamiilm)
- **Official Website:** https://yakunal.github.io/whatsapp-privacy-extension/
- **Privacy Policy:** https://yakunal.github.io/whatsapp-privacy-extension/privacy.html
- **Help & FAQ:** https://yakunal.github.io/whatsapp-privacy-extension/help.html
- **Report Bugs / Feature Requests:** [GitHub Issues](https://github.com/Yakunal/wa_privacy_extension/issues)
- **Support Development (Donations):** https://yakunal.github.io/whatsapp-privacy-extension/support.html
- **License:** [MIT License](LICENSE)

![WA Privacy Hero Preview](docs/screenshots/1_hero.png)

## Why WA Privacy?

| | WA Privacy v2.0.0 |
| :--- | :--- |
| **Price** | 100% free forever (no ads, no subscriptions, no Pro paywall) |
| **Source Code** | MIT open source and publicly auditable on GitHub |
| **Data Collection** | 0 bytes collected, no analytics, no tracking, no remote server requests |
| **Permissions** | `storage` and `https://web.whatsapp.com/*` only |
| **Languages** | 66 built-in languages via `chrome.i18n` (auto-matches browser language, RTL supported) |
| **Themes** | Full Light Mode and Dark Mode support on WhatsApp Web |

## Features

- **Hover to Reveal:** Everything stays blurred by default. Point your cursor at any message, photo, or contact name to read it clearly, then move away to hide it again.
- **Individual Blur Toggles:** Independently toggle blur for:
  - Profile pictures (including **Status tab** thumbnails and rings)
  - Contact and group names
  - Last message previews in the chat list
  - Incoming and outgoing messages inside active chats
  - Media previews (images, videos, and thumbnails)
  - Compose / text input box (hides what you are typing)
- **Smart Media Lightbox:** Blurred media thumbnails in chats open sharp when viewed full-screen.
- **Live Blur Intensity (0 to 10):** Dial from a light haze to a heavy mask instantly without refreshing WhatsApp Web.
- **Whole-Screen Idle Blur:** Automatically blurs all of WhatsApp Web after 5 seconds (or a custom interval) of inactivity.
- **Local Password Lock (`Ctrl+Shift+L`):** Lock WhatsApp Web manually with a shortcut or auto-lock after 1 to 60 minutes of inactivity. Passwords are stored locally as a SHA-256 hash only.
- **1-Click Master Power Toggle:** Turn all privacy effects on or off with one click (password-protected when Lock WA is enabled).

## Screenshots

| Extension Popup UI | Password Lock Screen |
| :---: | :---: |
| ![Extension UI](docs/screenshots/2_extension_ui.png) | ![Password Lock](docs/screenshots/3_password_lock.png) |

| Open Source & Zero Data | 66 Built-In Languages |
| :---: | :---: |
| ![Open Source](docs/screenshots/4_open_source.png) | ![66 Languages](docs/screenshots/5_66_languages.png) |

## Permissions & Privacy

WA Privacy requests the minimum permissions required in [`manifest.json`](manifest.json):

- `permissions: ["storage"]` to save your local toggle states, blur intensity, timers, and SHA-256 password hash inside your browser.
- `host_permissions: ["https://web.whatsapp.com/*"]` to apply local CSS blur rules and the lock overlay only on WhatsApp Web.

No `tabs`, `activeTab`, `alarms`, or external network permissions are requested.

## Installation

### From Chrome Web Store (Recommended)
Install directly from the [Chrome Web Store](https://chromewebstore.google.com/detail/mbbjlemibgmlklcjopkdoocegdgopigf).

### From Microsoft Edge Add-ons
Install directly from [Microsoft Edge Add-ons](https://microsoftedge.microsoft.com/addons/detail/wa-privacy-blur-chat-l/efmbhheoghpjkainblbiebmhneamiilm).

### Load Unpacked (Developer Mode)
1. Clone or download this repository.
2. Open `chrome://extensions/` in Chrome (or any Chromium browser such as Edge, Brave, or Opera).
3. Enable **Developer mode** in the top right.
4. Click **Load unpacked** and select this repository folder.

## FAQ

**Is WA Privacy really free and open source?**
Yes. All extension code is publicly auditable under the [MIT License](LICENSE) on GitHub with no paid tier, ads, or upsells.

**Does WA Privacy read or upload my chats or password?**
No. All blur rules run locally in your browser via CSS, and your optional lock password is hashed locally using SHA-256 and stored in `chrome.storage.local`.

**How do I quickly lock WhatsApp Web?**
Enable **Lock WA** in the popup, set a password, and press `Ctrl+Shift+L` anytime (or turn on **Lock After Inactivity** for automatic locking).

**Does it work on my language automatically?**
Yes. WA Privacy includes 66 built-in translations (including English, Indonesian, Portuguese, Spanish, Arabic, Hindi, and RTL languages) and matches your browser language automatically.

## Disclaimer

WA Privacy is an independent open-source project and is not affiliated with, endorsed by, or sponsored by WhatsApp or Meta.

## License

This project is licensed under the [MIT License](LICENSE).
