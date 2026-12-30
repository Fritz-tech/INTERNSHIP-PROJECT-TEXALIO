# Textlio

Textlio is a full-stack, cross-platform mobile messaging, calling, status, and AI assistant application built with **Expo (SDK 58)**, **React Native**, **Expo Router**, **Better Auth**, **Neon PostgreSQL / Drizzle ORM**, **Stream Chat**, **Stream Video (WebRTC)**, **Cloudflare R2**, and **Texalo AI (Gemini / Groq / free media)**.

> **Project identifiers:** `app.json` defines `android.package` as `com.textlio.app` and URL scheme `telegram` (package name `telegram`).

---

## Architecture Overview

```text
+-------------------------------------------------------------------+
|                   Textlio Mobile App (Expo / RN)                  |
|                                                                   |
|  - Navigation & Guards: src/app/ (_layout.tsx, (auth), (tabs))    |
|  - Auth Client:         src/services/auth-client.ts (SecureStore) |
|  - Real-time Chat:      src/services/stream-chat.ts               |
|  - Audio/Video Calls:   src/services/stream-video.ts + WebRTC     |
|  - 5-Theme System:      src/theme/ (tokens, useTheme, preference) |
+---------------------------+-----------------------+---------------+
                            | HTTPS / REST          | WebSockets / WebRTC
                            v                       v
+---------------------------------------+   +-----------------------+
|   Textlio Backend (server/server.js)  |   |   Stream Cloud SDKs   |
|   Express 5 + Better Auth + Drizzle   |   |  (Chat & Video/Calls) |
+---+---------------+---------------+---+   +-----------------------+
    |               |               |
    v               v               v
Neon PostgreSQL   Cloudflare R2   AI Providers
(Drizzle ORM)     (Media/Video)   (Gemini / Groq / free media)
```

---

## Essential Code Sections Explained

### 1. Authentication, Logins & Session Flow
Textlio uses **Better Auth** as the single source of truth for user identity and session management.

* **Backend Auth Setup ([server/auth.js](server/auth.js)):** Configures `betterAuth` with `drizzleAdapter` (Neon PostgreSQL) and the `@better-auth/expo` plugin, plus optional Resend password-reset email delivery (`RESEND_API_KEY`, `EMAIL_FROM`). Mounted at `/api/auth/*splat` in [server/server.js](server/server.js).
* **Mobile Auth Client ([src/services/auth-client.ts](src/services/auth-client.ts)):** Creates the Better Auth React client with `expoClient` backed by `expo-secure-store`. Includes `resolveBackendBaseUrl()`, which tracks the active Metro LAN host during local development so device/emulator requests automatically follow Wi-Fi IP changes.
* **Authenticated API Wrapper ([src/services/backend-api.ts](src/services/backend-api.ts)):** Sends authenticated requests with Better Auth cookies/session headers and resolves relative backend asset URLs (`resolveBackendAssetUrl`).
* **Auth Screens & Guards:**
  * Route group [src/app/(auth)/](src/app/%28auth%29/_layout.tsx): `welcome.tsx`, `login.tsx`, `register.tsx`, `forgot.tsx`, and `reset-password.tsx`.
  * Screen UI & validation logic ([src/features/auth/components/](src/features/auth/components/LoginScreen.tsx)): `WelcomeScreen`, `LoginScreen`, `RegisterScreen`, `ForgotPasswordScreen`, `ResetPasswordScreen`, shared `AuthUI` primitives, and structured error mapping (`auth-errors.ts`).
  * Automatic session redirects in [src/app/index.tsx](src/app/index.tsx), [src/app/(auth)/_layout.tsx](src/app/%28auth%29/_layout.tsx), and [src/app/(tabs)/_layout.tsx](src/app/%28tabs%29/_layout.tsx).

### 2. Backend Server & Database Schema ([server/](server/))
* **Schema ([server/db/schema.ts](server/db/schema.ts)):** Defined with Drizzle ORM (`pgTable`), covering:
  * Core auth tables: `user` (including `phone`, `username`, `about`, `image`), `session`, `account`, `verification`.
  * App domain tables: `blocked_user`, `archived_chat`, `user_status` (supports `text` | `image` | `video`, optional music metadata, `duration_hours` / `expires_at`), `music_track`, `chat_reminder` (`event` | `book`), and `media_asset` (binary PostgreSQL `bytea` storage fallback).
* **Database Client ([server/db/client.js](server/db/client.js)):** Connects `drizzle-orm/node-postgres` to Neon PostgreSQL using `DATABASE_URL` / `DATABASE_URL_DIRECT`.
* **Key Express Routes ([server/server.js](server/server.js)):**
  * `ALL /api/auth/*splat`: Better Auth sign-in, sign-up, password reset, and session endpoints.
  * `POST /chat-token` & `POST /token`: Verify the Better Auth session on the server, sync profile info, and mint Stream Chat and Stream Video user tokens without exposing API secrets or trusting client-supplied IDs.
  * `GET /users` & `GET /users/:targetUserId`: Authenticated registered-user discovery excluding the requester.
  * `POST /profile`, `POST /profile/photo`, `DELETE /profile/photo`, `DELETE /account`: Profile updates (display name, username, phone, about, avatar upload) and authenticated account deletion.
  * `GET|POST|DELETE /blocks`, `/archived-chats`, `/statuses`, `/music/*`, `/reminders/*`: Social privacy, chat archiving, ephemeral status stories, music tracks, and in-chat reminders.
  * `POST|GET /uploads/*`: Fast media uploads backed by **Cloudflare R2** ([server/r2.js](server/r2.js)) with local/PostgreSQL fallbacks for MP4/PNG/JPG assets.
  * `GET /ai/models` & `POST /ai/chat`: **Texalo AI** backend routing across Gemini (`@google/genai`), and Groq fallback.

### 3. Real-Time Messaging, Online Presence, Contacts & Groups
* **Stream Chat Lifecycle ([src/services/stream-chat.ts](src/services/stream-chat.ts), [src/services/useStreamChatSession.ts](src/services/useStreamChatSession.ts)):** Synchronizes Better Auth login/logout with the Stream Chat client (`connectUser` / `disconnectUser`) using the Better Auth user ID as the Stream user ID.
* **Presence & Last Seen ([src/features/chat/presenceUtils.ts](src/features/chat/presenceUtils.ts), [src/features/chat/useChannelPeerPresence.ts](src/features/chat/useChannelPeerPresence.ts)):** Tracks real-time online state and formats actual `last_active` timestamps into human-readable presence labels (`Online`, `Last seen just now`, relative minutes/hours/dates, or neutral `Offline`).
* **Chats Directory & Screens:**
  * [src/app/(tabs)/chats.tsx](src/app/%28tabs%29/chats.tsx) + [src/features/chat/useChatsDirectory.ts](src/features/chat/useChatsDirectory.ts): Horizontal live online users strip, filters (`All`, `Unread`, `Groups`), archived chats banner ([src/app/chats/archived.tsx](src/app/chats/archived.tsx)), and real Stream channels.
  * [src/app/chat/[id].tsx](src/app/chat/%5Bid%5D.tsx) + [src/features/chat/useChannelMessages.ts](src/features/chat/useChannelMessages.ts): 1:1 and group threads, read receipt ticks (`ReadReceiptTicks.tsx`), typing indicators, text/image/HD video attachments, circular video notes (`VideoNote/`), audio voice notes (`AudioRecording/`, `VoiceMessagePlayer/`), emoji/sticker/GIF pickers, and event/book reminders (`ReminderModal.tsx`).
  * [src/app/chat/info.tsx](src/app/chat/info.tsx), [src/app/groups/create.tsx](src/app/groups/create.tsx), [src/app/groups/info.tsx](src/app/groups/info.tsx): Chat details, shared media, mute controls, profile-level user blocking ([src/services/blocking.ts](src/services/blocking.ts)), and group creation/management.
  * [src/app/(tabs)/contacts.tsx](src/app/%28tabs%29/contacts.tsx), [src/app/contacts/add.tsx](src/app/contacts/add.tsx), [src/app/contacts/[id].tsx](src/app/contacts/%5Bid%5D.tsx): Real user directory, contact profile pages, and blocking.

### 4. Audio/Video Calling, WebRTC & Screen Sharing
* **Stream Video Client ([src/services/stream-video.ts](src/services/stream-video.ts), [src/services/stream-video-sdk.ts](src/services/stream-video-sdk.ts), [src/services/useStreamVideoSession.ts](src/services/useStreamVideoSession.ts)):** Safely loads `@stream-io/video-react-native-sdk` and `@stream-io/react-native-webrtc`, fetches verified tokens from `POST /token`, and manages foreground incoming calls.
* **Call Coordinator & Interfaces ([src/features/calls/](src/features/calls/CallContext.tsx)):**
  * Global `CallCoordinatorProvider` in `CallContext.tsx` handles incoming ring/call events, permissions ([src/services/callPermissions.ts](src/services/callPermissions.ts)), and routing to [src/app/calls/[id].tsx](src/app/calls/%5Bid%5D.tsx).
  * Custom UI components (`CallParts.tsx`, `IncomingCallScreen.tsx`, `OneToOneCallScreen.tsx`, `GroupCallScreen.tsx`, `CallPermissionScreen.tsx`, `OutgoingRingbackLoop.tsx`, `PeopleSheet.tsx`) support 1:1 audio/video calls, group calls, speaker/mic/camera toggles, ringtones/ringback audio, and live screen sharing (`enableScreenshare: true` in `app.json`).
  * [src/app/(tabs)/calls.tsx](src/app/%28tabs%29/calls.tsx) + `useCallHistory.ts`: Displays call activity fetched via the Stream Video SDK.

### 5. Statuses, Music, Notifications & Texalo AI
* **Status Stories & Alerts ([src/app/(tabs)/alerts.tsx](src/app/%28tabs%29/alerts.tsx), [src/features/status/](src/features/status/StatusComposerModal.tsx)):** Create and view text, image, or video statuses (24h, 48h, or 72h expiry) with optional background music tracks from [src/features/music/](src/features/music/MusicPickerModal.tsx).
* **Sound & SMS Popups ([src/features/notifications/](src/features/notifications/SoundAndSmsModal.tsx)):** Custom ringtones (`assets/audio/` or phone library) and interactive SMS popup preview preferences (`SmsPopupBannerHost.tsx`).
* **Texalo AI ([src/app/ai/index.tsx](src/app/ai/index.tsx), [src/features/ai/](src/features/ai/texaloAiService.ts)):** Conversational study/writing assistant with multimodal image/video attachments, math explanations, and free image/video generation, and saved chats with semantic search (pgvector), powered by **Gemini** and **Groq**.

### 6. Multi-Theme Design System, Navigation & Launch Flow
* **Five Built-in Themes ([src/theme/tokens.ts](src/theme/tokens.ts), [src/theme/useTheme.ts](src/theme/useTheme.ts), [src/theme/themePreference.ts](src/theme/themePreference.ts)):** `Light`, `White (Glass)`, `Dark`, `Black Elegant`, and `Glassmorphism`, plus `System` following OS appearance, persisted in `AsyncStorage`.
* **Root Launch & System Bars ([src/app/_layout.tsx](src/app/_layout.tsx), [app.json](app.json)):** Loads the `Inter` font family and hydrates saved theme preferences before dismissing native light (`#F5F3FF`) and dark (`#12111D`) splash screens, keeping Android system bars (`expo-status-bar`, `expo-system-ui`) synchronized with theme transitions.
* **Settings & Profile ([src/app/(tabs)/settings.tsx](src/app/%28tabs%29/settings.tsx), [src/app/profile/edit.tsx](src/app/profile/edit.tsx), [src/app/settings/](src/app/settings/account.tsx)):** Appearance selector, notification/ringtone tools, privacy & blocked-users management, phone/password management, profile photo upload, and secure account deletion.

---

## Project Structure

```text
.
├── app.json                  # Expo app config, permissions, Stream/WebRTC/Splash plugins
├── drizzle.config.ts         # Drizzle ORM PostgreSQL migration configuration
├── eas.json                  # EAS build profiles (development, preview, production)
├── package.json              # Expo SDK 58 dependencies and scripts
├── assets/
│   ├── audio/                # Built-in ringtone and SMS notification audio files
│   └── images/               # Icons and light/dark Textlio splash screen assets
├── server/
│   ├── auth.js               # Better Auth + Drizzle + Expo configuration
│   ├── server.js             # Express API server (tokens, profile, statuses, music, AI)
│   ├── free-media.js         # Free image (Cloudflare FLUX) & video (CogVideoX-Flash) generation
│   ├── r2.js                 # Cloudflare R2 S3-compatible media upload & streaming
│   └── db/                   # PostgreSQL connection client, schema, and migrations
└── src/
    ├── app/                  # Expo Router file-based screens & layouts
    ├── components/           # Shared UI components (GlassUI, ScalePressable, LoadingStates)
    ├── constants/            # Design token compatibility bridge
    ├── features/             # Domain modules (ai, auth, calls, chat, music, notifications, profile, settings, status)
    ├── services/             # Singletons & API/SDK bridges (auth-client, backend-api, stream-chat, stream-video, blocking, archiving)
    ├── theme/                # Semantic color tokens, typography, glass tokens, theme store
    └── utils/                # Client utilities (image compression)
```

---

## Getting Started

### Prerequisites
* Node.js (LTS recommended)
* PostgreSQL / Neon database URL
* Stream Chat & Stream Video API credentials
* (Optional) Cloudflare R2 credentials, Gemini API key, Groq API key, KIE API key (AI images and videos), Gmail app password or Resend key (password reset emails)
* Android SDK / JDK 17 (for local Android development builds with WebRTC & calling)

### Environment Variables
Create a `.env` file in the project root (never commit `.env` files to Git):

```env
PORT=5000
DATABASE_URL=postgresql://...
DATABASE_URL_DIRECT=postgresql://...

BETTER_AUTH_SECRET=your_better_auth_secret
BETTER_AUTH_URL=http://localhost:5000

STREAM_API_KEY=your_stream_api_key
STREAM_API_SECRET=your_stream_api_secret

EXPO_PUBLIC_API_URL=http://localhost:5000
EXPO_PUBLIC_STREAM_API_KEY=your_stream_api_key

# Optional AI & Media Storage Integrations
GEMINI_API_KEY=
GROQ_API_KEY=
# AI images and videos (https://kie.ai). Allowed models are listed in server/kie-media.js
KIE_API_KEY=
# Password reset emails: Gmail address + app password, or RESEND_API_KEY + EMAIL_FROM
GMAIL_USER=
GMAIL_APP_PASSWORD=
CLOUDFLARE_API_TOKEN=
R2_ACCOUNT_ID=
R2_ACCESS_KEY_ID=
R2_SECRET_ACCESS_KEY=
R2_BUCKET=
R2_ENDPOINT=
```

### Install & Run

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Start the Express backend server:**
   ```bash
   node server/server.js
   ```

3. **Start Expo / Metro:**
   ```bash
   npx expo start
   ```

4. **Build local Android development build (required for native WebRTC / Stream Video calls):**
   ```bash
   npx expo run:android
   ```

### Verification Commands

```bash
npx tsc --noEmit
npx expo lint
npx expo install --check
npx expo-doctor
```
