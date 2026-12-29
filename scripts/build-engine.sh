#!/bin/sh
# Builds the Rust text correction engine to WebAssembly into src/engine/pkg.
# Needs: rustup (wasm32-unknown-unknown), wasm-bindgen-cli matching Cargo.lock, npm install (wasm-opt).
set -eu
cd "$(dirname "$0")/.."
OUT=src/engine/pkg
WASM=engine/target/wasm32-unknown-unknown/release-wasm/staypdf_wasm.wasm

(cd engine && cargo build --locked --profile release-wasm --target wasm32-unknown-unknown -p staypdf-wasm)
rm -rf "$OUT"
wasm-bindgen --target web --out-dir "$OUT" "$WASM"
npx --no-install wasm-opt -Oz --strip-debug --enable-simd --enable-bulk-memory --enable-nontrapping-float-to-int \
  "$OUT/staypdf_wasm_bg.wasm" -o "$OUT/staypdf_wasm_bg.wasm"
printf 'engine: %s bytes, %s gzip\n' "$(wc -c < "$OUT/staypdf_wasm_bg.wasm" | tr -d ' ')" \
  "$(gzip -9 -c "$OUT/staypdf_wasm_bg.wasm" | wc -c | tr -d ' ')"
