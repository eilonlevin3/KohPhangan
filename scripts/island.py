"""Island basics for the map (data/island.json): beaches, waterfalls, viewpoints, piers, hospitals and village
names on Koh Phangan, from OpenStreetMap via Overpass (ODbL). Run by hand: python -I scripts/island.py
Same names within 400 m are merged (OSM often has two features for one place). Stdlib only."""
import json, math, os, urllib.request, urllib.parse

BOX = '9.64,99.94,9.83,100.10'
OUT = os.path.join(os.path.dirname(__file__), '..', 'data', 'island.json')
Q = f'''[out:json][timeout:60];(
nwr["amenity"="ferry_terminal"]({BOX});nwr["amenity"="hospital"]({BOX});
nwr["natural"="beach"]["name"]({BOX});nwr["tourism"="viewpoint"]["name"]({BOX});
nwr["waterway"="waterfall"]["name"]({BOX});nwr["tourism"="attraction"]["name"~"[Ww]aterfall"]({BOX});
nwr["place"~"town|village|hamlet"]["name"]({BOX}););out center tags;'''
# Viewpoints that are really bars or restaurants are left to the owner's own list.
SKIP = {'360 bar', 'Treehouse bar & restaurant', 'Point view', 'Rock viewpoint', 'Hin Ngam'}


def dist(a, b):
    return math.hypot((a[0] - b[0]) * 111e3, (a[1] - b[1]) * 111e3 * math.cos(math.radians(a[0])))


def main():
    req = urllib.request.Request('https://overpass-api.de/api/interpreter', urllib.parse.urlencode({'data': Q}).encode(),
                                 {'User-Agent': 'island-map-pwa/1.0'})
    els = json.loads(urllib.request.urlopen(req, timeout=90).read())['elements']
    out = {'beach': [], 'fall': [], 'view': [], 'pier': [], 'health': [], 'area': []}
    for e in els:
        t, c = e['tags'], e.get('center', e)
        n = (t.get('name:en') or t.get('name') or '').strip()
        if not n or n in SKIP:
            continue
        if t.get('natural') == 'beach':
            k = 'beach'
        elif t.get('waterway') == 'waterfall' or 'aterfall' in n and t.get('tourism') == 'attraction':
            k = 'fall'
        elif t.get('tourism') == 'viewpoint':
            k = 'view'
        elif t.get('amenity') == 'ferry_terminal':
            k = 'pier'
        elif t.get('amenity') == 'hospital':
            k = 'health'
        elif t.get('place'):
            if n.startswith('Moo ') or t['place'] == 'town':   # admin numbers; "Ko Pha-ngan" town point sits mid-island
                continue
            k = 'area'
        else:
            continue
        p = [round(c['lat'], 5), round(c['lon'], 5)]
        if any(o['n'] == n and dist(o['p'], p) < 400 for o in out[k]):
            continue
        out[k].append({'n': n, 'p': p})
    for v in out.values():
        v.sort(key=lambda o: o['n'])
    with open(OUT, 'w', encoding='utf-8') as fh:
        json.dump(out, fh, ensure_ascii=False, separators=(',', ':'))
    print({k: len(v) for k, v in out.items()})


if __name__ == '__main__':
    main()
