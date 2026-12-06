# Office of Readings: Friday, Week 4 — 2 Thessalonians 2:1–17

Ora `ora-v574` (proposed) keeps the appointed Office citation **2 Thess 2:1–17** and changes only the Douay–Rheims preview request, so the reading loads instead of failing.

| Item | Witness |
| --- | --- |
| Appointment | [Divine Office, Ordinary Time Week 4, Friday, Office of Readings](https://divineoffice.org/ord-w04-fri-or/) — U.S. *Liturgy of the Hours*, Vol. III, Proper of Seasons, p. 160. The first reading is shown as 2 Thessalonians 2:1–17 and ends “every good work and word,” immediately before the responsory. |
| Preview translation | Douay–Rheims, 1899 American Edition (Challoner revision), public domain; the same pinned edition Ora's chapter-length check uses ([seven1m/open-bibles `3c3298f`](https://github.com/seven1m/open-bibles/blob/3c3298f0e12b14f279c3080851e07745d8403d0a/eng-dra.usfx.xml)). |
| Numbering | The Douay chapter has 16 verses (`2TH:12,16,18` in Ora's table); its verse 16 matches the final verse numbered 17 in modern editions. |
| Live behavior (translation=dra, checked online by the reviewer) | `2 thessalonians 2:1-17` → HTTP 404. `2 thessalonians 2:1-16` → HTTP 200, 16 verses from chapter 2, the last ending “Exhort your hearts, and confirm you in every good work and word.” This sandbox cannot reach bible-api.com, so these two responses were not re-run when the fix was prepared. |

## Change
- `oor.js` `o4-5`: `q` is now `2 thessalonians 2:1-16`, and `draRef` is `2 Thessalonians 2:1-16`. The reader says “In the Douay–Rheims this passage is numbered 2 Thessalonians 2:1-16,” the same pattern as the Joel entry. The displayed citation `r` is unchanged.
- No text is bundled. The preview is still fetched at read time, and Ora's existing check still refuses a reply that is incomplete, from another chapter or from another book.

## Regression
`tests/roman-oor-2thess.test.cjs` renders the real page for **5 February 2027** and feeds its reference into Ora's own text loader with a fixture. It checks that the weekday reading `o4-5` is selected, the Office citation is unchanged, the only request is `2 thessalonians 2:1-16` (`translation=dra`), verses 1–16 are shown ending at the Office's closing clause, no verse 17 appears, and a reply stopping at verse 15 is refused. Verses 1–15 of the fixture are fictional; the closing clause of verse 16 is quoted from the public-domain Douay–Rheims.

On 5 February 2027 St. Agatha's memorial is also kept. The weekday first reading stands and her second reading, Methodius of Sicily, replaces the weekday's; the test records this existing behavior. The weekday's second reading (a fourth-century author, Homily 18) is unchanged and shows on days without a proper memorial.

## Still open
The Douay preview is a historical translation, not the approved First Edition wording. Whether the full First Edition text may be bundled remains a separate rights question. The Friday second-reading entry was not re-reviewed here.
