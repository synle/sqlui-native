#!/usr/bin/env bash
# Rerun failed or cancelled jobs from the latest Main - Build run on the default branch.
set -euo pipefail

cd "$(dirname "${BASH_SOURCE[0]}")/.."

readonly workflow_name="Main - Build"
repo=$(gh repo view --json nameWithOwner --jq '.nameWithOwner')
default_branch=$(gh repo view --json defaultBranchRef --jq '.defaultBranchRef.name')
run_metadata=$(gh run list \
	--repo "$repo" \
	--workflow "$workflow_name" \
	--branch "$default_branch" \
	--limit 1 \
	--json databaseId,url \
	--jq '.[0] // empty | [.databaseId, .url] | @tsv')

if [[ -z "$run_metadata" ]]; then
	printf 'No "%s" run found on default branch "%s".\n' \
		"$workflow_name" "$default_branch"
	exit 0
fi

IFS=$'\t' read -r run_id run_url <<<"$run_metadata"
printf 'Checking latest run: %s\n' "$run_url"

jobs_to_rerun=$(gh run view "$run_id" \
	--repo "$repo" \
	--json jobs \
	--jq '.jobs[] | select(.conclusion == "failure" or .conclusion == "cancelled") | [.databaseId, .name, .conclusion] | @tsv')

if [[ -z "$jobs_to_rerun" ]]; then
	printf 'No failed or cancelled jobs found in run %s.\n' "$run_id"
	exit 0
fi

printf 'GitHub CLI may also rerun dependencies of selected jobs.\n'
while IFS=$'\t' read -r job_id job_name conclusion; do
	[[ -n "$job_id" ]] || continue
	printf 'Rerunning %s job "%s" (ID %s).\n' "$conclusion" "$job_name" "$job_id"
	gh run rerun "$run_id" --repo "$repo" --job "$job_id"
done <<<"$jobs_to_rerun"
