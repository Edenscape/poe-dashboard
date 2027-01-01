"""knobs.py: every weight the plan rests on that is our own choice, in one place, so that it can be moved and the plan read again.

None of these is the game's. Each is a judgement, and sway.py says for every analysis how far the plan moves when one of them does.
  FOCUS    what 1% of defence, 1% movement speed and 1% of the rough clear figure are worth against 1% boss DPS, by what the
           character is for (autoplan.py: WD, WE, WM, WC)
  W, REC   what the defence figure is made of (defence.py), LEECH with it
  SAFE     the one weight the player sets: what defence is worth, as a multiple of the figure for the focus (the request's
           'safety': glass, even or tank). Half and double are the two whole runs have shown (references/weights.md)
  BAR      the share of a boss fight a condition has to be held for to count in the boss numbers (ahead.py: Shock, a planted
           Banner, Exposure that Shock keeps from running out)
  BACK     what a change has to gain, in the plan's own sum, to undo advice the player followed (followed.py)
  THIRST   on a build whose main skill already uses Mana faster than it comes back: how much more a step may add to what is spent than it adds
           to boss DPS. Over that it is an option with the reason, not a step (autoplan.py)
  FIND     no trade: what still counts as common enough to find by playing, as its price in divines on the trade league (a price
           is the only figure there is for how rare a thing is)
  JEWEL    how far the search for a unique jewel with the right random lines goes, as a share of the budget: its usual price is for any of them
  WHOLE    the whole rares a gear step is measured with (whole.py): on which tier each grade's lines are (0 is the best one the character
           can wear), how many of its six lines do something for the build, counting what has to stay, and the least it adds to that
  SQUIRE   from how many passives that give something to companions, minions or allies a Knight is taken to live off the Squire: at least so
           many, and at least this share of the tree (squire.py)
  YOUNG    below this level a character is still in the campaign; its plan looks NEAR levels ahead, not to level 100

POE2_KNOBS in the environment moves them for one run, as JSON: {"we": 2} doubles what defence is worth (wm and wc likewise, as a
multiple of the figure for the focus), {"w": {"ehp": 1}} and {"rec": 1} replace the defence figure's parts, {"bar": 0.8} the bar.
Only local/tools/sway_check.py sets it, to compare a whole run against what sway.py worked out. An analysis a player sees never has it."""
import json, os
FOCUS = {'boss': {'wd': 1, 'we': .4, 'wm': 0, 'wc': 0}, 'map': {'wd': 1, 'we': .5, 'wm': .6, 'wc': .3}, 'both': {'wd': 1, 'we': .6, 'wm': .3, 'wc': .15}}
SAFE = {'glass': .5, 'even': 1.0, 'tank': 2.0}   # the player's own setting, Settings > Damage or defence; even is ours
W = {'ehp': .5, 'hit': .3, 'chaos': .1, 'stun': .1}   # shares of the defence figure; they add up to 1
REC = 2.0    # recovery: each 1% of your life and energy shield back a second counts as 2% more defence
LEECH = .5   # leech only runs while you hit
BAR = .9     # held for this share of a boss fight, a condition counts
BACK = 10.0  # % of boss DPS, defence and the rest counted at the plan's weights. Most passive steps gain 2 to 5
THIRST = 10.0  # % of what was spent, over the % of boss DPS gained
FIND = 1.0   # divines
JEWEL = .1   # of the budget
WHOLE = {'cheap': {'tier': 3, 'lines': 3, 'more': 1}, 'fair': {'tier': 2, 'lines': 4, 'more': 2}, 'good': {'tier': 1, 'lines': 5, 'more': 3}}
SQUIRE = (5, .08)
YOUNG, NEAR = 65, 10
def young(level): return 0 < int(level or 0) < YOUNG
ACTS = ((15, 0), (31, -10), (45, -20), (53, -30), (60, -40), (YOUNG - 1, -50))   # up to this level, the act a character is taken to be in takes this off its elemental resistances (levels: levelplan.py's ACTS; penalties: Path of Building's own list)
def penalty(level):
    """what the campaign takes off the elemental resistances by now. None from YOUNG on: Path of Building's own -60 is right there"""
    return next((p for l, p in ACTS if int(level) <= l), None) if young(level) else None
def points_ahead(level):
    """the points from levelling a plan may spend"""
    left = max(0, 100 - int(level or 0)); return min(left, NEAR) if young(level) else left

def _moved():
    try: s = json.loads(os.environ.get('POE2_KNOBS') or '{}')
    except ValueError: s = {}
    return s if isinstance(s, dict) else {}
SET = _moved()
if isinstance(SET.get('w'), dict) and SET['w']: W = {k: float(v) for k, v in SET['w'].items() if k in W and float(v) > 0} or W
if isinstance(SET.get('rec'), (int, float)): REC = float(SET['rec'])
if isinstance(SET.get('bar'), (int, float)) and 0 < SET['bar'] <= 1: BAR = float(SET['bar'])

def safe(name):
    """the player's setting as saved, or 'even' for none or one this version does not know"""
    return name if name in SAFE else 'even'

def focus(name, safety=None):
    """(WD, WE, WM, WC) for a focus, with the player's setting on what defence is worth and POE2_KNOBS's multiples on them"""
    f = dict(FOCUS[name if name in FOCUS else 'both']); f['we'] *= SAFE[safe(safety)]
    return (f['wd'],) + tuple(f[k] * float(SET[k]) if isinstance(SET.get(k), (int, float)) else f[k] for k in ('we', 'wm', 'wc'))
