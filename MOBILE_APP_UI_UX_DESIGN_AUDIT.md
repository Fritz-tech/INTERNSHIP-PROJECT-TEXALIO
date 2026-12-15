# Textlio Mobile App — UI/UX Design Quality Audit

**Audit Scope:** Full static code and design-system inspection of `c:\practicals\telegram\src\` (screens, layouts, shared components, modals, themes, typography, spacing, iconography, and accessibility tokens) plus programmatic WCAG 2.1 color-contrast analysis of `src/theme/tokens.ts`.  
**Audit Mode:** Audit Only (zero source files modified, zero dependencies changed).  
**Runtime Verification Boundary:** This audit was conducted on source code, stylesheets, route definitions, and token configurations. Live rendered device/simulator screenshots (e.g., Android physical device, Android emulator, iOS) were not captured in this pass; keyboard occlusion, native `GlassView` blur compositing, and dynamic font-scaling wrap behavior should be visually spot-checked on target hardware alongside the remediations below.

---

## A. Executive Summary

- **Overall Design Quality Assessment:** **Fair to Solid Foundation, Below Production-Ready Polish (59 / 100)**. Textlio moves meaningfully beyond an AI-generated mockup by offering structured multi-theme tokens (`Light`, `White`, `Dark`, `Black Elegant`, `Glassmorphism`), custom skeleton loaders (`LoadingStates.tsx`), real calling surfaces (`CallParts.tsx`, `IncomingCallScreen.tsx`, `OneToOneCallScreen.tsx`), and disciplined restraint around fake stats, fake testimonials, and emoji icons. However, production readiness is held back by **unloaded custom fonts**, **unfinished developer/unbacked routes exposed in navigation**, **WCAG 2.1 AA contrast failures**, **dual competing theme files**, **inconsistent corner radii and horizontal gutters**, and **widespread sub-44pt touch targets**.
- **Total Number of Issues Discovered:** **14**
  - **Critical:** 2
  - **High:** 5
  - **Medium:** 5
  - **Low:** 2
- **General Visual Impression:** The core messaging and settings flows look clean and coherent in `Light`, `Dark`, and `White` themes, while `Glassmorphism` introduces unnecessary decorative gradient blobs and layered translucent cards that compete with a floating translucent tab bar. Several rough seams—most notably `/chat/info` rendering a raw Expo starter `<ScreenPlaceholder>`, `account.tsx` walking users through a non-functional delete flow, `ProfileScreen.tsx` exposing an unbacked `@username` field, and `AuthUI.tsx` ignoring dark mode—make the app feel partially unfinished at the edges.

---

## B. The 20-Point Audit Checklist

| No. | Design Mistake | Status | Severity | Evidence |
| --- | --- | --- | --- | --- |
| 1 | Purple-blue gradients | PARTIALLY PASS | Medium | `GlassUI.tsx` (`BrandGradientFill` and `ElegantBackdrop` indigo/violet stops `#EEF2FF`–`#F4EEFF` / `#1D1742`–`#050508`) stay contained to backdrops, `GradientCircleButton`, and selected `FilterChip` pills, while `Light`/`White`/`Dark` avoid gradient fills. However, 4 of 5 themes share purple-indigo `#6C5CE7`/`#6355E8` branding. |
| 2 | Emojis used as icons | PASS | Low | Primary UI uses `lucide-react-native` and `expo-symbols` (`SymbolView`). Only isolated raw ASCII/Unicode symbols appear (`WelcomeScreen.tsx:145` `'▶'`, `AuthUI.tsx:61` `'‹ Back'`, `groups/create.tsx:345` `'✓'`, `chats.tsx:528` `'×'`). |
| 3 | Same card everywhere | FAIL | Medium | `GlassSurface` (`borderRadius: 24` in `GlassUI.tsx:116`) and `SettingsCard` (`borderRadius: 16` in `SettingsList.tsx:282`) wrap unrelated content identically across `chats.tsx`, `contacts.tsx`, `calls.tsx`, `alerts.tsx`, and `settings.tsx`. `contacts/[id].tsx:42-83` renders `Message`, `Voice Call`, and `Video Call` as identical stacked rectangles. |
| 4 | Glowing blurry blobs | PARTIALLY PASS | Medium | `GlassUI.tsx:51-62` draws two large radial blurred circles (`cx="15%" cy="14%" r="42%"` `#A5B4FC` at `0.45` opacity; `cx="86%" cy="76%" r="45%"` `#C4B5FD` at `0.42` opacity) behind all `Glassmorphism` screens. Other themes do not render decorative blobs. |
| 5 | Gradient text everywhere | PASS | Low | No gradient-filled text (`MaskedView` or SVG text gradients) appears anywhere in the app; all text uses solid theme tokens (`colors.text`, `colors.accentText`, `colors.muted`). |
| 6 | Generic "Welcome back" hero text | FAIL | Low | `LoginScreen.tsx:131` displays `<AuthTitle sub="Log in to continue.">Welcome back</AuthTitle>`. |
| 7 | Fake testimonials | NOT APPLICABLE | — | No user reviews, ratings, or testimonials sections exist in the application. |
| 8 | Lorem ipsum left in | FAIL | High | No Latin "Lorem ipsum" text exists, but unfinished scaffold/placeholder UI remains reachable: `src/app/chat/info.tsx` renders `<ScreenPlaceholder>` displaying `"Route Params"` / `"Routes"`; `src/app/settings/account.tsx` presents a delete guide that alerts `"Self-service account deletion is not enabled on this server yet."`; `ProfileScreen.tsx` & `EditProfileModal.tsx` expose `"Username not added"` / editable `@username` without a backing database column. |
| 9 | "John Doe" avatars | PARTIALLY PASS | Medium | Live directory/chat/call screens load real users from Neon/Stream with real photos or letter initials. However, `WelcomeScreen.tsx:170-225` hardcodes mock preview identities (`"Sara"`, `"Ali"`, `"Ahmed · Muted"`, `"Design Team"`). |
| 10 | Everything is a pill | FAIL | Medium | `999px`/`24px–32px` radii cover the floating tab bar (`32`), tab items (`26`), `GlassPillButton` (`999`), `FilterChip` (`999`), `unblockChip` (`999`), `reminderDonePill` (`999`), `actionChip` (`999`), `messageInput` (`24`), `GlassSurface` (`24`), and composer fields, contrasting sharply with `AuthUI.tsx` (`12`) and `SettingsList.tsx` (`16`/`9`) with no consistent role separation. |
| 11 | Glass cards on glass | PARTIALLY PASS | Medium | In `Glassmorphism` (`cardBg: rgba(255,255,255,0.64)` over `barBg: rgba(255,255,255,0.72)`) and `Black Elegant`, translucent `GlassSurface` lists scroll underneath an `absolute` floating translucent tab bar (`(tabs)/_layout.tsx:35-55`) without a blur backdrop or solid separation, reducing boundary clarity. |
| 12 | Tiny grey hard-to-read text | FAIL | High | Verified contrast and font-size issues: Light `accentText` (`#6C5CE7`) on `accentSoft` (`#E5E1FA`) is **3.81:1** (fails WCAG AA 4.5:1); `colors.online` text on white (`#2FA86B` = **3.03:1** in Light; `#22C55E` = **2.28:1** in White) fails AA in `contacts.tsx:386` and `chats.tsx`; 16+ component lines render micro-text at `10px–11.5px`. |
| 13 | One default font only | FAIL | High | `src/theme/tokens.ts:171-184` specifies `Inter_400Regular`–`Inter_700Bold` (`@expo-google-fonts/inter` + `expo-font`), but `useFonts` is never called in `src/app/_layout.tsx` or anywhere in `src/`. Screens largely ignore `typography` and hardcode raw `fontSize`/`fontWeight` on fallback OS fonts. |
| 14 | Same 3-icon feature row | PASS | Low | No generic "3-icon horizontal feature row" pattern is used in onboarding, chats, or settings. |
| 15 | No empty or error states | PARTIALLY PASS | Medium | `chats.tsx`, `contacts.tsx`, `alerts.tsx`, `calls.tsx`, `chat/[id].tsx`, and `ai/index.tsx` implement skeletons (`LoadingStates.tsx`), retry banners, and empty cards. However, `contacts/add.tsx:43-45` catches discovery errors silently and shows `"No users match your search."` instead of an error/retry state. |
| 16 | Every button is primary | PARTIALLY PASS | Medium | `AuthButton` has `primary`/`outline`/`secondary` and `CallButton` has `default`/`active`/`danger`, but `SettingsButton` lacks a `destructive` variant (`ConfirmModal.tsx` overrides color inline), `contacts/[id].tsx` styles `Voice Call` and `Video Call` identically, and `chats.tsx` duplicates `Texalo AI` in both header and scroll body. |
| 17 | Cramped uneven spacing | FAIL | High | Horizontal padding drifts across screens (`10px` in `chat/[id].tsx`, `18px` in `contacts.tsx`/`StatusComposerModal.tsx`, `20px` in `SettingsUI.tsx`), `chat/[id].tsx:1824-1870` packs 4 action icons beside `TextInput` in `paddingHorizontal: 10`, and 10+ controls fall below `TOUCH = 44` (`24px`, `26px`, `34px`, `36px`, `38px`, `40px`, `42px`). |
| 18 | Fake "10k+ users" stats | PASS | Low | Zero fabricated user metrics, download counts, or inflated engagement claims exist in the codebase. |
| 19 | Dark mode + neon glow | PARTIALLY PASS | Medium | `Dark` (`7.12:1` muted contrast) and `Black Elegant` (`9.30:1–10.17:1`) avoid harsh neon glows, but `AuthUI.tsx`, `WelcomeScreen.tsx`, `ForgotPasswordScreen.tsx`, and `ResetPasswordScreen.tsx` hardcode `lightColors`, forcing bright white screens even when dark mode is enabled. |
| 20 | "Get Started" on all | PASS | Low | `"Get started"` is used only on `WelcomeScreen.tsx:258`; other screens use specific CTAs (`"Log in"`, `"Create account"`, `"New group"`, `"Post 24h Status"`, `"Accept"`). |

---

## C. Detailed Findings

### Critical Issues

#### 1. Unfinished Developer Placeholder Screen Exposed on `/chat/info`
- **Affected Screen / Component:** Chat Info screen (`ChatInfoScreen` via `<ScreenPlaceholder>`)
- **File Path & Component:** [src/app/chat/info.tsx](file:///c:/practicals/telegram/src/app/chat/info.tsx#L1-L11), [src/components/screen-placeholder.tsx](file:///c:/practicals/telegram/src/components/screen-placeholder.tsx#L1-L100), [src/constants/theme.ts](file:///c:/practicals/telegram/src/constants/theme.ts#L1-L65)
- **Description:** `src/app/chat/info.tsx` renders `<ScreenPlaceholder title="Chat Info" ... routePath="/chat/info" />`, which prints raw developer scaffolding sections (`"Route Params"`, `"Routes"`, and route strings) and pulls colors/typography from the legacy starter `src/constants/theme.ts` instead of `src/theme/tokens.ts`.
- **UX Impact:** Any user navigating to `/chat/info` sees an internal Expo Router debug screen with broken visual theming rather than participant details, shared media, or mute/block controls.
- **Severity:** **Critical**
- **Recommended Correction:** Replace `<ScreenPlaceholder>` in `src/app/chat/info.tsx` with a real direct-chat info screen matching `src/app/groups/info.tsx` (using `useTheme()` from `src/theme/useTheme.ts`), or remove the route from `src/app/_layout.tsx` if direct chat profiles are consolidated into `src/app/contacts/[id].tsx`.

#### 2. Non-Functional Self-Service Account Deletion Flow & Unbacked `@username` Profile UI
- **Affected Screen / Component:** Account settings & Profile / Edit Profile views
- **File Path & Component:** [src/app/settings/account.tsx](file:///c:/practicals/telegram/src/app/settings/account.tsx#L85-L140), [src/features/profile/components/ProfileScreen.tsx](file:///c:/practicals/telegram/src/features/profile/components/ProfileScreen.tsx#L102-L150), [src/features/profile/components/EditProfileModal.tsx](file:///c:/practicals/telegram/src/features/profile/components/EditProfileModal.tsx)
- **Description:** `src/app/settings/account.tsx` walks users through instructions reading `"Deleting asks you to type DELETE..."`, only for the action to pop an alert saying `"Self-service account deletion is not enabled on this server yet."` Meanwhile, `ProfileScreen.tsx` displays `"Username not added"` and `EditProfileModal.tsx` exposes a `username` text input despite no `username` column existing in the backend user schema.
- **UX Impact:** Presenting interactive workflows that end in "not enabled" alerts or pretend to manage non-existent account attributes destroys user trust and signals an incomplete product (and creates app-store compliance friction around account deletion expectations).
- **Severity:** **Critical**
- **Recommended Correction:** Either implement the server endpoint before exposing the delete flow in `account.tsx`, or replace the fake walkthrough with accurate account status copy; remove or hide the `@username` UI in `ProfileScreen.tsx` and `EditProfileModal.tsx` until backed by the database schema.

---

### High Issues

#### 3. Custom `Inter` Font Family Declared in Design System but Never Loaded
- **Affected Screen / Component:** Entire application
- **File Path & Component:** [src/theme/tokens.ts](file:///c:/practicals/telegram/src/theme/tokens.ts#L171-L184), [src/app/_layout.tsx](file:///c:/practicals/telegram/src/app/_layout.tsx#L1-L73), [app.json](file:///c:/practicals/telegram/app.json)
- **Description:** `package.json` includes `@expo-google-fonts/inter`, `app.json` configures `expo-font`, and `tokens.ts` exports `fonts` (`Inter_400Regular`, `Inter_500Medium`, `Inter_600SemiBold`, `Inter_700Bold`) and `typography` (`body`, `title`, `meta`, `label`). However, `useFonts` is never called anywhere in `src/`, and almost every screen hardcodes raw `fontSize` and `fontWeight` (including `'800'`, `'700'`, `'600'`, `'500'`, and fractional sizes like `13.5`, `14.5`, `15.5`) instead of referencing `typography`.
- **UX Impact:** On Android and iOS, referencing unloaded font names or omitting `fontFamily` silently falls back to Roboto/San Francisco with inconsistent optical weights and line metrics, breaking intended visual hierarchy.
- **Severity:** **High**
- **Recommended Correction:** Call `useFonts({ Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold })` in `src/app/_layout.tsx` before hiding the splash screen, expand `typography` in `tokens.ts` to cover display, section, body, caption, and button roles, and migrate component stylesheets onto shared text styles.

#### 4. WCAG 2.1 AA Color Contrast Failures on Light Accent Pills & Green Online Text
- **Affected Screen / Component:** Light theme accent surfaces; Contacts & Chats status labels
- **File Path & Component:** [src/theme/tokens.ts](file:///c:/practicals/telegram/src/theme/tokens.ts#L24-L70), [src/app/(tabs)/contacts.tsx](file:///c:/practicals/telegram/src/app/(tabs)/contacts.tsx#L383-L391), [src/app/(tabs)/chats.tsx](file:///c:/practicals/telegram/src/app/(tabs)/chats.tsx)
- **Description:** Programmatic WCAG 2.1 contrast calculation on `tokens.ts` reveals three failing pairings on body/meta text:
  - Light `accentText` (`#6C5CE7`) on `accentSoft` (`#E5E1FA`): **3.81:1** (fails WCAG AA 4.5:1 minimum for normal text).
  - Light `online` (`#2FA86B`) rendered as text on white `surface` (`#FFFFFF`): **3.03:1** (fails AA 4.5:1 and even UI 3:1 margin).
  - White `online` (`#22C55E`) rendered as text on white `surface` (`#FFFFFF`): **2.28:1** (severe AA failure).
- **UX Impact:** Soft-purple pill buttons (`contacts/[id].tsx`, `chats.tsx`, badges) and green `"Online"` text labels (`contacts.tsx:386`) are difficult to read outdoors or for users with low vision/color deficiency.
- **Severity:** **High**
- **Recommended Correction:** Darken Light `accentText` on `accentSoft` (or darken the text token used over soft fills to `#4D3EC7` / `#3E30A8`, reaching ≥ 4.5:1), and separate status-dot green (`colors.online`) from readable status-label text color (e.g., `#157A49` on light backgrounds).

#### 5. Widespread Sub-44pt Touch Targets Violating Mobile Ergonomics
- **Affected Screen / Component:** Individual Chat, Calls tab, Group Creation, Status Composer/Viewer, Settings Back Button, Texalo AI
- **File Path & Component:** [src/theme/tokens.ts](file:///c:/practicals/telegram/src/theme/tokens.ts#L187), [src/app/chat/[id].tsx](file:///c:/practicals/telegram/src/app/chat/[id].tsx#L1604-L1862), [src/app/(tabs)/calls.tsx](file:///c:/practicals/telegram/src/app/(tabs)/calls.tsx#L326-L332), [src/app/groups/create.tsx](file:///c:/practicals/telegram/src/app/groups/create.tsx#L370-L460), [src/features/status/StatusComposerModal.tsx](file:///c:/practicals/telegram/src/features/status/StatusComposerModal.tsx#L505-L552), [src/features/status/StatusViewerModal.tsx](file:///c:/practicals/telegram/src/features/status/StatusViewerModal.tsx#L359-L366), [src/features/settings/components/SettingsUI.tsx](file:///c:/practicals/telegram/src/features/settings/components/SettingsUI.tsx#L347-L354), [src/app/ai/index.tsx](file:///c:/practicals/telegram/src/app/ai/index.tsx#L1031-L1052)
- **Description:** Although `tokens.ts:187` explicitly defines `export const TOUCH = 44`, numerous interactive controls render smaller hit boxes without compensating `hitSlop`:
  - `StatusComposerModal.tsx`: `swatch` (`26x26`, `L546-548`), `closeBtn` (`34x34`, `L505-507`)
  - `ai/index.tsx`: `stagedClose` (`28x28`, `L1031-1033`), `mediaAttachBtn` (`40x44`, `L1046-1048`)
  - `StatusViewerModal.tsx`: `headerCircle` (`36x36`, `L359-361`)
  - `groups/create.tsx`: `checkbox` (`24x24` indicator, `L460`), `createPill` (`height: 38`, `L388`), `backBtn` (`38x44`, `L370`)
  - `chat/[id].tsx`: `backButton` (`38x44`, `L1604-1606`), `composerIcon` (`38x44`, `L1833-1835`), `callButton` (`40x40`, `L1659-1661`), `videoNoteButton` (`42x42`, `L1856-1858`)
  - `(tabs)/calls.tsx`: `callBackBtn` (`40x40`, `L326-332`)
  - `SettingsUI.tsx`: `back` (`40x40`, `L347-354`)
- **UX Impact:** Small circular header icons, swatch dots, and close buttons lead to mis-taps on phones—particularly in the crowded chat composer and status story header.
- **Severity:** **High**
- **Recommended Correction:** Import and enforce `TOUCH` (`44`) as minimum `minWidth`/`minHeight` across all interactive controls, or apply explicit `hitSlop` on smaller visual icons (such as `26x26` color swatches).

#### 6. Silent Error Swallowing on User Discovery Search (`contacts/add.tsx`)
- **Affected Screen / Component:** Add Contact Search screen (`AddContactScreen`)
- **File Path & Component:** [src/app/contacts/add.tsx](file:///c:/practicals/telegram/src/app/contacts/add.tsx#L43-L45)
- **Description:** Network or API exceptions during user discovery are caught silently (`catch` resets `results([])`), causing the empty-state card to display `"No users match your search."` on network failure.
- **UX Impact:** Offline users or users hitting a backend timeout receive false feedback claiming the person does not exist rather than seeing an actionable retry banner.
- **Severity:** **High**
- **Recommended Correction:** Track an explicit `error` state in `src/app/contacts/add.tsx` and render `<ConnectionErrorState>` or an inline retry banner matching `chats.tsx` and `contacts.tsx`.

#### 7. Micro-Typography (`10px–11.5px`) Across Navigation Labels, Timestamps & Media Controls
- **Affected Screen / Component:** Bottom Tab Bar, Chat Bubbles, Attachments, Pickers, Reminders, Pop-up SMS, Texalo AI
- **File Path & Component:** [src/app/(tabs)/_layout.tsx](file:///c:/practicals/telegram/src/app/(tabs)/_layout.tsx#L63), [src/app/chat/[id].tsx](file:///c:/practicals/telegram/src/app/chat/[id].tsx#L1782), [src/features/chat/components/AttachmentMenu.tsx](file:///c:/practicals/telegram/src/features/chat/components/AttachmentMenu.tsx#L260), [src/app/ai/index.tsx](file:///c:/practicals/telegram/src/app/ai/index.tsx#L977), plus `GifPicker.tsx` (`L338, 500`), `StickerPicker.tsx` (`L383`), `AudioMessage.tsx` (`L224, 228`), `VideoMessage.tsx` (`L341, 355, 373, 415`), `CircularVideoNoteBubble.tsx` (`L201, 222`), `VoiceMessagePlayer.tsx` (`L307, 326, 330, 334`), `ReminderBubbleCard.tsx` (`L96, 106, 119`), `SmsPopupBannerHost.tsx` (`L276`), `SoundAndSmsModal.tsx` (`L645, 677, 705`), and `TexaloComposerModal.tsx` (`L317`)
- **Description:** Sixteen+ UI style rules render informational labels, timestamps, durations, and menu labels at `10px`, `10.5px`, `11px`, or `11.5px`.
- **UX Impact:** Sub-12px typography is straining on high-DPI small Android viewports and falls below standard 12px mobile legibility floors, especially when paired with muted secondary colors or translucent overlays.
- **Severity:** **High**
- **Recommended Correction:** Set a strict `12px` minimum floor for captions/timestamps/tab labels across `tokens.ts` and raise `10px–11.5px` declarations in pickers, media players, and bubbles to `12px` (`11.5–12px` only where `typography.meta` scales up cleanly).

---

### Medium Issues

#### 8. Auth & Onboarding Screens Ignore Active Theme and Retain Hardcoded Preview Contacts
- **Affected Screen / Component:** Onboarding & Auth screens (`WelcomeScreen`, `LoginScreen`, `RegisterScreen`, `ForgotPasswordScreen`, `ResetPasswordScreen`)
- **File Path & Component:** [src/features/auth/components/AuthUI.tsx](file:///c:/practicals/telegram/src/features/auth/components/AuthUI.tsx#L1-L381), [src/features/auth/components/WelcomeScreen.tsx](file:///c:/practicals/telegram/src/features/auth/components/WelcomeScreen.tsx#L145-L258), [src/features/auth/components/ForgotPasswordScreen.tsx](file:///c:/practicals/telegram/src/features/auth/components/ForgotPasswordScreen.tsx#L1-L120), [src/features/auth/components/ResetPasswordScreen.tsx](file:///c:/practicals/telegram/src/features/auth/components/ResetPasswordScreen.tsx#L1-L100)
- **Description:** `AuthUI.tsx`, `WelcomeScreen.tsx`, `ForgotPasswordScreen.tsx`, and `ResetPasswordScreen.tsx` directly import `lightColors` and hardcode `#F9FAFB`, `#C7D2FE`, and `#fff`, bypassing `useTheme()`. Additionally, `WelcomeScreen.tsx:170-225` displays hardcoded preview names (`"Sara"`, `"Ali"`, `"Ahmed · Muted"`, `"Design Team"`).
- **UX Impact:** Users with Dark or Black Elegant enabled experience jarring white flashes upon logging out or resetting passwords, and onboarding previews rely on static mock names rather than generic illustrative labels.
- **Severity:** **Medium**
- **Recommended Correction:** Wire `AuthUI.tsx`, `WelcomeScreen.tsx`, `ForgotPasswordScreen.tsx`, and `ResetPasswordScreen.tsx` to `useTheme()`, and anonymize or genericize the onboarding preview cards.

#### 9. Dual Conflicting Theme Definitions + Unenforced Radius & Spacing Scales
- **Affected Screen / Component:** Global design system & screen stylesheets
- **File Path & Component:** [src/constants/theme.ts](file:///c:/practicals/telegram/src/constants/theme.ts#L1-L65), [src/theme/tokens.ts](file:///c:/practicals/telegram/src/theme/tokens.ts#L158-L169), [src/features/settings/components/SettingsList.tsx](file:///c:/practicals/telegram/src/features/settings/components/SettingsList.tsx#L282-L339), [src/app/chat/[id].tsx](file:///c:/practicals/telegram/src/app/chat/[id].tsx#L1598-L1850), [src/app/(tabs)/chats.tsx](file:///c:/practicals/telegram/src/app/(tabs)/chats.tsx#L920-L1090), [src/app/(tabs)/contacts.tsx](file:///c:/practicals/telegram/src/app/(tabs)/contacts.tsx#L410)
- **Description:** Two separate theme systems coexist: `src/theme/tokens.ts` (`4, 8, 12, 16, 24` spacing; `18, 24, 22, 999` radii) and `src/constants/theme.ts` (`Colors`, `Fonts`, `Spacing`, `MaxContentWidth`). Meanwhile, feature stylesheets rarely import `spacing` or `radius` from `tokens.ts`, producing competing values across screens: horizontal gutters vary from `10px` (`chat/[id].tsx`) to `18px` (`contacts.tsx`) to `20px` (`SettingsUI.tsx`), while corner radii span `9`, `12`, `14`, `16`, `18`, `20`, `22`, `24`, `28`, `32`, and `999`. Also, `chats.tsx:1019`, `calls.tsx:305`, `alerts.tsx:789`, and `groups/create.tsx:450` hardcode `avatarText: '#1E1B2E'` instead of reading `colors.text` or dark-safe contrast tokens (safe on pastel avatar backgrounds only if pastel fills remain light, fragile otherwise).
- **UX Impact:** Subtle inconsistencies in padding, gutter alignment, and corner roundness weaken visual unity across tabs and nested sub-screens.
- **Severity:** **Medium**
- **Recommended Correction:** Delete or deprecate `src/constants/theme.ts` and `src/components/screen-placeholder.tsx`, define canonical gutter (`16px` or `18px`) and radius tokens (`sm: 12`, `md: 16`, `card: 22`, `pill: 999`), and migrate screen `StyleSheet` rules to reference them.

#### 10. Visual Monotony via Uniform `GlassSurface` Cards & Identical Action Stack (`contacts/[id].tsx`)
- **Affected Screen / Component:** Chats, Contacts, Calls, Alerts, Settings, Contact Detail
- **File Path & Component:** [src/components/GlassUI.tsx](file:///c:/practicals/telegram/src/components/GlassUI.tsx#L113-L164), [src/app/contacts/[id].tsx](file:///c:/practicals/telegram/src/app/contacts/[id].tsx#L41-L119), [src/app/(tabs)/chats.tsx](file:///c:/practicals/telegram/src/app/(tabs)/chats.tsx#L580-L609)
- **Description:** Identical `GlassSurface` (`borderRadius: 24`) / `SettingsCard` (`borderRadius: 16`) containers wrap distinct content patterns (Texalo AI banner, status strip, conversation rows, settings lists, contact rows, empty cards). In `contacts/[id].tsx:42-84`, `Message`, `Voice Call`, and `Video Call` render as three stacked full-width rectangles (`borderRadius: 14`, `paddingVertical: 14`) inside a single white card, with `Voice Call` and `Video Call` styled identically (`colors.accentSoft`).
- **UX Impact:** Functional hierarchy is flattened; users must read every card label rather than distinguishing navigation menus, status rails, action buttons, and hero cards at a glance.
- **Severity:** **Medium**
- **Recommended Correction:** Differentiate surface treatments by content type (e.g., flatter full-bleed or subtler dividers for conversation lists vs. elevated cards for promos/banners; compact icon+label horizontal action row for `contacts/[id].tsx` Contact Details).

#### 11. Crowded Individual Chat Composer & Redundant Texalo AI Entry Points
- **Affected Screen / Component:** Individual Chat screen (`chat/[id].tsx`) & Chats list (`chats.tsx`)
- **File Path & Component:** [src/app/chat/[id].tsx](file:///c:/practicals/telegram/src/app/chat/[id].tsx#L1824-L1870), [src/app/(tabs)/chats.tsx](file:///c:/practicals/telegram/src/app/(tabs)/chats.tsx#L443-L609)
- **Description:** `chat/[id].tsx` places four separate buttons (`+` attachment, `Sparkles` AI helper, `42x42` circular video note, and `46x46` mic/send) alongside the flexible message input inside `paddingHorizontal: 10`. On `chats.tsx`, `Texalo AI` appears twice immediately above the fold—once as a top-right header pill (`L444-466`) and again 140px lower as a full-width card (`L581-609`).
- **UX Impact:** On narrow ~360dp Android viewports, four composer buttons squeeze the text input width, while repeating `Texalo AI` twice in the top viewport of `Chats` consumes vertical real estate that should belong to conversations and online users.
- **Severity:** **Medium**
- **Recommended Correction:** Tuck the AI writing shortcut inside the `+` attachment sheet (or combine long-press/mode toggle for audio vs. circular video notes as WhatsApp/Telegram do) to give the text input breathing room, and keep a single `Texalo AI` entry point on `Chats`.

#### 12. Glassmorphism Pastel Blobs & Translucent Floating Tab Bar Overlap
- **Affected Screen / Component:** All 5 bottom-tab screens in `Glassmorphism` / `Light` / `Dark` / `White` / `Black Elegant`
- **File Path & Component:** [src/components/GlassUI.tsx](file:///c:/practicals/telegram/src/components/GlassUI.tsx#L33-L66), [src/app/(tabs)/_layout.tsx](file:///c:/practicals/telegram/src/app/(tabs)/_layout.tsx#L35-L81), [src/theme/tokens.ts](file:///c:/practicals/telegram/src/theme/tokens.ts#L113-L156)
- **Description:** `ElegantBackdrop` renders two oversized `RadialGradient` circular blobs in `Glassmorphism` theme (`L51-62`), while `(tabs)/_layout.tsx` positions a `64px`-tall `borderRadius: 32` translucent tab bar (`position: 'absolute'`) over scrollable lists (`cardBg: 0.64`, `barBg: 0.72` opacity) without a native `BlurView` on Android.
- **UX Impact:** When scrolling chats, contacts, or alerts on Android or non-Liquid-Glass devices, list text and translucent cards bleed faintly underneath the translucent tab bar, reducing legibility and lending a generic frosted-blob aesthetic in `Glassmorphism`.
- **Severity:** **Medium**
- **Recommended Correction:** Increase `barBg` opacity (≥ `0.94`) or use `BlurView` on supported platforms, add a subtle bottom gradient fade mask above the floating tab bar, and tone down or remove the large decorative `RadialGradient` orbs in `Glassmorphism`.

---

### Low Issues

#### 13. Raw Unicode Glyphs & Mixed Icon Systems (`lucide-react-native`, `expo-symbols`, Inline `Svg`)
- **Affected Screen / Component:** Onboarding, Auth, Create Group, Chats search, Settings lists
- **File Path & Component:** [src/features/auth/components/WelcomeScreen.tsx](file:///c:/practicals/telegram/src/features/auth/components/WelcomeScreen.tsx#L145), [src/features/auth/components/AuthUI.tsx](file:///c:/practicals/telegram/src/features/auth/components/AuthUI.tsx#L61), [src/app/groups/create.tsx](file:///c:/practicals/telegram/src/app/groups/create.tsx#L345), [src/app/(tabs)/chats.tsx](file:///c:/practicals/telegram/src/app/(tabs)/chats.tsx#L528), [src/features/auth/components/ForgotPasswordScreen.tsx](file:///c:/practicals/telegram/src/features/auth/components/ForgotPasswordScreen.tsx), [src/features/auth/components/ResetPasswordScreen.tsx](file:///c:/practicals/telegram/src/features/auth/components/ResetPasswordScreen.tsx#L39-L57), [src/features/settings/components/SettingsList.tsx](file:///c:/practicals/telegram/src/features/settings/components/SettingsList.tsx#L1)
- **Description:** While tabs and calls cleanly use `lucide-react-native`, `SettingsList.tsx`, `chat/[id].tsx`, and `AudioRecording` use `expo-symbols` (`SymbolView`), Forgot/Reset Password embed custom inline `Svg` paths, and four screens render raw glyphs (`'▶'`, `'‹ Back'`, `'✓'`, `'×'`) for interactive icons.
- **UX Impact:** Mixed stroke weights and OS-dependent Unicode glyph rendering (`'▶'`, `'×'`) create subtle cross-platform visual drift between Android and iOS.
- **Severity:** **Low**
- **Recommended Correction:** Standardize on `lucide-react-native` for all custom UI icons (replacing raw glyphs `'▶'`, `'‹'`, `'✓'`, `'×'` and redundant inline `Svg` badges).

#### 14. Generic `"Welcome back"` Copy & Missing `destructive` Variant on `SettingsButton`
- **Affected Screen / Component:** Login screen & Settings confirm modals
- **File Path & Component:** [src/features/auth/components/LoginScreen.tsx](file:///c:/practicals/telegram/src/features/auth/components/LoginScreen.tsx#L131), [src/features/settings/components/SettingsUI.tsx](file:///c:/practicals/telegram/src/features/settings/components/SettingsUI.tsx#L120-L360), [src/features/settings/components/ConfirmModal.tsx](file:///c:/practicals/telegram/src/features/settings/components/ConfirmModal.tsx#L1-L100)
- **Description:** `LoginScreen.tsx:131` opens with `"Welcome back"`. Separately, `SettingsButton` only accepts `'primary' | 'secondary' | 'outline'`, forcing `ConfirmModal.tsx` to manually override `backgroundColor: colors.danger` when confirming destructive actions like Log out.
- **UX Impact:** Generic login copy misses an opportunity to anchor Textlio's identity cleanly, while inline button color overrides risk drift when themes change.
- **Severity:** **Low**
- **Recommended Correction:** Tighten login heading copy (e.g., `"Log in to Textlio"`) and add a first-class `'destructive'` variant to `SettingsButton`.

---

## D. Design System Assessment

| Area | Current State | Assessment |
| --- | --- | --- |
| **Color System** | `src/theme/tokens.ts` defines 5 well-structured themes (`light`, `white`, `dark`, `blackElegant`, `glassmorphism`) plus `GlassTokens`, supplemented by `callColors` in `CallParts.tsx` and legacy `src/constants/theme.ts`. | **Good foundation, broken enforcement.** Dark/Black Elegant muted contrast (`7.12:1`–`10.17:1`) and White muted contrast (`4.83:1`) pass AA, but Light `accentText` on `accentSoft` (**3.81:1**) and `online` label text (**2.28:1–3.03:1**) fail AA, and Auth ignores active themes. |
| **Typography System** | `Inter_400Regular`–`Inter_700Bold` defined in `tokens.ts:171-184` alongside 4 roles (`body: 17`, `title: 18`, `meta: 14`, `label: 14`). | **Disconnected.** `useFonts` is never loaded; screens ignore `typography` and mix arbitrary decimal font sizes (`10`, `10.5`, `11`, `11.5`, `12.5`, `13.5`, `14.5`, `15.5`, `22`, `30`) on fallback OS fonts. |
| **Spacing System** | `spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 }` in `tokens.ts:159`, plus orphaned `Spacing` in `src/constants/theme.ts`. | **Under-adopted.** Horizontal screen padding varies (`10`, `18`, `20`), composer rows are crowded, and `TOUCH = 44` (`tokens.ts:187`) is bypassed on 10+ controls (`24px`–`42px`). |
| **Border Radius System** | `radius = { bubble: 18, bubbleTail: 6, card: 24, input: 24, button: 22, circle: 999 }` in `tokens.ts:162-169`. | **Fragmented.** Auth (`12`), Settings (`16`/`12`/`9`), Contact actions (`14`), Modals (`14`/`16`/`18`), Calls (`18`/`20`/`22`/`24`), and Tab Bar (`32`/`26`) diverge across features without semantic rules. |
| **Iconography** | Majority `lucide-react-native`, secondary `expo-symbols` (`SymbolView`), 2 inline `Svg` badges, 4 raw glyphs. | **Mostly clean.** Zero emojis as UI icons; needs consolidation onto `lucide-react-native` to eliminate raw glyph inconsistencies. |
| **Button Hierarchy** | `AuthButton` (`primary`, `outline`, `secondary`), `SettingsButton` (`primary`, `secondary`, `outline`), `CallButton` (`default`, `active`, `danger`), `GlassPillButton`, `GradientCircleButton`. | **Inconsistent.** `SettingsButton` lacks `destructive`, `contacts/[id].tsx` flattens hierarchy across 3 identical buttons, and header vs. scroll pills compete on `chats.tsx`. |
| **Card Design** | `GlassSurface` (`24` radius) and `SettingsCard` (`16` radius). | **Overused.** Same card wrapper applies to banners, status rails, lists, and empty states without content-type distinction. |
| **Component Consistency** | Strong local design modules (`SettingsList.tsx`, `CallParts.tsx`, `LoadingStates.tsx`, `GlassUI.tsx`). | **Split across stages.** Legacy starter artifacts (`screen-placeholder.tsx`, `src/constants/theme.ts`) and un-themed `AuthUI.tsx` create noticeable seams across user journeys. |

---

## E. Priority-Based Recommendations

### P0 — Critical (Address Immediately)
1. **Replace or remove `/chat/info` placeholder (`src/app/chat/info.tsx`):** Remove `<ScreenPlaceholder>` and either render a themed direct-chat info screen matching `groups/info.tsx` or remove the dead route, then delete unused `src/components/screen-placeholder.tsx` and `src/constants/theme.ts`.
2. **Resolve unbacked Account Delete & `@username` UI (`settings/account.tsx`, `ProfileScreen.tsx`, `EditProfileModal.tsx`):** Either wire real backend support for self-service deletion and `@username` storage, or remove those non-functional UI controls so every visible workflow completes honestly.

### P1 — High-Impact Usability & Design System Fixes
3. **Load `Inter` fonts globally (`src/app/_layout.tsx`):** Add `useFonts` for `Inter_400Regular`–`Inter_700Bold` tied to `SplashScreen.hideAsync()`, expand `typography` roles in `tokens.ts`, and migrate screen styles off hardcoded font sizes/weights.
4. **Fix WCAG 2.1 AA contrast & `12px` text floor (`tokens.ts`, `contacts.tsx`, pickers/players):** Darken Light `accentText` (or introduce `accentSoftText` ≥ 4.5:1 on `#E5E1FA`), stop rendering `#2FA86B` / `#22C55E` directly as text on white surfaces, and raise all `10px–11.5px` UI labels to `≥ 12px`.
5. **Enforce `TOUCH = 44` hit targets & declutter `chat/[id].tsx` composer:** Upgrade sub-44pt buttons (`chat/[id].tsx`, `calls.tsx`, `groups/create.tsx`, `StatusComposerModal.tsx`, `StatusViewerModal.tsx`, `SettingsUI.tsx`, `ai/index.tsx`), and streamline the 4-icon composer row in `chat/[id].tsx` for narrow phones.
6. **Add proper error/retry handling in `contacts/add.tsx`:** Replace the silent `catch` fallback with explicit error + retry UI instead of falsely displaying `"No users match your search."`.

### P2 — Medium-Priority Polish & Consistency
7. **Theme the Auth & Onboarding flows (`AuthUI.tsx`, `WelcomeScreen.tsx`, `ForgotPasswordScreen.tsx`, `ResetPasswordScreen.tsx`):** Replace hardcoded `lightColors` with `useTheme()` and replace static mock names (`Sara`, `Ali`, `Ahmed`) on `WelcomeScreen.tsx` with neutral preview labels.
8. **Unify radii, horizontal gutters & button variants (`tokens.ts`, `SettingsUI.tsx`, `contacts/[id].tsx`, `chats.tsx`):** Standardize horizontal screen padding (`16px` or `18px`), add `destructive` to `SettingsButton`, diversify `contacts/[id].tsx` action layout, and remove duplicate `Texalo AI` entry points on `chats.tsx`.
9. **Refine `Glassmorphism` & floating tab bar separation (`GlassUI.tsx`, `(tabs)/_layout.tsx`):** Reduce/remove decorative background blobs and increase floating tab-bar surface separation so scrolled cards do not visually collide behind tab labels.

### P3 — Minor Refinement
10. **Standardize remaining glyphs/icons & auth copy:** Replace raw `'▶'`, `'‹'`, `'✓'`, `'×'` glyphs and inline `Svg` badges with `lucide-react-native` icons, and replace `"Welcome back"` on `LoginScreen.tsx` with specific product copy.

---

## F. Final Design Score

**Final Score: 59 / 100**

### Scoring Breakdown

| Category | Weight | Score | Rationale |
| --- | --- | --- | --- |
| **1. Color Palette & Accessibility Contrast** | 15 | **9** | Five cohesive themes with strong dark-mode/white-mode text contrast (`4.83:1`–`10.17:1`), reduced by Light `accentText` on `accentSoft` (**3.81:1**), online text on white (**2.28:1–3.03:1**), and un-themed Auth screens. |
| **2. Typography & Readability** | 15 | **7** | `Inter` scale exists in `tokens.ts`, but `useFonts` is never invoked, raw decimal font sizes (`10.5`–`15.5`) proliferate outside `typography`, and 16+ rules drop below `12px`. |
| **3. Layout, Spacing & Mobile Usability** | 20 | **12** | Clean keyboard handling and clear tab/chat navigation, reduced by `10/18/20px` gutter drift, crowded 4-button chat composer, tab-bar scroll overlap, and 10+ sub-44pt touch targets. |
| **4. Component Consistency & Design System** | 20 | **12** | Strong dedicated call shell (`CallParts.tsx`), settings rows (`SettingsList.tsx`), and loaders, penalized by dual theme files (`constants/theme.ts` vs `tokens.ts`), fragmented radii (`9`–`32`/`999`), repetitive card wrappers, and missing `SettingsButton` `destructive` variant. |
| **5. States, Errors & Completeness** | 15 | **9** | Good skeleton loading and retry banners on primary tabs, heavily penalized by `/chat/info` `<ScreenPlaceholder>`, unbacked `@username`, non-functional `account.tsx` deletion, and silent `catch` in `contacts/add.tsx`. |
| **6. Visual Polish & Product Originality** | 15 | **10** | Zero fake stats/testimonials, disciplined emoji-free iconography, and strong 1:1/group call UI (`call.zip` adaptation), trimmed by Glassmorphism gradient blobs, layered translucent cards, and static mock names in onboarding. |
| **Total** | **100** | **59** | **Functional multi-screen architecture requiring targeted design-system cleanup, accessibility fixes, and placeholder removal before launch.** |
