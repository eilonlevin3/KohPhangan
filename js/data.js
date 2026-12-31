/* Data: the owner's saved places (data/places.json, from their Google Maps list) and island basics
 * (data/island.json, OpenStreetMap). Both are static files in the repo, so the app works offline once opened. */
window.KP = window.KP || {};
(function () {
  const ISLAND = [[9.665, 99.955], [9.805, 100.08]];
  // Categories of the owner's places (set by scripts/import_places.py from the name/note, or by hand).
  const CATS = {
    food: { e: '🍜', n: 'Food', col: '#e8590c' },
    cafe: { e: '☕', n: 'Cafés', col: '#b07a46' },
    bar: { e: '🍹', n: 'Bars & parties', col: '#d6336c' },
    beach: { e: '🏖️', n: 'Beaches', col: '#f2b705' },
    wellness: { e: '🧘', n: 'Yoga & wellness', col: '#7b2ff7' },
    nature: { e: '🌿', n: 'Nature & views', col: '#2f9e44' },
    activity: { e: '🤿', n: 'Activities', col: '#1c7ed6' },
    stay: { e: '🏨', n: 'Places to stay', col: '#0ca678' },
    shop: { e: '🛍️', n: 'Shops & markets', col: '#868e96' },
    other: { e: '📍', n: 'Other', col: '#e03131' },
  };
  // Island basics layers (OSM).
  const BASICS = {
    beach: { e: '🏖️', n: 'Beaches' },
    fall: { e: '💧', n: 'Waterfalls' },
    view: { e: '🔭', n: 'Viewpoints' },
    pier: { e: '⛴️', n: 'Piers' },
    health: { e: '🏥', n: 'Hospitals' },
  };

  async function json(url) {
    const r = await fetch(url, { cache: 'no-cache' });
    if (!r.ok) throw new Error(url + ': HTTP ' + r.status);
    return r.json();
  }
  let raw = null, isl = null;
  const load = () => (raw = raw || json('data/places.json'));
  const places = () => load().then((d) => d.places.map((p, i) => Object.assign({ id: 'p' + i }, p)));
  const source = () => load().then((d) => d.source || null);   // the Google Maps list: title, author, intro, phones
  const island = () => (isl = isl || json('data/island.json'));

  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const dirUrl = (p) => 'https://www.google.com/maps/dir/?api=1&destination=' + p[0] + ',' + p[1];
  const gUrl = (x) => x.u || 'https://www.google.com/maps/search/?api=1&query=' + x.p[0] + ',' + x.p[1];

  KP.data = { ISLAND, CATS, BASICS, places, source, island };
  KP.util = { esc, dirUrl, gUrl };
})();
