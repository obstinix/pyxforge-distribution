// The documentation, in the order it is read. Each entry is a file in src/content/docs.
export const SECTIONS = [
  { title: 'Start', pages: ['installation', 'requirements', 'first-run', 'tutorial'] },
  { title: 'Guides', pages: ['editor', 'language-servers', 'building', 'run-a-file', 'debugging-programs', 'virtual-machine', 'debugging-qemu', 'terminal', 'git', 'project-graph', 'notes', 'binary-inspection', 'themes-and-layouts', 'toolchains'] },
  { title: 'Reference', pages: ['cli', 'json-output', 'pyxforge-toml', 'keyboard-shortcuts', 'commands', 'settings', 'environment', 'languages', 'files'] },
  { title: 'Under the hood', pages: ['architecture', 'how-the-graph-works', 'how-debugging-works', 'trust', 'privacy', 'security', 'accessibility', 'building-from-source', 'contributing', 'integration'] },
  { title: 'Help', pages: ['troubleshooting', 'updating', 'uninstalling', 'known-limits', 'faq'] },
] as const;
