#!/usr/bin/env python3
"""trade_ids.py --stats <poe2brain>/data/ee2/trade2_official_stats.json [--out local/data/cr_trade.json]
Builds the crafting advisor's trade stat table ("normal|<template>" or "desecrated|<template>" -> [trade stat ids])
from poe2brain's copy of the official trade2 stat list. Templates follow the advisor's rule: lower case, numbers become #."""
import argparse, json, os, re

ap = argparse.ArgumentParser()
ap.add_argument('--stats', required=True)
ap.add_argument('--out', default=os.path.join(os.path.dirname(__file__), '..', 'data', 'cr_trade.json'))
a = ap.parse_args()
S = json.load(open(a.stats, encoding='utf-8'))
tpl = lambda t: re.sub(r'\([+-]?\d+(?:\.\d+)?-[+-]?\d+(?:\.\d+)?\)|[+-]?\d+(?:\.\d+)?', '#', str(t).lower())
out = {}
def put(kind, text, sid):
    base = tpl(text)
    keys = {base, re.sub(r'\s*\(local\)$', '', base)}
    keys |= {'+' + k for k in list(keys) if k.startswith('#')}
    for k in keys:
        lst = out.setdefault(kind + '|' + k, [])
        if sid not in lst: lst.append(sid)
for e in S.get('explicit', []): put('normal', e['text'], e['id'])
for e in S.get('desecrated', []): put('desecrated', e['text'], e['id'])
os.makedirs(os.path.dirname(os.path.abspath(a.out)), exist_ok=True)
json.dump(out, open(a.out, 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print(len(out), 'templates')
