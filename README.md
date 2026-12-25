# Operant AITAM

Two AI teams you can see, talk to and give work to, in one repository:

- **NETRA**, an AI security team on Google ADK. It scans code, drafts fixes and reports, and you approve.
- **Operant**, an AI office for founders. Its agents draft marketing, sales and product work, and Co-Operant, the AI
  co-founder, runs the internal part of it.

Around them: **operators** (repeatable ADK jobs), **n8n workflows** that run them on a schedule or an event, and firmware
for a desk companion.

## NETRA

An AI security team you can see, talk to and give work to. NETRA scans code for exposed keys and risky patterns,
drafts fixes for you to approve, and shows its AI employees at work in a 3D office.

The Meridian Commerce workspace is sample data: its people and history are made up.
Scans, uploads, AI answers and everything on the Integrations page are live.

## Run it

**On Windows:** install [Python](https://www.python.org) 3.12 or newer and [Node.js](https://nodejs.org), then open
`start-netra.cmd`. It sets everything up the first time, asks for your Gemini key and opens NETRA in your browser.
Keep its window open while you use NETRA.

**By hand,** on any system:

```sh
cp .env.example .env                   # then add your GEMINI_API_KEY
cd frontend && npm ci && npm run build
cd ../backend && python -m venv .venv  # then activate it
pip install -c constraints.txt ".[dev]"
python -m app                          # http://localhost:3000
```

**With Docker,** including PostgreSQL, Redis and a scan worker: fill in `NETRA_PASSWORD`, `NETRA_STORAGE_KEY` and
`POSTGRES_PASSWORD` in `.env`, then run `docker compose up --build`.

While changing the screens, keep the backend running and use `npm run dev` in `frontend`.

## Run Operant

Needs Node.js 24 or newer. It answers this computer only, at <http://127.0.0.1:48125>.

```sh
cd frontend && npm ci && npm run build:operant
cd ../services/operant && npm start
```

Choose **Meet Co-Operant in a sample business** to look around without an account. Every business, person and message in
the samples is fictional. See [docs/operant.md](docs/operant.md).

## Automate it

```sh
curl -u me:$NETRA_PASSWORD -X POST http://localhost:3000/api/operators/daily-brief/run
```

| Operator | What it does |
| --- | --- |
| `daily-brief` | What is open, what waits for a decision and what is being watched |
| `secret-response` | Exposed keys, where else they are used and what they reach |
| `release-gate` | Checks code, containers and keys before a release |
| `compliance-evidence` | Collects approvals, the audit log and personal data findings |

[automation/n8n](automation/n8n/README.md) has five ready workflows that use them.

## How it is organised

| Folder | What is in it |
| --- | --- |
| `backend/app/agents` | The AI team on Google ADK: agents, tools and coordination |
| `backend/app/scanning` | The scanner: rules, masking, fixes, git history and extra engines |
| `backend/app/api`, `services`, `core` | Web addresses, what each one does, and settings and access |
| `backend/app/storage`, `worker` | Database, encrypted files and the Celery worker |
| `backend/app/agents/operators.py` | Repeatable ADK jobs for schedules and automations |
| `automation/n8n` | n8n workflows and how to set them up |
| `services/operant` | Operant's accounts, drafting, Co-Operant and voice server |
| `frontend/src/operant` | Operant's screens and rules |
| `devices` | Firmware for the desk companion |
| `frontend/src/app` | Layout, navigation and theme |
| `frontend/src/features` | One folder per part of the product: office, chat, team, security and so on |

[docs/architecture.md](docs/architecture.md) explains how the parts work together and which technologies are on by
default. [docs/agents.md](docs/agents.md) explains the agents.

## Access

NETRA accepts connections from this computer only. To host it, set `HOST=0.0.0.0` and `NETRA_PASSWORD`; the browser
then asks for that password (any username). `NETRA_VIEWER_PASSWORD` adds a second password that can look but not change
anything. Put HTTPS in front of it when it is reachable from outside.

## Connect your code

Open **Integrations**, type a repository such as `owner/name` under GitHub, GitLab or Bitbucket, and press **Add**.
Private repositories need a read-only token in `.env`; see [docs/architecture.md](docs/architecture.md).

## Connect other services

Each card on **Integrations** names the lines it needs in `.env`. Fill them in, then press **Connect**; no restart is
needed. A service shows as connected only after NETRA has really used it. Use keys that can only read.

| Service | What NETRA checks |
| --- | --- |
| AWS | Public S3 buckets, access keys older than 90 days, root user without MFA |
| Azure | Public storage, SSH or remote desktop open to the internet, app secrets about to expire |
| Google Cloud | Public buckets, service account keys older than 90 days |
| PostgreSQL, MySQL | Encryption, passwords and user rights. Tables are never read |
| MongoDB Atlas | Access from anywhere, missing backups |
| Docker images | Keys left in the image, running as root. Public images need no key |
| Kubernetes | Privileged containers, plain-text secrets. Needs `kubectl` |
| Terraform Cloud | Secrets stored as readable variables |
| Document storage | Personal data and keys in the text files of one folder |
| Slack, Teams, email, n8n | Receive a message for each new critical or high issue, without the key itself |

Services are checked again every hour. Parts that could not be read are listed on the card. Google Cloud, Kubernetes and
Document storage need files or programs of this computer, so they are not set up for Docker.

## Talk

Press **Talk**, or type "call Guhya", and allow the microphone. Chrome or Edge turns speech into text, Gemini answers
with masked scan results, and the browser reads the answer aloud. To use a Bolna agent instead, set `BOLNA_API_KEY` and
`BOLNA_AGENT_ID` in `.env`.

## Check your own code

```sh
cd backend
python -m app.cli scan ../path/to/repository --fail-on high
```

It reads a git repository, including its history, lists what it found with key values hidden, and returns an error code
when something is at least that serious, so a CI job can stop.

## Tests

| Where | Command |
| --- | --- |
| `backend` | `python -m pytest` and `ruff check .` |
| `frontend` | `npm run build` and `npm run build:operant` |
| `services/operant` | `npm test` |

None of them needs a Gemini key. CI runs all of them, builds the Docker image and has NETRA scan this repository.
