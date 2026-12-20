#!/usr/bin/env bash
set -euo pipefail

# Deploy and cleanup share the gh-pages-writers queue. A branch with an
# older workflow can still push outside it, so keep the deployment retry.
# On rebase, -X theirs favors the replayed deployment for conflicting hunks
# in files such as index-versions.html.

ATTEMPTS="${GH_PAGES_PUSH_ATTEMPTS:-5}"

for attempt in $(seq 1 "$ATTEMPTS"); do
  if git push origin HEAD:gh-pages; then
    exit 0
  fi

  echo "Push attempt $attempt/$ATTEMPTS failed; replaying onto the latest gh-pages"
  git fetch origin gh-pages
  if ! git rebase -X theirs origin/gh-pages; then
    git rebase --abort || true
    echo "::warning::Could not replay this deployment onto the latest gh-pages"
  fi
  sleep $(( attempt * 3 ))
done

echo "::error::Unable to push to gh-pages after $ATTEMPTS attempts"
exit 1
