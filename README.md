# SFCL Admin Dashboard

An internal administration dashboard for SohCahToa Finance (SFCL). The project provides the sign-in and password recovery screens, plus an admin dashboard interface for reviewing summary metrics, transaction activity, and items needing attention.

> **Prototype status:** Authentication and dashboard content currently use local demo behavior and sample data. This repository does not yet connect these screens to a production authentication service or admin data API.

## Features

- **Admin sign-in:** Work email and password form with client-side validation.
- **Password recovery flow:** Request a reset code, confirm an email code, set a new password, and view a success screen.
- **Dashboard overview:** Summary cards, a seven-day transaction volume chart, recent transactions, and a needs-attention panel.
- **Profile menu:** Opens from the user control in the dashboard header.
- **Responsive UI:** Shared sidebar, header, authentication layout, and reusable form controls.

The sign-in and password reset submissions currently simulate success in the browser. Dashboard metrics, chart values, needs-attention items, and recent transactions are sample data.

## Tech stack

- [Next.js 16](https://nextjs.org/) App Router
- [React 19](https://react.dev/) and TypeScript
- [Tailwind CSS 4](https://tailwindcss.com/)
- [React Hook Form](https://react-hook-form.com/) and [Zod](https://zod.dev/) for form handling and validation
- [Recharts](https://recharts.org/) for the transaction volume chart
- Iconsax and [Lucide](https://lucide.dev/) icons

## Run locally

Install dependencies and start the development server:

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). The root route redirects to `/login`.

## Available scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Next.js development server. |
| `npm run build` | Create a production build. |
| `npm run start` | Run the production build locally. |
| `npm run lint` | Run ESLint. |

## Main routes

| Route | Screen |
| --- | --- |
| `/login` | Admin sign-in |
| `/forgot-password` | Request a password reset code |
| `/forgot-password/verify` | Confirm the email code |
| `/forgot-password/new-password` | Set a new password |
| `/forgot-password/success` | Password update confirmation |
| `/dashboard` | Admin dashboard overview |

## Project structure

```text
src/
├── app/
│   ├── (auth)/                 # Sign-in and password recovery routes
│   ├── dashboard/              # Protected dashboard route and layout
│   ├── globals.css             # Design tokens, global styles, animations
│   └── layout.tsx              # Root application layout
├── components/ui/              # Shared buttons, cards, inputs, and controls
├── features/
│   ├── auth/                   # Authentication screens, schema, and helpers
│   └── dashboard/              # Dashboard components and sample transactions
├── assets/fonts/               # Local display font files
└── lib/                        # Shared utilities and session helpers
public/                         # Logos, icons, and other static assets
```

## Contributing

Read [CONTRIBUTING.md](CONTRIBUTING.md) for the branch workflow, commit format, and code conventions. The documented flow uses `dev` as the integration branch, task-specific branches for changes, and `main` for production-ready code.
