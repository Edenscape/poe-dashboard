#!/usr/bin/env python3
"""cores.py: how many Path of Building processes to run side by side on this computer.

  workers()  the measuring itself: up to 4 on a small computer, half the threads of a bigger one, 8 at most
  side()     the head start that runs beside it (what-ifs and live figures)
Path of Building is one busy thread and about half a gigabyte each, so more than one per real core gains nothing, and with little memory
free it stays at 4. The game is often open at the same time: half the threads leaves it room."""
import os

ROOM = ((12, 560, .95), (5, 280, .65), (0, 140, .5))   # with so many GB free: how many MB a process may pile up before it cleans up (a clean-up is a sixth of the work), and how many GB it then needs
def free_gb():
    try:
        if os.name == 'nt':
            import ctypes
            class M(ctypes.Structure): _fields_ = [('n', ctypes.c_ulong), ('load', ctypes.c_ulong)] + [(k, ctypes.c_ulonglong) for k in ('total', 'avail', 'tp', 'ap', 'tv', 'av', 'ax')]
            m = M(); m.n = ctypes.sizeof(M); ctypes.windll.kernel32.GlobalMemoryStatusEx(ctypes.byref(m)); return m.avail / 2 ** 30
        return next(int(l.split()[1]) for l in open('/proc/meminfo') if l.startswith('MemAvailable')) / 2 ** 20
    except Exception: return None
def room(free): return next(r for r in ROOM if (0 if free is None else free) >= r[0])
def grow(): return room(free_gb())[1]
def pick(threads, free):
    n = max(2, min(4, threads - 1))
    if threads >= 10: n = min(8, threads // 2)
    return n if n <= 4 or free is None else max(4, min(n, int(free / room(free)[2])))
def workers(): return pick(os.cpu_count() or 2, free_gb())
def side():
    c = os.cpu_count() or 2; n = max(2, min(3, c - 1)); f = free_gb()
    return n if c < 12 or (f is not None and f < 8) else 4 if c < 24 else 5

if __name__ == '__main__': print('%s threads, %s GB free: %d at once, %d beside it' % (os.cpu_count(), '?' if free_gb() is None else round(free_gb(), 1), workers(), side()))
