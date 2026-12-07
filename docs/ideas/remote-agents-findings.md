# Remote Agents Environment Findings

- **Status:** Pending user probe in a personal Google AI Pro/Ultra Remote Agents session (Task 4.1). Note that Antigravity Remote Agents is currently unavailable on Google Workspace / Enterprise accounts.

## How to Run the Probe

1. Open a Remote Agents chat on a repository using this branch.
2. Run:
   ```bash
   node scripts/cloud/probe-remote.mjs
   ```
3. Generate a static HTML dossier artifact and open it in the Remote Agents viewer:
   ```bash
   node skills/pre-pr/scripts/pr-dossier.mjs --format html --out /tmp/dossier.html
   ```
4. Record answers below:

| Question | Observed Answer | Notes |
|---|---|---|
| Node version & OS (`probe-remote.mjs`) | TBD | |
| `/home/antigravity/upload` exists? | TBD | |
| Plugin hooks (`hooks.json`) fire remotely? | TBD | |
| Static HTML inline JS executes (`<noscript>` fallback needed?) | TBD | |
| Safe env-var detection signal for Task 4.4 | TBD | |
