# The short test before a release

For the owner, about five minutes. It holds only what a chat cannot try: the app's own window, a real copy in the game, the box over the game, a search
opened on the trade site, a real phone. Tell Claude what passed and what did not.

**Get the build:** GitHub > Actions > Release > Run workflow, on `main`. When it is done, open that run > Artifacts > `download`. This makes no release.

For a chat: give the owner the list under Now, in plain words. A line that passed is deleted here, one that failed becomes a fault in `HANDOFF.md`. A change adds a line under Now only for
what a user would notice and no chat could try. After a release, what was not tried moves to Still to try. Keep Now under eight lines: take a few from Still to try when it is short.

## Now: changed since 2026.12.31.3
- [ ] **In the game:** put a Passion, Breath or Ire of Aldur in a cheap rare weapon with Cold or Lightning damage, copying it before and after. Tell Claude both: is the new line the same tier, and about as high in it (`docs/crafting.md`, A weapon turned into one element)?
- [ ] **App window:** analyse a character again: the headline, the numbers over the plan and the first step on Upgrades, the Overview and the tree are the same plan (`docs/analysis.md`, What very different builds broke).
- [ ] **App window:** analyse a character again and open Passive tree: a passive says how many top players take it, or that weapon sets aren't counted, and nothing in the wording is odd (`docs/analysis.md`, Top players against Path of Building).
- [ ] **In the game, box over the game:** copy a drop: the box is in the page's font and colours, sharp, and easy to read over the game (`docs/app.md`).
- [ ] **In the game, box over the game:** in Settings > In game set a Box key and Large, then copy a drop: the box is larger, the key brings it back and takes it away, and the game still gets its own keys. Then Until I move (`docs/app.md`, Known gaps).
- [ ] **App window, the whole redesign:** go down the menu page by page, press a few things on each, then make the window about two thirds of the screen: nothing is cut off, covered or empty, and Back goes where you came from (`docs/page.md`, The frame of a page).
- [ ] **App window:** close the app and open it: the grey shapes give way to Home with no jump. On Home press another character's card, rename it with the pencil and paste a drop at the bottom (`docs/page.md`, The desk).
- [ ] **On your phone:** open the live dashboard and go through Build, Skills, Tree, Strats and New character: every page reads well with nothing off the side.
- [ ] **App window:** update to the new version from the button: What's new and the version under Settings are the new ones, and nothing on the page looks old (`docs/app.md`, Files are read when they changed).
- [ ] **App window:** run a deep analysis of a character you analysed before: it is clearly faster, and Path of Building does not fall over (`docs/analysis.md`, A measurement in a third of the time).
- [ ] **On your phone:** on Crafting paste a rare with six good mods and press Make one like this, then Copy every mod: a plan with a cost comes within a minute or so, and the page does not reload by itself (`docs/crafting.md`, The plan that adapts after every roll).

## Still to try: in releases already, never tried for real
Take two or three each time. The names in brackets are where the part is described.

**From 2026.12.31.3** (released before the owner said which of these passed)
- [ ] **In the game:** use a lich omen with a bone, and count how many of the three mods to pick from are that lich's. Under Unsure rules on Crafting press One is, or All three are (`docs/crafting.md`, What a bone offers).
- [ ] **In the game:** on a junk rare with a desecrated mod and nothing fractured, put a Forgemark on another mod, reforge, then use a bone: does it take it (`docs/crafting.md`, Unsure rules)?
- [ ] **In the game:** on a rare armour or weapon with full suffixes and an empty socket, put in Serle's Triumph and copy it: under Suffixes it says 1 open (`docs/crafting.md`, A fourth suffix).
- [ ] **App window:** open a character, then Gear & skills and the Passive tree: class art, gems, passives and runes are sharp, and none is missing (`docs/page.md`, Pictures).
- [ ] **App window, the new name:** download `Exile-Desk.exe` and open it: the window is called Exile Desk and your characters are all there (`docs/app.md`, The name).
- [ ] **App window:** run a deep analysis. Under the bar your DPS and EHP come first, then the plan. When the result loads, its steps are the same (`docs/page.md`, What a running analysis already knows).
- [ ] **In the game:** copy a corrupted rare with an enchantment: the box or Before you sell names the right Orb of Sacrifice and what the enchantment becomes. If you use one: a fractured mod stays (`docs/crafting.md`, Corrupted items).
- [ ] **In the game:** put Raw Bloodstone on a rare jewel of item level 65 or more: it takes it (`docs/crafting.md`, A fourth suffix).

**From 2026.12.31.2**
- [ ] **In the game:** when a plan says a Perfect Orb of Transmutation, Perfect Orb of Augmentation or Perfect Regal Orb, use it and copy the item: Step by step takes the step and goes on (`docs/crafting.md`, Perfect Orbs to open with).
- [ ] **In the game:** on a levelling plan, and under a character's Passive tree, press Send to the game. Open the build planner in the game: the plan is there, with a note on each passive (`docs/levelling.md`, In the game).
- [ ] **In the game:** when the reroll advice says a Bloodvial, use it with the Forgemarks it names and reforge: the new suffix is one of those listed (`docs/crafting.md`, Bloodmark or Forgemark).
- [ ] **App window:** open the app: your character is on top with its next step, the same one its Overview, Upgrades and tree name. Press Ctrl+K and type part of a passive: it goes there.
- [ ] **In the game:** use one Vaal Infuser on an item at its maximum quality: it goes up by 1 or 2% and does not corrupt. On a Breach Ring at 40%, say whether the first one did (`docs/crafting.md`, Vaal Infusers).

**From 2026.12.31.1**
- [ ] **App window:** in Windows' settings turn apps to light (Personalisation, Colours): the dashboard and its title bar turn light while it is open. Close and open it: no dark flash. Then Settings > Light or dark > Dark: both turn dark and stay so after a restart.
- [ ] **In the game:** when a plan says Blazing, Chilling or Crackling Flux, use it and copy the item: the resistance has changed element and its number is in the same range as before (`docs/crafting.md`, Void Flux).
- [ ] **In the game:** put Astrid's Creativity on an item a plan names, copy it (Ctrl+Alt+C): Step by step takes the step and goes on. Look whether the rune can be replaced (`docs/crafting.md`, Astrid's Creativity).
- [ ] **In the game:** when a plan says a Liquid Emotion on a jewel, use it and copy the jewel: the mod is the one the step named, and Step by step goes on (`docs/crafting.md`, Liquid Emotions).
- [ ] **App window, light:** open a character and look at Gear & skills, Passive tree and Crafting with an item: every word and picture can be made out.
- [ ] **In the game, box over the game:** with an analysed character, tick Watch items I copy on Crafting, then copy a drop better than what you wear: under craft or vendor it says so, first as an estimate, and about 10 seconds later as measured if you keep the pointer on the item. Junk gets no such line, and the game does not stutter.
- [ ] **In the game, box over the game:** when a step says 2 × a Forgemark (such as Incurable Hide), the box names the mods they go on and nothing about odds or cost.

**From 2026.12.30.2**
- [ ] **App, crafting:** use any bone or orb the app told you to, copy the item again, and look at Unsure rules near the end of the page: no surprise is listed for a normal step.
- [ ] **Phone, the live dashboard:** open a character, press a step in the table, then Back twice: the Overview at the same height, then Home. Plan a new character: type part of a skill, press it, Make the plan. Settings > Show me around: each step points at something you can see.
- [ ] **App window:** close the app and open it: the logo is drawn once, moves to the menu, and the page takes the place of the grey shapes with no jump or white flash.
- [ ] **App window:** open a character: the big figure ends where its bar ends, nothing touches, and pressing the name switches character. Make the window narrower: the same. Then a phone, on the live dashboard.
- [ ] **Trade site:** on Crafting start a goal (a ring), and under the Buy card press Find one beside a magic base with a mod on it: it finds that base with that mod, not corrupted, at or under the price. The same for a fractured one, when one is listed.
- [ ] **In the game:** copy a magic base that has a mod of the goal while the goal is open: the goal stays, and the box over the game says the next step or Start from a white base.
- [ ] **In the game:** when a plan puts an alloy over a bad reveal, it takes the mod the step named and a bone fits again. When it says Essence of the Abyss, the bone after it takes the Mark and nothing else (`docs/crafting.md`, Another bone after a dud).
- [ ] **In the game:** when a plan says Void Flux, use it and copy the item: the chaos resistance is in the range the step named. Best on an item under level 81, or with a resistance of T3 to T8 (`docs/crafting.md`, Void Flux).
- [ ] **App window:** Home > Plan a new character, pick a skill that is not in the Top builds list, press Check top players first, paste three codes from poe.ninja and make the plan: it says which act it is on, and in 10 to 20 minutes the plan opens by itself (`docs/levelling.md`).

**From 2026.12.30.1**
- [ ] **App window:** open a character. Every tab fills the window with nothing cut off or on top of something else. The same on Crafting with an item pasted: scroll, and its column stays frosted to the bottom.
- [ ] **App window:** make the window about two thirds of the screen: a character's art and name become a band across the top, and nothing overlaps.
- [ ] **App window:** on Gear & skills press a few items: the card, the square's badge and What to change name the same step, and the card's tiers and needs are the game's. Then press a change on Passive tree: it flies there on the map.
- [ ] **App window:** press Open everything on the Overview and on a farm under Strats, and type a price under Best buys on Upgrades. Close the app and open it again: all three are as you left them.
- [ ] **App window:** on Upgrades mark the step at the top Done: the next one takes its place, and Undo brings the first back. The figures under After your plan on the Overview do not move.
- [ ] **App window:** buy a rare the plan asked for, update your code and analyse: Upgrades names it under Track record, and what it says the piece gives looks right.
- [ ] **App window:** analyse a character, take one step of the plan, paste the new code and analyse again: What became of the last plan on Upgrades has every step of the old plan, the one you took under Done, and a reason you agree with on each dropped one (`docs/analysis.md`).
- [ ] **Trade site:** open one search under Best buys: it finds items for the right slot, and one of them would really be better than yours.
- [ ] **Phone:** open the live dashboard: the class art runs from edge to edge with the name on glass under it, the bottom bar is clear of the home line, and every tab of a character reads well with nothing off the side.

**In the game, with the app open and Watch items I copy on** (`docs/crafting.md`)
- [ ] **In the game, box over the game:** use the step it names and copy the item: Craft, step 2. Copy another drop: its own answer. Copy the first item again: step 2 is back, also after closing and opening the app.
- [ ] Copy a drop: the box over the game and the page say the same, and the box can be read without covering what you need.
- [ ] Follow a craft: do the step, copy the item again, and the next step shows with nothing pressed. Best with a hidden mod to reveal, a Fracturing Orb or an Annulment.
- [ ] Copy an item with two hybrid mods with Ctrl+Alt+C: every mod is read right.
- [ ] Copy a ring or amulet with a catalyst and paste it under Check an item: the numbers are the ones the game shows (`docs/analysis.md`, Whole items).
- [ ] Copy a weapon: the DPS under its name is the game's. Better still a Runeforged or Runemastered one.
- [ ] Look at an armour piece, a shield and a sceptre you wear on the item card: Armour, Block and Spirit are the game's (`docs/page.md`, Gear picture).
- [ ] Copy an item in a seller's shop: it can be pasted as a target and under Check an item.
- [ ] Paste the Waystones to skip search into your stash: it lights up the right ones and no others, and the game takes all of it (`docs/analysis.md`).

**On the trade site**
- [ ] Best overall on a gear step finds whole items that beat yours, not just any with the lines (`docs/analysis.md`, Gear searches).
- [ ] The search on the base to buy for a crafting goal finds white bases of that item level (`docs/crafting.md`, Start from a goal).

**On a phone** (the live dashboard)
- [ ] Tap an underlined game word: its meaning shows (`docs/page.md`, The quick result).
- [ ] Paste an item on the crafting page and follow one step.
- [ ] The Temple board under Strats: every room can be read and pressed.

**In the app window**
- [ ] Check the weights on a character with a new analysis: it runs, says how far it is, and shows which steps hold (`docs/app.md`).
- [ ] Copy on a crafting plan: what you paste elsewhere is the plan's next step.
- [ ] Open the sample character beside your own, make a backup, restore it: both are there.
- [ ] Pick another accent colour in Settings and look at each page once.
- [ ] Start the app on a slow PC: the grey shapes give way to the page without a jump.
