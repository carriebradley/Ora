# December 4 Roman V1 audit

## Private Missal and Mass

The January 11 worksheet uses the [USCCB 2027 calendar, printed p. 15](https://www.usccb.org/resources/2027cal.pdf), Lectionary 305 and the First Week in Ordinary Time formulary. The existing synthetic EPUB browser checks match that weekday section, keep the two Communion antiphons distinct, and leave the Eucharistic Prayer unselected. The Christmas fixture opens the original saved Missal for Vigil or Day selection, then reopens the chosen bookmark offline. The matched inline view now identifies itself as a preview from the saved Missal and directs the reader to the original for the full Order. Exact current-edition wording and all valid local options still need an approved witness. [January 11 worksheet](ROMAN-FULL-DAY-PARITY-WORKSHEET-2027-01-11.md)

The [Pentecost worksheet](ROMAN-PENTECOST-MASS-AUDIT-2027-05-16.md) already covers May 16, 2027 and the saved Missal's daytime isolation. The USCCB supplies distinct [Vigil](https://bible.usccb.org/bible/readings/pentecost-sunday-vigil-mass) and [Day](https://bible.usccb.org/bible/readings/pentecost-sunday-mass-during-day) entries, with John 7:37–39 and John 20:19–23 respectively. The current selection uses the requested civil date and EPUB headings. It has no time-based rule assigning a distinct Saturday evening formulary. A complete in-app Vigil pairing and its extended options still require an explicit selection path and a comparison with the current approved Missal. Use the original saved book for that choice.

## Calendar and Hours

The cross-screen fixture covers Jan 10–11 as Baptism of the Lord (Christmas Time, Mark 1:7–11) to Monday of Week I (Ordinary Time, Mark 1:14–20), with Acts 10:37–38 and Colossians 1:9b–11 at the respective evening Hours. The controlled citation feed exercises rendering and date navigation. The dated USCCB evidence is [Jan 10](https://bible.usccb.org/bible/readings/011027.cfm) and [Jan 11](https://bible.usccb.org/bible/readings/011127.cfm). The existing Dec 7–8 fixture keeps St. Ambrose in the daytime views while Evening Prayer I belongs to the Immaculate Conception. The Ascension regression distinguishes Thursday May 6 from Sunday May 9 under the saved regional setting, including the different observances at First Vespers on May 8. A local Chromium pass also checked Today, Mass and selected Gospel citations on May 6 and 9 under both settings, plus May 8 Night Prayer after First Vespers. Compare the distinct USCCB entries for [May 6](https://bible.usccb.org/bible/readings/050627.cfm) and [May 9](https://bible.usccb.org/bible/readings/050927.cfm). [Boundary worksheet](ROMAN-MASS-HOURS-BOUNDARIES-2026-2027.md)

| Pass | Appointment evidence | Ora display and remaining gap |
| --- | --- | --- |
| Invitatory and Monday Midday | GILH §§34–36 and 74–83. For January 11, First Edition Vol. III pp. 659 and 711 references Psalm 19B, Psalm 7 I–II and James 1:19b–20, 26. | The Lauds first-Hour toggle shows the opening verse. The Psalter and antiphon are absent from the inline Invitatory. Midday links to an external Sext page. Offline body and exact printed wording remain unverified. [Daytime audit](ROMAN-DAYTIME-ACCESS-v463.md) |
| Office of Readings | Monday Week I, First Edition Vol. III p. 702, Sirach 1:1–18 and Clement of Rome. | The index identifies the excerpts and their translations. Opening, hymn, assigned psalmody and antiphons, responsories and conclusion still require a reviewed full Office source. [Office worksheet](ROMAN-OOR-JAN11-PARITY-v462.md) |
| Sunday Lauds and Vespers I/II | Nov 28–29 First Sunday of Advent First Edition witnesses establish the separate short readings, psalmody and antiphon choices. | The existing audit verifies the rendered selection; its historical Scripture and hymn wording is distinct from a full approved-edition comparison. [Advent I worksheet](ROMAN-ADVENT-I-SUNDAY-HOURS-AUDIT-2026-11-29.md) |

The reviewed Hours already identify Douay–Rheims psalmody, historical hymns, and unavailable passages or source links. The Mass preview now explicitly identifies its device-local source. See [Roman prayer sources](ROMAN-PRAYER-SOURCES.md) for the ICEL/ICET distinctions and rights references.

## Owner iPhone acceptance

Use a real iPhone and a synthetic or personal saved book kept on the device. Record iOS version, Ora build, and the result of each check.

- Open the December 27 Matins date link, then reopen it in airplane mode from installed Ora. Check the psalter, Magnificat and scope note.
- Save an EPUB section bookmark, reopen in airplane mode, then install the next available Ora update and check the same bookmark and original book again.
- Increase system and Safari text size. Check reading, scrolling and the Mass choice and scope disclosures.
- Enable VoiceOver. Navigate the headings and service selections, open a disclosure, and choose and reopen a bookmarked EPUB section. Check labels, focus order and focus return.

Owner-device results are pending [#171](https://github.com/carriebradley/Ora/issues/171).
