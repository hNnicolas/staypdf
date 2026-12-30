#!/bin/sh
# Builds the HEIC reader to WebAssembly into src/engine/heic.
# Needs the same tools as build-engine.sh.
set -eu
cd "$(dirname "$0")/.."
OUT=src/engine/heic
WASM=engine/target/wasm32-unknown-unknown/release-wasm/staypdf_heic.wasm

# The remap keeps the paths of this computer out of the file.
(cd engine && RUSTFLAGS="-C target-feature=+simd128 --remap-path-prefix=$HOME=/build" \
  cargo build --locked --profile release-wasm --target wasm32-unknown-unknown -p staypdf-heic)
rm -rf "$OUT"
wasm-bindgen --target web --out-dir "$OUT" "$WASM"
pnpm exec wasm-opt -O3 --strip-debug --enable-simd --enable-bulk-memory --enable-nontrapping-float-to-int \
  "$OUT/staypdf_heic_bg.wasm" -o "$OUT/staypdf_heic_bg.wasm"
printf 'heic: %s bytes, %s gzip\n' "$(wc -c < "$OUT/staypdf_heic_bg.wasm" | tr -d ' ')" \
  "$(gzip -9 -c "$OUT/staypdf_heic_bg.wasm" | wc -c | tr -d ' ')"
