"""Start a process with all socket creation blocked. Linux with libseccomp."""
import ctypes
import os
import sys
import errno

lib = ctypes.CDLL("libseccomp.so.2")
lib.seccomp_init.argtypes = [ctypes.c_uint32]
lib.seccomp_init.restype = ctypes.c_void_p
lib.seccomp_syscall_resolve_name.argtypes = [ctypes.c_char_p]
lib.seccomp_rule_add.argtypes = [ctypes.c_void_p, ctypes.c_uint32, ctypes.c_int, ctypes.c_uint]
lib.seccomp_load.argtypes = [ctypes.c_void_p]
context = lib.seccomp_init(0x7FFF0000)
if not context:
    raise RuntimeError("seccomp_init failed")
for syscall in (b"socket", b"connect", b"io_uring_setup"):
    number = lib.seccomp_syscall_resolve_name(syscall)
    if number < 0 or lib.seccomp_rule_add(context, 0x00050000 | errno.EPERM, number, 0) != 0:
        raise RuntimeError(f"could not block {syscall!r}")
if lib.seccomp_load(context) != 0:
    raise RuntimeError("seccomp_load failed")
os.execvpe(sys.argv[1], sys.argv[1:], os.environ)
