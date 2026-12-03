# St. Josaphat Cathedral fixed-prayer audit — December 3, 2026

Advances [#169](https://github.com/carriebradley/Ora/issues/169) and follows the [previous cathedral antiphon source review](UKRAINIAN-CATHEDRAL-PARISH-SOURCE-REVIEW.md).

The existing read-only source diagnostic now inspects PDF pages 11–12 and 26–30 in addition to pages 4–10. It uses Ora's vendored PDF.js and the same English item and row filters. It records only page/row positions, candidate headings, recognized minister categories, bare speaker cues, repetition counts and Cyrillic-row counts. The original PDF and prayer bodies are not committed or included in the report.

Review targets: Trisagion and festal alternatives; Communion preparation and invitation; thanksgiving; Ambo Prayer; dismissal. The existing fingerprint and antiphon checks remain unchanged. A marker match does not certify its meaning, identify a local service appointment, or authorize automatic expansion. Missing or unexpected markers require direct source review. The report is intended to support a subsequent, edition-specific correction rather than alter any prayer now.

The workflow is triggered by the dedicated `ora-cathedral-pdfjs-source-audit-*` branch. No runtime files, interface, private books or version number are changed. Source extraction and actual reader results are pending; visual review of the original pages remains necessary before changing source-specific boundaries.

## Follow-up: Communion preparation and invitation

The v495 candidate (#246) has passed the dedicated actual-PDF browser audit: three opening stanzas plus the final stanza for each of the three hymns, nine closed antiphon choices, two closed feast alternatives, preserved closing prayer repetition counts, and no mobile overflow. General regression and WebKit checks were still pending when the source audit completed. The original page images were not independently reviewed.

The next read-only comparison targets page 27 (37 extracted rows): the preparation heading at row 11, candidate preparation span 12–32, Communion of the Faithful heading at row 33, English deacon invitation at row 34, and candidate people's response at rows 35–37. The source diagnostic stores normalized alphabetic lengths and SHA-256 digests, not prayer text. The browser checks corresponding heading semantics, minister labels, and source/display letter parity. These spans remain candidates until the results are reviewed; a mismatch may reflect a rubric, heading boundary, wrapping, or actual missing words. Do not interpret matching letters as punctuation or visual fidelity. No runtime changes or automatic appointment changes in this follow-up.

### Verified outcome

On December 3 the authenticated source and actual 390px reader comparison on PR #247 head b376dddf34748f1404d387ef3a3aa48c89bd8652 matched all three spans: preparation (589 normalized letters, All), invitation (36, Deacon), and response (62, All). Both headings were present as semantic HTML headings, each span was rendered as one prayer line, and all previously established cathedral checks passed. The source page 27 span and roles are now mandatory in the dedicated CI workflow, including failure on absent evidence. This validates normalized alphabetic content and the English minister attribution, not exact punctuation or visual typography. No runtime change is required for these Communion prayers. Full visual source review and the remaining fixed prayers are outstanding.

## Follow-up: Thanksgiving Litany and Ambo Prayer

The final Communion audit head `35820e6844efd95f58b2e9578c77b972278b0142` passed its dedicated authenticated PDF/browser checks, including mandatory page 27 word and role comparisons. The next diagnostic compares six candidate alternating petitions/responses on page 28 (rows 16–27) and five candidate prayer lines on page 29 (rows 6–22) following their respective headings. Each span is compared to the corresponding ordered rendered prayer line, including role attribution and normalized alphabetic SHA-256 digest. It reports heading uniqueness/semantics, missing or split lines, and possible source boundary errors. The priest's Thanksgiving prayer crossing the page boundary is deliberately excluded, as are the separately tested counted Ambo acclamation and final dismissal. These are read-only comparisons pending results, not new mandatory assertions or a claim of full text fidelity. No original words, files, or runtime behavior are changed.

### Thanksgiving results and report integrity

On December 3, the authenticated source/browser report at #248 head 32e58d0adcd214bc8585aa62ca5a31069c7067c0 showed all six Thanksgiving Litany spans matched in order: Deacon 132, All 13, Deacon 47, All 13, Deacon 124, All 10 normalized alphabetic characters. Both heading semantics and all six speaker labels matched; no nested source roles were present. These six comparisons are now mandatory in the dedicated audit. The first two Ambo comparisons also matched, but the check summary was truncated during the third comparison, so the remaining Ambo results cannot yet be certified. The workflow now emits compact valid JSON with an explicit size fallback and retains full report artifacts, rather than cutting JSON mid-field. New CI results are pending. No runtime or prayer text changes.

### Complete Ambo results

The complete compact source report from #249 head bbbadd54d57cfe87cfa718a139f6eebf62346ff5 authenticated the original cathedral PDF and confirmed all five page 29 Ambo spans: Deacon 19, All 18, Deacon 18, All 58, Priest 478 normalized alphabetic characters. Each source/display digest and role matched, no nested source roles were present, and the heading was unique and semantic. The six Thanksgiving assertions also passed. The five Ambo comparisons are now mandatory in the dedicated CI audit. No runtime corrections are needed for these spans. This is bounded letter/role parity, not punctuation, visual typography or complete service certification; the cross-page priest Thanksgiving prayer remains outside the comparison.
