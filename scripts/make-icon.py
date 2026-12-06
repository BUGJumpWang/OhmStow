import math
import os
import struct
import zlib

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))

def inside(x, y, left, top, right, bottom, radius):
    cx = max(left + radius, min(x, right - radius))
    cy = max(top + radius, min(y, bottom - radius))
    return (x - cx) ** 2 + (y - cy) ** 2 <= radius ** 2

def sample(x, y):
    if not inside(x, y, 4, 4, 252, 252, 58):
        return (0, 0, 0, 0)
    t = (x + y) / 512
    color = [int(99 - 67 * t), int(204 - 55 * t), int(248 - 27 * t), 255]
    if y < 22 and 36 < x < 220:
        color = [int(c * .86 + 255 * .14) for c in color[:3]] + [255]
    white = False
    if inside(x, y, 72, 72, 184, 184, 17) and not inside(x, y, 80, 80, 176, 176, 10):
        white = True
    if inside(x, y, 104, 104, 152, 152, 7) and not inside(x, y, 111, 111, 145, 145, 2):
        white = True
    for p in (90, 115, 140, 165):
        if inside(x, y, p - 4, 54, p + 4, 76, 3) or inside(x, y, p - 4, 180, p + 4, 202, 3):
            white = True
        if inside(x, y, 54, p - 4, 76, p + 4, 3) or inside(x, y, 180, p - 4, 202, p + 4, 3):
            white = True
    if (x - 91) ** 2 + (y - 165) ** 2 < 9:
        white = True
    return (245, 253, 255, 255) if white else tuple(color)

def png(size):
    raw = bytearray()
    for y in range(size):
        raw.append(0)
        for x in range(size):
            points = [sample((x + dx) * 256 / size, (y + dy) * 256 / size) for dx in (.25, .75) for dy in (.25, .75)]
            raw.extend(int(sum(p[i] for p in points) / 4) for i in range(4))
    def chunk(name, data):
        return struct.pack('!I', len(data)) + name + data + struct.pack('!I', zlib.crc32(name + data) & 0xffffffff)
    return b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('!2I5B', size, size, 8, 6, 0, 0, 0)) + chunk(b'IDAT', zlib.compress(bytes(raw), 9)) + chunk(b'IEND', b'')

os.makedirs(os.path.join(ROOT, 'assets'), exist_ok=True)
images = [(size, png(size)) for size in (16, 32, 48, 64, 128, 256)]
with open(os.path.join(ROOT, 'assets', 'icon.png'), 'wb') as f:
    f.write(images[-1][1])
offset = 6 + 16 * len(images)
entries = []
for size, data in images:
    entries.append(struct.pack('<4B2H2I', size % 256, size % 256, 0, 0, 1, 32, len(data), offset))
    offset += len(data)
with open(os.path.join(ROOT, 'assets', 'icon.ico'), 'wb') as f:
    f.write(struct.pack('<3H', 0, 1, len(images)) + b''.join(entries) + b''.join(data for _, data in images))
print('OhmStow icons created.')
