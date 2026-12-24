# Finds the parts of the Fyne logo, so that the home page can put them together before the eyes of the visitor.
# The logo exists as a picture only, so it is not drawn again: this finds the outline of each of its triangles,
# and the page shows the picture itself through thirty-six windows of that shape. Needs numpy and Pillow.
#
#   python scripts/marks.py src/assets/marks/fyne.png src/assets/marks/fyne-parts.json
#
# Each part: the ring it belongs to, from the inside out; its place in that ring, clockwise from the top; and its
# outline, in thousandths of the picture.
import json
import math
import sys

import numpy as np
from PIL import Image

src, out = sys.argv[1:3]
alpha = np.asarray(Image.open(src).convert('RGBA'))[..., 3]
h, w = alpha.shape
seen = np.zeros((h, w), bool)
parts = []
for y, x in zip(*np.nonzero(alpha > 24)):
    if seen[y, x]:
        continue
    seen[y, x] = True
    todo, own = [(y, x)], []
    while todo:
        a, b = todo.pop()
        own.append((b, a))
        for c, d in ((a + 1, b), (a - 1, b), (a, b + 1), (a, b - 1)):
            if 0 <= c < h and 0 <= d < w and not seen[c, d] and alpha[c, d] > 24:
                seen[c, d] = True
                todo.append((c, d))
    if len(own) > 60:
        parts.append(own)


def hull(points):
    """The convex outline, by Andrew's monotone chain."""
    points = sorted(set(points))
    half = []
    for order in (points, points[::-1]):
        line = []
        for p in order:
            while len(line) > 1 and (line[-1][0] - line[-2][0]) * (p[1] - line[-2][1]) - (line[-1][1] - line[-2][1]) * (p[0] - line[-2][0]) <= 0:
                line.pop()
            line.append(p)
        half += line[:-1]
    return half


def simpler(line, most):
    """The outline with as few corners as keep it within `most` pixels."""
    line = list(line)
    while len(line) > 3:
        cost = []
        for i, (x, y) in enumerate(line):
            (ax, ay), (bx, by) = line[i - 1], line[(i + 1) % len(line)]
            cost.append(abs((bx - ax) * (ay - y) - (ax - x) * (by - ay)) / (math.hypot(bx - ax, by - ay) or 1))
        i = min(range(len(line)), key=cost.__getitem__)
        if cost[i] > most:
            break
        line.pop(i)
    return line


middle = [np.mean([np.mean([p[k] for p in own]) for own in parts]) + 0.5 for k in (0, 1)]
found = []
for own in parts:
    cx, cy = (np.mean([p[k] for p in own]) + 0.5 for k in (0, 1))
    # A little wider than the part, so that its soft edge stays whole.
    edge = [(x + 0.5 + (x + 0.5 - cx) / math.hypot(x + 0.5 - cx, y + 0.5 - cy) * 2.6, y + 0.5 + (y + 0.5 - cy) / math.hypot(x + 0.5 - cx, y + 0.5 - cy) * 2.6) for x, y in simpler(hull(own), 0.7)]
    found.append((math.hypot(cx - middle[0], cy - middle[1]), math.degrees(math.atan2(cx - middle[0], middle[1] - cy)) % 360, edge))
found.sort()
rings = [found[i:i + 12] for i in range(0, len(found), 12)]
assert len(found) == 36 and all(rings[i][-1][0] < rings[i + 1][0][0] for i in range(2)), [round(f[0]) for f in found]
result = [{'ring': r, 'place': k, 'outline': [[round(x / w * 1000), round(y / h * 1000)] for x, y in edge]} for r, ring in enumerate(rings) for k, (_, _, edge) in enumerate(sorted(ring, key=lambda f: f[1]))]
json.dump({'middle': [round(middle[0] / w * 1000), round(middle[1] / h * 1000)], 'parts': result}, open(out, 'w', newline='\n'), separators=(',', ':'))
print(len(result), 'parts, middle', middle, 'corners', sum(len(p['outline']) for p in result))
