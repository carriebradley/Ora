# January 11, 2027 — Roman Office of Readings scope audit (v462)

**Audit status: partial appointment comparison, NOT a complete or officially authenticated Office.** Linked to [V1 issue #163](https://github.com/carriebradley/Ora/issues/163) and the [full-day worksheet](ROMAN-FULL-DAY-PARITY-WORKSHEET-2027-01-11.md).

## Date and reference

The national U.S. calendar selects **Monday of Ordinary Time, Week I** on 2027-01-11, with Psalter Week I. The [Monday Week I Office of Readings witness](https://divineoffice.org/ord-w01-mon-or/) identifies **First Edition Volume III, ordinary p. 651, psalter p. 702**. The external site sometimes displays a different *current-day* heading above its reusable Monday template; its inner Monday Week I body, not that header, is the cited source.

## Actual selection in Ora

- `LitCal.oorKey(2027-01-11)` resolves to `o1-1`.
- `oor.js` appoints **Sirach 1:1–18**; Ora renders its reference and requests the **Douay–Rheims** biblical passage. The witness appoints the same Scripture citation.
- The second reading is **Clement of Rome, Letter to the Corinthians 59:2–60:4; 61:3**. `oortext.json` contains the matching indexed passage in **Kirsopp Lake's 1912 translation**. This is a distinct historical translation, not authenticated wording from the U.S. First Edition.
- Ora offers an external full-office link and now explicitly announces **“Readings index only — not the complete Office of Readings.”**

## Missing or unverified parts

| Part in Monday Week I witness | Ora selection | Recorded status |
| --- | --- | --- |
| Opening, hymn, Psalm 6, Psalm 9A in two parts, antiphons and psalm prayers | Not part of `oorHTML` | **missing-content** |
| First reading, Sirach 1:1–18 | Appointed reference and Douay–Rheims text; **first responsory absent** | **missing-content** |
| Second reading, Clement 59:2–60:4; 61:3 | Correct historical source index; First Edition translation **not** certified; **second responsory, collect and acclamation absent** | **missing-content** |

The witness gives the first responsory under **Sirach 1:7, 10, 1, 9** and the second under **Psalm 77:14–16**. These citations are evidence for future source-backed implementation, not authorization to copy their complete texts. The Office's concluding prayer and acclamation must also be checked for the calendar date and permitted celebration options.

### What the tests prove

`tests/roman-oor-jan11-parity.test.cjs` runs the actual date resolver and renders the actual `oorHTML` with the current index; `tests/browser-audit.cjs` checks the real phone-width screen and visible scope notice. The structured worksheet has three source-to-Ora comparisons newly marked `missing-content`, **`oraCompared=true` and `textCompared=false`**. They do **not** constitute a pass for complete prayer content or a claim of approved English word-for-word parity.

Across the first-date worksheet, **21 of 27** rows now have bounded selections or renderer findings; **0 of 27** have certified text identity with the printed approved U.S. First Edition. The remaining six rows include Mass propers/options and the three daytime Hours. Obtain and compare the actual First Edition rubrics and permissioned text before closing issue #163.

## Follow-up: Douay–Rheims preview boundaries (v533)

The weekday First Edition witnesses appoint these references, but the same numeric ranges in the Douay–Rheims–Challoner edition end early. A different endpoint is not enough to prove the full passage aligns verse for verse.

| Office date | Appointed citation and witness | Douay–Rheims comparison |
| --- | --- | --- |
| Jan 11, 2027 | [Sirach 1:1–18](https://divineoffice.org/ord-w01-mon-or/) | [Ecclesiasticus 1](https://ccel.org/c/challoner/douayrheims/Ecclesiasticus/01.html): the closing image of wisdom’s root and branches is in verse 25, after the old preview’s verse 18. |
| Jan 12, 2027 | [Sirach 11:12–28](https://divineoffice.org/ord-w01-tue-or/) | [Ecclesiasticus 11](https://ccel.org/c/challoner/douayrheims/Ecclesiasticus/11.html): at verse 28, the Douay reaches the judgment according to deeds, but the appointed reading continues through the warning against judging a person happy before death. |
| Jan 13, 2027 | [Sirach 24:1–22](https://divineoffice.org/ord-w01-wed-or/) | [Ecclesiasticus 24](https://ccel.org/c/challoner/douayrheims/Ecclesiasticus/24.html): the final reference to the covenant and Moses’s law appears in verses 32–33, after the old preview’s verse 22. |

Ora keeps each appointed citation and dated Full office link, but omits the inline preview rather than substituting or reconstructing the text. Previously cached snippets are no longer requested by these entries. This is a passage-boundary check, not approved-translation parity. No liturgical text was added; remaining Sirach ranges and responsories are not covered by this change.

## Follow-up: dated offline psalm preview (v537)

The [Monday Week I First Edition witness](https://divineoffice.org/ord-w01-mon-or/) (Vol. III, Psalter p. 702) and [four-week psalter index](https://catholic-resources.org/LoH/Psalter-Hours.html) agree on Psalm 6 and the two parts of Psalm 9A. Direct comparison of their beginnings and endings with Ora's existing Divinum Officium Douay–Rheims psalter verifies 6:2–11, 9:2–11, and 9:12–21. The latter ends before Douay Psalm 9:22, which begins the material numbered Psalm 10 in the Hebrew system. Split verses display as separate lines without expanding the boundary. The preview is limited to January 11, 2027 and opens offline after Ora is installed or cached.

The preview excludes the opening, hymn, antiphons, doxologies, psalm prayers and verse/response. It is not the Grail wording or an approved full Office. The dated Full Office link remains. No source text was added to the repository.

## Follow-up: Tuesday and Wednesday psalm previews (v538)

These date-specific previews use the same bundled Douay–Rheims psalter as Monday. Compare the [Tuesday Week I witness](https://divineoffice.org/ord-w01-tue-or/) (Vol. III, Psalter p. 722), [Wednesday Week I witness](https://divineoffice.org/ord-w01-wed-or/) (p. 744) and [appointment index](https://catholic-resources.org/LoH/Psalter-Hours.html). Verified the start and end of each part against Ora's psalm data.

| Date | Office reference | Douay–Rheims reference | Displayed lines |
| --- | --- | --- | --- |
| Jan 12, 2027 | Psalm 10:1–11 | Psalm 9:22–32 | 13 |
| Jan 12, 2027 | Psalm 10:12–18 | Psalm 9:33–39 | 8 |
| Jan 12, 2027 | Psalm 12:2–9 | Psalm 11:2–9 | 9 |
| Jan 13, 2027 | Psalm 18:2–7 | Psalm 17:2–7 | 9 |
| Jan 13, 2027 | Psalm 18:8–20 | Psalm 17:8–20 | 14 |
| Jan 13, 2027 | Psalm 18:21–30 | Psalm 17:21–30 | 10 |

Psalm 10 begins at verse 22 of Douay Psalm 9; the Office headings therefore retain “Psalm 10” rather than using the automatic whole-psalm display number. Each part includes all lines of its boundary verses (including 17:7a–b). Antiphons, doxologies and psalm prayers are not included. This is a historical preview, not Grail wording or the complete Office.
