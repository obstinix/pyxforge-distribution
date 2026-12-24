#pragma once
#include <stdint.h>

enum vga_color { VGA_BLACK = 0, VGA_AMBER = 6, VGA_WHITE = 15 };

/* Fills the 80 by 25 text screen with blanks. */
void vga_clear(enum vga_color background);
/* Moves the hardware cursor. */
void vga_cursor(int row, int column);
/* Writes a string at the cursor and moves it on. */
void vga_write(const char *text, enum vga_color color);
/* Writes a number in hexadecimal, as 0x0000000000100000. */
void vga_write_hex(uint64_t value, enum vga_color color);
