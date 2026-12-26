"""康定級飛彈巡防艦 V3.3（25 部件解剖圖，21 項裝備可二次拆解）。外觀示意，非精確 CAD。

裝備位置依 POSITIONS.md；標「未查證」者為示意。

建模座標 (f, s, z)：f = 艦艏方向、s = 左舷方向、z = 向上，水線 z=0。
轉換為 Blender (x, y, z) = (s, -f, z)，匯出 Y-up 後艦艏朝 three.js +Z、左舷朝 +X。
UV 以組合態絕對座標做 box projection（1 UV = 1.6 單位），鋼板焊縫可跨部件連續。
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

OUT_PATH = "/workspace/public/kangding_v2.glb"
EXPECTED = [
    "Hull", "SonarAndUnderhull", "PropulsionAndRudders", "MainDeck",
    "BridgeAndSuperstructure", "ForeMastAndRadars", "AftMastAndSearchRadar", "Funnel",
    "MainGun76mm", "AirDefenseLauncher", "AntiShipMissiles", "Bofors40mmGuns",
    "CIWSPhalanx", "TorpedoTubes", "DecoyLaunchers", "RHIBBoats",
    "HangarAndHelideck", "HelicopterS70C",
    "DieselEnginesCODAD", "TowedArraySonar", "BowSonarDome", "FireControlAndEO", "EWSysAndSatcom",
    "HuaYangVLS", "AftMastArtisan",
]
# 可二次拆解的子節點：{父節點: [子節點後綴]}；完整節點名（供動畫旋轉的樞紐）列在 EXPECTED_PIVOTS
EXPECTED_SUB = {
    "MainGun76mm": ["Shield", "Barrel", "Cradle", "Trunnion", "Ring", "Magazine", "Hoist"],
    "CIWSPhalanx": ["Radome", "SearchAntenna", "Tracker", "Gun", "Drum", "Base"],
    "HelicopterS70C": ["MainRotor", "TailRotor", "Skids", "Fuselage", "Door"],
    "DieselEnginesCODAD": ["Engine1Crankcase", "Engine1BankPort", "Engine1BankStbd", "Engine1Exhaust", "Engine1Turbo",
                           "Engine1Intercooler", "Engine1Coupling", "Engine2", "Engine3", "Engine4", "GearboxAndShaft"],
    "PropulsionAndRudders": ["ShaftPort", "RudderPort", "ShaftStbd", "RudderStbd"],
    "SonarAndUnderhull": ["Keel", "BilgeKeels", "Fins", "ShaftStruts"],
    "BowSonarDome": ["FrontDome", "RearBody", "Array", "Strut"],
    "TowedArraySonar": ["Drum", "Base", "Motor", "Winder", "SternDoor"],
    "ForeMastAndRadars": ["Mast", "NavRadar"],
    "AftMastAndSearchRadar": ["Mast", "TopMast", "SideAntennas"],
    "AftMastArtisan": ["Mast", "TopMast", "SideAntennas"],
    "FireControlAndEO": ["Fore", "Aft"],
    "FireControlAndEO_Fore": ["CastorBase", "CastorDish", "EoTracker"],
    "FireControlAndEO_Aft": ["CastorBase", "CastorDish"],
    "Funnel": ["Fore", "Aft"],
    "Funnel_Fore": ["Shell", "Suppressor", "Uptakes"],
    "Funnel_Aft": ["Shell", "Uptakes"],
    "EWSysAndSatcom": ["Port", "Stbd", "Satcom"],
    "EWSysAndSatcom_Satcom": ["Radome", "Pedestal"],
    "HangarAndHelideck": ["body", "NavRadar"],
    "AirDefenseLauncher": ["Ring", "Cabin", "Arms", "MissilesPort", "MissilesStbd"],
    "HuaYangVLS": ["Hatches", "Frame", "Plenum", "Cells"],
}
for _pair, _subs in {
    "AntiShipMissiles": ["Cover", "Missile", "Box", "Saddle"],
    "Bofors40mmGuns": ["Shield", "Barrel", "Body", "Magazine", "Mount"],
    "TorpedoTubes": ["TubeOuter", "TubeInner", "TubeTop", "Mount"],
    "DecoyLaunchers": ["Boxes", "Trunnion", "Turntable"],
    "EWSysAndSatcom": ["Jammer", "EsmAntenna"],
    "RHIBBoats": ["Hull", "Tubes", "Console", "Outboard", "Davit"],
}.items():
    EXPECTED_SUB.update({f"{_pair}_{_side}": _subs for _side in ("Port", "Stbd")})
EXPECTED_PIVOTS = {
    "PropulsionAndRudders": ["Prop_Port", "Prop_Stbd"],
    "ForeMastAndRadars": ["ForeMast_DRBV26D_Dish"],
    "AftMastAndSearchRadar": ["AftMast_TritonG_Dish"],
    "AftMastArtisan": ["AftMast_Artisan_Dish"],
}
UV_SCALE = 1 / 1.6
# 名稱: (hex, roughness, metallic, emission)
PALETTE = {
    "HullGrey": ("#8b98a3", 0.58, 0.0, 0),
    "UpperGrey": ("#7b8994", 0.58, 0.0, 0),
    "DeckGrey": ("#434b52", 0.92, 0.0, 0),
    "AntifoulRed": ("#7d2f29", 0.7, 0.0, 0),
    "BootBlack": ("#15191c", 0.6, 0.0, 0),
    "MarkWhite": ("#eef1f2", 0.6, 0.0, 0),
    "MarkYellow": ("#e0b02c", 0.6, 0.0, 0),
    "RadomeWhite": ("#e9ecec", 0.3, 0.0, 0),
    "Glass": ("#0a141c", 0.06, 0.0, 0),
    "Recess": ("#20272d", 0.8, 0.0, 0),
    "GunMetal": ("#4b5258", 0.34, 0.85, 0),
    "Bronze": ("#c08a3e", 0.24, 1.0, 0),
    "Rubber": ("#2b3034", 0.75, 0.0, 0),
    "HeliNavy": ("#3a4f66", 0.42, 0.0, 0),
    "EngineBlue": ("#234a78", 0.42, 0.1, 0),
    "EngineMetal": ("#a3abb1", 0.36, 0.7, 0),
    "SignalOrange": ("#d9581c", 0.55, 0.0, 0),
    "LampGreen": ("#3fe08a", 0.4, 0.0, 1.6),
    "LampAmber": ("#ffb43a", 0.4, 0.0, 1.6),
}
MATS = {}


def srgb_to_linear(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def make_materials():
    for name, (hex_color, rough, metal, glow) in PALETTE.items():
        rgb = [srgb_to_linear(int(hex_color[i:i + 2], 16) / 255) for i in (1, 3, 5)]
        mat = bpy.data.materials.new(name)
        mat.use_nodes = True
        bsdf = mat.node_tree.nodes["Principled BSDF"]
        bsdf.inputs["Base Color"].default_value = (*rgb, 1.0)
        bsdf.inputs["Metallic"].default_value = metal
        bsdf.inputs["Roughness"].default_value = rough
        if glow:
            bsdf.inputs["Emission Color"].default_value = (*rgb, 1.0)
            bsdf.inputs["Emission Strength"].default_value = glow
        MATS[name] = mat


def lerp(a, b, t):
    return a + (b - a) * t


def smooth(t):
    t = max(0.0, min(1.0, t))
    return t * t * (3 - 2 * t)


class Part:
    """收集多個封閉幾何體，最後輸出為單一具名 Mesh。"""

    def __init__(self):
        self.verts, self.faces, self.mats = [], [], []

    def solid(self, pts, faces, mat, bevel=0.0):
        if bevel:
            pts, faces = self._bevelled(pts, faces, bevel)
        base = len(self.verts)
        self.verts += [Vector(p) for p in pts]
        for i, f in enumerate(faces):
            self.faces.append([base + v for v in f])
            self.mats.append(mat[i] if isinstance(mat, list) else mat)

    @staticmethod
    def _bevelled(pts, faces, width):
        """邊緣倒角：讓硬邊能抓到高光，不像純幾何積木。"""
        bm = bmesh.new()
        vs = [bm.verts.new(p) for p in pts]
        for f in faces:
            bm.faces.new([vs[i] for i in f])
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=width, offset_type="OFFSET",
                        segments=1, profile=0.5, affect="EDGES", clamp_overlap=True)
        bm.verts.index_update()
        out = [v.co.copy() for v in bm.verts], [[v.index for v in f.verts] for f in bm.faces]
        bm.free()
        return out

    def loft(self, rings, mat, bevel=0.0):
        """rings：等點數的封閉環；兩端封口。"""
        n = len(rings[0])
        pts = [p for r in rings for p in r]
        faces = [[k * n + i, k * n + (i + 1) % n, (k + 1) * n + (i + 1) % n, (k + 1) * n + i]
                 for k in range(len(rings) - 1) for i in range(n)]
        faces += [list(range(n)), list(range(len(pts) - n, len(pts)))]
        self.solid(pts, faces, mat, bevel)

    def prism(self, bottom, top, mat, s=0.0, bevel=0.008):
        """斜面梯形體。bottom/top = (f_aft, f_fwd, z, half_aft, half_fwd)，回傳四個側面 quad。"""
        def ring(d):
            fa, ff, z, wa, wf = d
            return [Vector(p) for p in
                    ((fa, s - wa, z), (ff, s - wf, z), (ff, s + wf, z), (fa, s + wa, z))]
        b, t = ring(bottom), ring(top)
        self.loft([b, t], mat, bevel)
        c = sum(b + t, Vector()) / 8
        quads = {"stbd": (0, 1), "fwd": (1, 2), "port": (2, 3), "aft": (3, 0)}
        return {k: (b[i], b[j], t[j], t[i], c) for k, (i, j) in quads.items()}

    def panel(self, quad, u0, u1, v0, v1, mat, off=0.012, bevel=0.0):
        """貼附在 quad 上、略為凸出的薄板（避免 z-fighting）。"""
        a, b, c, d, center = quad
        nrm = (b - a).cross(d - a).normalized()
        if nrm.dot((a + b + c + d) / 4 - center) < 0:
            nrm = -nrm
        pts = [lerp(lerp(a, b, u), lerp(d, c, u), v)
               for u, v in ((u0, v0), (u1, v0), (u1, v1), (u0, v1))]
        self.loft([[p - nrm * 0.01 for p in pts], [p + nrm * off for p in pts]], mat, bevel)

    def louver(self, quad, u0, u1, v0, v1, n, off=0.012):
        """百葉通風口：深色底框＋n 片葉片。"""
        self.panel(quad, u0, u1, v0, v1, "UpperGrey", off=off, bevel=0.003)
        du, dv = (u1 - u0) * 0.07, (v1 - v0) * 0.08
        self.panel(quad, u0 + du, u1 - du, v0 + dv, v1 - dv, "Recess", off=off + 0.003)
        h = (v1 - v0 - 2 * dv) / n
        for i in range(n):
            v = v0 + dv + i * h
            self.panel(quad, u0 + du, u1 - du, v + h * 0.1, v + h * 0.55, "UpperGrey", off=off + 0.012)

    def door(self, quad, u0, u1, v0, v1):
        """水密門：同色系薄門框、細門縫、門板與把手。"""
        self.panel(quad, u0, u1, v0, v1, "HullGrey", off=0.007, bevel=0.002)
        for inset, mat, off in ((0.055, "Recess", 0.009), (0.085, "UpperGrey", 0.014)):
            du, dv = (u1 - u0) * inset, (v1 - v0) * inset * 0.4
            self.panel(quad, u0 + du, u1 - du, v0 + dv, v1 - dv, mat, off=off)
        um, vm = lerp(u0, u1, 0.72), lerp(v0, v1, 0.5)
        self.panel(quad, um, um + (u1 - u0) * 0.1, vm - (v1 - v0) * 0.1, vm + (v1 - v0) * 0.1,
                   "GunMetal", off=0.022)

    def box(self, center, size, mat, pitch=0.0, axis="s", yaw=0.0, bevel=None):
        """size = (f, s, z) 全長；pitch 為繞 s 軸（艏向上仰）或 f 軸（側向上仰）的角度。"""
        c, (lf, ls, lz) = Vector(center), size
        ca, sa = math.cos(pitch), math.sin(pitch)
        if axis == "s":
            ef, es, ez = Vector((ca, 0, sa)), Vector((0, 1, 0)), Vector((-sa, 0, ca))
        else:
            ef, es, ez = Vector((1, 0, 0)), Vector((0, ca, sa)), Vector((0, -sa, ca))
        if yaw:
            cy, sy = math.cos(yaw), math.sin(yaw)
            ef, es, ez = [Vector((v.x * cy - v.y * sy, v.x * sy + v.y * cy, v.z)) for v in (ef, es, ez)]
        rings = [[c + ef * (i * lf / 2) + es * (j * ls / 2) + ez * (k * lz / 2)
                  for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for k in (-1, 1)]
        if bevel is None:
            bevel = min(size) * 0.12 if min(size) >= 0.03 else 0.0
        self.loft(rings, mat, bevel)

    def cyl(self, p0, p1, r0, mat, r1=None, n=20):
        p0, p1 = Vector(p0), Vector(p1)
        r1 = r0 if r1 is None else r1
        self.revolve(p0, p1 - p0, [(0, r0), (1, r1)], mat, n)

    def revolve(self, p0, axis, profile, mat, n=24):
        """沿 axis 的旋轉體；profile = [(軸向比例, 半徑)]。"""
        p0, axis = Vector(p0), Vector(axis)
        d = axis.normalized()
        u = d.cross(Vector((0, 0, 1)) if abs(d.z) < 0.9 else Vector((1, 0, 0))).normalized()
        w = d.cross(u)
        angs = [2 * math.pi * i / n for i in range(n)]
        self.loft([[p0 + axis * t + (u * math.cos(a) + w * math.sin(a)) * r for a in angs]
                   for t, r in profile], mat)

    def wire(self, pts, r, mat, n=6):
        for a, b in zip(pts, pts[1:]):
            self.cyl(a, b, r, mat, n=n)

    def ball(self, center, r, mat, n=24, m=12, zmin=-0.97, scale=(1, 1, 1)):
        c = Vector(center)
        a0 = math.asin(zmin)
        rings = []
        for k in range(m + 1):
            a = lerp(a0, math.radians(86), k / m)
            rings.append([c + Vector((math.cos(a) * math.cos(b) * scale[0],
                                      math.cos(a) * math.sin(b) * scale[1],
                                      math.sin(a) * scale[2])) * r
                          for b in (2 * math.pi * i / n for i in range(n))])
        self.loft(rings, mat)

    def rail(self, pts, h=0.1, step=0.16):
        """甲板欄杆：立柱＋上中兩道鋼索。"""
        up = Vector((0, 0, 1))
        for a, b in zip(pts, pts[1:]):
            a, b = Vector(a), Vector(b)
            k = max(1, round((b - a).length / step))
            for i in range(k + 1):
                p = lerp(a, b, i / k)
                self.cyl(p, p + up * h, 0.0042, "UpperGrey", n=5)
            for v in (0.55, 1.0):
                self.cyl(a + up * h * v, b + up * h * v, 0.003, "UpperGrey", n=5)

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
        uv = bm.loops.layers.uv.new("UVMap")
        for face in bm.faces:
            nx, ny, nz = (abs(c) for c in face.normal)  # Blender 軸：x=s、y=-f、z=z
            for loop in face.loops:
                src = self.verts[loop.vert.index]
                if nz >= nx and nz >= ny:
                    st = (src.x, src.y)
                elif nx >= ny:
                    st = (src.x, src.z)
                else:
                    st = (src.y, src.z)
                loop[uv].uv = (st[0] * UV_SCALE, st[1] * UV_SCALE)
        bm.to_mesh(mesh)
        bm.free()
        mesh.shade_smooth()
        mesh.set_sharp_from_angle(angle=math.radians(28))
        obj = bpy.data.objects.new(name, mesh)
        bpy.context.scene.collection.objects.link(obj)
        obj.parent = parent
        obj.location = conv(origin) - world_location(parent)
        return obj


def world_location(obj):
    """節點只有平移，世界位置即各層 location 相加。"""
    loc = Vector()
    while obj:
        loc += obj.location
        obj = obj.parent
    return loc


def make_root(name, origin, parent=None):
    root = bpy.data.objects.new(name, None)
    bpy.context.scene.collection.objects.link(root)
    root.parent = parent
    root.location = Vector((origin.y, -origin.x, origin.z)) - world_location(parent)
    return root


def split_group(name, parts, parent=None):
    """Empty 下掛多個可獨立操控的子節點 {name}_{後綴}。"""
    whole = Part()
    whole.verts = [v for p in parts.values() for v in p.verts]
    root = make_root(name, whole.bounds_center(), parent)
    for k, p in parts.items():
        p.build(f"{name}_{k}", root, p.bounds_center())
    return root


def simple_group(name, part):
    c = part.bounds_center()
    part.build(f"{name}_body", make_root(name, c), c)


def nested_group(name, groups):
    """頂級 Empty 下掛多個可分別位移的組 {name}_{組}，各自再掛可拆解的子節點。"""
    whole = Part()
    whole.verts = [v for parts in groups.values() for p in parts.values() for v in p.verts]
    root = make_root(name, whole.bounds_center())
    for k, parts in groups.items():
        split_group(f"{name}_{k}", parts, root)


def paired_group(name, make):
    """左右成對部件：_Port／_Stbd 兩組。make 回傳 {後綴: Part}。"""
    nested_group(name, {"Port": make(1), "Stbd": make(-1)})


# ---------------------------------------------------------------- 船殼線型
STATIONS = 120
POCKET_S = 0.34           # 舷側凹艙內壁位置
RHIB_K = (52, 62)         # 小艇凹艙站位（每站 0.1）


def sheer(t):
    return 0.62 + 0.30 * max(0.0, (t - 0.55) / 0.45) ** 2


def breadth(t, power, stern):
    if t < 0.2:
        return lerp(stern, 1.0, math.sin(t / 0.2 * math.pi / 2))
    if t < 0.5:
        return 1.0
    return 1.0 - ((t - 0.5) / 0.5) ** power


# (艉 f, 艏 f, 最大半寬, 艏部收斂指數, 艉部寬度比, z；None = 舷弧)
LEVELS = [
    (-5.55, 4.72, 0.10, 1.4, 0.60, -0.50),
    (-5.62, 4.92, 0.42, 1.5, 0.66, -0.455),
    (-5.72, 5.12, 0.62, 1.55, 0.74, -0.34),
    (-5.82, 5.28, 0.70, 1.62, 0.80, -0.18),
    (-5.88, 5.42, 0.74, 1.7, 0.84, 0.0),
    (-5.90, 5.47, 0.75, 1.75, 0.85, 0.05),
    (-5.96, 5.80, 0.80, 2.0, 0.90, 0.38),
    (-6.00, 6.02, 0.73, 2.2, 0.90, None),
]
KNUCKLE, TOP = 6, 7


def hull_point(level, t):
    fa, ff, b, p, stern, z = LEVELS[level]
    f = lerp(fa, ff, t)
    if z is None:
        z = sheer(t)
    elif z < 0:  # 艉部船底上收，讓出螺旋槳空間
        z *= 1 - 0.55 * smooth((-2.4 - f) / 3.2)
    return Vector((f, max(0.008, b * breadth(t, p, stern)), z))


def side_surf(t, v, off=0.0, sgn=1):
    """上舷列板（折角線～舷緣）上的點；v=0 折角、v=1 舷緣。"""
    p = lerp(hull_point(KNUCKLE, t), hull_point(TOP, t), v)
    return Vector((p.x, sgn * (p.y + off), p.z))


def deck_edge(f):
    p = hull_point(TOP, (f + 6) / 12.02)
    return p.y, p.z


V_LO, V_HI = 0.09, 0.91
ROWS = [lambda t, i=i: hull_point(i, t) for i in range(KNUCKLE + 1)] + [
    lambda t: side_surf(t, V_LO), lambda t: side_surf(t, V_HI), lambda t: hull_point(TOP, t)]
ROW_MATS = ["AntifoulRed"] * 4 + ["BootBlack"] + ["HullGrey"] * 4


def build_hull():
    part = Part()
    n, r = STATIONS, len(ROWS)
    m = r * 2
    pts = []
    for k in range(n + 1):
        side = [row(k / n) for row in ROWS]
        pts += side + [Vector((p.x, -p.y, p.z)) for p in reversed(side)]
    ring_mats = ROW_MATS + ["UpperGrey"] + ROW_MATS[::-1] + ["AntifoulRed"]
    faces, mats = [], []

    def add(face, mat):
        faces.append(face)
        mats.append(mat)

    lo, hi = KNUCKLE + 1, KNUCKLE + 2
    open_strip = {lo: 1, m - 1 - hi: -1}  # 環上屬於「可開口列板」的索引 → 舷別
    pockets = (RHIB_K,)
    for k in range(n):
        for i in range(m):
            if i in open_strip and any(a <= k < b for a, b in pockets):
                continue
            add([k * m + i, k * m + (i + 1) % m, (k + 1) * m + (i + 1) % m, (k + 1) * m + i], ring_mats[i])
    for k in (0, n):
        for i in range(r - 1):
            add([k * m + i, k * m + i + 1, k * m + m - 2 - i, k * m + m - 1 - i], ROW_MATS[i])
    # 真實內凹艙：與開口邊緣共用頂點，維持封閉流形
    for a, b in pockets:
        for sgn in (1, -1):
            il, ih = (lo, hi) if sgn > 0 else (m - 1 - lo, m - 1 - hi)
            base = len(pts)
            for k in range(a, b + 1):
                for i in (il, ih):
                    p = pts[k * m + i]
                    pts.append(Vector((p.x, sgn * POCKET_S, p.z)))
            for j, k in enumerate(range(a, b)):
                q, w = base + j * 2, base + (j + 1) * 2
                add([k * m + il, (k + 1) * m + il, w, q], "UpperGrey")
                add([k * m + ih, (k + 1) * m + ih, w + 1, q + 1], "UpperGrey")
                add([q, w, w + 1, q + 1], "Recess")
            e = base + (b - a) * 2
            add([a * m + il, a * m + ih, base + 1, base], "UpperGrey")
            add([b * m + il, b * m + ih, e + 1, e], "UpperGrey")
    part.solid(pts, faces, mats)

    def patch(sgn, t0, t1, v0, v1, mat, off=0.008, seg=1):
        for i in range(seg):
            a, b = lerp(t0, t1, i / seg), lerp(t0, t1, (i + 1) / seg)
            cs = ((a, v0), (b, v0), (b, v1), (a, v1))
            part.loft([[side_surf(t, v, o, sgn) for t, v in cs] for o in (-0.01, off)], mat)

    for sgn in (1, -1):
        # 防撞護舷：沿折角線全長
        rub = []
        for k in range(2, n - 1, 2):
            p = hull_point(KNUCKLE, k / n)
            rub.append([Vector((p.x, sgn * (p.y + ds), p.z + dz)) for ds, dz in
                        ((-0.012, -0.018), (0.016, -0.010), (0.016, 0.010), (-0.012, 0.016))])
        part.loft(rub, "UpperGrey")
        # 凹艙門框與滑開的艙門
        for a, b in pockets:
            t0, t1, w = a / n, b / n, 0.0014
            seg = b - a
            patch(sgn, t0 - w, t1 + w, V_LO - 0.06, V_LO, "UpperGrey", 0.012, seg)
            patch(sgn, t0 - w, t1 + w, V_HI, V_HI + 0.06, "UpperGrey", 0.012, seg)
            patch(sgn, t0 - w, t0, V_LO, V_HI, "UpperGrey", 0.012)
            patch(sgn, t1, t1 + w, V_LO, V_HI, "UpperGrey", 0.012)
        # 舷窗與排水口
        for t in (0.60, 0.625, 0.65, 0.675):
            c = side_surf(t, 0.55, 0.0, sgn)
            part.cyl(c - Vector((0, sgn * 0.01, 0)), c + Vector((0, sgn * 0.010, 0)), 0.024, "UpperGrey", n=16)
            part.cyl(c, c + Vector((0, sgn * 0.013, 0)), 0.016, "Glass", n=16)
        # 錨孔：凸緣、暗穴、錨身與錨爪
        t = 0.934
        patch(sgn, t - 0.0125, t + 0.0125, 0.22, 0.80, "UpperGrey", 0.010)
        patch(sgn, t - 0.0100, t + 0.0100, 0.28, 0.74, "Recess", 0.013)
        top, bot = side_surf(t, 0.72, 0.022, sgn), side_surf(t, 0.34, 0.026, sgn)
        part.cyl(top, bot, 0.011, "GunMetal", n=10)
        for d in (-1, 1):
            part.cyl(bot, side_surf(t + d * 0.0072, 0.52, 0.026, sgn), 0.012, "GunMetal", r1=0.004, n=8)
        hull_number(part, sgn)
        # 艉板繫泊開口
        for s0 in (0.24, 0.50):
            part.box((-5.975, sgn * s0, 0.50), (0.05, 0.16, 0.10), "UpperGrey")
            part.box((-5.985, sgn * s0, 0.50), (0.05, 0.13, 0.075), "Recess")
    simple_group("Hull", part)


def hull_number(part, sgn):
    """將加粗舷號 1202 逐頂點投影到艏部舷側。"""
    curve = bpy.data.curves.new("tmp_num", "FONT")
    curve.body = "1202"
    curve.resolution_u = 4
    curve.offset = 0.022
    curve.space_character = 1.08
    tmp = bpy.data.objects.new("tmp_num", curve)
    bpy.context.scene.collection.objects.link(tmp)
    mesh = tmp.to_mesh()
    xs = [v.co.x for v in mesh.vertices]
    ys = [v.co.y for v in mesh.vertices]
    w, h = max(xs) - min(xs), max(ys) - min(ys)
    length, t_mid = 0.80 / 12, 0.858
    for poly in mesh.polygons:
        ring = []
        for off in (0.0, 0.012):
            ring.append([side_surf(t_mid - sgn * ((mesh.vertices[i].co.x - min(xs)) / w - 0.5) * length,
                                   lerp(0.14, 0.86, (mesh.vertices[i].co.y - min(ys)) / h), off, sgn)
                         for i in poly.vertices])
        part.loft(ring, "MarkWhite")
    tmp.to_mesh_clear()
    bpy.data.objects.remove(tmp)
    bpy.data.curves.remove(curve)


# ---------------------------------------------------------------- 水下
SHAFT_S = 0.30
SHAFT_A, SHAFT_B = Vector((-2.95, 0, -0.44)), Vector((-4.92, 0, -0.50))


def build_underhull():
    keel, bilges, fins, struts = (Part() for _ in range(4))
    # 中央龍骨與艉鰭
    keel.prism((-3.4, 4.1, -0.555, 0.022, 0.022), (-3.4, 4.1, -0.485, 0.034, 0.034), "AntifoulRed")
    keel.prism((-4.55, -3.4, -0.50, 0.012, 0.022), (-4.95, -3.4, -0.30, 0.02, 0.034), "AntifoulRed")
    for sgn in (1, -1):
        # 舭龍骨
        def bilge(f, d):
            return Vector((f, sgn * (0.60 + d * 0.07), -0.36 - d * 0.075))
        bilges.loft([[bilge(f, 0), bilge(f, 1), bilge(f, 1) + Vector((0, 0, 0.012)), bilge(f, 0) + Vector((0, 0, 0.02))]
                   for f in (-1.9, -1.7, -0.1, 0.1)], "AntifoulRed")
        # 減搖鰭：轉軸座＋後掠翼面
        hub = Vector((0.75, sgn * 0.60, -0.33))
        out = Vector((0, sgn * math.cos(0.62), -math.sin(0.62)))
        fins.cyl(hub - out * 0.03, hub + out * 0.035, 0.07, "UpperGrey", n=20)

        def foil(d, f0, f1, th):
            up = Vector((0, sgn * math.sin(0.62), math.cos(0.62)))
            fs = [(f1, 0), (lerp(f1, f0, 0.3), th), (f0, 0.002), (lerp(f1, f0, 0.3), -th)]
            return [hub + out * d + Vector((f - hub.x, 0, 0)) + up * h for f, h in fs]
        fins.loft([foil(0.03, 0.58, 0.90, 0.022), foil(0.32, 0.56, 0.78, 0.012)], "AntifoulRed")
        # 雙軸 V 形支架與軸轂
        for f in (-3.95, -4.62):
            p = lerp(SHAFT_A, SHAFT_B, (f - SHAFT_A.x) / (SHAFT_B.x - SHAFT_A.x)) + Vector((0, sgn * SHAFT_S, 0))
            struts.cyl(p + Vector((0.06, 0, 0)), p - Vector((0.06, 0, 0)), 0.044, "UpperGrey", n=18)
            for ds in (-0.13, 0.13):
                q = p + Vector((0.02, ds * 1.2, 0.33))
                struts.loft([[c + Vector((x, y, 0)) for x, y in ((0.04, 0), (0, 0.011), (-0.045, 0), (0, -0.011))]
                           for c in (p, q)], "AntifoulRed")
    split_group("SonarAndUnderhull", {"Keel": keel, "BilgeKeels": bilges, "Fins": fins, "ShaftStruts": struts})


def build_bow_sonar():
    """TSM-2633 Spherion-10B 艦艏球型聲納罩。"""
    front, rear, array, strut = (Part() for _ in range(4))
    prof = [(0.0, 0.02), (0.04, 0.075), (0.12, 0.125), (0.26, 0.162), (0.42, 0.168),
            (0.60, 0.145), (0.78, 0.10), (0.92, 0.05), (1.0, 0.012)]
    p0, axis = Vector((5.16, 0, -0.56)), Vector((-1.15, 0, 0.02))
    cut = 0.40  # 透聲罩前段與罩體後段的分界
    rear.revolve((4.70, 0, -0.552), (-0.035, 0, 0.0006), [(0, 0.172), (1, 0.171)], "UpperGrey", n=36)

    def radius(t):
        for (t0, r0), (t1, r1) in zip(prof, prof[1:]):
            if t <= t1:
                return lerp(r0, r1, (t - t0) / (t1 - t0))
    # 前段：中空透聲罩（外壁 → 內壁）；後段：實心罩體，前端面為隔艙板
    outer = [q for q in prof if q[0] < cut] + [(cut, radius(cut))]
    front.revolve(p0, axis, outer + [(max(0.02, t - 0.006), max(0.006, r - 0.010)) for t, r in outer[::-1]], "Rubber", n=36)
    rear.revolve(p0, axis, [(cut + 0.002, radius(cut))] + [q for q in prof if q[0] > cut], "Rubber", n=36)
    bulkhead = p0 + axis * cut
    rear.revolve(bulkhead, axis * -0.006, [(0, 0.146), (1, 0.146)], "UpperGrey", n=36)
    for i in range(12):
        a = 2 * math.pi * i / 12
        q = bulkhead + Vector((0, math.cos(a), math.sin(a))) * 0.132
        rear.cyl(q, q - axis * 0.012, 0.007, "GunMetal", n=8)
    # 內部球型陣列（示意）：球體、環列換能器與安裝座
    c, ball = p0 + axis * 0.235, 0.108
    array.ball(c, ball, "GunMetal", n=28, m=14)
    array.cyl(c, p0 + axis * 0.385, 0.050, "EngineMetal", n=20)
    array.cyl(p0 + axis * 0.365, p0 + axis * 0.388, 0.085, "UpperGrey", n=24)
    for row in range(-3, 4):
        el = math.radians(row * 20)
        k = max(6, round(18 * math.cos(el)))
        for i in range(k):
            a = 2 * math.pi * i / k
            d = Vector((math.cos(el) * math.cos(a), math.cos(el) * math.sin(a), math.sin(el)))
            if d.x < -0.75:
                continue  # 讓出後方安裝座
            array.cyl(c + d * (ball - 0.004), c + d * (ball + 0.006), 0.013, "Bronze", n=10)
    # 聲納陣列窗：罩體前段外圍的透聲窗格
    n = 20
    for i in range(n):
        a0, a1 = (2 * math.pi * (i + k) / n for k in (0.12, 0.88))
        for t0, t1 in ((0.075, 0.15), (0.165, 0.26), (0.275, 0.375)):
            front.loft([[p0 + axis * t + Vector((0, math.cos(a), math.sin(a))) * (radius(t) + off)
                        for t, a in ((t0, a0), (t1, a0), (t1, a1), (t0, a1))] for off in (-0.006, 0.004)], "Glass")
    for t in (0.0675, 0.3825):
        front.revolve(p0 + axis * (t - 0.004), axis * 0.008, [(0, radius(t) + 0.005), (1, radius(t) + 0.005)],
                     "GunMetal", n=36)
    strut.prism((4.10, 4.95, -0.53, 0.05, 0.05), (4.05, 4.90, -0.42, 0.07, 0.05), "AntifoulRed")
    split_group("BowSonarDome", {"FrontDome": front, "RearBody": rear, "Array": array, "Strut": strut})


def build_diesels():
    """CODAD：4 具 12 缸 V 形柴油主機、2 具減速齒輪箱、雙軸；無燃氣渦輪。每舷前後兩機共用一具齒輪箱。"""
    parts = {}
    fine = ("Crankcase", "BankPort", "BankStbd", "Exhaust", "Turbo", "Intercooler", "Coupling")
    v = math.radians(28)  # V 形缸體半夾角
    for k, (fc, sgn) in enumerate(((-0.86, 1), (-0.86, -1), (-2.14, 1), (-2.14, -1)), 1):
        if k == 1:  # 1 號機細拆，其餘 3 部整件
            parts.update({f"Engine1{n}": Part() for n in fine})
            p, bank_l, bank_r, exhaust, turbo, cooler, coupling = (parts[f"Engine1{n}"] for n in fine)
        else:
            p = parts[f"Engine{k}"] = Part()
            bank_l = bank_r = exhaust = turbo = cooler = coupling = p
        s0 = sgn * 0.28
        free = 1 if fc > -1.5 else -1  # 自由端（增壓器側）背向齒輪箱

        def at(x, s, z):
            return Vector((fc + free * x, s0 + s, z))
        # 共用機座、油底殼與曲軸箱
        for ds in (-0.10, 0.10):
            p.box(at(0, ds, -0.318), (0.74, 0.045, 0.030), "GunMetal")
            for x in (-0.28, 0, 0.28):
                p.cyl(at(x, ds, -0.306), at(x, ds, -0.285), 0.017, "Rubber", n=10)
        p.prism((fc - 0.33, fc + 0.33, -0.29, 0.085, 0.085), (fc - 0.33, fc + 0.33, -0.22, 0.125, 0.125),
                "EngineMetal", s=s0)
        p.box(at(0, 0, -0.155), (0.68, 0.25, 0.14), "EngineBlue")
        for side in (1, -1):
            for i in range(6):  # 曲軸箱檢修蓋
                p.box(at(-0.275 + i * 0.11, side * 0.127, -0.16), (0.078, 0.010, 0.080), "EngineMetal")
            bank = bank_l if side > 0 else bank_r
            axis = Vector((0, side * math.sin(v), math.cos(v)))
            wide = Vector((0, side * math.cos(v), -math.sin(v)))
            root = at(0, side * 0.055, -0.10)
            # 單列缸體
            bank.loft([[root + axis * h + wide * w + Vector((x, 0, 0)) for x, w in
                     ((-0.33, -0.05), (0.33, -0.05), (0.33, 0.05), (-0.33, 0.05))] for h in (0, 0.155)],
                   "EngineBlue", bevel=0.006)
            for i in range(6):  # 單列 6 只汽缸蓋、搖臂蓋與噴油管
                c = root + axis * 0.170 + Vector((-0.275 + i * 0.11, 0, 0))
                bank.loft([[c + axis * h + wide * w + Vector((x, 0, 0)) for x, w in
                         ((-0.045, -0.052), (0.045, -0.052), (0.045, 0.052), (-0.045, 0.052))]
                        for h in (-0.018, 0.022)], "EngineMetal", bevel=0.005)
                bank.cyl(c + axis * 0.02, c + axis * 0.043, 0.030, "EngineBlue", n=14)
                bank.cyl(c + axis * 0.04, c + axis * 0.052, 0.012, "EngineMetal", n=8)
                bank.wire([c + wide * 0.05, c + wide * 0.068 - axis * 0.04, c + wide * 0.056 - axis * 0.10],
                       0.006, "EngineMetal")
                # 排氣歧管支管匯入 V 槽總管
                exhaust.cyl(c - wide * 0.045, at(0, side * 0.030, 0.115) + Vector((-0.275 + i * 0.11, 0, 0)), 0.013,
                      "Bronze", n=8)
            # 排氣總管、增壓空氣管
            exhaust.cyl(at(-0.33, side * 0.030, 0.125), at(0.36, side * 0.030, 0.125), 0.027, "GunMetal", n=14)
            pipe = root + wide * 0.072 + axis * 0.035
            bank.cyl(pipe - Vector((0.32, 0, 0)), pipe + Vector((0.32, 0, 0)), 0.018, "EngineMetal", n=12)
            # 渦輪增壓器：渦殼與進氣口
            t = at(0.375, side * 0.075, 0.125)
            turbo.revolve(t - Vector((0, side * 0.045, 0)), (0, side * 0.09, 0),
                      [(0, 0.045), (0.25, 0.066), (0.6, 0.066), (0.8, 0.042), (1, 0.040)], "EngineMetal", n=22)
            turbo.cyl(t + Vector((0, side * 0.045, 0)), t + Vector((0, side * 0.052, 0)), 0.030, "Recess", n=18)
            turbo.cyl(t, t + Vector((0, 0, 0.115)), 0.028, "GunMetal", n=14)
            turbo.cyl(t + Vector((0, 0, 0.105)), t + Vector((0, 0, 0.120)), 0.036, "GunMetal", n=14)
        cooler.box(at(0.385, 0, 0.02), (0.09, 0.20, 0.10), "EngineBlue")  # 中間冷卻器
        for ds in (-0.06, -0.02, 0.02, 0.06):  # 冷卻器端蓋螺栓條
            cooler.box(at(0.431, ds, 0.02), (0.006, 0.014, 0.080), "EngineMetal", bevel=0)
        p.box(at(0.375, 0, -0.14), (0.07, 0.17, 0.12), "EngineMetal")  # 前端輔機
        for ds in (-0.045, 0.045):
            p.cyl(at(0.40, ds, -0.14), at(0.425, ds, -0.14), 0.030, "GunMetal", n=16)
        # 飛輪與通往齒輪箱的彈性聯軸節
        coupling.cyl(at(-0.335, 0, -0.17), at(-0.375, 0, -0.17), 0.092, "GunMetal", n=28)
        coupling.cyl(at(-0.375, 0, -0.17), at(-0.455, 0, -0.17), 0.038, "EngineMetal", n=18)
        coupling.cyl(at(-0.415, 0, -0.17), at(-0.435, 0, -0.17), 0.060, "GunMetal", n=20)
    gear = parts["GearboxAndShaft"] = Part()
    for sgn in (1, -1):
        s0 = sgn * 0.28
        gear.box((-1.50, s0, -0.21), (0.30, 0.27, 0.32), "UpperGrey", bevel=0.018)
        gear.box((-1.50, s0, -0.17), (0.32, 0.31, 0.020), "EngineMetal")  # 上下殼接合法蘭
        gear.cyl((-1.61, s0, -0.05), (-1.39, s0, -0.05), 0.105, "UpperGrey", n=28)
        gear.box((-1.50, s0, 0.066), (0.14, 0.12, 0.024), "EngineMetal")
        for x in (-0.11, 0, 0.11):
            for ds in (-0.142, 0.142):
                gear.cyl((-1.50 + x, s0 + ds, -0.165), (-1.50 + x, s0 + ds, -0.150), 0.009, "GunMetal", n=6)
        for x in (-1.66, -1.34):
            gear.cyl((x - 0.012, s0, -0.17), (x + 0.012, s0, -0.17), 0.062, "GunMetal", n=20)
        # 主傳動軸由後機下方通往推進軸，末端為主傳動法蘭
        a, b = Vector((-1.60, sgn * SHAFT_S, -0.372)), Vector((-2.80, sgn * SHAFT_S, -0.436))
        d = (b - a).normalized()
        gear.cyl(a, b, 0.019, "EngineMetal", n=16)
        for t in (0.10, 0.50, 0.80):
            c = lerp(a, b, t)
            gear.cyl(c - d * 0.022, c + d * 0.022, 0.030, "GunMetal", n=16)
        gear.cyl(b - d * 0.045, b - d * 0.018, 0.040, "EngineMetal", n=24)
        gear.cyl(b - d * 0.014, b + d * 0.013, 0.040, "Bronze", n=24)
    split_group("DieselEnginesCODAD", parts)


def build_towed_array():
    """艦艉拖曳陣列聲納：捲盤、排纜導架、纜索與艉門導流口。"""
    drum, base, motor, winder, door = (Part() for _ in range(5))
    f, z = -5.36, 0.30
    base.box((f, 0, 0.075), (0.46, 0.46, 0.03), "UpperGrey")
    drum.cyl((f, -0.17, z), (f, 0.17, z), 0.085, "GunMetal", n=28)
    for k in range(12):  # 纏繞在捲盤上的陣列纜
        drum.wire([(f + math.cos(t) * 0.134, -0.150 + k * 0.0272, z + math.sin(t) * 0.134)
                   for t in (2 * math.pi * j / 24 for j in range(25))], 0.013, "Rubber")
    drum.cyl((f, -0.163, z), (f, 0.163, z), 0.130, "Rubber", n=28)
    for sgn in (1, -1):
        drum.cyl((f, sgn * 0.166, z), (f, sgn * 0.180, z), 0.200, "EngineMetal", n=36)
        for i in range(6):
            a = math.pi * i / 3
            drum.cyl((f + math.cos(a) * 0.13, sgn * 0.178, z + math.sin(a) * 0.13),
                     (f + math.cos(a) * 0.13, sgn * 0.183, z + math.sin(a) * 0.13), 0.032, "Recess", n=14)
        base.loft([[Vector((f + x, sgn * y, zz)) for x, zz in ((-0.13, 0.085), (0.13, 0.085), (0.045, 0.34), (-0.045, 0.34))]
                   for y in (0.195, 0.215)], "UpperGrey", bevel=0.004)
        drum.cyl((f, sgn * 0.180, z), (f, sgn * 0.232, z), 0.035, "GunMetal", n=18)
        # 排纜導架立柱
        winder.cyl((-5.64, sgn * 0.15, 0.085), (-5.64, sgn * 0.15, 0.40), 0.012, "UpperGrey", n=10)
    motor.box((f, 0.265, z), (0.13, 0.07, 0.13), "EngineBlue")  # 液壓馬達
    for zz in (0.27, 0.39):
        winder.cyl((-5.64, -0.15, zz), (-5.64, 0.15, zz), 0.010, "EngineMetal", n=10)
    winder.box((-5.64, 0.03, 0.33), (0.05, 0.05, 0.10), "SignalOrange")
    # 纜索：捲盤 → 排纜頭 → 艉門導口，末端較粗的為陣列段
    winder.wire([(f - 0.02, 0.03, z + 0.150), (-5.64, 0.03, 0.335), (-5.90, 0, 0.30), (-6.02, 0, 0.275)], 0.010, "Rubber", n=8)
    door.wire([(-6.01, 0, 0.277), (-6.06, 0, 0.255), (-6.10, 0, 0.215)], 0.019, "Rubber", n=12)
    # 艉門：門框、暗穴、喇叭形導流口與上掀門板
    door.box((-5.945, 0, 0.30), (0.05, 0.27, 0.21), "UpperGrey")
    door.box((-5.958, 0, 0.30), (0.04, 0.225, 0.165), "Recess")
    door.revolve((-5.95, 0, 0.29), (-0.055, 0, -0.008), [(0, 0.045), (0.5, 0.050), (1, 0.070), (0.98, 0.058), (0.4, 0.034)],
                 "EngineMetal", n=24)
    door.box((-6.015, 0, 0.408), (0.10, 0.25, 0.014), "HullGrey", pitch=-0.35)
    for sgn in (1, -1):
        door.cyl((-5.965, sgn * 0.10, 0.33), (-6.03, sgn * 0.10, 0.405), 0.006, "GunMetal", n=8)
    split_group("TowedArraySonar", {"Drum": drum, "Base": base, "Motor": motor, "Winder": winder, "SternDoor": door})


def propeller(part, hub, r, hand):
    """五葉螺旋槳：扭轉、後掠葉片與導流帽。"""
    part.revolve(hub + Vector((0.05, 0, 0)), (-0.19, 0, 0),
                 [(0, 0.034), (0.15, 0.040), (0.55, 0.038), (0.85, 0.02), (1, 0.004)], "Bronze", n=24)
    for b in range(5):
        a0 = 2 * math.pi * b / 5
        rings = []
        for k in range(9):
            t = k / 8
            rad = lerp(0.034, r, t)
            chord = 0.115 * math.sin(math.pi * min(1, 0.22 + 0.74 * t)) ** 0.8 + 0.006
            pitch = math.radians(lerp(62, 24, t))
            skew = 0.45 * t * t * hand
            th = lerp(0.010, 0.003, t)
            ring = []
            for c, h in ((-0.5, 0), (-0.2, 1), (0.2, 1), (0.5, 0), (0.2, -0.3), (-0.2, -0.3)):
                along, thick = c * chord, h * th
                ax = along * math.sin(pitch) + thick * math.cos(pitch)
                tang = (along * math.cos(pitch) - thick * math.sin(pitch)) * hand
                ang = a0 + skew + tang / rad
                ring.append(hub + Vector((ax - 0.02, math.cos(ang) * rad, math.sin(ang) * rad)))
            rings.append(ring)
        part.loft(rings, "Bronze")


def build_propulsion():
    root_parts, prop_parts = {}, {}
    for sgn, side in ((1, "Port"), (-1, "Stbd")):
        shaft = root_parts[f"Shaft{side}"] = Part()
        rudder = root_parts[f"Rudder{side}"] = Part()
        off = Vector((0, sgn * SHAFT_S, 0))
        shaft.cyl(SHAFT_A + off, SHAFT_B + off, 0.021, "GunMetal", n=16)
        shaft.cyl(SHAFT_A + off + Vector((0.12, 0, -0.005)), SHAFT_A + off - Vector((0.22, 0, 0.005)), 0.05,
                 "UpperGrey", r1=0.034, n=18)
        p_part = Part()
        propeller(p_part, SHAFT_B + off, 0.165, sgn)
        prop_parts[f"Prop_{side}"] = (p_part, SHAFT_B + off)
        # 平衡舵：翼型斷面＋舵桿
        def section(z, f0, f1, th):
            return [Vector((lerp(f1, f0, u), sgn * SHAFT_S + d * th, z)) for u, d in
                    ((0, 0), (0.12, 0.7), (0.3, 1), (0.65, 0.6), (1, 0.06),
                     (1, -0.06), (0.65, -0.6), (0.3, -1), (0.12, -0.7))]
        rudder.loft([section(-0.66, -5.50, -5.22, 0.018), section(-0.64, -5.51, -5.20, 0.024),
                   section(-0.29, -5.56, -5.17, 0.034)], "AntifoulRed")
        rudder.cyl((-5.30, sgn * SHAFT_S, -0.30), (-5.30, sgn * SHAFT_S, -0.08), 0.03, "UpperGrey", n=16)
    root = split_group("PropulsionAndRudders", root_parts)
    for name, (p_part, origin) in prop_parts.items():  # 螺旋槳以軸心為原點，供動畫旋轉
        p_part.build(name, root, origin)


# ---------------------------------------------------------------- 甲板
def build_deck():
    part = Part()
    n = 80
    rings = []
    for k in range(n + 1):
        p = hull_point(TOP, k / n)
        f, b = p.x * 0.998, max(0.006, p.y - 0.012)
        rings.append([Vector((f, s, p.z + dz)) for s, dz in
                      ((-b, 0.002), (b, 0.002), (b, 0.022), (-b, 0.022))])
    part.loft(rings, "DeckGrey")

    def bollard(f, s, z):
        part.box((f, s, z + 0.006), (0.13, 0.05, 0.012), "UpperGrey")
        for d in (-0.035, 0.035):
            part.revolve((f + d, s, z), (0, 0, 0.07), [(0, 0.014), (0.75, 0.014), (0.8, 0.019), (1, 0.019)],
                         "GunMetal", n=12)

    for sgn in (1, -1):
        # V 形防浪牆與背撐
        z = deck_edge(5.0)[1]
        part.loft([[Vector((5.05 + lean, 0, zz)), Vector((4.76 + lean, sgn * 0.32, zz)),
                    Vector((4.74 + lean, sgn * 0.32, zz)), Vector((5.03 + lean, 0, zz))]
                   for zz, lean in ((z, 0), (z + 0.12, 0.035))], "HullGrey")
        for u in (0.25, 0.55, 0.85):
            f, s = lerp(5.03, 4.74, u), sgn * 0.32 * u
            part.loft([[Vector((f, s + d, z)), Vector((f - 0.08, s + d, z)), Vector((f + 0.02, s + d, z + 0.10))]
                       for d in (-0.004, 0.004)], "HullGrey")
        # 錨機絞盤、錨鏈與導纜孔
        z = deck_edge(5.32)[1] + 0.02
        part.revolve((5.30, sgn * 0.085, z), (0, 0, 0.10),
                     [(0, 0.05), (0.12, 0.05), (0.2, 0.03), (0.6, 0.026), (0.8, 0.042), (1, 0.042)], "GunMetal", n=20)
        for i in range(9):
            q = Vector((5.36 + i * 0.026, sgn * (0.085 - i * 0.002), z + 0.006 + i * 0.003))
            part.box(q, (0.022, 0.016 if i % 2 else 0.007, 0.007 if i % 2 else 0.016), "GunMetal")
        for f in (5.52, 4.45, 3.95, -5.72):
            b, dz = deck_edge(f)
            bollard(f, sgn * (b - (0.075 if f > 0 else 0.055)), dz + 0.02)
        # 欄杆：前甲板
        pts = []
        for i in range(12):
            f = 3.72 + i * 0.17
            b, dz = deck_edge(f)
            pts.append((f, sgn * (b - 0.022), dz + 0.02))
        part.rail(pts, h=0.11, step=0.17)
        # 飛行甲板安全網：框架＋網格
        for i in range(9):
            f0, f1 = -5.88 + i * 0.235, -5.88 + i * 0.235 + 0.215
            (b0, z0), (b1, z1) = deck_edge(f0), deck_edge(f1)
            q = [Vector((f0, sgn * (b0 + 0.004), z0 + 0.008)), Vector((f1, sgn * (b1 + 0.004), z1 + 0.008)),
                 Vector((f1, sgn * (b1 + 0.125), z1 + 0.034)), Vector((f0, sgn * (b0 + 0.125), z0 + 0.034))]
            net(part, q, 5, 3)
    for i in range(5):
        s0 = -0.60 + i * 0.245
        net(part, [Vector((-5.99, s0, 0.628)), Vector((-5.99, s0 + 0.225, 0.628)),
                   Vector((-6.10, s0 + 0.225, 0.654)), Vector((-6.10, s0, 0.654))], 5, 3)
    # 前甲板艙口、通風筒與艏旗桿
    z = deck_edge(4.72)[1] + 0.02
    part.box((4.70, 0.13, z + 0.02), (0.13, 0.12, 0.05), "UpperGrey")
    part.box((5.62, 0, deck_edge(5.62)[1] + 0.035), (0.10, 0.07, 0.03), "UpperGrey")
    z = deck_edge(5.90)[1]
    part.cyl((5.90, 0, z), (5.93, 0, z + 0.34), 0.007, "UpperGrey", r1=0.004, n=8)
    simple_group("MainDeck", part)


def net(part, q, nu, nv):
    a, b, c, d = q
    part.wire([a, b, c, d, a], 0.0065, "UpperGrey")
    for i in range(1, nu):
        part.cyl(lerp(a, b, i / nu), lerp(d, c, i / nu), 0.0022, "UpperGrey", n=4)
    for i in range(1, nv):
        part.cyl(lerp(a, d, i / nv), lerp(b, c, i / nv), 0.0022, "UpperGrey", n=4)


# ---------------------------------------------------------------- 上層結構
def build_superstructure():
    part = Part()
    # B 砲位平台
    tier = part.prism((2.3, 3.72, 0.6, 0.62, 0.43), (2.3, 3.58, 0.93, 0.57, 0.38), "HullGrey")
    part.door(tier["fwd"], 0.43, 0.57, 0.24, 0.86)
    part.prism((2.3, 3.55, 0.92, 0.55, 0.36), (2.3, 3.55, 0.94, 0.55, 0.36), "DeckGrey", bevel=0)
    part.rail([(2.62, 0.535, 0.94), (3.54, 0.365, 0.94), (3.54, -0.365, 0.94), (2.62, -0.535, 0.94)], h=0.09)
    # 前段主體：側壁與舷側連成一體
    main = part.prism((0.15, 2.62, 0.6, 0.715, 0.625), (0.22, 2.5, 1.18, 0.62, 0.54), "HullGrey")
    part.prism((0.26, 2.0, 1.17, 0.60, 0.55), (0.26, 2.0, 1.195, 0.60, 0.55), "DeckGrey", bevel=0)
    # 艦橋與頂部遮簷
    bridge = part.prism((0.68, 2.46, 1.17, 0.61, 0.54), (0.78, 2.22, 1.52, 0.52, 0.45), "HullGrey")
    part.prism((0.80, 2.20, 1.512, 0.515, 0.445), (0.80, 2.22, 1.535, 0.515, 0.445), "UpperGrey", bevel=0.004)
    part.prism((0.84, 2.14, 1.52, 0.48, 0.41), (0.84, 2.14, 1.540, 0.48, 0.41), "DeckGrey", bevel=0)
    # 深色玻璃舷窗帶：連續暗色底帶＋逐格玻璃與窗框
    part.panel(bridge["fwd"], 0.015, 0.985, 0.45, 0.87, "Recess", off=0.006)
    for i in range(9):
        part.panel(bridge["fwd"], 0.03 + i * 0.1055, 0.03 + i * 0.1055 + 0.092, 0.49, 0.83, "Glass", off=0.012, bevel=0.003)
    for side in ("port", "stbd"):
        def span(u0, u1):  # 以艉→艏為 0→1，換算左右舷 quad 方向
            return (u0, u1) if side == "stbd" else (1 - u1, 1 - u0)
        part.panel(bridge[side], *span(0.52, 0.985), 0.45, 0.87, "Recess", off=0.006)
        for i in range(6):
            part.panel(bridge[side], *span(0.535 + i * 0.074, 0.535 + i * 0.074 + 0.064), 0.49, 0.83, "Glass",
                       off=0.012, bevel=0.003)
        part.door(bridge[side], *span(0.41, 0.475), 0.10, 0.82)
        for u in (0.13, 0.52, 0.86):
            part.door(main[side], *span(u - 0.024, u + 0.024), 0.12, 0.62)
        part.louver(main[side], *span(0.26, 0.40), 0.42, 0.84, 6)
        part.louver(main[side], *span(0.63, 0.74), 0.50, 0.84, 5)
        part.panel(main[side], *span(0.02, 0.98), 0.90, 0.93, "UpperGrey", off=0.010)
    # 艦橋兩翼瞭望台
    for sgn in (1, -1):
        out = [(1.36, 0.50), (1.92, 0.50), (1.88, 0.76), (1.46, 0.76)]
        part.loft([[Vector((f, sgn * s, z)) for f, s in out] for z in (1.215, 1.24)], "UpperGrey")
        for (f0, s0), (f1, s1) in zip(out[1:], out[2:] + out[:1]):
            a, b = Vector((f0, sgn * s0, 1.24)), Vector((f1, sgn * s1, 1.24))
            nrm = (b - a).cross(Vector((0, 0, 1))).normalized() * 0.008
            if (a - b).length > 0.7:
                continue
            part.loft([[a - nrm + up, b - nrm + up, b + nrm + up, a + nrm + up]
                       for up in (Vector(), Vector((0, 0, 0.115)))], "HullGrey")
        for f in (1.46, 1.82):
            part.loft([[Vector((f + d, sgn * s, z)) for s, z in ((0.58, 1.215), (0.73, 1.215), (0.60, 1.06))]
                       for d in (-0.012, 0.012)], "HullGrey")
        part.cyl((1.68, sgn * 0.68, 1.24), (1.68, sgn * 0.68, 1.37), 0.012, "UpperGrey", n=10)
        part.box((1.68, sgn * 0.68, 1.385), (0.07, 0.035, 0.03), "GunMetal")
        # 航行燈與探照燈
        part.box((2.02, sgn * 0.535, 1.30), (0.05, 0.03, 0.03), "LampGreen" if sgn < 0 else "SignalOrange")
        part.cyl((2.08, sgn * 0.36, 1.54), (2.08, sgn * 0.36, 1.59), 0.012, "UpperGrey", n=8)
        part.cyl((2.05, sgn * 0.36, 1.61), (2.12, sgn * 0.36, 1.61), 0.030, "GunMetal", r1=0.036, n=16)
        part.cyl((2.12, sgn * 0.36, 1.61), (2.124, sgn * 0.36, 1.61), 0.031, "Glass", n=16)
        # 艦舯飛彈區遮蔽舷牆與肋撐
        outer = [(-1.12, 0.715, 0.6), (0.22, 0.715, 0.6), (0.22, 0.665, 0.93), (-1.12, 0.665, 0.93)]
        part.loft([[Vector((f, sgn * (s - d), z)) for f, s, z in outer] for d in (0, 0.03)], "HullGrey")
        for i in range(6):
            f = -0.98 + i * 0.2
            part.loft([[Vector((f + d, sgn * s, z)) for s, z in ((0.68, 0.645), (0.61, 0.645), (0.632, 0.90))]
                       for d in (-0.006, 0.006)], "UpperGrey")
        # 屋頂欄杆
        part.rail([(0.28, sgn * 0.585, 1.195), (0.66, sgn * 0.575, 1.195)], h=0.09, step=0.13)
        part.rail([(-2.24, sgn * 0.592, 1.195), (-1.20, sgn * 0.592, 1.195)], h=0.09, step=0.15)
        # 充氣救生筏筒與固定架
        for f in (-1.66, -1.44):
            part.cyl((f, sgn * 0.50, 1.255), (f + 0.17, sgn * 0.50, 1.255), 0.046, "RadomeWhite", n=18)
            for d in (0.04, 0.13):
                part.cyl((f + d, sgn * 0.50, 1.255), (f + d + 0.01, sgn * 0.50, 1.255), 0.049, "GunMetal", n=18)
                part.box((f + d, sgn * 0.50, 1.205), (0.02, 0.10, 0.03), "UpperGrey")
    # 後段主體（後桅基座）
    aft = part.prism((-2.28, -1.08, 0.6, 0.715, 0.715), (-2.28, -1.15, 1.18, 0.62, 0.62), "HullGrey")
    part.prism((-2.26, -1.18, 1.17, 0.60, 0.60), (-2.26, -1.18, 1.195, 0.60, 0.60), "DeckGrey", bevel=0)
    for side in ("port", "stbd"):
        flip = side == "port"
        part.louver(aft[side], *((0.54, 0.84) if flip else (0.16, 0.46)), 0.32, 0.84, 8)
        part.door(aft[side], *((0.20, 0.29) if flip else (0.71, 0.80)), 0.12, 0.62)
        part.panel(aft[side], 0.02, 0.98, 0.90, 0.93, "UpperGrey", off=0.010)
    part.door(aft["fwd"], 0.45, 0.55, 0.08, 0.60)
    # 屋頂通風筒與設備箱
    for sgn in (1, -1):  # 前桅旁的小型圓罩（用途無文字資料）
        part.cyl((0.46, sgn * 0.42, 1.195), (0.46, sgn * 0.42, 1.27), 0.045, "UpperGrey", r1=0.035, n=16)
        part.ball((0.46, sgn * 0.42, 1.325), 0.070, "RadomeWhite", n=24, m=12)
    part.box((-1.90, 0.37, 1.225), (0.12, 0.10, 0.06), "UpperGrey")
    part.box((-1.90, -0.37, 1.225), (0.12, 0.10, 0.06), "UpperGrey")
    simple_group("BridgeAndSuperstructure", part)


# ---------------------------------------------------------------- 桅桿
def nav_radar(part, f, s, z, h):
    """Racal Decca 20V90 導航雷達；h 為立柱高度。"""
    part.cyl((f, s, z), (f, s, z + h), 0.016, "UpperGrey", n=12)
    part.cyl((f, s, z + h), (f, s, z + h + 0.05), 0.030, "UpperGrey", n=14)
    part.box((f, s, z + h + 0.07), (0.042, 0.28, 0.038), "RadomeWhite")


def build_fore_mast():
    part, nav = Part(), Part()
    fm = part.prism((0.80, 1.45, 1.535, 0.25, 0.22), (0.80, 1.08, 2.36, 0.10, 0.09), "HullGrey")
    for side in ("port", "stbd"):
        part.door(fm[side], 0.42, 0.62, 0.03, 0.27)
        part.louver(fm[side], 0.32, 0.68, 0.40, 0.58, 4)
    # 頂平台與欄杆
    part.prism((0.70, 1.20, 2.35, 0.20, 0.20), (0.68, 1.22, 2.39, 0.23, 0.23), "UpperGrey", bevel=0.004)
    part.rail([(0.70, -0.21, 2.39), (1.20, -0.21, 2.39), (1.20, 0.21, 2.39), (0.70, 0.21, 2.39)], h=0.06, step=0.12)
    # DRBV-26D（木星二型）長程對空搜索雷達：固定底座留在桅桿，天線組拆出獨立旋轉子節點
    part.cyl((0.98, 0, 2.39), (0.98, 0, 2.49), 0.075, "UpperGrey", r1=0.055)
    part.cyl((0.98, 0, 2.49), (0.98, 0, 2.53), 0.062, "GunMetal")
    dish = Part()
    dish.box((0.96, 0, 2.58), (0.15, 0.13, 0.12), "UpperGrey")
    for sgn in (1, -1):
        dish.wire([(0.96, sgn * 0.06, 2.54), (1.02, sgn * 0.26, 2.62)], 0.011, "UpperGrey")
        dish.wire([(0.96, sgn * 0.06, 2.62), (1.02, sgn * 0.22, 2.82)], 0.009, "UpperGrey")
    # 大型鏤空網面天線
    curved_dish(dish, Vector((1.05, 0, 2.74)), 1.06, 0.40, 0.13, 9, 22)
    # 饋源臂與號角
    horn = Vector((1.40, 0, 2.65))
    for sgn in (1, -1):
        dish.cyl((1.05, sgn * 0.10, 2.55), horn, 0.008, "UpperGrey", n=6)
    dish.cyl((1.02, 0, 2.52), horn, 0.010, "UpperGrey", n=8)
    dish.box(horn, (0.07, 0.17, 0.075), "RadomeWhite")
    # 敵我識別天線條
    dish.box((1.11, 0, 2.965), (0.035, 0.50, 0.03), "RadomeWhite")
    # 艦橋頂的 20V90 導航雷達：立柱與棒狀天線
    nav_radar(nav, 1.50, 0.30, 1.538, 0.24)
    for sgn in (1, -1):  # 鞭狀天線
        part.cyl((1.25, sgn * 0.33, 1.530), (1.22, sgn * 0.35, 2.25), 0.007, "UpperGrey", r1=0.003, n=6)
    root = split_group("ForeMastAndRadars", {"Mast": part, "NavRadar": nav})
    dish.build("ForeMast_DRBV26D_Dish", root, Vector((0.98, 0, 2.53)))


def castor(base, dish, f, s, z, d):
    """Castor-2C 射控雷達；d=1 朝艦艏、-1 朝艦艉。z 為安裝面高度。"""
    base.cyl((f, s, z), (f, s, z + 0.082), 0.080, "UpperGrey", r1=0.058, n=28)
    base.cyl((f, s, z + 0.082), (f, s, z + 0.102), 0.066, "GunMetal", n=28)
    for k in (1, -1):  # 俯仰叉架
        base.box((f, s + k * 0.083, z + 0.172), (0.08, 0.018, 0.16), "UpperGrey")
    dish.box((f - d * 0.01, s, z + 0.192), (0.13, 0.135, 0.105), "UpperGrey")
    dish.revolve((f + d * 0.05, s, z + 0.202), (d * 0.085, 0, 0.012),
                 [(0, 0.035), (0.35, 0.088), (1, 0.126), (0.92, 0.118), (0.5, 0.078), (0.3, 0.01)], "RadomeWhite", n=36)
    dish.cyl((f + d * 0.07, s, z + 0.204), (f + d * 0.17, s, z + 0.217), 0.009, "GunMetal", n=8)
    for k in range(3):  # 副反射鏡支桿
        a = math.pi / 2 + k * math.tau / 3
        dish.cyl((f + d * 0.125, s + math.cos(a) * 0.105, z + 0.212 + math.sin(a) * 0.105),
                 (f + d * 0.17, s, z + 0.217), 0.0035, "GunMetal", n=5)
    dish.cyl((f + d * 0.168, s, z + 0.217), (f + d * 0.176, s, z + 0.218), 0.026, "GunMetal", n=16)
    dish.box((f + d * 0.02, s, z + 0.284), (0.10, 0.055, 0.045), "GunMetal")  # 輔助光學追蹤儀
    dish.cyl((f + d * 0.07, s, z + 0.284), (f + d * 0.076, s, z + 0.284), 0.016, "Glass", n=14)


def build_fire_control():
    """Castor-2C 前後各一，Najir Mk 2 一具（位置見 POSITIONS.md）。"""
    base, dish, part, base_aft, dish_aft = (Part() for _ in range(5))
    # 前座：艦橋頂的方形基座，在前桅前方
    base.prism((1.56, 1.84, 1.535, 0.13, 0.12), (1.60, 1.80, 1.70, 0.095, 0.09), "HullGrey")
    castor(base, dish, 1.70, 0, 1.70, 1)
    # 後座：後桅後側的下層平台，平台屬於桅桿
    castor(base_aft, dish_aft, AFT_CASTOR_F, 0, AFT_CASTOR_Z, -1)
    # Najir Mk 2 光電射控儀：旋轉座、叉架與多窗口感測頭
    f, s = 2.02, 0.0
    part.cyl((f, s, 1.538), (f, s, 1.60), 0.052, "UpperGrey", r1=0.040, n=18)
    part.cyl((f, s, 1.60), (f, s, 1.615), 0.054, "GunMetal", n=18)
    for k in (1, -1):
        part.box((f, s + k * 0.064, 1.665), (0.05, 0.014, 0.11), "UpperGrey")
        part.cyl((f - 0.05, s + k * 0.092, 1.685), (f + 0.06, s + k * 0.092, 1.685), 0.021, "GunMetal", n=14)
        part.cyl((f + 0.06, s + k * 0.092, 1.685), (f + 0.066, s + k * 0.092, 1.685), 0.017, "Glass", n=14)
    part.ball((f, s, 1.68), 0.056, "HullGrey", n=22, m=10)
    part.box((f + 0.03, s, 1.68), (0.06, 0.080, 0.072), "UpperGrey")
    part.cyl((f + 0.055, s - 0.016, 1.688), (f + 0.067, s - 0.016, 1.688), 0.018, "Glass", n=14)
    part.cyl((f + 0.055, s + 0.022, 1.694), (f + 0.067, s + 0.022, 1.694), 0.011, "Glass", n=12)
    nested_group("FireControlAndEO", {"Fore": {"CastorBase": base, "CastorDish": dish, "EoTracker": part},
                                      "Aft": {"CastorBase": base_aft, "CastorDish": dish_aft}})


def build_ew_satcom():
    """CS/SLQ-6 在後桅：干擾天線在下段兩側平台，偵測天線在頂部兩側；大型圓罩在機庫頂。"""
    def make(sgn):
        p, esm = Part(), Part()
        p.box((-1.34, sgn * 0.255, 1.44), (0.17, 0.25, 0.025), "UpperGrey")
        p.cyl((-1.34, sgn * 0.17, 1.33), (-1.34, sgn * 0.34, 1.43), 0.010, "UpperGrey", n=8)
        el = math.radians(12) * sgn
        out = Vector((0, math.cos(el), math.sin(el))) * sgn
        c = Vector((-1.34, sgn * 0.315, 1.53))
        p.box(c, (0.15, 0.10, 0.14), "HullGrey", pitch=el, axis="f", bevel=0.02)
        for i in (-1, 1):  # 左右兩片天線罩
            p.box(c + out * 0.052 + Vector((i * 0.037, 0, 0)), (0.066, 0.03, 0.118), "RadomeWhite", pitch=el, axis="f", bevel=0.01)
        # 弧形偵測天線：朝舷外的半環
        def ring(z, r0, r1):
            angs = [math.radians(-85 + 170 * k / 12) for k in range(13)]
            arc = lambda r, seq: [Vector((-1.24 + math.sin(a) * r, sgn * (0.20 + math.cos(a) * r), z)) for a in seq]
            return arc(r1, angs) + arc(r0, angs[::-1])
        esm.loft([ring(ESM_Z, 0.055, 0.110), ring(ESM_Z + 0.085, 0.055, 0.110)], "HullGrey")
        esm.loft([ring(ESM_Z + 0.025, 0.100, 0.113), ring(ESM_Z + 0.060, 0.100, 0.113)], "Recess")
        return {"Jammer": p, "EsmAntenna": esm}
    radome, pedestal = Part(), Part()
    f, s = -2.46, -0.22
    pedestal.cyl((f, s, 1.355), (f, s, 1.43), 0.085, "UpperGrey", r1=0.065, n=20)
    radome.cyl((f, s, 1.43), (f, s, 1.52), 0.105, "RadomeWhite", r1=0.120, n=32)
    radome.ball((f, s, 1.52), 0.120, "RadomeWhite", n=32, m=12, zmin=0.0)
    nested_group("EWSysAndSatcom", {"Port": make(1), "Stbd": make(-1),
                                    "Satcom": {"Radome": radome, "Pedestal": pedestal}})


def curved_dish(part, c, width, height, depth, rows, cols, solid=None):
    """拋物弧面天線（朝艦艏）。solid=None 時為鏤空網面。"""
    def pt(u, v, back=0.0):
        return c + Vector((depth * (u * u + 0.35 * v * v) - back + 0.02 * v, u * width / 2,
                           v * height / 2 * (1 - 0.18 * u * u)))
    n = 14
    if solid:
        ring = lambda v: [pt(lerp(-1, 1, k / n), v) for k in range(n + 1)] + \
                         [pt(lerp(1, -1, k / n), v, 0.018) for k in range(n + 1)]
        part.loft([ring(lerp(-1, 1, j / 4)) for j in range(5)], solid)
    else:
        for j in range(rows + 1):
            v = lerp(-1, 1, j / rows)
            edge = j in (0, rows)
            part.wire([pt(lerp(-1, 1, k / n), v) for k in range(n + 1)], 0.0095 if edge else 0.0032,
                      "UpperGrey", n=6)
        for i in range(cols + 1):
            u = lerp(-1, 1, i / cols)
            edge = i in (0, cols)
            part.wire([pt(u, lerp(-1, 1, k / 4)) for k in range(5)], 0.0095 if edge else 0.0032,
                      "UpperGrey", n=6)
    # 背部加強肋
    for u in (-0.6, -0.2, 0.2, 0.6):
        part.wire([pt(u, v, 0.022) for v in (-1, -0.5, 0, 0.5, 1)], 0.007, "UpperGrey")
        part.cyl(pt(u, 0, 0.02), c + Vector((-0.10, u * width * 0.10, -0.02)), 0.006, "UpperGrey", n=6)
    part.wire([pt(lerp(-1, 1, k / n), 0, 0.022) for k in range(n + 1)], 0.008, "UpperGrey")


AFT_CASTOR_F, AFT_CASTOR_Z = -1.78, 1.62   # 後座射控雷達的安裝點
AFT_RADAR_F, AFT_RADAR_Z = -1.76, 2.20     # 搜索雷達旋轉軸與安裝面
ESM_Z = 2.68                               # 頂部橫臂頂面


def aft_mast_parts():
    """兩種後桅共用的桅體、頂桅與桅側天線。上段塗黑，與排煙段一體。"""
    part, topmast, side_antennas = Part(), Part(), Part()
    am = part.prism((-1.62, -1.17, 1.19, 0.22, 0.20), (-1.50, -1.17, 1.90, 0.14, 0.13), "HullGrey")
    for side in ("port", "stbd"):
        part.door(am[side], 0.36, 0.64, 0.03, 0.27)
    # 後側下層平台（射控雷達）與上層懸臂（搜索雷達）
    part.prism((-1.80, -1.50, 1.47, 0.10, 0.13), (-1.90, -1.48, 1.58, 0.15, 0.15), "HullGrey")
    part.prism((-1.90, -1.48, 1.58, 0.15, 0.15), (-1.90, -1.48, AFT_CASTOR_Z, 0.15, 0.15), "UpperGrey", bevel=0.004)
    part.prism((-1.44, -1.18, 1.89, 0.11, 0.10), (-1.34, -1.20, 2.63, 0.055, 0.05), "BootBlack")
    part.prism((-1.62, -1.34, 2.09, 0.06, 0.07), (-1.87, -1.34, AFT_RADAR_Z, 0.11, 0.09), "BootBlack")
    # 頂部橫臂、頂桅與小橫桁
    topmast.prism((-1.33, -1.17, 2.62, 0.12, 0.12), (-1.36, -1.13, ESM_Z, 0.30, 0.30), "UpperGrey", bevel=0.004)
    topmast.cyl((-1.25, 0, ESM_Z), (-1.25, 0, 3.24), 0.022, "HullGrey", r1=0.012, n=14)
    topmast.revolve((-1.25, 0, 3.24), (0, 0, 0.07), [(0, 0.02), (0.2, 0.032), (0.8, 0.032), (1, 0.02)], "RadomeWhite", n=20)
    topmast.box((-1.25, 0, 2.95), (0.018, 0.26, 0.016), "UpperGrey", bevel=0)
    for sgn in (1, -1):
        topmast.cyl((-1.25, sgn * 0.12, 2.92), (-1.25, sgn * 0.12, 3.04), 0.011, "RadomeWhite", n=12)
        topmast.cyl((-1.15, sgn * 0.07, ESM_Z), (-1.15, sgn * 0.07, 2.88), 0.005, "GunMetal", n=8)
        # 桅側橫桁與鞭狀天線
        side_antennas.cyl((-1.24, sgn * 0.06, 2.24), (-1.24, sgn * 0.36, 2.28), 0.009, "UpperGrey", n=8)
        side_antennas.cyl((-1.24, sgn * 0.36, 2.19), (-1.24, sgn * 0.36, 2.39), 0.009, "GunMetal", n=8)
        side_antennas.box((-1.30, sgn * 0.19, 1.74), (0.08, 0.10, 0.022), "UpperGrey")
        side_antennas.cyl((-1.30, sgn * 0.215, 1.75), (-1.30, sgn * 0.215, 1.85), 0.028, "RadomeWhite", n=14)
        side_antennas.cyl((-1.60, sgn * 0.34, 1.195), (-1.64, sgn * 0.37, 2.02), 0.007, "UpperGrey", r1=0.003, n=6)
    return {"Mast": part, "TopMast": topmast, "SideAntennas": side_antennas}


def build_aft_mast():
    parts = aft_mast_parts()
    f, z = AFT_RADAR_F, AFT_RADAR_Z
    # Triton-G（海神）中程雷達：固定基座留在桅桿，天線組拆出獨立旋轉子節點
    parts["Mast"].cyl((f, 0, z), (f, 0, z + 0.08), 0.055, "UpperGrey", r1=0.04)
    dish = Part()
    dish.box((f - 0.015, 0, z + 0.13), (0.12, 0.10, 0.11), "UpperGrey")
    curved_dish(dish, Vector((f + 0.07, 0, z + 0.18)), 0.54, 0.17, 0.06, 5, 9, solid="RadomeWhite")
    dish.cyl((f, 0, z + 0.082), (f + 0.25, 0, z + 0.135), 0.007, "UpperGrey", n=8)
    dish.box((f + 0.25, 0, z + 0.15), (0.035, 0.07, 0.035), "GunMetal")
    root = split_group("AftMastAndSearchRadar", parts)
    dish.build("AftMast_TritonG_Dish", root, Vector((f, 0, z + 0.08)))


def build_aft_mast_artisan():
    parts = aft_mast_parts()
    f, z = AFT_RADAR_F, AFT_RADAR_Z
    # BAE Systems Type 997 Artisan 3D 雷達：固定底座留在桅桿，陣列天線拆出獨立旋轉子節點
    parts["Mast"].cyl((f, 0, z), (f, 0, z + 0.06), 0.065, "UpperGrey", r1=0.055, n=20)
    dish = Part()
    dish.box((f, 0, z + 0.10), (0.14, 0.18, 0.08), "GunMetal", bevel=0.008)
    tilt = math.radians(-16)
    dish.box((f + 0.03, 0, z + 0.25), (0.09, 0.56, 0.28), "HullGrey", pitch=tilt, bevel=0.012)
    dish.box((f + 0.08, 0, z + 0.26), (0.025, 0.50, 0.22), "RadomeWhite", pitch=tilt, bevel=0.005)
    # 陣列面下方 IFF 敵我識別條狀天線
    dish.box((f + 0.07, 0, z + 0.12), (0.03, 0.36, 0.035), "GunMetal", pitch=tilt, bevel=0.003)
    root = split_group("AftMastArtisan", parts)
    dish.build("AftMast_Artisan_Dish", root, Vector((f, 0, z + 0.06)))


def build_huayang_vls():
    """華陽 8 聯裝垂直發射系統（2×4 模組，一坑四彈共 32 枚海劍二防空飛彈）。"""
    hatches, frame, plenum, cells = (Part() for _ in range(4))
    f, z0 = 3.02, 0.94
    # 甲板框架：中空圍壁與格狀面板
    for k in (-1, 1):
        frame.box((f + k * 0.306, 0, z0 + 0.075), (0.028, 0.44, 0.15), "HullGrey", bevel=0.006)
        frame.box((f, k * 0.206, z0 + 0.075), (0.64, 0.028, 0.15), "HullGrey", bevel=0.006)
        frame.box((f, k * 0.1725, z0 + 0.155), (0.60, 0.055, 0.02), "GunMetal", bevel=0.003)
        frame.box((f + k * 0.285, 0, z0 + 0.155), (0.03, 0.40, 0.02), "GunMetal", bevel=0.003)
    for i in range(5):
        frame.box((f + (i - 2) * 0.135, 0, z0 + 0.155), (0.018, 0.40, 0.019), "GunMetal", bevel=0.002)
    for ix in range(4):
        cx = f + (ix - 1.5) * 0.135
        for iy in range(2):
            cy = (iy - 0.5) * 0.16
            hatches.box((cx, cy, z0 + 0.172), (0.115, 0.13, 0.018), "UpperGrey", bevel=0.003)
            cells.box((cx, cy, z0 + 0.082), (0.108, 0.124, 0.136), "EngineMetal", bevel=0.004)
            for z in (0.045, 0.115):  # 模組箱束帶
                cells.box((cx, cy, z0 + z), (0.112, 0.128, 0.008), "UpperGrey", bevel=0)
            # 一坑四彈（2×2 蓋板刻縫，箱口同樣分四格）
            for qx in (-0.026, 0.026):
                for qy in (-0.030, 0.030):
                    hatches.box((cx + qx, cy + qy, z0 + 0.183), (0.044, 0.050, 0.006), "RadomeWhite", bevel=0.001)
                    cells.box((cx + qx, cy + qy, z0 + 0.151), (0.042, 0.048, 0.005), "Recess", bevel=0)
    # 排氣導流槽示意：底部集氣盤與中央上行排氣道
    plenum.box((f, 0, z0 + 0.007), (0.57, 0.37, 0.012), "GunMetal", bevel=0.002)
    plenum.box((f, 0, z0 + 0.090), (0.57, 0.022, 0.156), "GunMetal", bevel=0.002)
    plenum.box((f, 0, z0 + 0.170), (0.55, 0.012, 0.006), "Recess", bevel=0)
    split_group("HuaYangVLS", {"Hatches": hatches, "Frame": frame, "Plenum": plenum, "Cells": cells})


def build_funnel():
    """沒有獨立煙囪：前段接在前桅後側，後段包在後桅上段，兩處排煙口塗黑。"""
    shell, suppressor, uptakes, shell_aft, uptakes_aft = (Part() for _ in range(5))

    def ring(d, t=0.0):
        fa, ff, z, wa, wf = d
        return [Vector(q) for q in ((fa + t, t - wa, z), (ff - t, t - wf, z), (ff - t, wf - t, z), (fa + t, wa - t, z))]

    def hollow(part, low, high, mat, t=0.014):  # 中空薄殼（內壁 → 外壁），底部開口
        part.loft([ring((*high[:2], high[2] - 0.012, *high[3:]), t), ring(low, t), ring(low), ring(high)], mat, bevel=0.004)
    low, mid, high = (0.27, 0.82, 1.19, 0.26, 0.26), (0.25, 0.82, 1.60, 0.21, 0.21), (0.17, 0.82, 1.93, 0.19, 0.18)
    hollow(shell, low, mid, "HullGrey")
    body = Part().prism(low, mid, "HullGrey")  # 只取側面供貼附百葉
    for side in ("port", "stbd"):
        shell.louver(body[side], *((0.55, 0.92) if side == "port" else (0.08, 0.45)), 0.18, 0.72, 6)
    shell.louver(body["aft"], 0.2, 0.8, 0.25, 0.75, 6)
    # 上段黑色排煙罩與側排氣口
    hollow(suppressor, mid, high, "BootBlack")
    hood = Part().prism(mid, high, "BootBlack")
    for side in ("port", "stbd"):
        suppressor.panel(hood[side], 0.20, 0.80, 0.30, 0.78, "Recess", off=0.012, bevel=0.004)
        for i in range(5):
            u = 0.25 + i * 0.115
            suppressor.panel(hood[side], u, u + 0.03, 0.33, 0.75, "GunMetal", off=0.022)
    for s in (-0.085, 0.085):
        for f in (0.36, 0.60):
            uptakes.cyl((f, s, 1.24), (f, s, 1.88), 0.046, "EngineMetal", n=20)
            uptakes.revolve((f, s, 1.87), (-0.05, 0, 0.12), [(0, 0.060), (0.8, 0.054), (1, 0.058), (0.98, 0.046), (0.5, 0.044)],
                            "GunMetal", n=22)
            for z in (1.32, 1.58):
                uptakes.cyl((f, s, z), (f, s, z + 0.014), 0.054, "GunMetal", n=20)
    # 後段：後桅上段外擴的黑色罩，兩支排氣管在桅心前方
    hollow(shell_aft, (-1.53, -1.09, 1.85, 0.17, 0.16), (-1.49, -1.00, 2.08, 0.18, 0.17), "BootBlack")
    for s in (-0.07, 0.07):
        uptakes_aft.cyl((-1.10, s, 1.93), (-1.10, s, 2.09), 0.040, "EngineMetal", n=18)
        uptakes_aft.cyl((-1.10, s, 2.09), (-1.10, s, 2.13), 0.044, "GunMetal", r1=0.040, n=18)
    nested_group("Funnel", {"Fore": {"Shell": shell, "Suppressor": suppressor, "Uptakes": uptakes},
                            "Aft": {"Shell": shell_aft, "Uptakes": uptakes_aft}})


# ---------------------------------------------------------------- 武裝
def barrel(part, p, d, profile, mat="GunMetal", n=18):
    """profile = [(距離, 半徑)]"""
    length = profile[-1][0]
    part.revolve(p, d * length, [(x / length, r) for x, r in profile], mat, n)


def build_gun():
    shield, tube, cradle, trunnion, ring_base, magazine, hoist = (Part() for _ in range(7))
    f = 4.28
    z0 = deck_edge(f)[1] + 0.02
    el = math.radians(8)
    d = Vector((math.cos(el), 0, math.sin(el)))
    p = Vector((f + 0.14, 0, z0 + 0.225))

    # 砲盾：中空切角外殼（內壁 → 外壁連續放樣，底部開口）
    def ring(front, shoulder, rear, w_front, w_mid, w_rear, z, t=0.0):
        return [Vector((f + a, s, z0 + z)) for a, s in
                ((front - t, max(0.01, w_front - t)), (shoulder, w_mid - t), (rear + t, w_rear - t),
                 (rear + t, t - w_rear), (shoulder, t - w_mid), (front - t, min(-0.01, t - w_front)))]
    dims = [(0.21, 0.00, -0.23, 0.08, 0.175, 0.12, 0.055), (0.32, 0.00, -0.29, 0.055, 0.235, 0.14, 0.155),
            (0.11, -0.05, -0.22, 0.05, 0.115, 0.08, 0.375)]
    top = (*dims[2][:6], 0.363)
    shield.loft([ring(*top, t=0.012), ring(*dims[1], t=0.012), ring(*dims[0], t=0.012)] + [ring(*r) for r in dims],
                "HullGrey", bevel=0.003)
    shield.box(p + d * 0.075, (0.12, 0.085, 0.11), "Recess", pitch=el)
    shield.box((f - 0.12, 0, z0 + 0.385), (0.09, 0.085, 0.035), "UpperGrey")
    shield.box((f - 0.262, 0, z0 + 0.19), (0.05, 0.13, 0.13), "UpperGrey", pitch=0.35)

    # 散熱砲管：砲尾、套筒、環肋、收細砲身與砲口
    barrel(tube, p - d * 0.10, d, [(0, 0.034), (0.18, 0.034), (0.181, 0.044), (0.34, 0.040), (0.36, 0.030), (0.92, 0.0185),
                                   (0.93, 0.026), (1.00, 0.026), (1.005, 0.012), (0.98, 0.010)])
    for i in range(7):
        q = p + d * (0.27 + i * 0.045)
        tube.cyl(q, q + d * 0.014, 0.034 - i * 0.0012, "GunMetal", n=18)

    # 座圈
    ring_base.cyl((f, 0, z0 - 0.02), (f, 0, z0 + 0.03), 0.235, "UpperGrey", n=40)
    ring_base.cyl((f, 0, z0 + 0.03), (f, 0, z0 + 0.055), 0.205, "GunMetal", n=40)
    for i in range(20):
        a = 2 * math.pi * i / 20
        q = Vector((f + math.cos(a) * 0.22, math.sin(a) * 0.22, z0 + 0.03))
        ring_base.cyl(q, q + Vector((0, 0, 0.010)), 0.007, "GunMetal", n=6)
    for sgn in (1, -1):  # 耳軸支架
        trunnion.loft([[Vector((f + x, sgn * s, z0 + z)) for x, z in ((-0.07, 0.05), (0.13, 0.05), (0.065, 0.26), (0.005, 0.26))]
                    for s in (0.072, 0.092)], "EngineBlue", bevel=0.003)
        trunnion.cyl((f + 0.035, sgn * 0.060, z0 + 0.215), (f + 0.035, sgn * 0.108, z0 + 0.215), 0.028, "EngineMetal", n=20)
    c = Vector((f + 0.035, 0, z0 + 0.212))
    cradle.box(c - d * 0.02, (0.16, 0.105, 0.075), "EngineMetal", pitch=el)   # 搖架
    cradle.box(c - d * 0.135, (0.08, 0.085, 0.085), "GunMetal", pitch=el)     # 砲閂
    # 旋轉彈鼓：一圈直立砲彈
    drum = Vector((f - 0.135, 0, z0 + 0.055))
    magazine.cyl(drum, drum + Vector((0, 0, 0.018)), 0.098, "UpperGrey", n=28)
    for i in range(10):
        a = 2 * math.pi * i / 10
        q = drum + Vector((math.cos(a) * 0.076, math.sin(a) * 0.076, 0.018))
        magazine.cyl(q, q + Vector((0, 0, 0.055)), 0.015, "Bronze", n=12)
        magazine.cyl(q + Vector((0, 0, 0.055)), q + Vector((0, 0, 0.085)), 0.0135, "UpperGrey", r1=0.003, n=12)
    # 揚彈筒、供彈盤與左右擺臂（示意）
    hoist.cyl(drum, drum + Vector((0, 0, 0.13)), 0.032, "GunMetal", n=18)
    hoist.box(drum + Vector((0.01, 0, 0.082)), (0.012, 0.074, 0.014), "SignalOrange")
    hoist.box(drum + Vector((0.01, 0, 0.134)), (0.11, 0.052, 0.012), "EngineMetal")
    for sgn in (1, -1):
        hoist.box(drum + Vector((0.035, sgn * 0.052, 0.115)), (0.12, 0.010, 0.032), "EngineMetal", pitch=0.35)
    split_group("MainGun76mm", {"Shield": shield, "Barrel": tube, "Cradle": cradle, "Trunnion": trunnion,
                                "Ring": ring_base, "Magazine": magazine, "Hoist": hoist})


def build_sam():
    ring, cabin, arms, missiles = Part(), Part(), Part(), {1: Part(), -1: Part()}
    f, z0 = 3.02, 0.94
    ring.cyl((f, 0, z0), (f, 0, z0 + 0.03), 0.18, "UpperGrey", n=36)
    ring.cyl((f, 0, z0 + 0.03), (f, 0, z0 + 0.07), 0.15, "GunMetal", n=36)
    cab = cabin.prism((f - 0.14, f + 0.13, z0 + 0.07, 0.105, 0.085), (f - 0.11, f + 0.06, z0 + 0.33, 0.075, 0.06), "HullGrey")
    cabin.panel(cab["fwd"], 0.22, 0.78, 0.45, 0.82, "Glass")
    cabin.door(cab["aft"], 0.25, 0.75, 0.1, 0.8)
    arms.cyl((f, -0.19, z0 + 0.25), (f, 0.19, z0 + 0.25), 0.036, "UpperGrey")
    el = math.radians(15)
    d, up = Vector((math.cos(el), 0, math.sin(el))), Vector((-math.sin(el), 0, math.cos(el)))
    for s in (-0.19, 0.19):
        c = Vector((f, s, z0 + 0.26))
        part = missiles[1 if s > 0 else -1]
        arms.box(c, (0.40, 0.034, 0.055), "UpperGrey", pitch=el)
        for k in (-1, 1):
            m = c + up * (0.064 * k)
            for x in (-0.12, 0.10):
                arms.box(c + up * (0.036 * k) + d * x, (0.05, 0.02, 0.03), "GunMetal", pitch=el)
            part.revolve(m - d * 0.29, d * 0.64, [(0, 0.018), (0.02, 0.024), (0.86, 0.024), (0.93, 0.020), (0.98, 0.010), (1, 0.003)],
                         "RadomeWhite", n=18)
            part.cyl(m + d * 0.26, m + d * 0.315, 0.0248, "GunMetal", r1=0.0190, n=18)
            part.cyl(m + d * 0.05, m + d * 0.065, 0.0252, "MarkYellow", n=18)
            for at, span in ((-0.24, 0.15), (0.17, 0.095)):
                part.box(m + d * at, (0.07, span, 0.005), "UpperGrey", pitch=el, bevel=0)
                part.box(m + d * at, (0.07, 0.005, span * 0.78), "UpperGrey", pitch=el, bevel=0)
    split_group("AirDefenseLauncher", {"Ring": ring, "Cabin": cabin, "Arms": arms,
                                       "MissilesPort": missiles[1], "MissilesStbd": missiles[-1]})


def build_ssm():
    root = make_root("AntiShipMissiles", Vector((-0.47, 0, 0.90)))
    for side, sgn in (("Port", 1), ("Stbd", -1)):
        fc = -0.20 if sgn > 0 else -0.74
        cover, missile, box, saddle = (Part() for _ in range(4))
        el = math.radians(17) * sgn
        out = Vector((0, math.cos(el), math.sin(el))) * sgn
        upv = Vector((0, -math.sin(el), math.cos(el)))
        fwd = Vector((1, 0, 0))
        c = Vector((fc, 0, 0.90))

        def slab(part, center, size, mat, bevel=None):
            part.box(center, size, mat, pitch=el, axis="f", bevel=bevel)

        def frame(part, center, half_f, half_u, bar, thick, mat):
            """套在箱體外圍的中空矩形框。"""
            for k in (-1, 1):
                slab(part, center + upv * (k * (half_u + bar / 2)), (half_f * 2 + bar * 2, thick, bar), mat, 0)
                slab(part, center + fwd * (k * (half_f + bar / 2)), (bar, thick, half_u * 2), mat, 0)
        for i in (-1, 1):
            for k in (-1, 1):
                b = c + fwd * (i * 0.108) + upv * (k * 0.098)

                def rect(a, hf, hu):
                    return [b + out * a + fwd * (x * hf) + upv * (y * hu) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
                # 發射箱：前端開口的中空方管，內壁為暗色
                box.loft([rect(-0.49, 0.0975, 0.0875), rect(0.49, 0.0975, 0.0875), rect(0.49, 0.086, 0.076),
                          rect(-0.47, 0.086, 0.076)], "UpperGrey")
                box.loft([rect(-0.468, 0.0858, 0.0758), rect(0.47, 0.0858, 0.0758), rect(0.47, 0.0845, 0.0745),
                          rect(-0.466, 0.0845, 0.0745)], "Recess")
                for a in (-0.36, -0.18, 0.0, 0.18, 0.36):  # 補強肋
                    frame(box, b + out * a, 0.0975, 0.0875, 0.006, 0.022, "HullGrey")
                slab(box, b - out * 0.496, (0.15, 0.02, 0.13), "Recess")
                slab(box, b + fwd * (i * 0.099), (0.008, 0.60, 0.018), "GunMetal", 0)
                # 防爆蓋：框、蓋板與十字壓痕
                slab(cover, b + out * 0.503, (0.18, 0.024, 0.16), "HullGrey")
                slab(cover, b + out * 0.515, (0.145, 0.018, 0.125), "RadomeWhite")
                slab(cover, b + out * 0.525, (0.145, 0.004, 0.006), "UpperGrey", 0)
                slab(cover, b + out * 0.525, (0.006, 0.004, 0.125), "UpperGrey", 0)
                slab(cover, b + out * 0.503 + upv * (k * 0.084), (0.10, 0.030, 0.014), "GunMetal", 0)  # 鉸鏈
                # 雄風二型：助推器、彈體、尖拱彈頭、彈翼與尾翼
                r = 0.036
                tail = b - out * 0.44
                missile.revolve(tail, out * 0.90, [(0, 0.026), (0.02, 0.033), (0.20, 0.033), (0.215, r), (0.80, r), (0.87, 0.032),
                                                   (0.93, 0.023), (0.98, 0.010), (1, 0.003)], "RadomeWhite", n=24)
                missile.revolve(tail + out * 0.705, out * 0.012, [(0, r + 0.001), (1, r + 0.001)], "MarkYellow", n=24)
                missile.revolve(tail + out * 0.190, out * 0.014, [(0, r + 0.001), (1, r + 0.001)], "GunMetal", n=24)
                missile.revolve(tail - out * 0.012, out * 0.014, [(0, 0.024), (1, 0.024)], "GunMetal", n=18)
                slab(missile, b + out * 0.03 - upv * 0.040, (0.030, 0.17, 0.018), "UpperGrey")  # 進氣道
                for at, span, chord in ((0.02, 0.070, 0.15), (0.24, 0.056, 0.07), (0.44, 0.062, 0.10)):
                    for q in range(4):  # X 形翼面
                        a = math.pi / 4 + q * math.pi / 2
                        e = fwd * math.cos(a) + upv * math.sin(a)
                        n = fwd * -math.sin(a) + upv * math.cos(a)
                        base = tail + out * at
                        missile.loft([[base + e * 0.030 + n * h, base + out * chord + e * 0.030 + n * h,
                                       base + out * (chord * 0.55) + e * span + n * h, base + e * span + n * h]
                                      for h in (-0.002, 0.002)], "UpperGrey")
        for a in (-0.3, 0.3):  # 鞍座外框、箱間隔條與支腿
            frame(saddle, c + out * a, 0.2115, 0.1915, 0.014, 0.034, "HullGrey")
            slab(saddle, c + out * a, (0.018, 0.034, 0.37), "HullGrey", 0)
            slab(saddle, c + out * a, (0.41, 0.034, 0.018), "HullGrey", 0)
            foot = c + out * a - upv * 0.20
            saddle.box((fc, foot.y, (foot.z + 0.645) / 2), (0.38, 0.05, foot.z - 0.645 + 0.02), "HullGrey")
            for i in (-0.16, 0.16):
                saddle.cyl((fc + i, foot.y - 0.08, 0.645), (fc + i, foot.y, foot.z + 0.01), 0.012, "GunMetal", n=8)
        split_group(f"AntiShipMissiles_{side}", {"Cover": cover, "Missile": missile, "Box": box, "Saddle": saddle}, root)


BOFORS_F, BOFORS_S = -3.38, 0.67  # 機庫兩側砲座中心
SPONSON_Z = 1.16                  # 砲座平台頂面


def build_bofors():
    def make(sgn):
        guard, tube, body, clip, mount = (Part() for _ in range(5))
        f, s, z = BOFORS_F, sgn * BOFORS_S, SPONSON_Z
        mount.cyl((f, s, z), (f, s, z + 0.03), 0.115, "UpperGrey", n=32)
        mount.cyl((f, s, z + 0.03), (f, s, z + 0.06), 0.09, "GunMetal", n=32)
        yaw = sgn * math.radians(118)  # 指向艉外側，艉方視角可看清砲管
        h = Vector((math.cos(yaw), math.sin(yaw), 0))
        w = Vector((-h.y, h.x, 0))
        up = Vector((0, 0, 1))
        c = Vector((f, s, z + 0.06))
        # 斜面護盾：左右兩片，中央留砲身縫
        for k in (1, -1):
            shield = [c + h * x + w * (k * y) + up * v for x, y, v in
                      ((0.105, 0.026, 0), (0.075, 0.120, 0), (0.045, 0.105, 0.19), (0.065, 0.026, 0.215))]
            guard.loft([shield, [q - h * 0.012 for q in shield]], "HullGrey")
            side = [c + h * x + w * (k * y) + up * v for x, y, v in
                    ((0.075, 0.120, 0), (-0.09, 0.112, 0), (-0.06, 0.100, 0.12), (0.045, 0.105, 0.19))]
            guard.loft([side, [q - w * (k * 0.012) for q in side]], "HullGrey")
            mount.box(c + w * (k * 0.045) + up * 0.075, (0.13, 0.018, 0.14), "UpperGrey", yaw=yaw)
        el = math.radians(12)
        d = h * math.cos(el) + up * math.sin(el)
        q = c + up * 0.125
        body.box(q - h * 0.03, (0.19, 0.06, 0.075), "GunMetal", yaw=yaw)
        clip.box(q - h * 0.03 + up * 0.065, (0.07, 0.045, 0.07), "UpperGrey", yaw=yaw)  # 供彈匣
        barrel(tube, q + d * 0.05, d, [(0, 0.022), (0.08, 0.020), (0.09, 0.013), (0.37, 0.0095), (0.38, 0.018), (0.44, 0.022),
                                    (0.442, 0.010)], n=14)
        for i in range(5):  # 復進簧環
            r = q + d * (0.075 + i * 0.022)
            tube.cyl(r, r + d * 0.010, 0.0245, "GunMetal", n=14)
        mount.box(c - h * 0.10 + w * 0.05 + up * 0.06, (0.05, 0.05, 0.02), "Rubber", yaw=yaw)
        for i in (-1, 0, 1):  # 供彈匣內的砲彈
            clip.cyl(q - h * (0.03 - i * 0.02) + up * 0.095, q - h * (0.03 - i * 0.02) + up * 0.118, 0.008, "Bronze", n=10)
        return {"Shield": guard, "Barrel": tube, "Body": body, "Magazine": clip, "Mount": mount}
    paired_group("Bofors40mmGuns", make)


def build_ciws():
    radome, search, tracker, gun, drum, base = (Part() for _ in range(6))
    f, z0 = -2.86, 1.355
    base.prism((f - 0.19, f + 0.19, z0, 0.19, 0.19), (f - 0.16, f + 0.16, z0 + 0.07, 0.16, 0.16), "UpperGrey")
    base.cyl((f, 0, z0 + 0.07), (f, 0, z0 + 0.11), 0.13, "GunMetal", n=32)
    for s in (-0.112, 0.112):
        base.loft([[Vector((f + a, s + d, z0 + z)) for a, z in
                    ((-0.10, 0.10), (0.10, 0.10), (0.065, 0.36), (-0.045, 0.36))] for d in (-0.018, 0.018)],
                  "RadomeWhite", bevel=0.005)
        base.cyl((f, s * 1.0, z0 + 0.25), (f, s * 1.26, z0 + 0.25), 0.038, "UpperGrey", n=18)
    # 砲身座：後方留出機砲與彈鼓的安裝槽
    base.box((f + 0.09, 0, z0 + 0.21), (0.10, 0.17, 0.15), "RadomeWhite")
    base.box((f + 0.036, 0, z0 + 0.21), (0.012, 0.15, 0.13), "Recess", bevel=0)
    base.box((f + 0.01, 0, z0 + 0.283), (0.17, 0.17, 0.014), "RadomeWhite")
    for s in (-0.088, 0.088):
        base.box((f - 0.03, s, z0 + 0.225), (0.17, 0.010, 0.10), "RadomeWhite")
    # 彈鼓
    drum.cyl((f - 0.045, -0.078, z0 + 0.175), (f - 0.045, 0.078, z0 + 0.175), 0.068, "UpperGrey", n=28)
    for s in (-0.079, 0.071):
        drum.cyl((f - 0.045, s, z0 + 0.175), (f - 0.045, s + 0.008, z0 + 0.175), 0.071, "GunMetal", n=28)
    # 機砲總成：砲尾、六管與束環（朝艦艉）
    el = math.radians(9)
    d = Vector((-math.cos(el), 0, math.sin(el)))
    p = Vector((f - 0.11, 0, z0 + 0.225))
    gun.box(p + d * -0.045, (0.12, 0.09, 0.08), "GunMetal", pitch=-el)
    gun.cyl(p, p + d * 0.09, 0.050, "GunMetal", n=20)
    side, up = Vector((0, 1, 0)), Vector((math.sin(el), 0, math.cos(el)))
    for i in range(6):
        a = i * math.pi / 3
        o = side * (math.cos(a) * 0.026) + up * (math.sin(a) * 0.026)
        gun.cyl(p + o, p + o + d * 0.33, 0.0095, "GunMetal", n=10)
    for x in (0.17, 0.29):
        gun.cyl(p + d * x, p + d * (x + 0.016), 0.040, "GunMetal", n=20)
    base.box((f - 0.11, 0, z0 + 0.32), (0.06, 0.07, 0.05), "GunMetal")
    # 雷達罩：中空薄殼（內壁 → 外壁）
    prof = [(0.03, 0.085), (0.07, 0.105), (0.66, 0.105), (0.78, 0.098), (0.88, 0.078), (0.96, 0.044), (1, 0.008)]
    inner = [(t - 0.02 * t, max(0.004, r - 0.006)) for t, r in prof]
    radome.revolve((f, 0, z0 + 0.29), (0, 0, 0.33), inner[::-1] + prof, "RadomeWhite", n=40)
    radome.cyl((f, 0, z0 + 0.375), (f, 0, z0 + 0.383), 0.1065, "UpperGrey", n=40)
    # 罩內天線：下方追蹤碟面、上方旋轉搜索天線
    tracker.cyl((f, 0, z0 + 0.290), (f, 0, z0 + 0.312), 0.074, "EngineMetal", n=28)
    for s in (-0.070, 0.070):
        tracker.box((f + 0.01, s, z0 + 0.365), (0.036, 0.010, 0.12), "EngineMetal")
    tracker.cyl((f + 0.01, -0.072, z0 + 0.385), (f + 0.01, 0.072, z0 + 0.385), 0.010, "GunMetal", n=12)
    tracker.box((f + 0.022, 0, z0 + 0.385), (0.05, 0.07, 0.07), "Recess")
    tracker.revolve((f + 0.0, 0, z0 + 0.385), (-0.050, 0, 0),
                    [(0, 0.018), (0.4, 0.044), (1, 0.060), (0.93, 0.055), (0.45, 0.036), (0.25, 0.008)], "EngineMetal", n=32)
    tracker.cyl((f - 0.01, 0, z0 + 0.385), (f - 0.058, 0, z0 + 0.385), 0.006, "Recess", n=8)
    tracker.cyl((f - 0.056, 0, z0 + 0.385), (f - 0.062, 0, z0 + 0.385), 0.014, "Recess", n=14)
    tracker.box((f + 0.01, 0, z0 + 0.432), (0.05, 0.15, 0.012), "EngineMetal")
    search.cyl((f, 0, z0 + 0.432), (f, 0, z0 + 0.462), 0.020, "GunMetal", n=16)
    search.box((f - 0.012, 0, z0 + 0.495), (0.030, 0.150, 0.066), "Recess")
    for k in range(4):  # 搜索天線的開槽波導
        search.box((f - 0.029, 0, z0 + 0.473 + k * 0.0147), (0.005, 0.136, 0.006), "EngineMetal", bevel=0)
    split_group("CIWSPhalanx", {"Radome": radome, "SearchAntenna": search, "Tracker": tracker, "Gun": gun,
                                "Drum": drum, "Base": base})


def build_torpedo():
    def make(sgn):
        mount, tubes = Part(), {k: Part() for k in ("TubeOuter", "TubeInner", "TubeTop")}
        f, s, z = -3.99, sgn * 0.595, DECK_Z  # 機庫旁的飛行甲板角落，管口朝艉
        mount.box((f, s, z + 0.008), (0.36, 0.18, 0.016), "UpperGrey")
        mount.cyl((f, s, z + 0.012), (f, s, z + 0.034), 0.062, "GunMetal", n=24)
        r = 0.031
        for p, ds, dz in zip(tubes.values(), (0.034, -0.034, 0.0), (0.066, 0.066, 0.066 + 0.0595)):
            q = Vector((f + 0.27, s + sgn * ds, z + dz))
            p.revolve(q, (-0.54, 0, 0), [(0, 0.022), (0.03, r + 0.003), (0.10, r + 0.003), (0.11, r), (0.88, r), (0.89, r + 0.003),
                                        (0.97, r + 0.003), (1.0, r), (0.99, 0.025), (0.95, 0.023)], "RadomeWhite", n=22)
            p.revolve(q - Vector((0.50, 0, 0)), (-0.035, 0, 0), [(0, 0.024), (0.6, 0.018), (1, 0.005)], "SignalOrange", n=16)
        for x in (-0.12, 0.10):  # 束帶
            mount.box((f + x, s, z + 0.066), (0.022, 0.138, 0.012), "GunMetal", bevel=0)
            for k in (1, -1):
                mount.cyl((f + x, s + k * 0.066, z + 0.07), (f + x, s + k * 0.012, z + 0.158), 0.006, "GunMetal", n=8)
        mount.box((f - 0.03, s + sgn * 0.076, z + 0.045), (0.09, 0.024, 0.04), "UpperGrey")
        return {**tubes, "Mount": mount}
    paired_group("TorpedoTubes", make)


def build_decoy():
    def make(sgn):
        p, trunnion, turntable = Part(), Part(), Part()
        f, s, z = 0.985, sgn * 0.385, 1.54
        turntable.cyl((f, s, z - 0.004), (f, s, z + 0.03), 0.085, "UpperGrey", n=28)
        turntable.box((f, s, z + 0.038), (0.26, 0.12, 0.018), "UpperGrey")
        for x in (-0.119, 0.119):  # 耳軸支架
            trunnion.box((f + x, s, z + 0.105), (0.016, 0.08, 0.13), "UpperGrey")
            trunnion.cyl((f + x * 0.93, s, z + 0.152), (f + x * 1.09, s, z + 0.152), 0.022, "GunMetal", n=16)
        el = math.radians(40) * sgn
        out, upv = Vector((0, math.cos(el), math.sin(el))) * sgn, Vector((0, -math.sin(el), math.cos(el)))
        c = Vector((f, s, z + 0.155))
        p.box(c - out * 0.02, (0.216, 0.10, 0.146), "HullGrey", pitch=el, axis="f")
        p.box(c + out * 0.031, (0.204, 0.006, 0.134), "Recess", pitch=el, axis="f", bevel=0)
        # 2 列 × 5 只矩形套筒箱，箱間留縫，箱口為矩形蓋板
        for i in range(-2, 3):
            for k in (-1, 1):
                q = c + Vector((i * 0.041, 0, 0)) + upv * (k * 0.034)
                p.box(q + out * 0.055, (0.035, 0.075, 0.060), "UpperGrey", pitch=el, axis="f", bevel=0.003)
                p.box(q + out * 0.094, (0.027, 0.006, 0.050), "HullGrey", pitch=el, axis="f", bevel=0)
        return {"Boxes": p, "Trunnion": trunnion, "Turntable": turntable}
    paired_group("DecoyLaunchers", make)


def build_rhib():
    def make(sgn):
        hull, tubes, console, outboard, davit = (Part() for _ in range(5))
        a, b = (LEVELS[TOP][0] + (LEVELS[TOP][1] - LEVELS[TOP][0]) * k / STATIONS for k in RHIB_K)
        fc, s, z = (a + b) / 2, sgn * 0.615, 0.408
        # V 底艇身
        def ring(f, w, zk, zt):
            return [Vector((f, s, z + zk)), Vector((f, s + w, z + (zk + zt) / 2)), Vector((f, s + w, z + zt)),
                    Vector((f, s - w, z + zt)), Vector((f, s - w, z + (zk + zt) / 2))]
        hull.loft([ring(fc - 0.36, 0.062, 0.016, 0.066), ring(fc + 0.10, 0.062, 0.016, 0.066),
                ring(fc + 0.28, 0.040, 0.030, 0.070), ring(fc + 0.38, 0.006, 0.060, 0.076)], "UpperGrey")
        # 深灰充氣浮筒
        for k in (1, -1):
            tubes.wire([(fc - 0.40, s + k * 0.070, z + 0.068), (fc + 0.12, s + k * 0.070, z + 0.068),
                    (fc + 0.27, s + k * 0.054, z + 0.072), (fc + 0.36, s + k * 0.022, z + 0.080),
                    (fc + 0.395, s, z + 0.084)], 0.027, "Rubber", n=14)
            tubes.revolve((fc - 0.40, s + k * 0.070, z + 0.068), (-0.04, 0, 0), [(0, 0.027), (0.6, 0.02), (1, 0.004)], "Rubber", n=14)
            for x in (-0.30, -0.12, 0.06):
                tubes.cyl((fc + x, s + k * 0.070, z + 0.068), (fc + x + 0.014, s + k * 0.070, z + 0.068), 0.0282, "SignalOrange", n=14)
        # 駕駛台、座椅、舷外機
        console.box((fc - 0.04, s, z + 0.100), (0.07, 0.055, 0.065), "RadomeWhite")
        console.box((fc - 0.015, s, z + 0.138), (0.01, 0.05, 0.022), "Glass", bevel=0)
        console.box((fc - 0.15, s, z + 0.085), (0.08, 0.05, 0.035), "Rubber")
        outboard.box((fc - 0.40, s, z + 0.098), (0.05, 0.045, 0.07), "GunMetal")
        outboard.box((fc - 0.415, s, z + 0.045), (0.022, 0.014, 0.06), "GunMetal")
        outboard.cyl((fc - 0.425, s, z + 0.022), (fc - 0.438, s, z + 0.022), 0.018, "Bronze", n=14)
        # 簡易吊架：內側立柱、上臂與吊索
        for x in (-0.27, 0.20):
            inner = s - sgn * 0.165
            davit.cyl((fc + x, inner, z + 0.002), (fc + x, inner, z + 0.165), 0.012, "UpperGrey", n=10)
            davit.cyl((fc + x, inner, z + 0.165), (fc + x, s + sgn * 0.02, z + 0.165), 0.010, "UpperGrey", n=10)
            davit.cyl((fc + x, s, z + 0.165), (fc + x, s, z + 0.06), 0.0035, "GunMetal", n=6)
            davit.box((fc + x, s, z + 0.008), (0.03, 0.15, 0.014), "UpperGrey")
        return {"Hull": hull, "Tubes": tubes, "Console": console, "Outboard": outboard, "Davit": davit}
    paired_group("RHIBBoats", make)


# ---------------------------------------------------------------- 航空設施
DECK_Z = 0.665
PAD_F = -4.80  # H 圈圓心，同時是直升機主旋翼軸


def build_hangar():
    part, nav = Part(), Part()
    # 機庫本體：以側壁／屋頂／門楣圍出真實內凹空間
    def slab(ring0, ring1, mat="HullGrey", bevel=0.006):
        part.loft([ring0, ring1], mat, bevel)
    fa, ft, ff = -3.72, -3.66, -2.29
    wb, wt, zb, zt, door = 0.56, 0.49, 0.645, 1.34, 0.355
    for sgn in (1, -1):
        slab([Vector((f, sgn * s, zb)) for f, s in ((fa, door), (ff, door), (ff, wb), (fa, wb))],
             [Vector((f, sgn * s, zt)) for f, s in ((ft, door), (ff, door), (ff, wt), (ft, wt))])
    lintel = 1.16
    fl = lerp(fa, ft, (lintel - zb) / (zt - zb))
    slab([Vector((f, s, lintel)) for f, s in ((fl, -0.36), (ff, -0.36), (ff, 0.36), (fl, 0.36))],
         [Vector((f, s, zt)) for f, s in ((ft, -0.36), (ff, -0.36), (ff, 0.36), (ft, 0.36))])
    roller = -3.50  # 捲門退縮位置，形成門洞深度
    part.box((roller - 0.01, 0, 0.90), (0.02, 0.72, 0.53), "UpperGrey", bevel=0)
    for i in range(13):
        part.box((roller - 0.026, 0, 0.672 + i * 0.039), (0.016, 0.70, 0.030), "UpperGrey", bevel=0.004)
    for sgn in (1, -1):
        part.box((roller - 0.05, sgn * 0.345, 0.90), (0.05, 0.022, 0.53), "GunMetal")
    part.prism((-3.62, -2.31, 1.335, 0.47, 0.47), (-3.62, -2.31, 1.355, 0.47, 0.47), "DeckGrey", bevel=0)
    # 門框警示色與門楣燈條
    for sgn in (1, -1):
        for i in range(8):
            z = 0.68 + i * 0.058
            f = lerp(fa, ft, (z - zb) / (zt - zb))
            part.box((f - 0.004, sgn * 0.375, z), (0.012, 0.022, 0.044), "MarkYellow" if i % 2 else "Recess", bevel=0)
    face = (Vector((fa, -wb, zb)), Vector((fa, wb, zb)), Vector((ft, wt, zt)), Vector((ft, -wt, zt)), Vector((-3, 0, 1)))
    for i in range(5):
        part.panel(face, 0.24 + i * 0.12, 0.28 + i * 0.12, 0.80, 0.84, "LampAmber", off=0.022)
    part.panel(face, 0.44, 0.56, 0.88, 0.96, "Recess", off=0.012)
    part.panel(face, 0.45, 0.50, 0.89, 0.95, "LampGreen", off=0.018)
    part.panel(face, 0.50, 0.55, 0.89, 0.95, "LampAmber", off=0.018)
    # 兩側附屬艙
    for sgn in (1, -1):
        side = part.prism((-3.60, -2.29, 0.645, 0.115, 0.115), (-3.50, -2.29, 1.14, 0.06, 0.06), "HullGrey", s=sgn * 0.585)
        port = sgn > 0
        q = side["port" if port else "stbd"]
        part.door(q, *((0.80, 0.88) if port else (0.12, 0.20)), 0.08, 0.72)
        part.louver(q, *((0.22, 0.52) if port else (0.48, 0.78)), 0.38, 0.80, 6)
        part.door(side["aft"], 0.25, 0.75, 0.06, 0.80)
        part.rail([(-3.60, sgn * 0.455, 1.355), (-2.33, sgn * 0.455, 1.355)], h=0.09, step=0.16)
        # 40 公厘砲座平台：架在附屬艙頂、向舷外懸挑，下方以三角肘板支撐
        f0, f1, s0, s1 = BOFORS_F - 0.18, BOFORS_F + 0.18, 0.50, 0.82
        part.loft([[Vector((f, sgn * s, zz)) for f, s in ((f0, s0), (f1, s0), (f1, s1), (f0, s1))]
                   for zz in (1.125, SPONSON_Z)], "UpperGrey", bevel=0.004)
        for f in (f0 + 0.02, f1 - 0.02):
            part.loft([[Vector((f + d, sgn * s, zz)) for s, zz in ((0.63, 1.13), (0.80, 1.13), (0.66, 0.96))]
                       for d in (-0.008, 0.008)], "HullGrey")
        part.rail([(f1 - 0.01, sgn * 0.54, SPONSON_Z), (f1 - 0.01, sgn * 0.81, SPONSON_Z),
                   (f0 + 0.01, sgn * 0.81, SPONSON_Z), (f0 + 0.01, sgn * 0.54, SPONSON_Z)], h=0.06, step=0.14)
    # 飛行管制室
    cab = part.prism((-3.64, -3.36, 1.35, 0.13, 0.13), (-3.60, -3.38, 1.52, 0.10, 0.10), "HullGrey", s=-0.27)
    part.panel(cab["aft"], 0.08, 0.92, 0.38, 0.84, "Glass", bevel=0.003)
    for q in ("port", "stbd"):
        part.panel(cab[q], 0.15, 0.85, 0.38, 0.84, "Glass", bevel=0.003)
    # 進場導引燈（穩定平台＋三色燈）
    part.cyl((-3.56, 0.27, 1.355), (-3.56, 0.27, 1.42), 0.03, "UpperGrey", n=16)
    part.box((-3.57, 0.27, 1.455), (0.09, 0.14, 0.07), "GunMetal")
    for i, m in enumerate(("SignalOrange", "LampAmber", "LampGreen")):
        part.cyl((-3.61, 0.225 + i * 0.045, 1.455), (-3.622, 0.225 + i * 0.045, 1.455), 0.017, m, n=14)

    # 飛行甲板面板（分解時標線跟著此節點移動）
    n = 16
    rings = []
    for k in range(n + 1):
        f = lerp(-5.93, -3.60, k / n)
        b = deck_edge(f)[0] - 0.035
        rings.append([Vector((f, s, z)) for s, z in ((-b, 0.6435), (b, 0.6435), (b, DECK_Z), (-b, DECK_Z))])
    part.loft(rings, "DeckGrey")
    z = DECK_Z + 0.003

    def decal(ring, mat):
        part.loft([[p - Vector((0, 0, 0.006)) for p in ring], ring], mat)

    def strip(f0, s0, f1, s1, w=0.028, mat="MarkWhite"):
        a, b = Vector((f0, s0, z)), Vector((f1, s1, z))
        d = (b - a).normalized()
        q = Vector((-d.y, d.x, 0)) * w / 2
        decal([a + q, b + q, b - q, a - q], mat)

    def circle(cf, r, w, mat, a_from=0.0, a_to=2 * math.pi, seg=56):
        for i in range(seg):
            a0, a1 = lerp(a_from, a_to, i / seg), lerp(a_from, a_to, (i + 1) / seg)
            decal([Vector((cf + rr * math.cos(a), rr * math.sin(a), z))
                   for rr, a in ((r, a0), (r, a1), (r - w, a1), (r - w, a0))], mat)
    cf = PAD_F
    circle(cf, 0.55, 0.034, "MarkWhite")
    circle(cf, 0.485, 0.018, "MarkYellow")
    for s in (-0.19, 0.19):
        strip(cf - 0.29, s, cf + 0.29, s, 0.08)
    strip(cf, -0.15, cf, 0.15, 0.08)
    for s in (-0.585, 0.585):
        strip(-5.84, s, -3.86, s, 0.026)
    for f in (-5.84, -3.86):
        strip(f, -0.598, f, 0.598, 0.026)
    for f in (-5.76, -5.60, -5.44):
        strip(f, 0, f + 0.09, 0, 0.026, "MarkYellow")
    for f in (-4.18, -4.02):
        strip(f, 0, f + 0.09, 0, 0.026, "MarkYellow")
    for sgn in (1, -1):  # 斜向進場導引線
        strip(-5.80, sgn * 0.56, -5.36, sgn * 0.12, 0.022, "MarkYellow")
        for i in range(6):  # 甲板邊燈（魚雷管之前）
            f = -5.80 + i * 0.26
            part.cyl((f, sgn * 0.622, DECK_Z), (f, sgn * 0.622, DECK_Z + 0.012), 0.012,
                     "LampGreen" if i % 2 else "LampAmber", n=10)
        for f in (cf - 0.30, cf + 0.30):  # 繫留孔
            for s in (0.32,):
                part.cyl((f, sgn * s, DECK_Z), (f, sgn * s, DECK_Z + 0.003), 0.014, "GunMetal", n=12)
    # 飛行甲板左側末端的 20V90，用於直升機進場管制
    nav_radar(nav, -5.80, 0.46, DECK_Z, 0.14)
    split_group("HangarAndHelideck", {"body": part, "NavRadar": nav})


def build_helicopter():
    """S-70C(M) 風格化縮比；機首朝艦艏，停放於 H 圈。"""
    part, rotor, tail_rotor, gear, door = (Part() for _ in range(5))
    f0, z0 = PAD_F, DECK_Z + 0.003  # f0 = 主旋翼軸

    # 斷面：(相對 f, 半寬, 底 z, 頂 z, 圓角)
    def section(x, w, zb, zt, k=0.35):
        h = zt - zb
        half = [(0.0, zb), (w * (1 - k), zb), (w, zb + h * k * 0.8), (w * 0.97, zt - h * k), (w * (1 - k) * 0.9, zt), (0.0, zt)]
        pts = [(s, z) for s, z in half] + [(-s, z) for s, z in reversed(half[1:-1])]
        return [Vector((f0 + x, s, z0 + z)) for s, z in pts]
    part.loft([section(0.625, 0.018, 0.130, 0.165), section(0.595, 0.065, 0.098, 0.195), section(0.52, 0.100, 0.080, 0.235),
               section(0.42, 0.116, 0.072, 0.300), section(0.33, 0.122, 0.070, 0.335), section(0.10, 0.124, 0.070, 0.340),
               section(-0.24, 0.122, 0.072, 0.335), section(-0.36, 0.100, 0.115, 0.320), section(-0.48, 0.060, 0.175, 0.295),
               section(-0.72, 0.042, 0.205, 0.280), section(-0.93, 0.030, 0.225, 0.272)], "HeliNavy")
    # 座艙玻璃：前風擋與側窗貼合機身斷面
    for sgn in (1, -1):
        wind = [(0.525, 0.008, 0.240), (0.518, 0.074, 0.238), (0.425, 0.078, 0.304), (0.425, 0.008, 0.307)]
        part.loft([[Vector((f0 + a + o, sgn * s, z0 + z + o)) for a, s, z in wind] for o in (-0.02, 0.006)], "Glass")
        for a0, a1, z1 in ((0.405, 0.505, 0.215), (0.285, 0.392, 0.250)):
            win = [(a0, 0.160), (a1, 0.160), (lerp(a0, a1, 0.75), z1), (a0, z1)]
            part.loft([[Vector((f0 + a, sgn * s, z0 + z)) for a, z in win]
                       for s in (0.085, 0.1235 if a0 < 0.3 else 0.119)], "Glass")
        # 艙門、側窗與標誌條
        panel = door if sgn > 0 else part  # 左舷艙門可拆，門後留暗色門洞
        if sgn > 0:
            part.box((f0 + 0.02, 0.1240, z0 + 0.185), (0.225, 0.004, 0.185), "Recess", bevel=0)
        panel.box((f0 + 0.02, sgn * 0.123, z0 + 0.185), (0.24, 0.010, 0.20), "HeliNavy", bevel=0.003)
        for a in (-0.03, 0.07):
            panel.box((f0 + a, sgn * 0.1275, z0 + 0.225), (0.065, 0.008, 0.065), "Glass", bevel=0.002)
        part.cyl((f0 - 0.17, sgn * 0.118, z0 + 0.225), (f0 - 0.17, sgn * 0.1255, z0 + 0.225), 0.030, "MarkWhite", n=20)
        part.cyl((f0 - 0.17, sgn * 0.118, z0 + 0.225), (f0 - 0.17, sgn * 0.1268, z0 + 0.225), 0.020, "Glass", n=20)
        # 發動機艙與排氣
        part.revolve((f0 + 0.24, sgn * 0.070, z0 + 0.365), (-0.46, 0, -0.01),
                     [(0, 0.026), (0.05, 0.040), (0.6, 0.046), (0.9, 0.038), (1, 0.034)], "HeliNavy", n=18)
        part.cyl((f0 + 0.241, sgn * 0.070, z0 + 0.365), (f0 + 0.246, sgn * 0.070, z0 + 0.365), 0.024, "Recess", n=16)
        part.cyl((f0 - 0.20, sgn * 0.075, z0 + 0.356), (f0 - 0.26, sgn * 0.092, z0 + 0.362), 0.030, "GunMetal", n=16)
        # 主起落架與輪胎
        hub = Vector((f0 + 0.30, sgn * 0.155, z0 + 0.034))
        gear.cyl((f0 + 0.30, sgn * 0.10, z0 + 0.115), hub, 0.012, "UpperGrey", n=10)
        gear.cyl((f0 + 0.18, sgn * 0.105, z0 + 0.110), hub, 0.009, "UpperGrey", n=10)
        gear.cyl(hub - Vector((0, 0.016, 0)), hub + Vector((0, 0.016, 0)), 0.034, "Rubber", n=22)
        gear.cyl(hub - Vector((0, 0.018, 0)), hub + Vector((0, 0.018, 0)), 0.016, "UpperGrey", n=14)
        # 掛架與魚雷／副油箱
        part.box((f0 - 0.02, sgn * 0.150, z0 + 0.115), (0.07, 0.07, 0.018), "HeliNavy")
        part.revolve((f0 + 0.14, sgn * 0.180, z0 + 0.092), (-0.32, 0, 0), [(0, 0.004), (0.06, 0.018), (0.85, 0.018), (1, 0.006)],
                     "RadomeWhite", n=16)
        # 水平尾翼
        part.loft([[Vector((f0 + a, sgn * s, z0 + z)) for a, z in ((x0, 0.252), (x0 - 0.05, 0.258), (x1, 0.252), (x0 - 0.05, 0.246))]
                   for s, x0, x1 in ((0.0, -0.80, -0.93), (0.20, -0.83, -0.92))], "HeliNavy")
    # 旋翼塔、聲納浮標雷達罩、尾輪
    part.prism((f0 - 0.20, f0 + 0.20, z0 + 0.33, 0.065, 0.055), (f0 - 0.12, f0 + 0.10, z0 + 0.405, 0.045, 0.040), "HeliNavy")
    part.revolve((f0 + 0.22, 0, z0 + 0.072), (0, 0, -0.030), [(0, 0.085), (0.7, 0.080), (1, 0.05)], "Rubber", n=28)
    tail = Vector((f0 - 0.40, 0, z0 + 0.026))
    gear.cyl((f0 - 0.36, 0, z0 + 0.14), tail, 0.010, "UpperGrey", n=10)
    gear.cyl(tail - Vector((0, 0.011, 0)), tail + Vector((0, 0.011, 0)), 0.026, "Rubber", n=18)
    # 後掠垂直尾翼
    part.loft([[Vector((f0 + x, s, z0 + z)) for x, s in ((a, 0), (lerp(a, b, 0.35), 0.013), (b, 0), (lerp(a, b, 0.35), -0.013))]
               for a, b, z in ((-0.86, -0.98, 0.215), (-0.93, -1.05, 0.33), (-1.02, -1.12, 0.455))], "HeliNavy")
    # 主旋翼：槳轂、四葉帶下垂與後掠翼尖
    hz = z0 + 0.455
    rotor.cyl((f0, 0, z0 + 0.40), (f0, 0, hz + 0.012), 0.016, "GunMetal", n=14)
    rotor.revolve((f0, 0, hz - 0.012), (0, 0, 0.036), [(0, 0.046), (0.6, 0.050), (1, 0.024)], "GunMetal", n=20)
    for i in range(4):
        a = math.radians(45 + 90 * i)
        d, w, up = Vector((math.cos(a), math.sin(a), 0)), Vector((-math.sin(a), math.cos(a), 0)), Vector((0, 0, 1))
        c = Vector((f0, 0, hz))
        rotor.cyl(c + d * 0.03, c + d * 0.13, 0.012, "GunMetal", n=10)
        rings = []
        for r, back in ((0.12, 0), (0.30, 0), (0.50, 0), (0.70, 0), (0.755, -0.022)):
            q = c + d * r + w * back - up * (0.034 * (r / 0.75) ** 2)
            rings.append([q + w * 0.024 + up * 0.001, q + up * 0.005, q - w * 0.024, q - up * 0.003])
        rotor.loft(rings, "Rubber")
        tip = c + d * 0.69 - up * 0.030
        rotor.box(tip + up * 0.004, (0.03, 0.05, 0.006), "MarkYellow", yaw=a, bevel=0)
    # 尾旋翼（右舷側）
    hub = Vector((f0 - 1.055, -0.026, z0 + 0.425))
    tail_rotor.cyl(hub + Vector((0, 0.03, 0)), hub - Vector((0, 0.012, 0)), 0.014, "GunMetal", n=12)
    for i in range(4):
        a = math.radians(20 + 90 * i)
        d, w = Vector((math.cos(a), 0, math.sin(a))), Vector((-math.sin(a), 0, math.cos(a)))
        tail_rotor.loft([[hub + d * r + w * 0.013, hub + d * r + Vector((0, 0.003, 0)), hub + d * r - w * 0.013,
                    hub + d * r - Vector((0, 0.003, 0))] for r in (0.01, 0.145)], "Rubber")
    split_group("HelicopterS70C", {"MainRotor": rotor, "TailRotor": tail_rotor, "Skids": gear, "Fuselage": part,
                                   "Door": door})


def glb_tree(path):
    """讀回實際匯出的 GLB：頂級節點名稱，以及 {節點: [子節點名稱]}。"""
    with open(path, "rb") as fh:
        fh.read(12)
        length, _ = struct.unpack("<II", fh.read(8))
        doc = json.loads(fh.read(length))
    nodes = doc["nodes"]
    roots = [nodes[i]["name"] for i in doc["scenes"][doc.get("scene", 0)]["nodes"]]
    return roots, {n["name"]: [nodes[i]["name"] for i in n.get("children", [])] for n in nodes}


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    make_materials()
    for build in (build_hull, build_underhull, build_propulsion, build_deck, build_superstructure,
                  build_fore_mast, build_aft_mast, build_aft_mast_artisan, build_funnel, build_gun,
                  build_sam, build_huayang_vls, build_ssm,
                  build_bofors, build_ciws, build_torpedo, build_decoy, build_rhib, build_hangar,
                  build_helicopter, build_diesels, build_towed_array, build_bow_sonar, build_fire_control,
                  build_ew_satcom):
        build()
    os.makedirs(os.path.dirname(OUT_PATH), exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=OUT_PATH, export_format="GLB",
                              export_yup=True, export_apply=True)
    names, children = glb_tree(OUT_PATH)  # 從實際匯出的檔案讀回
    if sorted(names) != sorted(EXPECTED):
        raise RuntimeError(f"頂級節點不符：{names}")
    for parent, subs in EXPECTED_SUB.items():
        if sorted(children[parent]) != sorted([f"{parent}_{k}" for k in subs] + EXPECTED_PIVOTS.get(parent, [])):
            raise RuntimeError(f"{parent} 子節點不符：{children[parent]}")
    names.sort(key=EXPECTED.index)
    print(f"EXPORTED_GLB={OUT_PATH} ({os.path.getsize(OUT_PATH)} bytes)")
    print(f"TRIANGLES={sum(len(p.vertices) - 2 for m in bpy.data.meshes for p in m.polygons)}")
    print(f"TOP_LEVEL_NODES({len(names)})={names}")
    for parent, subs in EXPECTED_SUB.items():
        print(f"SUB_NODES[{parent}]({len(children[parent])})={sorted(children[parent])}")
    print(f"BLENDER_VERSION={bpy.app.version_string}")


# Blender 背景模式遇到例外仍可能回傳 0，需明確以非零碼結束
try:
    main()
except Exception:
    traceback.print_exc()
    sys.exit(1)
