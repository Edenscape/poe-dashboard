"""rulesv.py: which version of the choosing rules this is. build.py writes the line below when one of the scripts in PARTS changes (comments and
empty lines do not count), so an analysis can say whether the rules or the build moved a suggestion (moved.py, track.py)."""
import hashlib, os
PARTS = ('agree', 'ahead', 'autoplan', 'autoplan_words', 'banner', 'bench_worker', 'clears', 'conditions', 'defence', 'followed', 'gaps', 'hands', 'knobs', 'lineage', 'main_skill', 'order', 'plans', 'prep_build', 'ragekept', 'shocked', 'squire', 'stack_plan', 'treepath', 'whole', 'wsets')
RULES = {'id': '5fcd8d18', 'v': '2027-01-02'}
def of(texts):
    """the mark of some scripts, the same on every machine and Python"""
    return hashlib.sha1('\n'.join(l.strip() for t in texts for l in t.replace('\r', '').split('\n') if l.strip() and not l.strip().startswith(('#', '//'))).encode()).hexdigest()[:8]
def now(): d = os.path.dirname(os.path.abspath(__file__)); return of(open(os.path.join(d, p + '.py'), encoding='utf-8').read() for p in PARTS)
