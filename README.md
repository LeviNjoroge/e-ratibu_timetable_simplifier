# e-Ratibu

*Ratibu* is Swahili for “arrange”. Add the big timetable PDF your school sent, tick your units, and get a short list
with days, times and rooms, plus calendar reminders. Or find a timetable a classmate already added.

- **Parser** (`src/parser`): reads text PDFs on the device with pdf.js. It rebuilds the table grid from text positions and
  handles sideways date labels, slot headers that change mid-page, combined codes (`BCOM/BBAM 240`, `LING/ENGL 311`),
  school qualifiers (`COMS 101B (SANRM)`), merged online-session blocks, and printed notices.
  It reads both exam timetables (dated sittings) and teaching timetables (weekly classes under weekday labels).
  For teaching timetables it uses the cell outlines drawn in the PDF to see how many hours a merged cell covers,
  joins codes that wrap onto a second line, and keeps group letters (`ENGL 222 K`, `MATH 111 A(EDUC-SCI)`).
  Weekly classes go to the calendar as repeating events between the term dates you set.
  After picking a PDF the student says whether it is an exam or a teaching timetable (guessed from the file name).
  Exam timetables skip the cell-outline pass, which makes reading them about four times faster. If an "exam"
  timetable turns out to have no dates, it is read again as a teaching timetable.
- **Table maker** layouts: list by date, grid by day (days across), and grid by time (days down, hours across,
  each class as wide as it is long, like the printed timetable).
- **App** (`src/screens`): add a PDF or search the shared library, pick units (search, tap a department, or paste a
  list), see them by day with clash warnings, and save an `.ics` file with reminders (1 day and 1 hour before by default, plus custom ones).
- **Shared library** (`server/index.mjs`): a student can share a processed timetable (never the PDF, never their units)
  so classmates find it by school name. The server checks every upload against the timetable format and rebuilds it
  field by field, so only timetable data is stored. The same PDF is stored once, and uploads are rate-limited per IP.
- **One copy of each timetable**: every timetable gets a content fingerprint, so the same timetable from a renamed or
  re-exported PDF is recognised as a duplicate. Two versions of one timetable (same school and kind, overlapping dates, most units shared) are never
  both kept: the final replaces the draft, or the newer replaces the older, on the phone and in the library. Picked
  units carry over to the version that stays. Rules live in `shared/similar.mjs`, used by both app and server.
- **Make a table**: turn your units into a printable table. Set the heading, the line under it, the colour, the layout
  (list by date, or grid by day), 12 or 24-hour times, venue, rooms and dark paper. Save it as an image or print to PDF.
- **Offline**: a service worker caches the app and the PDF reader. Timetables and choices are kept in IndexedDB.
- **Draft to final**: open the newer timetable and your units carry over.

## Run

```bash
npm install
npm run server       # library API on :8787 (DATA_DIR=server/data)
npm run dev          # app on :5173, /api is proxied to the library
npm test             # parser, library and duplicate tests
```

For production, serve `dist/` and the library under one domain, or build with `VITE_API_URL=https://your-api`.

## Check a new PDF

```bash
npm run parse -- path/to/timetable.pdf
```

This prints the unit count, any cells it couldn't read, and units listed in more than one slot.

## Project layout

```
src/parser/      PDF -> timetable (pdf.js text positions -> grid -> units)
src/screens/     Home, Reading, Picker, Plan, ReminderSheet, TableMaker
src/lib/         storage (IndexedDB), calendar export (.ics), library client, formatting
shared/          duplicate and expiry rules shared by app and server
server/          shared library API (Node, no dependencies)
public/          service worker, manifest, icons
tests/           vitest suites; fixtures/ holds the sample PDF they run against
dist/            a ready-built copy of the app (npm run build regenerates it)
```

## Deploying

1. Run `npm run build`, then serve `dist/` from any static host.
2. Run `node server/index.mjs` on a small server with a persistent `DATA_DIR`.
3. Route `/api` to it on the same domain, or build with `VITE_API_URL` pointing at it.
