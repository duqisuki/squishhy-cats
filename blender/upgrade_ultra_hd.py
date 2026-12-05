import bpy
import bmesh
import math
import os
import numpy as np
from mathutils import Vector

PROJECT_DIR = r"C:\Users\dimas\.gemini\antigravity\scratch\squishy-cat-3d"
RAW_TOASTER_BLEND = os.path.join(PROJECT_DIR, "blender", "user_cat_hunyuan3d_500k_raw.blend")
MODELS_DIR = os.path.join(PROJECT_DIR, "public", "models")


def enhance_albedo_and_make_fur_normal(img, tag, normal_size=2048, sharpen_amount=0.38, normal_strength=2.2):
    """
    1. Apply gentle photographic Unsharp Mask directly to the cat's fur albedo (4K or 2K)
       so individual fur hairs, eye irises, and tabby stripes look razor-crisp in WebGL!
    2. Synthesize a genuine Tangent-Space Fur-Strand Normal Map (2048x2048) via Scharr
       gradients of local fur luminance so studio lights catch living hair micro-relief!
    """
    w, h = img.size[0], img.size[1]
    pix = np.empty(w * h * 4, dtype=np.float32)
    img.pixels.foreach_get(pix)
    rgba = pix.reshape((h, w, 4))
    rgb = rgba[:, :, :3]

    # Fast separable 3x3 Gaussian blur in numpy (zero external deps!)
    def blur3(arr):
        p = np.pad(arr, ((1, 1), (1, 1), (0, 0)), mode='edge')
        h_blur = 0.25 * p[1:-1, :-2] + 0.50 * p[1:-1, 1:-1] + 0.25 * p[1:-1, 2:]
        p2 = np.pad(h_blur, ((1, 1), (0, 0), (0, 0)), mode='edge')
        return 0.25 * p2[:-2, :] + 0.50 * p2[1:-1, :] + 0.25 * p2[2:, :]

    blurred = blur3(rgb)
    # Unsharp mask with soft halo clamp
    detail = np.clip(rgb - blurred, -0.14, 0.14)
    sharpened = np.clip(rgb + detail * sharpen_amount, 0.0, 1.0)
    rgba[:, :, :3] = sharpened
    img.pixels.foreach_set(rgba.ravel())
    img.pack()

    # Build Fur-Strand Normal Map at normal_size x normal_size (downsample cleanly if 4K -> 2K)
    luma = 0.299 * sharpened[:, :, 0] + 0.587 * sharpened[:, :, 1] + 0.114 * sharpened[:, :, 2]
    if w > normal_size:
        step = max(1, w // normal_size)
        luma_n = luma[::step, ::step]
    else:
        luma_n = luma
    nh, nw = luma_n.shape

    # High-pass fur height (removes large bright/dark coat color patches so white spots don't look carved!)
    # Only keeps FINE hair-strand micro-frequency!
    p1 = np.pad(luma_n, ((2, 2), (2, 2)), mode='edge')
    coarse = (
        p1[:-4, :-4] + p1[:-4, 2:-2] + p1[:-4, 4:]
        + p1[2:-2, :-4] + 2.0 * p1[2:-2, 2:-2] + p1[2:-2, 4:]
        + p1[4:, :-4] + p1[4:, 2:-2] + p1[4:, 4:]
    ) / 10.0
    hair_h = np.clip(luma_n - coarse, -0.12, 0.12)

    # Scharr gradients -> tangent-space normal map!
    ph = np.pad(hair_h, ((1, 1), (1, 1)), mode='edge')
    gx = (
        3.0 * ph[:-2, 2:] + 10.0 * ph[1:-1, 2:] + 3.0 * ph[2:, 2:]
        - 3.0 * ph[:-2, :-2] - 10.0 * ph[1:-1, :-2] - 3.0 * ph[2:, :-2]
    ) * (normal_strength / 16.0)
    gy = (
        3.0 * ph[2:, :-2] + 10.0 * ph[2:, 1:-1] + 3.0 * ph[2:, 2:]
        - 3.0 * ph[:-2, :-2] - 10.0 * ph[:-2, 1:-1] - 3.0 * ph[:-2, 2:]
    ) * (normal_strength / 16.0)

    nx = -gx
    ny = -gy
    nz = np.ones_like(nx)
    inv_len = 1.0 / np.sqrt(nx * nx + ny * ny + nz * nz)
    nx *= inv_len
    ny *= inv_len
    nz *= inv_len

    n_img_name = f"{tag}_FurNormal"
    old = bpy.data.images.get(n_img_name)
    if old:
        bpy.data.images.remove(old)
    n_img = bpy.data.images.new(n_img_name, width=nw, height=nh, alpha=False)
    n_img.colorspace_settings.name = 'Non-Color'
    n_rgba = np.ones((nh, nw, 4), dtype=np.float32)
    n_rgba[:, :, 0] = np.clip(nx * 0.5 + 0.5, 0.0, 1.0)
    n_rgba[:, :, 1] = np.clip(ny * 0.5 + 0.5, 0.0, 1.0)
    n_rgba[:, :, 2] = np.clip(nz * 0.5 + 0.5, 0.0, 1.0)
    n_img.pixels.foreach_set(n_rgba.ravel())
    n_img.pack()
    print(f"  Enhanced albedo ({w}x{h}) + synthesized Fur Normal Map ({nw}x{nh}) for {tag}")
    return n_img


def attach_fur_normal_to_material(obj, tag, roughness=0.76, normal_strength=0.45):
    for mat in obj.data.materials:
        if not mat or not mat.use_nodes:
            continue
        nt = mat.node_tree
        bsdf = next((n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'), None)
        tex = next((n for n in nt.nodes if n.type == 'TEX_IMAGE' and n.image and not n.image.name.endswith("_FurNormal")), None)
        if not bsdf or not tex or not tex.image:
            continue

        # Remove any previous synthesized normal nodes if re-running
        for n in list(nt.nodes):
            if n.name.startswith("UltraHD_"):
                nt.nodes.remove(n)

        n_img = enhance_albedo_and_make_fur_normal(tex.image, tag)

        n_tex = nt.nodes.new('ShaderNodeTexImage')
        n_tex.name = "UltraHD_FurNormalTex"
        n_tex.image = n_img

        n_map = nt.nodes.new('ShaderNodeNormalMap')
        n_map.name = "UltraHD_FurNormalMap"
        n_map.inputs['Strength'].default_value = normal_strength

        nt.links.new(n_tex.outputs['Color'], n_map.inputs['Color'])
        nt.links.new(n_map.outputs['Normal'], bsdf.inputs['Normal'])

        bsdf.inputs['Roughness'].default_value = roughness
        if 'Specular IOR Level' in bsdf.inputs:
            bsdf.inputs['Specular IOR Level'].default_value = 0.24
        if 'Sheen Weight' in bsdf.inputs:
            bsdf.inputs['Sheen Weight'].default_value = 0.14
            bsdf.inputs['Sheen Roughness'].default_value = 0.45


def export_ultra_hd_glb(root, mesh_objs, out_name):
    # Temporarily place root at world origin (0,0,0) for clean GLB export!
    prev_loc = root.location.copy()
    root.location = (0.0, 0.0, 0.0)
    bpy.context.view_layer.update()

    glb_path = os.path.join(MODELS_DIR, out_name)
    bpy.ops.object.select_all(action='DESELECT')
    root.select_set(True)
    for o in mesh_objs:
        o.hide_viewport = False
        o.hide_render = False
        o.select_set(True)

    bpy.ops.export_scene.gltf(
        filepath=glb_path,
        export_format='GLB',
        use_selection=True,
        export_apply=True,
        export_texcoords=True,
        export_normals=True,
        export_tangents=True,
        export_materials='EXPORT',
        export_yup=True,
        export_image_format='JPEG',
        export_jpeg_quality=92,
        export_image_quality=92,
        export_draco_mesh_compression_enable=True,
        export_draco_mesh_compression_level=6,
        export_draco_position_quantization=14,
        export_draco_normal_quantization=11,
        export_draco_texcoord_quantization=13,
    )

    root.location = prev_loc
    kb = os.path.getsize(glb_path) / 1024.0
    print(f"EXPORTED ULTRA-HD DRACO GLB: {out_name} -> {kb:.1f} KB ({kb/1024:.2f} MB)")


def upgrade_toaster_from_raw_4k():
    print("\n=== Upgrading #1 TOASTER from untouched 500k + 4K raw master ===")
    # Append untouched UserCat_Hunyuan3D from 500k raw backup!
    old_hd = bpy.data.objects.get("Toaster_UltraHD")
    if old_hd:
        bpy.data.objects.remove(old_hd, do_unlink=True)

    with bpy.data.libraries.load(RAW_TOASTER_BLEND, link=False) as (data_from, data_to):
        if "UserCat_Hunyuan3D" in data_from.objects:
            data_to.objects = ["UserCat_Hunyuan3D"]

    raw_obj = data_to.objects[0]
    raw_obj.name = "Toaster_UltraHD"
    bpy.context.scene.collection.objects.link(raw_obj)

    bpy.ops.object.select_all(action='DESELECT')
    raw_obj.select_set(True)
    bpy.context.view_layer.objects.active = raw_obj

    # Apply exact same scale & alignment as Toaster (length=0.78m, centered X=0, Y=-0.04, Z=0.0)
    bb = [raw_obj.matrix_world @ Vector(c) for c in raw_obj.bound_box]
    sx = max(v.x for v in bb) - min(v.x for v in bb)
    sy = max(v.y for v in bb) - min(v.y for v in bb)
    sf = 0.78 / max(sx, sy)
    raw_obj.scale = (sf, sf, sf)
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)

    bb = [raw_obj.matrix_world @ Vector(c) for c in raw_obj.bound_box]
    cx = 0.5 * (min(v.x for v in bb) + max(v.x for v in bb))
    cy = 0.5 * (min(v.y for v in bb) + max(v.y for v in bb))
    min_z = min(v.z for v in bb)
    raw_obj.location = (-cx, -cy - 0.04, -min_z)
    bpy.ops.object.transform_apply(location=True, rotation=False, scale=False)

    # Decimate gently from 500k -> 140,000 ULTRA-HD smooth triangles (over 3.2x higher detail!)
    cur_p = len(raw_obj.data.polygons)
    if cur_p > 150000:
        dec = raw_obj.modifiers.new(name="UltraHDDecimate", type='DECIMATE')
        dec.decimate_type = 'COLLAPSE'
        dec.ratio = 140000.0 / float(cur_p)
        bpy.ops.object.modifier_apply(modifier=dec.name)

    for p in raw_obj.data.polygons:
        p.use_smooth = True

    attach_fur_normal_to_material(raw_obj, "Toaster", roughness=0.74, normal_strength=0.45)

    # Swap old 44k Toaster mesh under UserCatRoot with our new 140k + 4K Ultra-HD Toaster!
    root = bpy.data.objects["UserCatRoot"]
    whiskers = bpy.data.objects["CatWhiskers"]
    old_toaster = bpy.data.objects.get("UserCat_Hunyuan3D")
    if old_toaster:
        bpy.data.objects.remove(old_toaster, do_unlink=True)
    raw_obj.name = "UserCat_Hunyuan3D"
    raw_obj.parent = root

    print(f"  Toaster Ultra-HD: {len(raw_obj.data.vertices)} verts, {len(raw_obj.data.polygons)} polys (4K albedo + 2K fur normal!)")
    export_ultra_hd_glb(root, [raw_obj, whiskers], "cat_squishy.glb")


def rebuild_symmetric_yenyen_whiskers(obj, root):
    old_w = bpy.data.objects.get("YenYen_Hunyuan3D_Whiskers")
    if old_w:
        bpy.data.objects.remove(old_w, do_unlink=True)

    # Clean symmetric forward vector (0, -1, 0) for Yen-Yen's straight-ahead bread-loaf face!
    nose_pt = Vector((0.022, -0.318, 0.215))
    fwd = Vector((0.0, -1.0, 0.0))
    up = Vector((0.0, 0.0, 1.0))
    left_vec = Vector((1.0, 0.0, 0.0))

    bm = bmesh.new()
    def add_w(p0, p1, p2, p3, r0=0.00038, r1=0.00011, segs=12, sides=5):
        pts = [p0*(1-t)**3 + p1*3*(1-t)**2*t + p2*3*(1-t)*t**2 + p3*t**3 for t in (i/segs for i in range(segs+1))]
        rings = []
        for i, pt in enumerate(pts):
            t = i / segs
            rad = r0 * ((1.0 - t) ** 0.72) + r1 * t
            tang = (pts[i+1] - pt).normalized() if i < segs else (pt - pts[i-1]).normalized()
            ref = Vector((0, 0, 1)) if abs(tang.z) < 0.9 else Vector((1, 0, 0))
            n1 = tang.cross(ref).normalized()
            n2 = tang.cross(n1).normalized()
            rings.append([bm.verts.new(pt + (n1*math.cos(2*math.pi*s/sides) + n2*math.sin(2*math.pi*s/sides))*rad) for s in range(sides)])
        for i in range(segs):
            for s in range(sides):
                sn = (s + 1) % sides
                bm.faces.new((rings[i][s], rings[i][sn], rings[i+1][sn], rings[i+1][s]))
        tip = bm.verts.new(pts[-1])
        for s in range(sides):
            bm.faces.new((rings[-1][s], rings[-1][(s+1)%sides], tip))

    rows = [
        (-0.004,  0.003, 0.082,  0.007, -0.006, 0.016),
        (-0.008,  0.002, 0.098,  0.005, -0.010, 0.022),
        (-0.012,  0.000, 0.090,  0.003, -0.012, 0.026),
        (-0.004, -0.002, 0.102,  0.001, -0.018, 0.014),
        (-0.008, -0.003, 0.110,  0.000, -0.022, 0.020),
        (-0.012, -0.004, 0.096, -0.002, -0.024, 0.026),
        (-0.005, -0.006, 0.086, -0.004, -0.029, 0.012),
        (-0.009, -0.007, 0.090, -0.006, -0.034, 0.018),
        (-0.013, -0.008, 0.076, -0.007, -0.036, 0.022),
    ]
    for side in (-1.0, 1.0):
        out_dir = left_vec * side
        for idx, (fo, zo, L, lift, droop, sweep) in enumerate(rows):
            j = 1.0 + 0.03 * math.sin(idx * 2.5 + side)
            guess = nose_pt + fwd * fo + out_dir * 0.018 + up * (zo - 0.005)
            hit, loc, norm, _ = obj.closest_point_on_mesh(guess)
            p0 = loc - norm * 0.0022 if hit else guess
            p1 = p0 + out_dir * (L * 0.34) + fwd * (0.006 - sweep * 0.10) + up * (lift * 0.72)
            p2 = p0 + out_dir * (L * 0.70) - fwd * (sweep * 0.45) + up * (droop * 0.50 * j)
            p3 = p0 + out_dir * (L * j)    - fwd * (sweep * 0.90) + up * (droop * 1.12 * j)
            add_w(p0, p1, p2, p3)

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    wmesh = bpy.data.meshes.new("YenYen_Hunyuan3D_Whiskers")
    bm.to_mesh(wmesh)
    bm.free()
    wobj = bpy.data.objects.new("YenYen_Hunyuan3D_Whiskers", wmesh)
    bpy.context.scene.collection.objects.link(wobj)
    for p in wobj.data.polygons:
        p.use_smooth = True
    wobj.data.materials.append(bpy.data.materials.get("YenYen_Hunyuan3D_WhiskerMat"))
    wobj.parent = root
    return wobj


def upgrade_subsurf_cat(obj_name, whisker_name, root_name, out_name, tag, roughness=0.78, fix_yenyen_whiskers=False):
    print(f"\n=== Upgrading {tag} to Ultra-HD (~125k smooth tris + sharpened fur + 2K Fur Normal) ===")
    obj = bpy.data.objects[obj_name]
    root = bpy.data.objects[root_name]
    prev_loc = root.location.copy()
    root.location = (0.0, 0.0, 0.0)
    bpy.context.view_layer.update()

    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj

    # Apply Catmull-Clark Subsurf Level 1 -> turns 42k tris into ~126k ultra-smooth curved geometry!
    if len(obj.data.polygons) < 90000:
        sub = obj.modifiers.new(name="UltraHDSmooth", type='SUBSURF')
        sub.subdivision_type = 'CATMULL_CLARK'
        sub.levels = 1
        sub.render_levels = 1
        sub.uv_smooth = 'PRESERVE_CORNERS'
        bpy.ops.object.modifier_apply(modifier=sub.name)

    for p in obj.data.polygons:
        p.use_smooth = True

    attach_fur_normal_to_material(obj, tag, roughness=roughness, normal_strength=0.42)

    if fix_yenyen_whiskers:
        wobj = rebuild_symmetric_yenyen_whiskers(obj, root)
    else:
        wobj = bpy.data.objects[whisker_name]

    print(f"  {tag} Ultra-HD: {len(obj.data.vertices)} verts, {len(obj.data.polygons)} polys")
    export_ultra_hd_glb(root, [obj, wobj], out_name)
    root.location = prev_loc


def main():
    upgrade_toaster_from_raw_4k()
    upgrade_subsurf_cat("Tigra_Hunyuan3D", "Tigra_Hunyuan3D_Whiskers", "Tigra_Hunyuan3D_Root", "tigra_squishy.glb", "Tigra", roughness=0.80)
    upgrade_subsurf_cat("Pinky_Hunyuan3D", "Pinky_Hunyuan3D_Whiskers", "Pinky_Hunyuan3D_Root", "pinky_squishy.glb", "Pinky", roughness=0.76)
    upgrade_subsurf_cat("YenYen_Hunyuan3D", "YenYen_Hunyuan3D_Whiskers", "YenYen_Hunyuan3D_Root", "yenyen_squishy.glb", "YenYen", roughness=0.80, fix_yenyen_whiskers=True)
    print("\nALL 4 ULTRA-HD DRACO CAT GLBs COMPLETE!")


if __name__ == "__main__":
    main()
