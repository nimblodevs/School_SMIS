# School SMIS — Web Design System & UI Direction

> **Design brief:** Create a polished, Dribbble-quality SaaS interface while preserving existing product flows, React architecture, route structure, permissions, and API behavior. This document is the source of truth for future UI work.

## 1. Product context

School SMIS is a multi-school School Management Information System. The current frontend uses React 19, Vite, React Router, Tailwind CSS 4, TanStack Query, Zustand, React Hook Form, Zod, Axios, Lucide React, and Sonner.

Existing frontend routes and flows include:
- Public landing page.
- Login, email OTP verification, resend OTP, forgot/reset/change password.
- School onboarding.
- Authenticated overview dashboard.
- School profile view and editing.
- School directory for permitted users.
- User profile and not-found states.

The API supports school onboarding and tenant administration, authentication, school/profile settings, user provisioning, academic records, finance, and HR. **Only design or expose features that are actually implemented or explicitly approved.** Do not invent functional modules, metrics, permissions, or API data.

## 2. Design goals

1. **Dribbble-level polish:** confident typography, intentional composition, generous whitespace, restrained color, refined surfaces, and consistent spacing.
2. **Operational clarity:** administrators should understand what needs attention and complete common tasks quickly.
3. **One coherent product:** public pages, authentication, onboarding, dashboard, directory, and profile pages share the same design language.
4. **Data-first UI:** tables, forms, school identity details, statuses, and dashboard summaries remain readable.
5. **Trust and professionalism:** dependable, secure-feeling interface for school operations.
6. **Responsive by design:** desktop, tablet, and mobile are all first-class.
7. **Accessible by default:** keyboard support, visible focus, semantic structure, contrast, and reduced-motion support.

## 3. Creative direction — Modern Education Operations

Build a calm, premium education SaaS experience—not a generic admin template and not a playful school-kids website.

### Visual character
- Bright, warm-neutral canvas with crisp white surfaces.
- Deep ink/navy for primary text and navigation.
- Confident indigo/blue for primary actions.
- Teal or emerald reserved for positive status and success.
- Soft amber for warnings and muted red for destructive/error states.
- Subtle borders and restrained shadows; avoid excessive glassmorphism, gradients, and glowing effects.
- Small, intentional color accents in charts and status indicators.
- Use school-related photography or illustration mainly on the public landing page. Avoid decorative stock-photo banners on operational screens.

### Suggested design tokens

Treat these as starting values. Define them centrally as CSS variables and Tailwind theme tokens. Adjust where necessary for accessibility and consistency.

| Token | Suggested value | Usage |
|---|---|---|
| Primary | #4F46E5 | Primary buttons, selected navigation, links |
| Primary hover | #4338CA | Hover/pressed primary actions |
| Ink | #172033 | Headings and high-emphasis text |
| Secondary text | #667085 | Supporting text and metadata |
| Page background | #F7F8FC | App canvas |
| Surface | #FFFFFF | Cards, forms, menus, dialogs |
| Border | #E6E8EF | Dividers, inputs, card outlines |
| Success | #168568 | Completed/healthy states |
| Warning | #B7791F | Attention-needed states |
| Danger | #D14343 | Errors and destructive actions |
| Info | #2563EB | Informational status |
| Small radius | 8px | Inputs and compact controls |
| Medium radius | 12px | Cards and popovers |
| Large radius | 18px | Feature cards and hero panels |
| Control height | 40–44px | Inputs and standard buttons |

Use semantic tokens such as --color-success rather than scattering hard-coded colors across components. Verify foreground/background combinations for WCAG AA contrast.

## 4. Typography and spacing

### Typography
- Use Inter or the project's existing sans-serif if already configured. Avoid adding a font dependency without a clear reason.
- Page title: 28–32px desktop, 24–28px mobile; weight 650–750.
- Section title: 18–20px; weight 600–700.
- Body: 14–16px with comfortable line-height.
- Form labels and table headers: 12–13px, medium/semibold.
- KPI numbers: 28–36px, bold, with supporting labels kept visually secondary.
- Use tabular numerals for money, counts, and dates where appropriate.
- Avoid uppercase styling for long labels or body copy.

### Layout rhythm
- Use a consistent 4px spacing scale, with common steps at 8, 12, 16, 20, 24, 32, and 40px.
- Desktop content padding: 28–36px; tablet: 20–24px; mobile: 16px.
- Keep content widths intentional. Forms should not stretch across the full desktop viewport.
- Use whitespace to establish hierarchy instead of borders around every element.
- Align page titles, actions, filters, and content edges consistently.

## 5. Application shell

The authenticated experience should use one stable application shell.

### Desktop
- Left sidebar: approximately 248px wide, with a subtle right border and white or lightly tinted surface.
- Main workspace: flexible width with a restrained page background.
- Top header: approximately 64–72px high; include breadcrumbs or page context, global actions only when supported, and the signed-in user's menu.
- Main content: page heading and supporting description, right-aligned primary action where relevant, then page content.
- Keep the sidebar fixed or sticky only if the existing layout supports it without scroll bugs.
- Sidebar should scroll independently only when necessary.

### Navigation
Organize navigation around existing routes and permissions:
- Overview
- School profile/view and edit, where permitted
- School Directory, only for roles allowed to access it
- User Profile
- Account/security actions already implemented

Do not add dead navigation links for modules that are not implemented. If future modules are mentioned in a roadmap, label them as planned and keep them out of active navigation.

### Navigation states
- Active item: lightly tinted primary background, primary icon/text, restrained active marker.
- Hover: subtle surface change without layout shift.
- Collapsed/mobile navigation: preserve accessible labels and provide a clear drawer dismissal.
- Icon-only controls must have accessible names.

### Mobile
- Replace the persistent desktop sidebar with an accessible drawer or compact navigation.
- Keep page actions reachable and prevent horizontal scrolling.
- Stack page title and actions when width is limited.
- Use deliberate table overflow or a mobile card layout; never silently clip important fields.

## 6. Page-by-page design specification

### 6.1 Public landing page (/)

**Goal:** Explain the value of School SMIS quickly and guide users to sign in or begin school onboarding.

Recommended structure:
1. **Navigation:** brand mark and “School SMIS”, concise section links if those sections exist, plus “Sign in” and “Register school” actions.
2. **Hero:** strong headline, one-sentence explanation, primary onboarding CTA, secondary sign-in CTA.
3. **Product preview:** realistic dashboard preview made from actual product UI or clearly controlled mock data. Never present fabricated metrics as live production data.
4. **Benefits:** 3–4 concise cards around centralized records, streamlined administration, secure school-specific access, and actionable reporting—only claim supported capabilities.
5. **How it works:** onboarding steps that match the actual workflow.
6. **Trust/security section:** factual language only; no unverified certifications or guarantees.
7. **Footer:** brand, configured contact/support links, and legal links if available.

Design notes:
- Make the first viewport distinctive, with a strong headline and one focal product visual.
- Use a restrained light background, one soft accent area, and a few purposeful decorative shapes.
- Avoid giant gradients, repeated generic icon grids, fake customer logos, fake testimonials, and unsupported statistics.
- Route CTAs to real routes such as /auth/login and /onboarding.

### 6.2 Authentication pages

Routes include /auth/login, /auth/forgot-password, /auth/verify-otp, /auth/verify-login-otp, /auth/reset-password, /auth/change-password, and /auth/resend-otp.

**Visual layout**
- Center a compact authentication panel on a calm background; target width 420–480px.
- Use the brand mark, clear page title, brief explanatory sentence, and focused form.
- On large screens, an optional side panel may show a simple education-themed illustration or product value statement, but the form remains the priority.
- Keep labels visible above inputs. Use appropriate input types and autocomplete attributes.
- Primary action spans the form width; secondary links remain easy to find.

**Interaction and states**
- Provide idle, focused, invalid, submitting, success, and server-error states.
- OTP entry should support keyboard input, paste, clear focus indication, and accessible labeling. Avoid trapping users in separate character boxes.
- Show the destination email in a privacy-conscious, partially masked form when appropriate.
- Resend OTP must reflect the actual cooldown/availability state.
- Password visibility toggle must be keyboard accessible and announce its state.
- Place specific password errors near the relevant field.
- Prevent duplicate submissions while requests are pending.
- Do not reveal whether an arbitrary email exists unless the current authentication flow explicitly permits it.
- Preserve the current secure cookie-based authentication behavior; do not move tokens into unsafe browser storage.

### 6.3 School onboarding (/onboarding)

**Goal:** Make school registration feel guided, clear, and trustworthy.

- Use a page heading, short introduction, and a progress indicator only if the current flow is multi-step.
- Group fields into logical sections such as school identity, contact information, and institutional details, matching the actual schema and form.
- Use two columns for related fields on wide screens and one column on mobile.
- Keep labels, helper text, required markers, and validation messages consistent.
- Use a sticky footer action bar only if it does not obscure fields or mobile keyboards.
- Provide a clear success state and next step after onboarding.
- If school code or slug is generated, explain the behavior accurately.
- Preserve current validation, field names, API requests, and onboarding rules.

### 6.4 Overview dashboard (/overview)

**Goal:** Provide a useful at-a-glance summary without overwhelming the user.

Recommended hierarchy:
1. Page title and contextual greeting, if user data supports it.
2. Primary shortcuts for actions the signed-in role can actually perform.
3. Summary cards using real API data already available.
4. A focused activity, setup, or information panel only when real data exists.
5. Helpful empty states for new schools or accounts with little data.

**KPI cards**
- Use 3–4 cards per row on large screens, 2 on tablets, and 1–2 on narrow mobile screens.
- Each card includes a concise label, prominent value, optional comparison only when calculated from valid data, and a small icon.
- Never invent student counts, attendance rates, fee balances, or growth percentages.
- Avoid a different saturated color for every card.

**Charts**
- Add charts only when data and user tasks justify them.
- Give charts clear titles, units, legends, and useful empty states.
- Provide a text summary or accessible table alternative for important chart information.
- Avoid decorative charts that imply analytics the API does not provide.

**Loading and empty states**
- Use skeletons matching final component geometry.
- Distinguish “no records yet” from loading, permission denial, and request failure.
- Explain the next available action in empty states and include a relevant CTA when permitted.

### 6.5 School directory (/school/directory)

**Goal:** Help authorized users find and inspect schools efficiently.

- Heading and description at the top, with a primary action only if the current flow permits it.
- Search and filters in a clear toolbar; allow controls to wrap on smaller screens.
- Use a readable desktop table with clear column alignment, compact status badges, and row actions.
- Make school names and identifiers prominent; secondary contact details should not compete.
- Provide sorting, pagination, and result counts only where supported by the implementation/API.
- Use a labeled menu or explicit buttons for row actions, not unexplained icon-only controls.
- Include loading, no-results, error, and permission states.
- Preserve role-based access. Visual controls are not a security boundary; authorization must remain enforced by the app and API.

### 6.6 School profile view and edit (/school/view, /school/profile)

**View mode**
- Present a clear school identity header with school name, code, status if available, and permitted edit action.
- Group information into readable sections/cards: identity, contact details, and institutional statements supported by the schema.
- Keep labels and values consistent; long vision/mission statements need comfortable line length.
- Show missing optional information as a calm “Not provided” state.

**Edit mode**
- Keep the page title and editing context explicit.
- Use sectioned forms with aligned labels and predictable spacing.
- Keep Save and Cancel actions visible without competing with the form.
- Warn before discarding meaningful unsaved changes.
- Show field-level validation and a clear save result.
- Preserve field names, schema constraints, and API behavior.

### 6.7 User profile (/profile)

- Use a simple profile header with initials/avatar fallback, display name, role, and school association when available.
- Separate editable profile fields from account/security actions.
- Keep password changes in the existing dedicated flow.
- Do not expose internal IDs, tokens, or sensitive authentication metadata as ordinary profile content.

### 6.8 Not-found and error states

- Keep the page visually consistent with the app shell.
- Provide a clear explanation and one primary recovery action, such as returning to Overview.
- Never show raw stack traces, database errors, or internal API details.
- For network failures, explain that the request could not be completed and offer retry when safe.

## 7. Component design rules

Build on existing components and patterns before introducing new abstractions.

### Buttons
- Primary: filled primary color, reserved for the most important action.
- Secondary: neutral surface with border.
- Tertiary/ghost: low visual weight.
- Destructive: danger styling, with confirmation for irreversible operations.
- Keep height, padding, icon spacing, focus ring, disabled state, and loading indicator consistent.
- Prefer specific labels such as “Save changes” or “Send code” over vague labels such as “Proceed”.

### Inputs and forms
- Visible label above every input.
- Consistent height and border radius.
- Clear focus ring and invalid border/message.
- Helper text should explain format or purpose rather than repeat the label.
- Indicate required fields consistently.
- Never use placeholder text as the only label.
- Use the existing React Hook Form and Zod patterns.

### Cards
- Use cards to group related information, not to wrap every element.
- Prefer subtle borders and restrained shadows.
- Keep card padding and heading placement consistent.
- Avoid nested cards unless hierarchy requires them.

### Tables
- Align numeric values consistently.
- Use a comfortable row height, approximately 52–60px depending on density.
- Distinguish column headers from body rows.
- Provide a responsive strategy for smaller screens.
- Convey status through text as well as color.
- Include keyboard-accessible actions and descriptive empty states.

### Status badges
Use semantic variants such as success, warning, danger, info, and neutral. Keep colors muted and readable. Never rely on color alone to communicate status.

### Dialogs, menus, and toasts
- Dialogs need clear titles, concise descriptions, and predictable action order.
- Destructive confirmations should state what will happen.
- Menus must support keyboard navigation and dismissal.
- Use the existing Sonner toast system consistently; avoid duplicate messages for the same event.

### Icons
- Use Lucide React, already installed.
- Keep icons consistent in stroke weight and size.
- Use icons to reinforce meaning, not replace labels for important actions.
- Avoid mixing emoji, unrelated icon packs, and custom SVG styles.

## 8. Motion and micro-interactions

- Short hover/focus transitions: approximately 120–180ms.
- Dialogs and drawers: approximately 160–220ms.
- Use subtle fade/translate transitions for meaningful state changes.
- Avoid animating large dashboard areas on every render.
- Do not animate layout in ways that cause content to jump.
- Respect prefers-reduced-motion: reduce.
- Prefer CSS transitions for simple effects; do not add a motion library solely for decoration.

## 9. Responsive behavior

Test at minimum:
- Small mobile: 320–375px.
- Large mobile: 390–430px.
- Tablet: 768px.
- Laptop: 1024–1280px.
- Desktop: 1440px and wider.

Requirements:
- No unintended horizontal page scrolling.
- Inputs and buttons remain touch-friendly.
- Tables use overflow or a deliberate compact layout.
- Dialogs fit within viewport height and scroll internally when needed.
- Drawers have clear dismissal and do not obscure essential actions unexpectedly.
- Long school names, emails, and identifiers wrap or truncate safely with access to the full value.
- Mobile forms remain usable with the on-screen keyboard open.

## 10. Accessibility and content

- Use semantic landmarks: header, nav, main, footer.
- Maintain a logical heading hierarchy.
- Ensure keyboard navigation and visible focus.
- Label every input and associate errors with the relevant field.
- Announce important asynchronous feedback with suitable live regions.
- Give icon-only controls accessible names.
- Never use color alone to indicate errors or status.
- Maintain WCAG AA contrast for text and essential controls.
- Use plain language and consistent terminology.
- Format dates, phone numbers, and currency according to configured locale/business rules; do not hard-code assumptions that conflict with school settings.

## 11. Frontend implementation constraints

Preserve the existing stack and architecture:
- React 19 + Vite.
- React Router DOM.
- Tailwind CSS 4 and the current CSS entry point.
- TanStack Query for server state where already used.
- Zustand and existing auth hooks/stores for client/auth state.
- React Hook Form + Zod for forms.
- Axios and the existing API client configuration.
- Lucide React for icons.
- Sonner for notifications.

Implementation rules:
1. Inspect the existing page/component and its data flow before changing it.
2. Reuse existing layout, form, button, and utility components where practical.
3. Preserve business logic, API contracts, route guards, role checks, and tenant protections.
4. Do not replace real API data with hard-coded demo data.
5. Do not change endpoint paths, payload fields, authentication behavior, or validation rules in a visual-only task.
6. Keep loading, success, empty, validation, unauthorized, and error states in scope.
7. Avoid unnecessary dependencies and broad rewrites.
8. Use semantic design tokens instead of repeated arbitrary values.
9. Keep components readable; avoid abstractions for one-off elements without a clear benefit.
10. Run npm run lint and npm run build from the web directory after changes.

## 12. Performance requirements

- Use React.lazy and Suspense for suitable route-level chunks, with a useful loading fallback.
- Do not lazy-load tiny shared elements when overhead outweighs the benefit.
- Avoid large above-the-fold image assets when smaller optimized assets will work.
- Set image dimensions/aspect ratios to prevent layout shift.
- Avoid unnecessary state updates and rerenders on data-heavy pages.
- Do not add large animation/chart packages unless genuinely needed.
- Preserve functional navigation and provide accessible loading feedback during route transitions where appropriate.

## 13. Dribbble-quality acceptance checklist

A page is ready when:
- [ ] The first viewport has a clear focal point and strong visual hierarchy.
- [ ] Spacing, typography, radii, colors, and icons are consistent with the product.
- [ ] The primary action is obvious without hiding secondary actions.
- [ ] Real data, permissions, and product behavior are preserved.
- [ ] Loading, empty, error, validation, and success states are designed.
- [ ] Desktop, tablet, and mobile layouts are checked.
- [ ] Keyboard navigation, focus visibility, labels, and contrast are checked.
- [ ] No dead links, fake statistics, fake testimonials, or unsupported product claims are introduced.
- [ ] No console errors or React warnings are introduced.
- [ ] npm run lint and npm run build pass.

## 14. Recommended implementation order

1. Design foundation: tokens, typography, shared controls, focus styles, and page background.
2. Application shell: sidebar, header, content container, responsive navigation.
3. Overview dashboard: layout, actual-data KPI treatment, loading/empty/error states.
4. School directory: toolbar, table, responsive behavior, access-aware actions.
5. School profile view/edit: section hierarchy, form consistency, validation feedback.
6. Authentication: login, OTP, password recovery/reset/change.
7. School onboarding: form grouping, progress feedback, responsive layout.
8. Public landing page: hero, product preview, benefits, CTA, footer.
9. User profile and error states: final consistency pass.
10. Quality pass: accessibility, responsive testing, lint, build, and visual review.

For every phase, review the current implementation first and make small, verifiable changes. The objective is a cohesive, production-ready interface—not a visual redesign that breaks working school operations.
