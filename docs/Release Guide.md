# Release Guide — SurveyPulse Android Distribution

This guide details the Android build environment, signing configuration, APK build procedure, and verification steps for releasing SurveyPulse.

---

## 1. Verified Android Toolchain Specifications

The Android project is managed using Capacitor and compiled with Android Gradle Plugin (AGP).

| Parameter | Specification |
| :--- | :--- |
| **Application ID** | `com.surveypulse.app` |
| **App Name** | SurveyPulse |
| **Min SDK** | API Level 24 (Android 7.0 Nougat) |
| **Target SDK / Compile SDK** | API Level 35 (Android 15) |
| **Gradle Version** | Gradle 8.14.3 |
| **Android Gradle Plugin (AGP)** | 8.7.2 |
| **JDK Environment** | OpenJDK 21.0.12.1 LTS (Eclipse Adoptium) |
| **Capacitor Core Version** | ^8.5.1 |
| **Version Code** | 1 |
| **Version Name** | 1.0 |

---

## 2. Signing Keystore Configuration

### Debug Keystore Details
During development and internal testing, the APK is signed using the standard Android debug keystore:

- **Location**: `C:\Users\vishu\.android\debug.keystore`
- **Keystore Alias**: `androiddebugkey`
- **Keystore Password**: `android`
- **Key Password**: `android`
- **Certificate DN**: `C=US, O=Android, CN=Android Debug`
- **SHA-1 Fingerprint**: `E1:32:2E:24:F2:4B:45:89:E5:F6:17:2A:30:A4:EF:1A:27:80:AD:6D`
- **SHA-256 Fingerprint**: `8D:A3:54:14:86:D6:F1:E4:FB:B8:EA:72:93:87:01:6D:BA:F8:0C:B2:32:A2:54:85:94:85:73:6E:0B:34:29:DE`

> **Important**: This exact SHA-1 fingerprint is registered with Google Cloud Console for the native Android OAuth client ID.

---

## 3. Building the Android APK

### Step 1: Build Web Assets and Sync Capacitor
```bash
npm run build:mobile
```
This builds the production web bundle into `dist/` and synchronizes web assets, plugins, and configurations into `android/app/src/main/assets/public`.

### Step 2: Compile the APK via Gradle
```bash
cd android
./gradlew assembleDebug
cd ..
```
The compiled APK will be generated at:
```
android/app/build/outputs/apk/debug/SurveyPulse.apk
```

---

## 4. Distributable Release Artifact

The official verified distributable APK is organized in the project root under the `release/` directory:

```
release/SurveyPulse.apk
```

### Verified Build Metrics (Build of 19-Oct-2026):
- **File Name**: `release/SurveyPulse.apk`
- **File Size**: 9,939,569 bytes (~9.48 MB)
- **Application ID**: `com.surveypulse.app`
- **Version Code**: 1 (`1.0`)
- **Signature Scheme**: APK Signature Scheme v2 (Verified)
- **Features Included**:
  - Full SurveyPulse branding assets & launcher icons across 5 densities (`mdpi` through `xxxhdpi`).
  - Android 12+ splash screen (`values-v31/styles.xml`).
  - Native zero-permission contact picker bridge.
  - Native Google Play Services Google Drive backup bridge.
  - PIN and biometric unlock screens.

---

## 5. Verifying the APK Signature

To independently verify the APK package using the Android SDK `apksigner` tool:

```powershell
& "$env:LOCALAPPDATA\Android\Sdk\build-tools\35.0.0\apksigner.bat" verify --verbose --print-certs "release/SurveyPulse.apk"
```

Expected verification output:
```text
Verifies
Verified using v1 scheme (JAR signing): false
Verified using v2 scheme (APK Signature Scheme v2): true
Number of signers: 1
Signer #1 certificate SHA-1 digest: e1322e24f24b4589e5f6172a30a4ef1a2780ad6d
Signer #1 certificate SHA-256 digest: 8da3541486d6f1e4fbb8ea729387016dbaf80cb232a254859485736e0b3429de
```

---

## 6. Sideloading / Installing on a Device

To install the verified APK on an Android device connected via USB with Developer Mode and USB Debugging enabled:

```bash
adb install -r release/SurveyPulse.apk
```
