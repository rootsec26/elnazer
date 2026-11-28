import sys
from rembg import remove, new_session
from PIL import Image

model = sys.argv[1] if len(sys.argv) > 1 else "u2net"
session = new_session(model)
img = Image.open("public/teacher-guide-original.png")
out = remove(
    img,
    session=session,
    alpha_matting=True,
    alpha_matting_foreground_threshold=240,
    alpha_matting_background_threshold=10,
    alpha_matting_erode_size=5,
)
out.save("public/teacher-cutout.png", optimize=True)
w = out.resize((out.width, min(out.height, 1400)), Image.LANCZOS) if out.height > 1400 else out
w.save("public/teacher-cutout.webp", "WEBP", quality=85, method=6)
print("done", model, out.size)
