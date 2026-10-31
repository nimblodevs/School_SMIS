# School SMIS Design Guidelines

## Appearance modes

- Every new or redesigned page must support **Light**, **Dark**, and **System** appearance modes.
- System mode follows the operating system's `prefers-color-scheme` setting and updates when that setting changes.
- Preserve the user's selected appearance across reloads and navigation.
- Use the shared theme tokens from `src/index.css` (`bg-page`, `bg-surface`, `bg-soft`, `text-ink`, `text-deep`, `text-muted`, `border-line`, and related tokens) for page surfaces, text, and borders. Avoid fixed light-only colors such as `bg-white` and hard-coded hex colors for content surfaces.
- Check text, controls, icons, focus indicators, dialogs, tables, empty states, and validation feedback for sufficient contrast in both light and dark modes.
- Keep branded accent colors legible in both modes; do not assume the light-mode accent or surface color works on a dark background.
- Use the shared appearance control and theme provider rather than adding page-specific theme state or selectors.
