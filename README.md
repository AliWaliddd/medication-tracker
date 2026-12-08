# MediTrack

A private-on-device, mobile-friendly, static progressive web app (PWA) for recording a prescribed medication schedule. No backend, login, external libraries or build step.

## Current schedule

| Timing | Medications |
| --- | --- |
| Before breakfast | Tritone |
| After breakfast | Cipra Pro (½ tablet), Modifree (½ tablet), Centravita, Liliox, Liquid chlorophyll (1 spoon dissolved in ½ cup of water), AIG Amylase (1 spoon) |
| Before lunch | Tritone |
| After lunch | Sofenacin, Constipride, Lactogemikan, Liquid chlorophyll (1 spoon dissolved in ½ cup of water), AIG Amylase (1 spoon) |
| Before dinner | Tritone |
| After dinner | Cipra Pro (½ tablet), Liliox, Liquid chlorophyll (1 spoon dissolved in ½ cup of water), AIG Amylase (1 spoon) |

10 medications, 18 scheduled dose entries (7 breakfast, 6 lunch, 5 dinner). Quantities not explicitly confirmed are intentionally omitted; follow the prescription.

## Medication day

- Tap a medication row after taking it. Tap a checked row to undo an incorrect mark.
- Use the Remaining filter to hide completed entries; All restores them.
- The active day and its marks are persisted independently of the calendar. Midnight, a refresh, or reopening the app never starts a new day.
- When ready for a fresh checklist, tap **Finish day & start new day** and confirm. The old day is archived with its individual dose timestamps, including doses left unrecorded. A warning appears for incomplete days and same-calendar-date resets. No automatic completion or catch-up dosing is performed.
- Previous schedule records remain untouched in `meditrack-records` and appear separately in history with the old denominator (24). The new schedule starts with no marks in `meditrack-medication-days-v3`.
- The corrected Liliox schedule is after breakfast and dinner. Any existing lunch mark from the previous version is retained separately (with an active-day notice and in the archived record), not transferred to breakfast or counted in the corrected schedule. All other active marks and existing history remain unchanged.
- Local storage is specific to the browser, origin and device. No cloud sync or backup is provided. Clearing site data removes local history. For public hosting, the schedule itself is visible to anyone who can access the site/source; only completion records remain local.

## Run locally

```sh
python3 -m http.server 8000
```

Open http://localhost:8000. For installation/offline operation, use localhost or HTTPS. Deploy the root files to GitHub Pages (main branch, root directory). If the old PWA persists after deploying, open the site online, refresh, close all app windows, then reopen. Do not clear site data just to refresh the app; that would erase history. Increment `CACHE_NAME` in `service-worker.js` for future releases.

## Tests

```sh
node --check app.js
node --check service-worker.js
node --test tests/tracker.test.cjs
```

This app records user-entered instructions only; it does not verify drug names, strengths, interactions, or clinical appropriateness.
