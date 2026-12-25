import sys;from page import page
W="Item Class: Body Armours\nRarity: Normal\nSoldier Cuirass\n--------\nItem Level: %d\n"
R="Item Class: Rings\nRarity: Rare\nDread Loop\nIron Ring\n--------\nItem Level: 82\n--------\n+%d to maximum Life\n+38%% to Cold Resistance\n+12 to Strength\n"
for t in sys.argv[1:]:
    with page(t) as pg:
        for n,x in (('white i82',W%82),('white i75',W%75),('ring 115',R%115),('ring 112, same item other roll',R%112),('ring 112 again',R%112+'\n')):
            pg.locator('#item-text').fill(x)
            try: pg.wait_for_timeout(1500);pg.wait_for_function("!document.querySelector('#btn-plan').disabled&&document.querySelector('#verdict').innerText.length>5",timeout=25000);r='answer'
            except Exception: r='NO ANSWER'
            print(t,n,r)
