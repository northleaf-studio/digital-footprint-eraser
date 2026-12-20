# Digital Footprint Eraser

Free privacy tools that run in your browser, plus a browser extension that blocks common trackers.

Live site: https://northleaf-studio.github.io/digital-footprint-eraser/

## What works today

| Feature | Where | What it really does |
| --- | --- | --- |
| Site cookie and storage cleanup | `index.html` | Clears the cookies, local storage and session storage this website can reach. A web page cannot touch other websites' data. |
| Privacy check | `index.html` | Shows the cookies and saved items this site holds, whether Do Not Track and Global Privacy Control are on, and which outside hosts load scripts on the page. |
| Password strength | `index.html` | Rates a password you type, on your device only. |
| Password breach check | `dark-web-monitoring.html` | Hashes the password in the browser and sends only the first 5 characters of the hash to the free Pwned Passwords range API, then compares the rest locally. |
| Recent public breaches | `dark-web-monitoring.html` | Lists the newest breaches from Have I Been Pwned's public list. General news, not a check of you. |
| Social media privacy checklist | `social-media-auditor.html` | Opens each platform's own privacy settings page and lets you tick off what you reviewed. It cannot sign in to or change your accounts. |
| Email sign up and sign in | `auth.html`, `index.html` | Supabase email authentication with verification. |
| Browser extension | `extension/` | Blocks requests to common ad and analytics domains, clears cookies for the current site or for known ad domains, and shows what a page stores. |

## Needs setup

**Email breach check** (`dark-web-monitoring.html`). Looking up an email address uses the Have I Been Pwned `breachedaccount` API, which needs a paid API key. The key must stay on a server, never in this public site. Until a server address is set in `assets/js/dfe-config.js`, the page shows "Not checked, needs setup" and never a made-up result.

To turn it on, run a small server (for example a Cloudflare Worker) that calls `https://haveibeenpwned.com/api/v3/breachedaccount/{email}` with your key, then put the server address in `breachCheckEndpoint`.

## Not built yet

These are clearly marked in the app:

- Deepfake detection (`deepfake-detection.html`): coming soon, with practical tips in the meantime.
- Data marketplace scanning and identity monitoring.
- Family protection.
- Demo screens with sample data: `advanced-security-enhanced.html`, `executive-analytics.html`, `predictive-exposure-intel.html`, `sector-compliance.html`, `time-machine-landing.html`, `new-features.html`. Each shows a banner saying its numbers are sample data.
- Paid plans: the upgrade window lists planned features only, and no payment is taken.

## Run it locally

```bash
git clone https://github.com/northleaf-studio/digital-footprint-eraser.git
cd digital-footprint-eraser
python3 -m http.server 8000
```

Then open http://localhost:8000.

## Load the browser extension

1. Open `chrome://extensions` in Chrome or Edge.
2. Turn on Developer mode.
3. Choose "Load unpacked" and pick the `extension` folder.

## Checks

```bash
npm run check
```

This confirms every JavaScript file parses. The same check, a secret scan and a manifest check run on every pull request.

## Notes on the docs folder

Files in `docs/`, `EXECUTIVE-BRIEFING.md`, `LICENSE-ENTERPRISE.md` and the other planning notes describe ideas and designs, not what the code does today. Where they disagree with this README, this README describes the current build.

## Privacy

The site has no analytics or tracking scripts. Password checks run on your device. The only data that leaves the browser is the first 5 characters of a password hash (for the breach check) and, if you create an account, your email for sign in.

## License

MIT. See `LICENSE`.
