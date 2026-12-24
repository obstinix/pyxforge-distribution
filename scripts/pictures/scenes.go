package main

import (
	"os"
	"path/filepath"
	"strings"
	"time"

	"fyne.io/fyne/v2"
	"fyne.io/fyne/v2/test"
	"github.com/obstinix/PyxForge/internal/ui/graphview"
	"github.com/obstinix/PyxForge/internal/ui/shell"
	"github.com/obstinix/PyxForge/internal/ui/theme"
)

// The website's pictures of the app, in the two designs of the website. scripts/pictures.mjs lays this
// over PyxForge's tools/snapshot: it is not part of the app.
func siteScenes() []scenario {
	const boot, hello, repo = `W:\boot-sector`, `W:\hello`, `P:\PyxForge`
	size := fyne.NewSize(1280, 800)
	settle := func(s *shell.Shell, n int) {
		for range n {
			time.Sleep(20 * time.Millisecond)
			waitIdle(s)
		}
	}
	run := func(s *shell.Shell, ids ...string) {
		for _, id := range ids {
			s.Commands().Run(id)
		}
	}
	asm := func(s *shell.Shell) { s.OpenFile(filepath.Join(boot, "boot.asm")) }
	type sc struct {
		name, root string
		run        func(s *shell.Shell)
	}
	list := []sc{
		{"edit", boot, func(s *shell.Shell) {
			s.OpenFile(filepath.Join(boot, "pyxforge.toml"))
			settle(s, 5)
			asm(s)
			settle(s, 5)
			run(s, "view.splitRight", "panel.outline")
			settle(s, 30)
		}},
		{"build", boot, func(s *shell.Shell) {
			asm(s)
			run(s, "build.run")
			settle(s, 20)
		}},
		{"problems", hello, func(s *shell.Shell) {
			s.OpenFile(filepath.Join(hello, "broken.c"))
			settle(s, 5)
			run(s, "run.file")
			settle(s, 60)
			run(s, "panel.problems")
			settle(s, 10)
		}},
		{"boot", boot, func(s *shell.Shell) {
			asm(s)
			run(s, "run.run")
			settle(s, 160)
			s.ShowSerial()
			settle(s, 20)
		}},
		{"machine", boot, func(s *shell.Shell) {
			asm(s)
			run(s, "run.run")
			settle(s, 100)
			run(s, "panel.machine", "view.panelMax")
			settle(s, 10)
		}},
		{"debug", boot, func(s *shell.Shell) {
			asm(s)
			run(s, "run.debug")
			waitIdle(s)
			for range 9 {
				run(s, "debug.stepInstruction")
				settle(s, 14)
			}
			run(s, "inspector.registers", "panel.memory")
			settle(s, 20)
		}},
		{"disasm", boot, func(s *shell.Shell) {
			asm(s)
			run(s, "run.debug")
			waitIdle(s)
			for range 3 {
				run(s, "debug.stepInstruction")
				settle(s, 20)
			}
			run(s, "inspector.disasm", "panel.gdb")
			settle(s, 20)
		}},
		{"map", boot, func(s *shell.Shell) {
			asm(s)
			run(s, "inspector.map")
			settle(s, 10)
		}},
		{"hex", boot, func(s *shell.Shell) {
			s.OpenFile(filepath.Join(boot, "build", "boot.bin"))
			run(s, "inspector.map")
			settle(s, 10)
		}},
		{"program", hello, func(s *shell.Shell) {
			s.OpenFile(filepath.Join(hello, "shapes.c"))
			waitIdle(s)
			run(s, "run.debugFile")
			until(s.DebugPaused)
			for _, id := range []string{"debug.nextInstruction", "debug.stepInstruction", "debug.nextInstruction", "debug.nextInstruction", "debug.nextInstruction"} {
				run(s, id)
				until(s.DebugPaused)
			}
			for _, p := range []string{"/s", "/s/at"} {
				s.OpenVariable(p)
				drain()
			}
		}},
		{"terminal", boot, func(s *shell.Shell) { asm(s); s.ShowTerminalDemo(true); settle(s, 5) }},
		{"palette", boot, func(s *shell.Shell) {
			asm(s)
			s.ShowCommands()
			test.Type(s.Window().Canvas().Focused(), "run")
		}},
		{"settings-machine", boot, func(s *shell.Shell) { asm(s); s.OpenSettingsAt("machine") }},
		{"settings-appearance", boot, func(s *shell.Shell) { asm(s); s.OpenSettingsAt("appearance") }},
		{"settings-hotkeys", boot, func(s *shell.Shell) { asm(s); s.OpenSettingsAt("hotkeys") }},
		{"wizard", boot, func(s *shell.Shell) {
			s.OpenSetupWizardAt(1)
			settle(s, 5)
		}},
		{"doctor", boot, func(s *shell.Shell) {
			asm(s)
			run(s, "tools.doctor")
			settle(s, 200)
		}},
		{"toolchains", boot, func(s *shell.Shell) {
			asm(s)
			s.OpenSettingsAt("toolchains")
			settle(s, 20)
		}},
		{"code", hello, func(s *shell.Shell) {
			s.OpenFile(filepath.Join(hello, "shapes.c"))
			settle(s, 60)
			run(s, "panel.outline", "panel.explorer")
			settle(s, 30)
		}},
		{"trust", hello, func(s *shell.Shell) { asm(s); s.OpenSettingsAt("trust") }},
		{"graph", repo, func(s *shell.Shell) {
			run(s, "view.graph")
			until(func() bool { v, _ := s.GraphView(); return v != nil && v.Graph() != nil })
			v, _ := s.GraphView()
			v.Synchronous = true
			gs := v.Settings()
			gs.Scheme = graphview.SchemeTheme
			v.SetSettings(gs)
			v.Settle(1500)
			v.Fit()
		}},
	}
	list = append(list,
		sc{"tour-edit", `W:\kernel`, func(s *shell.Shell) {
			f := `W:\kernel\kmain.c`
			s.OpenFile(f)
			settle(s, 80)
			run(s, "panel.outline")
			settle(s, 60)
			s.CompleteAt(f, 12, 8)
			settle(s, 50)
			s.ClearNotes()
			settle(s, 3)
		}},
		// What floats in the graph on the first screen: the editor, and a machine that has just printed.
		sc{"hero", boot, func(s *shell.Shell) {
			asm(s)
			settle(s, 5)
			s.GoTo(filepath.Join(boot, "boot.asm"), 24)
			settle(s, 5)
			run(s, "run.run")
			settle(s, 160)
			s.ShowSerial()
			settle(s, 20)
			s.ClearNotes()
			settle(s, 3)
		}},
		sc{"pocket", boot, func(s *shell.Shell) {
			s.Widths(0, 0, 226)
			asm(s)
			settle(s, 5)
			s.GoTo(filepath.Join(boot, "boot.asm"), 24)
			settle(s, 5)
			run(s, "run.run")
			settle(s, 160)
			s.ShowSerial()
			settle(s, 20)
			s.ClearNotes()
			settle(s, 3)
		}},
		// A small 64-bit kernel (scripts/pictures/kernel64), stopped in its page allocator.
		sc{"kernel", `W:\kernel64`, func(s *shell.Shell) {
			f := `W:\kernel64\kmain.c`
			s.Widths(340, 400, 240)
			s.OpenFile(f)
			settle(s, 20)
			run(s, "panel.stack.to.right", "panel.registers.to.right", "panel.disasm.to.left")
			s.BreakAt(f, 22)
			settle(s, 10)
			run(s, "run.debug")
			waitIdle(s)
			settle(s, 40)
			run(s, "debug.continue")
			settle(s, 60)
			run(s, "inspector.stack", "inspector.registers")
			settle(s, 10)
			s.ShowSerial()
			settle(s, 10)
			run(s, "panel.disasm")
			settle(s, 30)
			s.ClearNotes()
			settle(s, 3)
		}},
		// Everything about a stopped boot sector at once, six letters into its message.
		sc{"stopped", boot, func(s *shell.Shell) {
			s.Widths(262, 385, 250)
			asm(s)
			run(s, "panel.disasm.to.left", "panel.map.to.right", "panel.registers.to.right")
			run(s, "run.debug")
			waitIdle(s)
			for range 9 {
				run(s, "debug.stepInstruction")
				settle(s, 14)
			}
			s.BreakAt(filepath.Join(boot, "boot.asm"), 19)
			settle(s, 10)
			for range 6 {
				run(s, "debug.continue")
				settle(s, 25)
			}
			run(s, "inspector.map", "inspector.registers")
			settle(s, 10)
			s.ShowSerial()
			settle(s, 10)
			run(s, "panel.disasm")
			settle(s, 20)
			s.ClearNotes()
			settle(s, 3)
		}},
		sc{"narrow-edit", `W:\kernel`, func(s *shell.Shell) {
			f := `W:\kernel\screen.c`
			s.OpenFile(f)
			settle(s, 110)
			s.CompleteAt(f, 5, 7)
			settle(s, 50)
			s.ClearNotes()
			settle(s, 3)
		}},
		sc{"narrow-debug", boot, func(s *shell.Shell) {
			asm(s)
			run(s, "run.debug")
			waitIdle(s)
			for range 9 {
				run(s, "debug.stepInstruction")
				settle(s, 14)
			}
			run(s, "panel.registers.to.bottom", "panel.registers")
			settle(s, 20)
			s.ClearNotes()
			settle(s, 3)
		}},
		sc{"tour-problems", hello, func(s *shell.Shell) {
			s.OpenFile(filepath.Join(hello, "broken.c"))
			settle(s, 5)
			run(s, "run.file")
			settle(s, 60)
			run(s, "panel.problems")
			settle(s, 10)
			s.ClearNotes()
			settle(s, 3)
		}},
		sc{"tour-debug", boot, func(s *shell.Shell) {
			s.Widths(400, 0, 0)
			asm(s)
			run(s, "panel.registers.to.left")
			run(s, "run.debug")
			waitIdle(s)
			for range 9 {
				run(s, "debug.stepInstruction")
				settle(s, 14)
			}
			run(s, "panel.registers", "view.panel", "view.inspector")
			settle(s, 20)
			s.ClearNotes()
			settle(s, 3)
		}},
		sc{"card-debug", boot, func(s *shell.Shell) {
			s.Widths(250, 0, 0)
			asm(s)
			run(s, "panel.registers.to.left")
			run(s, "run.debug")
			waitIdle(s)
			for range 9 {
				run(s, "debug.stepInstruction")
				settle(s, 14)
			}
			run(s, "panel.registers", "view.panel", "view.inspector")
			settle(s, 20)
			s.ClearNotes()
			settle(s, 3)
		}},
	)
	for _, n := range []string{"boot"} {
		for _, c := range list {
			if c.name == n {
				list = append(list, sc{"tour-" + n, c.root, c.run})
				break
			}
		}
	}
	demo := `W:\boot-notes`
	os.RemoveAll(demo)
	if err := os.Rename(notesDemo(repo), demo); err != nil && false {
		fail(err)
	}
	list = append(list, sc{"notes", demo, func(s *shell.Shell) {
		s.OpenFile(filepath.Join(demo, "notes", "boot-hang.md"))
		run(s, "notes.preview")
	}})
	git := gitDemo()
	list = append(list, sc{"git", git, func(s *shell.Shell) {
		s.OpenFile(filepath.Join(git, "boot.asm"))
		waitIdle(s)
		run(s, "panel.git", "git.diffCurrent")
		settle(s, 50)
	}})
	var out []scenario
	for _, l := range []struct {
		name string
		sel  theme.Selection
	}{
		{"source", theme.Selection{PaletteID: "smoked-kraft", AccentID: "crimson"}},
		{"binary", theme.Selection{PaletteID: "pure-black", AccentID: "amber"}},
	} {
		for _, c := range list {
			name := "site-" + c.name + "-" + l.name
			scenarioRoots[name] = c.root
			size := size
			if strings.HasPrefix(c.name, "tour-") {
				size = fyne.NewSize(1000, 625)
			}
			if c.name == "card-debug" {
				size = fyne.NewSize(660, 600)
			}
			if strings.HasPrefix(c.name, "narrow-") {
				size = fyne.NewSize(800, 760)
			}
			if c.name == "hero" {
				size = fyne.NewSize(840, 440)
			}
			if c.name == "pocket" {
				size = fyne.NewSize(560, 420)
			}
			if c.name == "kernel" {
				size = fyne.NewSize(1560, 980)
			}
			if c.name == "stopped" {
				size = fyne.NewSize(1560, 980)
			}
			if c.name == "debug" || c.name == "boot" || c.name == "git" || c.name == "machine" {
				size = fyne.NewSize(1440, 900)
			}
			out = append(out, scenario{name, l.sel, size, func(s *shell.Shell, _ string) { c.run(s) }})
		}
	}
	return out
}
