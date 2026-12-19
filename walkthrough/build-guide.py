#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
# Builds guide.json (next to index.html) from walkthrough/guide/*.md. Standard library only.
# Format: see walkthrough/README.md, "Authoring". Usage: python3 walkthrough/build-guide.py
import json, os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__))
GUIDE = os.path.join(HERE, 'guide')
OUT = os.path.join(os.path.dirname(HERE), 'guide.json')
ORDER = ['north.md', 'west.md', 'south.md', 'screens-and-mechanics.md']

CATEGORIES = {
    'essential':   ('Essential', True),
    'warning':     ('Warning', True),
    'recommended': ('Recommended', False),
    'subquest':    ('Side quest', False),
    'loot':        ('Loot', False),
    'recruit':     ('Recruit', False),
    'secret':      ('Secret', False),
    'mechanic':    ('How it works', False),
}
FLAGS = {'missable', 'time-limited'}
KINDS = {'town', 'sam', 'mine', 'underground', 'wilderness', 'special', 'screen', 'topic'}
KEY = re.compile(r'^([A-P](?:[1-9]|1[0-6])(?:_B[1-3])?|screen:[a-z/]+|topic:[a-z-]+)$')

# Source tags (walkthrough/notes/README.md) → name and link. Only links checked in sources.md.
def de_url(page):
    if page in ('quests', 'bugs', 'index'): page = 'walkthrough/' + page
    return 'https://www.jaggedalliance.de/ja2/%s.shtml' % page
SOURCES = {
    'P':   ("Patusco's guide v1.3", lambda p: 'http://www.sininen.de/Patusco13.txt'),
    'DE':  ('jaggedalliance.de', de_url),
    'JAS': ('jas-guide', lambda p: 'https://jas-guide.pages.dev'),
    'GS':  ('GameStar 8/1999', lambda p: 'https://download.gamestar.de/public/32900/32941/08_1999_tipps_ja2.pdf'),
    'SRC': ('JA2 Stracciatella source', lambda p: 'https://github.com/ja2-stracciatella/ja2-stracciatella'),
    'M':   ('JA2 manual', lambda p: None),
    'F':   ('Jagged Alliance Wiki', lambda p: 'https://jaggedalliance.fandom.com/wiki/' + p if p else None),
    'ND':  ('ND, GameFAQs', lambda p: 'https://gamefaqs.gamespot.com/pc/197667-jagged-alliance-2/faqs/2543'),
    'BR':  ('BRobinson, GameFAQs', lambda p: 'https://gamefaqs.gamespot.com/pc/197667-jagged-alliance-2/faqs'),
    'FAD': ('fadden.com', lambda p: 'https://fadden.com/gaming/ja2/'),
    'L':   ('Lilura1', lambda p: 'https://lilura1.blogspot.com/2017/04/Jagged-Alliance-2-Retrospective-Walkthrough-Part-I.html'),
}

errors = []
def err(where, msg): errors.append('%s: %s' % (where, msg))

def source(where, text):
    tag, _, rest = text.strip().partition(' ')
    if tag not in SOURCES:
        err(where, 'unknown source tag %r' % tag)
        return {'label': text.strip()}
    name, url = SOURCES[tag]
    out = {'label': (name + ' ' + rest).strip()}
    link = url(rest.strip())
    if link: out['url'] = link
    return out

def parse(fname, places):
    place = tip = None
    for no, line in enumerate(open(os.path.join(GUIDE, fname), encoding='utf-8'), 1):
        line = line.rstrip('\n')
        where = '%s:%d' % (fname, no)
        if not line.strip() or line.startswith('# '):
            continue
        if line.startswith('## '):
            key, _, name = line[3:].partition(' · ')
            if not KEY.match(key): err(where, 'bad place key %r' % key)
            if key in places: err(where, 'place %s is defined twice' % key)
            place = places[key] = {'name': name.strip(), 'kind': None, 'summary': None, 'tips': []}
            tip = None
            continue
        if line.startswith('### '):
            if place is None: err(where, 'tip outside a place'); continue
            parts = [p.strip() for p in line[4:].split(' · ')]
            tid, cat, flags = parts[0], parts[1] if len(parts) > 1 else '', parts[2:]
            if cat not in CATEGORIES: err(where, 'unknown category %r' % cat)
            for f in flags:
                if f not in FLAGS: err(where, 'unknown flag %r' % f)
            tip = {'id': tid, 'category': cat, 'levels': []}
            if flags: tip['flags'] = flags
            place['tips'].append(tip)
            continue
        m = re.match(r'^([1-3])\. (.+)$', line)
        if m:
            if tip is None: err(where, 'level outside a tip'); continue
            if int(m.group(1)) != len(tip['levels']) + 1: err(where, 'levels out of order')
            tip['levels'].append(m.group(2).strip())
            continue
        m = re.match(r'^([a-z]+): (.+)$', line)
        if not m:
            err(where, 'cannot read this line'); continue
        field, value = m.group(1), m.group(2).strip()
        if tip is not None and field in ('disputed', 'differs'):
            tip[field] = value
        elif tip is not None and field == 'sources':
            tip['sources'] = [source(where, s) for s in value.split(';') if s.strip()]
        elif tip is None and place is not None and field in ('kind', 'summary'):
            if field == 'kind' and value not in KINDS: err(where, 'unknown kind %r' % value)
            place[field] = value
        elif tip is None and place is not None and field == 'hidden':
            if value != 'yes': err(where, 'hidden must be "yes"')
            place['hidden'] = True
        else:
            err(where, 'field %r is not allowed here' % field)

def main():
    places = {}
    files = ORDER + sorted(f for f in os.listdir(GUIDE) if f.endswith('.md') and f not in ORDER)
    for f in files:
        if os.path.exists(os.path.join(GUIDE, f)): parse(f, places)
    ids = set()
    for key, p in places.items():
        if not p['kind']: err(key, 'no kind')
        if not p['summary']: err(key, 'no summary')
        for t in p['tips']:
            if t['id'] in ids: err(key, 'tip id %s is used twice' % t['id'])
            ids.add(t['id'])
            if not t['levels']: err(key, 'tip %s has no levels' % t['id'])
    if errors:
        print('\n'.join(errors), file=sys.stderr)
        sys.exit(1)
    guide = {
        'version': 1,
        'game': 'JA2 original, Gold patch level, JA2 Stracciatella',
        'categories': {k: {'label': v[0], 'default': v[1]} for k, v in CATEGORIES.items()},
        'places': places,
    }
    with open(OUT, 'w', encoding='utf-8') as f:
        json.dump(guide, f, ensure_ascii=False, separators=(',', ':'))
        f.write('\n')
    tips = sum(len(p['tips']) for p in places.values())
    print('%s: %d places, %d tips, %d bytes' % (os.path.relpath(OUT), len(places), tips, os.path.getsize(OUT)))

main()
