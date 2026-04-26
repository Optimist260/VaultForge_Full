#!/usr/bin/env bash
set -euo pipefail

WORKDIR="${WORKDIR:-/workspace}"
GENERATED_DIR="$WORKDIR/generated"
OUTPUT_DIR="$WORKDIR/build"

mkdir -p "$OUTPUT_DIR"

if [ ! -d "$GENERATED_DIR" ]; then
  echo "Generated directory missing: $GENERATED_DIR" >&2
  exit 2
fi

mapfile -t SOURCES < <(find "$GENERATED_DIR" -type f \( -name "*.c" -o -name "*.cpp" -o -name "*.cc" \))

if [ "${#SOURCES[@]}" -eq 0 ]; then
  echo "No C/C++ files found under $GENERATED_DIR" >&2
  exit 3
fi

echo "Compiling ${#SOURCES[@]} file(s)..."
g++ -std=c++20 "${SOURCES[@]}" -o "$OUTPUT_DIR/firmware.out"
echo "Compilation completed: $OUTPUT_DIR/firmware.out"
