; QEMU starts the kernel here in 32-bit mode. Turn paging and long mode on, and call C.
bits 32
section .note.pvh note
    dd 4, 4, 18             ; XEN_ELFNOTE_PHYS32_ENTRY
    db "Xen", 0
    dd _start

section .text
global _start
extern kmain
_start:
    mov esp, stack_top
    mov eax, pdpt + 3
    mov [pml4], eax
    mov eax, pd + 3
    mov [pdpt], eax
    mov dword [pd], 0x83    ; one 2 MiB page, where it already is
    mov eax, pml4
    mov cr3, eax
    mov eax, cr4
    or eax, 1 << 5          ; physical address extension
    mov cr4, eax
    mov ecx, 0xC0000080     ; EFER
    rdmsr
    or eax, 1 << 8          ; long mode
    wrmsr
    mov eax, cr0
    or eax, 1 << 31         ; paging
    mov cr0, eax
    lgdt [gdt.ptr]
    jmp 0x08:long_mode

bits 64
long_mode:
    mov ax, 0x10
    mov ss, ax
    mov ds, ax
    mov es, ax
    xor ebp, ebp            ; the call stack ends here
    push rbp
    push rbp
    call kmain
.halt:
    cli
    hlt
    jmp .halt

section .rodata
gdt:
    dq 0
    dq 0x00AF9A000000FFFF   ; code, 64-bit
    dq 0x00AF92000000FFFF   ; data
.ptr:
    dw $ - gdt - 1
    dd gdt

section .bss
align 4096
pml4: resb 4096
pdpt: resb 4096
pd:   resb 4096
stack: resb 16384
stack_top:
