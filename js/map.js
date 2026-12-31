/* Map page: the whole island, satellite or streets, with the owner's saved places on top (one colour + emoji per
 * category) and island basics from OSM (beaches, waterfalls, viewpoints, piers, hospitals; each a layer to switch). */
(function () {
  const { esc, dirUrl, gUrl } = KP.util;
  let map = null, me = null, meAcc = null, watching = false;
  const markers = {};   // owner's places by id, for the Places tab's "show on map"

  // Altitude lines (owner 2026-12-31): data/contours.json every 20 m (scripts/contours.py, same as the Ischgl app).
  // 100 m lines from z12, labelled from z13; 20 m lines from z14. Light on the satellite photo, brown on streets.
  const Contours = L.Layer.extend({
    initialize(dark) { this.dark = dark; },
    onAdd(m) {
      const pane = m.getPane('contours') || m.createPane('contours');
      pane.style.zIndex = 390; pane.style.pointerEvents = 'none';
      this.c = L.DomUtil.create('canvas', '', pane);
      this.ev = { moveend: this.draw, zoomstart: () => { this.c.style.visibility = 'hidden'; }, resize: this.draw, viewreset: this.draw };
      m.on(this.ev, this);
      if (!this.lines) fetch('data/contours.json').then((r) => r.json()).then((d) => {
        this.lines = d.lines.map(([e, f]) => {
          const pts = []; let la = 0, lo = 0;
          for (let i = 0; i < f.length; i += 2) { la += f[i]; lo += f[i + 1]; pts.push(L.latLng(la / 1e5, lo / 1e5)); }
          return { e, pts, bb: L.latLngBounds(pts) };
        });
        this.draw();
      }).catch(() => {});
      this.draw();
    },
    onRemove(m) { m.off(this.ev, this); this.c.remove(); },
    draw() {
      const m = this._map; if (!m || !this.lines) return;
      const sz = m.getSize(), dpr = window.devicePixelRatio || 1, c = this.c, z = m.getZoom();
      c.width = sz.x * dpr; c.height = sz.y * dpr; c.style.width = sz.x + 'px'; c.style.height = sz.y + 'px';
      L.DomUtil.setPosition(c, m.containerPointToLayerPoint([0, 0])); c.style.visibility = '';
      const g = c.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (z < 12) return;
      const sat = this.dark(), vb = m.getBounds().pad(0.05), view = L.bounds([0, 0], [sz.x, sz.y]);
      const col = sat ? ['rgba(255,236,190,.85)', 'rgba(255,236,190,.5)'] : ['rgba(122,72,30,.8)', 'rgba(122,72,30,.45)'];
      const minor = z >= 14, major = [];
      g.lineJoin = 'round';
      this.lines.forEach((l) => {
        const isMaj = l.e % 100 === 0;
        if ((!isMaj && !minor) || !vb.intersects(l.bb)) return;
        const P = l.pts.map((p) => m.latLngToContainerPoint(p));
        g.beginPath(); P.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)));
        g.strokeStyle = isMaj ? col[0] : col[1]; g.lineWidth = isMaj ? (z >= 15 ? 1.5 : 1.1) : 0.8;
        g.stroke();
        if (isMaj && z >= 13) major.push({ e: l.e, P });
      });
      // Height labels along the 100 m lines, upright, every ~320 px, skipping overlaps.
      const boxes = [];
      g.font = '600 10.5px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      major.forEach(({ e, P }) => {
        let acc = 160;
        for (let i = 1; i < P.length; i++) {
          const a = P[i - 1], b = P[i], d = a.distanceTo(b); acc += d;
          if (acc < 320 || d < 3) continue;
          const x = (a.x + b.x) / 2, y = (a.y + b.y) / 2;
          if (!view.contains([x, y])) continue;
          if (boxes.some((o) => Math.abs(o.x - x) < 40 && Math.abs(o.y - y) < 18)) continue;
          acc = 0; boxes.push({ x, y });
          let ang = Math.atan2(b.y - a.y, b.x - a.x); if (ang > Math.PI / 2) ang -= Math.PI; if (ang < -Math.PI / 2) ang += Math.PI;
          g.save(); g.translate(x, y); g.rotate(ang);
          g.lineWidth = 3; g.strokeStyle = sat ? 'rgba(0,0,0,.75)' : 'rgba(255,255,255,.85)'; g.strokeText(e + ' m', 0, 0);
          g.fillStyle = sat ? '#ffecbe' : '#6b3d14'; g.fillText(e + ' m', 0, 0); g.restore();
        }
      });
    },
  });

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
      // Street and place names on top of the photo.
      L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}', { maxZoom: 19, maxNativeZoom: 18 }),
    ]);
    // CARTO basemaps now need an API key (tiles say "API KEY REQUIRED"), so streets come from Esri too.
    const streets = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}', { maxZoom: 19, maxNativeZoom: 18,
      attribution: 'Map © Esri, HERE, Garmin, OpenStreetMap contributors' });
    let base = localStorage.getItem('kp-base') === 'streets' ? 'streets' : 'sat';
    (base === 'sat' ? sat : streets).addTo(map);
    map.on('baselayerchange', (e) => { base = e.layer === streets ? 'streets' : 'sat'; sync(); });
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
    const contours = new Contours(() => base === 'sat');
    if (localStorage.getItem('kp-alt') !== 'off') contours.addTo(map);
    overlays['⛰️ Altitude lines'] = contours;
    map.on('overlayadd overlayremove', (e) => { if (e.layer === contours) try { localStorage.setItem('kp-alt', e.type === 'overlayadd' ? 'on' : 'off'); } catch (er) {} });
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
    // Ruler.
    const Rul = L.Control.extend({ options: { position: 'bottomright' }, onAdd() {
      const b = L.DomUtil.create('button', 'locate ruler'); b.type = 'button'; b.title = 'Measure distance'; b.textContent = '📏';
      L.DomEvent.disableClickPropagation(b); b.onclick = () => measure(!measuring); return b;
    } });
    new Rul().addTo(map);
    // Satellite / Streets switch (also in the layers menu).
    let swb = null;
    const sync = () => {
      try { localStorage.setItem('kp-base', base); } catch (e) {}
      if (swb) swb.innerHTML = base === 'sat' ? '🗺️ Streets' : '🛰️ Satellite';
      contours.draw();
    };
    const Sw = L.Control.extend({ options: { position: 'topleft' }, onAdd() {
      swb = L.DomUtil.create('button', 'baseswitch'); swb.type = 'button'; swb.title = 'Satellite or street map';
      L.DomEvent.disableClickPropagation(swb);
      swb.onclick = () => {
        const [off, on] = base === 'sat' ? [sat, streets] : [streets, sat];
        map.removeLayer(off); map.addLayer(on); base = on === streets ? 'streets' : 'sat'; sync();
      };
      return swb;
    } });
    new Sw().addTo(map); sync();
    map.on('click', (e) => { if (measuring) { pts.push(e.latlng); draw(); } });
    // Village names only when zoomed in a bit (they crowd the whole-island view).
    const lab = () => document.getElementById('map').classList.toggle('far', map.getZoom() < 13);
    map.on('zoomend', lab); lab();
  }

  // Distance ruler: tap points on the map, the line shows the distance so far at each point; dots can be dragged.
  let measuring = false, pts = [], mLayer = null, panel = null;
  const fmt = (m) => (m < 1000 ? Math.round(m / 10) * 10 + ' m' : (m / 1000).toFixed(m < 10000 ? 2 : 1) + ' km');
  function measure(on) {
    measuring = on;
    const el = document.getElementById('map');
    el.classList.toggle('measuring', on);
    document.querySelector('.ruler').classList.toggle('on', on);
    if (!panel) {
      panel = document.createElement('div'); panel.className = 'measure';
      L.DomEvent.disableClickPropagation(panel);
      document.getElementById('map-page').appendChild(panel);
      panel.onclick = (e) => {
        const a = e.target.dataset.a;
        if (a === 'undo') { pts.pop(); draw(); } else if (a === 'clear') { pts = []; draw(); } else if (a === 'done') measure(false);
      };
    }
    panel.hidden = !on;
    if (on) { map.closePopup(); mLayer = mLayer || L.layerGroup().addTo(map); }
    else { pts = []; if (mLayer) mLayer.clearLayers(); }
    draw();
  }
  function draw() {
    if (!panel || !mLayer) return;
    mLayer.clearLayers();
    let tot = 0;
    if (pts.length > 1) L.polyline(pts, { color: '#fff', weight: 5, opacity: 0.85, interactive: false }).addTo(mLayer);
    if (pts.length > 1) L.polyline(pts, { color: '#f03e3e', weight: 3, dashArray: '8 6', interactive: false }).addTo(mLayer);
    pts.forEach((p, i) => {
      if (i) tot += map.distance(pts[i - 1], p);
      const m = L.marker(p, { draggable: true, zIndexOffset: 1000, icon: L.divIcon({ className: 'ms', iconSize: [18, 18], iconAnchor: [9, 9],
        html: '<span class="mdot"></span>' + (i ? '<span class="mlab">' + fmt(tot) + '</span>' : '') }) }).addTo(mLayer);
      m.on('drag', (e) => { pts[i] = e.target.getLatLng(); });
      m.on('dragend', draw);
    });
    const road = pts.length > 1 ? 'https://www.google.com/maps/dir/?api=1&travelmode=driving&origin=' + pts[0].lat.toFixed(6) + ',' + pts[0].lng.toFixed(6) +
      '&destination=' + pts[pts.length - 1].lat.toFixed(6) + ',' + pts[pts.length - 1].lng.toFixed(6) +
      (pts.length > 2 ? '&waypoints=' + pts.slice(1, -1).map((p) => p.lat.toFixed(6) + ',' + p.lng.toFixed(6)).join('%7C') : '') : '';
    panel.innerHTML = '<div class="mtot">' + (pts.length < 2 ? (pts.length ? 'Tap the next point' : 'Tap the map to start measuring') :
      '📏 <b>' + fmt(tot) + '</b> <span class="muted">in a straight line</span>') + '</div>' +
      '<div class="mbtn">' + (road ? '<a href="' + road + '" target="_blank" rel="noopener">By road ↗</a>' : '') +
      '<button type="button" data-a="undo"' + (pts.length ? '' : ' disabled') + '>Undo</button>' +
      '<button type="button" data-a="clear"' + (pts.length ? '' : ' disabled') + '>Clear</button>' +
      '<button type="button" data-a="done" class="mdone">Done</button></div>';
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
