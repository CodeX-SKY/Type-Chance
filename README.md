<div align="center">
  <img src="src/mark.svg" width="88" height="88" alt="">
  <h1>Deeds</h1>
  <p><strong>English</strong> · <a href="README.uz.md">O‘zbekcha</a></p>
  <p>An offline Android journal for prayer, daily habits and good deeds.</p>
  <p><strong><a href="https://github.com/CodeX-SKY/Type-Chance/releases/download/v1.3.1/Deeds-1.3.1.apk">Download Deeds 1.3.1</a></strong> · Android 8+ · 2.32 MB</p>
  <p><a href="https://github.com/CodeX-SKY/Type-Chance/releases">All releases</a> · <a href="https://codex-sky.github.io/Type-Chance/">Website</a> · <a href="https://codex-sky.github.io/Type-Chance/privacy.html">Privacy</a> · <a href="https://codex-sky.github.io/Type-Chance/terms.html">Terms</a></p>
</div>

<p align="center">
  <img width="30%" src="preview/readme-today.png" alt="Today">
  <img width="30%" src="preview/readme-tasbeh.png" alt="Dhikr counter">
  <img width="30%" src="preview/readme-week.png" alt="Weekly activity">
</p>

Deeds opens on the next prayer for your city. From the same screen you can mark a prayer, check off a habit or record a good deed. Your daily log works without an account or internet access. The app interface is in Uzbek.

## Install or update

1. Open the [latest stable release](https://github.com/CodeX-SKY/Type-Chance/releases/latest). Under **Assets**, download the file ending in `.apk`. The ZIP and TAR files contain source code.
2. If you already use **Type: 机会**, make a password-protected backup first. Keep the existing app installed. Deeds uses the same package and signing certificate, so Android can update it in place.
3. Open the APK in Android’s Files app and choose **Install** or **Update**. If prompted, allow installation from that source. Open **Ibodat** and choose your city. Tashkent is the default.

For later updates, tap the profile icon and go to **APK versiyasi → Yangi APK’ni tekshirish**. To check a downloaded APK’s package, signature and version before installing, choose **APK imzosini tekshirish**.

## A day with Deeds

| Screen | What you can do |
| --- | --- |
| **Bugun** · Today | Log prayers and sleep. Expand **Kunlik odatlar** to manage one to seven habits. Tap a habit to mark it, or hold it to rename or delete it. |
| **E-AMALLAR** | Record five kinds of good deeds, such as helping someone or checking in on family. See the last seven days in the same panel. |
| **Ibodat** · Worship | Choose a city or use one-time location access. In **Tasbeh**, select a phrase and a target of 33, 99, 100, 1,000 or your own number. |
| **Qazo** · Missed prayers | Set an outstanding balance. Press **−** when you make up a prayer. Edit the number directly to correct a balance without recording a completion. |
| **Kundalik** · Journal | Select a date and tap **+**. Write multiple notes under prayer, goal, supplication or mistake. Search or filter a day’s entries. |
| **Tahlil** · Insights | Compare seven-day periods and tap a bar for the day’s details. The weekly view shows the journal count and keeps note text in the journal. |

Prayer times are estimates for Uzbekistan (UTC+5), calculated locally with Adhan using the Karachi method and Hanafi Asr. Compare them with the [Fatwa Center calendar](https://t.me/fatvouz_taqvim_bot). Optional Android reminders cover Fajr, Isha and the weekly review on Sunday at 21:00 Tashkent time. Battery settings may delay delivery.

## Your data and backups

- **On Android**, local records are encrypted with a key held in Android Keystore. The last seven days of notes stay in the main list. Older entries move into an encrypted SQLite archive.
- **For a manual backup**, open the profile icon → **Qo‘lda parolli zaxira → Zaxira olish**. Keep the JSON file and password somewhere safe before uninstalling. **Fayldan tiklash** replaces current records. A lost password cannot be recovered.
- **Google Drive** is optional. The private app folder uses your Google account’s protection without a separate backup password. On a second device, opening an archived day or exporting all notes may require internet. Update all devices before syncing. If copies conflict, select the one to keep. They are not merged.
- **Activity reporting** is unconfigured in the 1.3.1 APK. In configured builds, sharing requires consent. The [privacy policy](https://codex-sky.github.io/Type-Chance/privacy.html) describes what is shared.

The [standalone HTML file](type_chance.html) runs in a modern browser. Download it and open it locally. It uses unencrypted browser storage and has no Android Drive bridge or background reminders.

## Release history

| Version | What changed |
| --- | --- |
| [1.3.1](https://github.com/CodeX-SKY/Type-Chance/releases/tag/v1.3.1) | Type: 机会 is now Deeds. The new name and logo appear on the Android launcher and inside the app. New backup files use the Deeds name. |
| [1.3.0](https://github.com/CodeX-SKY/Type-Chance/releases/tag/v1.3.0) | Introduces E-AMALLAR, a redesigned Today screen, four journal categories and a GitHub update check. |
| [1.3.0-beta.4](https://github.com/CodeX-SKY/Type-Chance/releases/tag/v1.3.0-beta.4) | Adds editable habits, a date picker for journal entries, a seven-day archive and Android reminders. |
| [1.2.1-beta.3](https://github.com/CodeX-SKY/Type-Chance/releases/tag/v1.2.1-beta.3) | Adds a link to the project’s GitHub Releases page in Settings. |
| [1.2.0-beta.2](https://github.com/CodeX-SKY/Type-Chance/releases/tag/v1.2.0-beta.2) | Introduces optional Google Drive sync and separate local profiles for different Google accounts. |
| [1.1.0-beta.1](https://github.com/CodeX-SKY/Type-Chance/releases/tag/v1.1.0-beta.1) | Adds daily dhikr history, custom tasbeh targets and password-protected exports. |
| [1.0.0](https://github.com/CodeX-SKY/Type-Chance/releases/tag/v1.0.0) | The original offline prayer log, tasbeh, qazo tracker and journal. |

## Build and test

The Android app hosts the offline HTML interface in a WebView. [src](src/) contains the UI and calculations, [android](android/) the Java services and storage, and [vendor](vendor/) the bundled fonts, icons and prayer calculator. [pack.py](pack.py) combines them into one HTML file.

Use Python 3, Node.js and Google Chrome for the offline browser tests. The Drive tests simulate account responses.

```powershell
python pack.py
npm install --prefix .build --no-save playwright-core
node test.cjs
node beta-test.cjs
node cloud-test.cjs
node feature-test.cjs
node release-test.cjs
```

For Android, use JDK 17, Gradle 8.11.1, Android SDK 35 and Build Tools 35.0.0. Copy the generated HTML to `.build/assets/type_chance.html`, then run `gradle testReleaseUnitTest assembleDebug`. A debug build needs a separate device or emulator if the signed release is installed. [build.ps1](build.ps1) is the maintainer’s release script. Signing credentials are private.

The optional [server](server/) is separate. See [integration notes in Uzbek](INTEGRATION.md). Adhan, Lucide, Manrope and Noto Naskh Arabic include their own license files in [vendor](vendor/).

[Report an issue](https://github.com/CodeX-SKY/Type-Chance/issues) · [Contact @abu4x](https://t.me/abu4x) · [CodeX-SKY](https://github.com/CodeX-SKY)
