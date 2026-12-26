#!/usr/bin/env python3
"""live_kit.py <out dir>: the live dashboard's stored copy of the analysis guide and scripts, made from analysis/.
Writes analysis_kit.json, analysis_kit_2.json, ...: publish each to data/team/<name> (op "set") whenever analysis/ changes. The guide tells
Claude to clone this repository first; the stored copy is for when that fails, and holds the guide itself (27 Dec 2026: it was two days
behind the app, because publishing it was a step done by hand and forgotten)."""
import datetime, json, os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); A = os.path.join(HERE, '..', '..', 'analysis'); out = sys.argv[1]; os.makedirs(out, exist_ok=True)
files = {}
for d, _, fs in os.walk(A):
    if '__pycache__' in d: continue
    for f in fs:
        if f.endswith(('.py', '.md', '.json', '.sh')): files[os.path.relpath(os.path.join(d, f), A).replace(os.sep, '/')] = open(os.path.join(d, f), encoding='utf-8').read()
size = lambda o: len(json.dumps(o, ensure_ascii=False).encode()); CAP = 235000; docs = [{}]
for k in ['SKILL.md'] + sorted((k for k in files if k != 'SKILL.md'), key=lambda k: -len(files[k])):   # biggest first, into the first document with room
    d = next((d for d in docs if size(dict(d, **{k: files[k]})) < CAP), None)
    if d is None: d = {}; docs.append(d)
    d[k] = files[k]
at = datetime.datetime.now(datetime.timezone.utc).strftime('%Y-%m-%dT%H:%M:%S.000Z'); names = ['analysis_kit' + ('' if i == 0 else '_%d' % (i + 1)) for i in range(len(docs))]
how = 'This is the PoE2 character analysis guide for this dashboard, in %d documents: %s. Write every entry of `files` from ALL of them to one folder named poe2-character-analysis (keep the relative paths), then follow its SKILL.md. Scripts run from that folder: scripts/<name>.py.' % (len(docs), ', '.join('data/team/' + n for n in names))
for n, d in zip(names, docs):
    o = {'built_at': at, 'files': d, 'how': how, 'more': ['data/team/' + m for m in names[1:]] if n == names[0] else [], 'name': 'poe2-character-analysis', 'version': at}
    json.dump(o, open(os.path.join(out, n + '.json'), 'w', encoding='utf-8'), ensure_ascii=False); s = size(o); print(n, len(d), 'files', s, 'ok' if s < 262144 else 'OVER')
