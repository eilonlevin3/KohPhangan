/* Map page: the whole island, satellite or streets, with the owner's saved places on top (one colour + emoji per
 * category) and island basics from OSM (beaches, waterfalls, viewpoints, piers, hospitals; each a layer to switch). */
(function () {
  const { esc, dirUrl, gUrl } = KP.util;
  let map = null, me = null, meAcc = null, watching = false;
  const markers = {};   // owner's places by id, for the Places tab's "show on map"

  function popup(x, kind) {
    return '<div class="pp"><b>' + esc(x.n) + '</b><small>' + esc(kind) + '</small>' +
      (x.t ? '<p dir="auto">' + esc(x.t).replace(/\n/g, '<br>') + '</p>' : '') +
      '<div class="pp-go"><a href="' + dirUrl(x.p) + '" target="_blank" rel="noopener">Directions</a>' +
      '<a href="' + esc(gUrl(x)) + '" target="_blank" rel="noopener">Google Maps</a></div></div>';
  }
  const icon = (emo, col, big) => L.divIcon({ className: '', html: '<span class="mk' + (big ? ' big' : ' sm') + '" style="--c:' + col + '">' + emo + '</span>',
    iconSize: big ? [32, 32] : [24, 24], iconAnchor: big ? [16, 16] : [12, 12], popupAnchor: [0, big ? -14 : -10] });

  function init() {
    if (map) { map.invalidateSize(); return; }
    map = L.map('map', { zoomControl: false, zoomSnap: 0.25, attributionControl: true, minZoom: 11, maxBounds: [[9.4, 99.7], [10.05, 100.35]] });
    L.control.zoom({ position: 'bottomright' }).addTo(map);
    const sat = L.layerGroup([
      L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', { maxZoom: 19, maxNativeZoom: 18,
        attribution: 'Imagery © Esri, Maxar, Earthstar Geographics' }),
      L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}', { maxZoom: 19, maxNativeZoom: 18, opacity: 0.7 }),
    ]);
    const streets = L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', { maxZoom: 19, subdomains: 'abcd',
      attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> © CARTO' });
    sat.addTo(map);
    map.fitBounds(KP.data.ISLAND);

    const mine = L.layerGroup().addTo(map);
    const basics = {};
    const overlays = { '⭐ My places': mine };
    Object.entries(KP.data.BASICS).forEach(([k, b]) => {
      basics[k] = L.layerGroup();
      if (k !== 'health') basics[k].addTo(map);
      overlays[b.e + ' ' + b.n] = basics[k];
    });
    const areas = L.layerGroup().addTo(map);
    overlays['Village names'] = areas;
    L.control.layers({ Satellite: sat, Streets: streets }, overlays, { position: 'topright' }).addTo(map);

    KP.data.island().then((d) => {
      Object.entries(KP.data.BASICS).forEach(([k, b]) => (d[k] || []).forEach((x) =>
        L.marker(x.p, { icon: icon(b.e, '#3b4654'), zIndexOffset: -500 }).bindPopup(popup(x, b.n.replace(/s$/, ''))).addTo(basics[k])));
      (d.area || []).forEach((x) => L.marker(x.p, { interactive: false, keyboard: false,
        icon: L.divIcon({ className: '', html: '<span class="area">' + esc(x.n.replace(/^Baan? /, '')) + '</span>', iconSize: null }) }).addTo(areas));
    });
    KP.data.places().then((list) => list.forEach((x) => {
      const c = KP.data.CATS[x.c] || KP.data.CATS.other;
      markers[x.id] = L.marker(x.p, { icon: icon(c.e, c.col, true), zIndexOffset: 500 }).bindPopup(popup(x, c.n)).addTo(mine);
    }));

    // Where am I.
    const Loc = L.Control.extend({ options: { position: 'bottomright' }, onAdd() {
      const b = L.DomUtil.create('button', 'locate'); b.type = 'button'; b.title = 'Where am I'; b.textContent = '◎';
      L.DomEvent.disableClickPropagation(b); b.onclick = locate; return b;
    } });
    new Loc().addTo(map);
    // Village names only when zoomed in a bit (they crowd the whole-island view).
    const lab = () => document.getElementById('map').classList.toggle('far', map.getZoom() < 13);
    map.on('zoomend', lab); lab();
  }

  function locate() {
    if (!navigator.geolocation) return;
    if (me) { map.setView(me.getLatLng(), Math.max(map.getZoom(), 15)); }
    if (watching) return;
    watching = true;
    navigator.geolocation.watchPosition((p) => {
      const ll = [p.coords.latitude, p.coords.longitude];
      if (!me) {
        meAcc = L.circle(ll, { radius: p.coords.accuracy, color: '#4da3ff', weight: 1, fillOpacity: 0.12, interactive: false }).addTo(map);
        me = L.circleMarker(ll, { radius: 7, color: '#fff', weight: 2.5, fillColor: '#1a73e8', fillOpacity: 1 }).bindPopup('You are here').addTo(map);
        map.setView(ll, Math.max(map.getZoom(), 15));
      } else { me.setLatLng(ll); meAcc.setLatLng(ll).setRadius(p.coords.accuracy); }
    }, () => { watching = false; }, { enableHighAccuracy: true, maximumAge: 15000 });
  }

  // From the Places tab: open the map at a place.
  function show(id) {
    init();
    const m = markers[id];
    if (!m) return;
    map.setView(m.getLatLng(), Math.max(map.getZoom(), 16), { animate: false });
    m.openPopup();
  }

  KP.map = { init, show, get leaflet() { return map; } };
})();
