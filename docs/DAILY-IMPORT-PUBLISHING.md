# Daily import publishing with a protected main branch

The scheduled `update-readings` job prepares only readings.json, office_audio.json and angelus.json. It opens a data-only pull request and requests ordinary squash auto-merge. The job waits up to seven minutes for the exact import head’s Verify Ora and WebKit pull-request runs. If both pass but auto-merge still leaves the PR open, it tries one ordinary protected squash merge pinned to that commit. It stops on a failed check, a changed head, a timeout, or an unconfirmed merge. The job report links the PR and distinguishes working files from a confirmed merge to main; Pages deployment is a separate check.

## Avoid redundant import-branch verification

On December 30, [scheduled import #830](https://github.com/carriebradley/Ora/pull/830) had both required PR workflow runs pass, but the same commit's duplicate [push Verify run](https://github.com/carriebradley/Ora/actions/runs/52722560920) failed the browser audit with aborted script requests and a timeout. Normal protection refused merge, and two later imports refused to replace the open PR. Rerunning the failed push job succeeded and the original auto-merge landed at 13:03 Boston. An independent 80-navigation saved Missal stress test did not reproduce the abort. This does not establish the underlying browser failure mechanism.

The Verify Ora workflow now excludes only pushes to generated `ora-import/daily-*` branches from its redundant push trigger. It retains unfiltered pull-request verification, all original test steps and the `verify` job name. Main and all other development branches retain their push verification. WebKit remains unchanged. Both required PR workflows must pass for the exact import head and GitHub's ordinary branch protection must approve merge, as before. This is an event-trigger correction for future imports, not a way to clear or bypass any existing failed check. Confirm the next real scheduled import opens a PR, runs both required checks, and publishes only after they pass; if its checks are absent or pending, report the issue and do not bypass protection.

## Independent delivery check — December 30, 2026

A review of every main-branch change to `readings.json` from December 23 through December 30 validated the first complete record for each Boston date against the current strict appointment rows. GitHub run metadata identifies the actual trigger, rather than inferring it from the generic import PR title. The times below are **merge times**, not a reconstruction of the exact first moment Pages served the text.

| Boston reading date | First complete text on main (Boston) | Actual recovery path |
| --- | --- | --- |
| Dec 23 | Dec 23, 03:10 | [Manual protected recovery #554](https://github.com/carriebradley/Ora/pull/554) |
| Dec 24 | Dec 24, 01:36 | [Manual protected recovery #557](https://github.com/carriebradley/Ora/pull/557) |
| Dec 25 | Dec 25, 01:34 | [Scheduled run](https://github.com/carriebradley/Ora/actions/runs/51740087714) |
| Dec 26 | Dec 25, 07:13 | [Scheduled run](https://github.com/carriebradley/Ora/actions/runs/51782773424) |
| Dec 27 | Dec 26, 01:39 | [Push-triggered run](https://github.com/carriebradley/Ora/actions/runs/51910039490) |
| Dec 28 | Dec 27, 01:09 | [Push-triggered run](https://github.com/carriebradley/Ora/actions/runs/52066587233) |
| Dec 29 | Dec 28, 06:09 | [Push-triggered run](https://github.com/carriebradley/Ora/actions/runs/52281824334) |
| Dec 30 | Dec 29, 02:11 | [Push-triggered run](https://github.com/carriebradley/Ora/actions/runs/52470099704) |

Six consecutive days were supplied by the existing protected publishing pipeline, including five published before midnight. But **four of those six deliveries were triggered by development pushes**, not by GitHub cron. As development slows after V1, those extra opportunities disappear. Two earlier days needed manual recovery. A green scheduled job or an audio-only record is not delivery evidence; conversely, the Dec 27 and 28 advance imports published complete records even though the overall workflow concluded failure. The report and independently fetched Pages determine delivery, not the run conclusion. December 30 was independently verified at 01:00 Boston: RSS, main, Pages all matched the four sections; audio `2439187818`. December 31 and January 1 were not yet in RSS. No import was needed.

### Portable read-only guard (no new scheduling or credentials)

Run this from a current checkout to independently inspect Boston today:

```sh
python3 tools/ora-recovery-observer/observe_github.py
```

The observer reads public GitHub branch/PR/run metadata, fetches the exact main commit's appointment rows and readings archive, reads RSS and fetches live Pages independently. It checks complete section text, citations and alternatives with the existing production parser. It distinguishes pending source, inaccessible evidence, inconsistent records, live text without independent confirmation, Pages lag, an active run/open import PR, and the need to investigate an earlier attempt. A binary branch-protection flag alone is insufficient: the public branch metadata must also confirm both `verify` and `webkit` required checks. Public metadata currently reports both, with enforcement for non-admins. This does not establish a new dispatch credential or authority to bypass checks.

`WOULD_DISPATCH` is only a read-only diagnostic for a missing, independently validated, same-date reading at or after 01:20 Boston, with no competing run/PR or earlier completed attempt. No workflow is dispatched by this program. The accompanying pure recheck gate requires two ordered, fresh readings of the same commit and text hash, date stability, and a known prior-request state; it rejects a changed or stale snapshot. Future write-capable automation must also persist one date-keyed dispatch receipt, use the existing protected publisher and concurrency controls, and never retry a prior dispatch ambiguously. If an old import PR is stuck, investigate it; this observer never closes or overrides it. Dates outside strict verified appointments remain unconfirmed, not guessed. The observer now reports a **separate availability-only diagnostic** for those dates: `UNPINNED_RSS_MATCH` when all three dated copies match structurally, `UNPINNED_LIVE_WITHOUT_RSS_CONFIRMATION`, `UNPINNED_PAGES_LAG`, `UNPINNED_TEXT_NOT_LIVE`, or `UNPINNED_TEXT_DISAGREEMENT`. These are not green appointment verification. They require an exact default USCCB dated link and conservative ordered standard slots with text; missing/unsupported special forms, placeholders, malformed alternatives, incorrect date or host, and copied neighbor text are not accepted as a match. A Sunday without a second reading is not classified as a match. The strict fingerprint stays null, so an unpinned observation can never authorize a recovery dispatch. The actual appointed passages and forms still need independent source verification.

Before enabling an independently scheduled writer, the owner must authorize a separate, narrowly scoped dispatch credential or GitHub App for this repository and the existing workflow. It must not have contents/PR/secrets/admin write permissions, and must not bypass branch protection. Revoke that credential to disable only the backup. Do not add another GitHub cron as a substitute for an independent scheduler. The reader can run without credentials and needs no changes to existing import schedules.

Regression tests (synthetic fixtures; no network or dispatch):

```sh
python3 -m unittest discover -s tools/ora-recovery-observer -p 'test_*.py'
```

## One-time owner setup

1. Go to https://github.com/settings/personal-access-tokens/new and create a fine-grained personal access token. Choose the Ora repository only; grant **Contents: Read and write** and **Pull requests: Read and write**. Metadata read is automatic. Do not grant Administration, Workflows, or broad account access. Choose a reasonable expiration and keep track of renewal.
2. Go to https://github.com/carriebradley/Ora/settings/secrets/actions and create the repository Actions secret `ORA_IMPORT_TOKEN` with the token value. Do not share the token in chat or commit it.
3. Keep branch protection and required verify/WebKit checks enabled. Repository auto-merge must remain enabled.
4. After this workflow is merged, open https://github.com/carriebradley/Ora/actions/workflows/readings.yml and run the workflow on **main**. Verify the resulting PR, both required checks, the merge and the Pages deployment. A scheduled run does not itself prove the data reached Pages.

The built-in GITHUB_TOKEN has Actions read access only for checking workflow results (in addition to checkout’s existing Contents read access). It is deliberately not used for the PR/push because its events cannot reliably trigger unattended checks or Pages builds: https://docs.github.com/en/actions/concepts/security/github_token

If an older daily-import PR is open, the new import refuses to overwrite it. Resolve the earlier PR, then rerun on main. If main advanced while collecting data, rerun against the latest archive. If the credential expires, replace only the secret. No direct push to main, force push, admin bypass, or protection change is needed.

Other import workflows that directly push to main need a separate review before they are used with branch protection.

## Archive and offline behavior

The importer keeps up to 800 dates from the official USCCB RSS feed in `readings.json`. Ora caches the dated readings for offline use and displays the feed’s credit. User-imported PDF and EPUB books stay on the device.

The default remains full readings. The existing `ORA_READINGS_PUBLICATION_MODE=references-only` option writes citations, official source links and available audio IDs instead of passage bodies; the workflow applies the conversion even when the RSS fetch fails. To preview this output without changing the deployed archive, run `python3 publication_readings.py --input readings.json --output /tmp/ora-readings-references.json`. Conversion does not rewrite repository history or purge older client caches.
