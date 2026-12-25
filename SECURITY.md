# Security

Please report a problem privately with **Security → Report a vulnerability** on GitHub, not in a public issue. Include
the steps to repeat it. Never include a real key.

- Settings and keys belong in `.env`, which git ignores. CI has NETRA scan this repository for keys on every change.
- Key-like text in `backend/app/seed` and `backend/tests` is made up, for the sample workspace and the tests.
- NETRA and Operant answer this computer only by default. NETRA refuses a network address without a password.
- No agent, operator or workflow can approve a fix, change code or message a customer.
