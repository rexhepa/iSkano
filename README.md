# ScanDoc

**Every feature. No ads. No watermark. No subscription. Nothing leaves your phone.**

ScanDoc is a free, open-source document scanner for iOS and Android. Scan any paper with your phone camera, get flatbed-quality pages, and find any document again in seconds — everything is processed on-device. There is no server, no account, and no tracking, and because the code is public, you can verify that yourself.

## Features

- **Automatic capture** — point the camera at a page; edges are detected and the page is captured, cropped, and de-skewed automatically (Apple VisionKit on iOS, Google ML Kit Document Scanner on Android). Multi-page batch scanning built in.
- **On-device OCR** — every page is text-recognized locally (ML Kit Text Recognition) the moment it's scanned.
- **Full-text search** — type any word and instantly find every document that contains it, powered by SQLite FTS5. Fully offline.
- **Auto-naming and categories** — scans name themselves from their content and sort into Invoices, Receipts, Contracts, IDs.
- **PDF export** — share any document as a PDF via the system share sheet.
- **Free forever** — no ads, no watermark, no scan limits, no account.

## Tech stack

- [Expo](https://expo.dev) / React Native (TypeScript, expo-router)
- [react-native-document-scanner-plugin](https://github.com/websitebeaver/react-native-document-scanner-plugin) — VisionKit + ML Kit document capture
- [@react-native-ml-kit/text-recognition](https://github.com/a7medev/react-native-ml-kit) — on-device OCR
- [expo-sqlite](https://docs.expo.dev/versions/latest/sdk/sqlite/) with FTS5 — local search index
- expo-print + expo-sharing — PDF generation and sharing

## Development

```bash
npm install
npx expo run:ios      # or: npx expo run:android
```

The native scanner modules require a development build — the app does not run in Expo Go.

## Privacy

All scanning, OCR, and search happen on your device. The app makes no network requests. Your documents are stored in the app's private storage and are only ever shared when you explicitly use the share button.

## License

[GPL-3.0](LICENSE). You are free to use, study, modify, and redistribute this app — any redistributed version must remain open source under the same license.
