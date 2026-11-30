# Corridor geometry from the generated photo: one homography per plane (metric plane coords -> image px).
import numpy as np
W_, H_ = 1024, 1536
CW, CH = 1.6, 2.88            # corridor width / height (m)
L = 5.8                        # depth of the end wall (m)
def homog(src, dst):
    A = []
    for (x, y), (u, v) in zip(src, dst):
        A += [[x, y, 1, 0, 0, 0, -u * x, -u * y, -u], [0, 0, 0, x, y, 1, -v * x, -v * y, -v]]
    _, _, Vt = np.linalg.svd(np.array(A, float)); return Vt[-1].reshape(3, 3) / Vt[-1, -1]
def apply(Hm, x, y):
    w = Hm[2, 0] * x + Hm[2, 1] * y + Hm[2, 2]
    return (Hm[0, 0] * x + Hm[0, 1] * y + Hm[0, 2]) / w, (Hm[1, 0] * x + Hm[1, 1] * y + Hm[1, 2]) / w
# image corners of the far end wall and the near edges (read off the photo)
FL, FR, FT, FB = 378, 628, 450, 900
def near(ratio): return L / ratio
PLANES = {
    # name: (metric corners (a,b) , image corners) ; walls use (z, y), floor/ceiling use (x, z)
    'left':  ([(near(5.14), CH), (near(5.14), 0), (L, 0), (L, CH)], [(0, -550), (0, 1765), (FL, FB), (FL, FT)]),
    'right': ([(near(4.99), CH), (near(4.99), 0), (L, 0), (L, CH)], [(1024, -419), (1024, 1825), (FR, FB), (FR, FT)]),
    'floor': ([(-CW / 2, near(3.87)), (CW / 2, near(3.87)), (CW / 2, L), (-CW / 2, L)], [(100, 1536), (900, 1536), (FR, FB), (FL, FB)]),
    'ceil':  ([(-CW / 2, near(2.86)), (CW / 2, near(2.86)), (CW / 2, L), (-CW / 2, L)], [(208, 0), (833, 0), (FR, FT), (FL, FT)]),
    'end':   ([(-CW / 2, CH), (CW / 2, CH), (CW / 2, 0), (-CW / 2, 0)], [(FL, FT), (FR, FT), (FR, FB), (FL, FB)]),
}
HM = {k: homog(m, i) for k, (m, i) in PLANES.items()}
HI = {k: np.linalg.inv(v) for k, v in HM.items()}
def pixel_world():
    """per pixel: plane id, world xyz (x lateral, y up, z depth), normal"""
    vv, uu = np.mgrid[0:H_, 0:W_].astype(np.float64)
    pid = np.full((H_, W_), -1, int); P = np.zeros((H_, W_, 3)); N = np.zeros((H_, W_, 3))
    # classify by the image quads (end wall rect, then the four trapezoids around it)
    endm = (uu >= FL) & (uu <= FR) & (vv >= FT) & (vv <= FB)
    def side(p, q):  # >0 on the left of p->q
        return (q[0] - p[0]) * (vv - p[1]) - (q[1] - p[1]) * (uu - p[0])
    ceilm = ~endm & (side((FL, FT), (208, 0)) > 0) & (side((FR, FT), (833, 0)) < 0) & (vv < FT)
    floorm = ~endm & (side((FL, FB), (100, 1536)) < 0) & (side((FR, FB), (900, 1536)) > 0) & (vv > FB)
    leftm = ~endm & ~ceilm & ~floorm & (uu < (FL + FR) / 2)
    rightm = ~endm & ~ceilm & ~floorm & (uu >= (FL + FR) / 2)
    for i, (k, m) in enumerate([('left', leftm), ('right', rightm), ('floor', floorm), ('ceil', ceilm), ('end', endm)]):
        a, b = apply(HI[k], uu[m], vv[m])
        if k == 'left': P[m] = np.stack([np.full_like(a, -CW / 2), b, a], -1); N[m] = [1, 0, 0]
        if k == 'right': P[m] = np.stack([np.full_like(a, CW / 2), b, a], -1); N[m] = [-1, 0, 0]
        if k == 'floor': P[m] = np.stack([a, np.zeros_like(a), b], -1); N[m] = [0, 1, 0]
        if k == 'ceil': P[m] = np.stack([a, np.full_like(a, CH), b], -1); N[m] = [0, -1, 0]
        if k == 'end': P[m] = np.stack([a, b, np.full_like(a, L)], -1); N[m] = [0, 0, -1]
        pid[m] = i
    return pid, P, N
def project(x, y, z):
    """world point on a known plane -> image px (uses that plane's homography)"""
    if abs(y - CH) < 1e-3: return apply(HM['ceil'], x, z)
    if abs(y) < 1e-3: return apply(HM['floor'], x, z)
    if abs(x + CW / 2) < 1e-3: return apply(HM['left'], z, y)
    if abs(x - CW / 2) < 1e-3: return apply(HM['right'], z, y)
    return apply(HM['end'], x, y)
