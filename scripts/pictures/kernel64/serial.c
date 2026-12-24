#include "kernel.h"

static void out(uint16_t port, uint8_t value) {
  __asm__ volatile("outb %0, %1" : : "a"(value), "Nd"(port));
}

static uint8_t in(uint16_t port) {
  uint8_t value;
  __asm__ volatile("inb %1, %0" : "=a"(value) : "Nd"(port));
  return value;
}

void serial_put(char c) {
  while (!(in(COM1 + 5) & 0x20)) { }
  out(COM1, c);
}

void serial_write(const char *text) {
  for (; *text; text++)
    serial_put(*text);
}

void serial_hex(uint64_t value) {
  serial_write("0x");
  for (int shift = 60; shift >= 0; shift -= 4)
    serial_put("0123456789abcdef"[value >> shift & 15]);
}
