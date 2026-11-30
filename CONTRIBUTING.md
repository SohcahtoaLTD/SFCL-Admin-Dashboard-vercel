# Engineering Contribution Guide

This guide defines contribution and code quality standards for the SFCL frontend repository.

Follow these rules to keep the codebase clean, secure, and easy to maintain.

---

## 1. Before You Start

Always inspect the codebase before you write code.

1. Search for existing components, hooks, utilities, and types before you create new ones.
2. Follow established patterns from similar features.
3. Keep changes focused on your task. Do not make unrelated changes.
4. Do not install new dependencies unless existing libraries cannot meet the requirement.

### Source-of-Truth Priority

When requirements conflict, use this order of priority:

1. Explicit task requirements.
2. Approved Figma design specifications.
3. Design system primitives and tokens.
4. Existing repository architecture.
5. General frontend best practices.

---

## 2. Branching Strategy

This repository uses a feature-branch workflow.

### Branch Roles

- `main`: Represents production-ready code.
- `dev`: Serves as the primary integration branch.
- Feature branches: Contain scoped, task-specific changes.

### Branch Naming Conventions

Name branches in lowercase kebab-case. Start each branch name with a category prefix:

`<type>/<short-description>`

If you have a Jira ticket identifier, use:

`<type>/<ticket-id>-<short-description>`

#### Supported Branch Types

| Prefix                | Purpose                                  | Example                          |
| --------------------- | ---------------------------------------- | -------------------------------- |
| `feat/` or `feature/` | New user-facing functionality            | `feat/investment-filter-panel`   |
| `fix/`                | Bug fixes                                | `fix/transfer-pin-validation`    |
| `refactor/`           | Code refactoring without behavior change | `refactor/auth-session-recovery` |
| `chore/`              | Maintenance tasks or tool updates        | `chore/update-dependencies`      |
| `docs/`               | Documentation updates                    | `docs/update-readme`             |
| `test/`               | Adding or updating tests                 | `test/transfer-flow-e2e`         |
| `hotfix/`             | Urgent fixes for production issues       | `hotfix/login-cookie-domain`     |

#### Branch Naming Rules

- Use short, descriptive words.
- Do not use spaces or uppercase letters.
- Avoid vague names such as `fix-bugs` or `updates`.
- Do not add developer names to branch names.
- Focus each branch on a single task.

### Branch Creation Workflow

Always create your task branch from an updated `dev` branch.

1. Fetch latest changes from the remote repository:

   ```bash
   git fetch origin
   ```

2. Switch to the `dev` branch:

   ```bash
   git switch dev
   ```

3. Update your local `dev` branch:

   ```bash
   git pull --ff-only origin dev
   ```

4. Create and switch to your task branch:

   ```bash
   git switch -c feat/interbank-transfers
   ```

### Keeping Your Branch Updated

Update your task branch regularly with changes from `dev`.

1. Fetch latest changes from the remote repository:

   ```bash
   git fetch origin
   ```

2. Merge `dev` into your feature branch:

   ```bash
   git merge origin/dev
   ```

   Alternatively, rebase if you maintain clean local commits:

   ```bash
   git rebase origin/dev
   ```

3. Run verification checks to confirm tests pass:

   ```bash
   npm run typecheck
   npm run lint
   npm test
   ```

Never rewrite or force-push history on shared branches.

Use `--force-with-lease` instead of `--force` when pushing an updated local branch.

---

## 3. Commit Message Standards

This repository follows the Conventional Commits specification.

Format each commit message as follows:

`<type>(optional-scope): <short-description>`

### Allowed Commit Types

| Type       | Purpose                               | Example                                           |
| ---------- | ------------------------------------- | ------------------------------------------------- |
| `feat`     | New functionality                     | `feat(accounts): add investment filter panel`     |
| `fix`      | Bug fix                               | `fix(transfers): prevent duplicate submit click`  |
| `refactor` | Restructuring without behavior change | `refactor(auth): simplify session refresh hook`   |
| `docs`     | Documentation changes                 | `docs(contributing): update branch workflow`      |
| `test`     | Adding or updating tests              | `test(transfers): add beneficiary unit tests`     |
| `chore`    | Maintenance and tooling               | `chore(deps): update playwright test runner`      |
| `perf`     | Performance improvements              | `perf(dashboard): optimize transaction rendering` |
| `build`    | Build system or dependency updates    | `build(next): configure image remote patterns`    |
| `ci`       | CI and pipeline updates               | `ci(github): add pull request verification`       |
| `style`    | Formatting without logic changes      | `style(layout): normalize navigation margins`     |
| `revert`   | Reverting previous commits            | `revert: undo previous layout change`             |

### Commit Rules

- Use lowercase for the type and scope.
- Write the description in the imperative mood (for example, "add" instead of "added").
- Do not put a period at the end of the subject line.
- Keep the first line under 72 characters.
- Avoid vague messages such as "wip", "updates", or "fixed stuff".

### Staging Rules

Stage files with care.

1. Inspect the working tree:

   ```bash
   git status
   ```

2. Review pending diffs:

   ```bash
   git diff
   ```

3. Stage only files that belong to the commit:

   ```bash
   git add src/features/transfers/actions/transfers.ts
   ```

4. Verify staged changes:

   ```bash
   git diff --staged
   ```

5. Create the commit:

   ```bash
   git commit -m "feat(transfers): add beneficiary save toggle"
   ```

Do not run `git add .` blindly. Keep unrelated edits out of your commits.

---

## 4. Frontend Architecture and Code Organization

This codebase follows one core architectural principle:

> **Components render. Hooks orchestrate. Services communicate. Pure functions calculate.**

### Responsibility Separation

```text
Component (Presentation)
  └── Hook (Orchestration & State)
        ├── Service / Action (API Communication)
        └── Pure Utility (Calculations & Formatting)
```

### Component Rules

Components focus on presentation and markup.

A component receives data and event handlers through props or feature hooks.

Components may:

- Render user interface elements.
- Display loading, empty, and error states.
- Render forms and buttons.
- Manage simple visual state (such as opening a menu or toggling a disclosure).
- Call action handlers supplied by hooks.
- Pass props to child primitives.

Components must not:

- Call API endpoints directly.
- Build HTTP request payloads.
- Parse or adapt raw API response envelopes.
- Perform financial calculations or data transformations.
- Enforce business logic or authorization checks.
- Store sensitive tokens in local component state.

### Hook Rules

Hooks manage feature behavior and state orchestration.

Hooks coordinate the data and handlers that components need.

Hooks may:

- Manage React state and form state.
- Coordinate TanStack Query queries and mutations.
- Call feature actions to request backend operations.
- Provide loading, error, and success states to components.
- Coordinate multi-step flows and transitions.
- Expose a clean, typed interface to the component.

Hooks must not:

- Render JSX or markup.
- Make direct HTTP calls without using feature actions.
- Combine unrelated workflows into one oversized hook.
- Emit toasts or manipulate browser history inside pure helper hooks.

### Service and Action Rules

Feature action modules (`src/features/<feature>/actions/`) act as services.

They own communication with backend APIs and Next.js Backend-for-Frontend (BFF) routes.

Services may:

- Call internal BFF routes using `authenticatedApiFetch`.
- Call public endpoints using `unauthenticatedApiFetch`.
- Define request and response Data Transfer Objects (DTOs).
- Normalize raw backend response envelopes into typed domain models.
- Map transport errors to `ApiError`.

Services must not:

- Render user interfaces.
- Manage React component state.
- Use React hooks.
- Display toasts or visual feedback.
- Control client-side navigation.

### Pure Utility Rules

Pure functions perform calculations and data transformations.

They live in feature-local `utils.ts` files or shared `src/lib/` utilities.

Pure functions may:

- Format currency amounts (such as Naira formatting).
- Format dates and group transaction items.
- Calculate totals, balances, and interest rates.
- Validate pure input data.

Pure functions must not:

- Modify external state.
- Perform network requests.
- Depend on React hooks or component state.
- Read or write browser storage.

---

## 5. Architectural Code Examples

These examples demonstrate the separation of concerns using actual repository files.

### Pure Utility: `src/features/dashboard/utils.ts`

Pure functions take input values and return formatted results without side effects:

```typescript
export function formatNairaAmount(value: unknown): FormattedNairaAmount | null {
  const normalized =
    typeof value === 'string'
      ? value.trim()
      : typeof value === 'number' && Number.isFinite(value) && value >= 0
        ? value.toFixed(2)
        : null;
  if (!normalized || !/^\d+(?:\.\d{1,2})?$/.test(normalized)) return null;

  const [rawWhole, rawDecimal = ''] = normalized.split('.');
  const whole = rawWhole.replace(/^0+(?=\d)/, '').replace(/\B(?=(\d{3})+(?!\d))/g, ',');

  return {
    whole,
    decimal: rawDecimal.padEnd(2, '0'),
  };
}
```

### Service Action: `src/features/dashboard/actions/wallet.ts`

Actions call the API client and map raw payloads to application types:

```typescript
import { ApiError, authenticatedApiFetch } from '@/lib/api-client';
import type { Wallet } from '../types/wallet';

export async function loadWallet(userId?: string | null): Promise<Wallet> {
  const response = await authenticatedApiFetch('/api/accounts/nuban/accounts/with/balances');
  const payload = (await response.json()) as unknown;
  const dto = extractNubanAccount(payload);

  if (!dto) {
    throw new ApiError({ message: 'Unable to load your account details.' });
  }

  return {
    id: dto.user_account_ref || dto.user_id,
    accountNumber: dto.account_number || '',
    bankName: dto.bank_name,
    availableBalance: dto.available_balance ?? '0',
    ledgerBalance: dto.ledger_balance ?? '0',
  };
}
```

### Feature Hook: `src/features/dashboard/hooks/useWallet.ts`

Hooks manage data fetching, caching, and state transitions:

```typescript
'use client';

import { useQuery } from '@tanstack/react-query';
import { authenticatedQueryKeys } from '@/lib/query-keys';
import { loadWallet } from '../actions/wallet';

export function useUserWallet(userId?: string | null) {
  const query = useQuery({
    queryKey: [...authenticatedQueryKeys.accounts, 'wallet', userId ?? 'current'],
    queryFn: () => loadWallet(userId),
    staleTime: 60_000,
    retry: false,
  });

  return {
    wallet: query.data,
    isLoading: query.isLoading,
    error: query.error,
    refetch: query.refetch,
  };
}
```

### Presentational Component: `src/features/dashboard/components/DashboardSummary.tsx`

Components receive data from hooks and render the interface:

```typescript
'use client';

import { useDashboardSummary } from '../hooks/useDashboardSummary';
import { formatDashboardCardAmount } from '../utils';

export function DashboardSummary({ accountNumber, balance }: DashboardSummaryProps) {
  const {
    isBalanceHidden,
    isAccountNumberCopied,
    toggleBalanceVisibility,
    copyAccountNumber,
  } = useDashboardSummary(accountNumber);

  const formatted = formatDashboardCardAmount(balance);

  return (
    <section aria-label="Account summary">
      <p>TOTAL BALANCE</p>
      <span>₦ {isBalanceHidden ? '••••••' : formatted.whole}</span>
      <button type="button" onClick={toggleBalanceVisibility}>
        {isBalanceHidden ? 'Show' : 'Hide'}
      </button>
      <button type="button" onClick={copyAccountNumber}>
        {isAccountNumberCopied ? 'Copied' : 'Copy'}
      </button>
    </section>
  );
}
```

---

## 6. Next.js Boundaries and Dependency Rules

### Server vs. Client Components

- Keep pages, layouts, and static shells as Server Components by default.
- Add `'use client'` only where interactive state or event handling begins.
- Never pass server credentials or backend tokens to client components.
- Render Client interactive components as children of Server pages.

### Architectural Boundaries in `eslint.config.mjs`

The repository enforces architectural boundaries with `eslint-plugin-boundaries`:

1. Export public feature APIs through `src/features/<feature>/index.ts`.
2. Do not import private internal feature files directly from outside the feature.
3. Features must not import other features directly.
4. Shared layers (`src/components/`, `src/lib/`, `src/hooks/`) must not import from features.

---

## 7. Forms, Validation, and UI Feedback

### Form Architecture

- Use `react-hook-form` with Zod schemas for client validation.
- Use `@hookform/resolvers/zod` to bind schemas to forms.
- Prefer controlled form inputs from `src/components/ui/controlled-input.tsx`.
- Form hooks manage submission logic, loading state, and error handling.

### UI Feedback Guidelines

Follow these feedback conventions:

- **Mutations (POST, PUT, PATCH):** Display toast notifications using Sonner for successful or failed operations.
- **Data Reads (GET):** Do not show success toast notifications for data fetching.
- **Form and Card Notices:** Use inline alert banners (such as `AuthBanner`) for persistent errors or status messages.
- **Field Validation:** Display validation error messages immediately below the relevant input field.

---

## 8. Financial Operations and Retry Policy

Financial operations require strict safety controls:

1. **Never retry financial mutations automatically.** Set `retry: false` for transfers, withdrawals, and payments.
2. Disable submit buttons while requests are pending to prevent duplicate transactions.
3. Do not apply optimistic updates to financial mutations. Wait for authoritative backend confirmation.
4. If a network timeout occurs, do not assume the transaction failed. Show clear status guidance to the user.

---

## 9. Testing Standards

Run automated checks before submitting pull requests.

### Testing Commands

```bash
npm test            # Run unit and integration tests with Vitest
npm run test:watch  # Run Vitest in watch mode
npm run test:e2e    # Run end-to-end tests with Playwright
```

### Testing by Layer

- **Pure Functions:** Write Vitest unit tests for calculations, formatters, and data mappers.
- **Services and Actions:** Test endpoint routing, payload construction, and error normalization.
- **Hooks:** Test state transitions, validation triggers, and loading behavior.
- **Components:** Test accessibility, user interaction, and presentation of loading or error states.
- **Critical Journeys:** Use Playwright to test critical authentication, onboarding, and transfer flows.

---

## 10. Code Review Checklist

Reviewers and authors must verify each pull request against this checklist:

### Architecture

- [ ] Does the component focus strictly on presentation?
- [ ] Is business logic kept inside feature hooks?
- [ ] Are API calls handled exclusively by feature action services?
- [ ] Are calculations and formatters implemented as pure functions?
- [ ] Are features imported through their public `index.ts` file?

### Quality and Security

- [ ] Does `npm run typecheck` pass without errors?
- [ ] Does `npm run lint` pass without errors?
- [ ] Do all automated tests pass?
- [ ] Are sensitive tokens kept in HttpOnly cookies?
- [ ] Are PINs, passwords, and tokens excluded from logging?
- [ ] Are financial operations protected against duplicate submissions?

### User Experience and Accessibility

- [ ] Do interactive elements have accessible names and keyboard controls?
- [ ] Are loading, error, and empty states handled properly?
- [ ] Are layouts responsive across mobile and desktop screens?
- [ ] Do form fields show validation errors adjacent to their inputs?

---

## 11. Security Guidelines

1. Never commit `.env.local` files, API keys, or private certificates.
2. Never expose backend tokens or server secrets in `NEXT_PUBLIC_*` variables.
3. Route authenticated requests through the internal `/api/authenticated/` BFF route.
4. Never log user passwords, PINs, OTP codes, or authentication tokens to the console.
5. If you discover a security vulnerability, report it privately to the repository maintainers.

---

## 12. Deployment Ownership

Deployments are centrally managed by the platform team.

- Merging into `dev` integrates code into the development branch.
- Merging into `dev` does not trigger an automatic production deployment.
- Developers do not deploy directly from local machines.
- Release workflows to staging or production are initiated through approved release processes.
