# St. Josaphat Cathedral fixed-prayer audit — December 3, 2026

Advances [#169](https://github.com/carriebradley/Ora/issues/169) and follows the [previous cathedral antiphon source review](UKRAINIAN-CATHEDRAL-PARISH-SOURCE-REVIEW.md).

The existing read-only source diagnostic now inspects PDF pages 11–12 and 26–30 in addition to pages 4–10. It uses Ora's vendored PDF.js and the same English item and row filters. It records only page/row positions, candidate headings, recognized minister categories, bare speaker cues, repetition counts and Cyrillic-row counts. The original PDF and prayer bodies are not committed or included in the report.

Review targets: Trisagion and festal alternatives; Communion preparation and invitation; thanksgiving; Ambo Prayer; dismissal. The existing fingerprint and antiphon checks remain unchanged. A marker match does not certify its meaning, identify a local service appointment, or authorize automatic expansion. Missing or unexpected markers require direct source review. The report is intended to support a subsequent, edition-specific correction rather than alter any prayer now.

The workflow is triggered by the dedicated `ora-cathedral-pdfjs-source-audit-*` branch. No runtime files, interface, private books or version number are changed. Source extraction and actual reader results are pending; visual review of the original pages remains necessary before changing source-specific boundaries.
