#include "vga.h"

extern char kernel_start[], kernel_end[];

static const char *banner = "kernel: long mode, 64-bit";

/* Where boot.asm jumps once paging is on. */
void kmain(void) {
  vga_clear(VGA_BLACK);
  vga_write(banner, VGA_WHITE);
  vga_cursor(2, 0);
  vga_write("loaded at ", VGA_AMBER);
  vga_wr

  for (;;)
    __asm__ volatile("hlt");
}
