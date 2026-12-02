# UI components and story editor

TypeScript was already configured in `tsconfig.json`. Shared UI primitives now live in `components/ui`; application-specific components remain in `components`. Styles live in `app/globals.css`. `components.json` defines these paths so future shadcn CLI additions resolve imports consistently; the shared folder keeps reusable primitives separate from campaign logic.

Tailwind v4 uses `@tailwindcss/postcss` in `postcss.config.mjs`. Its theme and utilities are loaded without Preflight so existing site forms and layouts retain their styles. New shadcn-compatible tokens map to the existing site palette. No project reinitialization is required. After `npm ci`, use `npx shadcn@latest add <component>` for additional primitives, reviewing changes to existing files before accepting replacements.

`components/ui/rich-text-editor.tsx` adapts the Hirael MIT editor. `StoryEditor` handles existing plain-text drafts and supplies translations from `lib/dict/editor.ts`. Formatting is stored as sanitized HTML; only HTTPS links and the four text alignments are allowed. The compact toolbar exposes additional formatting under More. Link inputs use non-form containers to avoid nesting forms inside campaign creation. No image assets are required.
