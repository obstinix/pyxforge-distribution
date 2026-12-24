#include <stdio.h>

struct point { int x, y; };
struct shape { const char *name; struct point at; int sides[4]; };

static int perimeter(struct shape *s, int scale) {
  int total = 0;
  for (int i = 0; i < 4; i++)
    total += s->sides[i] * scale;
  return total;
}

int main(void) {
  struct shape square = {"square", {3, 4}, {5, 5, 5, 5}};
  printf("%s: %d\n", square.name, perimeter(&square, 10));
  return 0;
}
