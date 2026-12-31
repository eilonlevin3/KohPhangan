/* Tabs (#/map, #/places, #/weather). */
(function () {
  const mapPage = document.getElementById('map-page'), placesPage = document.getElementById('places-page'), wxPage = document.getElementById('weather-page');
  const tab = () => (location.hash.match(/^#\/(map|places|weather)/) || [])[1] || localStorage.getItem('kp-tab') || 'map';

  async function show(id) {
    const t = tab();
    try { localStorage.setItem('kp-tab', t); } catch (e) {}
    document.querySelectorAll('.tabs a').forEach((a) => a.classList.toggle('on', a.dataset.tab === t));
    document.body.classList.toggle('on-map', t === 'map');
    mapPage.hidden = t !== 'map'; placesPage.hidden = t !== 'places'; wxPage.hidden = t !== 'weather';
    if (t === 'map') { KP.map.init(); if (id) KP.map.show(id); return; }
    if (t === 'weather') return KP.weather.render(wxPage);
    try { await KP.places.render(placesPage); } catch (err) {
      placesPage.innerHTML = '<section class="card"><h2>Could not load the places</h2><p>' + KP.util.esc(err.message) + '</p></section>';
    }
  }
  // Switch tab now (not on the async hashchange), e.g. Places -> map at a place.
  function go(t, id) { history.replaceState(null, '', '#/' + t); show(id); }

  // Google Maps links open the Google Maps app on iPhone/iPad (owner 2026-12-31: they opened the website).
  // iOS URL schemes: comgooglemaps:// (directions, search) and comgooglemapsurl:// (a maps.google.com/?cid= link).
  // If the app does not open (not installed), the website opens instead after a moment.
  const IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  function appUrl(href) {
    let u; try { u = new URL(href); } catch (e) { return null; }
    const enc = (x) => encodeURIComponent(x).replace(/%2C/g, ',');
    const q = u.searchParams, host = u.hostname.replace(/^www\./, '');
    if (host === 'google.com' && u.pathname.startsWith('/maps/dir/')) {
      const stops = (q.get('waypoints') ? q.get('waypoints').split('|') : []).concat(q.get('destination') || []);
      if (!stops.length) return null;
      return 'comgooglemaps://?' + (q.get('origin') ? 'saddr=' + enc(q.get('origin')) + '&' : '') +
        'daddr=' + stops.map(enc).join('+to:') + (q.get('travelmode') ? '&directionsmode=' + q.get('travelmode') : '');
    }
    if (host === 'google.com' && u.pathname.startsWith('/maps/search/') && q.get('query')) return 'comgooglemaps://?q=' + enc(q.get('query'));
    if (host === 'maps.google.com' && q.get('cid')) return 'comgooglemapsurl://maps.google.com/?cid=' + q.get('cid');
    if (host === 'google.com' && u.pathname.startsWith('/maps/placelists/')) return 'comgooglemapsurl://www.google.com' + u.pathname;
    return null;
  }
  let left = false;
  document.addEventListener('visibilitychange', () => { if (document.hidden) left = true; });
  window.addEventListener('pagehide', () => { left = true; });
  document.addEventListener('click', (e) => {
    const a = e.target.closest && e.target.closest('a[href]');
    if (!IOS || !a) return;
    const app = appUrl(a.href);
    if (!app) return;
    e.preventDefault();
    left = false;
    location.href = app;
    setTimeout(() => { if (!left && !document.hidden) window.open(a.href, '_blank', 'noopener'); }, 1500);
  });
  KP.util.appUrl = appUrl;

  window.addEventListener('hashchange', () => show());
  if (!location.hash) history.replaceState(null, '', '#/' + tab());
  KP.app = { go };
  show();
})();
