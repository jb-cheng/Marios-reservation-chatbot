# Mario's Ristorante Italiano

<div align="center">

<img src="assets/banner.png" alt="Mario's Ristorante Italiano, Reservation Agent. A booking taken by conversation, checked against the room." width="100%">

**A conversational restaurant reservation system with staff approval and real-time availability checks.**

[![Python](https://img.shields.io/badge/Python-3.11+-242d27?style=flat-square&logo=python&logoColor=white)](backend/requirements.txt)
[![Node](https://img.shields.io/badge/Node-22.18+-242d27?style=flat-square&logo=nodedotjs&logoColor=white)](frontend/package.json)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.115+-b99a61?style=flat-square&logo=fastapi&logoColor=white)](backend/app/main.py)
[![React](https://img.shields.io/badge/React-19-b99a61?style=flat-square&logo=react&logoColor=white)](frontend/src/pages/ChatPage.tsx)
[![Tests](https://img.shields.io/badge/tests-267_passing-b99a61?style=flat-square)](#testing)
[![Keys](https://img.shields.io/badge/API_keys-optional-242d27?style=flat-square)](#4-configure-api-keys-optional)

[Overview](#overview) · [Getting started](#getting-started) · [Preview](#preview) · [Features](#features) · [Architecture](#architecture) · [Testing](#testing) · [Status](#status)

</div>

## Overview

Mario's Ristorante Italiano is a restaurant reservation application that uses a conversational agent to collect booking details and check table availability. Customers can enter reservation requests through text or voice. The agent identifies the required information, asks follow-up questions for missing details, and provides suggested responses for common questions.

The reservation interface displays the current booking details alongside the conversation. Customers can specify the date, time, party size, seating preference, and reservation name. Previously entered information can be updated through subsequent messages without restarting the booking process. Reservation progress is also preserved when the page is reloaded or revisited.

Once all required information has been collected, the application displays a reservation summary for review. Submitting the booking creates a pending reservation and sends a confirmation email. A restaurant staff member must then approve or reject the request through the administrative interface. If the requested table cannot be accommodated, the customer receives an email containing alternative available times.

<div align="center">

## Integrations
<img src="assets/providers.png" alt="Optional API providers: Cohere for the language model, Groq as fallback and guardrails, ElevenLabs for speech, and Mailgun for email." width="100%">

</div>

The application runs without any of these credentials, using a deterministic provider that returns predefined responses. Adding a key enables the corresponding capability, and each one has a fallback: language model requests move to the next configured provider, speech falls back to Edge TTS and then to the browser, and email is written to local `.eml` files. Keys are set in `.env` at the repository root, as described in [Configure API Keys](#4-configure-api-keys-optional).

## Getting Started

### Prerequisites

| Requirement | Version | Purpose |
| --- | --- | --- |
| Node | 22.18 or newer | Required to run the frontend tests directly through Node's built-in TypeScript type stripping. |
| Python | 3.11 or newer | Required for the backend and its dependencies. |
| Git Bash | Recent version | Required to run `dev.sh` on Windows. macOS and Linux can use their default shell. |

An API key is not required to run the application. Without external provider credentials, the application uses a deterministic provider that returns predefined responses.

### 1. Clone the Repository

```bash
git clone https://github.com/jb-cheng/Marios-reservation-chatbot.git
cd Marios-reservation-chatbot
```

### 2. Install the Backend Dependencies

```bash
cd backend
python -m venv .venv
.venv/Scripts/python.exe -m pip install -r requirements.txt   # Windows
# .venv/bin/pip install -r requirements.txt                   # macOS and Linux
cd ..
```

### 3. Install the Frontend Dependencies

```bash
cd frontend
npm install
cd ..
```

### 4. Configure API Keys (Optional)

The application can run without external API keys. To use an external language model provider, copy `.env.example` to `.env` in the repository root and configure the required environment variables before starting the server. Available settings and their descriptions are documented in the example file.

```bash
cp .env.example .env
```

The backend reads `.env` from the repository root regardless of which directory the server is started from. Relative paths inside it, such as `DATABASE_PATH`, are also resolved against the repository root.

Example .env file:

```env
LLM_PROVIDER=cohere
COHERE_API_KEY=...
COHERE_MODEL=command-a-plus-05-2026
GROQ_API_KEY=...
GUARDRAILS_ENABLED=true

ELEVENLABS_API_KEY=sk_...
ELEVENLABS_VOICE_ID=21m00Tcm4TlvDq8ikWAM

MAILGUN_API_KEY=...
MAILGUN_DOMAIN=...
EMAIL_FROM=...
```

`LLM_PROVIDER` determines which provider is prioritized in the provider chain. If the selected provider is unavailable or incorrectly configured, the application attempts to use the next available provider.

The script `backend/scripts/list_models.py` lists the model IDs available to the configured Cohere account. It can be used to verify model availability before setting `COHERE_MODEL`.

Voice functionality is accessible through the Voice tab or by opening the application with `?mode=voice`. Setting `ELEVENLABS_API_KEY` enables ElevenLabs for speech synthesis and recognition. The `/api/speech/capabilities` endpoint reports the available speech providers to the frontend.

`ELEVENLABS_API_KEY` and `ELEVENLABS_VOICE_ID` are different values. The API key is the long `sk_` string found under Profile, API Keys on the ElevenLabs site. The voice ID is a separate 20-character identifier, such as `21m00Tcm4TlvDq8ikWAM`. Placing a voice ID in the key field causes every speech request to fail with `401 invalid_api_key`. Without an ElevenLabs key, speech synthesis falls back to Edge TTS and then to the browser's own voice, and transcription falls back to browser speech recognition.

`MAILGUN_API_KEY` can be left empty during development. In this configuration, the receipt and rejection emails are saved as `.eml` files in `backend/outbox/` rather than being sent to an external email address.

### 5. Run the Application

From the repository root, run:

```bash
./dev.sh
```

The backend API runs on port `8000`, and the frontend development server runs on port `5173`. Both processes can be stopped with `Ctrl+C`.

The following routes are available:

- `http://localhost:5173/` for the reservation interface.
- `http://localhost:5173/admin` for the staff queue.

The SQLite database and email outbox directory are created automatically when first required.

Alternatively, the backend and frontend can be started in separate terminals:

```bash
cd backend && .venv/Scripts/python.exe -m uvicorn app.main:app --port 8000
cd frontend && npm run dev
```

The backend must be restarted after modifying its source files or changing `.env`. The current `--reload` configuration does not reliably replace the existing worker process in this environment, so restarting the server is necessary for changes to take effect.

### Troubleshooting

| Symptom | Cause |
| --- | --- |
| `node --test` cannot parse the `.ts` tests | The installed Node version is older than 22.18. Type stripping is enabled by default starting with Node 22.18.0 and 23.6.0. |
| Every response comes from the deterministic provider | No provider API key is configured, or the required provider packages are missing. The packages are listed in `requirements.txt`. |
| Backend changes do not appear | The existing worker process has not been replaced. Restart `dev.sh` and verify that the previous process has stopped. |
| The frontend cannot connect to the backend | Vite binds to `[::1]`. Access the application through `http://localhost:5173` rather than `127.0.0.1:5173`. |
| `httpx.InvalidURL: Invalid port: ':1]'` | `NO_PROXY` contains `[::1]`, which httpx incorrectly parses as a hostname and port. `dev.sh` removes the brackets. When running pytest manually, use `NO_PROXY=localhost,127.0.0.1`. |
| Port 8000 remains occupied by a process not listed by `tasklist` | A child process may have inherited the listening handle. Identify and terminate the remaining Python processes using their start times. |
| A test booking succeeds but no email is received | Mailgun's sandbox domain only delivers messages to authorized recipients. Leave `MAILGUN_API_KEY` empty to save email messages as `.eml` files in the local outbox. |

## Preview

<div align="center">

<img src="assets/reservation-desktop.png" alt="Text mode with a full draft: the host card, the conversation, and the evening summary beside a Confirm booking button" width="100%">

<sub>Text mode displaying the conversation, reservation details, and booking confirmation.</sub>

</div>

<table>
<tr>
<td width="50%"><img src="assets/reservation-voice.png" alt="Voice mode: the 3D host speaking, quick answers for the evening and the party size, and a push to talk pad"></td>
<td width="50%"><img src="assets/admin-queue.png" alt="The staff queue: one pending booking on table B2 with Approve and Reject buttons"></td>
</tr>
<tr>
<td align="center"><sub>Voice mode with a 3D host whose mouth movement follows the audio output.</sub></td>
<td align="center"><sub>Administrative interface at <code>/admin</code>, with reservation updates delivered through server-sent events.</sub></td>
</tr>
</table>

## Features

### Conversation

- Reservation details can be extracted from free-text messages in any order.
- Existing reservation details can be corrected through a merge rule. A non-empty field is updated only when the model includes it in the `changed` output.
- Suggested responses are displayed beneath the agent's questions. Selecting a suggestion uses the same `send()` function as the text input, ensuring that extraction, merging, and validation are applied consistently.
- The reservation summary is generated from the current application state rather than the agent's responses.
- A confirmation card displays the collected reservation details before submission.
- Reservation state is stored using two `localStorage` keys: `reservation_state` and `reservation_session_id`. A test verifies that these are the only persisted keys.

### Voice

- Push-to-talk input with speech recognition. Recognized text is added to the conversation.
- A 3D host rendered using `three`, with mouth movement synchronized to the root mean square (RMS) amplitude of the audio being played.
- Speech synthesis uses the following fallback order: ElevenLabs, Edge TTS, and the browser's built-in `speechSynthesis` API.
- Speech recognition falls back to the browser's implementation when the first server upload fails.
- Audio is enabled by default. A single control mutes both speech input and output.

### Restaurant Availability

- Reservations are accepted from 16:00 until the last seating at 21:00. The restaurant is closed on Mondays.
- Reservations can be made up to 90 days in advance for parties of 1 to 20.
- The floor plan supports booth, patio, and standard seating, with separate capacity limits for each seating type.
- Booth seating is limited to a maximum of six people. When a party exceeds a seating capacity, the agent identifies the applicable restriction.
- When a requested time is fully booked, the agent retains the requested date and asks about another time. If the requested date cannot accommodate the reservation, the date is removed from the current booking state.
- The language model receives a 14-day availability calendar with closed days identified.

### Staff Queue

- Reservation updates are delivered through server-sent events (SSE). The frontend refetches the queue when the page regains focus if the event stream disconnects.
- Approving a reservation moves it to the official reservation list.
- Rejecting a reservation releases the assigned table and sends the customer an email.
- Reservation submission is idempotent per session. This is enforced by both the frontend and backend.

### Guardrails

- Prompt Guard 2 evaluates each customer message before it reaches the language model. It returns a probability score rather than a classification label.
- The configured threshold is `0.5`. Benign reservation messages typically score around `0.0004`, while prompt injection attempts score around `0.999`.
- An additional safeguard can be enabled to evaluate the model's output.
- A server-side confirmation gate replaces responses that claim a booking has been made. The `/api/chat` endpoint does not write reservations to the database, so a language model response cannot independently confirm a booking.

## Tech Stack

| Layer | Technology |
| --- | --- |
| Frontend | React 19, TypeScript 6.0, Vite 8, Tailwind CSS 4 |
| Motion and 3D | framer-motion 14, three 0.187 |
| Routing | react-router-dom 7 |
| Backend | FastAPI 0.115+, Uvicorn 0.30+, Pydantic 2.7+ |
| Providers | langchain-cohere 0.6+, langchain-groq 1.1+, groq 0.37+ |
| Speech | ElevenLabs, edge-tts 7.2+, Web Speech API |
| Storage | SQLite through the Python standard library |
| Email | Mailgun through `urllib`, or `.eml` files in a local outbox |
| Tests | pytest 8, `node --test` with type stripping |
| Lint | oxlint 1.81 |

## Architecture

The application is based on three main design decisions.

### Client-Side Reservation State

Reservation fields are maintained in the browser's `localStorage` and included with each conversation request. The language model returns structured field updates rather than executing tools or modifying the database directly. The backend does not persist conversation state or reservation details during chat requests.

This approach allows customers to resume an incomplete reservation after reloading the page. Only the reservation fields and session identifier are persisted; the conversation transcript is not.

### Availability Calculation

Table availability is calculated from the restaurant's floor plan and current database occupancy rather than being generated by the language model. The floor plan is defined in `floor_plan.py` and contains 12 tables, each with a fixed seating type and capacity.

The `availability.py` module compares the floor plan against existing reservations in SQLite whenever availability is requested. Consequently, alternative times are based on the actual availability of the restaurant's tables.

### Staff Approval

Submitting a reservation creates a `pending` database entry and temporarily holds the assigned table. Staff members review pending reservations through the `/admin` interface and either approve or reject them.

Approval moves the reservation to the official list without sending another email, since the customer has already received a confirmation receipt upon submission. Rejection releases the table and sends an email containing alternative times calculated from the current availability.

```mermaid
flowchart LR
    subgraph Browser
        S["Slot state<br/>localStorage"]
        M["Validate and merge"]
    end
    subgraph API["FastAPI"]
        G["Prompt Guard 2"]
        C["Provider chain<br/>Cohere, Groq, deterministic"]
        A["Availability<br/>floor plan + occupancy"]
        D[("SQLite")]
    end
    Q["Staff queue<br/>/admin"]
    E["Rejection email"]

    S -->|"POST /api/chat"| G
    G --> C
    A -->|"what the room can seat"| C
    C -->|"structured slots"| M
    M --> S
    S -->|"POST /api/submit"| A
    A --> D
    D -->|"SSE"| Q
    Q -->|approve| D
    Q -->|reject| E
```

Reservation validation rules are implemented separately in `frontend/src/state/validation.ts` and `backend/app/validate.py`. Both implementations are tested against the same cases in `shared/validation-cases.json`. This ensures that changes to the validation rules are reflected in both the frontend and backend test suites.

### Project Structure

```text
backend/app/
  main.py            HTTP endpoints for chat, availability, submission, admin and speech
  availability.py    Availability calculations for the restaurant
  floor_plan.py      Definitions for the 12 tables, including seating types and capacities
  llm.py             Provider chain and structured output schema
  prompts.py         System prompt, calendar and availability information
  validate.py        Reservation validation rules
  storage.py         SQLite storage for pending and official reservations
  guardrails.py      Prompt Guard 2 and output safeguard
  speech.py          ElevenLabs and Edge TTS integration
  email.py           Mailgun integration and local email outbox
frontend/src/
  components/        ChatPanel, HostCard, PipDeck, EveningPanel, ConfirmCard
  state/             Slot types, merge rules, validation, storage and quick answers
  speech/            Audio recording, playback and recognition uploads
  pages/             ChatPage and AdminPage
shared/
  validation-cases.json
assets/              Banner, provider logos and application screenshots
.env.example         Template for optional API keys, copied to .env
dev.sh               Starts the backend and frontend servers
```

## Testing

The frontend and backend test suites can be run separately.

```bash
cd frontend && npm run test:state && npm run typecheck
cd backend  && NO_PROXY=localhost,127.0.0.1 no_proxy=localhost,127.0.0.1 .venv/Scripts/python.exe -m pytest
```

Both suites run offline using deterministic test cases. The current total is **267 passing tests**. The frontend uses Node's built-in test runner with TypeScript type stripping, so no additional test framework is required.

### Backend Tests: 159 Passing

| Suite | Tests | Coverage |
| --- | --- | --- |
| `test_api.py` | 38 | API endpoints, submission idempotency and administrative decisions |
| `test_availability.py` | 30 | Floor plan availability calculations and seating types |
| `test_fake_provider.py` | 21 | Deterministic provider responses and information extraction |
| `test_confirmation_gate.py` | 14 | Replacement of responses that incorrectly claim a booking has been made |
| `test_config.py` | 12 | Application settings, service windows and reservation fields |
| `test_room_answer.py` | 10 | Seating capacity restrictions and corresponding response wording |
| `test_email_transport.py` | 8 | Mailgun request format and local email outbox |
| `test_speech_api.py` | 8 | Speech capabilities and the `/api/tts` and `/api/stt` endpoints |
| `test_speech_providers.py` | 8 | Speech synthesis and recognition fallback behaviour |
| `test_prompt_rendering.py` | 5 | Calendar, availability information and current date |
| `test_validate_parity.py` | 5 | Shared validation cases against `validate.py` |

### Frontend Tests: 108 Passing

| Suite | Tests | Coverage |
| --- | --- | --- |
| `state.test.ts` | 30 | Reservation state merging, storage keys and transcript removal |
| `pips.test.ts` | 25 | Suggested responses for different questions |
| `hours.test.ts` | 13 | Service hours and reservation summary wording |
| `speech-lifecycle.test.ts` | 11 | Audio playback, recording and provider fallback |
| `site-navigation.test.ts` | 9 | Routing and multi-page application build |
| `avatar.test.ts` | 8 | Host model and animation |
| `confirmation.test.ts` | 7 | Confirmation card visibility and displayed reservation details |
| `validation-parity.test.ts` | 5 | Shared validation cases against `validation.ts` |

### Live Tests

Six tests require access to an external provider and consume API quota. They are excluded from the default test run through `pytest.ini`.

To run them separately:

```bash
cd backend && .venv/Scripts/python.exe -m pytest -m live
```

The Cohere API key used during development is a trial key with a rolling limit of 20 requests and a monthly limit of 1,000 requests. These tests should therefore be run selectively rather than repeatedly.

## Status

The application currently supports the complete reservation flow using the deterministic provider, without requiring external API keys. This includes text-based conversations, reservation field extraction and correction, availability calculations, session recovery after page reloads, staff queue updates, rejection emails, and browser-based voice interaction.

The following limitations remain:

- **ElevenLabs:** Integration has not been verified successfully. The development API key currently returns a `401` response, so speech functionality has only been tested through the fallback providers. Request formats were checked against the published OpenAPI specification.
- **Edge TTS:** Connections are currently rejected with a `403` response during the WebSocket handshake. Consequently, `/api/tts` returns a `502` response and the frontend uses the browser's speech synthesis instead.
- **Mailgun:** Authentication has been verified, but external email delivery has not been fully tested. The configured sandbox domain only delivers messages to authorized recipients. A verified domain is required to send emails to arbitrary customer addresses.
- **Relative dates:** Date interpretation is not always reliable. For example, Command A+ may request clarification when interpreting "this Saturday" if the current day is Sunday, even when the 14-day calendar is included in the prompt. This behaviour is currently accepted.
- **Unimplemented scripts:** `scripts/latency.py` and `scripts/seed.py` have not been implemented.

Contributors and coding agents should review [AGENTS.md](AGENTS.md) before making changes. It documents the application's key invariants, provider limitations identified during API testing, and environment-specific configuration issues.

The design decisions and deviations from the original project brief are documented in [docs/superpowers/specs/2026-10-10-reservation-agent-design.md](docs/superpowers/specs/2026-10-10-reservation-agent-design.md).

<div align="center">
<sub>Mario's Ristorante Italiano, its floor plan and its host are fictional.</sub>
</div>