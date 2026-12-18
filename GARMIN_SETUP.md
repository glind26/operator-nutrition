# Private Garmin bridge setup

This one-time setup lets the **Sync new workouts** button in Operator Nutrition request your Garmin activities without exposing your Garmin Personal API key in this public GitHub Pages app.

## 1. Create your private Cloudflare Worker

1. Sign in to [Cloudflare](https://dash.cloudflare.com/) (the Workers Free plan is sufficient for occasional personal syncs).
2. Open **Workers & Pages** and create a Worker.
3. Give it a name such as `operator-nutrition-garmin`.
4. Open the Worker's code editor, replace the starter code with the complete contents of **[`garmin-worker.js`](./garmin-worker.js)**, and deploy it.
5. Copy the Worker URL shown by Cloudflare. It will look like `https://operator-nutrition-garmin.<your-subdomain>.workers.dev`.

## 2. Add the two Worker secrets

In your Worker, open **Settings → Variables and Secrets** (the label may vary slightly) and add these as **Secrets**, not plain text variables:

- `GARMIN_API_KEY`: your Garmin Personal API key.
- `ON_SYNC_SECRET`: a new, unique, randomly generated password of at least 32 characters. Do not reuse a password from another account.

Save the secrets and redeploy if Cloudflare prompts you to. Never put either value in GitHub, a public issue, or a message.

## 3. Connect Operator Nutrition

1. Open [Operator Nutrition](https://glind26.github.io/operator-nutrition/).
2. Go to **Training → Garmin Connect**.
3. Paste the Worker URL into **Private Worker URL**.
4. Paste the value you chose for `ON_SYNC_SECRET` into **Private sync password**.
5. Tap **Save bridge settings**, then **Sync new workouts**.

The app checks the most recent 45 days and skips workouts it has already imported. It does not poll in the background.

## Security notes

- The Garmin key stays in the Cloudflare Worker secret store and is never sent to the browser or committed to this repository.
- The Worker accepts requests only from the Operator Nutrition GitHub Pages origin and requires your separate sync password.
- The sync password is saved in this browser's local storage so the button can use it. Treat it as a private credential; anyone with access to this browser profile or scripts executing on this site could read it. Use a unique value and do not reuse an important password.
- To revoke access, remove or rotate `ON_SYNC_SECRET` in Cloudflare and clear the saved bridge settings in Operator Nutrition. To rotate the Garmin key, replace the `GARMIN_API_KEY` secret.
- Garmin's Personal API is pull-only and intended for your own Garmin data. This Worker is designed for your single-user personal use.

## Troubleshooting

- **401 / Sync password was not accepted:** check that the ON password in the app exactly matches the `ON_SYNC_SECRET` Worker secret.
- **Garmin authentication failed:** confirm `GARMIN_API_KEY` is the current key and has not expired or been revoked.
- **403 / Forbidden origin:** use the official app URL above, not a different preview domain.
- **Worker secrets not configured:** make sure both values were added as encrypted secrets, not ordinary variables.
