# Daily import publishing with a protected main branch

The scheduled `update-readings` job prepares only readings.json, office_audio.json and angelus.json. It opens a data-only pull request and requests ordinary squash auto-merge. The job waits up to seven minutes for the exact import head’s Verify Ora and WebKit pull-request runs. If both pass but auto-merge still leaves the PR open, it tries one ordinary protected squash merge pinned to that commit. It stops on a failed check, a changed head, a timeout, or an unconfirmed merge. The job report links the PR and distinguishes working files from a confirmed merge to main; Pages deployment is a separate check.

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
