# Monday of the First Week of Advent, 2027

November 29, 2027 is in Year C. The [official U.S. calendar, printed p. 46](https://www.usccb.org/resources/2027cal.pdf#page=48)
appoints Isaiah 2:1–5 and Matthew 8:5–11 (Lectionary no. 175). The
[USCCB Year C archive for November 29, 2021](https://bible.usccb.org/bible/readings/112921.cfm)
confirms those readings, Psalm 122 and the acclamation from Psalm 80:4.

Ora uses these references when the 2027 feed is missing or supplies a
different first reading. The correct dated text continues to take precedence.
The app offers a recording on this date only when the feed pairs it with the
matching Scripture appointments, not from an audio-only or mismatched feed.
The dated USCCB link stays available; the citation fallback also links the
matching Year C archive. No liturgical text is bundled in this release.

Rollback base: `fd8d8b0b59af31d96b727984ec6ece43fedd6a56` (v603).

## December 28, 2026 source conflict and RSS safeguard

The future [dated page](https://bible.usccb.org/bible/readings/112927.cfm)
returned HTTP 200, Lectionary 175, with Isaiah 4:2–6 as Reading I. The
official calendar, printed p. 46 (PDF page 48), still specifies Isaiah 2:1–5
for November 29, 2027, Year C. The other three dated-page citations agree
with the prior verified Year C witness. This is a genuine appointment
disagreement, not a failed HTTP request or harmless punctuation.

Keep Ora's current Year C citations and link to its historical source; do not
add this date to the dated-page fallback list. The RSS importer now applies
the existing four-part appointment constraint even on the first fill; it
rejects the conflicting Isaiah 4:2–6 item without losing saved audio or
altering any other date, and accepts a complete correct Isaiah 2:1–5 item.
The separate dated-page scheduler remains ineligible for this date. Revisit
only when the current official dated source agrees with the calendar, or
an authoritative clarification resolves the disagreement. No text was
copied or published in this change.
