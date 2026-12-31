"""quickpob.py: poe2brain's Path of Building process without the waiting.

Measured 26 Dec 2026: of the 1.5 seconds one measurement took, 1.28 were six full memory clean-ups (collectgarbage("collect")). This makes a copy of
poe2brain's bridge script in the temp folder that cleans up only once the memory has grown by grow() megabytes. Nothing it works out changes.
  path(quick=False)  the copy's path; with quick=True it also leaves out the breakdown page and the "what if" calculators the engine builds after
                     every change, which bench_worker.py never reads
It also spares work on the passive tree (TREE below; POB_TREE_SLOW=1 leaves that out, to compare).
Anything unexpected in the script (a newer poe2brain) means the original is used. POB_SLOW=1 switches this off."""
import hashlib, os, sys, tempfile
def grow():
    """by how many megabytes the memory may grow before it is cleaned up: more where the computer has plenty (cores.py counts with it)"""
    try:
        d = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); d in sys.path or sys.path.append(d)
        import cores; return cores.grow()
    except Exception: return 140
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
'''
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
ONCE = '''
do   -- the dashboard: a loaded build is worked out, then worked out again after its skill group is picked. When it was already on that group and
     -- weapon set, the second pass gives the same numbers, so it is left out (27 Dec 2026: a quarter to a third of a measurement)
	local pick = ctx.selectImportedSkillGroup
	if pick then ctx.selectImportedSkillGroup = function(index, active)
		local again, b, first = ctx.refreshBuild, ctx.build, true
		local was, group = b.mainSocketGroup, b.skillsTab.socketGroupList[index]
		ctx.refreshBuild = function(...)
			if first and not active and group then
				first = false; local e = b.calcsTab and b.calcsTab.mainEnv
				if e and was == index and e.mainSocketGroup == index and e.weaponSet == b.skillsTab:GetSocketGroupWeaponSet(group) then return end
			end
			return again(...)
		end
		local ok, err = pcall(pick, index, active); ctx.refreshBuild = again
		if not ok then error(err, 0) end
	end end
end
'''
TREE = '''
do   -- the dashboard: every change to the tree or to a jewel in it works out all paths again (27 Dec 2026: half of a load on a caster with twelve jewels)
	-- 1. which keystones are near a passive: Path of Building walks all 5,000 passives for each question to find the keystones, here they are listed once
	local PS = common.classes.PassiveSpec
	local paths = PS.BuildAllDependsAndPaths
	local held = false
	PS.BuildAllDependsAndPaths = function(self, ...)
		if held then self.__quickLate = true; return end
		self.__quickLate = nil; self.__quickKeys = nil
		local r = paths(self, ...); self.__quickKeys = nil
		return r
	end
	PS.NodeInKeystoneRadius = function(self, names, nodeId, radius)
		local keys = self.__quickKeys
		if not keys then
			keys = {}
			for _, node in pairs(self.nodes) do if node.name and node.type == "Keystone" then keys[#keys + 1] = node end end
			self.__quickKeys = keys
		end
		for i = 1, #keys do
			local node = keys[i]
			if node.type == "Keystone" and names[node.name:lower()] and node.nodesInRadius[radius][nodeId] then return true end
		end
		return false
	end
	-- 1b. a load works the paths out for an empty tree, for the class, for the Ascendancy, for the passives and once more at its end. Only the last one
	-- says anything, so the others wait for it (1 Jan 2027: a tenth of a measurement)
	local TT = common.classes.TreeTab
	local function hold(on, f, ...)
		local was = held; held = on
		local got = { pcall(f, ...) }; held = was
		if not got[1] then error(got[2], 0) end
		return unpack(got, 2, 6)
	end
	local import, load, tab = PS.ImportFromNodeList, PS.Load, TT.Load
	PS.ImportFromNodeList = function(self, ...) if self.__quickLoad then return hold(true, import, self, ...) end return import(self, ...) end
	PS.Load = function(self, xml, ...)
		self.__quickLoad = true; if __quickQuests then __quickQuests(self, xml) end
		local got = { pcall(hold, false, load, self, xml, ...) }; self.__quickLoad = nil
		if not got[1] then error(got[2], 0) end
		return unpack(got, 2, 6)
	end
	TT.Load = function(self, ...)
		local got = { pcall(hold, true, tab, self, ...) }
		for _, spec in ipairs(self.specList or {}) do if spec.__quickLate then spec:BuildAllDependsAndPaths() end end
		if not got[1] then error(got[2], 0) end
		return unpack(got, 2, 6)
	end
	-- 2. "Notable Passive Skills in Radius also grant ...": the same line is read again for every passive in reach, here once, then copied
	local function find(f, depth, seen)
		if seen[f] or depth > 4 then return end
		seen[f] = true
		for i = 1, 60 do
			local name, v = debug.getupvalue(f, i)
			if not name then return end
			if type(v) == "function" then
				if name == "parseMod" and debug.getinfo(v, "S").source:find("ModParser") then return f, i, v end
				local a, b, c = find(v, depth + 1, seen)
				if a then return a, b, c end
			end
		end
	end
	local owner, slot, read = find(modLib.parseMod, 1, {})
	if owner then
		local known = {}
		debug.setupvalue(owner, slot, function(line, order)
			if order ~= nil then return read(line, order) end
			local k = known[line]
			if not k then k = { read(line) }; known[line] = k end
			return k[1] and copyTable(k[1]), k[2]
		end)
	end
end
'''
QUESTS = '''
do   -- the dashboard: a finished character whose code has none of the fixed quest rewards gets them all, but only after the build was worked out once, so it is worked out
     -- twice. Here they are on the tree before the first time, by the same rules (claimFixedCampaignQuests in poe2brain's helpers.lua) (1 Jan 2027: a sixth of a measurement)
	local keys = {}
	for id, key in (os.getenv("POE2BRAIN_QUEST_KEYS") or ""):gmatch('%[%s*(%d+)%s*,%s*"([^"]*)"') do
		if not key:lower():find("qimah", 1, true) then keys[#keys + 1] = tonumber(id) end
	end
	__quickQuests = function(spec, xml)
		local b = spec.build
		if #keys == 0 or not b or (tonumber(b.characterLevel) or 0) < 65 or not (xml.attrib and xml.attrib.nodes) or type(b.xmlSectionList) ~= "table" then return end
		for _, part in ipairs(b.xmlSectionList) do
			if part.elem == "Poe2Brain" and part.attrib.preserveQuestRewards == "true" then return end
			if part.elem == "Config" then
				-- the code says something about quests, if only which of the choices was made: then it is left to poe2brain. Doing that early as well gave another sheet DPS and Spirit on one build
				local function asked(t) for _, c in ipairs(t) do if type(c) == "table" and (tostring(c.attrib and c.attrib.name or ""):find("^quest") or asked(c)) then return true end end return false end
				if asked(part) then return end
			end
		end
		local have, add = {}, {}
		for id in xml.attrib.nodes:gmatch("%d+") do have[tonumber(id)] = true end
		for _, id in ipairs(keys) do
			local n = spec.tree.nodes[id]
			if n and n.isQuestReward and not n.isMultipleChoiceVariant then
				if have[id] then return end
				add[#add + 1] = tostring(id)
			end
		end
		if #add > 0 then xml.attrib.nodes = xml.attrib.nodes .. (xml.attrib.nodes == "" and "" or ",") .. table.concat(add, ",") end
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
        t = t.replace(HERE, 'local bridgeDir = "%s"' % os.path.dirname(os.path.abspath(str(orig))).replace('\\', '/')).replace(HELP, GC % grow() + HELP).replace(RUN, '__quickStart()\n' + RUN)
        if not os.environ.get('POB_TREE_SLOW'): t = t.replace(OBJ, TREE + OBJ)
        if quick: t = t.replace(OBJ, MAIN + ('' if os.environ.get('POB_TWICE') or os.environ.get('POB_TREE_SLOW') else QUESTS) + OBJ).replace('__quickStart()\n' + RUN, ('' if os.environ.get('POB_TWICE') else ONCE) + '__quickStart()\n' + RUN)
        f = os.path.join(tempfile.gettempdir(), 'pob_quick_%s.lua' % hashlib.sha1(t.encode()).hexdigest()[:12])
        if not os.path.exists(f):
            g = '%s.%d' % (f, os.getpid())
            with open(g, 'w', encoding='utf-8', newline='\n') as o: o.write(t)
            os.replace(g, f)
        return f
    except Exception: return orig
