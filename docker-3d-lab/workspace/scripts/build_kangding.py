"""康定級巡防艦幾何簡化模型（外觀示意，非精確 CAD）。

建模座標 (f, s, z)：f = 艦艏方向、s = 左舷方向、z = 向上，水線 z=0。
轉換為 Blender (x, y, z) = (s, -f, z)，匯出 Y-up 後艦艏朝 three.js +Z。
"""
import json
import math
import os
import struct
import sys
import traceback

import bmesh
import bpy
from mathutils import Vector

OUT_PATH = "/workspace/public/kangding.glb"
EXPECTED = [
    "Hull", "MainDeck", "Superstructure", "MastsAndRadar", "Funnel",
    "MainGun", "MissileSystems", "HangarAndHelideck", "CIWS",
]
# 名稱: (hex, roughness)
PALETTE = {
    "HullGrey": ("#8c9aa6", 0.72),
    "UpperGrey": ("#7f8d99", 0.72),
    "DeckGrey": ("#49525a", 0.9),
    "AntifoulRed": ("#6f302c", 0.85),
    "MarkWhite": ("#e9eef2", 0.55),
    "WindowDark": ("#1d2933", 0.25),
}
MATS = {}


def srgb_to_linear(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def make_materials():
    for name, (hex_color, rough) in PALETTE.items():
        rgb = [srgb_to_linear(int(hex_color[i:i + 2], 16) / 255) for i in (1, 3, 5)]
        mat = bpy.data.materials.new(name)
        mat.use_nodes = True
        bsdf = mat.node_tree.nodes["Principled BSDF"]
        bsdf.inputs["Base Color"].default_value = (*rgb, 1.0)
        bsdf.inputs["Metallic"].default_value = 0.0
        bsdf.inputs["Roughness"].default_value = rough
        MATS[name] = mat


def lerp(a, b, t):
    return a + (b - a) * t


class Part:
    """收集多個封閉幾何體，最後輸出為單一具名 Mesh。"""

    def __init__(self):
        self.verts, self.faces, self.mats = [], [], []

    def solid(self, pts, faces, mat):
        base = len(self.verts)
        self.verts += [Vector(p) for p in pts]
        for i, f in enumerate(faces):
            self.faces.append([base + v for v in f])
            self.mats.append(mat[i] if isinstance(mat, list) else mat)

    def loft(self, rings, mat):
        """rings：等點數的封閉環；兩端封口。"""
        n = len(rings[0])
        pts = [p for r in rings for p in r]
        faces = [[k * n + i, k * n + (i + 1) % n, (k + 1) * n + (i + 1) % n, (k + 1) * n + i]
                 for k in range(len(rings) - 1) for i in range(n)]
        faces += [list(range(n)), list(range(len(pts) - n, len(pts)))]
        self.solid(pts, faces, mat)

    def prism(self, bottom, top, mat, s=0.0):
        """斜面梯形體。bottom/top = (f_aft, f_fwd, z, half_aft, half_fwd)，回傳四個側面 quad。"""
        def ring(d):
            fa, ff, z, wa, wf = d
            return [Vector(p) for p in
                    ((fa, s - wa, z), (ff, s - wf, z), (ff, s + wf, z), (fa, s + wa, z))]
        b, t = ring(bottom), ring(top)
        self.loft([b, t], mat)
        c = sum(b + t, Vector()) / 8
        quads = {"stbd": (0, 1), "fwd": (1, 2), "port": (2, 3), "aft": (3, 0)}
        return {k: (b[i], b[j], t[j], t[i], c) for k, (i, j) in quads.items()}

    def panel(self, quad, u0, u1, v0, v1, mat, off=0.012):
        """貼附在 quad 上、略為凸出的薄板（避免 z-fighting）。"""
        a, b, c, d, center = quad
        nrm = (b - a).cross(d - a).normalized()
        if nrm.dot((a + b + c + d) / 4 - center) < 0:
            nrm = -nrm
        pts = [lerp(lerp(a, b, u), lerp(d, c, u), v)
               for u, v in ((u0, v0), (u1, v0), (u1, v1), (u0, v1))]
        self.loft([[p - nrm * 0.01 for p in pts], [p + nrm * off for p in pts]], mat)

    def box(self, center, size, mat, pitch=0.0, axis="s"):
        """size = (f, s, z) 全長；pitch 為繞 s 軸（艏向上仰）或 f 軸（側向上仰）的角度。"""
        c, (lf, ls, lz) = Vector(center), size
        ca, sa = math.cos(pitch), math.sin(pitch)
        if axis == "s":
            ef, es, ez = Vector((ca, 0, sa)), Vector((0, 1, 0)), Vector((-sa, 0, ca))
        else:
            ef, es, ez = Vector((1, 0, 0)), Vector((0, ca, sa)), Vector((0, -sa, ca))
        rings = [[c + ef * (i * lf / 2) + es * (j * ls / 2) + ez * (k * lz / 2)
                  for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for k in (-1, 1)]
        self.loft(rings, mat)

    def cyl(self, p0, p1, r0, mat, r1=None, n=20):
        p0, p1 = Vector(p0), Vector(p1)
        r1 = r0 if r1 is None else r1
        d = (p1 - p0).normalized()
        u = d.cross(Vector((0, 0, 1)) if abs(d.z) < 0.9 else Vector((1, 0, 0))).normalized()
        w = d.cross(u)
        angs = [2 * math.pi * i / n for i in range(n)]
        self.loft([[p + (u * math.cos(a) + w * math.sin(a)) * r for a in angs]
                   for p, r in ((p0, r0), (p1, r1))], mat)

    def ball(self, center, r, mat, n=24, m=12, zmin=-0.97):
        c = Vector(center)
        a0 = math.asin(zmin)
        rings = []
        for k in range(m + 1):
            a = lerp(a0, math.radians(86), k / m)
            rings.append([c + Vector((math.cos(a) * math.cos(b), math.cos(a) * math.sin(b),
                                      math.sin(a))) * r
                          for b in (2 * math.pi * i / n for i in range(n))])
        self.loft(rings, mat)

    def bounds_center(self):
        return Vector([(min(v[i] for v in self.verts) + max(v[i] for v in self.verts)) / 2
                       for i in range(3)])

    def build(self, name, parent, origin):
        """origin 為此 Mesh 節點的世界位置 (f,s,z)；頂點以其為區域原點。"""
        def conv(p):
            return Vector((p.y, -p.x, p.z))
        mesh = bpy.data.meshes.new(f"{name}_mesh")
        mesh.from_pydata([conv(v - origin) for v in self.verts], [], self.faces)
        used = sorted(set(self.mats))
        for m in used:
            mesh.materials.append(MATS[m])
        for poly, m in zip(mesh.polygons, self.mats):
            poly.material_index = used.index(m)
        bm = bmesh.new()
        bm.from_mesh(mesh)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        bm.to_mesh(mesh)
        bm.free()
        mesh.shade_smooth()
        mesh.set_sharp_from_angle(angle=math.radians(28))
        obj = bpy.data.objects.new(name, mesh)
        bpy.context.scene.collection.objects.link(obj)
        obj.parent = parent
        obj.location = conv(origin) - parent.location
        return obj


def make_root(name, origin):
    root = bpy.data.objects.new(name, None)
    bpy.context.scene.collection.objects.link(root)
    root.location = (origin.y, -origin.x, origin.z)
    return root


def simple_group(name, part):
    c = part.bounds_center()
    part.build(f"{name}_body", make_root(name, c), c)


# ---------------------------------------------------------------- 船殼線型
def sheer(t):
    return 0.62 + 0.28 * max(0.0, (t - 0.55) / 0.45) ** 2


def breadth(t, power, stern):
    if t < 0.2:
        return lerp(stern, 1.0, math.sin(t / 0.2 * math.pi / 2))
    if t < 0.5:
        return 1.0
    return 1.0 - ((t - 0.5) / 0.5) ** power


# (艉 f, 艏 f, 最大半寬, 艏部收斂指數, 艉部寬度比, z；None = 舷弧)
LEVELS = [
    (-5.10, 4.70, 0.22, 1.5, 0.45, -0.42),
    (-5.60, 5.15, 0.62, 1.6, 0.70, -0.27),
    (-5.88, 5.42, 0.74, 1.7, 0.84, 0.0),
    (-5.90, 5.47, 0.75, 1.75, 0.85, 0.05),
    (-5.96, 5.80, 0.80, 2.0, 0.90, 0.38),
    (-6.00, 6.00, 0.73, 2.2, 0.90, None),
]


def hull_point(level, t):
    fa, ff, b, p, stern, z = LEVELS[level]
    return Vector((lerp(fa, ff, t), max(0.012, b * breadth(t, p, stern)),
                   sheer(t) if z is None else z))


def deck_edge(f):
    p = hull_point(5, (f + 6) / 12)
    return p.y, p.z


def build_hull():
    part = Part()
    n, levels = 64, len(LEVELS)
    rings = []
    for k in range(n + 1):
        side = [hull_point(i, k / n) for i in range(levels)]
        rings.append(side + [Vector((p.x, -p.y, p.z)) for p in reversed(side)])
    m = levels * 2
    band = ["AntifoulRed", "AntifoulRed", "WindowDark", "HullGrey", "HullGrey"]
    ring_mats = band + ["UpperGrey"] + band[::-1] + ["AntifoulRed"]
    pts = [p for r in rings for p in r]
    faces, mats = [], []
    for k in range(n):
        for i in range(m):
            faces.append([k * m + i, k * m + (i + 1) % m, (k + 1) * m + (i + 1) % m, (k + 1) * m + i])
            mats.append(ring_mats[i])
    for k in (0, n):  # 艉板／艏柱依高度分段封口，保留水線分色
        for i in range(levels - 1):
            faces.append([k * m + i, k * m + i + 1, k * m + m - 2 - i, k * m + m - 1 - i])
            mats.append(band[i])
    part.solid(pts, faces, mats)

    # 舷側小艇艙門（貼合上舷列板）
    for sgn in (1, -1):
        def surf(t, v, off):
            p = lerp(hull_point(4, t), hull_point(5, t), v)
            return Vector((p.x, sgn * (p.y + off), p.z))
        for t0, t1 in ((0.435, 0.505), (0.30, 0.335)):
            corners = ((t0, .15), (t1, .15), (t1, .85), (t0, .85))
            part.loft([[surf(t, v, o) for t, v in corners] for o in (-0.01, 0.008)], "UpperGrey")
        # 錨穴
        corners = ((0.905, .3), (0.922, .3), (0.922, .62), (0.905, .62))
        part.loft([[surf(t, v, o) for t, v in corners] for o in (-0.01, 0.01)], "WindowDark")
        hull_number(part, sgn, surf)

    # 舵與推進軸
    for s in (0.3, -0.3):
        part.prism((-5.35, -5.05, -0.60, 0.012, 0.02), (-5.45, -5.0, -0.2, 0.015, 0.025),
                   "AntifoulRed", s=s)
        part.cyl((-4.85, s, -0.46), (-3.3, s, -0.36), 0.022, "WindowDark", n=10)
        part.cyl((-4.95, s, -0.46), (-4.85, s, -0.46), 0.13, "WindowDark", n=16)
    simple_group("Hull", part)


def hull_number(part, sgn, surf):
    """將舷號 1202 逐頂點投影到艏部舷側。"""
    curve = bpy.data.curves.new("tmp_num", "FONT")
    curve.body = "1202"
    curve.resolution_u = 3
    tmp = bpy.data.objects.new("tmp_num", curve)
    bpy.context.scene.collection.objects.link(tmp)
    mesh = tmp.to_mesh()
    xs = [v.co.x for v in mesh.vertices]
    ys = [v.co.y for v in mesh.vertices]
    w, h = max(xs) - min(xs), max(ys) - min(ys)
    length = 0.62 / 12
    t_mid = 0.845

    def place(co, off):
        u = (co.x - min(xs)) / w - 0.5
        v = (co.y - min(ys)) / h
        return surf(t_mid - sgn * u * length, lerp(0.2, 0.75, v), off)

    for poly in mesh.polygons:
        cos = [mesh.vertices[i].co for i in poly.vertices]
        part.loft([[place(c, o) for c in cos] for o in (0.0, 0.012)], "MarkWhite")
    tmp.to_mesh_clear()
    bpy.data.objects.remove(tmp)
    bpy.data.curves.remove(curve)


def build_deck():
    part = Part()
    n = 64
    rings = []
    for k in range(n + 1):
        p = hull_point(5, k / n)
        f, b = p.x * 0.998, max(0.008, p.y - 0.012)
        rings.append([Vector((f, s, p.z + dz)) for s, dz in
                      ((-b, 0.002), (b, 0.002), (b, 0.022), (-b, 0.022))])
    part.loft(rings, "DeckGrey")

    # 飛行甲板標線
    z = 0.62 + 0.03

    def strip(f0, s0, f1, s1, w=0.028):
        a, b = Vector((f0, s0, z)), Vector((f1, s1, z))
        d = (b - a).normalized()
        q = Vector((-d.y, d.x, 0)) * w / 2
        ring = [a + q, b + q, b - q, a - q]
        part.loft([[p - Vector((0, 0, .012)) for p in ring], ring], "MarkWhite")

    cf, r = -4.85, 0.47
    seg = 48
    for i in range(seg):
        a0, a1 = 2 * math.pi * i / seg, 2 * math.pi * (i + 1) / seg
        ring = [Vector((cf + rr * math.cos(a), rr * math.sin(a), z))
                for rr, a in ((r, a0), (r, a1), (r - .035, a1), (r - .035, a0))]
        part.loft([[p - Vector((0, 0, .012)) for p in ring], ring], "MarkWhite")
    for s in (-0.14, 0.14):
        strip(cf - 0.22, s, cf + 0.22, s, 0.065)
    strip(cf, -0.14, cf, 0.14, 0.065)
    for s in (-0.57, 0.57):
        strip(-5.82, s, -3.85, s)
    strip(-5.82, -0.57, -5.82, 0.57)
    strip(-3.85, -0.57, -3.85, 0.57)
    for f in (-5.72, -5.52, -4.26, -4.06):
        strip(f, 0, f + 0.12, 0)

    # 飛行甲板兩側安全網
    for sgn in (1, -1):
        for i in range(8):
            f = -5.75 + i * 0.25
            b, dz = deck_edge(f + 0.1)
            part.box((f + 0.1, sgn * (b + 0.045), dz + 0.012), (0.22, 0.10, 0.012), "UpperGrey")

    # 艏甲板：防浪板、錨機、繫纜樁
    for sgn in (1, -1):
        dz = deck_edge(4.9)[1]
        part.loft([[Vector((5.02, 0, zz)), Vector((4.80, sgn * 0.25, zz)),
                    Vector((4.78, sgn * 0.25, zz)), Vector((5.00, 0, zz))]
                   for zz in (dz, dz + 0.085)], "HullGrey")
        dz = deck_edge(5.25)[1]
        part.cyl((5.25, sgn * 0.06, dz), (5.25, sgn * 0.06, dz + 0.075), 0.032, "UpperGrey")
        for f in (5.5, 4.0, -5.9 + 0.12):
            b, dz = deck_edge(f)
            for d in (-0.03, 0.03):
                part.cyl((f + d, sgn * (b - 0.05), dz + .01), (f + d, sgn * (b - 0.05), dz + 0.065),
                         0.013, "UpperGrey", n=10)
    b, dz = deck_edge(5.88)
    part.cyl((5.86, 0, dz), (5.86, 0, dz + 0.26), 0.007, "UpperGrey", n=8)
    simple_group("MainDeck", part)


def build_superstructure():
    part = Part()
    # B 砲位平台
    tier = part.prism((2.3, 3.72, 0.6, 0.62, 0.43), (2.3, 3.58, 0.93, 0.57, 0.38), "HullGrey")
    part.panel(tier["fwd"], 0.4, 0.6, 0.4, 0.88, "UpperGrey")
    part.prism((2.3, 3.55, 0.92, 0.55, 0.36), (2.3, 3.55, 0.94, 0.55, 0.36), "DeckGrey")
    # 前段主體：側壁與舷側連成一體
    main = part.prism((0.15, 2.62, 0.6, 0.715, 0.625), (0.22, 2.5, 1.18, 0.62, 0.54), "HullGrey")
    part.prism((0.26, 2.0, 1.17, 0.60, 0.55), (0.26, 2.0, 1.195, 0.60, 0.55), "DeckGrey")
    # 艦橋
    bridge = part.prism((0.68, 2.46, 1.17, 0.61, 0.54), (0.78, 2.22, 1.52, 0.52, 0.45), "HullGrey")
    part.prism((0.82, 2.16, 1.51, 0.50, 0.43), (0.82, 2.16, 1.535, 0.50, 0.43), "DeckGrey")
    for i in range(9):
        part.panel(bridge["fwd"], 0.03 + i * 0.106, 0.03 + i * 0.106 + 0.092, 0.5, 0.83, "WindowDark")
    for side in ("port", "stbd"):
        for i in range(6):
            u = 0.58 + i * 0.069
            u0, u1 = (u, u + 0.058) if side == "stbd" else (1 - u - 0.058, 1 - u)
            part.panel(bridge[side], u0, u1, 0.5, 0.83, "WindowDark")
        for u in (0.18, 0.5, 0.8):
            uu = u if side == "stbd" else 1 - u
            part.panel(main[side], uu - 0.022, uu + 0.022, 0.14, 0.62, "UpperGrey")
        part.panel(main[side], 0.30, 0.42, 0.62, 0.84, "UpperGrey")
    # 艦舯飛彈區兩側遮蔽舷牆
    for sgn in (1, -1):
        outer = [(-1.12, 0.715, 0.6), (0.22, 0.715, 0.6), (0.22, 0.665, 0.93), (-1.12, 0.665, 0.93)]
        part.loft([[Vector((f, sgn * (s - d), z)) for f, s, z in outer] for d in (0, 0.03)], "HullGrey")
    # 後段主體（煙囪與後桅基座）
    aft = part.prism((-2.28, -1.08, 0.6, 0.715, 0.715), (-2.28, -1.15, 1.18, 0.62, 0.62), "HullGrey")
    part.prism((-2.26, -1.18, 1.17, 0.60, 0.60), (-2.26, -1.18, 1.195, 0.60, 0.60), "DeckGrey")
    for side in ("port", "stbd"):
        part.panel(aft[side], 0.18, 0.45, 0.35, 0.8, "UpperGrey")
        for i in range(4):
            part.panel(aft[side], 0.2, 0.43, 0.42 + i * 0.09, 0.45 + i * 0.09, "WindowDark", off=0.016)
        part.panel(aft[side], 0.68, 0.76, 0.14, 0.62, "UpperGrey")
    # 充氣救生筏筒
    for sgn in (1, -1):
        for i in range(3):
            f = -2.12 + i * 0.2
            part.cyl((f, sgn * 0.53, 1.24), (f + 0.15, sgn * 0.53, 1.24), 0.045, "MarkWhite", n=14)
    simple_group("Superstructure", part)


def curved_antenna(part, c, width, height, mat, depth=0.06, n=8):
    """弧面搜索雷達天線，朝艦艏。"""
    c = Vector(c)
    ring = []
    for k in range(n + 1):
        u = lerp(-1, 1, k / n)
        ring.append((c.x + depth * u * u, c.y + u * width / 2))
    ring = ring + [(f - 0.025, s) for f, s in reversed(ring)]
    part.loft([[Vector((f + tilt, s, z)) for f, s in ring]
               for z, tilt in ((c.z - height / 2, 0.0), (c.z + height / 2, 0.03))], mat)


def build_masts():
    part = Part()
    # 前主桅（略向後傾的四面錐）
    fm = part.prism((0.80, 1.45, 1.53, 0.25, 0.22), (0.80, 1.08, 2.36, 0.10, 0.09), "HullGrey")
    for side in ("port", "stbd"):
        part.panel(fm[side], 0.35, 0.65, 0.12, 0.42, "UpperGrey")
    part.prism((0.70, 1.20, 2.35, 0.20, 0.20), (0.72, 1.18, 2.40, 0.22, 0.22), "UpperGrey")
    part.cyl((0.95, 0, 2.40), (0.95, 0, 2.50), 0.05, "UpperGrey")
    curved_antenna(part, (0.99, 0, 2.59), 0.52, 0.17, "MarkWhite")
    part.prism((0.70, 0.80, 2.40, 0.035, 0.035), (0.66, 0.70, 2.88, 0.018, 0.018), "HullGrey")
    part.box((0.70, 0, 2.70), (0.025, 0.62, 0.02), "UpperGrey")
    for s in (-0.29, 0.29):
        part.cyl((0.70, s, 2.66), (0.70, s, 2.82), 0.014, "MarkWhite", n=10)
    part.cyl((0.68, 0, 2.88), (0.66, 0, 3.12), 0.008, "UpperGrey", n=8)
    part.ball((0.68, 0, 2.90), 0.04, "MarkWhite", n=16, m=8)
    # 前桅中段平面搜索雷達
    part.box((1.32, 0, 2.02), (0.22, 0.12, 0.03), "UpperGrey")
    part.cyl((1.36, 0, 2.03), (1.36, 0, 2.08), 0.025, "UpperGrey", n=12)
    part.box((1.36, 0, 2.10), (0.05, 0.36, 0.045), "MarkWhite")
    # 艦橋頂射控雷達
    part.cyl((1.85, 0, 1.53), (1.85, 0, 1.65), 0.075, "UpperGrey", r1=0.055)
    part.box((1.85, 0, 1.70), (0.12, 0.17, 0.12), "UpperGrey")
    part.cyl((1.90, 0, 1.72), (1.98, 0, 1.735), 0.05, "MarkWhite", r1=0.115)
    # 白色球型雷達罩
    for s in (-0.42, 0.42):
        part.cyl((0.46, s, 1.19), (0.46, s, 1.31), 0.06, "UpperGrey")
        part.ball((0.46, s, 1.41), 0.13, "MarkWhite")
    # 後主桅
    am = part.prism((-1.52, -1.17, 1.19, 0.22, 0.20), (-1.50, -1.32, 1.98, 0.09, 0.08), "HullGrey")
    for side in ("port", "stbd"):
        part.panel(am[side], 0.35, 0.65, 0.14, 0.45, "UpperGrey")
    part.prism((-1.58, -1.22, 1.97, 0.16, 0.16), (-1.56, -1.24, 2.02, 0.18, 0.18), "UpperGrey")
    part.cyl((-1.40, 0, 2.02), (-1.40, 0, 2.12), 0.05, "UpperGrey")
    curved_antenna(part, (-1.36, 0, 2.25), 0.74, 0.24, "UpperGrey", depth=0.09)
    part.box((-1.26, 0, 2.18), (0.24, 0.035, 0.03), "UpperGrey")
    part.box((-1.14, 0, 2.22), (0.04, 0.12, 0.07), "MarkWhite")
    # 鞭狀天線
    for f, s in ((0.36, 0.2), (0.36, -0.2), (-1.24, 0.5), (-1.24, -0.5)):
        part.cyl((f, s, 1.19), (f - 0.06, s * 1.08, 1.95), 0.007, "UpperGrey", n=6)
    simple_group("MastsAndRadar", part)


def build_funnel():
    part = Part()
    body = part.prism((-2.16, -1.58, 1.19, 0.27, 0.25), (-2.20, -1.78, 1.66, 0.19, 0.17), "HullGrey")
    part.prism((-2.20, -1.78, 1.655, 0.195, 0.175), (-2.215, -1.81, 1.72, 0.18, 0.16), "DeckGrey")
    for side in ("port", "stbd"):
        part.panel(body[side], 0.2, 0.8, 0.28, 0.72, "UpperGrey")
        for i in range(4):
            part.panel(body[side], 0.24, 0.76, 0.34 + i * 0.09, 0.38 + i * 0.09, "WindowDark", off=0.017)
    # 向後傾斜的排氣口
    for s in (-0.085, 0.085):
        for f in (-1.92, -2.09):
            part.cyl((f, s, 1.70), (f - 0.045, s, 1.80), 0.056, "DeckGrey", n=18)
            part.cyl((f - 0.0445, s, 1.799), (f - 0.047, s, 1.805), 0.043, "WindowDark", n=18)
    simple_group("Funnel", part)


def build_gun():
    part = Part()
    f, z0 = 4.30, deck_edge(4.30)[1] + 0.02
    part.cyl((f, 0, z0), (f, 0, z0 + 0.05), 0.20, "UpperGrey", n=32)

    # 菱形切面砲塔：下寬上收、中段折線，艏向尖收
    def ring(front, shoulder, rear, w_front, w_mid, w_rear, z):
        return [Vector((f + a, s, z0 + z)) for a, s in
                ((front, w_front), (shoulder, w_mid), (rear, w_rear),
                 (rear, -w_rear), (shoulder, -w_mid), (front, -w_front))]
    part.loft([ring(0.20, 0.00, -0.22, 0.07, 0.17, 0.11, 0.05),
               ring(0.31, 0.00, -0.28, 0.05, 0.225, 0.13, 0.15),
               ring(0.10, -0.05, -0.21, 0.045, 0.11, 0.07, 0.36)], "HullGrey")
    el = math.radians(7)
    d = Vector((math.cos(el), 0, math.sin(el)))
    p = Vector((f + 0.16, 0, z0 + 0.215))
    part.cyl(p, p + d * 0.22, 0.042, "UpperGrey", r1=0.032)
    part.cyl(p + d * 0.2, p + d * 0.80, 0.020, "UpperGrey", r1=0.016)
    part.cyl(p + d * 0.76, p + d * 0.84, 0.026, "DeckGrey")
    part.box((f - 0.13, 0, z0 + 0.365), (0.08, 0.07, 0.03), "UpperGrey")
    simple_group("MainGun", part)


def build_missiles():
    # 防空：海欉樹示意（四聯裝軌式發射架）
    sam = Part()
    f, z0 = 3.02, 0.94
    sam.cyl((f, 0, z0), (f, 0, z0 + 0.07), 0.15, "UpperGrey", n=28)
    sam.prism((f - 0.12, f + 0.12, z0 + 0.07, 0.10, 0.08), (f - 0.10, f + 0.06, z0 + 0.30, 0.07, 0.06),
              "HullGrey")
    sam.cyl((f, -0.17, z0 + 0.24), (f, 0.17, z0 + 0.24), 0.03, "UpperGrey")
    el = math.radians(14)
    d, up = Vector((math.cos(el), 0, math.sin(el))), Vector((-math.sin(el), 0, math.cos(el)))
    for s in (-0.17, 0.17):
        c = Vector((f, s, z0 + 0.25))
        sam.box(c, (0.36, 0.028, 0.05), "UpperGrey", pitch=el)
        for k in (-1, 1):
            m = c + up * (0.055 * k)
            sam.cyl(m - d * 0.27, m + d * 0.24, 0.022, "MarkWhite", n=14)
            sam.cyl(m + d * 0.24, m + d * 0.31, 0.022, "WindowDark", r1=0.006, n=14)
            for at, span in ((-0.23, 0.12), (0.15, 0.085)):
                sam.box(m + d * at, (0.06, span, 0.006), "UpperGrey", pitch=el)
                sam.box(m + d * at, (0.06, 0.006, span * 0.8), "UpperGrey", pitch=el)

    # 反艦：雄風箱示意（兩組四聯裝，交錯朝左右舷斜置）
    def ssm(fc, sgn):
        p = Part()
        el = math.radians(17) * sgn
        out, upv = Vector((0, math.cos(el), math.sin(el))) * sgn, Vector((0, -math.sin(el), math.cos(el)))
        c = Vector((fc, 0, 0.90))
        for i in (-1, 1):
            for k in (-1, 1):
                b = c + Vector((i * 0.105, 0, 0)) + upv * (k * 0.095)
                p.box(b, (0.19, 0.98, 0.17), "UpperGrey", pitch=el, axis="f")
                p.box(b + out * 0.492, (0.15, 0.02, 0.13), "MarkWhite", pitch=el, axis="f")
                p.box(b - out * 0.492, (0.15, 0.02, 0.13), "DeckGrey", pitch=el, axis="f")
        for a in (-0.3, 0.3):
            p.box(c + out * a, (0.44, 0.035, 0.40), "HullGrey", pitch=el, axis="f")
            foot = c + out * a - upv * 0.19
            p.box((fc, foot.y, (foot.z + 0.645) / 2), (0.36, 0.05, foot.z - 0.645 + 0.04), "HullGrey")
        return p

    parts = {"SAM": sam, "SSM_Port": ssm(-0.18, 1), "SSM_Stbd": ssm(-0.72, -1)}
    centers = {k: p.bounds_center() for k, p in parts.items()}
    origin = sum(centers.values(), Vector()) / 3
    root = make_root("MissileSystems", origin)
    for k, p in parts.items():
        p.build(f"MissileSystems_{k}", root, centers[k])


def build_hangar():
    part = Part()
    body = part.prism((-3.72, -2.29, 0.62, 0.56, 0.56), (-3.66, -2.29, 1.34, 0.49, 0.49), "HullGrey")
    part.prism((-3.62, -2.31, 1.33, 0.47, 0.47), (-3.62, -2.31, 1.355, 0.47, 0.47), "DeckGrey")
    # 兩側結構
    for sgn in (1, -1):
        side = part.prism((-3.60, -2.29, 0.62, 0.115, 0.115), (-3.50, -2.29, 1.14, 0.06, 0.06),
                          "HullGrey", s=sgn * 0.585)
        face = side["port" if sgn > 0 else "stbd"]
        part.panel(face, 0.15, 0.24, 0.12, 0.72, "UpperGrey")
        part.panel(face, 0.45, 0.80, 0.35, 0.75, "UpperGrey")
    # 機庫捲門
    aft = body["aft"]
    part.panel(aft, 0.15, 0.85, 0.02, 0.84, "UpperGrey", off=0.012)
    part.panel(aft, 0.18, 0.82, 0.02, 0.80, "WindowDark", off=0.02)
    for i in range(9):
        v = 0.09 + i * 0.08
        part.panel(aft, 0.19, 0.81, v, v + 0.012, "DeckGrey", off=0.028)
    # 門楣燈條與飛行管制室
    part.panel(aft, 0.3, 0.7, 0.88, 0.92, "MarkWhite", off=0.02)
    cab = part.prism((-3.64, -3.36, 1.35, 0.13, 0.13), (-3.60, -3.38, 1.50, 0.10, 0.10), "HullGrey", s=-0.28)
    part.panel(cab["aft"], 0.1, 0.9, 0.4, 0.8, "WindowDark")
    simple_group("HangarAndHelideck", part)


def build_ciws():
    part = Part()
    f, z0 = -2.80, 1.355
    part.prism((f - 0.18, f + 0.18, z0, 0.18, 0.18), (f - 0.15, f + 0.15, z0 + 0.07, 0.15, 0.15), "UpperGrey")
    part.cyl((f, 0, z0 + 0.07), (f, 0, z0 + 0.11), 0.12, "DeckGrey", n=28)
    for s in (-0.10, 0.10):  # 砲座叉臂
        part.prism((f - 0.07, f + 0.08, z0 + 0.10, 0.018, 0.018), (f - 0.04, f + 0.05, z0 + 0.32, 0.018, 0.018),
                   "MarkWhite", s=s)
    part.box((f - 0.01, 0, z0 + 0.20), (0.24, 0.15, 0.13), "UpperGrey")
    el = math.radians(8)
    d = Vector((-math.cos(el), 0, math.sin(el)))  # 朝艦艉
    p = Vector((f - 0.10, 0, z0 + 0.20))
    part.cyl(p, p + d * 0.10, 0.042, "DeckGrey")
    for i in range(6):
        a = i * math.pi / 3
        o = Vector((0, math.cos(a) * 0.022, math.sin(a) * 0.022))
        part.cyl(p + o, p + o + d * 0.30, 0.008, "WindowDark", n=8)
    part.cyl(p + d * 0.24, p + d * 0.255, 0.034, "DeckGrey")
    # 白色圓筒雷達罩＋半球頂
    part.cyl((f, 0, z0 + 0.27), (f, 0, z0 + 0.48), 0.095, "MarkWhite", n=32)
    part.ball((f, 0, z0 + 0.48), 0.095, "MarkWhite", n=32, m=10, zmin=0.0)
    simple_group("CIWS", part)


def glb_root_names(path):
    with open(path, "rb") as fh:
        fh.read(12)
        length, _ = struct.unpack("<II", fh.read(8))
        doc = json.loads(fh.read(length))
    return [doc["nodes"][i]["name"] for i in doc["scenes"][doc.get("scene", 0)]["nodes"]]


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    make_materials()
    for build in (build_hull, build_deck, build_superstructure, build_masts, build_funnel,
                  build_gun, build_missiles, build_hangar, build_ciws):
        build()
    os.makedirs(os.path.dirname(OUT_PATH), exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=OUT_PATH, export_format="GLB",
                              export_yup=True, export_apply=True)
    names = glb_root_names(OUT_PATH)  # 從實際匯出的檔案讀回
    if sorted(names) != sorted(EXPECTED):
        raise RuntimeError(f"頂級節點不符：{names}")
    print(f"EXPORTED_GLB={OUT_PATH} ({os.path.getsize(OUT_PATH)} bytes)")
    print(f"TOP_LEVEL_NODES({len(names)})={sorted(names, key=EXPECTED.index)}")
    print(f"BLENDER_VERSION={bpy.app.version_string}")


# Blender 背景模式遇到例外仍可能回傳 0，需明確以非零碼結束
try:
    main()
except Exception:
    traceback.print_exc()
    sys.exit(1)
