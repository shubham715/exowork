# Project instructions

## UI standards

Use the existing EXOWORK visual system for all UI work. Read `../documents/EXOWORK-UI-Style-Guide.md` before changing layouts or components.

- Shared tokens: `resources/js/design-tokens.css`.
- Shared authenticated workspace foundation: `resources/js/workspace-standards.css`, imported last in `resources/js/main.jsx`. Make common visual changes here so existing pages benefit together.
- Use `PageHead` from `resources/js/components/UI.jsx` or `WorkspaceHeader` from `resources/js/components/WorkspaceUI.jsx` for exactly one page heading. Do not add a second page title, custom heading typography, or redundant workspace eyebrow.
- Reuse `WorkspaceAction`, `WorkspaceStats`, and `WorkspaceBreadcrumb`. Existing `.btn.primary`, `.btn.ghost`, `.status`, and `.employer-list-filters` follow the shared foundation.
- Primary actions and selected controls use the primary blue token; secondary actions use soft blue. Green communicates success or an explicit WhatsApp send action. Rejection and failure use red; pending states use amber. Do not give rejected and shortlisted records the same treatment.
- Use Lucide icons with visible action labels. Prefer one primary task per action group. Do not replace labels with unexplained icons.
- The workspace shell owns page width and gutters. List and detail pages fill that container. Do not add page-level `max-width` caps or auto-centered margins; constrain only intentional reading/form sections within it.
- Page CSS owns layout and task-specific presentation, not independent copies of typography, button palettes, or shared controls. Fix the shared component or token when a change applies across screens.
- Preserve real statuses, permission checks, workflows, loading, empty states, keyboard focus, and disabled states. Never invent production data to improve a screen.
- Inspect the requested page and related list/detail pages at desktop and mobile widths. Use clearly identified synthetic fixtures when authentication prevents local browser verification, and state that limitation.
- Run the production build and existing relevant frontend tests after shared UI changes. Check for CSS conflicts using the final production stylesheet, not only isolated component styles.

These instructions apply to new pages and edits to existing pages; users should not need to restate the visual standard for each route.

## English and Hindi

- Keep the same images, screenshots, logos and banner artwork in both languages, including artwork that contains English text. Localize the surrounding interface copy and image descriptions.

- Write all new interface copy in English and Hindi as part of the same change. In React, call `useTranslation()` from `resources/js/i18n/LocaleProvider.jsx`, use `t('English text')` at the point of display and add the matching Hindi entry to `resources/js/i18n/hi.json`. Cover headings, labels, accessibility names, errors, empty states and notifications.
- Translate complete messages with named placeholders, such as `t('Step {current} of {total}', {current, total})`. Use the hook’s `intlLocale` with `Intl` for display formatting. Use stable field names, codes and values in requests, storage and comparisons. Render names and free-text records as entered unless the product explicitly supports localized variants.
- Use Laravel translation helpers for new server-generated user-facing messages, and supply both languages. Prefer translation keys for validation attributes and keep machine-readable response codes stable.
- Verify new or changed workflows in both languages at desktop and mobile widths, including validation and changing languages with values entered in a form.
