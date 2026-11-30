# AGENTS.md

Guidance for an agent working in this repository. Read this before changing code.

## What this is

A restaurant reservation agent: a browser conversation that fills a slot object, a
FastAPI backend that computes what the room can actually seat, and a staff queue
where a human approves or rejects. The customer page is the restaurant's whole page:
the reservation block at the top, then the story, the menu and the room. The teammate
who owns the marketing site shared a Figma file that holds only the reservation frame,
so the sections below it are this repo's own design.

The design, including the places it deliberately departs from the original brief,
is in `docs/superpowers/specs/2026-10-10-reservation-agent-design.md`. Read it, and
update it when behaviour changes, because a spec that contradicts the code is worse
than no spec. The container setup is in
`docs/superpowers/specs/2026-11-30-docker-dev-environment-design.md`.

## Running and testing

```bash
docker compose up                                     # API on 8000, app on 5173

docker compose run --rm web npm run test:state
docker compose run --rm web npm run typecheck
docker compose run --rm api python -m pytest
docker compose run --rm api python -m pytest -m live  # costs real quota
```

Docker is the only supported way to run and test; `dev.sh` is gone. The images carry
the dependencies and the source arrives by bind mount, so a source edit needs no
rebuild, but a change to `requirements.txt` or `package.json` needs
`docker compose build`. Never install Python packages globally on this machine. The
api image keeps them in `/opt/venv`.

The whole repo mounts at `/app` in both services, not each subdirectory, because both
suites resolve `shared/validation-cases.json` from the repo root and `config.py`
derives `REPO_ROOT` from its own path. Anonymous volumes shadow the host's Windows
`backend/.venv` and `frontend/node_modules` so their binaries never enter Linux.

## The customer page

`ChatPage` composes a fixed `SiteHeader`, the reservation block, three marketing
sections and `SiteFooter`. The reservation block is the Figma frame: `HostCard` at
352px, the conversation card at 928px, `EveningPanel` at 284px, under a 100px header.
Those widths are asserted by the browser check, so changing one is a deliberate act.

`ChatPanel` still owns the whole turn flow. `PipDeck` renders quick answers under the
agent's last question and `EveningPanel` renders the running summary; neither owns
state. Every restaurant fact on the page comes from `/api/config` through
`useRestaurantConfig`, which shares one request across all of them.

Browser checks live outside the repo, in `C:/Users/jbnou/pw-scratch/marios-stage{1,2,3}.mjs`,
run with `node` against the dev servers. They use the cached Playwright Chromium rather
than adding a dependency here. See the trap below about isolating the database first.

## Invariants worth not breaking

These are the load-bearing decisions. Changing one silently changes what the system
guarantees.

- The browser owns slot state. The server never writes to `localStorage`, and slot
  updates arrive as structured output, never as a tool call the model can invoke.
- The model never sees `submitted` or the session id. `toChatPayload` is what
  enforces that, by returning a narrower type rather than deleting a field.
- Only two keys are persisted: `reservation_state` and `reservation_session_id`. The
  transcript lives in React state and is purged from storage on load. A test asserts
  the exact key set, so a new persisted field fails the suite.
- Availability is computed, never recalled. Every time the agent offers comes from
  `availability.py`. If you find yourself letting a model name a time, stop.
- The prompt's availability block describes the draft from *before* the customer's
  message, so it is missing or stale on any turn that changes date, time, party or
  type. `/api/chat` re-resolves and states the answer itself on those turns. A reply
  that promises to check is never the last word.
- `no_table` has two causes: the room cannot seat the party, or the requested seating
  type cannot. `SlotStatus.capacity` is the largest table of the requested kind, and
  the wording must name whichever limit binds. No booth seats more than 6, so "the
  largest table seats 8, so I cannot seat 8" is the bug, not the answer.
- A `booked` turn drops `time`; a `no_table` turn keeps it. The time is only the
  problem when that seating is full.
- Merge rule: a non-empty slot changes only when the model lists it in `changed`.
  Fill-only breaks corrections; blind overwrite lets a hallucination destroy an
  earlier answer.
- Slot validation exists twice, in `frontend/src/state/validation.ts` and
  `backend/app/validate.py`, on purpose. `shared/validation-cases.json` is asserted
  by both suites. Change a rule in one language and the other fails, which is the
  point. Update the JSON when you change a rule.
- A `pending` row holds its table. Availability counts `pending` plus `official`, so
  a rejection is what frees a table.
- Approval is silent. The customer was told at submission that the table was theirs.
  Rejection is the only decision that sends an email.
- Submission is idempotent per session, checked server-side as well as by the
  browser's latch.
- Quick answers never write a slot. Every chip and field in `PipDeck` ends in the same
  `send()` the textarea calls, so extraction, the merge rule and `isValid` still apply.
  A pip that set state directly would be a second write path around all three.
- `pips.ts` matches asking sentences only, never the whole reply. Otherwise "I have your
  name as John" puts a name field under a statement. Bare `number` and bare `table` are
  deliberately not keywords, because "number of guests" and "a table for four" are party
  questions.
- `EveningPanel` and `ConfirmCard` read state, never the agent's prose. That is what stops
  either of them agreeing with a reply that got something wrong.

## Provider facts learned the hard way

Verified against the live APIs, and each one cost a failed call to discover.

- Cohere's structured output rejects `pattern` ("unsupported patterns: '^, $, ?=,
  ?!'") and rejects `minimum` on an integer. The schema in `llm.agent_output_schema`
  is therefore enums only, which is stronger where it applies: the decoder cannot
  emit "7pm" because "7pm" is not in the list of seating times.
- LangChain's `ChatGroq.with_structured_output` defaults to `method="function_calling"`,
  which is tool calling. It is pinned to `json_schema` with `strict=True` because the
  brief forbids slot updates arriving as tool calls.
- LangChain's Groq binding wants an OpenAI-format tool dict, not a bare JSON Schema.
  Passing the schema directly raises `ValueError: Unsupported function`.
- Prompt Guard 2 returns a probability as a string, not a label. Benign reservation
  text scores around 0.0004, an injection around 0.999. The threshold is 0.5, sitting
  in an empty gap. A `label == "unsafe"` check would silently never fire.
- Command A+ resolves relative dates unreliably. It was given "today is Sunday
  2026-10-11" in the prompt and still answered that October 12 was a Saturday. The
  prompt now carries a 14-day calendar with closed days marked, which fixed the
  closed-day case but not "this Saturday" from a Sunday, where the model asks for
  clarification instead. That is accepted behaviour, not an open bug.
- Measured per structured turn: Groq about 1.8s, Cohere 4.5s to 13.7s. The brief's 3
  second fallback threshold was written before anything was measured and would have
  abandoned most Cohere turns, so the default is 15000ms.
- Command A+ announces bookings it did not make. Told in the prompt never to say or
  imply that a reservation exists, it returned "Your reservation for Saturday the 17th
  at 19:00 for 4 has been confirmed" and, on another turn, "Your reservation ... is
  set; you can still add a phone number if you like". It also asked which seating type
  the customer wanted after every required field was filled and the customer had said
  "yes". `/api/chat` writes nothing, so both are now caught server side and replaced
  with a line about the card; the sentences are in `tests/test_confirmation_gate.py`
  verbatim. Treat an instruction in a prompt as a preference, not a guarantee.
- Speech is decoupled from input mode: the host speaks every assistant reply in both
  Text and Voice mode, including the greeting on page load, so reloads cost TTS calls.
  Mute is the control that stops them. Edge TTS is free and is what runs when no
  ElevenLabs key is configured.
- ElevenLabs answers a voice id pasted into `ELEVENLABS_API_KEY` with 401
  `invalid_api_key`. Keys are long `sk_` strings; voice ids are 20 characters of mixed
  case such as `21m00Tcm4TlvDq8ikWAM`. `/api/speech/capabilities` still advertises the
  provider in that state because it can only see that a key exists, so both halves
  degrade at call time instead: synthesis to Edge TTS, and the recorder to browser
  recognition on the first 502 from `/api/stt`.
- Edge TTS is an unofficial websocket and it has stalled before: the request was
  accepted, no audio arrived, and the call ran out its timeout. That is why the
  browser's own speech synthesis sits behind it and why `/api/tts` answers 502 rather
  than an empty 200. It succeeds now, verified with no ElevenLabs key configured:
  200, `x-tts-provider: edge-tts`, `audio/mpeg`.
- Both ElevenLabs paths are verified working with the key now in `.env`. `/api/tts`
  answers 200 with `x-tts-provider: elevenlabs` and 33897 bytes of `audio/mpeg`, and
  feeding that same audio back to `/api/stt` returns the sentence verbatim. A probe
  upload of a pure tone answers 502 `stt_unavailable`, because Scribe returns 200 with
  empty text and the endpoint maps empty to None. That 502 is not an auth failure.

## Environment traps

- The Cohere key here is a trial key: a rolling window of 20 calls that replenishes,
  and 1000 calls a month. Do not run the live suite in a loop, and do not write a
  test that calls a provider when a deterministic one will do.
- `tsc` needs a few hundred MB. It now runs in the web container, but this machine has
  exhausted its commit charge before, at which point host node processes die with
  "Zone Allocation failed" at around 130MB and it looks like a project failure. Check
  free memory before blaming the build.
- `uvicorn --reload` does not reload here. It logs "Reloading..." and keeps the old
  worker: reproduced with StatReload and with WatchFiles, with and without
  `--timeout-graceful-shutdown`, and with no client connected at all. A minute later
  the worker PID is unchanged and still answering with the code from before the edit,
  so a fix looks like it did nothing. The api container runs without `--reload`; run
  `docker compose restart api` after a backend change and believe the process list
  rather than the log.
- A published port that is already allocated fails `docker compose up` before either
  service starts. `docker compose ps` shows what is running, and `docker compose down`
  clears a stack left over from an earlier run.
- Never commit `.env`, `backend/reservations.db`, `backend/outbox/` or
  `backend/.venv/`. All four are gitignored; do not un-ignore them. `.env` and
  `.env.example` sit at the repo root, and the bare `load_dotenv()` in `config.py`
  walks up from `backend/app/` and takes the first match, so a stray `backend/.env`
  would silently shadow the root one. `.dockerignore` excludes `.env` too, so no image
  layer can contain a key.
- `NO_PROXY` on this machine includes `[::1]`, and httpx parses that as host `[` with
  port `:1]`. Anything constructing a client dies with
  `httpx.InvalidURL: Invalid port: ':1]'`, which looks like a code fault and is not one.
  Probed directly: the bracketed form fails, the bare `::1` is accepted and means the
  same thing. The container environment does not inherit the host's list, so this no
  longer reaches the app or pytest. It still bites an httpx client run on the host.
- Mailgun is live in `.env`: the key, the sandbox domain and `EMAIL_FROM` are all
  filled, so `/api/health` reports `email_transport: mailgun` and a submission from the
  running stack sends real email. The sandbox delivers only to its authorized recipients
  and refuses every other address, so a test booking to a made-up address produces a
  successful reservation and no receipt. Before driving the UI with test data, run a
  second api container with
  `-e MAILGUN_API_KEY= -e DATABASE_PATH=backend/.probe.db -e OUTBOX_DIR=backend/.probe-outbox -p 8001:8000`.
  Compose `-e` overrides `env_file`, so this works without touching `.env`. Check
  `/api/health` says `outbox` before the first submission, and delete the probe files
  afterwards.
- Vite binds `0.0.0.0` in the container and publishes 5173, so `localhost` and
  `127.0.0.1` both reach it from the host. Its watcher polls, because a Windows bind
  mount does not deliver inotify events into the container.

## Conventions

- No em dashes anywhere, including in comments, commit messages and documentation.
- Comments explain why, not what. A comment that restates the code gets deleted.
- Do not add error handling for cases that cannot occur. Validate at boundaries: the
  HTTP edge, `localStorage` reads, and model output.
- Prefer the standard library and the platform over a new dependency. The frontend
  test suite runs on `node --test` with type stripping rather than a test framework,
  and the email transports use `urllib` rather than an SDK.
- TypeScript source imports use explicit `.ts` extensions so the same files run under
  Node's type stripping and Vite.

## Not built yet

- `scripts/latency.py` and `scripts/seed.py`, both presentation deliverables.
- Mailgun auth is verified, delivery is not. `GET /v3/domains` answers 200 and lists the
  sandbox domain as `active`, and `GET /v5/sandbox/auth_recipients` lists one activated
  recipient, so the key, the domain and the sender are known good. No message has been
  sent through `POST /v3/<domain>/messages` and read on the other side, and the outbox
  transport is what has been observed working end to end, writing `.eml` files. The
  request shape was checked against Mailgun's published API reference and their own
  Python example: HTTP Basic with the literal username `api`, and
  `from`/`to`/`subject`/`text` as form fields rather than JSON. The authorized recipients
  list lives under `/v5`; the `/v3` path answers 404. A sandbox domain only delivers to
  its five authorized recipients, and only after each accepts the invitation, so a
  verified domain is what mails a real customer.
