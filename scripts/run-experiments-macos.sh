#!/usr/bin/env bash
set -euo pipefail
repo=VanDalkvist/print-it
workflow=experiment-batch.yml
if ! command -v gh >/dev/null 2>&1; then
  if ! command -v brew >/dev/null 2>&1; then
    echo 'GitHub CLI is required: https://cli.github.com/' >&2; exit 1
  fi
  brew install gh
fi
if ! gh auth status --hostname github.com >/dev/null 2>&1; then
  gh auth login --hostname github.com --web
fi
request="$(date -u +%Y%m%dT%H%M%SZ)-$$"
echo "Starting $repo / $workflow / main / $request"
gh workflow run "$workflow" --repo "$repo" --ref main -f "request=$request"
run_id=''
for ((i=0;i<30;i++)); do
  run_id="$(gh run list --repo "$repo" --workflow "$workflow" --branch main --event workflow_dispatch --limit 30 --json databaseId,displayTitle --jq ".[] | select(.displayTitle == \"Print It experiment batch $request\") | .databaseId")"
  if [[ "$run_id" =~ ^[0-9]+$ ]]; then break; fi
  sleep 2
done
if ! [[ "$run_id" =~ ^[0-9]+$ ]]; then
  echo "Run dispatched; find request $request at https://github.com/$repo/actions/workflows/$workflow" >&2
  exit 2
fi
echo "https://github.com/$repo/actions/runs/$run_id"
gh run watch "$run_id" --repo "$repo" --exit-status --interval 5
