# Adding a language

You do not need to know how to code.

1. Copy `src/i18n/en.json` to a file named after the
   [language code](https://www.iana.org/assignments/language-subtag-registry), for example
   `src/i18n/it.json`.
2. Translate the text on the right of each colon. Keep the names on the left, and the words in braces
   such as `{count}`: they are replaced by real values.
3. Add one line to `src/i18n/locales.ts`: `it: { name: 'Italiano', tag: 'it', og: 'it_IT' },`.
4. Run `pnpm test`. It says which texts are missing or too long.
5. Run `pnpm images` to create the sharing image in this language.

The menu, addresses, sitemap and search tags follow by themselves.

## Style

- Write for someone who does not know the word "PDF engine". Short sentences, simple verbs.
- Say "your device", not "locally" or "client-side".
- An error says what happened, then what to do.
- Translate the meaning. Text about the signature must stay exact: it is visual, has no certificate,
  and we promise nothing about its legal value.
- Titles that start with `seo.` have at most 65 characters, descriptions 160.
- Keys that end in `.one` and `.other` are the singular and plural. Languages with more forms need a
  small change in `src/i18n/index.ts`: say so in your pull request.
