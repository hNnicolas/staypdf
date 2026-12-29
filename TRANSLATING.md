# Translating StayPDF

Catalogs live in `src/locales/<code>.json`, one flat object per language. English (`en.json`) is the
reference: every catalog has the same keys and the same `{placeholders}`, and a unit test fails
otherwise. Only the current language is downloaded by the page.

| Code | Language           | Tag used in HTML | Status                             |
| ---- | ------------------ | ---------------- | ---------------------------------- |
| en   | English            | en               | Reference                          |
| fr   | Français           | fr               | Reviewed by a native speaker       |
| es   | Español            | es               | To be reviewed by a native speaker |
| de   | Deutsch            | de               | To be reviewed by a native speaker |
| pt   | Português (Brasil) | pt-BR            | To be reviewed by a native speaker |
| ja   | 日本語             | ja               | To be reviewed by a native speaker |
| zh   | 简体中文           | zh-Hans          | To be reviewed by a native speaker |
| ko   | 한국어             | ko               | To be reviewed by a native speaker |

## Style

- Plain words, short sentences, the informal register the language uses for consumer apps
  (tú, du, você; polite です/ます in Japanese; 해요체 in Korean).
- Never soften a warning. "The old text can still be found by copy and paste" must stay that clear.
- Names of macOS settings ("Privacy & Security", "Open Anyway") follow Apple's own translation.
- Search titles stay under 70 characters and descriptions under 160 (tested).

## Adding a language

1. Copy `en.json` to `src/locales/<code>.json` and translate every value.
2. Add the code to `LOCALES`, `LOCALE_NAMES`, `LANG_TAGS` and the loaders in `src/i18n.ts`.
3. Add it to `seo.config.ts` (catalog, `OG_LOCALE`, `LANG_TAG`) and to the precache pattern in
   `vite.config.ts`.
4. Run `npm test` and `npm run test:e2e`.
