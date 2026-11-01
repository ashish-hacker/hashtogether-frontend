# HashTogether frontend

A low-distraction Python/hash-map practice interface for Weeks 1-2 of the CS6460
project proposal. React/Vite, Firebase email/password authentication, and locally
bundled Monaco with Python support.

[Backend](https://github.com/ashish-hacker/hashtogether-backend) |
[Private project board](https://github.com/users/ashish-hacker/projects/4) |
[Wireframes](docs/wireframes.svg)

## Implemented experience

Sign in or create an account to enter a practice hub with **Try solo**, **Create a
room**, and **Join a room** cards. Solo practice opens learning-path categories;
currently **Hash maps & sets** is the only category. Choose one of two authored
problems, inspect examples, write Python, run samples, and submit against hidden tests. Feedback
comes from the backend's hosted JDoodle runner, not simulated browser execution.
Status checks can resume after a network failure without starting another attempt.

Room cards open **setup previews only**: private/invite-only or public room
creation, invite-link/code joining, and a public-directory placeholder. Inputs
are not saved, create/join submission is disabled, and no room API is called.
Actual group membership, rooms, chat, and invites remain future work.

The header offers light/dark themes on both sign-in and authenticated screens.
The initial theme follows the browser's system preference unless a saved choice
exists. Choices persist in local browser storage; if storage is blocked, the
switch remains usable and displays a notification. Monaco follows the selected
theme without resetting code. Dialogs, forms, cards, and feedback are also themed.

The fixed four-problem sequence is Duplicate Detection, Two Sum, First Unique
Character, and Inventory Reconciliation. Only the first two are available in
Weeks 1-2; later problems are clearly marked. No hints, reflections, group rooms,
LLM integration, or whiteboard are presented as implemented.

**Live milestone status:** deployment, real sign-in, and JDoodle execution require
external service setup. A successful local build or fixture test is not a live
end-to-end result.

## Local setup

Requires Node.js 22+ and npm. Start the separately configured backend on port 3001.

```powershell
Set-Location Q:\Personal\HashTogether\hashtogether-frontend
npm ci
Copy-Item .env.example .env
# Fill Firebase Web app values from the console; do not overwrite an existing .env.
npm run dev
```

Open `http://localhost:5173`. Without required configuration the app displays a
setup error, not a demo login. Restart Vite after changing `.env`.

| Variable | Source |
| --- | --- |
| `VITE_API_URL` | `http://localhost:3001` locally; deployed Render HTTPS origin in production |
| `VITE_FIREBASE_API_KEY` | Firebase Web app SDK config `apiKey` |
| `VITE_FIREBASE_AUTH_DOMAIN` | SDK config `authDomain` |
| `VITE_FIREBASE_PROJECT_ID` | SDK config `projectId` |
| `VITE_FIREBASE_APP_ID` | SDK config `appId` |

Find SDK config under Firebase > Project settings > General > Your apps > Web app.
Firebase Web app identifiers are public configuration; **Admin private keys and
JDoodle Client ID/Client Secret must never enter this repo or any `VITE_*` variable**.
Vite embeds `VITE_*` values in browser assets.

Enable Firebase Authentication > Email/Password. Add localhost and your deployed
Vercel domain to Authentication > Settings > Authorized domains. New Firebase
projects may not include localhost by default. Create Firestore and publish the
backend's restrictive rules before attempting code execution.

## Interaction details

- Understand: concise objective, statement, input/output contract, constraints,
  and segmented sample examples.
- Implement: Python-only Monaco, no minimap, fixed JSON stdin/stdout starter.
  Learners replace `solve`, not the I/O wrapper.
- Feedback: separate Run samples and Submit buttons, visible pending state,
  readable errors, per-test pass/fail, and sample stdout/runtime diagnostics.
  Hidden input/output is intentionally withheld. Full submissions withhold all
  raw diagnostics, including visible sample output, because cases share one
  remote process. Use Run samples to inspect output and error details.

Each Run samples or Submit executes a complete suite in **one JDoodle credit**.
The official Free API plan allows **20 executions per day across this project**.
Exhausted credits produce an explicit error; there is no paid fallback or
automatic execution retry. Client polling reads our API's stored results and does
not consume JDoodle credits. Only the backend needs the direct JDoodle credentials;
the third-party RapidAPI JDoodle gateway is not used.

Code is not retained when leaving a workspace or reloading. Returning to the
problem list and resetting code require confirmation. Completed attempts are
persisted by the backend; a history/progress UI is outside Weeks 1-2.
Execution disables editing until results arrive. Sign-out/unmount cancels browser
polling but does not cancel already submitted JDoodle work.

Monaco and its worker are built locally and loaded lazily on opening the editor.
No editor CDN or hosted font dependency is used. Layout stacks on smaller screens.
Forms, buttons, error alerts, status announcements, and results use accessible
labels and visible keyboard focus. Monaco supports keyboard navigation; use
Ctrl+M (Cmd+M on macOS) to toggle Tab focus mode when needed.

## Deploy to Vercel

1. Authorize Vercel's GitHub integration and import this private repository.
2. Use the Vite preset. `vercel.json` supplies build/output and basic headers.
3. Enter all `.env.example` variables in the Vercel environment dashboard.
   Use the deployed backend HTTPS origin, without `/api` or a trailing slash.
4. Deploy, add its domain to Firebase authorized domains, and add its origin to
   Render's `FRONTEND_ORIGINS`. Preview domains must be explicitly allowed if used.
5. Redeploy whenever a `VITE_*` value changes; these are build-time variables.

Both services deploy separately. A preview of the shell without valid services
does not meet the proposal's deployed-skeleton or end-to-end checkpoint.

## Verification

```powershell
npm run lint
npm test
npm run build
```

CI runs the same commands. Tests cover Firebase form calls/errors, authenticated
API token refresh and failures, runner polling/cancellation, sample/submit mode,
actual returned feedback, status resumption without duplicate execution, hub/path
navigation, private/public/invite previews, theme persistence, and preservation
of editor code during theme changes.
Firebase and Monaco are replaced with test fixtures only within test files.

For live acceptance, verify account creation and sign-in, both problems, sample
and hidden execution, wrong-answer/runtime feedback, persistent attempts, and
cross-account isolation. See the backend README for the full setup and runner
quota considerations.
