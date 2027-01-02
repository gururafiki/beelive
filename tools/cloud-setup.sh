#!/usr/bin/env bash
# Get a Claude Code cloud session ready for all checks: bash tools/cloud-setup.sh
set -euo pipefail
cd "$(dirname "$0")/.."

# DuckDB loads its extensions without encryption, and cloud sessions only let encrypted connections through. So put the files
# where DuckDB looks first. The environment has to allow extensions.duckdb.org and community-extensions.duckdb.org.
read -r version platform < <(uv run python -c \
  "import duckdb; print('v' + duckdb.__version__, duckdb.connect().execute('PRAGMA platform').fetchall()[0][0])")
folder="$HOME/.duckdb/extensions/$version/$platform"
mkdir -p "$folder"
load() {
  local file="$folder/$2.duckdb_extension"
  [ -s "$file" ] && return
  curl -fsSL --retry 2 "https://$1/$version/$platform/$2.duckdb_extension.gz" | gunzip > "$file.part"
  mv "$file.part" "$file"
}
for name in spatial httpfs excel encodings; do load extensions.duckdb.org "$name"; done
load community-extensions.duckdb.org zipfs

uv run beelive build
[ -d /opt/node24/bin ] && PATH="/opt/node24/bin:$PATH"
cd app && npm ci
