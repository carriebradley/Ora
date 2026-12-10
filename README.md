# Ora — daily prayer companion

A static JavaScript PWA for private devotional prayer, hosted publicly through GitHub Pages. There is no build step or backend.

Run locally with `python3 -m http.server 8765`, then open `http://localhost:8765/`.

## Main sections

- Today: the selected tradition's day, fasting observance, quote and sacred art.
- Pray: Roman and Byzantine morning, evening and night prayer; Traditional/Sarum hours. Roman Pray is limited to Morning Prayer, Evening Prayer and Compline, not the complete official modern Liturgy of the Hours. Text-to-speech sessions are currently disabled; linked Divine Office audio is separate.
- Readings: Roman daily readings, Byzantine references/text when available, and Traditional/Sarum Mass readings.
- Liturgy: separate Roman Mass and Divine Liturgy prayer readers. Scripture stays in Readings; publisher references are consolidated in More. For dates with verified Edmonton source data, the Ukrainian Liturgy has English troparia, kontakia, prokeimenon, Alleluia verses and Communion hymn in the optional dated propers section; the Melkite calendar remains independent.
- Justice: Catholic social teaching and spiritual readings.
- More: Calendar, heritage material, settings and source credits.

## Calendar settings

Roman Ascension, Corpus Christi and Epiphany transfers and Sarum Lady-Day transfer are configurable. Byzantine views retain the **Ukrainian / Melkite selector**. Ukrainian uses **Edmonton** dated calendar facts and references, with New Westminster fixed commemorations and an explicitly labelled calculated cycle where Edmonton is missing or inconsistent. Canadian obligations are not imposed as U.S. requirements. Melkite retains Newton’s verified 2026 data. Ukrainian and Melkite service selection is labelled as the common calculated Byzantine cycle; local source conflicts remain explicit. Historical comparison engines are not selectable app calendars. Other years have no verified service schedule. The optional **Liturgical Text** reader opens private PDFs and unencrypted text EPUBs on the device, without uploading them. Each Ukrainian and Melkite service has a separate saved-book slot; existing documents and bookmarks are preserved. A saved Roman Missal EPUB displays daily propers, Gloria, Apostles’ Creed (Nicene fallback if necessary), and available general Eucharistic Prayers directly in the Mass view. Instructions are hidden; explicit source response labels retain their visual distinction. Ambiguous or unmatched days are reported, not guessed. The original book remains searchable from file management. See [the current audit](docs/ORA-AUDIT-2026-11-12.md) for completed checks, official sources, and remaining verification.

## Important files

| File | Purpose |
| --- | --- |
| `calendar.js` | Roman and Byzantine calendar engines |
| `melkite-2026.js`, `melkite.js` | Dated Newton calendar facts and integration |
| `tools/import_melkite_calendar.py` | Reproducible import from the supplied calendar PDF; requires PyMuPDF |
| `sarum.js`, `sarummass.js` | Traditional calendar and Mass texts |
| `hours.js`, `content.js` | Prayer texts, devotional adaptations and prayer flows |
| `oor.js`, `oortext.json` | Archived Roman Office of Readings index and source records; not loaded by the app or its offline shell |
| `app.js`, `index.html` | UI |
| `sw.js` | Versioned offline app shell and persistent downloaded texts |
| `fetch_readings.py`, `fetch_divineoffice.py`, `fetch_angelus.py` | Scheduled content updates |

The active feed workflow is `.github/workflows/readings.yml`. The verification workflow is `.github/workflows/verify.yml`. External Scripture, art, audio and large text downloads need an initial successful connection; installing Ora does not download every external resource.

## Version 1 testing

Before marking Version 1 complete, follow the [iPhone acceptance checklist](docs/ORA-V1-IPHONE-ACCEPTANCE.md) after the automated release gate passes. The real-device check is essential for installed Safari behavior and private PDF/EPUB persistence; these are not covered by Chromium alone.

## Text sources and credits

Newton calendar facts are attributed by date and page. Roman daily readings come from the official USCCB RSS feed and are served through Ora’s dated readings archive. Selected First Edition Roman Office prayers, Douay–Rheims Scripture, and historical translations are identified in the app. See [Roman prayer sources](docs/ROMAN-PRAYER-SOURCES.md) for editions and credits, and [readings delivery](docs/ORA-V1-PUBLICATION-RIGHTS.md) for archive and offline behavior. Private service books stay on the device.

## Verification

Run `node --test --test-isolation=none tests/*.test.cjs` with Node 24 or newer. See [browser audit instructions](tests/README.md). GitHub Actions runs the regression suite and Chromium mobile/desktop audit and retains screenshots. Safari and real screen-reader checks remain separate.
