# Decisions — Visual design

> Part of [DECISIONS.md](../DECISIONS.md), whose index lists every live decision. Status `approved` means obey.

## D-019 · Visual design inspired by smartportal, without university branding
- **Status:** approved
- **Date:** 2026-11-22
- **Rule:** The interface follows the style of smartportal.ulbsibiu.ro: dark theme with soft violet and blue glows, translucent cards with fine borders and large radii, a white pill-shaped primary button, a lavender-to-cyan gradient accent and status chips with a coloured dot and text. Dark is the default; a light variant with the same accents follows the system setting. The font is Inter, served by the app itself. The app's own name "Peer review" and its closed-eye logo are used, never the university's or smartUMS's logo, name or branding. Login is a two-column page.
- **Why:** The user found the first design unpleasant and chose this site as the reference. The app is not an official university product, so looking like one would mislead students. Serving the font locally sends no visitor data to a font host.
- **Rejected:** A separate landing page before login; a component library (Tailwind, MUI); fonts from Google Fonts; logo options A (exchange arrows, reads as "refresh") and C (two sheets, too generic).
- **Evidence:** docs/design/DESIGN.md, web/src/tokens.css, web/src/styles.css, web/public/logo.svg.
- **Source:** user · confidence high
- **Confirmed:** 2026-11-22

## D-037 · Romanian or English, chosen by the user
- **Status:** approved
- **Date:** 2026-12-02
- **Rule:** The interface and the server's messages (errors, success messages and in-app notifications) are in Romanian or English. The user picks the language with an RO / EN switch in the menu and on the pages without an account (login, sign-up, email confirmation, password reset). The choice is kept in the browser (`localStorage`); the default is Romanian. The web app sends it as `Accept-Language` on every API request, and the server answers in English for `en` and in Romanian otherwise. Texts live in typed dictionaries: `web/src/i18n/ro.ts` and `en.ts` for the interface, `api/src/i18n/messages.ts` for the server. Emails, the CSV exports (D-029) and what users write (rubrics, titles, feedback) are not translated. Dates stay in Romania's time zone and follow the language's format.
- **Why:** The user asked for a Romanian and English switch (2026-12-02), with the server's messages included so a screen never mixes languages.
- **Rejected:** Interface only (server errors and notifications would stay Romanian); translating emails (needs the language saved in the account); the language saved in the account; react-i18next (two dependencies and untyped JSON); Romanian text as the key with a Romanian-to-English map (messages with parameters, and a changed Romanian message would lose its translation silently); a switch only after login.
- **Evidence:** api: api/src/i18n/messages.ts, api/src/i18n/lang.ts, api/src/i18n/i18n.filter.ts, api/src/configure-app.ts, api/src/auth/auth.controller.ts, api/src/notifications/notifications.controller.ts, api/src/mail/messages.ts, api/test/i18n.spec.ts, api/test/i18n-api.spec.ts; web: web/src/i18n/ro.ts, en.ts (`en: Messages`), index.tsx (LangProvider, useT, LangSwitch in Layout.tsx and on every page without an account), api.ts (`Accept-Language`), dates.ts (`ro-RO` / `en-GB`), useLoad.ts (loads again on a new language); screenshots docs/design/screens/*.en.*.png.
- **Source:** user · confidence high
- **Confirmed:** 2026-12-02
