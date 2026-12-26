"""quickpob.py: poe2brain's Path of Building process without the waiting.

Measured 26 Dec 2026: of the 1.5 seconds one measurement took, 1.28 were six full memory clean-ups (collectgarbage("collect")). This makes a copy of
poe2brain's bridge script in the temp folder that cleans up only once the memory has grown by GROW megabytes. Nothing it works out changes.
  path(quick=False)  the copy's path; with quick=True it also leaves out the breakdown page and the "what if" calculators the engine builds after
                     every change, which bench_worker.py never reads
Anything unexpected in the script (a newer poe2brain) means the original is used. POB_SLOW=1 switches this off."""
import hashlib, os, tempfile
GROW = 140
GC = '''
do   -- the dashboard: clean up when the memory has grown, not after every step
	local cg, low = collectgarbage, 0
	collectgarbage = function(o, a)
		if o ~= "collect" or not __quickGC then return cg(o, a) end
		if cg("count") > low + %d * 1024 then cg("collect"); low = cg("count") end
		return 0
	end
	__quickStart = function() cg("collect"); low = cg("count"); cg("setpause", 400); __quickGC = true end
end
''' % GROW
MAIN = '''
do   -- the dashboard: the breakdown page and the "what if" calculators are not read here
	local CT = common.classes.CalcsTab
	CT.BuildOutput = function(self, validateWeaponSets)
		self.powerBuildFlag = true
		for _, node in pairs(self.build.spec.nodes) do node.finalModList = node.modList end
		self.mainEnv = self.calcs.buildOutput(self.build, "MAIN")
		local charms = self.build.itemsTab.ReconcileCharmSlots and self.build.itemsTab:ReconcileCharmSlots(self.mainEnv.player.output.CharmLimit)
		if self.build.skillsTab:ReconcileSocketGroupWeaponSets(self.mainEnv, validateWeaponSets) or charms then
			wipeGlobalCache()
			self.mainEnv = self.calcs.buildOutput(self.build, "MAIN")
			self.build.skillsTab:CacheSocketGroupWeaponSetValidity(self.mainEnv)
		end
		self.mainOutput = self.mainEnv.player.output
		self.calcsEnv, self.calcsOutput = self.mainEnv, self.mainOutput
		self.miscCalculator = { function() return self.mainOutput end, self.mainOutput }
	end
end
'''
HERE, HELP, OBJ, RUN = 'local bridgeDir = resolveBridgeDir()', 'loadBridgeModule("helpers")', 'ctx.mainObj = mainObj\n', 'ctx.runRpcLoop()'
def path(orig, quick=False):
    """the copy of poe2brain's bridge script to run, or the original"""
    if os.environ.get('POB_SLOW') == '1': return orig
    try:
        t = open(orig, encoding='utf-8').read()
        if any(t.count(k) != 1 for k in (HERE, HELP, OBJ, RUN)): return orig
        t = t.replace(HERE, 'local bridgeDir = "%s"' % os.path.dirname(os.path.abspath(str(orig))).replace('\\', '/')).replace(HELP, GC + HELP).replace(RUN, '__quickStart()\n' + RUN)
        if quick: t = t.replace(OBJ, MAIN + OBJ)
        f = os.path.join(tempfile.gettempdir(), 'pob_quick_%s.lua' % hashlib.sha1(t.encode()).hexdigest()[:12])
        if not os.path.exists(f):
            g = '%s.%d' % (f, os.getpid())
            with open(g, 'w', encoding='utf-8', newline='\n') as o: o.write(t)
            os.replace(g, f)
        return f
    except Exception: return orig
