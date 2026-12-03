# Ukrainian Divine Liturgy — November 15, 2026 dated audit

Advances [#169](https://github.com/carriebradley/Ora/issues/169). Reviewed the [Edmonton dated source](https://www.eeparchy.com/calendar/2026-11-15) against the bundled Edmonton calendar and Ukrainian propers records. This date was chosen because the eparchy publishes all four dated hymn groups and both reading references.

| Component | Source and comparison |
| --- | --- |
| Calendar | Twenty-fifth Sunday after Pentecost; Octoechos Tone 8; Nativity Fast. The separate Resurrectional Gospel Tone 3 is not the Divine Liturgy hymn tone. |
| Readings | Ephesians 4:1–6 and Luke 10:25–37, matching the stored citations. |
| Troparia and Kontakia | Five stored lines: Tone 8 troparion, doxology, Tone 8 kontakion, transition and Tone 8 theotokion. |
| Prokeimenon and Alleluia | Three stored lines in each group, headed Tone 8. |
| Communion hymn | One stored line; source identifies Psalm 148:1. |
| Service book | The date has a Divine Liturgy section, but does not name the anaphora or a particular parish service book. Ora's Chrysostom selection remains explicitly calculated, not a verified local appointment. |
| Fixed text | Existing Edmonton 2012 edition audit in [UKRAINIAN-SOURCE-AUDIT.md](UKRAINIAN-SOURCE-AUDIT.md) documents repetitions, roles and rubrics; the separate cathedral parish edition audit documents alternate antiphons. Neither is a fresh word-for-word comparison of a private book on this date. |

The new Node regressions exercise the real stored date and hymn metadata and a synthetic ordinary with an alternate antiphon. They protect ordered insertion, nonmutation, and church/date/service separation, including the existing Christmas Eve conflict. They do not certify full fixed prayer wording, a specific parish celebration, device-local PDF extraction on this date, or complete text parity. No new prayer text is reproduced in the fixtures.

Next: compare the original chosen Ukrainian fixed-service edition with the actual reader output through Communion and dismissal, including minister roles, before closing #169.
