# Ora Roman Mass readings delivery

Ora is a noncommercial devotional app hosted on GitHub Pages. The scheduled importer reads the official USCCB daily RSS feed and stores up to 800 dates in `readings.json`. The reader shows the dated passage bodies and can cache them for offline use. User-imported PDF and EPUB books remain on the device.

Source references: [USCCB daily readings](https://bible.usccb.org/) · [USCCB publication guidelines](https://www.usccb.org/committees/divine-worship/policies/guidelines-for-the-publication-of-liturgical-books) (effective November 29, 2026) · [ICEL publication policies](https://www.icelweb.org/PubPolicy.PDF)

## References-only mode

A tested, **opt-in** citation-only distribution path is now available:

- To preview without modifying the public dataset: `python3 publication_readings.py --input readings.json --output /tmp/ora-readings-references.json`. The script refuses in-place modification.
- To intentionally make the scheduled refresh write only citation metadata to its selected `--out` file: set `ORA_READINGS_PUBLICATION_MODE=references-only` on the importing process. The default remains `full` for now; do not change production behavior by accident.
- The reduced file retains the date, source link, Scripture citations, external audio IDs, and independent Justice readings; it removes **all** USCCB passage body text and other non-whitelisted per-day fields. The app renders citations and a link to the original USCCB page without blank passages or invalid read-aloud controls.
- Before switching the public release, update the deployed dataset **and** scheduled GitHub Actions environment, test the published URL and offline behavior, and assess existing published Git history and older cached copies. A reference-only future dataset cannot retroactively erase public repository history or private client caches.

**Scheduled workflow switch:** When set, `ORA_READINGS_PUBLICATION_MODE=references-only` runs the converter even if the RSS download fails. This mode is opt-in; the default remains full readings. Verify the deployed site and offline reader after an intentional switch.
