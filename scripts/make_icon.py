import os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.makedirs(os.path.join(ROOT, "dist"), exist_ok=True)
from PIL import Image, ImageDraw
def logo(n):
    s = 4  # draw big, then shrink for smooth edges
    N = n * s
    img = Image.new('RGBA', (N, N), (0, 0, 0, 0))
    # gradient
    grad = Image.new('RGBA', (N, N))
    px = grad.load()
    a, b = (91, 140, 255), (164, 91, 255)
    for y in range(N):
        for x in range(N):
            t = (x + y) / (2 * N - 2)
            px[x, y] = tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3)) + (255,)
    mask = Image.new('L', (N, N), 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, N - 1, N - 1], radius=int(N * 0.27), fill=255)
    img.paste(grad, (0, 0), mask)
    d = ImageDraw.Draw(img)
    k = N / 24.0
    w = max(int(2.2 * k), 2)
    P = lambda x, y: (x * k, y * k)
    d.line([P(12, 6), P(12, 14)], fill='white', width=w)
    d.line([P(8.5, 10.5), P(12, 14), P(15.5, 10.5)], fill='white', width=w, joint='curve')
    d.line([P(7, 17.5), P(17, 17.5)], fill='white', width=w)
    for (x, y) in [P(12, 6), P(8.5, 10.5), P(15.5, 10.5), P(7, 17.5), P(17, 17.5), P(12, 14)]:
        r = w / 2
        d.ellipse([x - r, y - r, x + r, y + r], fill='white')
    return img.resize((n, n), Image.LANCZOS)
big = logo(256)
big.save(os.path.join(ROOT, 'installer', 'icon.ico'), sizes=[(16, 16), (24, 24), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)])
big.save(os.path.join(ROOT, 'dist', 'icon_preview.png'))
print('icon ok')
