# Request Desk

A small full-stack request workflow built with Next.js (App Router), TypeScript and Zod. Creators raise
requests, reviewers decide them, and every status change is enforced on the server through one central
transition table.

Live demo: **https://request-workflow-three.vercel.app/** &nbsp;·&nbsp; Repository: **https://github.com/ursthakurmahesh/request-workflow**

A single screen: the queue on the left, the selected request on the right, and the composer opens in place.
Orange and white, with motion on the transitions that carry meaning (a status change, a new row, the panel
swap) and nothing that moves for its own sake.

## What it does

- A **Creator** creates a request with a title and a description. It always starts as `Draft`.
- The Creator submits the draft for review, or cancels it.
- A **Reviewer** approves or rejects a submitted request, with an optional note.
- A request that has been approved can no longer be cancelled.
- Every action is checked twice: the UI only offers actions that are legal for the current role and
  status, and the API re-validates the role, the ownership and the transition before writing anything.
- Each request keeps an append-only history of who did what and when.

## Stack

| Concern | Choice |
| --- | --- |
| Framework | Next.js 15 (App Router, Route Handlers) |
| Language | TypeScript, strict mode |
| Validation | Zod schemas shared by every write endpoint |
| Storage | PostgreSQL when `DATABASE_URL` is set, otherwise an in-memory store |
| Styling | Tailwind CSS |
| Tests | Vitest (`npm test`) |

## Quick start

```bash
npm install
npm run dev
# open http://localhost:3000
```

No database, no environment variables and no external services are needed to run it locally. Switch the
"Acting as" control in the header to change between the Creator and Reviewer demo identities.

Production build:

```bash
npm run build
npm start
```

Tests:

```bash
npm test
```

## Environment variables

All are optional.

| Variable | Purpose | Default |
| --- | --- | --- |
| `DATABASE_URL` | Postgres connection string (Supabase, Neon, local Postgres). When present, the app uses the Postgres store and creates its table on first use. | unset, so the in-memory store is used |
| `GEMINI_API_KEY` | Enables `POST /api/requests/parse`, which turns free text into a structured draft. | unset, the endpoint uses the built-in rule extractor |
| `SEED_DEMO_DATA` | Set to `false` to start with an empty board instead of four example requests. | `true` |

Copy `.env.example` to `.env.local` to set them locally.

## Architecture

```
src/
  app/
    api/requests/route.ts              GET list + POST create
    api/requests/[id]/route.ts         GET one request
    api/requests/[id]/[action]/route.ts POST submit | approve | reject | cancel
    api/requests/parse/route.ts        optional free text to structured draft (Gemini)
    api/users/route.ts                 demo identities
    api/health/route.ts                storage driver and counters
    page.tsx                           the single screen: queue, composer and detail
  components/
    brand-header.tsx  role-switch.tsx  stat-strip.tsx
    request-list.tsx  request-detail.tsx  composer.tsx
    status-badge.tsx  alert.tsx  ui.tsx  motion.ts  ambient.tsx
  lib/
    workflow.ts          transition table, role rules, availableActions()
    errors.ts            typed errors that map to HTTP status codes
    validation.ts        Zod schemas and field error formatting
    requests-service.ts  business logic: ownership, transitions, history
    auth.ts              demo identity lookup (x-user-id)
    http.ts              JSON envelope and error handling for route handlers
    store/               RequestStore interface + memory and postgres drivers
    client.ts            browser fetch helper and shared types
```

The layers only point one way:

1. **Route handler** resolves the caller, parses the body with Zod, calls one service function and
   serialises the result. It contains no rules.
2. **Service** (`requests-service.ts`) owns the business logic: who may act on which request, what the
   new status is, and what goes into the history.
3. **Workflow** (`workflow.ts`) is the single description of the state machine. Adding a state or a rule
   is a change to this table and nothing else.
4. **Store** persists records. Two drivers implement the same interface, so the choice of database never
   leaks into the routes or the rules.

### The workflow

| Action | Allowed from | Allowed role | Result |
| --- | --- | --- | --- |
| `submit` | Draft | Creator (owner) | Submitted |
| `approve` | Submitted | Reviewer | Approved |
| `reject` | Submitted | Reviewer | Rejected |
| `cancel` | Draft, Submitted | Creator (owner) | Cancelled |

`Approved`, `Rejected` and `Cancelled` are terminal. `Draft` and `Submitted` are the only states a
transition may start from, which the test suite asserts.

## API

Every endpoint takes the caller identity from the `x-user-id` header. Two demo identities are seeded:

- `usr_mahesh` and `usr_arun`: Creator
- `usr_priya`: Reviewer

Responses are JSON. Errors always use the same envelope:

```json
{ "error": { "code": "INVALID_TRANSITION", "message": "Cannot approve a request in status \"Draft\".", "details": { "status": "Draft", "action": "approve" } } }
```

| Status | Code | When |
| --- | --- | --- |
| 400 | `BAD_REQUEST` | A body on an action route that is not JSON, or an action that does not exist. |
| 401 | `UNAUTHORIZED` | Missing or unknown `x-user-id`. |
| 403 | `FORBIDDEN` | Wrong role, or acting on somebody else's request. |
| 404 | `NOT_FOUND` | Unknown request id. |
| 409 | `INVALID_TRANSITION` | The action is not legal from the current status. |
| 422 | `VALIDATION_ERROR` | Body fails Zod validation. `details` maps field to message. |
| 502 | `UPSTREAM_ERROR` | The model call failed, or answered with something that is not a valid extraction. |

### Examples

```bash
# create a draft
curl -s -X POST http://localhost:3000/api/requests \
  -H 'content-type: application/json' -H 'x-user-id: usr_mahesh' \
  -d '{"title":"Rotate the API signing keys","description":"Rotate signing keys and keep the old key valid for 24 hours."}'

# list my queue
curl -s -H 'x-user-id: usr_mahesh' http://localhost:3000/api/requests

# submit, then approve as the reviewer
curl -s -X POST -H 'x-user-id: usr_mahesh' http://localhost:3000/api/requests/<id>/submit
curl -s -X POST -H 'content-type: application/json' -H 'x-user-id: usr_priya' \
  -d '{"comment":"Looks good."}' http://localhost:3000/api/requests/<id>/approve

# a creator trying to approve is rejected by the backend
curl -s -X POST -H 'content-type: application/json' -H 'x-user-id: usr_mahesh' \
  -d '{}' http://localhost:3000/api/requests/<id>/approve
# -> 403 {"error":{"code":"FORBIDDEN", ...}}

# health probe
curl -s http://localhost:3000/api/health
```

### Optional: structured extraction from free text

`POST /api/requests/parse` takes `{ "text": "..." }`, asks Gemini for a `{ title, description }` pair
using a response schema, and validates the answer with the same Zod schema the create endpoint uses. The
extracted fields are returned for the creator to review; nothing is saved. Without `GEMINI_API_KEY` the
same endpoint answers from a deterministic rule extractor and labels the result `demo`, which is what the
live deployment does, so the feature works with no key at all. This is the only outbound call the app
makes.

## Design notes

- **One screen.** No routes to other views. The list, the composer and the detail live together, and on
  narrow screens the detail slides up as a sheet so the workflow never leaves the page.
- **Palette.** White paper, warm neutrals, one orange accent (`#F97316`) reserved for the primary action,
  the current stage and live status dots. Status colours are separate from the accent so a state is never
  confused with a button.
- **Type.** Manrope for the interface, Instrument Serif for the single display line, both loaded through
  `next/font` so there is no render-blocking request to a third party.
- **Motion.** Framer Motion springs for panel swaps and row reordering, a layout-animated pill for the
  role switch and the filters, a pulse on `Submitted` because that is the state that waits on someone,
  and a slow ambient gradient behind the page. Every animation is transform or opacity only, and the whole
  set collapses when `prefers-reduced-motion` is set.
- **No dead controls.** Every button maps to one API call. What is not allowed is not rendered, and the
  server rejects it anyway if it is called directly.

## Storage

`RequestStore` has two implementations:

- **Memory** (`store/memory.ts`): a `Map` held on `globalThis`. Zero setup, which is what the brief asks
  for. Data is lost when the process restarts and is not shared between serverless instances.
- **Postgres** (`store/postgres.ts`): used when `DATABASE_URL` is set. It creates its `requests` table on
  first use, so a fresh database needs no migration step.

The deployed demo sets `DATABASE_URL` to a free Neon Postgres, so requests survive restarts and are shared by every serverless instance. Without that variable the app still runs, on the in-memory store, which is why the brief's "no extra infrastructure" requirement holds for a local run.

## Assumptions

1. **Authentication is out of scope.** The brief gives a user only an `id` and a `role`, so the app
   identifies the caller with an `x-user-id` header and looks the role up in `auth.ts`. Swapping that
   module for a real session or OAuth provider is the only change needed; no rule or route assumes the
   header exists.
2. **One reviewer role.** Any reviewer may decide any submitted request. A per-team assignment model was
   not asked for.
3. **Rejection is terminal.** A rejected request cannot be edited and resubmitted; the creator raises a
   new one. The brief lists no path back to Draft, so I did not invent one.
4. **A cancel is allowed from Submitted as well as Draft.** The brief says a request may be cancelled
   "only if not Approved", which reads as allowing both.
5. **Drafts are private.** A creator only sees their own requests; a reviewer sees all of them. This is
   enforced in the service layer, not just the UI.
6. **Titles are 3 to 120 characters and descriptions 10 to 2000.** The brief only says "required", so I
   picked bounds that reject empty-ish input without being annoying.

## Design decisions

- **One transition table.** `workflow.ts` describes every action, the states it may start from, the roles
  allowed and the resulting state. The route handlers, the service and the UI's action buttons all read
  it, so the backend cannot drift from the UI and adding a state is a one-line change.
- **Errors are typed, not stringly.** Each failure is a class with an HTTP status and a stable code, so
  the client can branch on `INVALID_TRANSITION` versus `FORBIDDEN` and the tests can assert on types.
- **Validation happens once per request, at the edge of the API.** Zod parses the body before any rule
  runs, and the field errors are returned keyed by field name so the form can show them inline.
- **The store is an interface.** Memory for local work and for the reviewer to run in seconds, Postgres
  for a deployment that must keep its data, with no change to the rules.
- **Ownership before transitions.** A creator acting on someone else's request gets 403 before any state
  check, so a request's status is not leaked through an error message.

## Tests

`npm test` runs four suites with Vitest. No key, network or database is needed.

| File | What it pins down |
| --- | --- |
| `tests/workflow.test.ts` | The transition table: every allowed transition, the role blocks, the terminal states, the ten second undo, and the actions each role sees in each state. |
| `tests/api.test.ts` | The route handlers themselves: create, list, read and the four actions, plus the error envelope for a missing identity (401), the wrong role (403), a bad body (422), an illegal transition (409), an unknown action (400) and an unknown id (404). |
| `tests/extraction.test.ts` | `POST /api/requests/parse` with the model stubbed: the fields the model returns, the keyless rule extractor, and a 502 when the model answers with prose, with fields that fail validation, or with an error status. |
| `tests/store.test.ts` | One contract both storage drivers must satisfy: create, read, save a decision, filter, count, and copy-on-read isolation. |

The store contract runs against the in-memory driver every time. To run the same contract against a real
Postgres, point `TEST_DATABASE_URL` at a scratch database; the suite is skipped without it:

```bash
TEST_DATABASE_URL=postgres://user:pass@localhost:5432/request_workflow_test npm test
```

Running it locally with no database:

```bash
npm install
npm test        # 58 tests, 6 skipped (the Postgres contract)
```

## Possible next steps

- Real authentication (session cookie or OAuth) and an audit log that records the request IP.
- Per-team reviewer assignment and a notification on decision.
- Optimistic concurrency: reject a transition when the record changed since the client read it.
