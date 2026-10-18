# 04: The History panel, and erasing it

**What to build:** a History button in the bar opens a panel on the left
side of the board listing this planning's versions newest first, each with
its date and time and a Restore button. Restoring is the same single
undoable step as the banner's (a read-only document enters edit mode). No
diff, no preview. The panel also holds a button to erase the history, whose
label must say three things — history, this computer, personal data; the
working text is "Erase history and personal data from this computer" and may
be shortened if it does not fit, keeping those three ideas across label,
tooltip and popup. It has a tooltip, and pressing it opens a warning popup
that names what will be erased (the history on this computer, including names
of people in past versions), says the planning file is not touched, and
offers Cancel and Erase. Erase deletes every entry of this planning's
identity on this computer and no other. All new strings go through the i18n
catalogue.

**Blocked by:** 01, 03

**Status:** done, browser pass pending

- [ ] Controller test: erase removes everything for that identity and only
      that identity; the list is empty afterwards
- [ ] In a browser: the panel lists versions newest first on the left,
      Restore from an old version then Ctrl+Z returns to the previous
      document, the panel works in read-only mode, the erase popup cancels
      without effect and erases on confirmation, the label fits the bar or
      has been shortened
- [ ] The empty state says that history is local to this browser and
      computer
- [ ] `npm run typecheck`, `npm test` and `npm run build` pass
