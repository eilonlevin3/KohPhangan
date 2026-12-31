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

  window.addEventListener('hashchange', () => show());
  if (!location.hash) history.replaceState(null, '', '#/' + tab());
  KP.app = { go };
  show();
})();
