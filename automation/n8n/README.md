# n8n workflows

| Workflow | Starts when | What it does |
| --- | --- | --- |
| `daily-security-brief` | Weekdays at 9:00 | Runs the `daily-brief` operator and posts the report to Slack |
| `alert-response` | NETRA finds a new critical or high issue | Runs the `secret-response` operator and posts an ordered plan |
| `release-gate` | A CI job calls it | Scans the repository again and answers 200 or 422 |
| `health-watch` | Every 5 minutes | Posts to Slack when NETRA or its database does not answer |
| `operant-lead-intake` | A website form posts a lead | Checks and scores it, and drafts a reply for approval |

None of them can approve a fix or message a customer. A person does that.

## Set up

1. Run `docker compose --profile automation up --build`, then open <http://localhost:5678>. With your own n8n, set
   `NETRA_URL`, `SLACK_WEBHOOK_URL` and `N8N_BLOCK_ENV_ACCESS_IN_NODE=false` for it instead.
2. Import the files in `workflows`.
3. Create two credentials and choose them in the nodes that ask for one:
   - **Basic Auth** for NETRA: any username, and `NETRA_PASSWORD` as the password.
   - **Header Auth** for webhooks: name `X-Netra-Secret`, and a long random value.
4. For alerts, set `N8N_WEBHOOK_URL=http://n8n:5678/webhook/netra-alert` and `N8N_WEBHOOK_SECRET` (the same random value)
   in `.env`, then press **Connect** on the n8n card in NETRA.
5. Activate the workflows you want.

## Use the release gate in CI

```sh
curl --fail-with-body -X POST "$N8N_URL/webhook/netra-release-gate" \
  -H "X-Netra-Secret: $N8N_WEBHOOK_SECRET" -H "Content-Type: application/json" \
  -d '{"repository": "owner/name"}'
```

`backend/tests/test_automation.py` checks that every workflow is connected correctly, holds no credentials and only calls
addresses NETRA really has.
