# Roman Daytime Prayer navigation — Ora v463

## Follow-up · ora-v531

From Roman Lauds, Vespers or Compline, expand **Daytime Prayer** and **Use a saved Office book** to open a private PDF or EPUB. Choose the Hour for the selected date in the book. The Office of Readings screen keeps its existing book access. Both routes use the same local book and last-read bookmark.

For Monday, January 11, 2027, the national U.S. calendar assigns Psalter Week I. The Monday Midday witness points to First Edition Vol. III, Ordinary p. 659 and Psalter p. 711. The app still leaves the choice of section to the reader. No approved Daytime wording was added. An actual approved or device-local edition remains necessary for a complete text comparison. The synthetic EPUB exercises offline access and bookmark persistence only. [USCCB calendar, printed p. 15](https://www.usccb.org/resources/2027cal.pdf) · [Monday Midday witness](https://divineoffice.org/ord-w01-mon-dp2-current/)

On December 4, both January 11 Universalis links returned the provider’s **Other dates** page. It explains that the free website covers yesterday, today and the week ahead. The reader now states that limit beside the links. [U.S. Midday link](https://universalis.com/usa/20270111/sext.htm) · [Boston Midday link](https://universalis.com/usa.boston/20270111/sext.htm)

A local Chromium update from v529 to v531 used the app’s **Update now** button and checked the new controlling worker. The synthetic Office EPUB retained its original bytes and section bookmark, and reopened from Daytime Prayer offline. The Chromium regression suite now repeats the update with two successive build numbers, checks that the old shell is retired, and verifies the saved book’s bytes and bookmark after a fresh offline navigation. Installed iPhone acceptance remains pending.

## Original source-link implementation · ora-v463

Issue [#162](https://github.com/carriebradley/Ora/issues/162). **Source-linked access only, not an internal complete Office.**

Under **Today’s Prayers → Roman**, expand **Daytime Prayer · Terce / Sext / None** to open the three separate Hours for the currently selected date. These external Universalis pages require internet and may use wording or local options different from Ora's selected Roman calendar. Opening the section does not change Ora's selected prayer, preferences or date and does not affect the existing Morning/Evening/Night Prayer or Office of Readings.

**Sources and verification:** [USCCB description of the Daytime Hours](https://www.usccb.org/prayer-and-worship/liturgy-of-the-hours), [General Instruction, §§74–83](https://www.catholicculture.org/culture/library/view.cfm?recnum=5138), [Universalis explanation of current and complementary psalmody](https://universalis.com/n-liturgy-daytime.htm), and previously accessible dated [U.S. Terce page for 2026-11-24](https://universalis.com/usa/20261124/terce.htm). The pattern `/{usa|usa.boston}/YYYYMMDD/{terce|sext|none}.htm` provides a date-specific destination; the January 11, 2027 page content itself has **not** been independently verified against the approved First Edition. The Boston path is selected only when Ora's Ascension setting is Thursday. Other diocesan/custom options need review on Universalis.

**Limitations:** Ora does not supply the appointed Daytime Hour hymn, psalmody, antiphons, reading, verse or collect inside the PWA, nor offline. Do not treat the linked webpage's alternative English translations as certified U.S. First Edition wording. The General Instruction instructs a single Hour to use current psalmody and more than one Hour to use complementary psalmody for additional Hours.

**Audit finding:** 3 additional January 11 comparison rows record **missing-content** with actual in-app source-linked access, never `match-approved`. Source-matched complete offline text and variant selection remain open under #162 and publication-rights #166.
