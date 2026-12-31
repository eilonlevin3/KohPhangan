/* Places page: the owner's saved places as a list by category, with a search box; tap one to see it on the map. */
(function () {
  const { esc, dirUrl } = KP.util;
  let q = '';

  async function render(box) {
    const [list, src] = await Promise.all([KP.data.places(), KP.data.source()]);
    if (!list.length) {
      box.innerHTML = '<section class="card"><h2>Your places</h2><p>Your saved Google Maps places will show up here once they are imported. ' +
        'Until then the map has the island basics: beaches, waterfalls, viewpoints, piers and hospitals.</p></section>';
      return;
    }
    box.innerHTML = (src ? '<section class="card src"><h2>' + esc(src.author) + '\'s Koh Phangan tips</h2>' +
        '<p dir="auto" class="intro">' + esc(src.intro) + '</p>' +
        (src.phones || []).map((t) => '<a class="tel" href="tel:' + t.tel.replace(/\s/g, '') + '">📞 ' + esc(t.n) + ' <span>' + esc(t.tel) + '</span></a>').join('') +
        '<p class="small"><a href="' + esc(src.url) + '" target="_blank" rel="noopener">Open the list in Google Maps</a></p></section>' : '') +
      '<input id="q" class="search" type="search" placeholder="Search ' + list.length + ' places" value="' + esc(q) + '">' +
      '<div id="plist"></div>';
    const draw = () => {
      const s = q.trim().toLowerCase();
      const hit = list.filter((x) => !s || (x.n + ' ' + (x.t || '')).toLowerCase().includes(s));
      const by = {};
      hit.forEach((x) => (by[x.c in KP.data.CATS ? x.c : 'other'] = by[x.c in KP.data.CATS ? x.c : 'other'] || []).push(x));
      box.querySelector('#plist').innerHTML = Object.keys(KP.data.CATS).filter((k) => by[k]).map((k) => {
        const c = KP.data.CATS[k];
        return '<section class="card"><h2><span class="mk" style="--c:' + c.col + '">' + c.e + '</span> ' + c.n + ' <small class="muted">' + by[k].length + '</small></h2>' +
          by[k].sort((a, b) => a.n.localeCompare(b.n)).map((x) => '<div class="prow" data-id="' + x.id + '"><div class="pn"><b>' + esc(x.n) + '</b>' +
            (x.t ? '<span dir="auto">' + esc(x.t) + '</span>' : '') + '</div><a class="pdir" href="' + dirUrl(x.p) + '" target="_blank" rel="noopener" aria-label="Directions">➜</a></div>').join('') +
          '</section>';
      }).join('') || '<p class="muted">Nothing matches.</p>';
      box.querySelectorAll('.prow').forEach((r) => { r.onclick = (e) => { if (!e.target.closest('a')) KP.app.go('map', r.dataset.id); }; });
    };
    box.querySelector('#q').oninput = (e) => { q = e.target.value; draw(); };
    draw();
  }

  KP.places = { render };
})();
