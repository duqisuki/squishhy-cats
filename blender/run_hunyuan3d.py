import os
import shutil
import sys
from pathlib import Path
from gradio_client import Client, handle_file

REF_IMG = r"C:\Users\dimas\.gemini\antigravity\scratch\squishy-cat-3d\assets\cat_studio_ref.jpg"
OUT_DIR = Path(r"C:\Users\dimas\.gemini\antigravity\scratch\squishy-cat-3d\assets")
OUT_DIR.mkdir(parents=True, exist_ok=True)

def try_space(space_url):
    print(f"Connecting to {space_url} ...", flush=True)
    client = Client(space_url)
    print("Submitting /generation_all (High-detail shape + PBR texture)...", flush=True)
    result = client.predict(
        image=handle_file(REF_IMG),
        mv_image_front=None,
        mv_image_back=None,
        mv_image_left=None,
        mv_image_right=None,
        steps=35,
        guidance_scale=5.5,
        seed=42,
        octree_resolution=320,
        check_box_rembg=True,
        num_chunks=8000,
        randomize_seed=False,
        api_name="/generation_all",
    )
    print("Raw result:", result, flush=True)
    # Result tuple: (file_white, file_textured, html_out, mesh_stats, seed)
    saved = []
    for idx, item in enumerate(result[:2]):
        path = None
        if isinstance(item, str) and os.path.exists(item):
            path = item
        elif isinstance(item, dict) and item.get("value") and os.path.exists(item["value"]):
            path = item["value"]
        if path:
            ext = Path(path).suffix or ".glb"
            tag = "white" if idx == 0 else "textured"
            dest = OUT_DIR / f"hunyuan_cat_{tag}{ext}"
            shutil.copy2(path, dest)
            print(f"SAVED_{tag.upper()}: {dest} ({dest.stat().st_size / 1024:.1f} KB)", flush=True)
            saved.append(dest)
    return saved

if __name__ == "__main__":
    for url in ["https://tencent-hunyuan3d-2-1.hf.space/", "https://tencent-hunyuan3d-2.hf.space/"]:
        try:
            files = try_space(url)
            if files:
                sys.exit(0)
        except Exception as e:
            print(f"Space {url} error: {e}", flush=True)
    sys.exit(1)
