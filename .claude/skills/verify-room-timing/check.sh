#!/usr/bin/env bash
# Model-check RoomTiming.tla with TLC. Every config in this folder is run in turn.
# Usage: check.sh [config.cfg ...]
#
# The tools are pinned and kept outside the repo, in ~/.cache/yaniv-verify. The first run
# downloads them and checks their sha256. Nothing is installed system-wide.
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
CACHE="${YANIV_VERIFY_CACHE:-$HOME/.cache/yaniv-verify}"

JRE_VERSION="21.0.13.1+2"
JRE_URL="https://github.com/adoptium/temurin21-binaries/releases/download/jdk-21.0.13.1%2B2/OpenJDK21U-jre_x64_mac_hotspot_21.0.13.1_2.tar.gz"
JRE_SHA256="10cee6ba4cd83fd4613a3f0bb3ef9dddd68c68d5f3ccfcc7e456707c9e1eafe0"
TLA_URL="https://github.com/tlaplus/tlaplus/releases/download/v1.7.4/tla2tools.jar"
TLA_SHA256="936a262061c914694dfd669a543be24573c45d5aa0ff20a8b96b23d01e050e88"
TLA_JAR="$CACHE/tla2tools-1.7.4.jar"

mkdir -p "$CACHE"

# Java 11+ is what TLC needs. Use one already on PATH if it is new enough. Otherwise use
# the pinned Temurin JRE (Intel macOS build; on other platforms, put a Java 11+ on PATH).
java_ok() { "$1" -version 2>&1 | head -1 | grep -qE 'version "(1[1-9]|[2-9][0-9])'; }
JAVA=""
if command -v java >/dev/null && java_ok java; then
  JAVA=java
else
  JRE_HOME="$CACHE/jdk-$JRE_VERSION-jre/Contents/Home"
  if [[ ! -x "$JRE_HOME/bin/java" ]]; then
    echo "fetching Temurin JRE $JRE_VERSION into $CACHE ..." >&2
    curl -fsSL -o "$CACHE/jre21.tar.gz" "$JRE_URL"
    echo "$JRE_SHA256  $CACHE/jre21.tar.gz" | shasum -a 256 -c - >&2
    tar -xzf "$CACHE/jre21.tar.gz" -C "$CACHE"
  fi
  JAVA="$JRE_HOME/bin/java"
fi

if [[ ! -f "$TLA_JAR" ]]; then
  echo "fetching tla2tools 1.7.4 into $CACHE ..." >&2
  curl -fsSL -o "$TLA_JAR.part" "$TLA_URL"
  echo "$TLA_SHA256  $TLA_JAR.part" | shasum -a 256 -c - >&2
  mv "$TLA_JAR.part" "$TLA_JAR"
fi

configs=("$@")
if [[ ${#configs[@]} -eq 0 ]]; then configs=("$HERE"/*.cfg); fi

status=0
for cfg in "${configs[@]}"; do
  echo "=== $(basename "$cfg")"
  work="$(mktemp -d)"
  # -deadlock: a room that has ended and is never recreated is a final state, not a deadlock.
  if ! "$JAVA" -XX:+UseParallelGC -cp "$TLA_JAR" tlc2.TLC -deadlock -workers auto \
       -metadir "$work" -config "$cfg" "$HERE/RoomTiming.tla" \
       | grep -vE '^(Starting|Implied-temporal|Finished computing|Checking temporal|Progress|The depth|The average|Running breadth|Computing initial|Parsing|Semantic|Linting|SANY|Copyright|TLC2 Version|Running in|Starting\.\.\.|Finished in)'; then
    status=1
  fi
  rm -rf "$work"
done
exit $status
