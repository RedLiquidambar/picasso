# 01: The empty grid appears

**What to build:** A leader opens their picasso and sees a timetable instead of
a summary of one. Time runs down the left in the planning's own step, hours
labelled and quarter-hours marked more lightly; every Day of the camp is laid
out side by side across the width, each Day's timelines grouped visibly as one
Day, so twelve days read as twelve blocks rather than thirty loose columns. The
time axis stays put while scrolling sideways and the header band stays put
while scrolling down, because losing either is losing your place. A Day that
hides a timeline is simply narrower.

No activities yet — this ticket is the frame, and the frame is what everything
later hangs on.

It introduces the seam the whole rendering rests on: one pure function that
answers the board's geometry as plain data, in **minutes and column indices
rather than pixels**, plus a thin painter that multiplies. That split is the
point: phone mode and the print path will reuse the arithmetic by changing one
scale factor, where a shared DOM renderer would force them to undo decisions
already baked into markup. Both halves are HTML, never canvas — the PDF comes
from the browser's print dialog, and a canvas prints as a bitmap.

It also brings the development path that makes the board judgeable: a planning
the size of a real camp — twelve days, three timelines, a few hundred
activities — loadable during development and absent from a released file.
Column density and band height cannot be judged against three test activities.

The placeholder panel is replaced, not extended: the save button, the keyboard
save, the validation-problem panel and the capture-before-mount ordering all
stay exactly as they are, and everything the board mounts keeps its transient
marker so no view state can reach a saved file.

**Blocked by:** the whole model tree (`../../picasso-flexible-model/issues/`,
tickets 01–07).

**Status:** done

- [x] Opening a built file shows a timetable: a time axis and the day/timeline
      header, in place of the placeholder panel.
- [x] Time runs down the left across the planning's declared bounds, in its
      declared step, with hours labelled and intermediate lines lighter.
- [x] A non-default step and non-default bounds both render correctly.
- [x] Every Day appears, in order, side by side, with its timelines grouped
      visibly as one Day.
- [x] A Day that hides a timeline renders narrower, with the remaining ones in
      the planning's order.
- [x] The time axis stays visible while scrolling horizontally; the header band
      stays visible while scrolling vertically.
- [x] The geometry comes from one pure function that touches no DOM, emits
      minutes and column indices, and is tested in node without a browser.
- [x] The painter is a thin pass over that data whose only arithmetic is
      minutes to pixels.
- [x] A realistic camp-sized planning is loadable in development and is not
      present in a released file.
- [x] The save button, the keyboard save and the problem panel behave exactly
      as before; nothing the board mounts can reach a saved file.
- [x] The architecture document's claim of one shared model-to-DOM renderer is
      corrected to say the layout is what is shared.
- [x] Verified in a real browser at the size of a real camp, light and dark,
      scrolled both ways.
