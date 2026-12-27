"""Python runs this by itself when this folder is on PYTHONPATH (ahead.py and autoplan.py put it there for what they start): every poe2brain
process then opens Path of Building through quickpob.py. It touches nothing on disk and does nothing in a process without poe2brain."""
import os, sys
class _Hook:
    def find_spec(self, name, path=None, target=None):
        if name != 'poe2brain.pob.bridge': return None
        sys.meta_path.remove(self)
        import importlib.util
        spec = importlib.util.find_spec(name); run = spec.loader.exec_module
        def exec_module(m):
            run(m)
            try:
                import pathlib, quickpob; m.ORIGINAL_LUA = m.BRIDGE_LUA_PATH; m.BRIDGE_LUA_PATH = pathlib.Path(quickpob.path(m.BRIDGE_LUA_PATH))
            except Exception: pass
            if os.environ.get('POE2_WHOLE_ONLY'):
                # a what-if of two changes at once also works out each of them alone, which nobody here reads: three runs for one answer (27 Dec 2026)
                try:
                    call = m.Pob2Bridge.call
                    m.Pob2Bridge.call = lambda self, method, params=None, **k: call(self, method, dict(params, computeAttributions=False) if method == 'simulate_what_if_fast' and params else params, **k)
                except Exception: pass
        spec.loader.exec_module = exec_module
        return spec
sys.meta_path.insert(0, _Hook())
