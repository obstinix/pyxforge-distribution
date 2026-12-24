#include "kernel.h"

extern char kernel_start[], kernel_end[];

/* Free physical pages, as a list through the pages themselves. */
struct page {
  struct page *next;
};
static struct page *free_list;
size_t free_count;

static void page_free(void *at) {
  struct page *p = at;
  p->next = free_list;
  free_list = p;
  free_count++;
}

static void *page_alloc(void) {
  struct page *p = free_list;
  if (!p)
    return NULL;
  free_list = p->next;
  free_count--;
  return p;
}

void kmain(void) {
  serial_write("kernel: long mode, at ");
  serial_hex((uint64_t)kernel_start);
  serial_write("\n");

  uint64_t from = ((uint64_t)kernel_end + 4095) & ~4095ull;
  for (uint64_t at = from; at < 0x200000; at += 4096)
    page_free((void *)at);

  void *stack = page_alloc();
  serial_write("kernel: first page ");
  serial_hex((uint64_t)stack);
  serial_write("\n");
}
