#!/bin/sh
# Linux, curl, sha256sum, tar, GNU make and GCC. Builds third-party code.
set -eu
work=$(mktemp -d)
trap 'rm -rf -- "$work"' EXIT
trap 'exit 1' HUP INT TERM
cd "$work"
rev=6a051e88d97c0c9fdeb8c204b97d14d641ccf557
curl -fsSL "https://codeload.github.com/stencil-hq/dquickts/tar.gz/$rev" -o source.tar.gz
echo '21cf16cdf62abe1ef43fde7b68795d0cd6548d34308bff4af3b24628c57284ea  source.tar.gz' | sha256sum -c - >&2
tar xzf source.tar.gz
cd "dquickts-$rev"
make -j4 libquickjs.a >&2
cat >probe.c <<'END_C'
#define main stock_main
#include "tests/snapshot/test_snapshot_api.c"
#undef main

static int save_call(void) {
    JSRuntime *rt = new_runtime();
    JSContext *ctx = new_context(rt);
    const char *src =
        "let spent = 0;"
        "function cast(spell) {"
        "  spent++;"
        "  const stopped = counter('B');"
        "  return [spell, stopped ? 'countered' : 'proceeds', spent].join('/');"
        "}"
        "function counter(name) {"
        "  spent++;"
        "  const blocked = pause();"
        "  return name === 'B' && !blocked;"
        "}"
        "cast('A')";
    JSValue v = JS_Eval(ctx, src, strlen(src), "probe", JS_EVAL_TYPE_GLOBAL);
    if (!JS_IsException(v) || !JS_IsSuspended(rt)) return 2;
    size_t n;
    uint8_t *buf = write_snapshot(ctx, &n, NULL, 0);
    if (!buf) return 3;
    FILE *f = fopen("save.bin", "wb");
    if (!f || fwrite(buf, 1, n, f) != n || fclose(f)) return 4;
    free(buf);
    free_context_and_runtime(ctx);
    return failures;
}

static int resume_call(int blocked) {
    FILE *f = fopen("save.bin", "rb");
    if (!f || fseek(f, 0, SEEK_END)) return 5;
    long size = ftell(f);
    if (size <= 0) return 6;
    rewind(f);
    uint8_t *buf = malloc(size);
    if (!buf || fread(buf, 1, size, f) != (size_t)size) return 7;
    fclose(f);
    JSContext *ctx = read_snapshot(buf, size, NULL, 0);
    if (!ctx) return 8;
    JSValue v = JS_ResumeWith(ctx, JS_NewBool(ctx, blocked), 0);
    if (JS_IsException(v)) return 9;
    const char *out = JS_ToCString(ctx, v);
    if (!out) return 10;
    puts(out);
    CHECK(!strcmp(out, blocked ? "A/proceeds/2" : "A/countered/2"));
    JS_FreeCString(ctx, out);
    JS_FreeValue(ctx, v);
    free_context_and_runtime(ctx);
    free(buf);
    return failures;
}

int main(int argc, char **argv) {
    return argc == 1 ? save_call() : resume_call(atoi(argv[1]));
}
END_C
gcc -I. probe.c libquickjs.a -lm -lpthread -ldl -o probe
./probe
./probe 0
./probe 1
