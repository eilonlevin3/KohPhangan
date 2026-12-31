# Koh Phangan: instructions for Claude (including the Telegram bot session)

The owner's island map for a vacation on Koh Phangan, Thailand (started 2026-12-31 by Telegram; the owner said
"Cogan" by voice = Koh Phangan). Three tabs:

- **Map** (`#/map`): the whole island, scrollable/zoomable, Esri satellite (with road + place-name overlays) or Esri
  World_Street_Map, switched by the visible top-left button (also in the layers menu; choice kept in `kp-base`).
  CARTO tiles need an API key now ("API KEY REQUIRED" images, found 2026-12-31): do not use them. 📏 = distance ruler
  (tap points, straight-line total at each point, drag dots, Undo/Clear/Done, "By road" opens Google Maps directions
  through the points; other markers ignore taps while measuring).
  Layers: "My places" (the owner's saved Google Maps places, big coloured emoji pins by category) and island basics
  from OSM: Beaches, Waterfalls, Viewpoints, Piers, Hospitals (off by default), Village names. Below z13 the basics
  shrink to small dots so the owner's places stand out. Popup: name, category, the owner's note, Directions and
  Google Maps buttons. ◎ = where am I.
- **Places** (`#/places`): the owner's places as a list by category with search; tap a row = map at that place,
  ➜ = Google Maps directions.
- Google Maps links (popups, ➜, ruler "By road") open the Google Maps app on iPhone/iPad: a click handler in js/app.js
  turns www.google.com/maps/dir|search and maps.google.com/?cid= links into comgooglemaps:// / comgooglemapsurl://,
  with the website as fallback after 1.5 s if the page did not go to the background. Keep the https links in the HTML.
- **Weather** (`#/weather`, js/weather.js): Open-Meteo forecast (9.73, 100.01, Asia/Bangkok, 14 days): now card (with
  sea temperature), hourly strip for the chosen day, 14-day list (rain, wind, max waves for 8 days, UV). Waves and sea
  temperature from the Open-Meteo marine API at 9.66, 100.0 (sea off Thong Sala). Cached 30 min in `kp-weather`, shown
  stale when offline.

- Repo: `C:\Repos\Phangan`. No build step, vanilla JS, classic `<script>` tags, Leaflet 1.9.4 from unpkg. Namespace `KP`.
  Local run: `start.bat` (http://localhost:8785/).
- Publishing copies Adi Ayash's notes onto a public site (credited, with a link to the list): mention this when the owner asks to publish.
- Published 2026-12-31: GitHub eilonlevin3/KohPhangan, Pages https://eilonlevin3.github.io/KohPhangan/ (from main,
  root; deploys ~100 s after push). On every change bump `?v=` in index.html and CACHE in sw.js. Check layout at
  390 px width.

## Data

| What | Source |
|---|---|
| My places | Owner 2026-12-31 sent a shared Google Maps list: "קופנגן של עייש" by Adi Ayash (public list, 84 places, notes in Hebrew, kept as written, shown dir=auto). `scripts/import_places.py` reads the JSON the list page loads (entitylist/getlist, no login) and sets categories by hand (CAT dict; 4 unknown = other); Hebrew names -> English (NAME_EN); the list's intro + phone numbers (taxi, motorbike, car rental, ferry) go in `source`, shown at the top of Places. Rerun to pick up new places. `data/places.json` `{places: [{n, p: [lat, lon], c: category, t: owner note, u: Google Maps link}]}`. Categories in `CATS` (js/data.js): food, cafe, bar, beach, wellness, nature, activity, stay, shop, other. From the owner's Google Maps saved list (Google has no API for saved lists: shared-list link or Google Takeout). |
| Altitude lines | `data/contours.json` (110 KB) from `scripts/contours.py` (copied from Ischgl): AWS terrarium z14 DEM, gaussian 1.6 px, every 20 m from 20 m (top ~626 m), box 9.64-9.83 N, 99.94-100.10 E. Overlay "⛰️ Altitude lines" (on by default, choice kept in `kp-alt`), `Contours` canvas layer in js/map.js: 100 m from z12, labels from z13, 20 m from z14; light on satellite, brown on streets. |
| Island basics | `data/island.json` from `scripts/island.py` (Overpass, ODbL): beaches 35, waterfalls 12, viewpoints 9, piers 7, hospitals 5, villages 20. Same names within 400 m merged; bar-viewpoints skipped. |

## Trip context

- Trip details live in the owner's private notes, not here. Personal details (dates, bookings, names) stay out of
  this repo: it is public.

## If you are the Telegram bot

Confirm what you understood in one line, do it, bump versions, commit (push once published), reply with what changed
and a screenshot.
