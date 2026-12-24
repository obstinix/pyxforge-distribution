---
title: Environment variables
summary: The few variables PyxForge reads, and what it passes on to the programs it starts.
packages: toolchain, pty, managed
---
PyxForge is configured in its [settings](/docs/settings) and in [pyxforge.toml](/docs/pyxforge-toml), not through the environment. It has no variables of its own that you need to set. It respects these, which belong to the system or to other tools:

| Variable | System | What PyxForge does with it |
|---|---|---|
| `PATH` | All | Looks for tools, after the paths you chose and the toolchains it installed |
| `COMSPEC` | Windows | The shell to fall back on when no PowerShell is found |
| `SHELL` | Linux | The shell new terminal sessions run |
| `ZDOTDIR` | Linux | Where your zsh files are, which are loaded before the terminal's script |
| `XDG_CONFIG_HOME`, `XDG_CACHE_HOME` | Linux | Where its settings and caches go |
| `XDG_DATA_HOME` | Linux | Where toolchains go, and the trash |
| `STARSHIP_CONFIG` | All | Where Settings writes the Starship prompt |
| `GIT_SSH_COMMAND`, `GIT_SSH` | All | Your own ssh command for Git, used as it is |

## In a build

A build step gets PyxForge's environment, plus the variables in that profile's [`env`](/docs/pyxforge-toml#profilesname) table:

```toml
[profiles.kernel]
tool = "make"
env = { CC = "x86_64-elf-gcc", V = "1" }
```

Tools PyxForge installed or came with are added to the end of `PATH` for the programs it starts, so your own come first.
