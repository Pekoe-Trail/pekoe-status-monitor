# Pekoe Trail status

The source of [status.thepekoetrail.org](https://status.thepekoetrail.org): a public status
page for the Pekoe Trail, covering both the trail itself and the website, app and services.

It runs entirely on GitHub, not on our own servers, so it keeps working when they don't.

- A [workflow](.github/workflows/check.yml) checks every system every 10 minutes, saves the
  results to the `status-data` branch, and tells developers when a system goes down or
  recovers. A Cloudflare Worker starts it on a cron trigger, because GitHub's own scheduler
  proved too slow to rely on: see [Scheduling the checks](#scheduling-the-checks).
- The site is static HTML built with [Astro](https://astro.build) from those results and the
  notes in [`incidents/`](incidents/). It is hosted on GitHub Pages.
- The trail pages are the exception: the visitor's browser reads the trail alerts straight
  from the public API, so a new alert shows at once instead of after the next run. They do need
  our API to be up, and say so when it isn't.

This repository is public so the checks and the page can run on GitHub, and so anyone can
see how status is measured. It is not open source, and we don't accept contributions:
issues are off, and only our team can open pull requests. See [LICENSE](LICENSE).

## Contents

- [Pages](#pages)
- [Layout](#layout)
- [Status data](#status-data)
- [Trail alerts](#trail-alerts)
- [Working locally](#working-locally)
- [Adding or changing a system](#adding-or-changing-a-system)
- [Scheduling the checks](#scheduling-the-checks)
- [Incident and maintenance notes](#incident-and-maintenance-notes)
- [Notifications](#notifications)
- [How the numbers are worked out](#how-the-numbers-are-worked-out)
- [Setup](#setup)
- [Limits](#limits)
- [Licence](#licence)

## Pages

The two halves of the site are separate and don't link to each other. The home page is the
trail's; `/trail` redirects to it.

| Page | What it shows |
|---|---|
| `/` | How many stages show each severity now, a card per stage with its illustrated map, and a chart of every stage's past year |
| `/stages/<n>` | One stage: its current alert, the past year day by day, and that year's alerts |
| `/stages/<n>?year=<year>` | The same for one calendar year |
| `/alerts?id=<psa>` | One trail alert, with the alerts before and after it on a stage |
| `/system` | Every system's state, with its last 24 hours of checks |
| `/systems/<id>` | One system: uptime, 24 hours of checks, 30 days of checks, 90 days of uptime, response times, incidents |
| `/incidents`, `/incidents/<id>` | Incident and maintenance notes |

Addresses carry no trailing slash: `/system`, not `/system/`. Anything else lands on the
site's own 404 page, which also sends the old `/alerts/<psa>` and `/stages/<n>/<year>` addresses
to the new ones.

## Layout

| Path | What |
|---|---|
| [`config/systems.yml`](config/systems.yml) | The systems, how each is checked, and thresholds |
| [`incidents/`](incidents/) | Incident and maintenance notes, one Markdown file each |
| [`scripts/`](scripts/) | The checks and notifications (`npm run check`) |
| [`site/`](site/) | The Astro site |
| [`tests/`](tests/) | Unit tests (`npm test`) |
| `status-data` branch | Check results, written only by the workflow |

## Status data

The `status-data` branch holds the results, so the commit every 10 minutes never touches
`main`. GitHub sometimes refuses a push with a server error, so the workflow tries three
times, 10 and 30 seconds apart; a branch that moved meanwhile is refused rather than
overwritten:

| File | Content |
|---|---|
| `current.json` | Each system's latest state, and what developers have been told |
| `checks/<system>/<YYYY-MM-DD>.json` | Every check, kept for `keepCheckDays` (30) |
| `daily/<system>.json` | Totals for each day, kept indefinitely |
| `alerts/` | An old copy of the trail alerts, from when the workflow saved them. Nothing reads or writes it |

Days are Sri Lanka calendar days. A check stores only its time, state, response time,
HTTP status and a coarse error type; never anything from the response.

## Trail alerts

Trail alerts (PSAs) are published in the admin panel, not here. The trail pages read them in
the visitor's browser from the public API at `alerts.apiUrl` in
[`config/systems.yml`](config/systems.yml); the workflow and the build never read them. Two
things have to match for that to work: the API must allow this site's origin, which is its
`STATUS_SITE_URL`, and the pages' Content-Security-Policy must allow the API, which the layout
takes from `alerts.apiUrl`.

When the API can't be reached, or its answer can't be understood, a page says "Trail conditions
can't be loaded right now" with a button to try again. It never shows a stage as open by default.

**What a stage shows** is the last PSA published for it, whatever its severity: an Advisory
replaces a Closed. A PSA is never edited; an update or an all-clear is a new one. A stage with no
PSA yet shows as Open.

**The yearly map** on a stage page colours each day with the severity of the last PSA published by
the end of that day. Days before the stage's first PSA show as **No records**, because nothing
says what the stage was then. Clicking a day scrolls to the alert that set its colour, when it was
published in the days shown.

**The timeline** under it lists the stage's alerts, newest first. Alerts in a row with the same
severity share a card that says how long the stage kept it.

PSAs published before incidents were removed still carry a category and an incident. The site
ignores both, so old and new PSAs read the same.

## Working locally

Needs Node 22 (see `.nvmrc`).

```bash
npm ci
git worktree add data status-data   # the status data, at data/
npm run check                       # run the checks once; writes to data/
npm run dev                         # the site at http://localhost:4321
ALERTS_API_URL=http://localhost:3001/v1/alerts/public npm run dev   # with a local API
npm test
npm run typecheck
```

Without `MONITOR_EMAIL` and `MONITOR_PASSWORD` the sign-in check is skipped, and without
the notification secrets nothing is sent. To check some systems only:
`STATUS_ONLY=api,website npm run check`. `STATUS_DATA_DIR` points the scripts and the build
at another data folder. Don't commit or push from `data/`; the workflow owns that branch.

Dependencies are updated by hand; there is no Dependabot. Keep TypeScript at version 6
until `@astrojs/check`, which `npm run typecheck` runs, supports 7: `npm ci` refuses to
install the two together.

## Adding or changing a system

Edit [`config/systems.yml`](config/systems.yml) in a pull request. Each system needs a
stable `id`: it names the data files and is used in incident notes, so never rename it.
Removing a system hides it from the page; its old data stays on the `status-data` branch.

## Scheduling the checks

`check.yml` has no cron of its own. GitHub's scheduler took about five hours to fire the
first run on this repository and then fired once, which is no use for a monitor. A
**Cloudflare Worker** calls GitHub's dispatch API every ten minutes instead. It is free:
144 calls a day against a 100,000 request daily allowance, and one of five cron triggers.

### 1. A token for the Worker

GitHub → Settings → Developer settings → **Fine-grained tokens** → Generate new token:

| Field | Value |
|---|---|
| Resource owner | `Pekoe-Trail` |
| Repository access | Only select repositories → `pekoe-status-monitor` |
| Permissions | **Actions: Read and write**, nothing else |
| Expiration | Note the date; when it lapses the checks stop, and the Worker reports a 401 on Telegram |

### 2. The Worker

Cloudflare dashboard → **Workers & Pages** → **Create** → **Hello World** → name it
`pekoe-status-trigger` → Deploy → **Edit code**, and replace the file with
[`worker/trigger.js`](worker/trigger.js). Paste it again whenever that file changes.

Every ten minutes the Worker:

1. **Clears stuck runs.** It force-cancels any Check run still open after 20 minutes. A job
   GitHub never gives a runner stays open indefinitely, and because only one run at a time
   may hold the status data, it blocks every run after it: one did for 16 days in October.
2. **Starts the check** through GitHub's dispatch API.
3. **Reports a stalled monitor.** When no check has succeeded for 40 minutes it tells the
   developers' Telegram group, again every six hours while it lasts, and once more when
   checks resume.
4. **Reports its own errors**, such as an expired token, on Telegram once every six hours
   while they last. Every error also shows in the Worker's **Logs**.

It keeps no state: each message is sent by the one run whose timing falls in its window.

### 3. Secrets and the trigger

In the Worker's **Settings**:

- **Variables and Secrets** → Add, each of type **Secret**:
  - `GITHUB_TOKEN`: the token on its own. The code adds `Bearer`, so including it here
    gives a 401.
  - `TELEGRAM_BOT_TOKEN` and `TELEGRAM_CHAT_ID`: the same values as the `monitor`
    environment. Without them the Worker still clears stuck runs and starts the check,
    but tells nobody when the checks stop.
- **Trigger Events** → Add → **Cron Trigger** → `*/10 * * * *`.

Leave the `workers.dev` URL disabled. The Worker needs no public address, and without one
nobody can start a run from the internet.

### 4. Check it

A run tagged `workflow_dispatch` should appear in Actions within ten minutes, and the
"Last checked" time in the footer of [the status page](https://status.thepekoetrail.org)
should move. The Worker's **Logs** tab shows each invocation; a failure throws with the
status GitHub returned, so it shows up as an error rather than passing quietly. A line
starting `Cancelled run` means the Worker cleared a stuck run.

| Status | Cause |
|---|---|
| 401 | Wrong token, or `Bearer` included in the secret |
| 403 | Token lacks Actions: write, or SSO isn't authorised |
| 404 | Wrong repository or workflow file name |
| 422 | `ref` is not a branch |

## Incident and maintenance notes

Each file in [`incidents/`](incidents/) is one incident or one planned maintenance. Add or
update one with a pull request; it goes live a few minutes after merging. A system's colour
comes from the checks, so a note explains what happened; it doesn't set the status.

### File name

`YYYY-MM-DD-short-slug.md`, dated the day it started, for example
`2026-09-21-api-unavailable.md`. The name becomes the page's URL, so don't rename a
published file.

### Incident

```markdown
---
title: API unavailable
severity: major            # minor | major | critical
systems: [api, api-login]  # ids from config/systems.yml
status: resolved           # investigating | identified | monitoring | resolved
started: 2026-09-21T08:10:00+05:30
ended: 2026-09-21T08:55:00+05:30   # required once resolved
---

**Resolved, 08:55.** Service restored after the database was restarted.

**Identified, 08:25.** The database ran out of connections.

**Investigating, 08:12.** The API is returning errors. We're looking into it.
```

- Put the **newest update at the top**, each starting with the bold status and time.
- Change `status` with each update, and add `ended` when it's resolved.
- Write for hikers, not developers: what's affected, what they should do, and when it's
  fixed. Leave out internal details such as server names, IP addresses and error text.
- After a serious outage, a longer write-up (a postmortem) can go at the bottom under a
  `## What happened` heading.

### Planned maintenance

```markdown
---
title: Database upgrade
type: maintenance
systems: [api, api-login]
status: scheduled          # scheduled | in-progress | completed
started: 2026-10-01T22:00:00+05:30   # planned start
ended: 2026-10-01T23:30:00+05:30     # planned end
---

The app and sign-in may be unavailable for up to 30 minutes while we upgrade the database.
```

Between `started` and `ended`, the listed systems going down **don't notify developers**.
If a system is still down when the window ends, the next check reports it. A note written
after the fact silences nothing.

### Where a note appears

| State | Where |
|---|---|
| Any status but `resolved` | "Happening now" at the top of `/system` |
| `scheduled` maintenance still to come | "Planned maintenance" on `/system` |
| Finished, started in the last 14 days | "Past 14 days" on `/system` |
| Always | `/incidents`, each listed system's page, and the RSS feed |

### Rules

- **No HTML.** Use Markdown only; the tests fail on any HTML tag.
- Times are in Sri Lanka time (`+05:30`).
- `status` must match `type`, at least one system must be listed, `ended` can't be before
  `started`, and both a resolved incident and any maintenance need `ended`. The build fails
  otherwise.

## Notifications

A notification goes out only when a system changes state: **Down** after 2 failed checks in
a row (each check is retried once first), and **Recovered** on the first passing check
after that. Nothing is sent for Down checks during a planned maintenance window.

| Channel | When | Secrets |
|---|---|---|
| Telegram | Every change | `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID` |
| SMS through [notify.lk](https://notify.lk) | Down, for systems with `sms: true` only | `NOTIFYLK_USER_ID`, `NOTIFYLK_API_KEY`, `NOTIFYLK_SENDER_ID`, `NOTIFYLK_TO` (comma-separated, `9477XXXXXXX`) |

A channel whose secrets aren't set is skipped. SMS costs money per message, so it's kept
for the systems that affect visitors: the websites, the API and sign-in, but not the CDN.

## How the numbers are worked out

Every check adds to that day's totals in `daily/<system>.json`: how many checks ran, how
many were up, slow or down, and the summed response time of the ones that answered.

- **Uptime** over a window is `(checks − down) ÷ checks` across the days in it, so a slow
  check still counts as up, and a day with fewer checks counts for less. With no checks at
  all the page shows `–`, not 100%.
- **A day's bar** is grey without checks, red below 95% uptime, amber with any down check
  or more than half slow, otherwise green.
- **The 24-hour figure** comes from the individual checks of the last 24 hours, so it is a
  rolling day rather than a calendar one.
- **The 30-day grid** draws one block per 10-minute slot from the detailed checks; a slot
  with no check stays grey, which is how a missed workflow run shows up.
- **The response chart** scales to just above the 95th percentile, so one very slow check
  doesn't flatten the rest, and red ticks along the bottom mark failed checks.

## Setup

One-time steps for the repository and domain.

1. **Data branch:** create the empty `status-data` branch.

   ```bash
   git switch --orphan status-data
   git commit --allow-empty -m "chore(data): start status data"
   git push origin status-data
   git switch main
   ```

2. **Pages:** Settings → Pages → Source: **GitHub Actions**. Custom domain:
   `status.thepekoetrail.org`, then **Enforce HTTPS** once the certificate is issued.
3. **DNS:** `status.thepekoetrail.org` CNAME `pekoe-trail.github.io`.
4. **Domain verification:** in the organisation's settings, Pages → add and verify
   `thepekoetrail.org`, so no other account can use the subdomain.
5. **Monitoring account:** create a user for the sign-in check with no admin role, no
   passes and no personal data, then set `MONITOR_EMAIL` and `MONITOR_PASSWORD`.
6. **Telegram:** create a bot with [@BotFather](https://t.me/BotFather), add it to the
   developers' group, and set `TELEGRAM_BOT_TOKEN` and `TELEGRAM_CHAT_ID`.
7. **Secrets:** Settings → Environments → create `monitor`, limit its deployment branches
   to `main`, and add every secret above to it (not as repository secrets).
8. **Repository settings:** protect `main` (1 approval, no force pushes), set workflow
   permissions to read-only, turn off issues, discussions, wiki and projects, limit pull
   requests to collaborators, require approval for workflow runs from all outside collaborators, and turn
   on private vulnerability reporting. See [SECURITY.md](SECURITY.md).
9. **Schedule:** set up the Cloudflare Worker that starts the checks — see
   [Scheduling the checks](#scheduling-the-checks).
10. Run the **Check** workflow once by hand (Actions → Check → Run workflow).

## Limits

- **A run can be late or missed.** The page shows when the last check ran, and warns when
  it's more than an hour old, and the Worker tells developers after 40 minutes without a
  successful check. A stuck run is cancelled after 20 minutes, so the gap it leaves is
  about that long. A short outage between runs can still be missed.
- **The trigger runs on Cloudflare**, which also fronts the sites being checked. A
  Cloudflare outage stops new checks; the page stays up on GitHub Pages and goes visibly
  stale. The token behind it expires; the Worker then reports the 401 on Telegram every six
  hours until it's replaced.
- **Checks run from GitHub's servers** in the US and Europe, not from Sri Lanka.
- **If GitHub is down,** checks stop and the page keeps its last state.
- The sign-in check logs in on every run. Filter the monitoring account out of
  audit and sign-in reports.

## Licence

Proprietary. Copyright © 2026 The Pekoe Trail Organisation. All rights reserved; see
[LICENSE](LICENSE). The Pekoe Trail name and logos are trademarks and are not licensed for
any use.
