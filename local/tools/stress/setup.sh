# builds a test copy ($2) of repo ($1) with a test hook into the advisor
set -e; rm -rf $2; mkdir -p $2; cp -r $1 $2/src; rm -rf $2/src/.git; cd $2/src
python3 - <<'P'
p='src/craft_app.js';s=open(p).read();a="DEM = { kind: demandKind, rank: demandRank, want: demandWant, worn: WORN };";assert s.count(a)==1
s=s.replace(a,a+" window.__T={get E(){return ENG},get D(){return DEM},rawWorth,modValue,weaponDps,armourDef,ensureGroup,DIV,get S(){return STATE},get I(){return INFO},get V(){return PLAN_VERDICT},get EV(){return PLAN_EV}};")
open(p,'w').write(s)
P
# build.py has to finish: stopped half way it leaves the old craft_app.js, without the hook, and every item then times out
python3 build.py > build.log || { tail -3 build.log; exit 1; }; tail -1 build.log
grep -q '__T' dashboard/craft_app.js || { echo 'the test hook is not in dashboard/craft_app.js'; exit 1; }
python3 local/build_download.py | tail -1; cd app; go build -o ../../dash .
