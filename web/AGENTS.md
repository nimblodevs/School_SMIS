# Web app agent guide

This file defines the working conventions for the frontend in this repository. Follow these rules when making changes in this folder.

## Project overview

This folder contains the School SMIS web application. It is built with:
- React 19
- Vite
- React Router
- Tailwind CSS
- TanStack Query for data fetching
- Zustand for client state
- React Hook Form + Zod for forms
- Axios + Sonner + Lucide React

The app includes public pages, auth flows, onboarding, dashboard, school/profile pages, directory views, user/student modules, library, and co-curricular management (`/cocurricular`, `/cocurricular/patron`, `/cocurricular/reports`, `/cocurricular/:activityId` with role and `COCURRICULAR` staff-module gating).

## Important files

- `src/App.jsx` — route composition and protected route guards
- `src/main.jsx` — application bootstrap and providers
- `src/pages/**` — top-level pages such as landing, dashboard, and not-found
- `src/feature/**` — feature-oriented page and form logic
- `src/components/**` — reusable UI and layout components
- `src/lib/**` — auth/session helpers, query utilities, and app-specific logic
- `src/schemas/**` — form and API validation schemas
- `src/utils/**` — helpers and shared utilities
- `src/index.css` — global styles and design tokens

## Working conventions

- Keep the UI aligned with the design direction in `WEB_DESIGN.md` and `WEB_APP_UI_DESIGN.md`.
- Do not invent routes, modules, permissions, or data that are not supported by the API or the approved product flow.
- Favor the existing layout, naming, and component patterns instead of introducing a new design system.
- Reuse app-level patterns such as auth gating, query error handling, and toast notifications rather than creating one-off approaches.
- Ensure any new page or feature remains responsive, accessible, and consistent with the application shell.

## Development commands

From this directory:
- `npm install`
- `npm run dev` — start the Vite development server
- `npm run build` — production build
- `npm run lint` — ESLint validation
- `npm run preview` — preview the production build

## Safety rules

- Do not add dead navigation links, fake metrics, or unsupported product claims.
- Do not create feature screens for modules that are not actually implemented or approved.
- Keep UI copy factual and aligned with real backend capabilities.
- Preserve existing route access rules and auth behavior.
- Prefer small, reviewable UI changes over major rewrites.

## Data and state patterns

- Use TanStack Query for server data and keep fetch logic centralized where appropriate.
- Use Zustand for app/session state that is not server-backed.
- Keep form validation near the relevant schema and use the repo’s existing Zod pattern.
- Surface failures through existing toast/query-error patterns rather than duplicating ad hoc banners.

## Styling and UX expectations

- Use the existing design tokens and spacing patterns rather than hard-coded colors scattered across components.
- Maintain accessible contrast and semantic structure.
- Keep page layouts consistent with the app shell: sidebar, header, content grid, and clear visual hierarchy.
- Preserve mobile and desktop responsiveness; avoid layout shifts or hidden overflow that breaks usability.

## Review checklist before finishing

- The change matches the approved product flow and route structure.
- Styling is consistent with the design system and app shell.
- Permissions and auth gating still make sense.
- Forms use the existing validation patterns correctly.
- `npm run lint` and `npm run build` pass for the web app.
- No unrelated UI churn or speculative features are included.

## Notes for AI agents

When editing this folder:
- Read the relevant page or feature files before making UI changes.
- Respect the existing component hierarchy and keep changes local to the relevant feature if possible.
- Prefer reuse over duplication.
- If a feature depends on an API contract, verify the backend route and response shape before wiring it into the frontend.
