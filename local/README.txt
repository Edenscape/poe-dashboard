PoE2 characters dashboard (download version)
=============================================

Open index.html (double-click it). It opens in your web browser. Nothing is installed.

It starts empty. Press "Add a character" and paste your Path of Building code
(in Path of Building: Import/Export Build, then Generate, then Copy).

Where your data is
  Your characters, analyses and settings are saved in the browser you open the page with, on this PC only.
  Use the same browser each time. Settings > Updates and backup > "Save a backup" keeps a copy in a file,
  and "Restore or import a file" brings it back (or moves it to another PC).

Analyse
  Basic check (instant, in the page): Path of Building's own numbers from your export, resistance,
  attribute, Spirit and mana checks, max hits, and rule-based trade searches capped at your divine budget.

  Deep analysis (optional, about 10-15 minutes): your own Claude runs the build through Path of Building
  and every poe2brain module and measures each upgrade.
    1. Under the character, press "Save the request". A small file goes to your Downloads and a message
       for Claude is copied.
    2. In the Claude desktop app, add this dashboard folder (so Claude can read claude-kit), paste the
       message and send it.
    3. When Claude is done, press "Import" on the home page and pick the .poe2-analysis.json file it wrote.

Prices and updates
  Item prices come from poe.ninja. The page fetches today's from GitHub when you are online; otherwise it
  uses the copy in this download. When a new version is out, the home page shows a notice with a link.
  Unzip the new version anywhere: your saved characters stay in the browser.

Credits
  Path of Building Community (PoE2), poe2brain (GPL-3.0, github.com/lifan-builds/poe2brain), poe.ninja,
  d3 (ISC licence). Game data and art belong to Grinding Gear Games.
