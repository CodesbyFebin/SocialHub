#!/usr/bin/env bash
# Run from repository root on the dedicated VPS during an approved maintenance window.
set -euo pipefail
umask 077
if [[ ${1:-} != --maintenance-approved || -z ${2:-} ]]; then
  echo "Usage: bash deploy/backup.sh --maintenance-approved /absolute/backup-directory" >&2
  exit 2
fi
root=$(realpath "$2")
[[ "$root" = /* ]] || exit 2
mkdir -p "$root"
stamp=$(date -u +%Y%m%dT%H%M%SZ)
tmp=$(mktemp -d "$root/.socialhub-$stamp.XXXXXX")
# Refuse to start normally stopped services by matching the running set first.
for name in socialhub factory; do
  docker compose ps --status running --services | grep -Fxq "$name" || { echo "$name not running; aborting" >&2; rmdir "$tmp"; exit 1; }
done
resume() { docker compose up -d --wait socialhub factory; }
trap 'resume; echo "Partial backup retained at $tmp" >&2' EXIT
docker compose stop factory socialhub
docker compose run -T --no-deps --rm --entrypoint tar socialhub -C /data -cf - . > "$tmp/socialhub.tar"
docker compose run -T --no-deps --rm --entrypoint tar factory -C /app/data -cf - . > "$tmp/factory.tar"
tar -tf "$tmp/socialhub.tar" >/dev/null
tar -tf "$tmp/factory.tar" >/dev/null
(cd "$tmp"; sha256sum socialhub.tar factory.tar > SHA256SUMS; sha256sum -c SHA256SUMS)
resume
trap - EXIT
mv "$tmp" "$root/socialhub-$stamp"
echo "Backup: $root/socialhub-$stamp (protect separately; credentials/vault key are not included)"
