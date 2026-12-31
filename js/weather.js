/* Weather tab (#/weather): Open-Meteo forecast for the island (no key): now, hourly for the chosen day, 14 days,
 * with waves and sea temperature from the Open-Meteo marine model (a point in the sea off Thong Sala).
 * The last good answer is kept in localStorage, so the tab still shows something offline. */
(function () {
  const { esc } = KP.util;
  const TZ = 'Asia%2FBangkok';
  const FC = 'https://api.open-meteo.com/v1/forecast?latitude=9.73&longitude=100.01&timezone=' + TZ + '&forecast_days=14' +
    '&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,is_day,wind_speed_10m,wind_gusts_10m,precipitation' +
    '&hourly=temperature_2m,precipitation_probability,precipitation,weather_code,is_day,wind_speed_10m,uv_index' +
    '&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,wind_speed_10m_max,wind_gusts_10m_max,uv_index_max,sunrise,sunset';
  const SEA = 'https://marine-api.open-meteo.com/v1/marine?latitude=9.66&longitude=100.0&timezone=' + TZ + '&forecast_days=8' +
    '&hourly=wave_height,sea_surface_temperature&daily=wave_height_max';
  const KEY = 'kp-weather', FRESH = 30 * 60 * 1000;

  // WMO weather codes -> emoji (day, night) + words.
  const WMO = {
    0: ['☀️', '🌙', 'Clear'], 1: ['🌤️', '🌙', 'Mostly clear'], 2: ['⛅', '☁️', 'Partly cloudy'], 3: ['☁️', '☁️', 'Cloudy'],
    45: ['🌫️', '🌫️', 'Fog'], 48: ['🌫️', '🌫️', 'Fog'],
    51: ['🌦️', '🌧️', 'Light drizzle'], 53: ['🌦️', '🌧️', 'Drizzle'], 55: ['🌧️', '🌧️', 'Heavy drizzle'],
    56: ['🌧️', '🌧️', 'Drizzle'], 57: ['🌧️', '🌧️', 'Drizzle'],
    61: ['🌦️', '🌧️', 'Light rain'], 63: ['🌧️', '🌧️', 'Rain'], 65: ['🌧️', '🌧️', 'Heavy rain'], 66: ['🌧️', '🌧️', 'Rain'], 67: ['🌧️', '🌧️', 'Heavy rain'],
    80: ['🌦️', '🌧️', 'Showers'], 81: ['🌧️', '🌧️', 'Showers'], 82: ['⛈️', '⛈️', 'Heavy showers'],
    95: ['⛈️', '⛈️', 'Thunderstorm'], 96: ['⛈️', '⛈️', 'Thunderstorm'], 99: ['⛈️', '⛈️', 'Thunderstorm'],
  };
  const wx = (code, day) => { const w = WMO[code] || ['🌡️', '🌡️', '']; return { e: day === 0 ? w[1] : w[0], t: w[2] }; };
  const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const dayName = (s, i) => { const d = new Date(s + 'T12:00'); return (i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : DAYS[d.getDay()]) + ' ' + d.getDate() + ' ' + MON[d.getMonth()]; };
  const r0 = (x) => (x == null ? '–' : Math.round(x));
  const r1 = (x) => (x == null ? '–' : (Math.round(x * 10) / 10).toString());

  async function get(url) {
    const r = await fetch(url);
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return r.json();
  }
  async function load(force) {
    let old = null;
    try { old = JSON.parse(localStorage.getItem(KEY)); } catch (e) {}
    if (!force && old && Date.now() - old.at < FRESH) return old;
    try {
      const [f, s] = await Promise.all([get(FC), get(SEA).catch(() => null)]);
      const d = { at: Date.now(), f, s };
      try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) {}
      return d;
    } catch (err) {
      if (old) return Object.assign({ stale: true }, old);
      throw err;
    }
  }

  let sel = 0;   // chosen day (0 = today)

  function hourly(d, i) {
    const h = d.f.hourly, day = d.f.daily.time[i], nowH = d.f.current.time.slice(0, 13);
    const sea = d.s && d.s.hourly ? d.s.hourly : null;
    let out = '';
    h.time.forEach((t, k) => {
      if (t.slice(0, 10) !== day || (i === 0 && t.slice(0, 13) < nowH)) return;
      const w = wx(h.weather_code[k], h.is_day[k]), p = h.precipitation_probability[k], mm = h.precipitation[k];
      const si = sea ? sea.time.indexOf(t) : -1, wave = si >= 0 ? sea.wave_height[si] : null;
      out += '<div class="hr"><small>' + (t.slice(0, 13) === nowH ? 'Now' : t.slice(11, 13)) + '</small><span class="he">' + w.e + '</span><b>' + r0(h.temperature_2m[k]) + '°</b>' +
        '<small class="' + (p >= 40 ? 'wet' : '') + '">💧' + r0(p) + '%</small>' + (mm >= 0.1 ? '<small class="wet">' + r1(mm) + ' mm</small>' : '<small>&nbsp;</small>') +
        '<small>💨' + r0(h.wind_speed_10m[k]) + '</small>' + (wave != null ? '<small>🌊' + r1(wave) + '</small>' : '') + '</div>';
    });
    return out;
  }

  function render(el, d) {
    const c = d.f.current, D = d.f.daily, now = wx(c.weather_code, c.is_day);
    const seaT = d.s && d.s.hourly ? d.s.hourly.sea_surface_temperature[d.s.hourly.time.indexOf(c.time.slice(0, 13) + ':00')] : null;
    const lo = Math.min(...D.temperature_2m_min), hi = Math.max(...D.temperature_2m_max), span = Math.max(1, hi - lo);
    if (sel >= D.time.length) sel = 0;
    const waveMax = d.s && d.s.daily ? d.s.daily.wave_height_max : [];

    let days = '';
    D.time.forEach((t, i) => {
      const w = wx(D.weather_code[i], 1), mn = D.temperature_2m_min[i], mx = D.temperature_2m_max[i];
      const rain = D.precipitation_sum[i], p = D.precipitation_probability_max[i];
      days += '<button class="day' + (i === sel ? ' on' : '') + '" data-i="' + i + '" type="button">' +
        '<span class="dn">' + dayName(t, i) + '</span><span class="de" title="' + esc(w.t) + '">' + w.e + '</span>' +
        '<span class="dt"><span class="lo">' + r0(mn) + '°</span><span class="bar"><i style="left:' + ((mn - lo) / span * 100) + '%;right:' + ((hi - mx) / span * 100) + '%"></i></span><b>' + r0(mx) + '°</b></span>' +
        '<span class="dx"><span class="' + (p >= 50 || rain >= 5 ? 'wet' : '') + '">💧 ' + r1(rain) + ' mm · ' + r0(p) + '%</span>' +
        '<span>💨 ' + r0(D.wind_speed_10m_max[i]) + ' km/h</span>' + (waveMax[i] != null ? '<span>🌊 ' + r1(waveMax[i]) + ' m</span>' : '') +
        '<span>UV ' + r0(D.uv_index_max[i]) + '</span></span></button>';
    });

    const upd = new Date(d.at);
    el.innerHTML =
      '<section class="card now"><div class="nowtop"><span class="ne">' + now.e + '</span><div><b class="nt">' + r0(c.temperature_2m) + '°</b>' +
      '<div>' + esc(now.t) + ' · feels ' + r0(c.apparent_temperature) + '°</div></div></div>' +
      '<div class="nowx"><span>💨 ' + r0(c.wind_speed_10m) + ' km/h (gusts ' + r0(c.wind_gusts_10m) + ')</span><span>💦 ' + r0(c.relative_humidity_2m) + '% humidity</span>' +
      (seaT != null ? '<span>🌊 Sea ' + r1(seaT) + '°</span>' : '') +
      '<span>🌅 ' + D.sunrise[0].slice(11) + ' · 🌇 ' + D.sunset[0].slice(11) + '</span></div></section>' +
      '<h3 class="wh">' + (sel === 0 ? 'Next hours' : dayName(D.time[sel], sel)) + '</h3>' +
      '<div class="hours">' + hourly(d, sel) + '</div>' +
      '<h3 class="wh">14 days <span class="muted small">tap a day for its hours</span></h3>' +
      '<section class="card days">' + days + '</section>' +
      '<p class="muted small">Island time (UTC+7). Forecast and waves: <a href="https://open-meteo.com/" target="_blank" rel="noopener">Open-Meteo</a>. ' +
      (d.stale ? '<b>Offline: showing the forecast from ' : 'Updated ') + upd.toLocaleString([], { weekday: 'short', hour: '2-digit', minute: '2-digit' }) + (d.stale ? '</b>' : '') +
      ' · <a href="#" class="wrefresh">Refresh</a></p>';

    el.querySelectorAll('.day').forEach((b) => b.onclick = () => {
      sel = +b.dataset.i; render(el, d);
      el.querySelector('.hours').scrollLeft = 0;
      el.querySelector('.hours').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    });
    el.querySelector('.wrefresh').onclick = (e) => { e.preventDefault(); show(el, true); };
  }

  async function show(el, force) {
    if (!el.innerHTML) el.innerHTML = '<p class="muted">Loading the forecast…</p>';
    try { render(el, await load(force)); } catch (err) {
      el.innerHTML = '<section class="card"><h2>No forecast</h2><p>Could not reach Open-Meteo (' + esc(err.message) + '). Check the connection and open the tab again.</p></section>';
    }
  }

  KP.weather = { render: show };
})();
