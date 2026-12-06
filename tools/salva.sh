#!/usr/bin/env bash
# Usato dal cloud: salva nel repository i dati appena scaricati e dice al workflow se c'e' qualcosa di nuovo.
set -euo pipefail
git config user.name "portale-bot"
git config user.email "41898282+github-actions[bot]@users.noreply.github.com"
git add -A sito tools
if git diff --cached --quiet; then
  echo "cambiato=false" >> "$GITHUB_OUTPUT"
  exit 0
fi
git commit -q -m "dati: aggiornamento automatico"
git pull -q --rebase
git push -q
echo "cambiato=true" >> "$GITHUB_OUTPUT"
