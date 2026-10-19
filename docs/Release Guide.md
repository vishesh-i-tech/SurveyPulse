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

### Production Release Keystore Details (Verified)
The production distributable APK is signed using the dedicated production release keystore:

- **Keystore Location**: `C:\Users\vishu\SurveyPulse-release.keystore` (Stored outside repo)
- **Local Config**: `android/keystore.properties` (Local and gitignored)
- **Keystore Alias**: `surveypulse`
- **Key Algorithm**: RSA 2048-bit (Validity: 10,000 days)
- **Certificate DN**: `CN=SurveyPulse, OU=Mobile Engineering, O=SurveyPulse, C=IN`
- **SHA-1 Fingerprint**: `DF:7B:55:7F:62:69:6E:12:76:4A:9F:F9:AB:54:85:21:51:17:3F:EA`
- **SHA-256 Fingerprint**: `EA:7D:34:8F:70:8F:A5:60:F4:79:B9:55:C4:E6:78:FB:E5:8B:13:3C:41:67:63:C9:54:0C:5D:A2:9A:EB:3A:68`

### Debug Keystore Details (Development Only)
- **Location**: `C:\Users\vishu\.android\debug.keystore`
- **Keystore Alias**: `androiddebugkey`
- **Certificate DN**: `C=US, O=Android, CN=Android Debug`
- **SHA-1 Fingerprint**: `E1:32:2E:24:F2:4B:45:89:E5:F6:17:2A:30:A4:EF:1A:27:80:AD:6D`

---

## 3. Building the Android APK

### Step 1: Build Web Assets and Sync Capacitor
```bash
npm run build:mobile
```

### Step 2: Compile the Production Release APK
```bash
cd android
./gradlew assembleRelease
cd ..
```
The compiled production APK will be generated at:
```
android/app/build/outputs/apk/release/app-release.apk
```

For development/testing debug builds:
```bash
cd android
./gradlew assembleDebug
cd ..
```

---

## 4. Distributable Release Artifact

The official verified distributable APK is organized in the project root under the `release/` directory:

```
release/SurveyPulse.apk
```

### Verified Production Build Metrics:
- **File Name**: `release/SurveyPulse.apk`
- **File Size**: 6,756,548 bytes (~6.44 MB) — *Optimized release build*
- **Application ID**: `com.surveypulse.app`
- **Version Code**: 1 (`1.0`)
- **Signature Scheme**: APK Signature Scheme v2 (Verified)
- **Signer DN**: `CN=SurveyPulse, OU=Mobile Engineering, O=SurveyPulse, C=IN`
- **SHA-1 Fingerprint**: `DF:7B:55:7F:62:69:6E:12:76:4A:9F:F9:AB:54:85:21:51:17:3F:EA`
- **SHA-256 Fingerprint**: `EA:7D:34:8F:70:8F:A5:60:F4:79:B9:55:C4:E6:78:FB:E5:8B:13:3C:41:67:63:C9:54:0C:5D:A2:9A:EB:3A:68`
- **Direct Public Download URL**: `https://surveypulse.vercel.app/downloads/SurveyPulse.apk`
- **Static Hosting Location**: `public/downloads/SurveyPulse.apk` (served directly via Vercel Edge CDN)

---

## 5. Verifying the APK Signature

To independently verify the APK package using the Android SDK `apksigner` tool:

```powershell
& "$env:LOCALAPPDATA\Android\Sdk\build-tools\35.0.0\apksigner.bat" verify --verbose --print-certs "release/SurveyPulse.apk"
```

Verified verification output:
```text
Verifies
Verified using v1 scheme (JAR signing): false
Verified using v2 scheme (APK Signature Scheme v2): true
Number of signers: 1
Signer #1 certificate DN: CN=SurveyPulse, OU=Mobile Engineering, O=SurveyPulse, C=IN
Signer #1 certificate SHA-1 digest: df7b557f62696e12764a9ff9ab54852151173fea
Signer #1 certificate SHA-256 digest: ea7d348f708fa560f479b955c4e678fbe58b133c416763c9540c5da29aeb3a68
```

---

## 6. Sideloading / Installing on a Device

To install the verified APK on an Android device connected via USB with Developer Mode and USB Debugging enabled:

```bash
adb install -r release/SurveyPulse.apk
```
