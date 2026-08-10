// OAuth application keys for optional cloud-backup destinations.
// These identify the app, not the user — safe to commit for an open-source app
// using PKCE (no client secret is ever stored).
//
// Google Drive: create an iOS OAuth client at
//   https://console.cloud.google.com/apis/credentials  (APIs & Services → Credentials
//   → Create credentials → OAuth client ID → iOS, bundle id com.raliu.scandoc),
//   enable the "Google Drive API" for the project, then paste the client id below.
// Dropbox: create an app at https://www.dropbox.com/developers/apps
//   (Scoped access → App folder, permissions: files.content.write), paste the App key.

export const GOOGLE_IOS_CLIENT_ID = '';
export const DROPBOX_APP_KEY = '';
