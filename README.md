# TimeSphere

A responsive personal life organiser built around a genuine JavaScript **doubly linked list**.

## Features
- Dashboard and chronological event agenda
- Monthly calendar
- Events, reminders, memories, meetings and tasks
- Repeat metadata (daily, weekly, monthly)
- Searchable/editable event records (records can be browsed in each section)
- Light and dark appearance
- Local browser persistence with `localStorage`
- Installable PWA shell and offline asset cache
- Browser notifications while the app is open and permitted
- TimeSphere Lab: live doubly linked-list inspector with HEAD/TAIL, PREV/NEXT pointers, insert/update/delete/search, forward/backward traversal and operation history

## Run locally
No build step or dependencies required. Serve this directory over HTTP:
```bash
npx serve .
```
Then open the local URL.

## Deploy to Vercel
1. Create a GitHub repository.
2. Upload the **contents** of this folder, preserving filenames and lowercase paths.
3. In Vercel, import the repository.
4. Framework preset: Other. Build command: leave blank. Output directory: `.`. Install command: leave blank.
5. Deploy.

## Data structures
`linked-list.js` implements `EventNode` and `EventLinkedList` with `head`, `tail`, `prev`, `next`, `append`, `findById`, `remove`, `update`, and forward/backward traversal. Events are sorted chronologically by rebuilding the linked list after edits. App records are persisted in localStorage and loaded into the linked list on startup. TimeSphere Lab reads and operates on this same in-memory list; it is not a separate sample structure. Lab operation history is stored separately in localStorage.

## Important limitations
This starter stores data locally in the browser/device; it does not synchronise across devices or users. Browser notifications require permission and the app to remain open. Reliable background alarms and cloud sync require a backend, user accounts, and push notification infrastructure. Recurrence is currently stored as event metadata; automatic generation of future occurrences is not yet implemented.
