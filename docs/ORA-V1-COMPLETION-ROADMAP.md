# Ora Version 1 completion roadmap
Updated: 4 December 2026

## Objective
Complete an accurate Roman-first Catholic spiritual companion that follows the whole Church-appointed liturgical day: both **Mass and the Liturgy of the Hours**, from the Office of Readings through Night Prayer. For the Roman Rite, correct appointed readings, prayers, liturgical order, rubrics, and translation provenance take precedence over a devotional approximation. The PWA is publicly hosted and must not imply ecclesiastical authentication or unauthorized reuse of texts. The November 15 scope is being revised; see [the proposed Roman fidelity gate](ORA-V1-ROMAN-FIDELITY-GATE.md).

## Release scope and definition of done
The Roman, Ukrainian Greek Catholic (Edmonton-first), Melkite Greek Catholic (Newton-first) and Traditional/Sarum selections must reliably:
- Show the correct liturgical day, observance precedence, fast, season, and calendar context without substituting a saint or weekday for a higher-ranking Sunday.
- Display a short, sourced primary saint biography when that saint is actually commemorated; avoid invented biographies or misplaced source alternatives.
- Present Today, Pray, Readings, Liturgy, Calendar, and settings coherently and consistently in light/dark mode at iPhone widths.
- Distinguish complete verified excerpts from historical alternatives, calculated calendar data, external sources, unverified or missing readings, and device-local books.
- Support the existing private book reader, bookmarks, and offline use without losing existing user data.
- Have a green GitHub Actions regression and browser audit on the release commit, plus human iPhone/Safari acceptance testing.
- Preserve the user's editorial preferences: title case rather than accidental ALL CAPS, Gaudete/Laetare on the correct third Advent/fourth Lent Sundays, primary saint only on Today and full list in Calendar, tradition-aware saint quotes/art, simple cards and source credits.

**V1 scope is under revision as of November 22, 2026.** The owner has identified fidelity to the actual Church-appointed Roman **Mass and complete Liturgy of the Hours** as the top product priority; Morning Prayer is an important example, not the entire scope. The previous exclusion of a full Roman liturgical day from V1 is **superseded as a planning assumption**. Before a feature freeze, agree on the exact coverage and acceptance evidence in [the proposed Roman fidelity gate](ORA-V1-ROMAN-FIDELITY-GATE.md). Passing section-presence tests alone does not establish liturgical fidelity.

The full year of historical Office of Readings texts and fully bundled copyrighted service books remain optional future enhancements. The complete Roman liturgical-day experience may use authorized official editions, a clearly labeled alternative translation, or an on-device licensed source, but must not present invented or mismatched Mass texts or Hours as Church-appointed liturgy. Existing Byzantine source-safety requirements remain in force.

## Current handoff

- `ora-v535` removes five confirmed shortened or misaligned Sirach previews (#163), preserving the appointed citations, date-specific Full Office links, and second-reading selections. See [the comparison with the U.S. First Edition witnesses and live Douay–Rheims responses](ROMAN-OOR-SIRACH-PREVIEWS.md). Complete matching historical ranges are not yet verified. Rollback: `57d661f1899433a787f920ed7f4795e9af8e17bd` (v534).

- `ora-v534` restores the Monday Week 33 Joel preview (#163). The [U.S. Office witness](https://divineoffice.org/ord-w33-mon-or/) appoints [Joel 4:1–3, 9–21](https://bible.usccb.org/bible/joel/4); the corresponding [Douay–Rheims–Challoner passage](https://ccel.org/c/challoner/douayrheims/Joel/03.html) is Joel 3:1–3, 9–21. Verified both endpoints and the split against the online editions; the old Douay chapter 4 request returned 404, and the corrected chapter 3 queries returned all 16 verses in the 1899 American Edition. Ora keeps the appointed citation, labels the historical numbering and preserves the dated Full Office link. No new text is bundled. Rollback: `7185d83f5bb7155afc6bc71e132deae0f241b721` (v533).

- `ora-v533` preserves the appointed Sirach citations for January 11–13, 2027 and withholds three known mismatched Douay–Rheims previews (#163). The dated Full office links and the second readings remain, with historical translations visibly identified. See [the passage comparison](ROMAN-OOR-JAN11-PARITY-v462.md#follow-up-douayrheims-preview-boundaries-v533). Other ranges, complete First Edition wording and rights remain open. Rollback: `a62acd06f716d23c4b55fb27fb74705b0b4d293c` (v532).

- The [Daytime Prayer follow-up](ROMAN-DAYTIME-ACCESS-v463.md) makes the private Roman Office book available from the Daytime disclosure, sharing the original file and bookmark with Office of Readings. Bundled Daytime text and approved-edition comparison remain open under #162 and #166. Owner-device acceptance remains pending under #171.
- See the [December 4 Roman V1 audit](ROMAN-V1-FOLLOW-THROUGH-2026-12-04.md) for the remaining source gaps and owner-device acceptance checklist.

- The starting production baseline is `ora-v523` at `960edc5b1dd09acad86730379454ddf35a6f9e70`. The live worker matched that version, and the [Praises pull request](https://github.com/carriebradley/Ora/pull/277) passed `verify` and `webkit`. This SHA is the rollback point for the next batch.
- GitHub Pages published `ora-v524` from `d55574b3120c470d6aee4627bd8a4eaacac2b261`. The live `app.js`, `sw.js` and `byzantine-office.js` matched that commit byte for byte. The [Psalter pull request](https://github.com/carriebradley/Ora/pull/278) passed `verify` and `webkit` before merge. Its two opening readings appear directly in Edmonton Great Matins on December 27, 2026. Isydor Dolnytsky's *Typikon*, pp. 182–183, keeps the customary Sunday order before the canon. The Byzantine Catholic Christmas-season schedule assigns Kathismata 2 and 3, Psalms 9–16 and 17–23 in Septuagint numbering. Ora uses its bundled Douay–Rheims text. The cathedral booklet, printed pp. 22–23, goes directly from the troparia to the two sessional hymns. Ora includes the Psalter readings without the intervening refrains and litanies and notes this in the reader. [Edmonton calendar](https://www.eeparchy.com/calendar/2026-12-27) · [Psalter schedule](https://www.metropolitancantorinstitute.org/liturgy/Kathismata.html) · [St. Josaphat Sunday Matins](https://stjosaphat.ab.ca/wp-content/uploads/2020/04/PDF-Sunday-Matins-Booklet-Ukr-Eng.pdf)
- `ora-v525` adds the eight odes of the relatives' canon in Ora's English rendering of the 1761 Pochaiv December *Menaion*, PDF pp. 340–344. It uses the three troparia and Theotokion for each ode, the first Nativity irmos as the closing katavasia, and the Magnificat before Ode 9. Dolnytsky, pp. 182–183, places the Nativity kontakion and ikos and the relatives' sessional hymns after Ode 3, and the relatives' kontakion and ikos after Ode 6. The reader includes the sessional hymns and the relatives' kontakion and ikos from the same Menaion, PDF pp. 341–343. The earlier v524 deployment at `d112a7295ae526e463e67ca4c982c027d60a7d0a` is the rollback point. [UGCC liturgical editions catalog](https://plc-ugcc.blogspot.com/p/blog-page.html) · [Pochaiv December Menaion](https://drive.google.com/file/d/1QK1Gqq6D1IHiS9wtbfKNcNJdqVAncmNb/view)
- `ora-v529` adds the main Tone 6 Resurrection canon to December 27. Visual collation of the 1895 Lviv *Octoechos* (PDF pp. 640–648) confirms an irmos, two Resurrection troparia, then the canon’s own Theotokion in Odes 1 and 3–6 or Trinity hymn in Odes 7–9. See Dolnytsky’s Sunday-after-Nativity rubric (pp. 182–183 in the edition cited above, original scan printed pp. 204–205), which assigns the Resurrection canon on four, followed by the Theotokos on two, the feast on four and the relatives on four. The rollback point is `55a2d910e3757fc4eaaa07d57134f4de7765ecdb` (v528). [Lviv Octoechos](https://docs.google.com/file/d/0B4vzPDufLbhuZGZiaGU0X2tlS2s/view) · [Dolnytsky original scan](https://drive.google.com/file/d/0B4vzPDufLbhubXdxLUczVTIzXzQ/view)
- Shann’s irmoi and first two troparia correspond to Lviv in all eight odes. The closing hymns correspond in Odes 1, 3–6 and 9. Odes 7 and 8 use Ora renderings of Lviv’s Trinity hymns. Shann’s extra troparia in Odes 1 and 3–8 are outside the Lviv main canon, including the Ode 1 Pilate stanza and the Ode 3 stanza printed under Cross-Resurrection in Lviv. Shann’s closing Ode 9 Theotokion is also outside the Lviv main canon. The separate Theotokos stanza selection and Nativity repetitions require their own source review. [Shann, *Euchology*, pp. 188–196](https://ccel.org/ccel/shann/euchology/euchology.ii.html)
- The separate appointment review confirms the counts in both Dolnytsky and the Pochaiv December *Menaion*, PDF p. 340. Lviv prints a distinct canon of the Theotokos with more than two troparia per ode, and the dated rubric gives the count without identifying the two to use. Dolnytsky’s general Matins order explains the refrains and use of the first canon’s irmos. The available Royal Doors Sunday-after-Nativity parallel (December 28, 2025) uses the first Nativity canon in a different arrangement and does not establish the Edmonton repetitions for 2026. [Pochaiv December Menaion](https://drive.google.com/file/d/1QK1Gqq6D1IHiS9wtbfKNcNJdqVAncmNb/view) · [Lviv Liturgical Commission, Great Matins](https://liturhiya-lviv.blogspot.com/2018/02/orthros.html) · [Royal Doors 2025 parallel](https://liturgy.royaldoors.net/events/sunday-after-the-nativity-of-christ-commemoration-of-the-holy-and-righteous-joseph-the-betrothed-david-the-king-and-james-brother-of-the-lord-octoechos-tone-4-the-two-thousand-martyrs-who-were-b/)
- **UNRESOLVED for Edmonton, December 27, 2026 (checked December 4):** The [Eparchy calendar](https://www.eeparchy.com/calendar/2026-12-27) confirms Tone 6 and Resurrection Gospel 9 but provides no dated Matins text. No public Edmonton service sheet was found. The Ruthenian St. Stephen Tone 6 sheet omits the Nativity canon and cannot settle these questions. Keep the existing reader unchanged until an authoritative Edmonton source confirms the appointments.
  1. **UNRESOLVED: Theotokos selection.** Which two troparia of the separate Tone 6 Theotokos canon are sung in each ode.
  2. **UNRESOLVED: Nativity repetitions.** How each ode reaches four, especially Odes 5 and 6, where the available first-canon parallel prints two stanzas. The exact repeats in Odes 1, 3, 4, 7, 8 and 9 are unconfirmed.
  3. **UNRESOLVED: Nativity irmos count.** Dolnytsky’s general rule counts the first canon’s irmos and treats the closing katavasia separately. No dated Edmonton source confirms how the Nativity irmos is counted in this service.
- Edmonton assigns Tone 6 and Resurrection Gospel 9 (John 20:19–31). The Patriarchal Liturgical Commission's calendar for Ukraine assigns Tone 5 and Gospel 8 (John 20:11–18). Its detailed calendar, printed p. 237, confirms the four canon groups, the Nativity katavasia and the hymns after Odes 3 and 6. Use those shared appointments with Edmonton's local Resurrection tone and Gospel. The difference is recorded in the reader's scope note. [Edmonton calendar](https://www.eeparchy.com/calendar/2026-12-27) · [UGCC calendar](https://ugcc.ua/data/tserkovnyy-kalendar-ugkts-na-2026-rik-8059/) · [Detailed liturgical calendar, p. 237](https://www.scribd.com/document/1053828224)
- The public reproduction question remains a Version 1 blocker, with a tested references-only fallback awaiting a release decision. Keep [publication rights #166](https://github.com/carriebradley/Ora/issues/166), [device acceptance #171](https://github.com/carriebradley/Ora/issues/171) and [final verification #172](https://github.com/carriebradley/Ora/issues/172) open. Review the older open PRs against `main` before merging or closing any of them.

## Baseline confirmed on November 15, 2026

- `main` at initial acceptance: `dab9e5b8bdca3ca3bd19220ea8be4a00802856cd`; prior app build `ora-v323` passed Node and Pages verification. The roadmap change itself triggers a new workflow, which must be checked separately.
- `docs/roman-office-section-coverage-2026-2027.json` currently records 462/462 structurally present Morning/Evening sections in all eight configured transfer combinations. This is not an official complete Liturgy of the Hours certification.
- The historical source imports are not a Version 1 release gate: 105/562 indexed unique second readings are internally bundled as of this review.
- Older pull requests #31 (Byzantine minister labels) and #42 (Gregory Scholastica) overlap functionality already on the main branch; do not merge them blindly. Close or reconcile with current code before the final release.
- Remaining independent checks: Edmonton's quarantined dated data and December 24 conflict, Newton typikon service appointment confirmation, real iPhone/Safari and private book behavior, and the public text reproduction/review policy.

## Execution order

### P0 — Freeze, baseline, and triage
1. Keep the production main branch green. For substantive changes, work on a feature branch/PR where practical, merge only after tests pass, and retain a rollback commit SHA.
2. Audit current code and data against this release checklist; do not repeat implemented work.
3. Stop opportunistic one-reading-at-a-time additions unless they repair a release-blocking missing passage. Group future text imports by author/source and preserve exact editorial boundaries.

### P1 — Calendar and source correctness
1. Validate a representative date matrix across the 2026–2027 transitions, fasts, seasonal Sundays, Marian feasts, Great Lent, Pascha, Easter, first/second Vespers, Christmas Eve, transfer options, and December/January year boundaries.
2. Check Edmonton primary dated entries and New Westminster fallback against available official references, explicitly flagging the missing/quarantined dates; do not silently impose Canada-specific obligation rules on an American user.
3. Check Melkite Newton monthly typika against the dated selector before claiming daily service appointments are independently verified.
4. Keep the Edmonton December 24, 2026 no-liturgy/Basil conflict flagged until a revised eparchial source or direct authoritative confirmation resolves it.
5. Add regression tests for gaps found, not duplicated test suites for every completed feature.

### P2 — Core user workflows and quality
1. Perform a source-backed, complete Roman liturgical-day parity audit covering Mass and the Hours, with actual day appointments, options, proper prayers, readings, translations, omissions and role cues. The existing 462/462 office report is only structural; the private Missal reader is not a fully assembled Mass.
2. End-to-end tests for switching tradition/church, using Today > Pray > Readings > Liturgy > Calendar, deep links, font settings, contrast, touch behavior, correct titles, saint card and artwork behavior.
2. Preserve current structural Roman Office coverage: the checked 2026-11-12 through 2027-06-30 report has 462/462 sampled Morning/Evening offices with all tracked sections present across eight transfer combinations. Re-run the audit before release; section presence does not independently certify appointed translations or exact proper selections.
3. Check private PDF/EPUB handling for save, restore, replacement protection, text selection, speaker labels, rubrics, reading size, and offline behavior.
4. Test cache upgrades: app build and service worker match, last valid downloaded texts retained, no empty cards from missing network resources, no loss of saved local books.
5. Finish mobile visual and accessibility audit (320 and 390px; light/dark; user font setting).

### P3 — Rights, labels, and content coverage
1. Keep Scripture, Office readings, full liturgical translations, and source editions distinguished; copyright status, publisher permission and ecclesiastical approval are separate questions.
2. Verify current conditions for public PWA publication and offline caching before bundling restricted official translations, especially with the approaching USCCB effective date of November 29, 2026. Never infer rights from private devotional intent alone.
3. Treat USCCB's RSS-display website allowance and digital-application licensing as distinct: the existing fetch job stores up to 800 days in public `readings.json`, so an Ora-specific permission or a lower-risk source/reference-only alternative must be resolved before declaring a fully cleared public release. See `docs/ORA-V1-PUBLICATION-RIGHTS.md`.
4. Use linked publisher resources or the private on-device reader when rights/translation identity cannot be verified.
5. Maintain the Office of Readings inventory as an honest count of indexed, bundled and missing references. Do not block v1 on importing all remaining patristic texts.

### P4 — Release verification
1. Run the Node regression suite, browser/mobile audit and GitHub Pages published-build checks against the actual final commit.
2. Owner performs a short on-device Safari/PWA acceptance pass. Collect screenshots only for defects; test installed app, tab switching, selected rite, prayer text, font sizing, saved PDF/EPUB reopening, and airplane mode.
3. Fix release-blocking issues, repeat tests, then record a stable release SHA and concise limitation notes in README.
4. Do not declare v1 finished until checks succeed and owner reports device acceptance.

## What the owner needs to provide
- **Now:** One scope decision only: approve the v1 criteria above, allowing missing copyrighted or unverified texts to stay clearly linked/labeled rather than preventing release. Prior general implementation permissions remain in effect.
- **Later:** A short iPhone acceptance pass on a release candidate. Report visible defects or Safari-specific problems. No need to repeat design requests.
- **Only if needed:** Authoritative correction from Edmonton for the December 24 service conflict, or a specific rights-holder grant if importing a protected translation becomes essential. The assistant should research and prepare citations or a draft inquiry first, rather than asking the owner to search for documents.

## Status discipline
Every subsequent work session should report: (1) changes actually committed; (2) verification and deployment status separately; (3) remaining release blockers; and (4) the next highest-priority task. Avoid claiming background progress. Do not say a source is verified merely because a URL exists. Prefer fewer comprehensive releases to a stream of microscopic commits.
