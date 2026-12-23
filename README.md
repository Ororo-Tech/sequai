# Sequai

**Every deal, moving forward.**

Sequai is a sales workflow app for small businesses. You set up your process
once (quote, booking invoice, payment, receipt), and every sale follows it.
Customers get one link where they accept, negotiate and pay, and you stay in
control of each step.

## What it does

- 🧭 **Workflows** – Build the steps a sale goes through and reuse them. Each
  sale moves through its workflow, with the next step always clear.
- 🤝 **Sales and the deal room** – Every sale has a customer-facing page where
  the customer reviews documents, accepts terms and pays, without needing an
  account. Caution (deposit) and refunds are handled too.
- 📝 **Booking forms** – Build forms in Sequai, link options to your products so
  every response comes in costed, set availability, and share one link (or QR
  code).
- 📄 **Documents** – Quotes, invoices, receipts and more from templates, with
  your own letterhead and terms, sent as PDFs by email.
- 🛍️ **Products and customers** – Your price list and your customers' details,
  reused across forms, documents and sales.
- ✨ **Assistant** – Ask Sequai in plain words. It reads your bookings,
  customers and prices, answers questions, and drafts documents or sets things
  up for you to review (powered by Claude).
- 💳 **Payments** – Customers pay through [Paystack](https://paystack.com/), and
  the sale updates itself. Paystack also bills Sequai subscriptions.
- 👥 **Teams** – Multi-tenant organizations with role-based memberships,
  notifications, and an email when new form responses arrive.
- 🌙 Dark mode, and English and German translations.

## Tech Stack

- 📖 [React Router](https://reactrouter.com/) (v7) and
  [TypeScript](https://www.typescriptlang.org/)
- 🎉 [TailwindCSS](https://tailwindcss.com/) and
  [Shadcn UI](https://ui.shadcn.com/) components
- 🗄️ [Postgres](https://www.postgresql.org/) (Docker) with
  [Prisma](https://www.prisma.io/)
- 🔒 [Auth0](https://auth0.com/) (email sign-in code and Google) with
  app-managed cookie sessions
- 📧 [Resend](https://resend.com/) for email
- 🗃️ [Cloudinary](https://cloudinary.com/) for image uploads
- 🤖 [Anthropic](https://www.anthropic.com/) (Claude) for the assistant
- 🌐 [i18next](https://www.i18next.com/) and
  [remix-i18next](https://github.com/sergiodxa/remix-i18next) for translations
- 🧹 [Biome](https://biomejs.dev/) for linting and formatting
- ⚡️ [Vitest](https://vitest.dev/) for unit tests and
  [Playwright](https://playwright.dev/) for end-to-end tests (with
  [Axe](https://www.npmjs.com/package/@axe-core/playwright) for accessibility)
- 🛠️ [Commitlint](https://commitlint.js.org/) and
  [Husky](https://typicode.github.io/husky/) for enforced conventional commits

## Brand

The logo is a rounded lowercase `sequai` wordmark over a forward-pointing green
arrow. The files live in `public/`: `sequai-logo.svg` (for light backgrounds),
`sequai-logo-dark-mode.svg`, `sequai-icon.svg` (the `s` tile used for the
favicon), `sequai-logo-email.png` (emails), `apple-touch-icon.png` and
`sequai-og.png` (link previews). Colours: Emerald `#0F6B4B`, Fresh Green
`#A9D98D`, Cool Slate `#F6F7F9`, Ink `#1F2933`, Slate Mist `#E1E5EA`.

Emails sent to your team show the Sequai logo. Emails a business sends its
customers show that business's logo and name, with "Powered by" Sequai at the
bottom.

## Testing

The project has good test coverage (Vitest for logic and components, Playwright
for flows). Run the tests before you change behaviour, so you notice quickly if
something breaks.

## Getting Started

Get the code:

```bash
git clone https://github.com/Ororo-Tech/sequai.git
cd sequai
```

### Installation

Install the dependencies:

```bash
npm install
```

#### Quick Start

For the fastest way to get started with local development using mocks (no external services required):

```bash
npm run quickstart
```

This command will:
1. Copy `.env.example` to `.env`
2. Start the Postgres container (`docker compose up -d db`) and set up Prisma
   (generate client, run migrations, push schema)
3. Seed the database with demo data
4. Start the development server with mocks enabled

You can then log in with any of the demo accounts:
- `free@example.com` - Free plan (1 seat, 5 documents a month)
- `team@example.com` - Team Plan (5 seats, annual)  
- `company@example.com` - Company Plan (25 seats, monthly)

For more details on working with mocks, see ["Local Development with Mocks"](#local-development-with-mocks).

#### Manual Setup

For a quick start, see ["Local Development with Mocks"](#local-development-with-mocks). Just copy `.env.example` to `.env` and start developing.

Create `.env` file. You can find the `.env.example` file in the root of the
project to see all the variables you need to set.

Start by setting the environment variables that you can configure without
setting up a service:

- `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` – Credentials for the
  Postgres container. Start it with `npm run db:up` (data lives in the `pgdata`
  Docker volume).
- `DATABASE_URL` – The URL of that database, e.g.
  `postgresql://postgres:postgres@localhost:5433/app` (Postgres is published on
  host port `POSTGRES_PORT`, default 5433).
- `APP_URL` – The URL of your app, e.g. `http://localhost:3001`.
- `COOKIE_SECRET` – A random string of characters. This is used for signing
  cookies including sessions, toast notifications, and other cookie-based data.
- `HONEYPOT_SECRET` – A random string of characters. This is used for the
  honeypot field in the contact sales form.

To run the app, you'll need to obtain the remaining environment variables by
setting up the required services.

### Database (Docker)

Postgres runs as the `db` service in `docker-compose.yml`, with its data in the
named `pgdata` volume.

```bash
npm run db:up    # start Postgres (waits until it is healthy)
npm run db:down  # stop it (data is kept)
```

In production, `docker compose up -d` starts `db`, then a one-off `migrate`
service that runs `prisma migrate deploy`, then the `app`.

#### Migrating data from Supabase

`scripts/migrate-supabase-db.sh` copies an existing Supabase database into the
container: it dumps the `public` schema, restores it, applies the remaining
Prisma migrations, points saved templates at the Cloudinary copies of the sample
logos, and compares row counts per table. At the end it lists the organization
logos and avatars still on Supabase Storage, which you move by hand.

```bash
SUPABASE_DB_URL="postgresql://postgres.<ref>:<password>@<region>.pooler.supabase.com:5432/postgres" \
  npm run db:migrate-from-supabase
```

Use the session pooler (port 5432); the direct `db.<ref>.supabase.co`
connection is IPv6-only. Pass
`-- --force` to wipe a non-empty local database first. The dump is kept in
`backups/` (git-ignored).

### Auth0

Sign-in uses Auth0, but the UI stays in the app: for email sign-in the server
asks Auth0 to email a 6-digit code (passwordless) and the user types it in;
Google sign-in redirects to Auth0's `/authorize` with the `google-oauth2`
connection. After either flow the app sets its own signed `__session` cookie
(`app/features/user-authentication/auth-session.server.ts`). Users are matched
to their `UserAccount` by verified email.

1. Create a tenant and a **Regular Web Application**. Set:
   - `AUTH0_DOMAIN` – e.g. `your-tenant.eu.auth0.com` (or a custom domain).
   - `AUTH0_CLIENT_ID` and `AUTH0_CLIENT_SECRET`.
2. In the application's settings:
   - **Allowed Callback URLs**: `${APP_URL}/auth/callback`.
   - **Advanced Settings → Grant Types**: enable _Authorization Code_,
     _Passwordless OTP_ and _Client Credentials_.
3. **Authentication → Passwordless → Email**: enable it, choose **Code**
   (OTP length 6), paste in the email template from `auth0/` (see
   [auth0/README.md](./auth0/README.md)), and enable the connection for your
   application.
4. **Authentication → Social → Google**: add your Google OAuth client ID and
   secret (create them in the Google Cloud console with the authorized
   redirect URI `https://<AUTH0_DOMAIN>/login/callback`), and enable the
   connection for your application.
5. **Branding → Email Provider**: use a custom SMTP provider so the codes are
   sent through Resend:
   - Host `smtp.resend.com`, port `465`, username `resend`, password: your
     Resend API key.
   - From: an address on a domain verified in Resend (same as `EMAIL_FROM`).
6. **Applications → APIs → Auth0 Management API → Machine to Machine
   Applications**: authorize your application with the `read:users` and
   `delete:users` scopes. This is used to delete a user's Auth0 identities
   when they delete their account.

### Cloudinary

Avatars and organization logos are uploaded server-side to Cloudinary
(`app/utils/storage.server.ts`) into the `CollectAm/user-avatars` and
`CollectAm/organization-logos` folders (the account is shared with other apps,
so everything sits under `CollectAm/`).

1. Create a [Cloudinary](https://cloudinary.com/) account.
2. Copy the **API environment variable** from the dashboard into
   `CLOUDINARY_URL` (`cloudinary://<api_key>:<api_secret>@<cloud_name>`).

The brand logo and favicon ship in `public/`. The document templates' sample
company logos are Cloudinary URLs in `app/utils/static-assets.ts`; they must be
full URLs because they end up in rendered PDFs and emails.

The upload is parsed with `parseFormData` from
[`@remix-run/form-data-parser`](https://github.com/remix-run/form-data-parser).
This function is under the hood in `validateFormData` in
`app/utils/validate-form-data.server.ts`.

### Resend

1. Create a new project at [Resend](https://resend.com/).
2. Got your project's [API keys](https://resend.com/api-keys) and click on
   "Create API key".
3. Set the `RESEND_API_KEY` environment variable to the API key you just
   created.

### Paystack

Customers pay for sales through Paystack (amounts are in naira). Set
`PAYSTACK_SECRET_KEY` to your secret key (use a test key in development) and
point a Paystack webhook at `/api/v1/paystack/webhooks/checkout`.

### Assistant (Anthropic)

The in-app assistant uses Claude. Set `ANTHROPIC_API_KEY` to turn it on; leave
it empty to turn the assistant off. You can also set:

- `ASSISTANT_MODEL` – `claude-haiku-5-5` (default, cheapest), `claude-sonnet-5-5`
  or `claude-opus-5-5`.
- `ASSISTANT_DAILY_MESSAGE_LIMIT` – messages each organization may send per UTC
  day (default 100).

### Paystack

Paystack handles both what customers pay on a sale and what organizations pay
for their Sequai subscription.

1. Create a Paystack account and copy the secret key from
   Settings → API Keys & Webhooks into `PAYSTACK_SECRET_KEY`.
2. In the same place, set the webhook URL to
   `https://<your-domain>/api/v1/paystack/webhooks/checkout`. Locally,
   forward it with a tunnel such as `ngrok http 3001`. Requests are verified
   with an HMAC of the secret key, so there is no separate signing secret.
3. Create the subscription plans:

   ```bash
   npm run billing:sync-plans
   ```

   This creates one Paystack plan for each tier and interval in
   `planCatalog` (`app/features/billing/billing-constants.ts`), reusing any that
   already exist by name, and saves them in the `BillingPlan` table. Change the
   prices in `planCatalog` first. Paystack plans can't be edited by the app, so
   to change a price, edit it in the Paystack dashboard and update the row's
   `amountMinor`.

#### Subscription behaviour

- There is a free plan with no row in the database: an organization is on it
  when it has no subscription and its 14-day trial is over, or its subscription
  has ended. It allows 1 member and 5 documents a month, and has no assistant.
  The limits live in `FREE_PLAN_ENTITLEMENTS`
  (`app/features/billing/billing-entitlements.ts`).
- The two paid plans, Team and Company, are a flat price with a monthly and an
  annual interval and a seat cap. There is no per-seat billing.
- A new subscription starts from a Paystack checkout. The webhook
  (`subscription.create`) links it to the organization that started it.
- Paystack can't change a subscription's plan. Switching plans is a new
  checkout, and the old subscription is disabled once the new one starts. There
  is no proration.
- Cancelling stops renewal (`non_renewing`) and keeps access until the period
  ends. A failed renewal shows a banner and keeps access until Paystack gives up
  (`subscription.disable`).
- "Manage payment method" opens Paystack's hosted page for the card.
- Enable these webhook events: `charge.success`, `subscription.create`,
  `subscription.not_renew`, `subscription.disable`, `subscription.enable` and
  `invoice.payment_failed`.

#### Design decisions

- Downgrading or cancelling does **not** deactivate existing members. Members can
  still be added to a cancelled organization, up to the seat cap of its latest
  plan, so reactivating is a single step.

### Misc

Here are a few miscellaneous things you might want to change:

1. Give it your own name! Fuzzy search for `Sequai` to find
   all the places you need to change the name.
2. The current theme violates color contrast. It's best for you to pick a theme
   that is accessible and configure it in your `app.css` file. Then you can
   enable contrast checks in your E2E tests again.

## Development

With all the envorinment variables set, you can run the app.

Start the development server with HMR:

```bash
npm run dev
```

Your application will be available at `http://localhost:3001`.

### Security Configuration

This application implements Content Security Policy (CSP) with nonces for XSS
protection and provides control over search engine indexing.

#### ALLOW_INDEXING Environment Variable

Controls whether search engines can index your site. The application uses two
mechanisms to prevent indexing:

- **HTTP Header:** `X-Robots-Tag: noindex, nofollow`
- **HTML Meta Tag:** `<meta name="robots" content="noindex, nofollow">`

**Values:**

- `"true"` - Allow search engine indexing (recommended for production)
- `"false"` - Prevent search engine indexing (recommended for
  staging/dev/preview environments)
- Omitted - Defaults to allowing indexing

**Example:**

```bash
# Production
ALLOW_INDEXING=true

# Staging/Development/Preview
ALLOW_INDEXING=false
```

**When to Use:**

| Environment         | Recommended Value | Reason                                                       |
| ------------------- | ----------------- | ------------------------------------------------------------ |
| **Production**      | `"true"` or omit  | Allow search engines to index your public site               |
| **Staging**         | `"false"`         | Prevent duplicate content and indexing of test environments  |
| **Development**     | `"false"`         | Prevent local development sites from being indexed           |
| **Preview/PR**      | `"false"`         | Prevent temporary preview deployments from being indexed     |

#### Content Security Policy (CSP)

The application uses nonces for CSP compliance. All inline scripts are protected
by cryptographically random nonces that are generated on each request.

**Configuration:**

- CSP is in **report-only mode** in development and test environments
- CSP is **enforced** in production
- All inline scripts require a valid nonce attribute
- WebSocket connections are allowed in development for Hot Module Replacement
  (HMR)

### Project helper scripts

- `"build"` - Compiles the application using React Router's build process.
- `"build-with-mocks"` - Builds the app and initializes MSW in the client build
  directory without saving it to `package.json`.
- `"check"` - Runs Biome checks and automatically applies safe fixes with
  formatting across the codebase.
- `"dev"` - Starts the development server using React Router's dev mode.
- `"dev-with-mocks"` - Starts the dev server with both client and server mocks
  enabled via `VITE_CLIENT_MOCKS=true` and `SERVER_MOCKS=true`.
- `"dev-with-server-mocks"` - Starts the dev server with only server-side mocks
  enabled.
- `"lint"` - Runs Biome in CI mode to check for linting and formatting errors
  across the codebase, including Tailwind directives in CSS.
- `"prepare"` - Sets up Git hooks via Husky.
- `"start"` - Serves the production build using `react-router-serve`.
- `"start-with-server-mocks"` - Serves the production build with server mocks
  enabled.
- `"billing:sync-plans"` - Creates the subscription plans in Paystack and saves
  them in the database.
- `"test"` - Runs unit, integration, and component tests using Vitest with a
  verbose reporter in watch mode.
- `"test:e2e"` - Executes end-to-end tests using Playwright.
- `"test:e2e:ui"` - Launches Playwright Test Runner UI for interactive
  debugging.
- `"typecheck"` - Runs type generation for routes and performs TypeScript type
  checking.
- `"typegen"` - Generates type-safe route definitions for React Router.

### Prisma Helper Scripts

- `"prisma:deploy"` - Applies all pending migrations from the
  `prisma/migrations` directory to the database, then regenerates the Prisma
  Client. Typically used in production.
- `"prisma:migrate"` - Run via `npm run prisma:migrate -- my_migration_name` to
  create a new migration based on schema changes and apply it to the dev
  database.
- `"prisma:push"` - Pushes the current Prisma schema to the database without
  generating a migration, then regenerates the Prisma Client. Useful for
  prototyping.
- `"prisma:reset-dev"` - Wipes the database, seeds it, and starts the
  development server. Use this for a clean local dev environment.
- `"prisma:seed"` - Executes the seed script defined in `./prisma/seed.ts` to
  populate the database with initial data.
- `"prisma:setup"` - Regenerates Prisma Client, applies pending migrations, and
  pushes any remaining schema changes. Ideal for fresh environments.
- `"prisma:studio"` - Opens Prisma Studio, a GUI for exploring and editing your
  database.
- `"prisma:wipe"` - Resets the database by applying all migrations from scratch
  (`migrate reset`), then pushes the schema without requiring confirmation.

### Running E2E Tests

When you run the E2E tests locally, we recommend you do it in production mode
and with mocks enabled. This resembles how your tests will run in CI. So your
steps should be:

1. Run `npm run build-with-mocks`.
2. Run `npm run start-with-server-mocks`.
3. In another terminal, run `npm run test:e2e` UI.
4. Visit `localhost:3001` in your browser once. You should see
   `🔶 MSW mock server running ...` in the terminal running your app.

### Local Development with Mocks

For local development without connecting to real external services (Paystack,
Auth0, Cloudinary, Resend), you can use the mock mode. This uses
[MSW (Mock Service Worker)](https://mswjs.io/) to intercept API calls.

**Setup:**

1. First, seed your database with demo data:
   ```bash
   npm run prisma:seed
   ```
   This creates three demo organizations with subscriptions:
   - `free@example.com` - Free plan (1 seat, 5 documents a month)
   - `team@example.com` - Team Plan (5 seats, annual)
   - `company@example.com` - Company Plan (25 seats, monthly)

   Each organization also has 2-4 random team members added.

2. Start the development server with mocks enabled:
   ```bash
   npm run dev:mocks
   ```

**Logging In:**

When running with `MOCKS=true`, authentication is handled by mocked Auth0
endpoints. To log in as one of the seeded users:

1. Navigate to the login page
2. Enter one of the demo email addresses (e.g., `hobby@example.com`)
3. Enter the code `123456` (the mock also writes the email to
   `app/tests/mocks/fixtures/email/<address>.json`)

**Resetting Data:**

To start fresh with a clean database:

```bash
npm run prisma:wipe  # Resets the database
npm run prisma:seed  # Re-seeds demo data
npm run dev:mocks    # Start dev server
```

Or use the combined command:

```bash
npm run prisma:reset-dev  # Wipes, seeds, and starts dev server
```

**Note:** The seed script creates demo users with subscriptions that include
seats, plans, and all necessary billing data. This allows you to
test billing flows, team management, and subscription features without
connecting to real Paystack or Auth0 instances.

### Routing

Sequai uses [flat routes](https://github.com/kiliman/remix-flat-routes).

### i18n

Sequai comes with localization support through
[remix-i18next](https://github.com/sergiodxa/remix-i18next).

The namespaces live in `public/locales/`.

### Toasts

Sequai includes utilities for toast notifications based
on flash sessions.

**Flash Data:** Temporary session values, ideal for transferring data to the
next request without persisting in the session.

**Redirect with Toast:**

- Utility: `redirectWithToast` (Path: `app/utils/toast.server.ts`)
- Use for redirecting with toast notifications.
- Example:
  ```tsx
  return redirectWithToast(`/organizations/${newOrganizations.slug}/home`, {
    title: 'Organization created',
    description: 'Your organization has been created.',
  });
  ```
- Accepts extra arguments for `ResponseInit` to set headers.

**Direct Toast Headers:**

- Utility: `createToastHeaders` (Path: `app/utils/toast.server.ts`)
- Use for non-redirect scenarios.
- Example:
  ```tsx
  return json(
    { success: true },
    {
      headers: await createToastHeaders({
        description: 'Organization updated',
        type: 'success',
      }),
    },
  );
  ```

**Combining Multiple Headers:**

- Utility: `combineHeaders` (Path: `app/utils/toast.server.tsx`)
- Combine toast headers with additional headers.
- Example:
  ```tsx
  return json(
    { success: true },
    {
      headers: combineHeaders(
        await createToastHeaders({ title: 'Profile updated' }),
        { 'x-foo': 'bar' },
      ),
    },
  );
  ```

### Playwright 🎭

> **Note:** make sure you've run `npm run dev` at least one time before you run
> the E2E tests!

We use Playwright for our End-to-End tests in this project. You'll find those in
the `playwright/` directory. As you make changes to your app, add to an existing
file or create a new file in the `playwright/e2e` directory to test your
changes.

[Playwright natively features testing library selectors](https://playwright.dev/docs/release-notes#locators)
for selecting elements on the page semantically.

To run these tests in development, run `npm run test:e2e` which will start the
dev server for the app as well as the Playwright client.

> **Note:** You might need to run `npx playwright install` to install the
> Playwright browsers before running your tests for the first time.

#### Problems with ShadcnUI

Some of the colors of ShadcnUI's components are lacking the necessary contrast.

You can deactivate those elements in checks like this:

```ts
const accessibilityScanResults = await new AxeBuilder({ page })
  .disableRules('color-contrast')
  .analyze();

// or

const accessibilityScanResults = await new AxeBuilder({ page })
  .disableRules('color-contrast')
  .analyze();
```

or pick a color scheme like "purple" that has good contrast.

#### VSCode Extension

If you're using VSCode, you can install the
[Playwright extension](https://github.com/microsoft/playwright-vscode) for a
better developer experience.

#### Utilities

We have a utility for testing authenticated features without having to go
through the login flow:

```ts
test('something that requires an authenticated user', async ({ page }) => {
  await loginByCookie({ page });
  // ... your tests ...
});
```

Check out the `playwright/utils.ts` file for other utility functions.

#### Miscellaneous

To mark a test as todo in Playwright,
[you have to use `.fixme()`](https://github.com/microsoft/playwright/issues/10918).

```ts
test('something that should be done later', ({}, testInfo) => {
  testInfo.fixme();
});

test.fixme('something that should be done later', async ({ page }) => {
  // ...
});

test('something that should be done later', ({ page }) => {
  test.fixme();
  // ...
});
```

The version using `testInfo.fixme()` is the "preferred" way and can be picked up
by the VSCode extension.

### Vitest ⚡️

For lower level tests of utilities and individual components, we use `vitest`.
We have DOM-specific assertion helpers via
[`@testing-library/jest-dom`](https://testing-library.com/jest-dom).

By default, Vitest runs tests in the
[`"happy-dom"` environment](https://vitest.dev/config/#environment). However,
test files that have `.server` in the name will be run in the `"node"`
environment.

### Test Scripts

- `npm run test` - Runs all Vitest tests.
- `npm run test:e2e` - Runs all E2E tests with Playwright.
- `npm run test:e2e:ui` - Runs all E2E tests with Playwright in UI mode.

### Type Checking

This project uses TypeScript. It's recommended to get TypeScript set up for your
editor to get a really great in-editor experience with type checking and
auto-complete. To run type checking across the whole project, run
`npm run type-check`.

### Linting and Formatting

This project uses [Biome](https://biomejs.dev/) for linting and formatting. That
is configured in `biome.json`.

It's recommended to install the
[Biome VS Code extension](https://marketplace.visualstudio.com/items?itemName=biomejs.biome)
to get auto-formatting on save and inline linting feedback. You can also run
`npm run check` to format and fix linting issues across all files in the
project, or `npm run lint` to check for errors without making changes (useful
for CI).

### AI-Driven Development

Sequai is built with **AI-Driven Development (AIDD)**,
where you steer high-level design and let AI generate the bulk of your
implementation via
[**SudoLang**](https://github.com/paralleldrive/sudolang-llm-support), a
natural-language-style pseudocode that advanced LLMs already understand.

With AIDD you can:

- Define requirements and architecture in plain pseudocode.
- Let AI produce 90%+ of your source code (tests, UIs, state layers, etc.).
- Iterate and refactor faster, keeping consistency across your codebase.

#### Cursor AI Commands

Under `.cursor/commands/`, you'll find ready-to-use commands that automate
common workflows:

- **better-writer** – Improves writing clarity and engagement using Scott Adams'
  rules.
- **brainstorm** – Helps ideate solutions with clear trade-offs and
  recommendations.
- **commit** – Commits changes using conventional commit format.
- **debug** – Provides systematic debugging with root cause analysis.
- **documentation** – Creates clear, example-first documentation.
- **log** – Logs changes to CHANGELOG.md with conventional commit format.
- **plan** – Breaks down complex requests into manageable, sequential tasks.
- **svg-to-react** – Converts SVG files into optimized React components.
- **unit-tests** – Generates thorough, readable unit tests using Vitest.
- **write** – Produces clear, concise business writing with specific style
  guidelines.

#### Cursor AI Rules

Under `.cursor/rules/`, you'll find coding standards that AI follows:

- **js-and-ts.mdc** – JavaScript and TypeScript best practices including
  functional programming patterns, naming conventions, and code organization.
- **jsx-and-tsx.mdc** – React best practices including component patterns, form
  handling, accessibility, and internationalization.

Learn more about AIDD and SudoLang in
[The Art of Effortless Programming](https://leanpub.com/effortless-programming)
by [Eric Elliott](https://www.threads.com/@__ericelliott).

## Building for Production

Create a production build:

```bash
npm run build
```

## Deployment

### Docker Deployment

The repository includes three Dockerfiles optimized for different package
managers:

- `Dockerfile` - for npm
- `Dockerfile.pnpm` - for pnpm
- `Dockerfile.bun` - for bun

To build and run using Docker:

```bash
# For npm
docker build -t my-app .

# For pnpm
docker build -f Dockerfile.pnpm -t my-app .

# For bun
docker build -f Dockerfile.bun -t my-app .

# Run the container
docker run -p 3001:3001 my-app
```

The containerized application can be deployed to any platform that supports
Docker, including:

- AWS ECS
- Google Cloud Run
- Azure Container Apps
- Digital Ocean App Platform
- Fly.io
- Railway

### DIY Deployment

If you're familiar with deploying Node applications, the built-in app server is
production-ready.

Make sure to deploy the output of `npm run build`

```
├── package.json
├── package-lock.json (or pnpm-lock.yaml, or bun.lockb)
├── build/
│   ├── client/    # Static assets
│   └── server/    # Server-side code
```

## Maintenance

You can use

```
npx npm-check-updates -u
```

to check for updates and install the latest versions.

It should be easy to upgrade all packages since your static analysis checks and
your tests will tell you if anything is broken.

## Contributing

See [CONTRIBUTING.md](./CONTRIBUTING.md) for more information.

## Acknowledgements

Sequai started from the
[React Router SaaS template](https://github.com/janhesters/react-router-saas-template)
by [ReactSquad](https://reactsquad.io/), some of which was taken from or
inspired by the [Epic Stack](https://github.com/epicweb-dev/epic-stack) from
[Kent C. Dodds](http://kentcdodds.com/).
