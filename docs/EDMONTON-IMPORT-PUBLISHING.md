# Edmonton protected publishing

The calendar-facts and weekly Ukrainian hymns importers prepare ordinary source-data pull requests instead of directly pushing to main. Both use the same repository-only ORA_IMPORT_TOKEN secret as the daily readings workflow. The weekly schedule is unchanged; the previous workflow-file push trigger is removed so editing automation does not itself publish imported texts.

The generated PR changes exactly one imported data file plus the matching app.js and sw.js version markers. No data change means no PR. Unexpected changes, overlapping Edmonton imports, stale main checkouts and mismatched version markers stop publication. Review the actual source changes and the latest main build before merging; required checks remain mandatory. If another application release lands first, regenerate the data PR from the latest main instead of forcing a stale cache version.

Use the Actions tabs for Import Edmonton calendar facts or Import Ukrainian daily liturgical hymns and select main for a manual run. The existing weekly Ukrainian schedule remains enabled. A successful import PR is not proof of publication; verify required checks, merge and Pages deployment separately.

The calendar refresh retains the [independently verified December 30, 2026 entry](EDMONTON-DECEMBER-30-SOURCE-RESTORATION-v307.md) while its daily page is unavailable. Generic Christmas Eve tabs do not resolve the [Edmonton service conflict](UKRAINIAN-CHRISTMAS-EVE-2026-SOURCE-REVIEW.md). A refresh that only changes the retrieval time leaves the existing timestamp in place.

The older November-only Melkite and historical Office importers still require separate migration because their output and source assumptions differ. Do not rerun those directly on protected main until reviewed.
