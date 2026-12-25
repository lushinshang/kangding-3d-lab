import os
import bpy

# Clear default scene
bpy.ops.wm.read_factory_settings(use_empty=True)

def make_material(name, color, metallic=0.1, roughness=0.35):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    if bsdf:
        bsdf.inputs["Base Color"].default_value = (*color, 1.0)
        bsdf.inputs["Metallic"].default_value = metallic
        bsdf.inputs["Roughness"].default_value = roughness
    return mat

# 1. Base pedestal (teal cube)
bpy.ops.mesh.primitive_cube_add(size=1.8, location=(0, 0, -0.55))
base = bpy.context.active_object
base.name = "Pedestal"
base.scale = (1.1, 1.1, 0.32)
base.data.materials.append(make_material("TealMat", (0.11, 0.31, 0.37), metallic=0.15, roughness=0.45))

# 2. Main torus (warm amber/gold)
bpy.ops.mesh.primitive_torus_add(
    major_radius=0.65,
    minor_radius=0.22,
    major_segments=48,
    minor_segments=24,
    location=(0, 0, 0.35),
    rotation=(1.1, 0.25, 0.0),
)
torus = bpy.context.active_object
torus.name = "AmberTorus"
torus.data.materials.append(make_material("AmberMat", (0.95, 0.72, 0.14), metallic=0.65, roughness=0.22))

# 3. Floating sphere accent (coral red)
bpy.ops.mesh.primitive_uv_sphere_add(radius=0.28, segments=32, ring_count=16, location=(0.55, -0.35, 0.85))
sphere = bpy.context.active_object
sphere.name = "AccentSphere"
sphere.data.materials.append(make_material("CoralMat", (0.86, 0.32, 0.24), metallic=0.2, roughness=0.28))

# Smooth shading
for obj in (torus, sphere):
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.shade_smooth()

# Export to GLB
out_dir = "/workspace/public"
os.makedirs(out_dir, exist_ok=True)
out_path = os.path.join(out_dir, "test.glb")

bpy.ops.export_scene.gltf(
    filepath=out_path,
    export_format="GLB",
    export_yup=True,
    export_apply=True,
)
print(f"EXPORTED_GLB={out_path}")
print(f"BLENDER_VERSION={bpy.app.version_string}")
