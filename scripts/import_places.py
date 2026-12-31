"""The owner's places: a shared Google Maps list -> data/places.json. Run by hand: python -I scripts/import_places.py
The list (owner 2026-12-31, https://maps.app.goo.gl/SiYn7PGs24LtpWFDA) is "קופנגן של עייש" by Adi Ayash, a public
list of tips in Hebrew. Google has no API for saved lists; this reads the same JSON the list page loads
(entitylist/getlist). Notes are kept as written (Hebrew). Categories are set by hand below (the list has no types);
new places fall into "other" until added here. Stdlib only."""
import json, os, re, urllib.request

LIST = '73RnZf5AtzQagJZdxWay5njzSU3t-A'
OUT = os.path.join(os.path.dirname(__file__), '..', 'data', 'places.json')
URL = ('https://www.google.com/maps/preview/entitylist/getlist?authuser=0&hl=en&gl=il&pb=!1m4!1s' + LIST +
       '!2e1!3m1!1e1!2e2!3e2!4i500!16b1')

# Hebrew names -> English (the app is in English; the Hebrew note stays).
NAME_EN = {'סטריט ויגן האוס': 'Street Vegan House', 'נעיצת סיכה': 'Nudist beach by Zen Beach', 'מאמא שניצל': 'Mama Schnitzel',
           'איציק בורקס bakery': 'Itzik Burekas bakery', "Segal's מטבח ישראלי Thong Sala": "Segal's Israeli kitchen, Thong Sala",
           'เมี่ยงปลาเผาครับผม Grilled fish miang': 'Grilled fish miang', 'Mille. Koh phangan': 'Mille'}
CAT = {
    'food': ['NENA Locanda Italiana', 'Street Vegan House', 'Mille', 'SeaTara', 'Coco Locco', 'Coral Bar', 'DAO by Chef Nir Mesika',
             'Wasabi Haad Son', 'CATCH Restaurant&GastroBar', 'Sirtaki Taverna', 'Peyote', 'MamaKOP Restaurant', 'Pum Pui',
             "Segal's Israeli kitchen, Thong Sala", "Dar Mansour - Morocco's kitchen", 'SENSES - Koh Phangan',
             'Umami Ramen & Sushi Japanese', 'Grilled fish miang', 'Mama Schnitzel', "Fisherman's Restaurant and Bar",
             'Food Factory Koh Phangan', 'Mama Market Srithanu', 'Grandma’s Challah - homemade sandwiches', 'Siri’s Island Café',
             'PRAYA. Sunset restaurant', 'Yukinoya at Anantara Rasananda'],
    'cafe': ['Balance Specialty Coffee', 'Pura vida cafe', 'Dots Coffee', 'SnooZe Sinful Dining Koh Phangan', 'Scene Nymph',
             'Ocean View Restaurant', 'Sticky Island Cafe', 'French Bakery Phangan', 'Itzik Burekas bakery', 'omee BAKERY'],
    'bar': ['Bluerama', 'Eden Garden', 'Koh Raham', '2C Bar', 'Pyramid Koh Phangan', 'The Wave Sunset restaurant and bar',
            'OXA Party Koh Phangan', 'Bambu - Jungle Lounge', 'Hollystone', 'Tipsy Cocktail Bar', 'Sontaya Bar'],
    'beach': ['Nudist beach by Zen Beach', 'Haad Khom', 'Malibu Beach', 'Thong Nai Pan Beach', 'Secret Beach', 'Siam Cookies Cottage',
              'Zen Beach', 'Lonely Beach'],
    'wellness': ['Pharaoh Spa', 'One Way Health Massage 2', 'Siam Heritage, Massage & SPA treatments', 'Pure Relax Sri Thanu',
                 'Navana Water Healing Center', 'The Dome Sauna', 'Aum Sound Healing Center', 'Wonderland Healing Center',
                 'Summer Resort', 'Sati Yoga'],
    'nature': ['Khao Ra Waterfall (lower)', 'Ko Ma'],
    'activity': ['The Tipi', 'Martial Arts Academy', 'workshopsilver', 'PODIUM GYM CROSSFIT', 'WILD WOOD Beach Fitness',
                 'Up Side Bouldering Gym', 'Bandana Studio - ceramic | art | craft'],
    'stay': ['Long Bay Resort', 'High Life Bungalow', 'Castaway Beach Bungalows', 'Varivana Resort Koh Phangan, The Centara Collection',
             'Cocohut Beach Resort & Spa'],
    'shop': ['INK 11 - TATTOO & PIERCING || ART GALLERY'],
}
CAT_OF = {n: c for c, names in CAT.items() for n in names}


def main():
    raw = urllib.request.urlopen(urllib.request.Request(URL, headers={'User-Agent': 'island-map-pwa/1.0'}), timeout=60).read().decode('utf-8')
    L = json.loads(raw.split('\n', 1)[1])[0]
    places, other = [], []
    for it in L[8]:
        loc = it[1]
        name = NAME_EN.get(it[2], it[2]).strip()
        ids = (loc[6] if len(loc) > 6 and loc[6] else None) or (it[8][1] if len(it) > 8 and it[8] and len(it[8]) > 1 else None)
        p = {'n': name, 'p': [round(loc[5][2], 6), round(loc[5][3], 6)], 'c': CAT_OF.get(name, 'other')}
        if ids:   # Google Maps place id (cid), unsigned
            p['u'] = 'https://maps.google.com/?cid=' + str(int(ids[1]) % (1 << 64))
        note = (it[3] or '').strip()
        if note:
            p['t'] = note
        if p['c'] == 'other':
            other.append(name)
        places.append(p)
    desc = L[5] or ''
    PHONE_EN = {'מוניות': 'Taxis', 'השכרת אופנועים': 'Motorbike rental', 'השכרת רכב': 'Car rental', 'בירורי מעבורת': 'Ferry info'}
    phones = [{'n': PHONE_EN.get(m.group(1).strip(), m.group(1).strip()), 'tel': m.group(2).strip()}
              for m in re.finditer(r'^(.+?)\s+(\+[\d ]{8,})\s*$', desc, re.M)]
    out = {'source': {'title': L[4], 'author': L[3][0], 'url': 'https://www.google.com/maps/placelists/list/' + LIST,
                      'intro': desc.split('\n\n')[0].strip(), 'phones': phones},
           'places': places}
    with open(OUT, 'w', encoding='utf-8') as fh:
        json.dump(out, fh, ensure_ascii=False, indent=0)
    print(len(places), 'places;', 'other:', other, '; phones:', phones)


if __name__ == '__main__':
    main()
