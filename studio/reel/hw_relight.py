# Relight the corridor photo: each preset = a set of physically simple lights evaluated on the per-pixel 3D geometry.
import sys, numpy as np
from PIL import Image, ImageDraw, ImageFilter
sys.path.insert(0, sys.argv[1] + '/..')
from hw_geo import *
W = sys.argv[1]
img = np.asarray(Image.open(f'{W}/gen/corr.png').convert('RGB')).astype(np.float32) / 255
alb = (img ** 2.2) * 1.15
pid, P, Nn = pixel_world()
WARM = np.array([1.0, .84, .66], np.float32)
def norm(v): v = np.asarray(v, float); return v / np.linalg.norm(v)
def light(pos, axis, prof, I0=1.0, block_up=False):
    d = P - np.asarray(pos, float); r = np.linalg.norm(d, axis=-1) + 1e-6; w = d / r[..., None]
    inc = np.clip(-(w * Nn).sum(-1), 0, 1)
    a = norm(axis); c = np.clip((w * a).sum(-1), -1, 1)
    I = prof(w, c, a)
    if block_up: I = I * (w[..., 1] < .05)
    return I0 * I * inc / r ** 2
def cosn(half):
    n = np.log(.5) / np.log(np.cos(np.radians(half)))
    return lambda w, c, a: np.clip(c, 0, 1) ** n
def spot(half, soft=4):
    n = np.log(.5) / np.log(np.cos(np.radians(half)))
    def f(w, c, a):
        th = np.degrees(np.arccos(np.clip(c, -1, 1)))
        edge = 1 - np.clip((th - half * 1.15) / soft, 0, 1)
        return np.clip(c, 0, 1) ** n * (.1 + .9 * edge)
    return f
def oval(hx, hz):
    def f(w, c, a):
        dn = np.maximum(-w[..., 1], 1e-3)
        tx, tz = w[..., 0] / dn, w[..., 2] / dn
        return np.exp(-np.log(2) * ((tx / np.tan(np.radians(hx))) ** 2 + (tz / np.tan(np.radians(hz))) ** 2)) * (w[..., 1] < 0)
    return f
lamb = lambda w, c, a: np.clip(c, 0, 1)
ZS = [1.7, 2.9, 4.1, 5.3]
DOWN = (0, -1, 0)
def downs(prof, I0, x=0.0): return [light((x, CH, z), DOWN, prof, I0) for z in ZS]
def cove(side, I0):
    x = side * (CW / 2 - .04); out = 0
    for z in np.linspace(1.0, L, 26): out = out + light((x, CH - .05, z), (-side * .35, 1, 0), lamb, I0 / 26 * 4)
    return out
def washer(side, I0):
    return [light((side * (CW / 2 - .35), CH, z), (side * .55, -1, 0), cosn(34), I0) for z in [1.2, 2.2, 3.2, 4.2, 5.2]]
def floorwash(side, I0):
    return [light((side * (CW / 2 - .01), .3, z), (-side * .7, -.7, 0), cosn(45), I0, block_up=True) for z in ZS]
# paintings on the right wall: centres from the photo -> wall coords
pz = [apply(HI['right'], u, v) for (u, v) in [(880, 520), (735, 610)]]
def art(I0):
    out = []
    for z, y in pz:
        src = np.array((CW / 2 - .55, CH, z - .35)); tgt = np.array((CW / 2, y, z))
        out.append(light(src, tgt - src, spot(11, 3), I0))
    return out
PRESETS = {
    'wide':   lambda: sum(downs(spot(30, 6), 1.0)),
    'narrow': lambda: sum(downs(spot(12, 3), 1.6)),
    'oval':   lambda: sum([light((0, CH, z), DOWN, oval(12, 38), 1.3) for z in ZS]),
    'cove1':  lambda: cove(1, 1.0),
    'cove2':  lambda: cove(1, 1.0) + cove(-1, 1.0),
    'wash1':  lambda: sum(washer(1, .9)),
    'wash2':  lambda: sum(washer(1, .9)) + sum(washer(-1, .9)),
    'art':    lambda: sum(art(2.2)) + .12 * (cove(1, 1.0) + cove(-1, 1.0)),
    'floor':  lambda: sum(floorwash(1, .55)),
    'off':    lambda: np.zeros(P.shape[:2]),
}
FIX = {  # visible fixtures: (kind, positions)
    'wide': 'downs', 'narrow': 'downs', 'oval': 'downs', 'cove1': 'cove1', 'cove2': 'cove2', 'wash1': 'wash1', 'wash2': 'wash2', 'art': 'art', 'floor': 'floor', 'off': 'downs_off'}
def draw_fixtures(rgb, kind):
    im = Image.fromarray(rgb); glow = Image.new('L', im.size, 0); g = ImageDraw.Draw(glow); d = ImageDraw.Draw(im)
    def disk(x, z, r, lit=True):
        pts = [project(x + r * np.cos(t), CH, z + r * np.sin(t)) for t in np.linspace(0, 2 * np.pi, 24)]
        d.polygon(pts, fill=(255, 246, 228) if lit else (150, 146, 140), outline=(120, 116, 110))
        if lit: g.polygon(pts, fill=255)
    if kind in ('downs', 'downs_off'):
        for z in ZS: disk(0, z, .05, kind == 'downs')
    if kind in ('wash1', 'wash2'):
        for s in ([1] if kind == 'wash1' else [1, -1]):
            for z in [1.2, 2.2, 3.2, 4.2, 5.2]: disk(s * (CW / 2 - .35), z, .045)
    if kind == 'art':
        for z, y in pz: disk(CW / 2 - .55, z - .35, .04)
    if kind.startswith('cove'):
        for s in ([1] if kind == 'cove1' else [1, -1]):
            x = s * (CW / 2 - .02); pts = [project(x, CH, z) for z in np.linspace(1.0, L, 40)]
            d.line(pts, fill=(255, 244, 220), width=6); g.line(pts, fill=255, width=10)
    if kind == 'floor':
        for z in ZS:
            pts = [project(CW / 2, y, zz) for (y, zz) in [(.34, z - .06), (.34, z + .06), (.26, z + .06), (.26, z - .06)]]
            d.polygon(pts, fill=(255, 246, 228)); g.polygon(pts, fill=255)
    gl = np.asarray(glow.filter(ImageFilter.GaussianBlur(9))).astype(np.float32)[..., None] / 255
    out = np.asarray(im).astype(np.float32) + gl * np.array([255, 215, 160]) * .7
    return np.clip(out, 0, 255).astype(np.uint8)
def render(name, expo):
    E = PRESETS[name]()
    if name == 'off': S = .55
    else:
        k = expo * 2.2 / max(np.percentile(E[pid >= 0], 97), 1e-6)
        S = .16 + 1.75 * (1 - np.exp(-k * E))
    lin = alb * (S[..., None] if np.ndim(S) else S) * (WARM if name != 'off' else np.array([.9, .9, .92]))
    rgb = (np.clip(lin, 0, 1) ** (1 / 2.2) * 255).astype(np.uint8)
    return draw_fixtures(rgb, FIX[name])
EXPO = {'wide': 1.0, 'narrow': 1.0, 'oval': 1.0, 'cove1': 1.0, 'cove2': 1.0, 'wash1': 1.0, 'wash2': 1.0, 'art': 1.0, 'floor': 1.0, 'off': 1}
names = sys.argv[2].split(',') if len(sys.argv) > 2 else list(PRESETS)
for n in names:
    rgb = render(n, EXPO[n])
    Image.fromarray(rgb[:, 71:935]).resize((1080, 1920), Image.LANCZOS).save(f'{W}/r/{n}.jpg', quality=92)
    print(n, flush=True)
