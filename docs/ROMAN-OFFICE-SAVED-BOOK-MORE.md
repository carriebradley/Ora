# Saved Roman Office book in More

Ora keeps the Roman Divine Office prayer screen focused on prayer. The saved PDF or EPUB entry now lives in **More → Prayer books → Saved Liturgy of the Hours book**. The Daytime Prayer disclosure keeps the dated external prayer links, not saved-book controls. The separate Sacred Liturgy readers are unchanged.

The move uses the same on-device `roman-office` storage slot and resume/open logic; it does not migrate, replace, or upload a book. The selected date and most recently selected Roman Hour are used for the existing optional EPUB jump. No liturgical text, source, or reading order changes.

Base/rollback at preparation: `1914b9ad498aacd970ee2ed7862227ea2e75bd25` (v580). Build v583 is provisional; recheck against current main before release.
