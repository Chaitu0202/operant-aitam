# Architecture

```
Browser (React, Three.js)
   │  /api
   ▼
FastAPI ── services ──┬── agents (Google ADK) ── Gemini
                      ├── scanning ── in this process, or on a Celery worker through Redis
                      └── storage ── in memory, or PostgreSQL plus encrypted files
```

One process serves the API and the built screens. Each layer only uses the ones below it: `api` checks input and calls
`services`, and `services` use `agents`, `scanning` and `storage`.

Operant is separate: a single page and a small Node.js server with SQLite, on this computer only. The two share the
frontend project and the 3D office, not data.

```
n8n ── /api/operators, /api/scan ──► NETRA ── alerts, with a secret ──► n8n
```

## What is used when

| Technology | When |
| --- | --- |
| React, TypeScript, Tailwind, Three.js | Always |
| Python, FastAPI | Always |
| Google ADK with Gemini | Always, for chat, calls, assigned tasks and new employees |
| Regex, entropy and custom rules | Always |
| Tree-sitter, Pygments | Always: reads the structure of Python and TypeScript files, and recognises languages |
| GitPython | When scanning a real repository, from the Integrations page or with `python -m app.cli scan` |
| PostgreSQL | When `DATABASE_URL` is set. SQLite works too. Otherwise the workspace lasts until a restart |
| Encrypted file storage | Together with the database. Encrypted files on disk (`NETRA_STORAGE_DIR`), not a cloud bucket |
| Redis, Celery | When `REDIS_URL` is set. Otherwise scans run inside the app |
| Bandit, Semgrep, Gitleaks, TruffleHog | When installed and named in `NETRA_ENGINES`. Install Semgrep on its own (`pipx install semgrep`): it needs older versions of libraries that Google ADK also uses. NETRA skips it on Windows |
| Docker, GitHub Actions, GitLab CI/CD | `Dockerfile`, `docker-compose.yml`, `.github/workflows/ci.yml`, `.gitlab-ci.yml` |

Not used:

- **LangGraph:** Google ADK does the same job.
- **shadcn/ui and React Three Fiber:** the screens have their own components, and the office uses Three.js directly.
  Changing either would mean rewriting screens that already work.

## Connected repositories

Adding a repository on the Integrations page downloads its newest code and last 50 commits over HTTPS, scans them, and
deletes the download. NETRA looks for new commits every 5 minutes (`NETRA_CHECK_MINUTES`) and scans again when there are
any. Every file is scanned; the app keeps up to 200 files (1 MB) to show, starting with those that have issues.

Public repositories need no key. For private ones, put a read-only token in `.env`: `GITHUB_TOKEN`, `GITLAB_TOKEN` or
`BITBUCKET_TOKEN`. `GITLAB_URL` points to your own GitLab server. NETRA only reads: after you approve a fix, change the
code yourself, and the issue closes when the next scan no longer finds it.

## Other connected services

`app/integrations/registry.py` lists every service with its settings and its check. To add one, write a function that
returns a `Report` and add it there; the page, hourly checks, findings and alerts follow from that. Keys are read from
`.env` when needed and are never saved, logged or sent to the browser. Alerts go out after a scan finds something new.

## Safety

- **Keys are masked** before anything is shown, logged, or sent to Gemini.
- **People approve fixes.** No agent can approve one or change code.
- **Two roles:** administrator, and an optional read-only viewer.
- **Saved files are encrypted** with `NETRA_STORAGE_KEY`, and so are scans on their way to a worker.
- **Audit log:** scans, approvals, tasks and changes to services are recorded.
- **Closed by default:** only this computer can connect until a password is set.

- **Password guessing is slowed down:** ten wrong passwords in a minute make that address wait. Behind a proxy, everyone
  shares the proxy's address, so limit sign-ins at the proxy as well.
- **Security headers** are on every response. `/api/health` says the app runs, `/api/ready` that its database answers.

## Limits to know about

- Run one app process. It holds the workspace in memory and saves it after each change. Add Celery workers, not app
  processes, when scans are slow.
- There is one shared workspace, with no accounts for individual people. Approvals are recorded for the role, not a
  named person.
