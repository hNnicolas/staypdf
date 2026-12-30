# Contributing

Thank you for helping. StayPDF is for people who know nothing about PDFs, on any phone, tablet or
computer.

## Rules that do not bend

- **No file leaves the device.** No backend, no statistics, no outside font or script. The tests fail
  if a request goes elsewhere.
- **Free without tricks.** No account, watermark, advertising or artificial limit.
- **Say the truth.** If a result has a limit, the interface says it at the right moment. A feature that
  is not ready is not shown.
- **Removed means removed.** A change to text corrections needs a test that searches the produced file
  for the old text.
- **Never guess a password.** Only a password given by the person is used.
- **Licences.** MIT, Apache-2.0, BSD, ISC, Zlib and OFL are accepted, GPL and AGPL are not.
  `pnpm check:licenses` checks it, and [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) lists what is
  shipped. `engine/` is third-party code: keep its licence files and notices, and list changes in
  `engine/MODIFICATIONS.md`. Its original name, icon, texts and images are reserved.
- **Usable by everyone.** WCAG 2.2 AA, keyboard and screen readers, 44 px targets, and screens from
  320 px wide.

## Code

- Read [docs/architecture.md](docs/architecture.md) first.
- Code, comments and commits are in English. Commits follow
  [Conventional Commits](https://www.conventionalcommits.org).
- Interface text goes in `src/i18n`, in every language. See [docs/translating.md](docs/translating.md).
- Comments are short, and only where the code does not speak for itself.
- Colours and sizes come from the variables at the top of `src/styles.css`.
- Never use a real personal document in a test. `pnpm fixtures` creates the ones we need.

## Before a pull request

```bash
pnpm lint && pnpm format:check && pnpm typecheck && pnpm test && pnpm check:licenses
pnpm build && pnpm test:e2e
```

When the site itself changes, raise the version in `package.json` and describe it in `CHANGELOG.md`, with the date.
Once merged, the release is published on GitHub by itself.

If you changed `engine/`: `cargo test --workspace && cargo clippy --workspace`, then `pnpm engine` and `pnpm heic`.
