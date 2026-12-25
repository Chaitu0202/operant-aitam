# Operant

```
frontend/src/operant  ──npm run build:operant──►  services/operant/public/index.html
                                                        │
Browser ── same address ──► services/operant ──┬── accounts.cjs       accounts and sessions, in SQLite
                                              ├── worker.cjs         drafts for assigned tasks      (Gemini)
                                              ├── cofounder-ai.cjs   Co-Operant's open answers      (Gemini)
                                              └── gotchi-voice.cjs   speech for the desk companion  (Windows)
```

## Who decides what

`cooperantRules.js` holds the rules. Co-Operant may start internal tasks and accept finished internal drafts. Anything
that costs money, reaches someone outside or is public waits for the owner. The model has no tools: it returns words and
at most one suggestion, which the owner has to accept.

## Settings

| Setting | Meaning |
| --- | --- |
| `OPERANT_AI_KEY` | Gemini key for drafting tasks. In the environment or in `.env.local` in the data folder |
| `OPERANT_DATA_DIR` | Where accounts are kept. Default: `%LOCALAPPDATA%\OperantLocal`, or the home folder |
| `OPERANT_PORT` | Default: 48125. The desk companion and saved logins belong to one address, so change it rarely |

## Sample data

Businesses, people, chats, prices and phone numbers are fictional. The numbers start with 0, which no Indian mobile does,
so nobody can be called by mistake. Shop and temple names on the maps come from OpenStreetMap, © OpenStreetMap
contributors, under the ODbL; their phone numbers were left out.

A workspace for sambrani cups gets the detailed client desk. Put “demo” in its company name to see a sample outreach day.

## Desk companion

| Folder | What it is |
| --- | --- |
| `devices/gotchi-app` | The Co-Operant face and voice app for the Gotchi, over USB |
| `devices/operant-eyes`, `devices/native-eyes` | Earlier versions with only the eyes |
