// Places the packages in space. The four stages of the work stand in order along a slow curve, so a
// visitor who scrolls travels from the editor to the debugger; the forces between linked packages do
// the rest. Seeded, so the same source always gives the same graph.
const STAGE = {
  edit: [-62, 12, 12],
  build: [-20, -25, 38],
  boot: [40, 20, 26],
  debug: [72, -10, 10],
  git: [-30, 36, -30],
  window: [2, 4, -22],
  core: [34, -32, -10],
  tools: [-74, -34, -44],
};

/** How much room a package takes: a short stack of sheets, or a drum of them above eight files. */
export const radius = (files) => {
  if (files <= 8) return 4.6 + files * 0.32;
  const { cols, rows, scale } = drum(files);
  return Math.hypot((cols * 7.6 * scale) / (2 * Math.PI) + 0.4, (rows * 7 * scale) / 2);
};
export const drum = (files) => {
  const rows = Math.max(2, Math.round(Math.sqrt(files / 2.3)));
  return { rows, cols: Math.ceil(files / rows), scale: files > 60 ? 0.62 : 0.58 };
};

export function layout(nodes, links) {
  let seed = 7;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1;
  const size = nodes.map((n) => radius(n.files.length));
  const p = nodes.map((n) => STAGE[n.group].map((v) => v + rand() * 12));
  // The window is what everything is assembled in: it stands in the middle and holds still.
  const shell = nodes.findIndex((n) => n.path === 'internal/ui/shell');
  const v = nodes.map(() => [0, 0, 0]);
  for (let step = 0; step < 900; step++) {
    const heat = 1 - step / 900;
    for (let i = 0; i < p.length; i++) {
      const f = STAGE[nodes[i].group].map((s, k) => (s - p[i][k]) * 0.018);
      for (let j = 0; j < p.length; j++) {
        if (i === j) continue;
        const d = p[i].map((x, k) => x - p[j][k]);
        // Farther apart sideways and in height than in depth, so names seldom cover each other.
        const r = Math.hypot(d[0], d[1] * 1.25, d[2] * 0.8) || 0.01;
        const near = size[i] + size[j] + 4.5;
        const push = (nodes[i].group === nodes[j].group ? 40 : 60) / (r * r) + (r < near ? (near - r) * 0.09 : 0);
        for (let k = 0; k < 3; k++) f[k] += (d[k] / r) * push;
      }
      for (let k = 0; k < 3; k++) v[i][k] = (v[i][k] + f[k]) * 0.72;
    }
    for (const [a, b] of links) {
      const hub = a === shell || b === shell ? 0.0012 : 0.006;
      for (let k = 0; k < 3; k++) {
        const d = (p[b][k] - p[a][k]) * hub;
        v[a][k] += d;
        v[b][k] -= d;
      }
    }
    for (let i = 0; i < p.length; i++) {
      if (i === shell) {
        p[i] = [...STAGE.window];
        continue;
      }
      for (let k = 0; k < 3; k++) p[i][k] += Math.max(-2, Math.min(2, v[i][k])) * (0.25 + heat * 0.75);
      // None drifts off alone: all stay inside one body, wider than it is high or deep.
      const out = Math.hypot(p[i][0] / 80, p[i][1] / 44, p[i][2] / 50);
      if (out > 1) p[i] = p[i].map((x) => x / out);
    }
  }
  return p;
}
