# StayPDF for Mac

The Mac app is the website's `dist/` packaged with [Tauri](https://tauri.app). Build it locally with:

```bash
npm run desktop -- --target universal-apple-darwin
```

Pushing a `v*` tag runs `.github/workflows/desktop.yml`, which builds `StayPDF.dmg` and attaches it to
the GitHub release.

## Signing and notarization

Without signing, macOS refuses to open the app with a plain double-click. The workflow signs it with a
Developer ID certificate and has Apple notarize it as soon as these repository secrets exist
(Settings → Secrets and variables → Actions). Without them, it builds an unsigned app as before.

| Secret                       | What to put in it                                                                                                                                                  |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `APPLE_CERTIFICATE`          | The **Developer ID Application** certificate and its private key, exported from Keychain Access as `.p12`, then encoded with `base64 -i certificate.p12 \| pbcopy` |
| `APPLE_CERTIFICATE_PASSWORD` | The password chosen when exporting the `.p12`                                                                                                                      |
| `APPLE_ID`                   | The Apple Account email of the developer account                                                                                                                   |
| `APPLE_PASSWORD`             | An app-specific password created at account.apple.com (Sign-In and Security → App-Specific Passwords), not the account password                                    |
| `APPLE_TEAM_ID`              | The 10-character Team ID shown at developer.apple.com/account (Membership details)                                                                                 |

To get the certificate:

1. Join the [Apple Developer Program](https://developer.apple.com/programs/).
2. In Xcode → Settings → Accounts → Manage Certificates, add a **Developer ID Application**
   certificate. Or create one at developer.apple.com/account/resources/certificates.
3. In Keychain Access, under "My Certificates", right-click it → Export, and choose the `.p12` format.

Then push a new tag, for example `v0.1.1`. The job checks the result with `spctl` before publishing.
