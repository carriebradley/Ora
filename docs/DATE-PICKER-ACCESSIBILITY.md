# Accessible date selection

The date button opens a named dialog with a visible native date field. The
button's spoken name includes the date displayed in the header. Applying one
date changes the reader once; cancelling or pressing Escape leaves the
previous date in place. Closing returns focus to the date button, and the
closed dialog adds no invisible stop to the keyboard order.

Tests cover keyboard navigation into and out of the dialog, a narrow phone
viewport, and changing the date without losing access to the recording link.
No calendars or source feeds are changed.

Rollback base: `599b16a42d768ef77ee2dc33de469c5d6243088f` (v600).

## Reopening quickly

In v603, a queued close event from the previous opening no longer changes
the new draft or takes focus away. The browser regression closes and opens
the dialog in one turn and checks the new date after the older event arrives.
Rollback for this fix: `f3e0e5babc4495dbdf0caa5a513cddf5636bfcde` (v601).
