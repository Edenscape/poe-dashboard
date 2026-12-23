#!/usr/bin/env python3
"""memo.py: keeps what Path of Building answered, so measuring a changed plan only measures what changed.

One small database per character, <work>/runs/<id>/memo.db. An answer is found again only when everything it depends on is the
same: the build file's own text (fresh.py's unique tag left out), the main skill, the question (for the plan also the boss flags kept), and the
versions of Path of Building and poe2brain. Anything else is measured. Answers are dropped after 3 days.
On when POE2_MEMO names the folder (measure_all.py and ahead.py set it); off when the versions cannot be read."""
import hashlib, json, os, re, sqlite3, subprocess, time, zlib
sha = lambda s: hashlib.sha256(s.encode('utf-8', 'replace')).hexdigest()

def build_id(xml_text, group): return sha(re.sub(r'<!-- \d+ -->\r?\n?', '', xml_text) + '|' + str(group or ''))
def engine(poe2):
    try:
        d = os.path.join(os.environ.get('POE2BRAIN_CACHE_DIR') or os.path.join(os.path.expanduser('~'), '.cache', 'poe2brain'), 'pob2')
        pob = json.load(open(os.path.join(d, 'manifest.json'), encoding='utf-8'))['pob2_commit']
        brain = subprocess.run(['git', 'rev-parse', 'HEAD'], cwd=os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(poe2)))), capture_output=True, text=True).stdout.strip()
        return pob + '|' + brain if pob and brain else ''
    except Exception: return ''

class Memo:
    def __init__(self, poe2, folder=None):
        self.db = None; self.hits = 0; folder = folder or os.environ.get('POE2_MEMO'); self.eng = engine(poe2) if folder else ''
        if not self.eng: return
        try:
            self.db = sqlite3.connect(os.path.join(folder, 'memo.db'), timeout=30)
            self.db.execute('create table if not exists m (k text primary key, v blob, at real)')
            n = self.db.execute('delete from m where at < ?', (time.time() - 3 * 86400,)).rowcount; self.db.commit()
            if n > 0: self.db.execute('vacuum')
        except sqlite3.Error: self.db = None
    def key(self, *parts): return sha(self.eng + '|' + json.dumps(parts, ensure_ascii=False))
    def get(self, k):
        if not self.db: return None
        try: r = self.db.execute('select v from m where k = ?', (k,)).fetchone()
        except sqlite3.Error: return None
        if r is None: return None
        self.hits += 1; return zlib.decompress(r[0]).decode('utf-8')
    def put(self, rows):   # [(key, text)]
        if not self.db or not rows: return
        try: self.db.executemany('insert or replace into m values (?, ?, ?)', [(k, zlib.compress(v.encode('utf-8')), time.time()) for k, v in rows]); self.db.commit()
        except sqlite3.Error: pass
