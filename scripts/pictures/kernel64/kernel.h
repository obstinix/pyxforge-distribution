#pragma once
#include <stddef.h>
#include <stdint.h>

enum { COM1 = 0x3f8 };

void serial_put(char c);
void serial_write(const char *text);
void serial_hex(uint64_t value);
