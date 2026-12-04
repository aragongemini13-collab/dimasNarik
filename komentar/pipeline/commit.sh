#!/bin/bash
# commit episodes/ state back to the repo (retries on concurrent pushes)
set -e
git config user.name "dimas-narik-bot"; git config user.email "actions@users.noreply.github.com"
for d in episodes episodes_harian; do [ -d "$d" ] && git add "$d/"; done; true
git diff --cached --quiet && { echo "tidak ada perubahan"; exit 0; }
git commit -q -m "$1"
for i in 1 2 3 4 5; do git pull -q --rebase && git push -q && exit 0; sleep $((i*5)); done
echo "push gagal"; exit 1
