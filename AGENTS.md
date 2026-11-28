# Coding agent instructions

`.ai/` is the authoritative shared engineering source of truth. Read
[Engineering standards](.ai/engineering-standards.md) and the relevant topic
documents before substantial work. Preserve repository/team conventions over
the documented defaults.

Inspect the requirement, existing code, similar implementations and design-system
patterns before creating new components, hooks, services or abstractions. Do not
invent repository details, commands or installed capabilities.

Plan substantial changes before implementation. Use a scoped, short-lived task
branch rather than implementing directly on `main`; inspect and preserve
existing user work before branch operations. Keep changes focused on the task.

Read the standards relevant to the work:

- [Frontend architecture](.ai/frontend-architecture.md): repository layout,
  dependency boundaries, components, hooks, services, utilities and types.
- [UI and design system](.ai/ui-and-design-system.md): approved Figma, reuse,
  icons, responsive behaviour, accessibility and UX.
- [Accessibility](.ai/accessibility.md): semantics, forms, keyboard behaviour,
  focus, accessible state, custom controls and verification evidence.
- [Forms](.ai/forms.md): controlled fields, hooks, schemas and submission.
- [Testing](.ai/testing.md): targeted unit tests, E2E flows and actual scripts.
- [Security](.ai/security.md): frontend trust boundaries and review checks.
- [Git workflow](.ai/git-workflow.md): branch names, commits and PR scope.
- [Commit workflow](.ai/commit-workflow.md): required procedure for preparing
  and creating commits.
- [README writing](.ai/readme-writing.md): accurate developer documentation.
- [PR readiness](.ai/pr-readiness.md): independent QA/engineering review,
  severity and completion evidence.

Verify with evidence appropriate to the change. Claim a check passed only when
it was performed; report `NOT VERIFIED` for missing evidence. Report independent
reviews separately from self-review. Scale the workflow to the task.

For substantial raster imagery, image-heavy implementation, large image assets,
or explicit image-performance work, read [Image optimization](.ai/image-optimization.md)
before implementation or review. Do not require a full image audit for a tiny
icon change.

## Commit requests

For any request involving preparing, reviewing or creating a Git commit, read
and follow [the commit workflow](.ai/commit-workflow.md): inspect → review →
verify → determine scope → propose → approval → targeted staging → staged review
→ commit → report. Preserve unrelated work, never blindly stage the entire
repository, and treat commit approval and push approval as separate permissions.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
