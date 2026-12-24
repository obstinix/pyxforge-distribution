// What a documentation page can ask for with {{…}}: lists and tables made from PyxForge's source
// (src/data/reference.json), output recorded from the released program (src/data/cli.json), pictures
// and diagrams. Anything asked for that does not exist stops the build, so no page can go stale quietly.
import cli from '../data/cli.json';
import reference from '../data/reference.json';
import { CONFIG } from './config-keys';
import { diagram } from './diagrams';
import { esc, whole } from './highlight';
import { codeBlock, slug, tableHtml } from './markdown';

type Run = { command: string; exit: number | null; out: string; err: string };
const runs = cli.runs as Record<string, Run>;
interface Command { id: string; category: string; title: string; keys?: string; rebindable?: boolean }
const commands = reference.commands as Command[];
const byId = new Map(commands.map((c) => [c.id, c]));

const code = (s: string) => `<code>${esc(s)}</code>`;
const key = (s: string) => `<kbd>${esc(s)}</kbd>`;
const table = (name: string, head: string[], rows: string[][]) =>
  tableHtml(name, head, rows);

const command = (id: string): Command => {
  const c = byId.get(id);
  if (!c) throw new Error(`docs: PyxForge has no command ${id}`);
  return c;
};

/** Commands a person would look for. The generated ones (a theme each, a place for each panel) are summed up. */
const GENERATED = /^(panel\..*\.to\.|prefs\.theme\.|prefs\.accent\.|settings\.)/;

export function inline(name: string, arg: string): string {
  switch (name) {
    case 'key': {
      const c = command(arg);
      if (!c.keys) throw new Error(`docs: ${arg} has no shortcut`);
      return key(c.keys);
    }
    case 'cmd':
      // Without the dots that say a dialog follows, and without the hint about an editor key.
      return `<strong>${esc(command(arg).title.replace(/ \(.*\)$/, '').replace(/…$/, ''))}</strong>`;
    case 'count': {
      const n = { commands: commands.length, themes: reference.themes.length, highlighted: reference.highlightedLanguages, settings: reference.settings.reduce((s, p) => s + p.settings.length, 0) }[arg];
      if (n === undefined) throw new Error(`docs: nothing to count called ${arg}`);
      return String(n);
    }
  }
  throw new Error(`docs: unknown {{${name}}}`);
}

export function block(name: string, arg: string): string {
  switch (name) {
    case 'run': {
      const r = runs[arg];
      if (!r) throw new Error(`docs: no recorded run ${arg}`);
      const text = `${r.out}${r.out && r.err ? '\n' : ''}${r.err}`.trimEnd();
      const status = r.exit === null ? 'stopped with Ctrl+C' : `exit status ${r.exit}`;
      return `<div class="code run"><div class="code-bar"><span>${esc(r.command)}</span><span>${status}</span></div><pre tabindex="0"><code>${esc(text)}</code></pre></div>`;
    }
    case 'json': {
      const r = runs[arg];
      if (!r) throw new Error(`docs: no recorded run ${arg}`);
      return codeBlock(r.out.trimEnd(), 'json');
    }
    case 'help': {
      const r = runs[`help-${arg}`];
      if (!r) throw new Error(`docs: no recorded help for ${arg}`);
      return codeBlock(r.out.trimEnd(), 'text');
    }
    case 'cli':
      return table('Commands', ['Command', 'What it does'], reference.cli.map((c) => [`<a href="#pyxforge-${c.name}">${code(`pyxforge ${c.name}`)}</a>`, whole(esc(c.summary))]));
    case 'config':
      return table(`Keys of ${arg}`, ['Key', 'What it sets', 'Type and default', 'Example'], reference.config.filter((k) => k.table === arg).map((k) => {
        const [about, example] = CONFIG[`${k.table} ${k.key}`] ?? [];
        if (!about) throw new Error(`docs: say what ${k.table} ${k.key} is, in src/lib/config-keys.ts`);
        return [`${code(k.key)}${k.required ? '<br><span class="dim">required</span>' : ''}`, about, `${esc(k.type)}${k.default === null ? '' : `<br>${code(JSON.stringify(k.default))}`}`, code(example)];
      }));
    case 'settings': {
      const page = reference.settings.find((p) => p.id === arg);
      if (!page) throw new Error(`docs: no settings page ${arg}`);
      return table(`Settings on the page ${page.title}`, ['Setting', 'What it does', 'At first'], page.settings.map((s) => {
        const x = s as { title: string; description?: string; default?: unknown; options?: string[]; control?: string };
        const first = x.default === undefined || x.default === null || x.default === '' ? '–' : esc(String(x.default === true ? 'On' : x.default === false ? 'Off' : x.default));
        return [`<strong>${esc(x.title)}</strong>`, `${esc(x.description ?? '')}${x.options?.length ? `<br><span class="dim">${x.options.length > 14 ? `${x.options.length} choices` : `Choices: ${x.options.map(esc).join(', ')}`}</span>` : ''}`, first];
      }));
    }
    case 'shortcuts': {
      const list = commands.filter((c) => c.keys && !GENERATED.test(c.id));
      const cats = [...new Set(list.map((c) => c.category))];
      return cats.map((cat) => `<h3 id="${slug(cat)}" class="heading">${esc(cat)}</h3>${table(`Shortcuts: ${cat}`, ['Keys', 'Command'], list.filter((c) => c.category === cat).map((c) => [key(c.keys!), `${esc(c.title)}${c.rebindable ? '' : ' <span class="dim">(fixed)</span>'}`]))}`).join('');
    }
    case 'commands': {
      const list = commands.filter((c) => !GENERATED.test(c.id));
      const cats = [...new Set(list.map((c) => c.category))];
      return cats.map((cat) => `<h3 id="${slug(cat)}" class="heading">${esc(cat)}</h3>${table(`Commands: ${cat}`, ['Command', 'Keys', 'Name'], list.filter((c) => c.category === cat).map((c) => [esc(c.title), c.keys ? key(c.keys) : '–', code(c.id)]))}`).join('');
    }
    case 'panels':
      return table('Panels', ['Panel', 'Where it is at first', 'Open at first'], reference.panels.map((p) => [`<strong>${esc(p.title)}</strong>`, esc(p.home), p.shownAtFirst ? 'Yes' : 'No']));
    case 'themes': {
      const fams = [...new Set(reference.themes.map((t) => t.family))];
      return table('Themes', ['Family', 'Themes'], fams.map((f) => [esc(f), reference.themes.filter((t) => t.family === f).map((t) => `${esc(t.name)}${t.polarity === 'light' ? ' <span class="dim">(light)</span>' : ''}`).join(', ')]));
    }
    case 'accents':
      return `<p>${reference.accents.map((a) => esc(a.name)).join(', ')}.</p>`;
    case 'servers':
      return table('Language servers', ['Server', 'Files', 'Starts'], reference.languageServers.map((s) => [code(s.name), s.extensions.map((e: string) => code(e)).join(' '), s.needsTrust ? 'In a trusted folder' : 'In any folder']));
    case 'runfile': {
      // One row for each way of running: extensions that only differ in their name share it.
      const rows = new Map<string, { language: string; ext: string[]; run: string[] }>();
      for (const r of reference.runFile) {
        const run = [...((r.build as string[] | null) ?? []), r.run];
        const key = r.language + run.join('\n').replaceAll(`file${r.extension}`, 'file');
        const row = rows.get(key) ?? rows.set(key, { language: r.language, ext: [], run }).get(key)!;
        row.ext.push(r.extension);
      }
      return table('Run Current File', ['Language', 'Files', 'What runs'], [...rows.values()].map((r) => [esc(r.language), r.ext.map(code).join(' '), r.run.map(code).join('<br>')]));
    }
    case 'toolchains':
      return table('Toolchains', ['Id', 'What it is', 'Version', 'Download'], reference.toolchains.map((t) => [code(t.id), `<strong>${esc(t.name)}</strong><br>${esc(t.about)}`, esc(String(t.version)), `${Math.round(t.bytes / 1e6)} MB`]));
    case 'tools': {
      const areas = [...new Set(reference.tools.map((t) => t.area))];
      const how = (x?: string) => (!x ? '–' : /^(winget|go|cargo|npm|rustup|sudo|pip) /.test(x) && !/\(/.test(x) ? code(x) : esc(x[0].toUpperCase() + x.slice(1)));
      return areas.map((a) => `<h3 id="${slug(a)}" class="heading">${esc(a)}</h3>${table(`Tools: ${a}`, ['Tool', 'Windows', 'Ubuntu, Debian'], reference.tools.filter((t) => t.area === a).map((t) => [`<strong>${esc(t.label)}</strong><br><span class="dim">${esc(t.feature)}</span>`, how(t.windows), how(t.linux)]))}`).join('');
    }
    case 'presets':
      return table('Kinds of project', ['Kind', 'What you get'], reference.projectPresets.map((p) => [`<strong>${esc(p.name)}</strong>`, esc(p.description)]));
    case 'architectures':
      return `<p>${reference.gdbArchitectures.map((a) => code(a)).join(', ')}</p>`;
    case 'exit':
      return table('Exit status', ['Status', 'Meaning'], [[code(String(reference.exitCodes.ok)), 'It worked.'], [code(String(reference.exitCodes.problem)), 'A problem was found: a build failed, a tool is missing, a file is invalid.'], [code(String(reference.exitCodes.usage)), 'The command line was wrong.']]);
    case 'diagram':
      return diagram(arg);
  }
  throw new Error(`docs: unknown {{${name}}}`);
}
