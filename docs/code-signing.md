# Code signing

macOS release builds are signed and notarised when the required environment variables are set. Windows and Linux builds are unsigned. Running `npm run make` without signing variables creates unsigned apps for testing. In CI the variables come from GitHub Actions secrets. Never commit a certificate, key or password.

## macOS

macOS release builds use a Developer ID Application certificate and the hardened runtime, then Apple notarisation, so Gatekeeper can verify the app. Signing and notarisation only run on a Mac with Xcode installed.

| Variable | What it is |
| --- | --- |
| `APPLE_SIGNING_IDENTITY` | The certificate's name in the keychain, such as `Developer ID Application: Your Name (TEAMID)`. Turns signing on |
| `APPLE_ID` | The Apple Account email of the developer team's member who notarises |
| `APPLE_APP_PASSWORD` | An [app-specific password](https://support.apple.com/en-us/102654) for that account, never its own password |
| `APPLE_TEAM_ID` | The team's ID, from [Membership details](https://developer.apple.com/account#MembershipDetailsCard) |

Notarisation runs when all three of `APPLE_ID`, `APPLE_APP_PASSWORD` and `APPLE_TEAM_ID` are set, and only on a signed build.

To get the certificate:

1. Join the [Apple Developer Program](https://developer.apple.com/programs/).
2. In Xcode, open Settings › Accounts, select the team, then Manage Certificates… › + › Developer ID Application. Only the team's Account Holder can create one.
3. To sign in CI, export the certificate with its private key from Keychain Access as a `.p12` file with a password. The release workflow imports it into a temporary keychain from two secrets: the file in base64 and its password.

To check a build: `codesign --verify --deep --strict --verbose=2 out/Sequill-darwin-arm64/Sequill.app` and `spctl --assess --type execute --verbose out/Sequill-darwin-arm64/Sequill.app`, which should say `source=Notarized Developer ID`.

## Windows

Windows builds are currently unsigned. SmartScreen may warn when someone runs the installer. Electron Forge's Squirrel maker supports signing the installer and app through its `windowsSign` option.
