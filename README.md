# Confessions

A 2.5D illustrated side-scrolling beat-'em-up set in a neon-lit back alley outside **Confessions**. Built with TypeScript, React, HTML5 Canvas, and packaged as an offline-ready landscape Android APK.

## Android APK

A prebuilt, signed Android APK is included in the [`test/`](./test) directory:

- **APK Path:** `test/confessions.apk`
- **Package ID:** `com.confessions.game`
- **Minimum Android Version:** Android 7.0 (API 24)
- **Orientation:** Sensor Landscape (16:9 immersive fullscreen, offline-capable)

### Installing on Android

1. Download `test/confessions.apk` to your Android device.
2. Open the file and allow installation from unknown sources if prompted.
3. Launch **Confessions** from your app drawer.

## Features

- **Illustrated 2.5D Combat:** Walk and fight across horizontal and depth lanes with Richard's illustrated walk and punch animations, movement while attacking, jump attacks, and procedural sound effects.
- **Continuous Back-Alley Progression:** Seamless stitched alleyway from the Confessions club doorway and dumpster (featuring the raccoon lead-in sequence) down to the street-lit basketball court.
- **Basketball Court Brawl:** Walk over the basketball to pick it up, deflect incoming punches while holding it, align with the hoop's lane to sink shots for bonus score and health, and fend off the Knife Punk who enters mid-fight to puncture the ball.
- **Mobile-First Controls:** Full multi-touch virtual joystick and combat buttons on mobile, plus keyboard support on desktop.

## Controls

| Action | Touch | Keyboard |
| --- | --- | --- |
| Move | Left virtual stick | `WASD` or Arrow keys |
| Attack / Shoot Ball | Punch button | `J` or `Z` |
| Heavy / Special | Special button | `K` or `X` |
| Jump | Jump button | `Space` |
| Pause | Pause button | `Esc` or `P` |

## Local Development

```bash
npm install
npm run dev
```

Open `http://localhost:3000` in your browser.

## Rebuilding the Android APK

Requires Node.js 20+, JDK 17, and Android SDK (`platforms;android-34` and `build-tools;34.0.0`).

```bash
export ANDROID_HOME=/path/to/android-sdk
npm run build:apk
```

This builds the Vite production bundle, packages all assets into the Android WebView wrapper under `android/`, compiles and signs the APK, and writes the verified output to `test/confessions.apk`.

A GitHub Actions workflow (`.github/workflows/build-apk.yml`) is also included to automatically build and upload `confessions.apk` on every push.
