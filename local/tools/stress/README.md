# Crafting stress test
Random items made with the game's own currency, for every item type. Needs Node, Go, Python with playwright and Chromium. Run from this folder.

1. `node parse.js 300`: 18,600 items written as copied text and read back. A few plain copies are ambiguous (about 0.5%); detailed copies must all be right. Detailed copies carry each mod's name and are read by it (`n` in the data, from `game_data.py`).
2. `node ops.js 12`: every currency on random items, against the roll data. "below the orb minimum level" is right when the mod is the best tier left of its kind; `cannon` mods on crossbows are right.
3. `bash setup.sh <repo> <empty folder>` builds a test copy, then `node items.js`, `python3 stress.py <folder>/dash items.json out.jsonl 0 1` and `python3 judge.py out.jsonl`: 195 items through the real page, each answer marked against the crafting rules. About 15 minutes.
4. `python3 twice.py <folder>/dash`: the same item pasted again with another level or roll still gets an answer.

Fixed items and drops with known answers are in `../known/`: run those first, they take under a minute. `../known/test_weapons.py` uses `setup.sh` and `page.py` from here.
