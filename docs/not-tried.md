# Parked: never tried for real

**Nobody is asked to go through this.** It is for a chat: when something here turns out wrong, or the owner says that a part looks odd, see whether anyone ever tried it in the app's window, the game, the trade site or on a phone.
What was tested without those is in `git log` and the area's file. The ten that the owner is asked for are in `docs/release-test.md`.

- **At the end of each line, who can see it:** `[seen: ..]` the app notes it by itself while the owner plays, by that name in its list (`docs/app.md`, Seen while you play; `DEF` in `local/seen.js`). Read that list before anything here: `docs/release-check.md`, What the app saw by itself.
  `[window]` the test of the app's own window on GitHub is meant to cover it (`HANDOFF.md`, Next, The app's own window, until it is there). `[eye]` no program can tell: it takes someone who looks, at a picture, a phone or the game itself.
- **A new line** comes here when it does not beat one of those ten. It says at its end who can see it. Delete a line when the list has it as seen to work on a version since the part last changed, when the owner happens to say that it works, or when the part is gone.
- **Names** in the older lines are from before the redesign: Overview and Gear & skills are Build and Skills now, Passive tree is Tree, Crafting is Craft.

## The page and the app window (`docs/page.md`, `docs/app.md`)
- **App window:** on Home press another character's card, rename it with the pencil and paste a drop at the bottom (`docs/page.md`, The desk). [window]
- **App window:** open a character: the big figure ends where its bar ends, nothing touches, and pressing the name switches character. Make the window narrower: the same. Then a phone, on the live dashboard. [eye, window]
- **App window:** open a character, then Gear & skills and the Passive tree: class art, gems, passives and runes are sharp, and none is missing (`docs/page.md`, Pictures). [eye, window]
- **App window, light:** open a character and look at Gear & skills, Passive tree and Crafting with an item: every word and picture can be made out. [eye, window]
- **App window:** in Windows' settings turn apps to light (Personalisation, Colours): the dashboard and its title bar turn light while it is open. Close and open it: no dark flash. Then Settings > Light or dark > Dark: both turn dark and stay so after a restart. [window]
- **App window:** open the app: your character is on top with its next step, the same one its Overview, Upgrades and tree name. Press Ctrl+K and type part of a passive: it goes there. [window]
- **App window:** on Gear & skills press a few items: the card, the square's badge and What to change name the same step, and the card's tiers and needs are the game's. Then press a change on Passive tree: it flies there on the map. [window]
- **App window:** press Open everything on the Overview and on a farm under Strats, and type a price under Best buys on Upgrades. Close the app and open it again: all three are as you left them. [window]
- **App window:** on Upgrades mark the step at the top Done: the next one takes its place, and Undo brings the first back. The figures under After your plan on the Overview do not move. [window]
- **App window:** copy on a crafting plan: what you paste elsewhere is the plan's next step. [window]
- **App window:** open the sample character beside your own, make a backup, restore it: both are there. [window]
- **App window:** pick another accent colour in Settings and look at each page once. [eye]
- **App window:** start the app on a slow PC: the grey shapes give way to the page without a jump. [eye]

## An analysis (`docs/analysis.md`)
- **App window:** analyse a character again and open Passive tree: a passive says how many top players take it, or that weapon sets aren't counted, and nothing in the wording is odd (`docs/analysis.md`, Top players against Path of Building). [eye]
- **App window:** a deep analysis of a character you analysed before is clearly faster than it was (`docs/analysis.md`, A measurement in a third of the time). [eye]
- **App window:** run a deep analysis. Under the bar your DPS and EHP come first, then the plan. When the result loads, its steps are the same (`docs/page.md`, What a running analysis already knows). [seen: early]
- **App window:** buy a rare the plan asked for, update your code and analyse: Upgrades names it under Track record, and what it says the piece gives looks right. [seen: rare, plan]
- **App window:** check the weights on a character with a new analysis: it runs, says how far it is, and shows which steps hold (`docs/app.md`). [seen: weights]
- **In the game:** copy a ring or amulet with a catalyst and paste it under Check an item: the numbers are the ones the game shows (`docs/analysis.md`, Whole items). [eye]
- **In the game:** look at an armour piece, a shield and a sceptre you wear on the item card: Armour, Block and Spirit are the game's (`docs/page.md`, Gear picture). [seen: card, block, spirit]
- **In the game:** paste the Waystones to skip search into your stash: it lights up the right ones and no others, and the game takes all of it (`docs/analysis.md`). [eye]

## Crafting, page and odds (`docs/crafting.md`)
- **In the game:** put a Passion, Breath or Ire of Aldur in a cheap rare weapon with Cold or Lightning damage, and copy it before and after: the new line is of the same tier, and about as high in it (`docs/crafting.md`, A weapon turned into one element). [seen: aldur]
- **On your phone:** on Crafting paste a rare with six good mods and press Make one like this, then Copy every mod: a plan with a cost comes within a minute or so, and the page does not reload by itself (`docs/crafting.md`, The plan that adapts after every roll). [eye]
- **App, crafting:** use any bone or orb the app told you to, copy the item again, and look at Unsure rules near the end of the page: no surprise is listed for a normal step. [seen: steps]
- **Trade site:** on Crafting start a goal (a ring), and under the Buy card press Find one beside a magic base with a mod on it: it finds that base with that mod, not corrupted, at or under the price. The same for a fractured one, when one is listed. [seen: trademagic, tradefrac]
- **In the game:** copy a magic base that has a mod of the goal while the goal is open: the goal stays, and the box over the game says the next step or Start from a white base. [seen: goalbase]
- **In the game:** copy an item in a seller's shop: it can be pasted as a target and under Check an item. [seen: listing]
- **In the game:** copy an item with two hybrid mods with Ctrl+Alt+C: every mod is read right. [seen: hybrid]
- **In the game:** copy a weapon: the DPS under its name is the game's. Better still a Runeforged or Runemastered one. [seen: dps]
- **Trade site:** the search on the base to buy for a crafting goal finds white bases of that item level (`docs/crafting.md`, Start from a goal). [seen: tradewhite]

## Crafting, one orb or rune at a time in the game (`docs/crafting.md`)
- **In the game:** on a junk rare with a desecrated mod and nothing fractured, put a Forgemark on another mod, reforge, then use a bone: does it take it (`docs/crafting.md`, Unsure rules)? [seen: twice]
- **In the game:** on a rare armour or weapon with full suffixes and an empty socket, put in Serle's Triumph and copy it: under Suffixes it says 1 open (`docs/crafting.md`, A fourth suffix). [seen: serle]
- **In the game:** put Raw Bloodstone on a rare jewel of item level 65 or more: it takes it (`docs/crafting.md`, A fourth suffix). [seen: bloodstone]
- **In the game:** copy a corrupted rare with an enchantment: the box or Before you sell names the right Orb of Sacrifice and what the enchantment becomes. If you use one: a fractured mod stays (`docs/crafting.md`, Corrupted items). [seen: sacrifice]
- **In the game:** when a plan says a Perfect Orb of Transmutation, Perfect Orb of Augmentation or Perfect Regal Orb, use it and copy the item: Step by step takes the step and goes on (`docs/crafting.md`, Perfect Orbs to open with). [seen: perfect]
- **In the game:** when the reroll advice says a Bloodvial, use it with the Forgemarks it names and reforge: the new suffix is one of those listed (`docs/crafting.md`, Bloodmark or Forgemark). [seen: vial]
- **In the game:** use one Vaal Infuser on an item at its maximum quality: it goes up by 1 or 2% and does not corrupt. On a Breach Ring at 40%, say whether the first one did (`docs/crafting.md`, Vaal Infusers). [seen: infuser]
- **In the game:** when a plan says Blazing, Chilling or Crackling Flux, use it and copy the item: the resistance has changed element and its number is in the same range as before (`docs/crafting.md`, Void Flux). [seen: flux]
- **In the game:** put Astrid's Creativity on an item a plan names, copy it (Ctrl+Alt+C): Step by step takes the step and goes on. Look whether the rune can be replaced (`docs/crafting.md`, Astrid's Creativity). [seen: astrid]
- **In the game:** when a plan says a Liquid Emotion on a jewel, use it and copy the jewel: the mod is the one the step named, and Step by step goes on (`docs/crafting.md`, Liquid Emotions). [seen: emotion]
- **In the game:** when a plan puts an alloy over a bad reveal, it takes the mod the step named and a bone fits again. When it says Essence of the Abyss, the bone after it takes the Mark and nothing else (`docs/crafting.md`, Another bone after a dud). [seen: alloy, mark]
- **In the game:** when a plan says Void Flux, use it and copy the item: the chaos resistance is in the range the step named. Best on an item under level 81, or with a resistance of T3 to T8 (`docs/crafting.md`, Void Flux). [seen: voidflux]

## The box over the game (`docs/app.md`, `docs/crafting.md`)
- **In the game, box over the game:** copy a body armour with a good mod: the base tier pill, item level and open slots show at once, the good mods with the answer, and the whole box stays on the screen near its edges. [seen: glance, edge, box]
- **In the game, box over the game:** with an analysed character, tick Watch items I copy on Crafting, then copy a drop better than what you wear: under craft or vendor it says so, first as an estimate, and about 10 seconds later as measured if you keep the pointer on the item. Junk gets no such line, and the game does not stutter. [seen: yours]
- **In the game, box over the game:** when a step says 2 × a Forgemark (such as Incurable Hide), the box names the mods they go on and nothing about odds or cost. [seen: marks]

## Levelling plans (`docs/levelling.md`)
- **In the game:** on a levelling plan, and under a character's Passive tree, press Send to the game. Open the build planner in the game: the plan is there, with a note on each passive (`docs/levelling.md`, In the game). [eye]
- **App window:** Home > Plan a new character, pick a skill that is not in the Top builds list, press Check top players first, paste three codes from poe.ninja and make the plan: it says which act it is on, and in 10 to 20 minutes the plan opens by itself (`docs/levelling.md`). [seen: levelplan]

## On a phone, the live dashboard
- **Phone, the live dashboard:** open a character, press a step in the table, then Back twice: the Overview at the same height, then Home. Plan a new character: type part of a skill, press it, Make the plan. Settings > Show me around: each step points at something you can see. [eye]
- Tap an underlined game word: its meaning shows (`docs/page.md`, The quick result). [eye]
- Paste an item on the crafting page and follow one step. [eye]
- The Temple board under Strats: every room can be read and pressed. [eye]
