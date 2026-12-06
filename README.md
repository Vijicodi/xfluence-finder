# Xfluence Finder

Xfluence Finder turns a campaign brief into a ranked, explainable shortlist of creators on X. It is a demo-ready Next.js application for founders, small-business owners, marketers, and agencies that want a faster first pass at creator research.

The app runs without paid services in **Demo** mode. Live X research through Apify and direct export to Google Sheets are optional enhancements that each user configures with their own accounts and credentials.

## Features

- Guided campaign intake for the product, target audience, and campaign goal
- Optional reference X handle
- Deterministic 30-profile demo mode for testing the complete workflow
- Optional live creator research through a compatible Apify Actor
- Transparent fit scoring and match explanations
- Selectable creator shortlist
- Optional Google Sheets export
- Automatic CSV fallback when Google Sheets is not configured or fails
- No application database, login system, or stored campaign history

## How it works

1. **Describe** what you are promoting, who you want to reach, and the campaign goal.
2. **Discover** ranked X creators with visible reasons behind each match.
3. **Shortlist** the strongest creators and export them for further evaluation or outreach.

The application uses public profile information only. A fit score is an estimated research aid, not a guarantee of reach, sales, authenticity, or campaign performance.

## Prerequisites

- [Node.js 20.9 or newer](https://nextjs.org/docs/app/getting-started/installation)
- npm, included with Node.js
- Git
- Optional: an [Apify](https://apify.com/) account for live research
- Optional: a Google Cloud project and Google account for Google Sheets export

## Quick start: run Demo mode without API keys

Demo mode is the fastest and safest way to evaluate the complete application. It does not require Apify or Google credentials.

1. Clone the repository:

   ```bash
   git clone https://github.com/Vijicodi/xfluence-finder.git
   cd xfluence-finder
   ```

2. Install the pinned dependencies:

   ```bash
   npm install
   ```

3. Create your local environment file:

   ```bash
   cp .env.example .env.local
   ```

   The copied file can remain empty for Demo mode. `.env.local` is ignored by Git.

4. Start the development server:

   ```bash
   npm run dev
   ```

5. Open [http://localhost:3000](http://localhost:3000), keep **Demo — 30 profiles** selected, complete the three campaign questions, and select **Find influencers**.

You should receive 30 clearly labeled demo profiles. The first three are selected automatically, and you can export any selected profiles as CSV without additional configuration.

## Configure live research with Apify

Xfluence Finder does not scrape X directly. The server sends a campaign-derived input to an Apify Actor, waits for its dataset, normalizes compatible profile and post records, and ranks the resulting creators.

Apify pricing, Actor availability, input schemas, and result limits can change. Review the selected Actor before running it and set spending limits in your own Apify account.

### 1. Create an Apify account and choose an Actor

Create an account at [Apify](https://console.apify.com/), then choose an X/Twitter research Actor from Apify Store.

The current adapter was built and tested for [API Dojo's Twitter Scraper Lite](https://apify.com/apidojo/twitter-scraper-lite), whose Actor ID is `apidojo/twitter-scraper-lite`. Review its current input schema, usage policy, and pricing before each release because it is a third-party service and can change independently of this repository.

The current adapter sends this input shape:

| Field | Value produced by Xfluence Finder |
| --- | --- |
| `searchTerms` | Two search phrases derived from the business, audience, and goal |
| `twitterHandles` | The optional reference handle, without `@` |
| `maxItems` | `60` |
| `sort` | `Top` |
| `tweetLanguage` | `en` |
| `includeSearchTerms` | `true` |

The Actor must return dataset records containing a recognizable username or handle. Xfluence Finder supports several common nested and flat fields for names, bios, follower counts, post text, post URLs, engagement, and public contact information.

If you use a different Actor, adapt `buildActorInput()` and the record normalization logic in `src/lib/research/` to match that Actor's documented schema.

### 2. Create a dedicated Apify API token

Follow [Apify's API-token instructions](https://docs.apify.com/integrations/api):

1. Open Apify Console.
2. Go to **Settings → API & Integrations**.
3. Under **Personal API tokens**, select **Create a new token**.
4. Give the token a description specific to this application.
5. Limit its permissions and expiration where practical.
6. Copy the token when Apify displays it and store it securely. Apify displays the full value only when the token is created or rotated.

Do not paste the token into application source code, the README, an issue, or a commit.

### 3. Add the Apify configuration locally

Open `.env.local` and set:

```dotenv
APIFY_TOKEN=
APIFY_ACTOR_ID=
```

- `APIFY_TOKEN` is the dedicated token from the previous step.
- `APIFY_ACTOR_ID` uses `owner/name` or `owner~name` format. For the tested Actor above, use `apidojo/twitter-scraper-lite`.

Keep the real values only in `.env.local` or your hosting provider's encrypted environment-variable settings.

### 4. Restart and verify

Restart the development server after changing `.env.local`:

```bash
npm run dev
```

Open the app, select **Live Apify**, and run a campaign. A successful run displays **Live research via Apify**. If configuration is missing, the Actor fails, or the returned dataset has no usable profiles, the app shows a warning and returns clearly labeled demo data instead.

## Configure optional Google Sheets export

Google Sheets is optional. Without it, the app downloads the same 18-column report as CSV.

The current implementation authenticates as a Google service account and writes only to the spreadsheet you share with that service account.

### 1. Create or select a Google Cloud project

Open [Google Cloud Console](https://console.cloud.google.com/), create or select a project, and follow Google's [API enablement guide](https://developers.google.com/workspace/guides/enable-apis) to enable the Google Sheets API for that project.

### 2. Create a service account

Follow Google's [service-account credential guide](https://developers.google.com/workspace/guides/create-credentials):

1. Open **IAM & Admin → Service Accounts**.
2. Select **Create service account**.
3. Give it a clear name, such as `xfluence-finder`.
4. Finish creating the service account and copy its email address.

You do not need domain-wide delegation or a Google Workspace administrator role for access to one shared spreadsheet.

### 3. Create a JSON key

1. Open the new service account.
2. Select **Keys → Add key → Create new key**.
3. Choose **JSON** and download the file.
4. Store that file securely outside this repository.

Google documents the key creation and rotation process in [Create and delete service account keys](https://cloud.google.com/iam/docs/keys-create-delete). A downloaded private key is a powerful credential. Never commit it.

### 4. Create and share a spreadsheet

1. Create a blank Google Sheet.
2. Select **Share**.
3. Add the service account's `client_email` as an **Editor**.
4. Disable the notification email because service accounts do not have inboxes.
5. Copy the spreadsheet ID from its URL:

   ```text
   https://docs.google.com/spreadsheets/d/SPREADSHEET_ID/edit
   ```

The value between `/d/` and `/edit` is `GOOGLE_SHEET_ID`.

### 5. Add the Google configuration locally

Copy these values from the downloaded service-account JSON into `.env.local`:

```dotenv
GOOGLE_SERVICE_ACCOUNT_EMAIL=
GOOGLE_PRIVATE_KEY=
GOOGLE_SHEET_ID=
```

- `GOOGLE_SERVICE_ACCOUNT_EMAIL` comes from `client_email`.
- `GOOGLE_PRIVATE_KEY` comes from `private_key`. Keep the `\n` sequences from the JSON value; the server converts them into line breaks at runtime.
- `GOOGLE_SHEET_ID` is the ID copied from the spreadsheet URL.

Do not add the JSON key file to the project. After copying the required values to a secure local or hosted environment, move the downloaded JSON file to secure credential storage or delete it according to your organization's policy.

### 6. Restart and verify export

Restart `npm run dev`, complete a research run, select at least one creator, and select **Export shortlist**.

- Correct configuration opens the Google Sheet after appending the selected rows.
- Missing or invalid configuration returns a CSV download and an explanatory warning.
- An empty spreadsheet receives the expected 18-column header automatically.
- A spreadsheet with a different first row is rejected to avoid writing into an incompatible table.

## Environment-variable reference

All variables are server-only. Never rename them with a `NEXT_PUBLIC_` prefix because that would expose their values to browser code.

| Variable | Required | Purpose |
| --- | --- | --- |
| `APIFY_TOKEN` | Only for live research | Authenticates server-side requests to Apify |
| `APIFY_ACTOR_ID` | Only for live research | Identifies the compatible Actor in `owner/name` or `owner~name` format |
| `GOOGLE_SERVICE_ACCOUNT_EMAIL` | Only for Sheets export | Identifies the service account shared on the target spreadsheet |
| `GOOGLE_PRIVATE_KEY` | Only for Sheets export | Signs the server-to-server Google authentication assertion |
| `GOOGLE_SHEET_ID` | Only for Sheets export | Identifies the spreadsheet that receives selected creators |

For live research, both `APIFY_*` variables are required. For Google Sheets, all three `GOOGLE_*` variables are required. Partially configured groups fall back safely to Demo data or CSV.

## Using the application

1. Enter what you are promoting.
2. Describe the audience the creators should reach.
3. State the campaign goal.
4. Optionally enter a reference X handle.
5. Choose Demo or Live Apify research.
6. Run the research and inspect the source label, scores, and match reasons.
7. Select the creators you want to keep.
8. Export the shortlist to Google Sheets or CSV.

The ranking weights are visible in the interface. Without a reference handle, the unused seed-similarity weight moves to industry and product relevance.

## Architecture

```text
Browser
  ├─ POST /api/research
  │    ├─ Demo provider → deterministic 30-profile dataset
  │    └─ Apify adapter → normalize → rank → explain
  └─ POST /api/export
       ├─ Google service account → append selected rows to Sheets
       └─ CSV fallback
```

- `src/app/page.tsx` contains the campaign form, ranked result cards, selection state, and export flow.
- `src/app/api/research/route.ts` validates requests and chooses Demo or live research.
- `src/lib/research/` isolates Actor-specific input, normalization, fallback data, ranking, and explanations.
- `src/app/api/export/route.ts` validates selected results before export.
- `src/lib/export/` owns the fixed 18-column schema, CSV encoding, formula neutralization, Google authentication, and Sheets append behavior.
- Campaign inputs and results stay in browser memory. The application has no permanent database.

## Available scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the local development server |
| `npm test` | Run the Node-based unit and integration tests |
| `npm run lint` | Run ESLint |
| `npm run build` | Create and type-check the production build |
| `npm start` | Start a previously built production server |

Run the full verification suite before opening a pull request:

```bash
npm test
npm run lint
npm run build
```

## Security guidance

- Commit `.env.example`; never commit `.env.local` or another populated environment file.
- Never put an Apify token or Google private key in client-side code or a `NEXT_PUBLIC_` variable.
- Never commit a downloaded Google service-account JSON file, `.pem`, `.key`, `.p12`, or `.pfx` file.
- Use a dedicated, scoped Apify token instead of reusing a broad personal token.
- Limit the Google service account to the specific spreadsheet by sharing only that document.
- Rotate a credential immediately if it appears in a commit, issue, screenshot, log, or chat.
- Configure secrets through encrypted environment variables when deploying.

## Troubleshooting

### Live mode returns Demo data

Check that both `APIFY_TOKEN` and `APIFY_ACTOR_ID` are present, restart the development server, and inspect the warning shown in the app. The selected Actor must accept the adapter's input shape and return records with a recognizable handle.

### `APIFY_ACTOR_ID must use the owner/name or owner~name format`

Use the Actor owner's username and Actor name, not a full Apify URL.

### Google Sheets export downloads CSV

Confirm that all three `GOOGLE_*` variables are present, the Sheets API is enabled, and the spreadsheet is shared with the service-account email as an Editor. Restart the server after changing `.env.local`.

### Google authentication rejects the private key

Copy the complete `private_key` value from the JSON key. Preserve its escaped `\n` sequences and do not add extra quotes or spaces inside the key value.

### Google Sheets reports unexpected columns

Use an empty spreadsheet or a spreadsheet whose first row exactly matches the application's 18-column export header. The guard prevents accidental writes into an unrelated table.

### Port 3000 is already in use

Stop the existing development server or follow the alternate URL printed by Next.js.

## Contributing

1. Fork the repository.
2. Create a focused feature branch.
3. Keep provider-specific logic behind the existing research or export adapters.
4. Add or update tests for behavior changes.
5. Run the full verification suite.
6. Open a pull request describing the user-visible change and any new configuration.

Never include personal credentials, production data, or private creator information in a pull request or test fixture.

## License

Xfluence Finder is available under the [MIT License](LICENSE).
