# Edmonton December 6, 2026 — Gospel citation and body discrepancy

On December 3, 2026, the [Edmonton dated calendar](https://www.eeparchy.com/calendar/2026-12-06) lists the Twenty-eighth Sunday after Pentecost, Tone 3, and St. Nicholas. Its rubric says the Sunday Gospel is taken from the twenty-ninth Sunday after Pentecost.

The Divine Liturgy heading lists Luke 17:12–19 and Luke 6:17–23, but the first printed Gospel passage narrates the great banquet (Luke 14:16–24), rather than the healing of the ten lepers. The second printed passage is the Saint's Gospel. The same page lists Colossians 1:12–18 and Hebrews 13:17–21 as the Epistles.

Ora retains the four published citations and displays a dated discrepancy notice in Readings and the Divine Liturgy's Readings & propers panel. It does not claim that a particular replacement or parish service is appointed. The warning is restricted to the Ukrainian dated source, not other churches or years. No fixed prayer or hymn text is altered.

The accompanying regression protects all four citations, the date-specific warning, and the unchanged calculated service selection. The runtime build advances to ora-v488. GitHub checks must pass before merging.

## Additional source cross-check and screen regression

The [UGCC national 2026 calendar](https://ugcc.ua/data/tserkovnyy-kalendar-ugkts-na-2026-rik-8059/) lists December 6 under the twenty-seventh Sunday after Pentecost with Ephesians 6:10–17 and Luke 13:10–17 for the Sunday. It follows a different 2026 Paschal cycle from Edmonton's April 5 profile. That national entry must not be substituted into the Edmonton profile. This is further reason to retain the published Edmonton citation and explicitly flag the internal heading/body disagreement.

The new isolated mobile browser test checks the actual visible warning, all four citations, the unchanged Chrysostom book selection, the adjacent day and both Melkite views. This is a regression against accidental display or church-profile leakage; GitHub execution is pending.
