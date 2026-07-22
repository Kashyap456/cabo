#!/usr/bin/env bash

set -Eeuo pipefail

environment="${1:-}"
commit_sha="${2:-}"

if [[ ! "$commit_sha" =~ ^[0-9a-fA-F]{40}$ ]]; then
  echo "A full 40-character commit SHA is required." >&2
  exit 2
fi

case "$environment" in
  dev)
    repo_dir="/var/www/cabo-dev/repo"
    web_root="/var/www/cabo-dev"
    compose_file="docker-compose.dev.yml"
    backend_port="4101"
    public_url="https://cabo-dev.kashyap.ch"
    ;;
  prod)
    repo_dir="/var/www/cabo"
    web_root="/var/www/cabo"
    compose_file="docker-compose.prod.yml"
    backend_port="4001"
    public_url="https://cabo.kashyap.ch"
    ;;
  *)
    echo "Usage: deploy.sh <dev|prod> <full-commit-sha>" >&2
    exit 2
    ;;
esac

exec 9>"/tmp/cabo-${environment}-deploy.lock"
if ! flock -n 9; then
  echo "Another ${environment} deployment is already running." >&2
  exit 1
fi

if [[ "$(id -u)" -eq 0 ]]; then
  privileged=()
else
  privileged=(sudo)
fi

echo "Deploying ${commit_sha} to ${environment}"
cd "$repo_dir"

if [[ "$environment" == "dev" ]]; then
  git fetch --quiet --prune origin \
    "+refs/heads/*:refs/remotes/origin/*"

  if ! git cat-file -e "${commit_sha}^{commit}" 2>/dev/null; then
    echo "Commit ${commit_sha} is not available from an origin branch." >&2
    exit 1
  fi

  containing_ref="$(git for-each-ref \
    --format='%(refname)' \
    --contains "$commit_sha" \
    refs/remotes/origin | head -n 1)"
  if [[ -z "$containing_ref" ]]; then
    echo "Refusing to deploy a commit that is not on an origin branch." >&2
    exit 1
  fi
else
  git fetch --quiet --prune origin main
  main_sha="$(git rev-parse FETCH_HEAD)"

  if ! git cat-file -e "${commit_sha}^{commit}" 2>/dev/null; then
    echo "Commit ${commit_sha} is not available from origin/main." >&2
    exit 1
  fi

  if ! git merge-base --is-ancestor "$commit_sha" "$main_sha"; then
    echo "Refusing to deploy a commit that is not part of origin/main." >&2
    exit 1
  fi
fi

git checkout --quiet --detach --force "$commit_sha"

(
  cd frontend
  npm ci
  VITE_API_BASE_URL=/api VITE_WS_URL= npm exec vite build
)

docker compose -f "$compose_file" build backend

if [[ "$environment" == "prod" ]]; then
  # Production still uses the existing Postgres and Redis containers.
  docker compose -f "$compose_file" up -d --no-deps backend
else
  docker compose -f "$compose_file" up -d
fi

backend_healthy=false
for _ in $(seq 1 30); do
  if curl --fail --silent --show-error "http://127.0.0.1:${backend_port}/health-check" >/dev/null; then
    backend_healthy=true
    break
  fi
  sleep 2
done

if [[ "$backend_healthy" != "true" ]]; then
  docker compose -f "$compose_file" ps
  docker compose -f "$compose_file" logs --tail=100 backend
  echo "Backend did not become healthy; frontend was not published." >&2
  exit 1
fi

release_id="$(date -u +%Y%m%d-%H%M%S)-${commit_sha:0:12}"
release_dir="${web_root}/releases/${release_id}"
current_path="${web_root}/current"

"${privileged[@]}" install -d "$release_dir"
"${privileged[@]}" rsync -a --delete frontend/dist/ "${release_dir}/"

# Convert the original directory-based static root into the release layout once.
if [[ -e "$current_path" && ! -L "$current_path" ]]; then
  legacy_dir="${web_root}/releases/pre-actions-${release_id}"
  "${privileged[@]}" mv "$current_path" "$legacy_dir"
fi

"${privileged[@]}" ln -sfn "$release_dir" "$current_path"
printf '%s\n' "$commit_sha" | "${privileged[@]}" tee "${web_root}/deployed-commit" >/dev/null

public_health="$(curl --fail --silent --show-error "${public_url}/health-check")"
if [[ "$public_health" != *'"database":"healthy"'* ||
      "$public_health" != *'"redis":"healthy"'* ]]; then
  echo "Public health check returned an unexpected payload: ${public_health}" >&2
  exit 1
fi
curl --fail --silent --show-error "${public_url}/" >/dev/null

docker compose -f "$compose_file" ps
echo "Successfully deployed ${commit_sha} to ${public_url}"
