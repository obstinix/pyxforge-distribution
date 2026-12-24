ENTRY(_start)
SECTIONS {
  . = 1M;
  kernel_start = .;
  .note   : { *(.note.*) }
  .text   : { *(.text*) }
  .rodata : { *(.rodata*) }
  .data   : { *(.data*) }
  .bss    : { *(.bss*) *(COMMON) }
  kernel_end = .;
}
