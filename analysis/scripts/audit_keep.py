#!/usr/bin/env python3
"""audit_keep.py: poe2brain's dewatering audit with chosen flags kept on, printed like `poe2 pob audit --json`.

usage: <poe2brain>/.venv/bin/python audit_keep.py --slot <slot> [--group 7] --keep useFrenzyCharges[,flag...]

The sustainable boss setup strips every inflating flag, Frenzy Charges included. For a skill that needs a charge to
be used at all (Eviscerate consumes Frenzy Charges for its strikes), or a build the player confirms keeps a flag up in
boss fights, that baseline is wrong: keep the flag on. Set POE2BRAIN_AUDIT_KEEP and stack_plan.py uses this script.
"""
import argparse, json
from poe2brain.mcp.common import get_build_service
from poe2brain.pob.build_state import ensure_pob_slot_loaded
from poe2brain.pob.slim import project_pob_audit
ap = argparse.ArgumentParser(); ap.add_argument('--slot', required=True); ap.add_argument('--group', type=int); ap.add_argument('--keep', required=True)
a = ap.parse_args()
svc = get_build_service()
ensure_pob_slot_loaded(svc, slot=a.slot, require_existing=True)
au = svc.audit_build(slot=a.slot, keep=[k for k in a.keep.split(',') if k], skill_group=a.group)
print(json.dumps(project_pob_audit(au.model_dump(mode='json'), full=False)))
