# HashTogether frontend

A low-distraction Python/hash-map practice interface with Week 1-6 prototype tooling for the CS6460
project proposal. React/Vite, Firebase email/password and OAuth authentication, and locally
bundled Monaco with Python support.

[Backend](https://github.com/ashish-hacker/hashtogether-backend) |
[Private project board](https://github.com/users/ashish-hacker/projects/4) |
[Wireframes](docs/wireframes.svg)

## Implemented experience

Sign in or create an account to enter a practice hub with **Try solo**, **Create a
room**, and **Join a room** cards. Solo practice opens learning-path categories;
currently **Hash maps & sets** is the only category. Choose one of four authored
problems, restate the task and save an approach, write Python, run samples, and
submit against hidden tests. Opt-in hint tiers reveal progressively and are
logged by the backend. Reflect after a passed or failed full submission. Feedback
comes from the backend's hosted JDoodle runner, not simulated browser execution.
Status checks can resume after a network failure without starting another attempt.

Room cards now create/join real **three-person public or invite-only rooms**.
Invites open the join dialog after sign-in; existing memberships appear under
Your rooms. Members discuss approaches through authenticated Socket.IO chat.
The host selects the group problem and can replace older invite codes. Each
member keeps private code, plans, hints and submissions. A remote problem change
requires an explicit switch before discarding local code. Returning home keeps
membership; Leave room transfers host ownership or closes an empty room.

The header offers light/dark themes on both sign-in and authenticated screens.
The initial theme follows the browser's system preference unless a saved choice
exists. Choices persist in local browser storage; if storage is blocked, the
switch remains usable and displays a notification. Monaco follows the selected
theme without resetting code. Dialogs, forms, cards, and feedback are also themed.

The fixed four-problem sequence is Duplicate Detection, Two Sum, First Unique
Character, and Inventory Reconciliation. All four are available. Inventory
Reconciliation intentionally has no authored hints so it can serve as a transfer
task; the app does not monitor external help. Shared editing, generated hints,
voice, whiteboards and review scheduling remain later/stretch work.
Optional user-key AI coaching is separate from the authored hint tiers.

## Study and pilot tooling

Use the prominent **Enter the study** card near the top of the practice hub to
start or resume participation. Allow approximately 60 minutes; basic Python loops
and functions are prerequisites. Ordinary practice
does not require research consent. The versioned study flow includes informed
consent, background/prior-exposure questions, randomly assigned practice order
and support condition, task workload surveys, an exit survey, and private JSON
exports. Pilots default to labeled pilot records, not main-study observations.
An active/completed session resumes without resetting its random assignment.
After withdrawal, **Register again** requires fresh consent/background responses
and starts a separate session at the baseline. The old session remains withdrawn
and excluded from research exports; its evidence stays available in the owner's
download. Repeat participation and prior exposure are flagged, not counted as a
new independent participant.

Baseline uses Duplicate Detection in a plain editor. Two frequency-counting
practice variants (First Unique Character and study-only First Unique Number)
use exactly corresponding tests and alphabet/value ranges. Four random arms
counterbalance task order and scaffolded/plain order; small samples may have
unequal arm counts. The scaffolded condition includes plans, manual review,
authored hints and reflection; the plain condition removes that whole support
bundle, not just hints. Transfer uses Inventory Reconciliation with planning and
reflection but no authored/AI hints. Tests and the remote runner remain available
in every condition. Report external help; regular practice is not locked out.
Do not claim this design isolates the effect of hints alone.

### Formative-feedback interface revision

The study entry, loading recovery and prompt presentation were revised after
initial formative feedback. In supported tasks, learners initially see only the
restatement and plan fields. Saving reveals coding and hints; optional dry runs
and reasoning are collapsed under **Optional self-review**. Editing the plan
locks the later steps again without clearing code. Reflection appears after a
completed full submission, and task workload questions appear only after a
passed/failed full submission, not after sample runs or service errors.

Generic index/input/output definitions are available in every workspace,
including plain tasks. Pseudocode, edge-case and dry-run explanations belong to
the supported workflow. Task content, test cases, assignments, hint restrictions,
reflection requirements and research scoring have not changed.

Initial GET reads allow up to 60 seconds for backend startup, with one bounded
15-second retry for network/timeouts or HTTP 502/503/504 responses. Cancellation
does not retry. Gateway HTML becomes an actionable service message rather than
an unreadable-JSON error. POST mutations, execution starts and AI calls are
never automatically retried for transport/service failures; an uncertain save
may already have reached the server. Existing one-time 401 token refresh remains.

Keep the initial feedback separate from follow-up observations and record the
deployed frontend commit for each collection period. This UI revision does not
demonstrate improved completion or learning. Do not silently pool observations
from before and after the change or relabel existing consented records.

The six workload dimensions use a raw, unweighted NASA-TLX mean (higher = more
load, including worse perceived performance). The 10 project-authored usability
items use an alternating-polarity 0-100 index; **it is not validated SUS**.
The three optional presence items are project-authored, **not the full validated
Community of Inquiry instrument**, and are skipped for solo users. These are
explicit pilot instruments, a documented revision from the proposal. Finalize
the instruments and protocol before the main study; do not compare this custom
usability index to published SUS norms.

Researcher tools appear only after the backend confirms an allowlisted Firebase
UID. Researchers inspect full-submission plan/reflection evidence and assign
0-2 on pattern identification, justification, and edge cases. Missing evidence
cannot be rated. Ratings save the evidence snapshot and are not AI-generated.
Exports omit UIDs and source code, but include learner free text and therefore
are pseudonymous, not guaranteed anonymous. Withdrawal excludes a session from
future researcher exports; it does not erase server records or recall downloads.

## Google, Apple and Microsoft sign-in setup

The three **Continue with** buttons use Firebase `signInWithPopup`. Existing
email/password login stays available. Account collisions instruct the learner
to use their original method; accounts are not silently linked. Google login
does not authorize Gemini, and no provider grants access to ChatGPT conversations.

In Firebase Authentication, enable each provider and authorize the local and
deployed frontend domains. Use the exact callback displayed by Firebase, normally
`https://<project-id>.firebaseapp.com/__/auth/handler`.

| Provider | Required external configuration |
| --- | --- |
| Google | Enable Google and select a project support email. |
| Microsoft | Register an Entra web app supporting organizational and personal accounts, add Firebase's callback, and enter its client ID/secret in Firebase. The app uses the `common` tenant. Tenant policies may still require admin consent. |
| Apple | Apple Developer Program membership, an enabled App ID, web Service ID/domain/return URL, Team ID, Key ID and Sign in with Apple private key configured in Firebase. Configure Apple's private email relay if sending Firebase emails. |

Never put Microsoft secrets or Apple's private key in `VITE_*`, source code,
GitHub, or chat. Provider popup errors explain disabled registrations, blocked
popups and account conflicts. Allow popups when testing; Firebase handles the
OAuth flow. Verify each enabled provider on the deployed domain with real test
accounts before advertising it as available.

Official setup:
[Google](https://firebase.google.com/docs/auth/web/google-signin),
[Apple](https://firebase.google.com/docs/auth/web/apple),
[Microsoft](https://firebase.google.com/docs/auth/web/microsoft-oauth).

## ChatGPT plan integration: approval pending

The repositories remain private. No ChatGPT/Gemini consumer credentials, browser
cookies or session tokens are collected. Subscription-backed connections are not
enabled; the separate opt-in API-key coaching below uses ordinary provider APIs.

OpenAI's [Sign in with ChatGPT documentation](https://developers.openai.com/siwc/quickstart)
now describes eligible subscription-backed usage for open-source partners and
selected approved private clients. This private app needs partner approval;
identity scopes alone do not grant inference access. Request the registered
client, callbacks and explicit plan-usage eligibility before implementation.
The [website guide](https://developers.openai.com/siwc/website) requires OAuth
authorization code + PKCE, one-time state/nonce and verified ID tokens.
Do not substitute credentials belonging to Codex or another application.

After approval, require separate opt-in disclosure of the exact plan/code sent,
minimal response scopes, server-side token protection/revocation, capped requests
with no silent retries, and advisory feedback that does not reveal solutions or
certify correctness. Log AI assistance separately from authored hint tiers.
Disable AI in plain and transfer conditions. Introducing AI requires a new
study protocol/consent version; do not mix these records with this pilot.
Google/Gemini API authorization and quota are separate from Google account sign-in
and cannot be assumed from a Gemini consumer subscription.

## Bring your own API key (optional ordinary-practice coaching)

After app login, open **AI connections**. Choose OpenAI, Gemini or Groq, enter a
restricted API key, and explicitly consent to sending that key through this
backend to the provider's model-list endpoint. Model listing does not submit
learning content or generate feedback. Select an available text model; catalog
access is not a guarantee of inference permission, model compatibility or quota.
Usage is charged to your API account, not automatically your ChatGPT/Gemini
consumer subscription. No ChatGPT partner approval is needed for this API-key route.

Expand **How to get an API key** for provider-specific instructions and official
links. Groq uses the same masked in-memory key field, not a separate stored secret.

| Provider | Get a key | Quota/billing notes |
| --- | --- | --- |
| OpenAI | [API keys](https://platform.openai.com/api-keys): sign in, select your API project, create a secret key and copy it when shown. Allow model listing/Responses API access. | Check API credits, billing and usage limits; ChatGPT subscriptions do not automatically cover API-key usage. |
| Gemini | [Google AI Studio](https://aistudio.google.com/apikey): sign in, create a key for a new/existing Cloud project, and copy it. Use the current authorization key or appropriately restricted standard key. | Free-tier eligibility, model/region availability and quota vary. Review API data terms and billing. |
| Groq | [Groq Console](https://console.groq.com/keys): create/sign in to your account, open API Keys, create/name a key, and copy it. | Free-plan requests are rate-limited; check your [account limits](https://console.groq.com/settings/limits). Do not assume every listed model is free or enable paid upgrades unintentionally. |

Never put keys in chat, code, screenshots or recordings. Revoke exposed keys at
the provider. Model listing filters the catalog to supported text models.

The key is kept only in React page memory: no database, local/session storage,
cookies or backend credential vault. Reload, sign-out or **Disconnect AI** forgets
the connection. In-flight requests may retain credentials until they finish;
browser memory is not immune to XSS/extensions or guaranteed secure erasure.
Disconnect cancels local feedback waits but cannot undo a request already accepted
or billed by a provider. Revoke the API key at the provider to invalidate it.
Use HTTPS for deployment and avoid putting credentials or personal data in code.

In ordinary solo/room practice, save a plan and click **Preview content for AI**.
The preview contains exactly the learner content sent: public problem title and
statement, saved restatement/plan, and current source code. No hidden tests,
references, authored hints, room chats or account identifiers are forwarded.
Separate per-request consent is required; editing code or changing model/connection
invalidates the preview. System instructions request advisory observations,
questions and one next step, not a solution or correctness certification.
The app does not execute AI output or assign grades.

The provider receives this content under its own API data policies:
[OpenAI](https://developers.openai.com/api/docs/guides/your-data),
[Gemini](https://ai.google.dev/gemini-api/terms), and
[Groq](https://console.groq.com/docs).
OpenAI requests set `store: false`, which is not a promise of zero provider
retention. Review Gemini's free/paid-tier data terms before sending real content.

All active study sessions and transfer problems reject AI on the backend;
study workspaces do not offer coaching, even in their scaffolded condition.
The pilot protocol remains unchanged. Assistance events are logged separately
from hint tiers with provider/model, timestamps and requested/completed/failed
status (latest 100 events); keys, prompts and responses are not saved in that log.
Feedback itself is transient. Rate limits are five connect/analysis requests per
minute per account, one concurrent request per backend process, a 12-second
provider timeout and a 1,200-output-token cap. These are not a monetary budget:
configure API spending/quota controls at the provider. There are no automatic
provider retries; a failed/timed-out call may still cost money.

Current code uses OpenAI Responses, Gemini generateContent and Groq chat completions.
Groq's documented strict-schema models use structured outputs; supported Llama
models use JSON-object mode plus the same server-side feedback validation.
Unsupported/inactive/agent/audio models are not offered. Malformed output is an
explicit error, not a trigger for an automatic retry or paid fallback.
Credential/permission/quota/refusal/incomplete-output errors stay explicit,
never simulated successful feedback. Real provider acceptance needs your own
working API key and quota; do not paste keys into chat.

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

Plans, hint usage, run/submission counts and reflections persist privately in
Firestore through the API. An optional plan self-review saves two manual dry runs
(input, expected output, trace/result), an edge case and correctness reasoning.
Saving is not correctness approval; there is no automated natural-language grader.
Saving a plan without a review clears its older review, so revised plans do not
inherit old evidence. The review is private and snapshotted with each attempt.
Code is not retained when leaving a workspace or reloading. Returning to the
problem list and resetting code require confirmation. Completed attempts are
persisted by the backend. The learning panel shows per-problem evidence counts
and time from first saved plan to first full pass, not a learning-outcome grade.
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
navigation, private/public/invite room calls, plan gating, progressive hints,
failed-submission reflection, room chat/problem changes, theme persistence, and preservation
of editor code during theme changes.
Firebase and Monaco are replaced with test fixtures only within test files.

For live acceptance, verify account creation and sign-in, both problems, sample
and hidden execution, wrong-answer/runtime feedback, persistent attempts, and
cross-account isolation. See the backend README for the full setup and runner
quota considerations.
