# Web Frontend Design

This document consolidates the frontend design guidance for the School SMIS web app and reflects the current implementation in the codebase.

## 1. Product and implementation baseline

School SMIS is a multi-school school management platform. The frontend is built with React 19, Vite, React Router, Tailwind CSS, TanStack Query, Zustand, React Hook Form, Zod, Axios, Sonner, and Lucide React.

The app currently includes:

- public landing page
- login, OTP verification, password reset, and account recovery flows
- school onboarding
- authenticated overview dashboard
- school profile and directory views
- user profile and user directory views
- admissions and academic-related screens
- student and transport management screens
- audit log and not-found states

Only expose experiences that are implemented or explicitly approved. Do not invent modules, metrics, permissions, or data that the API does not support.

## 2. Appearance and theme system

All pages must support Light, Dark, and System appearance modes.

Guidelines:

- System mode follows `prefers-color-scheme` and updates when the operating system preference changes.
- Preserve the user-selected appearance across reloads and navigation.
- Use the shared design tokens from `src/index.css` for surfaces, text, borders, and status colors instead of fixed light-only values.
- Verify contrast for text, controls, icons, dialogs, tables, empty states, and validation feedback in both light and dark modes.
- Keep accent colors legible in dark mode and avoid page-specific theme state that bypasses the shared theme provider.

## 3. Design goals

1. Premium education-SaaS polish without becoming a generic admin template.
2. Clear operational flow for school administrators and staff.
3. Consistent visual language across public pages, auth flows, onboarding, and app screens.
4. Data-first UI: forms, tables, statuses, IDs, and summaries must stay readable.
5. Trust, professionalism, and accessibility by default.
6. Responsive behavior across desktop, tablet, and mobile.

## 4. Visual direction

### Style language

- warm neutral background with crisp white surfaces
- deep ink/navy for headings and high-emphasis text
- indigo/blue for primary actions and links
- teal/emerald for success states
- amber for warnings
- muted red for destructive states
- subtle borders, restrained shadows, and calm spacing

### Suggested design tokens

Use semantic tokens and centralize values instead of hard-coded colors.

- Primary: `#4F46E5`
- Primary hover: `#4338CA`
- Ink: `#172033`
- Secondary text: `#667085`
- Page background: `#F7F8FC`
- Surface: `#FFFFFF`
- Border: `#E6E8EF`
- Success: `#168568`
- Warning: `#B7791F`
- Danger: `#D14343`
- Info: `#2563EB`
- Small radius: `8px`
- Medium radius: `12px`
- Large radius: `18px`
- Control height: `40px–44px`

## 5. Typography and spacing

### Typography

- use a clean sans-serif stack such as Inter or the project default
- page title: 28–32px desktop, 24–28px mobile
- section title: 18–20px
- body text: 14–16px with comfortable line-height
- form labels and headers: 12–13px semibold
- KPI numbers: 28–36px, bold, supported by secondary labels

### Layout rhythm

- use a 4px spacing scale with common steps at 8, 12, 16, 20, 24, 32, and 40px
- desktop content padding: 28–36px; tablet: 20–24px; mobile: 16px
- align titles, actions, filters, and content edges consistently
- prefer whitespace and hierarchy over heavy borders

## 6. Application shell

### Desktop shell

- left sidebar around 248px wide with a subtle right border
- main content area with a restrained page background
- top header with page context, active school/branch state, and user menu when relevant
- page title, supporting text, and primary action aligned consistently

### mobile shell

- convert the persistent sidebar to an accessible drawer
- keep controls reachable and avoid horizontal overflow
- stack title and action areas when width is constrained
- use card layouts or intentional horizontal scrolling for data tables

### Navigation rules

Organize navigation around real product routes and permissions:

- overview
- school profile and editing (when allowed)
- school directory (only for permitted roles)
- user profile
- account/security actions already implemented

Do not add dead navigation links for future modules unless they are clearly marked as planned and inactive.

## 7. Page guidance

### Public landing page

The landing page should explain the value of School SMIS clearly and route users to sign in or begin onboarding.

Recommended structure:

1. brand + navigation
2. hero section with a strong headline and primary CTA
3. product preview or realistic dashboard mock
4. 3–4 value-prop cards grounded in supported features
5. how-it-works section aligned to the actual onboarding workflow
6. trust/security section with factual language only
7. footer for brand, support, and legal links

### Auth screens

Auth flows should feel secure and polished. Keep forms simple, message states clear, and validation consistent with the backend API contract.

### Onboarding

The onboarding flow should guide school setup in a structured, confident way. Use clear validation messaging and keep the design aligned with the actual backend tenant/onboarding routes.

### Dashboard and operational screens

Operational pages should emphasize:

- clean summary cards
- readable tables and filter bars
- clear status chips and action buttons
- consistent detail/edit patterns
- focus management and validation messaging

## 8. Architecture and implementation patterns

### Frontend structure

- `src/App.jsx` defines the application routes and route guards
- `src/pages/` holds top-level screens
- `src/feature/` contains feature-specific pages and forms
- `src/components/` holds reusable UI and layout primitives
- `src/lib/` contains auth/session logic, queries, and app helpers
- `src/schemas/` contains validation schemas
- `src/utils/` holds shared helper functions
- `src/index.css` contains global styles and token definitions

### State and data patterns

- use TanStack Query for server state
- use Zustand for app/session state when appropriate
- keep form validation aligned with existing Zod schemas
- surface API issues through the shared toast/query error pattern instead of ad hoc banners

## 9. Quality gates

Before shipping frontend changes, verify:

- page structure matches the design system and app shell
- route guards and auth behavior still match the product flow
- layout works across mobile, tablet, and desktop
- contrast, focus states, and semantic HTML remain accessible
- no unsupported claims, fake metrics, or dead links are introduced
- `npm run lint` and `npm run build` pass

## 10. Design source note

This file consolidates the existing frontend design material and keeps the web app aligned with the current codebase and API capabilities.
