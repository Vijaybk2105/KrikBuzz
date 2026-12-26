# KrikBuzz Live — Android APK Guide (Capacitor + GitHub Actions)

This guide explains how to build, sign, and download the **KrikBuzz Live** Android APK (`live.krikbuzz.app`) without affecting the existing **Vercel** web app or **Render** backend.

## Architecture
- **Wrapper**: Capacitor 7 inside `apps/web` (`apps/web/capacitor.config.ts`)
- **Android Project**: `apps/web/android/`
- **Production API**: `https://krikbuzz-api-0kra.onrender.com`
- **Production WebSocket**: `wss://krikbuzz-api-0kra.onrender.com`
- **Build Output**: `apps/web/android/app/build/outputs/apk/release/app-release.apk`
- **CI Workflow**: [`.github/workflows/android-apk.yml`](../.github/workflows/android-apk.yml) (manual trigger via `workflow_dispatch`)

## 1. Required Render Backend Setting (One-Time)
Capacitor Android serves the web bundle from `https://localhost` (`androidScheme: 'https'`).
Both Express CORS and WebSocket origin checks on Render validate against `WEB_ORIGINS`.

Add `https://localhost` to `WEB_ORIGINS` in your Render dashboard (comma-separated alongside your Vercel URL):
```
https://<your-vercel-domain>.vercel.app,https://localhost
```
Without this, API and WebSocket requests from the Android APK will be blocked with `403`.

## 2. Generate Your Release Signing Key (One-Time, Locally)
Never commit `.jks`, `.keystore`, or `keystore.properties` files to GitHub. Keep a secure offline backup (if you lose this key, Android will refuse to update an already-installed APK).

Run this on a machine with JDK installed (replace the passwords and details with your own):
```powershell
keytool -genkeypair -v `
  -keystore krikbuzz-release.jks `
  -keyalg RSA `
  -keysize 2048 `
  -validity 10000 `
  -alias krikbuzz
```
If `keytool` is not on your `PATH`, use the full path (for example `"C:\Program Files\Java\jdk-27.0.1.1\bin\keytool.exe"`).

## 3. Convert the Keystore to Base64 (PowerShell)
```powershell
[Convert]::ToBase64String([IO.File]::ReadAllBytes("krikbuzz-release.jks")) | Set-Clipboard
```
This copies the Base64 string to your clipboard without printing it to the terminal.

## 4. Configure GitHub Actions Secrets
Go to your repository on GitHub: **Settings → Secrets and variables → Actions → New repository secret**, and add:

| Secret Name | Value |
|---|---|
| `ANDROID_KEYSTORE_BASE64` | Base64 output from step 3 |
| `ANDROID_KEYSTORE_PASSWORD` | Store password chosen in step 2 |
| `ANDROID_KEY_ALIAS` | Key alias (e.g., `krikbuzz`) |
| `ANDROID_KEY_PASSWORD` | Key password chosen in step 2 |

## 5. Build & Download the Signed APK
1. Open the **Actions** tab in GitHub.
2. Select **Build Signed Android APK**.
3. Click **Run workflow** (branch `main`).
4. When it completes (~3–5 minutes), download the **`krikbuzz-live-release-apk`** artifact from the workflow summary page.
5. Unzip the artifact to get `app-release.apk` and transfer/install it on your Android phone (enable "Install unknown apps" for your file manager/browser if prompted).

## 6. Known Android / Free-Tier Limitations
- **Render free-tier wake-up**: If the Render backend has slept after 15 minutes of inactivity, the first load or WebSocket connection can take 30–60 seconds while the server wakes.
- **Background WebSocket**: Android may pause or terminate WebSockets when the app is backgrounded or the screen locks. Reopening the app reconnects automatically and replays missed balls via `since=<lastSeq>`.
- **Service Worker**: Disabled inside Capacitor (`!Capacitor.isNativePlatform()`) because the web bundle is already packaged locally inside the APK.
- **Web Push**: Standard browser VAPID Web Push does not deliver native Android push notifications inside a WebView; native push requires Firebase Cloud Messaging (FCM) via `@capacitor/push-notifications`.
