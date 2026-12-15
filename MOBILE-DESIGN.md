# Textlio — Mobile Design System & UI Architecture

Generated and maintained under `draftbit/mobile-taste-skill` and `ceorkm/mobile-app-ui-design`.

## App Read
```
APP READ: Messaging, HD calling, ephemeral status updates, reminders, and AI assistant app for mobile everyday users; restrained modern editorial utility with high optical clarity, crisp hairline surfaces, and tactile spring feedback, leaning Expo SDK 58 + Expo Router + StyleSheet tokens + Reanimated + Lucide icons + Inter typography.
platforms: Android first-class (local dev build) · iOS first-class · web best-effort
posture: unified-brand (preserving all 5 user-selectable themes: Light, White, Dark, Black Elegant, Glassmorphism)
```

## Nav Read
```
NAV READ
platforms: Android + iOS (web: best-effort)
tabs (5): Chats · Contacts · Calls · Alerts · Settings
src/app/
  (auth)/welcome, login, register, forgot, reset-password   fullscreen stack, swapped on session
  (tabs)/
    chats        Chats      -> push chat/[id], chats/archived, ai, contacts/add, groups/create
    contacts     Contacts   -> push contacts/[id], contacts/add, ai, chat/[id]
    calls        Calls      -> push calls/[id], calls
    alerts       Alerts     -> status upload modal, reminder & update feeds
    settings     Settings   -> push profile/edit, settings/{appearance,notifications,privacy,blocked-users,account}
  chat/[id]                 push thread view -> push chat/info | groups/info
  calls/[id]                fullScreenModal, gestureEnabled: false
  ai/index                  push Texalo AI modal/screen
entry points: search inline · new chat / group / AI from contextual headers
android back: default pop everywhere; active call confirm via Call screen controls
```

## Three Dials
- **DESIGN_EXPRESSION: 6** — Branded-native content with crisp semantic surfaces and native/docked tab chrome (`58px + bottomInset`).
- **MOTION_INTENSITY: 5** — UI-thread Reanimated spring press scale (`0.97`) on interactive controls, subtle layout transitions, reduced-motion aware (`useReducedMotion`).
- **VISUAL_DENSITY: 4** — Airy-balanced messaging spacing (`16px` horizontal screen gutter, `4/8/12/16/24` spacing scale, `>= 44pt` touch targets).

## Design System & Overhaul Rules
- **Iconography:** Single family — `lucide-react-native` (`strokeWidth: 2` / `2.1`). Zero emoji icons in navigation chrome or buttons.
- **Typography:** Inter family (`@expo-google-fonts/inter`) mapped via semantic `typography` roles in `src/theme/tokens.ts` (`includeFontPadding: false` for crisp Android optical alignment). Custom chrome uses `maxFontSizeMultiplier` <= `1.4`; body copy remains unbounded.
- **Color & Surfaces:** Preserve all 5 user themes (`lightColors`, `whiteColors`, `darkColors`, `blackElegantColors`, `glassmorphismColors`). Remove blurry radial gradient orbs and multi-button gradient fills in favor of clean architectural tones, inset-grouped lists with `StyleSheet.hairlineWidth` dividers, and single-role accent actions.
- **Elevation:** Every shadow token defines iOS `shadowOffset`/`shadowOpacity`/`shadowRadius` paired with Android `elevation`.
- **Copy Discipline:** Zero em-dashes (`—`/`–`) in UI copy; use hyphens or direct sentences. Inline errors on forms and retry banners for feeds (`Alert.alert` reserved for destructive confirmations).
