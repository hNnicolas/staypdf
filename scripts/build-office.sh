#!/bin/sh
# Builds the Word, Excel and PowerPoint reader to WebAssembly into src/engine/office.
# Needs the same tools as build-engine.sh. Takes several minutes.
set -eu
cd "$(dirname "$0")/.."
OUT=src/engine/office
WASM=engine/target/wasm32-unknown-unknown/release/staypdf_office.wasm

# The remap keeps the paths of this computer out of the file.
(cd engine/office && RUSTFLAGS="--remap-path-prefix=$HOME=/build" CARGO_TARGET_DIR=../target \
  cargo build --locked --release --target wasm32-unknown-unknown)
rm -rf "$OUT"
wasm-bindgen --target web --out-dir "$OUT" "$WASM"
pnpm exec wasm-opt -O1 --strip-debug --enable-bulk-memory --enable-nontrapping-float-to-int --enable-simd \
  "$OUT/staypdf_office_bg.wasm" -o "$OUT/staypdf_office_bg.wasm"
printf 'office: %s bytes, %s gzip\n' "$(wc -c < "$OUT/staypdf_office_bg.wasm" | tr -d ' ')" \
  "$(gzip -9 -c "$OUT/staypdf_office_bg.wasm" | wc -c | tr -d ' ')"
