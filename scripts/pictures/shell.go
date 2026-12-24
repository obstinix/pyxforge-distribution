package shell

// ShowSerial opens the serial console, as the Machine panel's button does.
func (s *Shell) ShowSerial() { s.mach.showSerial() }

// ClearNotes takes the notifications off the screen, as closing them does.
func (s *Shell) ClearNotes() { s.notes.Clear() }

// CompleteAt puts the cursor at a place and asks the language server for completions there.
func (s *Shell) CompleteAt(path string, line, col int) {
	s.openAt(path, line, col)
	for _, d := range s.nat.docs {
		if sameFile(d.path, path) {
			s.nat.complete(d, d.ed.Cur)
		}
	}
}

// BreakAt puts the cursor on a line, as a click does, and sets a breakpoint there.
func (s *Shell) BreakAt(path string, line int) {
	s.openAt(path, line, 1)
	s.toggleBreakpoint()
}

// GoTo shows a line, as Go to Line does.
func (s *Shell) GoTo(path string, line int) { s.openAt(path, line, 1) }

// Widths sets the sidebars' widths, as dragging their edges does.
func (s *Shell) Widths(left, right, bottom float32) {
	s.bench.explorerW, s.bench.inspectorW, s.bench.dockH = left, right, bottom
}
