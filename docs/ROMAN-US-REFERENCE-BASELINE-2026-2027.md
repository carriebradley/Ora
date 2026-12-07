# Roman U.S. reference editions and source-selection policy — 2026–2027

**Evidence checked:** December 7, 2026. **Jurisdiction:** Latin Church, dioceses of the United States of America. **Status:** audit reference, not approval of Ora or a reproduction license. Governs fidelity work in [V1 issue #154](https://github.com/carriebradley/Ora/issues/154), the [Roman fidelity gate](ORA-V1-ROMAN-FIDELITY-GATE.md), and the [first-date comparison](roman-parity/2027-01-11.md).

## Edition register

| Field | Reference to use for U.S. comparisons | Scope / constraint |
| --- | --- | --- |
| **Calendar** | USCCB, *Liturgical Calendar for the Dioceses of the United States of America — 2027*, first printing April 2025, emendation February 2026 | The applicable Proper of Saints, celebrations and ranks, Mass Lectionary number/citations, calendar precedence and Hours psalter week. The February 2026 emendation includes October 9, 2027. It is not every diocese's complete proper calendar. |
| **Mass prayers and rubrics** | *Roman Missal, Third Edition* for the dioceses of the United States (2011), deriving from the emended 2008 Latin third typical edition | Compare Ordinary, Proper of Time, Proper of Saints, Common, authorized alternatives, celebrant/deacon roles, Eucharistic Prayer and preface options. Never infer a selected optional prayer from a date alone. |
| **Mass readings** | *Lectionary for Mass for Use in the Dioceses of the United States of America*, second typical edition (1998/2001), and *Lectionary for Mass Supplement* (2017) | Compare reading/psalm/acclamation/Gospel **appointments** to the corresponding Lectionary number and approved translation. USCCB daily pages provide inspectable dated readings, but are not proof of rights to redistribute them. |
| **Liturgy of the Hours** | U.S. *Liturgy of the Hours*, **First Edition**, four-volume reference, with applicable calendars and approved supplements | This is the working parity reference **until an applicable Second Edition volume is actually published and authorized for use**. The USCCB has reported Second Edition approval/confirmation and future publication; no unshipped revision should be silently blended into the First Edition. |
| **Alternative Scripture** | Public-domain Douay–Rheims/Challoner (with explicit edition and verse mapping) | Useful for a clearly labelled historical translation of an **appointed** passage. Not the current U.S. Lectionary wording or First Edition Hours text. Normalize verse ranges explicitly; do not claim that similar words are approved translation. |
| **Personal source** | Device-local user's own Missal/Hours PDF or EPUB | May permit private comparison/navigation without bundling a copyrighted service book. Provenance must say *private saved source*; a successful local import does not establish that Ora automatically selects every proper, heading or alternative correctly. |

### Sources and version evidence

1. [USCCB 2027 Liturgical Calendar](https://www.usccb.org/resources/2027cal.pdf), PDF pp. 4–8 and printed pp. 5–7: 2027 Lectionary editions/cycles, Hours volumes, local calendar exceptions and transfers.
2. [USCCB calendar index](https://www.usccb.org/committees/divine-worship/liturgical-calendar): official annual calendar revisions and scope.
3. [USCCB Roman Missal background](https://www.usccb.org/prayer-and-worship/the-mass/general-instruction-of-the-roman-missal/roman-missal) and [General Instruction](https://www.usccb.org/prayer-and-worship/the-mass/general-instruction-of-the-roman-missal): applicable Third Edition Mass.
4. [USCCB Lectionary policy](https://www.usccb.org/offices/new-american-bible/liturgy): since May 19, 2002, the revised NAB-based Lectionary is the usual official English Mass text in U.S. dioceses (with the stated children's-Lectionary exception). It describes the 1970 NAB basis of First Edition Hours biblical readings/canticles, excluding the three Gospel canticles.
5. [USCCB Liturgy of the Hours Second Edition project](https://www.usccb.org/prayer-and-worship/liturgy-of-the-hours/liturgy-of-the-hours-second-edition): distinguish manuscript approval/confirmation from a volume becoming applicable and available; reassess this register as the transition occurs.
6. [USCCB publication guidelines](https://www.usccb.org/committees/divine-worship/policies/guidelines-for-the-publication-of-liturgical-books), effective November 29, 2026. Source fidelity, publication authentication and copyright permissions are independent decisions; Ora's offline PWA status requires separate rights review in [publication-rights tracker](ORA-V1-PUBLICATION-RIGHTS.md).

## Dated U.S. calendar rules to lock for 2027

These are **reference appointments**, not a suggestion to impose every local obligation on a user without a chosen U.S. jurisdiction:

| Date / range | USCCB witness | Consequence for parity |
| --- | --- | --- |
| Nov. 29, 2026 – Nov. 21, 2027 | Lectionary Sunday **Year B** | Must not show a Sunday Year A/C cycle unless a legitimate calendar alternative is explicitly selected. |
| Jan. 11 – Feb. 9, May 17 – Nov. 27, 2027 | Weekday Lectionary **Cycle I** | Memorials usually keep weekday readings unless proper obligatory readings/valid choices apply. |
| Jan. 3, 2027 | U.S. **Epiphany**; Jan. 10 Baptism of the Lord | Use the U.S. date for U.S. baseline; separate other-jurisdiction Epiphany options. |
| Mar. 25 → Apr. 5, 2027 | Annunciation moved from Holy Thursday | Do not use Annunciation readings/Hours on Holy Thursday or silently omit its transferred solemnity. |
| May 6 / May 9, 2027 | Thursday Ascension **May 6** in ecclesiastical provinces **Boston, Hartford, New York, Omaha and Philadelphia**; following Sunday **May 9** elsewhere in the U.S. | Preserve the chosen jurisdiction setting for both Mass and Hours. The 2027 calendar is controlling here; older general event webpages can list a different province set. |
| May 30, 2027 | U.S. Most Holy Body and Blood of Christ | Preserve the Sunday observance in the U.S. calendar; do not silently conflate transferred/non-transferred regional cycles. |
| June 5, 2027 | Immaculate Heart of Mary **optional** alongside Boniface and Saturday BVM options | Do not promote one option to an obligatory memorial or replace the weekday without a permitted choice. |
| Nov. 1, 2027 | All Saints remains a **solemnity**, but U.S. Monday Mass-attendance precept is abrogated | A change to obligation is **not** a change to rank or daily Mass/Hours assignment. |

**Local exceptions:** diocesan/provincial proper observances and dedications are not exhaustively listed in the national calendar; Hawaii has a particular holyday rule. Record province/diocese before asserting a local obligation. The Roman U.S. default is not an Edmonton, Newton, Sarum or non-U.S. calendar.

## Optional-appointment and provenance policy

A comparison record must keep the following fields separate: **appointed celebration** (calendar), **source book and location**, **required component**, **permitted option or substitution**, **actual Ora selection**, **rendered edition/translation**, **publication permission state**, and **comparison outcome**.

Use one of these outcome labels, never a generic unchecked 'verified':

- `confirmed-appointment`: exact day/component reference checked against the authoritative calendar, Lectionary or First Edition Hours witness; wording can still be unverified.
- `confirmed-rendered`: displayed selection, order and permitted wording were compared with the named reference and rights for published words separately recorded.
- `permitted-option`: the source allows alternatives; Ora must label them and not preselect one without user input.
- `mismatch`: an actual contrary or missing component supported by named evidence; add a focused test/issue.
- `unverified`: source not inspected, unavailable private book, or published-page citation does not support the conclusion.

**Do not** treat four-week psalter presence, correct date labels, HTTP 200, an EPUB search match, or a successful browser run as complete approved liturgical text parity.

## Release gate / future edition transition

All Mass/Hours comparisons must name this reference edition and explicitly flag alternate text, missing official propers and selected settings. Revisit the register when a Second Edition Hours volume or revised Lectionary actually becomes applicable, rather than treating approval news as automatic adoption. The [first-date matrix](roman-parity/2027-01-11.md) begins the necessary element-by-element audit. Real-iPhone source-book checking and public digital-text permissions are separate V1 gates.
