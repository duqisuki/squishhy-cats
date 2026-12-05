import bpy
import bmesh
import math
import os
import numpy as np
from mathutils import Vector, Matrix, Euler

PROJECT_DIR = r"C:\Users\dimas\.gemini\antigravity\scratch\squishy-cat-3d"
BLEND_PATH = os.path.join(PROJECT_DIR, "blender", "user_cat_1to1.blend")
TEX_DIR = os.path.join(PROJECT_DIR, "blender", "textures")
MODELS_DIR = os.path.join(PROJECT_DIR, "public", "models")
os.makedirs(TEX_DIR, exist_ok=True)
os.makedirs(MODELS_DIR, exist_ok=True)


def clear_scene():
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.delete(use_global=False)
    for col in list(bpy.data.collections):
        bpy.data.collections.remove(col)
    for data_block in (
        bpy.data.meshes, bpy.data.metaballs, bpy.data.curves,
        bpy.data.materials, bpy.data.images, bpy.data.lights, bpy.data.cameras
    ):
        for item in list(data_block):
            if item.users == 0:
                data_block.remove(item)


def setup_studio():
    scene = bpy.context.scene
    scene.unit_settings.system = 'METRIC'
    scene.unit_settings.scale_length = 1.0

    world = scene.world or bpy.data.worlds.new("CatStudioWorld")
    scene.world = world
    world.use_nodes = True
    bg = next((n for n in world.node_tree.nodes if n.type == 'BACKGROUND'), None)
    if bg:
        bg.inputs[0].default_value = (0.26, 0.27, 0.31, 1.0)
        bg.inputs[1].default_value = 0.72

    def add_light(name, loc, rot_deg, energy, size, color):
        ld = bpy.data.lights.new(name=name, type='AREA')
        ld.energy = energy
        ld.size = size
        ld.color = color
        lo = bpy.data.objects.new(name=name, object_data=ld)
        scene.collection.objects.link(lo)
        lo.location = loc
        lo.rotation_euler = tuple(math.radians(a) for a in rot_deg)
        return lo

    add_light("KeyLight", (1.15, -1.35, 1.30), (52, 0, 36), 145.0, 1.1, (1.0, 0.96, 0.91))
    add_light("FillLight", (-1.45, -0.95, 0.85), (65, 0, -56), 70.0, 1.4, (0.86, 0.92, 1.0))
    add_light("RimLight", (0.12, 1.55, 1.15), (56, 0, 175), 185.0, 1.3, (0.90, 0.95, 1.0))
    add_light("EyeCatchLight", (-0.16, -1.15, 0.48), (76, 0, -8), 42.0, 0.45, (1.0, 0.99, 0.97))

    cam_data = bpy.data.cameras.new("StudioCam")
    cam_data.lens = 58.0
    cam_obj = bpy.data.objects.new("StudioCam", cam_data)
    scene.collection.objects.link(cam_obj)
    cam_obj.location = (0.34, -0.84, 0.36)
    direction = Vector((0.0, -0.05, 0.13)) - cam_obj.location
    cam_obj.rotation_euler = direction.to_track_quat('-Z', 'Y').to_euler()
    scene.camera = cam_obj


def catmull_rom(pts, num_samples):
    pts = [np.array(p, dtype=np.float64) for p in pts]
    ext = [pts[0]] + pts + [pts[-1]]
    n_seg = len(pts) - 1
    out = []
    for i in range(num_samples):
        u = (i / (num_samples - 1)) * n_seg
        seg = min(int(u), n_seg - 1)
        t = u - seg
        p0, p1, p2, p3 = ext[seg], ext[seg + 1], ext[seg + 2], ext[seg + 3]
        t2, t3 = t * t, t * t * t
        val = 0.5 * (
            (2.0 * p1)
            + (-p0 + p2) * t
            + (2.0 * p0 - 5.0 * p1 + 4.0 * p2 - p3) * t2
            + (-p0 + 3.0 * p1 - 3.0 * p2 + p3) * t3
        )
        out.append(val)
    return out


def create_loft_mesh(name, stations, rad_segs=36, flat_bottom_z=None, superellipse_p=2.0):
    bm = bmesh.new()
    rings = []
    n_st = len(stations)
    centers = [Vector((s[0], s[1], s[2])) for s in stations]

    for i, st in enumerate(stations):
        cx, cy, cz, rx, rz, flat_bot = st[0], st[1], st[2], st[3], st[4], st[5]
        c = centers[i]
        if i == 0:
            tang = (centers[1] - centers[0]).normalized()
        elif i == n_st - 1:
            tang = (centers[-1] - centers[-2]).normalized()
        else:
            tang = (centers[i + 1] - centers[i - 1]).normalized()

        ref_up = Vector((0, 0, 1))
        if abs(tang.dot(ref_up)) > 0.92:
            ref_up = Vector((0, 1, 0))
        right = tang.cross(ref_up).normalized()
        up = right.cross(tang).normalized()

        ring = []
        for s in range(rad_segs):
            ang = 2.0 * math.pi * s / rad_segs
            ca, sa = math.cos(ang), math.sin(ang)
            if superellipse_p != 2.0:
                ca_s = math.copysign(abs(ca) ** (2.0 / superellipse_p), ca)
                sa_s = math.copysign(abs(sa) ** (2.0 / superellipse_p), sa)
            else:
                ca_s, sa_s = ca, sa

            lx = ca_s * rx
            lz = sa_s * rz
            if sa < 0 and flat_bot > 0.0:
                lz *= (1.0 - flat_bot * 0.44)

            p = c + right * lx + up * lz
            if flat_bottom_z is not None and p.z < flat_bottom_z:
                p.z = flat_bottom_z + (p.z - flat_bottom_z) * 0.14
            ring.append(bm.verts.new(p))
        rings.append(ring)

    for i in range(n_st - 1):
        for s in range(rad_segs):
            sn = (s + 1) % rad_segs
            bm.faces.new((rings[i][s], rings[i][sn], rings[i + 1][sn], rings[i + 1][s]))

    c0_t = (centers[1] - centers[0]).normalized()
    cap0 = bm.verts.new(centers[0] - c0_t * (min(stations[0][3], stations[0][4]) * 0.35))
    for s in range(rad_segs):
        bm.faces.new((rings[0][(s + 1) % rad_segs], rings[0][s], cap0))

    c1_t = (centers[-1] - centers[-2]).normalized()
    cap1 = bm.verts.new(centers[-1] + c1_t * (min(stations[-1][3], stations[-1][4]) * 0.35))
    for s in range(rad_segs):
        bm.faces.new((rings[-1][s], rings[-1][(s + 1) % rad_segs], cap1))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    return obj


def build_torso_and_haunches():
    # Plump pear-shaped cozy black loaf torso matching Photos 1, 2, 3!
    ctrl = [
        (0.0,  0.295, 0.088, 0.058, 0.052, 0.45),
        (0.0,  0.265, 0.108, 0.112, 0.095, 0.56),
        (0.0,  0.198, 0.120, 0.136, 0.110, 0.62),
        (0.0,  0.108, 0.127, 0.125, 0.114, 0.60),
        (0.0,  0.015, 0.126, 0.108, 0.108, 0.55),
        (0.0, -0.058, 0.128, 0.098, 0.104, 0.50),
        (0.0, -0.115, 0.132, 0.084, 0.090, 0.36),
        (0.0, -0.148, 0.138, 0.054, 0.058, 0.25),
    ]
    torso = create_loft_mesh("Part_Torso", catmull_rom(ctrl, 36), rad_segs=40, flat_bottom_z=0.0, superellipse_p=2.25)

    parts = [torso]
    for side in (-1.0, 1.0):
        w_boost = 1.08 if side < 0 else 1.0
        haunch_ctrl = [
            (side * 0.070, 0.250, 0.074, 0.044 * w_boost, 0.058, 0.45),
            (side * 0.092, 0.185, 0.088, 0.060 * w_boost, 0.078, 0.56),
            (side * 0.086, 0.110, 0.070, 0.052 * w_boost, 0.060, 0.62),
            (side * 0.066, 0.050, 0.045, 0.038,           0.040, 0.65),
        ]
        parts.append(create_loft_mesh(f"Part_Haunch_{side}", catmull_rom(haunch_ctrl, 18), rad_segs=24, flat_bottom_z=0.0, superellipse_p=2.2))

    return parts


def build_neck_and_head():
    parts = []
    # Smooth, broad plush neck nape flowing cleanly into both shoulders and back of skull (ZERO step behind ears!)
    neck_ctrl = [
        (0.0, -0.035, 0.145, 0.084, 0.078, 0.0),
        (0.0, -0.062, 0.184, 0.079, 0.074, 0.0),
        (0.0, -0.082, 0.222, 0.074, 0.070, 0.0),
        (0.0, -0.098, 0.252, 0.066, 0.062, 0.0),
    ]
    parts.append(create_loft_mesh("Part_Neck", catmull_rom(neck_ctrl, 18), rad_segs=30))

    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=52, v_segments=36, radius=1.0)
    head_center = Vector((0.0, -0.114, 0.236))

    for v in bm.verts:
        nx, ny, nz = v.co.x, v.co.y, v.co.z
        x = nx * 0.076
        y = ny * 0.069
        z = nz * 0.065

        # Plush chubby cheeks (Photo 1 round-cheeked cat!)
        cheek_w = math.exp(-((nz + 0.22) / 0.45) ** 2) * (1.0 - max(0.0, -ny) * 0.32)
        x *= (1.0 + 0.19 * cheek_w)

        # Smooth wide feline crown between the ears
        if nz > 0.25:
            t_top = (nz - 0.25) / 0.75
            x *= (1.0 - 0.11 * t_top)
            z -= 0.0055 * (t_top ** 1.5) * math.exp(-((nx / 0.56) ** 2))

        if ny < -0.20:
            front_w = (-ny - 0.20) / 0.80
            # Compact feline muzzle
            muzzle_m = math.exp(-((nx / 0.46) ** 2) - (((nz + 0.24) / 0.38) ** 2))
            y -= front_w * muzzle_m * 0.024

            # Plump symmetric whisker pads
            for s in (-1.0, 1.0):
                pad_m = math.exp(-(((nx - s * 0.24) / 0.22) ** 2) - (((nz + 0.34) / 0.22) ** 2))
                y -= front_w * pad_m * 0.010
                x += s * front_w * pad_m * 0.004

            # Nose bridge
            bridge_m = math.exp(-((nx / 0.20) ** 2) - (((nz + 0.04) / 0.28) ** 2))
            y -= front_w * bridge_m * 0.009

            # Soft compact lower chin
            chin_m = math.exp(-((nx / 0.24) ** 2) - (((nz + 0.62) / 0.20) ** 2))
            y -= front_w * chin_m * 0.005
            z -= front_w * chin_m * 0.003

            # Recessed almond eye socket base
            for s in (-1.0, 1.0):
                dx_e = (nx - s * 0.40) / 0.22
                dz_e = (nz - 0.11) / 0.16
                sock_m = math.exp(-(dx_e * dx_e + dz_e * dz_e))
                y += front_w * sock_m * 0.011

        v.co = head_center + Vector((x, y, z))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    hm = bpy.data.meshes.new("Part_Head")
    bm.to_mesh(hm)
    bm.free()
    ho = bpy.data.objects.new("Part_Head", hm)
    bpy.context.scene.collection.objects.link(ho)
    parts.append(ho)
    return parts


def build_ears():
    """
    Broad-based velvety feline ears with thicker smooth helix rim (ZERO voxel sawtooth at tips!)
    and smooth concave inner dish matching Photo 1 & 2's adorable slightly wide-set triangular ears.
    """
    ears = []
    for side in (-1.0, 1.0):
        bm = bmesh.new()
        rings = 20
        segs = 32
        grid = []

        for r in range(rings):
            t = r / (rings - 1)
            width = 0.045 * ((max(0.0, 1.0 - t)) ** 0.70) + 0.0068 * (1.0 - t) + 0.0025
            # Thicker plush front-to-back depth so voxel remesh produces silky-smooth rounded ear rims!
            depth = 0.028 * ((max(0.0, 1.0 - t)) ** 0.80) + 0.0062
            height = 0.092 * t
            x_curve = side * (0.006 * math.sin(t * math.pi) + 0.015 * (t ** 1.25))
            y_curve = 0.010 * (t ** 1.4)

            ring = []
            for s in range(segs):
                ang = 2.0 * math.pi * s / segs
                ca, sa = math.cos(ang), math.sin(ang)
                lx = ca * width
                if sa < 0:
                    dish_v = math.sin(max(0.0, (t - 0.14) / 0.84) * math.pi) if 0.14 < t < 0.96 else 0.0
                    center_m = max(0.0, 1.0 - (ca * 1.25) ** 2)
                    ly = sa * depth * 0.50 + dish_v * center_m * 0.0125
                else:
                    ly = sa * depth * 1.08
                ring.append(bm.verts.new((lx + x_curve, ly + y_curve, height)))
            grid.append(ring)

        for r in range(rings - 1):
            for s in range(segs):
                sn = (s + 1) % segs
                bm.faces.new((grid[r][s], grid[r][sn], grid[r + 1][sn], grid[r + 1][s]))

        tip_v = bm.verts.new((side * 0.015, 0.011, 0.0955))
        for s in range(segs):
            bm.faces.new((grid[-1][s], grid[-1][(s + 1) % segs], tip_v))

        base_v = bm.verts.new((0.0, 0.0, -0.012))
        for s in range(segs):
            bm.faces.new((grid[0][(s + 1) % segs], grid[0][s], base_v))

        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        mesh = bpy.data.meshes.new(f"Part_Ear_{side}")
        bm.to_mesh(mesh)
        bm.free()
        ear = bpy.data.objects.new(f"Part_Ear_{side}", mesh)
        bpy.context.scene.collection.objects.link(ear)

        ear.location = (side * 0.044, -0.104, 0.268)
        ear.rotation_euler = (
            math.radians(5.0),
            math.radians(side * 26.0),
            math.radians(-side * 22.0),
        )
        ears.append(ear)
    return ears


def build_stretched_forelegs():
    """
    Iconic stretched-out plush black front legs proportioned 1-to-1 to Photos 1, 2, 3!
    Right front paw (-X) extends ~1.8cm ahead of left paw (+X) and features the bright white outer toe tip!
    """
    parts = []
    specs = [
        (-1.0, -0.054, -0.032, -0.408),  # Cat's RIGHT front leg (-X, viewer's left -> WHITE TOE TIP!)
        ( 1.0,  0.054,  0.033, -0.388),  # Cat's LEFT front leg (+X, viewer's right -> SOLID BLACK)
    ]

    for side, sx, px, py in specs:
        ctrl = [
            (sx * 0.95, -0.035, 0.096, 0.048, 0.054, 0.10),
            (sx * 0.92, -0.092, 0.068, 0.043, 0.045, 0.26),
            (sx * 0.80, -0.158, 0.044, 0.037, 0.036, 0.45),
            (sx * 0.72, -0.228, 0.034, 0.033, 0.031, 0.56),
            (sx * 0.66, -0.300, 0.030, 0.030, 0.028, 0.58),
            (px,        py + 0.038, 0.027, 0.028, 0.025, 0.60),
            (px,        py + 0.008, 0.028, 0.032, 0.026, 0.64),
            (px,        py - 0.017, 0.020, 0.025, 0.018, 0.66),
        ]
        parts.append(create_loft_mesh(f"Part_Foreleg_{side}", catmull_rom(ctrl, 34), rad_segs=28, flat_bottom_z=0.0, superellipse_p=2.15))

        # 4 distinct plump furry toes seamlessly fused at front of each paw!
        toe_defs = [
            (side * 0.016,  0.000, 0.017, 0.0120, 0.0185, 0.0145),  # Outer toe (right paw -> WHITE TIP!)
            (side * 0.006, -0.013, 0.017, 0.0125, 0.0215, 0.0145),
            (-side * 0.006, -0.012, 0.017, 0.0125, 0.0205, 0.0145),
            (-side * 0.016,  0.001, 0.016, 0.0115, 0.0175, 0.0135),
        ]
        for idx, (dx, dy, dz, rx, ry, rz) in enumerate(toe_defs):
            bm = bmesh.new()
            m = Matrix.Translation((px + dx, py + dy, dz)) @ Matrix.Diagonal((rx, ry, rz, 1.0))
            bmesh.ops.create_icosphere(bm, subdivisions=3, radius=1.0, matrix=m)
            bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
            tm = bpy.data.meshes.new(f"Part_Toe_{side}_{idx}")
            bm.to_mesh(tm)
            bm.free()
            to = bpy.data.objects.new(f"Part_Toe_{side}_{idx}", tm)
            bpy.context.scene.collection.objects.link(to)
            parts.append(to)

    return parts


def build_curled_tail():
    ctrl = [
        ( 0.000,  0.262, 0.068, 0.033, 0.031, 0.30),
        (-0.048,  0.294, 0.044, 0.032, 0.029, 0.50),
        (-0.106,  0.284, 0.035, 0.031, 0.028, 0.58),
        (-0.148,  0.236, 0.031, 0.030, 0.027, 0.60),
        (-0.160,  0.170, 0.029, 0.029, 0.026, 0.60),
        (-0.152,  0.100, 0.027, 0.027, 0.024, 0.60),
        (-0.132,  0.036, 0.025, 0.024, 0.022, 0.58),
        (-0.108, -0.014, 0.022, 0.019, 0.018, 0.55),
    ]
    return [create_loft_mesh("Part_Tail", catmull_rom(ctrl, 36), rad_segs=24, flat_bottom_z=0.0, superellipse_p=2.1)]


def fuse_and_sculpt_cat(parts):
    bpy.ops.object.select_all(action='DESELECT')
    for p in parts:
        p.select_set(True)
    body = parts[0]
    bpy.context.view_layer.objects.active = body
    bpy.ops.object.join()
    body.name = "CatBody"

    # Extra-fine voxel remesh (2.6mm) for buttery-smooth ears, toes & eyelids!
    remesh = body.modifiers.new(name="VoxelRemesh", type='REMESH')
    remesh.mode = 'VOXEL'
    remesh.voxel_size = 0.0026
    remesh.use_smooth_shade = True
    bpy.ops.object.modifier_apply(modifier=remesh.name)

    smooth = body.modifiers.new(name="CorrectiveSmooth", type='CORRECTIVE_SMOOTH')
    smooth.factor = 0.76
    smooth.iterations = 10
    smooth.smooth_type = 'SIMPLE'
    bpy.ops.object.modifier_apply(modifier=smooth.name)

    mesh = body.data
    n = len(mesh.vertices)
    co = np.empty(n * 3, dtype=np.float64)
    mesh.vertices.foreach_get("co", co)
    co = co.reshape((n, 3))
    x, y, z = co[:, 0], co[:, 1], co[:, 2]

    # 1. Rest lowest underside squarely on Z = 0.0
    z -= np.min(z)
    low = z < 0.014
    z[low] = 0.014 * ((z[low] / 0.014) ** 0.80) * 0.88

    # 2. Carve clean sleek almond eye apertures matching Photo 1's iconic serious boss-cat eyes!
    for side in (-1.0, 1.0):
        ex = side * 0.0308
        ez = 0.2440
        dx, dz = x - ex, z - ez
        ang = side * math.radians(10.5)
        rx = dx * math.cos(ang) + dz * math.sin(ang)
        rz = -dx * math.sin(ang) + dz * math.cos(ang)

        front_only = np.clip((-y - 0.154) / 0.025, 0.0, 1.0)
        d_eye = np.sqrt((rx / 0.0146) ** 2 + (rz / 0.0106) ** 2)
        ap_w = np.exp(-(d_eye ** 3.2)) * front_only
        y += ap_w * 0.0155

        # Subtle upper eyelid brow hood
        hood_d2 = ((rx / 0.0168) ** 2) + (((rz - 0.0108) / 0.0056) ** 2)
        hood_w = np.exp(-hood_d2) * front_only
        y -= hood_w * 0.0038
        z -= hood_w * 0.0018

    # 3. Philtrum vertical groove & cute tucked "w" mouth line
    phil_d2 = ((x / 0.0040) ** 2) + (((y + 0.195) / 0.024) ** 2) + (((z - 0.214) / 0.011) ** 2)
    y += np.exp(-phil_d2) * 0.0044

    mouth_z = 0.204 + 0.0034 * np.exp(-((x / 0.007) ** 2)) - 0.0014 * np.clip(np.abs(x) / 0.018, 0, 1)
    mouth_d2 = ((x / 0.017) ** 2) + (((y + 0.190) / 0.024) ** 2) + (((z - mouth_z) / 0.0032) ** 2)
    y += np.exp(-mouth_d2) * 0.0028

    # 4. Keep torso/back silky-smooth (fine tactile fur grain comes cleanly from the 2K baked normal map!)
    co[:, 0], co[:, 1], co[:, 2] = x, y, np.maximum(z, 0.0)
    mesh.vertices.foreach_set("co", co.ravel())
    mesh.update()

    # Measure exact front-most snout tip around (X=0, Z=0.223) so CatNose seats proudly right on the surface!
    snout_sel = (np.abs(x) < 0.012) & (np.abs(z - 0.223) < 0.010) & (y < -0.17)
    snout_tip_y = float(np.min(y[snout_sel])) if np.any(snout_sel) else -0.200
    print(f"Measured exact snout tip Y = {snout_tip_y:.4f}")

    # Clean uniform decimation to ~35,000 triangles for 60fps jelly physics
    cur_tris = sum(len(p.vertices) - 2 for p in mesh.polygons)
    target_tris = 35000
    if cur_tris > target_tris:
        dec = body.modifiers.new(name="UniformDecimate", type='DECIMATE')
        dec.decimate_type = 'COLLAPSE'
        dec.ratio = target_tris / float(cur_tris)
        dec.use_collapse_triangulate = True
        bpy.ops.object.modifier_apply(modifier=dec.name)

    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.mesh.normals_make_consistent(inside=False)
    bpy.ops.object.mode_set(mode='OBJECT')

    for poly in body.data.polygons:
        poly.use_smooth = True

    print(f"CatBody V3 sculpted: {len(body.data.vertices)} verts, {len(body.data.polygons)} polys")
    return body, snout_tip_y


def generate_iris_texture(filepath, size=1024):
    yy, xx = np.mgrid[0:size, 0:size].astype(np.float32)
    u = (xx / (size - 1)) * 2.0 - 1.0
    v = (yy / (size - 1)) * 2.0 - 1.0
    r = np.sqrt(u * u + v * v)
    theta = np.arctan2(v, u)

    fibers = (
        0.54
        + 0.20 * np.sin(theta * 48.0 + r * 12.0)
        + 0.14 * np.cos(theta * 94.0 - r * 20.0)
        + 0.10 * np.sin(theta * 156.0 + np.sin(theta * 13.0) * 2.5)
    )
    fibers = np.clip(fibers, 0.0, 1.0)

    ir_t = np.clip(r / 0.64, 0.0, 1.0)
    # Warm olive-gold / yellow-green feline eyes directly matching Photo 1!
    base_r = np.interp(ir_t, [0.0, 0.36, 0.72, 0.90, 1.0], [0.78, 0.68, 0.45, 0.15, 0.04])
    base_g = np.interp(ir_t, [0.0, 0.36, 0.72, 0.90, 1.0], [0.82, 0.74, 0.52, 0.19, 0.05])
    base_b = np.interp(ir_t, [0.0, 0.36, 0.72, 0.90, 1.0], [0.40, 0.34, 0.21, 0.08, 0.03])

    fmod = 0.78 + 0.38 * fibers
    cr = np.clip(base_r * fmod, 0.0, 1.0)
    cg = np.clip(base_g * fmod, 0.0, 1.0)
    cb = np.clip(base_b * fmod, 0.0, 1.0)

    # Expressive semi-dilated indoor cat pupil (Photo 1!)
    pupil_d = np.sqrt((u / 0.25) ** 2 + (v / 0.35) ** 2)
    pupil_m = np.clip((pupil_d - 0.92) / 0.10, 0.0, 1.0)
    cr = cr * pupil_m + 0.007 * (1.0 - pupil_m)
    cg = cg * pupil_m + 0.007 * (1.0 - pupil_m)
    cb = cb * pupil_m + 0.010 * (1.0 - pupil_m)

    outer_m = np.clip((0.66 - r) / 0.06, 0.0, 1.0)
    cr = cr * outer_m + 0.012 * (1.0 - outer_m)
    cg = cg * outer_m + 0.012 * (1.0 - outer_m)
    cb = cb * outer_m + 0.015 * (1.0 - outer_m)

    lid_sh = np.clip(1.0 - np.maximum(0.0, (v - 0.12) * 1.05), 0.36, 1.0)
    cr *= lid_sh
    cg *= lid_sh
    cb *= lid_sh

    img = bpy.data.images.new("CatIrisTex", width=size, height=size, alpha=True)
    rgba = np.ones((size, size, 4), dtype=np.float32)
    rgba[:, :, 0], rgba[:, :, 1], rgba[:, :, 2] = cr, cg, cb
    img.pixels.foreach_set(rgba.ravel())
    img.filepath_raw = filepath
    img.file_format = 'PNG'
    img.save()
    return img


def build_eyes_and_nose(snout_tip_y):
    iris_img = generate_iris_texture(os.path.join(TEX_DIR, "cat_iris.png"), 1024)

    eye_mat = bpy.data.materials.new("CatEyeMat")
    eye_mat.use_nodes = True
    nt = eye_mat.node_tree
    bsdf = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    tex = nt.nodes.new('ShaderNodeTexImage')
    tex.image = iris_img
    nt.links.new(tex.outputs['Color'], bsdf.inputs['Base Color'])
    bsdf.inputs['Roughness'].default_value = 0.02
    if 'Coat Weight' in bsdf.inputs:
        bsdf.inputs['Coat Weight'].default_value = 1.0
        bsdf.inputs['Coat Roughness'].default_value = 0.01
    if 'Specular IOR Level' in bsdf.inputs:
        bsdf.inputs['Specular IOR Level'].default_value = 0.92

    eye_objs = []
    for side, name in [(-1.0, "CatEye_R"), (1.0, "CatEye_L")]:
        bpy.ops.mesh.primitive_uv_sphere_add(
            segments=32, ring_count=20, radius=0.0158,
            location=(side * 0.0306, -0.1658, 0.2435)
        )
        eye = bpy.context.active_object
        eye.name = name
        eye.rotation_euler = (0.0, 0.0, math.radians(-side * 12.0))
        eye.scale = (1.04, 0.94, 0.96)
        bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)

        bm = bmesh.new()
        bm.from_mesh(eye.data)
        uv_layer = bm.loops.layers.uv.verify()
        for face in bm.faces:
            for loop in face.loops:
                co = loop.vert.co
                if co.y < 0.005:
                    u = 0.5 + (co.x / 0.030)
                    v = 0.5 + (co.z / 0.030)
                else:
                    u, v = 0.02, 0.02
                loop[uv_layer].uv = (max(0.0, min(1.0, u)), max(0.0, min(1.0, v)))
        bm.to_mesh(eye.data)
        bm.free()

        for poly in eye.data.polygons:
            poly.use_smooth = True
        eye.data.materials.append(eye_mat)
        eye_objs.append(eye)

    # Sculpted glossy feline nose leather seated PROUDLY on the exact measured snout tip!
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=3, radius=0.0112)
    for v in bm.verts:
        vx, vy, vz = v.co.x, v.co.y, v.co.z
        t_up = max(0.0, min(1.0, (vz + 0.0112) / 0.0224))
        width_scale = 0.48 + 0.92 * (t_up ** 0.72)
        vx *= width_scale
        vy *= 0.62
        vz *= 0.76
        if vy < 0:
            for s in (-1.0, 1.0):
                nd2 = ((vx - s * 0.0050) / 0.0024) ** 2 + ((vz + 0.0018) / 0.0020) ** 2
                vy += math.exp(-nd2) * 0.0028
            if vz < -0.0018:
                vy += math.exp(-((vx / 0.0020) ** 2)) * 0.0018
        v.co = Vector((vx, vy, vz))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    nmesh = bpy.data.meshes.new("CatNose")
    bm.to_mesh(nmesh)
    bm.free()

    nose_obj = bpy.data.objects.new("CatNose", nmesh)
    bpy.context.scene.collection.objects.link(nose_obj)
    # Place nose proud right on front snout tip so it glints cleanly like Photo 1!
    nose_obj.location = (0.0, snout_tip_y - 0.0012, 0.2228)
    nose_obj.rotation_euler = (math.radians(-6), 0.0, 0.0)
    for poly in nose_obj.data.polygons:
        poly.use_smooth = True

    nose_mat = bpy.data.materials.new("CatNoseMat")
    nose_mat.use_nodes = True
    nb = next(n for n in nose_mat.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    nb.inputs['Base Color'].default_value = (0.022, 0.020, 0.026, 1.0)
    nb.inputs['Roughness'].default_value = 0.19
    if 'Coat Weight' in nb.inputs:
        nb.inputs['Coat Weight'].default_value = 0.55
        nb.inputs['Coat Roughness'].default_value = 0.14
    nose_obj.data.materials.append(nose_mat)

    return eye_objs, nose_obj


def build_3d_white_whiskers():
    whisker_mat = bpy.data.materials.new("CatWhiskerMat")
    whisker_mat.use_nodes = True
    wb = next(n for n in whisker_mat.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    wb.inputs['Base Color'].default_value = (0.95, 0.96, 0.98, 1.0)
    wb.inputs['Roughness'].default_value = 0.28
    if 'Emission Color' in wb.inputs:
        wb.inputs['Emission Color'].default_value = (0.92, 0.94, 0.98, 1.0)
        wb.inputs['Emission Strength'].default_value = 0.18

    bm = bmesh.new()

    def add_whisker(p0, p1, p2, p3, r0=0.00060, r1=0.00018, segs=12, sides=5):
        pts = []
        for i in range(segs + 1):
            t = i / segs
            mt = 1.0 - t
            pts.append(p0 * (mt ** 3) + p1 * (3 * mt * mt * t) + p2 * (3 * mt * t * t) + p3 * (t ** 3))
        rings = []
        for i, pt in enumerate(pts):
            t = i / segs
            rad = r0 * ((1.0 - t) ** 0.72) + r1 * t
            tang = (pts[i + 1] - pt).normalized() if i < segs else (pt - pts[i - 1]).normalized()
            up = Vector((0, 0, 1)) if abs(tang.z) < 0.9 else Vector((1, 0, 0))
            n1 = tang.cross(up).normalized()
            n2 = tang.cross(n1).normalized()
            rings.append([
                bm.verts.new(pt + (n1 * math.cos(2 * math.pi * s / sides) + n2 * math.sin(2 * math.pi * s / sides)) * rad)
                for s in range(sides)
            ])
        for i in range(segs):
            for s in range(sides):
                sn = (s + 1) % sides
                bm.faces.new((rings[i][s], rings[i][sn], rings[i + 1][sn], rings[i + 1][s]))
        tip = bm.verts.new(pts[-1])
        for s in range(sides):
            bm.faces.new((rings[-1][s], rings[-1][(s + 1) % sides], tip))

    rows = [
        (-0.002,  0.005, 0.088,  0.009, -0.008, 0.022),
        ( 0.001,  0.004, 0.106,  0.007, -0.012, 0.028),
        ( 0.004,  0.002, 0.096,  0.004, -0.014, 0.033),
        (-0.003,  0.000, 0.112,  0.002, -0.022, 0.018),
        ( 0.000, -0.001, 0.118,  0.000, -0.028, 0.026),
        ( 0.004, -0.002, 0.104, -0.002, -0.030, 0.034),
        (-0.002, -0.004, 0.094, -0.005, -0.036, 0.016),
        ( 0.001, -0.005, 0.098, -0.007, -0.042, 0.024),
        ( 0.004, -0.006, 0.082, -0.009, -0.044, 0.030),
    ]

    for side in (-1.0, 1.0):
        for idx, (yo, zo, length, lift, droop, sweep) in enumerate(rows):
            j = 1.0 + 0.035 * math.sin(idx * 2.4 + side)
            p0 = Vector((side * 0.024, -0.186 + yo, 0.213 + zo))
            p1 = p0 + Vector((side * length * 0.34, -0.007 + sweep * 0.15, lift * 0.75))
            p2 = p0 + Vector((side * length * 0.70, sweep * 0.52, droop * 0.52 * j))
            p3 = p0 + Vector((side * length * j, sweep * 1.02, droop * 1.15 * j))
            add_whisker(p0, p1, p2, p3)

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    wmesh = bpy.data.meshes.new("CatWhiskers")
    bm.to_mesh(wmesh)
    bm.free()

    wobj = bpy.data.objects.new("CatWhiskers", wmesh)
    bpy.context.scene.collection.objects.link(wobj)
    for poly in wobj.data.polygons:
        poly.use_smooth = True
    wobj.data.materials.append(whisker_mat)
    return wobj


def build_paw_pads():
    pad_mat = bpy.data.materials.new("CatPawPadMat")
    pad_mat.use_nodes = True
    pb = next(n for n in pad_mat.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    pb.inputs['Base Color'].default_value = (0.042, 0.028, 0.036, 1.0)
    pb.inputs['Roughness'].default_value = 0.38

    bm = bmesh.new()
    for px, py in [(-0.032, -0.408), (0.033, -0.388)]:
        m = Matrix.Translation((px, py + 0.015, 0.0028)) @ Matrix.Diagonal((0.012, 0.011, 0.0038, 1.0))
        bmesh.ops.create_icosphere(bm, subdivisions=2, radius=1.0, matrix=m)
        for tx, ty in [(-0.014, 0.001), (-0.005, -0.011), (0.005, -0.010), (0.014, 0.002)]:
            tm = Matrix.Translation((px + tx, py + ty, 0.0024)) @ Matrix.Diagonal((0.005, 0.006, 0.0032, 1.0))
            bmesh.ops.create_icosphere(bm, subdivisions=2, radius=1.0, matrix=tm)

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    pm = bpy.data.meshes.new("CatPawPads")
    bm.to_mesh(pm)
    bm.free()
    po = bpy.data.objects.new("CatPawPads", pm)
    bpy.context.scene.collection.objects.link(po)
    for poly in po.data.polygons:
        poly.use_smooth = True
    po.data.materials.append(pad_mat)
    return po


def build_and_bake_body_pbr(body_obj):
    """
    Deep velvety jet-black feline coat (matte-velvet roughness 0.62-0.78, subtle low specular 0.28!)
    + exact analytical feathered 1-to-1 white markings matching Photos 1 & 2:
      1. Small soft white lower-lip/chin spot
      2. Wide inverted V-triangle white throat collar/locket tucked right under the chin (ZERO snowman shape!)
      3. Iconic crisp white outer toe tip on the cat's RIGHT front paw (-X)
    """
    bpy.ops.object.select_all(action='DESELECT')
    body_obj.select_set(True)
    bpy.context.view_layer.objects.active = body_obj
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(66.0), island_margin=0.015)
    bpy.ops.object.mode_set(mode='OBJECT')

    mat = bpy.data.materials.new("CatFurProcMat")
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()

    out = nt.nodes.new('ShaderNodeOutputMaterial')
    bsdf = nt.nodes.new('ShaderNodeBsdfPrincipled')
    nt.links.new(bsdf.outputs['BSDF'], out.inputs['Surface'])

    tex_coord = nt.nodes.new('ShaderNodeTexCoord')
    sep = nt.nodes.new('ShaderNodeSeparateXYZ')
    nt.links.new(tex_coord.outputs['Object'], sep.inputs['Vector'])

    fur_map = nt.nodes.new('ShaderNodeMapping')
    fur_map.inputs['Scale'].default_value = (210.0, 48.0, 210.0)
    nt.links.new(tex_coord.outputs['Object'], fur_map.inputs['Vector'])

    fur_noise = nt.nodes.new('ShaderNodeTexNoise')
    fur_noise.inputs['Scale'].default_value = 1.75
    fur_noise.inputs['Detail'].default_value = 9.0
    fur_noise.inputs['Roughness'].default_value = 0.68
    nt.links.new(fur_map.outputs['Vector'], fur_noise.inputs['Vector'])

    # Deep rich velvety jet-black coat!
    coat_ramp = nt.nodes.new('ShaderNodeValToRGB')
    coat_ramp.color_ramp.elements[0].position = 0.20
    coat_ramp.color_ramp.elements[0].color = (0.0018, 0.0020, 0.0026, 1.0)
    coat_ramp.color_ramp.elements[1].position = 0.85
    coat_ramp.color_ramp.elements[1].color = (0.0068, 0.0074, 0.0098, 1.0)
    nt.links.new(fur_noise.outputs['Fac'], coat_ramp.inputs['Fac'])

    edge_noise = nt.nodes.new('ShaderNodeTexNoise')
    edge_noise.inputs['Scale'].default_value = 72.0
    edge_noise.inputs['Detail'].default_value = 6.0
    nt.links.new(tex_coord.outputs['Object'], edge_noise.inputs['Vector'])

    def math_node(op, a, b=None, clamp=False):
        m = nt.nodes.new('ShaderNodeMath')
        m.operation = op
        m.use_clamp = clamp
        if isinstance(a, (int, float)):
            m.inputs[0].default_value = a
        else:
            nt.links.new(a, m.inputs[0])
        if b is not None:
            if isinstance(b, (int, float)):
                m.inputs[1].default_value = b
            else:
                nt.links.new(b, m.inputs[1])
        return m.outputs['Value']

    def make_ellipsoid_mask(cx, cy, cz, rx, ry, rz, noise_amp=0.22):
        sub = nt.nodes.new('ShaderNodeVectorMath')
        sub.operation = 'SUBTRACT'
        sub.inputs[1].default_value = (cx, cy, cz)
        nt.links.new(tex_coord.outputs['Object'], sub.inputs[0])

        div = nt.nodes.new('ShaderNodeVectorMath')
        div.operation = 'DIVIDE'
        div.inputs[1].default_value = (rx, ry, rz)
        nt.links.new(sub.outputs['Vector'], div.inputs[0])

        length = nt.nodes.new('ShaderNodeVectorMath')
        length.operation = 'LENGTH'
        nt.links.new(div.outputs['Vector'], length.inputs[0])

        n_off = math_node('MULTIPLY', math_node('SUBTRACT', edge_noise.outputs['Fac'], 0.5), noise_amp)
        noisy_d = math_node('ADD', length.outputs['Value'], n_off)

        ramp = nt.nodes.new('ShaderNodeValToRGB')
        ramp.color_ramp.elements[0].position = 0.78
        ramp.color_ramp.elements[0].color = (1.0, 1.0, 1.0, 1.0)
        ramp.color_ramp.elements[1].position = 1.02
        ramp.color_ramp.elements[1].color = (0.0, 0.0, 0.0, 1.0)
        nt.links.new(noisy_d, ramp.inputs['Fac'])
        return ramp.outputs['Color']

    # === 1. WHITE LOWER-LIP / CHIN SPOT (Photo 1!) ===
    chin_mask = make_ellipsoid_mask(0.0, -0.184, 0.194, 0.0125, 0.019, 0.0095, noise_amp=0.26)

    # === 2. EXACT INVERTED-TRIANGLE V-LOCKET ON UPPER THROAT (Photo 1 & 2!) ===
    # Wide at top under chin (Z = 0.180, half-width ~ 0.036m), tapering cleanly to a crisp V point at Z = 0.146!
    # t_z = clamp((z - 0.145) / 0.036, 0, 1) -> half_width = 0.005 + 0.034 * t_z
    tz = math_node('DIVIDE', math_node('SUBTRACT', sep.outputs['Z'], 0.144), 0.038, clamp=True)
    # Soft upper & lower Z bounds (only active between Z=0.144 and Z=0.184)
    z_low = math_node('MULTIPLY', math_node('SUBTRACT', sep.outputs['Z'], 0.142), 95.0, clamp=True)
    z_high = math_node('MULTIPLY', math_node('SUBTRACT', 0.184, sep.outputs['Z']), 85.0, clamp=True)
    # Only on front chest surface (Y < -0.130)
    y_front = math_node('MULTIPLY', math_node('SUBTRACT', -0.128, sep.outputs['Y']), 55.0, clamp=True)

    half_w = math_node('ADD', 0.004, math_node('MULTIPLY', tz, 0.034))
    abs_x = math_node('ABSOLUTE', sep.outputs['X'])
    # Perturb triangle boundary with fur-tuft noise!
    fur_j = math_node('MULTIPLY', math_node('SUBTRACT', edge_noise.outputs['Fac'], 0.5), 0.0095)
    x_inside = math_node('MULTIPLY', math_node('SUBTRACT', math_node('ADD', half_w, fur_j), abs_x), 180.0, clamp=True)
    v_locket_mask = math_node('MULTIPLY', math_node('MULTIPLY', x_inside, y_front), math_node('MULTIPLY', z_low, z_high))

    # Make the iconic right front paw white outer toe tip slightly more visible from front/3/4 angles too!
    toe_mask = make_ellipsoid_mask(-0.045, -0.418, 0.017, 0.0165, 0.0225, 0.0195, noise_amp=0.20)

    white_mask = math_node('MAXIMUM', math_node('MAXIMUM', chin_mask, v_locket_mask), toe_mask)

    # Very dark warm-charcoal inner ear tint (matches Photo 1's dark black ears!)
    ear_in_l = make_ellipsoid_mask(0.056, -0.104, 0.305, 0.016, 0.012, 0.026, noise_amp=0.15)
    ear_in_r = make_ellipsoid_mask(-0.056, -0.104, 0.305, 0.016, 0.012, 0.026, noise_amp=0.15)
    ear_mask = math_node('MAXIMUM', ear_in_l, ear_in_r)

    mix_ear = nt.nodes.new('ShaderNodeMix')
    mix_ear.data_type = 'RGBA'
    mix_ear.inputs[7].default_value = (0.009, 0.007, 0.007, 1.0)
    nt.links.new(ear_mask, mix_ear.inputs[0])
    nt.links.new(coat_ramp.outputs['Color'], mix_ear.inputs[6])

    white_col = nt.nodes.new('ShaderNodeValToRGB')
    white_col.color_ramp.elements[0].position = 0.2
    white_col.color_ramp.elements[0].color = (0.74, 0.76, 0.80, 1.0)
    white_col.color_ramp.elements[1].position = 0.85
    white_col.color_ramp.elements[1].color = (0.96, 0.96, 0.98, 1.0)
    nt.links.new(fur_noise.outputs['Fac'], white_col.inputs['Fac'])

    mix_white = nt.nodes.new('ShaderNodeMix')
    mix_white.data_type = 'RGBA'
    nt.links.new(white_mask, mix_white.inputs[0])
    nt.links.new(mix_ear.outputs[2], mix_white.inputs[6])
    nt.links.new(white_col.outputs['Color'], mix_white.inputs[7])
    nt.links.new(mix_white.outputs[2], bsdf.inputs['Base Color'])

    # Plush matte-velvet fur roughness (0.64 - 0.80 -> ZERO plastic shine, pure rich plush fur!)
    rough_ramp = nt.nodes.new('ShaderNodeValToRGB')
    rough_ramp.color_ramp.elements[0].position = 0.2
    rough_ramp.color_ramp.elements[0].color = (0.64, 0.64, 0.64, 1.0)
    rough_ramp.color_ramp.elements[1].position = 0.85
    rough_ramp.color_ramp.elements[1].color = (0.80, 0.80, 0.80, 1.0)
    nt.links.new(fur_noise.outputs['Fac'], rough_ramp.inputs['Fac'])
    nt.links.new(rough_ramp.outputs['Color'], bsdf.inputs['Roughness'])

    bump = nt.nodes.new('ShaderNodeBump')
    bump.inputs['Strength'].default_value = 0.36
    bump.inputs['Distance'].default_value = 0.0020
    nt.links.new(fur_noise.outputs['Fac'], bump.inputs['Height'])
    nt.links.new(bump.outputs['Normal'], bsdf.inputs['Normal'])

    body_obj.data.materials.clear()
    body_obj.data.materials.append(mat)

    scene = bpy.context.scene
    prev_engine = scene.render.engine
    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'CPU'
    scene.cycles.samples = 8
    scene.cycles.use_denoising = False
    scene.render.bake.margin = 8
    scene.render.bake.use_pass_direct = False
    scene.render.bake.use_pass_indirect = False
    scene.render.bake.use_pass_color = True

    def bake_pass(img_name, filepath, bake_type, colorspace='sRGB'):
        img = bpy.data.images.new(img_name, width=2048, height=2048, alpha=False)
        img.colorspace_settings.name = colorspace
        bake_node = nt.nodes.new('ShaderNodeTexImage')
        bake_node.image = img
        for n in nt.nodes:
            n.select = False
        bake_node.select = True
        nt.nodes.active = bake_node

        bpy.ops.object.select_all(action='DESELECT')
        body_obj.select_set(True)
        bpy.context.view_layer.objects.active = body_obj
        bpy.ops.object.bake(type=bake_type)
        img.filepath_raw = filepath
        img.file_format = 'PNG'
        img.save()
        nt.nodes.remove(bake_node)
        return img

    albedo_img = bake_pass("CatAlbedoBaked", os.path.join(TEX_DIR, "cat_albedo.png"), 'DIFFUSE', 'sRGB')
    rough_img = bake_pass("CatRoughBaked", os.path.join(TEX_DIR, "cat_roughness.png"), 'ROUGHNESS', 'Non-Color')
    norm_img = bake_pass("CatNormalBaked", os.path.join(TEX_DIR, "cat_normal.png"), 'NORMAL', 'Non-Color')
    scene.render.engine = prev_engine

    baked_mat = bpy.data.materials.new("CatFurPBR")
    baked_mat.use_nodes = True
    bnt = baked_mat.node_tree
    b_bsdf = next(n for n in bnt.nodes if n.type == 'BSDF_PRINCIPLED')

    t_col = bnt.nodes.new('ShaderNodeTexImage')
    t_col.image = albedo_img
    bnt.links.new(t_col.outputs['Color'], b_bsdf.inputs['Base Color'])

    t_rgh = bnt.nodes.new('ShaderNodeTexImage')
    t_rgh.image = rough_img
    bnt.links.new(t_rgh.outputs['Color'], b_bsdf.inputs['Roughness'])

    t_nrm = bnt.nodes.new('ShaderNodeTexImage')
    t_nrm.image = norm_img
    nrm_map = bnt.nodes.new('ShaderNodeNormalMap')
    nrm_map.inputs['Strength'].default_value = 0.85
    bnt.links.new(t_nrm.outputs['Color'], nrm_map.inputs['Color'])
    bnt.links.new(nrm_map.outputs['Normal'], b_bsdf.inputs['Normal'])

    if 'Sheen Weight' in b_bsdf.inputs:
        b_bsdf.inputs['Sheen Weight'].default_value = 0.20
        b_bsdf.inputs['Sheen Roughness'].default_value = 0.45
        b_bsdf.inputs['Sheen Tint'].default_value = (0.30, 0.34, 0.44, 1.0)
    if 'Specular IOR Level' in b_bsdf.inputs:
        b_bsdf.inputs['Specular IOR Level'].default_value = 0.28

    body_obj.data.materials.clear()
    body_obj.data.materials.append(baked_mat)
    print("Baked V3 velvety jet-black 2K PBR maps with crisp V-locket!")
    return baked_mat


def build_floral_cushion():
    """
    Cozy plush sofa cushion inspired by the user's orange-rose floral blanket (Photos 1-3)!
    WORLD-SPACE flush fit: pillow crest at world Z = +0.008m with soft cozy weight dimple under cat at Z = 0.000m!
    """
    bpy.ops.mesh.primitive_uv_sphere_add(segments=56, ring_count=32, radius=0.48, location=(0.0, -0.04, -0.058))
    cush = bpy.context.active_object
    cush.name = "FloralCushion"
    cush.scale = (0.88, 1.12, 0.145)
    # Apply BOTH location AND scale so vertex coords are true world-space!
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

    mesh = cush.data
    n = len(mesh.vertices)
    co = np.empty(n * 3, dtype=np.float64)
    mesh.vertices.foreach_get("co", co)
    co = co.reshape((n, 3))
    x, y, z = co[:, 0], co[:, 1], co[:, 2]

    # Top surface sits FLUSH around world Z = +0.006m, gently dipping to -0.002m under cat's torso & paws!
    top = z > -0.055
    r_cat = np.sqrt((x / 0.24) ** 2 + ((y - 0.00) / 0.36) ** 2)
    sink = np.exp(-r_cat * r_cat) * 0.0085
    fold = np.sin(x * 24.0 + y * 15.0) * 0.0022 + np.cos(y * 20.0 - x * 12.0) * 0.0018
    z[top] = np.minimum(z[top], 0.0085) - sink[top] + fold[top] * 0.50

    bot = z < -0.118
    z[bot] = -0.118 + (z[bot] + 0.118) * 0.25

    co[:, 2] = z
    mesh.vertices.foreach_set("co", co.ravel())
    mesh.update()
    for poly in mesh.polygons:
        poly.use_smooth = True

    # Planar top-down UV projection so roses don't pinch at poles!
    bm = bmesh.new()
    bm.from_mesh(mesh)
    uv_layer = bm.loops.layers.uv.verify()
    for face in bm.faces:
        for loop in face.loops:
            vx, vy = loop.vert.co.x, loop.vert.co.y
            u = 0.5 + vx / 0.88
            v = 0.5 + (vy + 0.04) / 1.10
            loop[uv_layer].uv = (max(0.0, min(1.0, u)), max(0.0, min(1.0, v)))
    bm.to_mesh(mesh)
    bm.free()

    # Lush warm terracotta-orange roses & vintage cream fleece blanket texture (Photos 1-3!)
    size = 1024
    yy, xx = np.mgrid[0:size, 0:size].astype(np.float32)
    u, v = xx / size, yy / size

    cr = np.full((size, size), 0.78, dtype=np.float32)
    cg = np.full((size, size), 0.67, dtype=np.float32)
    cb = np.full((size, size), 0.54, dtype=np.float32)

    fleece = 0.92 + 0.08 * np.sin(xx * 0.9) * np.cos(yy * 0.9)
    rng = np.random.default_rng(77)

    # Muted olive-sage botanical leaves
    for _ in range(38):
        lx, ly = rng.uniform(0.06, 0.94), rng.uniform(0.06, 0.94)
        ang = rng.uniform(0, math.pi * 2)
        dx, dy = u - lx, v - ly
        rx = dx * math.cos(ang) + dy * math.sin(ang)
        ry = -dx * math.sin(ang) + dy * math.cos(ang)
        d = np.sqrt((rx / 0.075) ** 2 + (ry / 0.028) ** 2)
        m = np.clip((1.0 - d) * 3.8, 0.0, 1.0) * 0.72
        cr = cr * (1 - m) + 0.25 * m
        cg = cg * (1 - m) + 0.34 * m
        cb = cb * (1 - m) + 0.22 * m

    # Large rich burnt-orange & cream vintage roses (directly matching the blanket in Photo 1!)
    roses = [
        (0.24, 0.26, 0.145), (0.74, 0.25, 0.155), (0.48, 0.52, 0.165),
        (0.22, 0.74, 0.140), (0.76, 0.74, 0.145), (0.50, 0.14, 0.120),
        (0.50, 0.86, 0.120), (0.12, 0.50, 0.115), (0.88, 0.50, 0.115),
    ]
    for rx0, ry0, rad in roses:
        dx, dy = u - rx0, v - ry0
        dist = np.sqrt(dx * dx + dy * dy)
        ang = np.arctan2(dy, dx)
        # Layered organic rose petals
        p1 = 0.5 + 0.5 * np.sin(dist * (52.0 / rad * 0.13) + ang * 5.0 + np.sin(ang * 3.0) * 0.6)
        p2 = 0.5 + 0.5 * np.cos(dist * (28.0 / rad * 0.13) - ang * 3.0)
        petal = 0.65 * p1 + 0.35 * p2
        outer = np.clip((rad - dist) / (rad * 0.24), 0.0, 1.0)
        tr = np.clip(dist / rad, 0.0, 1.0)
        rr = np.interp(tr, [0.0, 0.42, 0.80, 1.0], [0.76, 0.88, 0.95, 0.86]) * (0.74 + 0.34 * petal)
        rg = np.interp(tr, [0.0, 0.42, 0.80, 1.0], [0.22, 0.38, 0.64, 0.64]) * (0.68 + 0.40 * petal)
        rb = np.interp(tr, [0.0, 0.42, 0.80, 1.0], [0.09, 0.18, 0.42, 0.46]) * (0.65 + 0.42 * petal)
        m = outer * 0.94
        cr = cr * (1 - m) + np.clip(rr, 0, 1) * m
        cg = cg * (1 - m) + np.clip(rg, 0, 1) * m
        cb = cb * (1 - m) + np.clip(rb, 0, 1) * m

    cr, cg, cb = np.clip(cr * fleece, 0, 1), np.clip(cg * fleece, 0, 1), np.clip(cb * fleece, 0, 1)

    c_img = bpy.data.images.new("FloralCushionTex", width=size, height=size, alpha=True)
    rgba = np.ones((size, size, 4), dtype=np.float32)
    rgba[:, :, 0], rgba[:, :, 1], rgba[:, :, 2] = cr, cg, cb
    c_img.pixels.foreach_set(rgba.ravel())
    c_img.filepath_raw = os.path.join(TEX_DIR, "floral_cushion.png")
    c_img.file_format = 'PNG'
    c_img.save()

    c_mat = bpy.data.materials.new("FloralCushionMat")
    c_mat.use_nodes = True
    cnt = c_mat.node_tree
    cbdf = next(n for n in cnt.nodes if n.type == 'BSDF_PRINCIPLED')
    ctex = cnt.nodes.new('ShaderNodeTexImage')
    ctex.image = c_img
    cnt.links.new(ctex.outputs['Color'], cbdf.inputs['Base Color'])
    cbdf.inputs['Roughness'].default_value = 0.90
    if 'Sheen Weight' in cbdf.inputs:
        cbdf.inputs['Sheen Weight'].default_value = 0.42
        cbdf.inputs['Sheen Roughness'].default_value = 0.70
    cush.data.materials.append(c_mat)
    return cush


def export_glbs(cat_root, cat_parts, cushion_obj):
    cat_glb = os.path.join(MODELS_DIR, "cat_squishy.glb")
    cushion_glb = os.path.join(MODELS_DIR, "floral_cushion.glb")

    # Export Cat hierarchy only
    bpy.ops.object.select_all(action='DESELECT')
    cat_root.select_set(True)
    for o in cat_parts:
        o.select_set(True)
    bpy.ops.export_scene.gltf(
        filepath=cat_glb,
        export_format='GLB',
        use_selection=True,
        export_apply=True,
        export_texcoords=True,
        export_normals=True,
        export_tangents=True,
        export_materials='EXPORT',
        export_yup=True,
    )

    # Export Cushion only
    bpy.ops.object.select_all(action='DESELECT')
    cushion_obj.select_set(True)
    bpy.ops.export_scene.gltf(
        filepath=cushion_glb,
        export_format='GLB',
        use_selection=True,
        export_apply=True,
        export_texcoords=True,
        export_normals=True,
        export_materials='EXPORT',
        export_yup=True,
    )

    print(f"EXPORTED GLB: {cat_glb} ({os.path.getsize(cat_glb) / 1024:.1f} KB)")
    print(f"EXPORTED GLB: {cushion_glb} ({os.path.getsize(cushion_glb) / 1024:.1f} KB)")


def main():
    clear_scene()
    setup_studio()

    parts = []
    parts += build_torso_and_haunches()
    parts += build_neck_and_head()
    parts += build_ears()
    parts += build_stretched_forelegs()
    parts += build_curled_tail()

    body, snout_tip_y = fuse_and_sculpt_cat(parts)
    eyes, nose = build_eyes_and_nose(snout_tip_y)
    whiskers = build_3d_white_whiskers()
    paw_pads = build_paw_pads()
    build_and_bake_body_pbr(body)

    cat_root = bpy.data.objects.new("UserCatRoot", None)
    bpy.context.scene.collection.objects.link(cat_root)
    cat_parts = [body, nose, whiskers, paw_pads] + eyes
    for part in cat_parts:
        part.parent = cat_root

    cushion = build_floral_cushion()

    bpy.ops.file.pack_all()
    bpy.ops.wm.save_as_mainfile(filepath=BLEND_PATH)
    export_glbs(cat_root, cat_parts, cushion)
    print(f"SAVED V3 BLEND: {BLEND_PATH}")
    print("Cat dimensions:", [round(v, 3) for v in body.dimensions])


if __name__ == "__main__":
    main()
