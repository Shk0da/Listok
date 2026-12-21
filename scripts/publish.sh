#!/usr/bin/env bash
# Publish this version with GitHub CLI. Never force-push or replace a release asset.
set -euo pipefail
cd "$(dirname "$0")/.."
repo=Shk0da/Listok
version=v1.0.0
name=Listok-1.0.0
gh auth status -h github.com
[[ "$(gh api user --jq .login)" == "Shk0da" ]] || { echo "Требуется учётная запись Shk0da."; exit 1; }
if [[ ! -d .git ]]; then
  git init -b master
  git add -- AndroidManifest.xml README.md INSTALL.txt .gitignore build.sh test.sh art assets docs res scripts src tests
  git -c user.name="Shk0da" -c user.email="6852311+Shk0da@users.noreply.github.com" commit -m "Листок 1.0.0 для Android"
fi
test "$(git branch --show-current)" = master
git diff --quiet && git diff --cached --quiet || { echo "Сначала сохраните изменения в Git."; exit 1; }
if [[ ! -e out/$name.apk && -e "$name.apk" ]]; then
  mkdir -p out
  cp "$name.apk" out/
fi
test -s "out/$name.apk" || { echo "Поместите подписанный APK в папку out перед публикацией."; exit 1; }
if [[ ! -s "out/$name.zip" || ! -s out/SHA256SUMS.txt ]]; then bash scripts/pack.sh; fi
(cd out && sha256sum -c SHA256SUMS.txt)
if ! gh repo view "$repo" --json name > /dev/null 2>&1; then
  gh repo create "$repo" --public --description "Листок — список дел для Android с архивом и утренними напоминаниями"
fi
[[ "$(gh repo view "$repo" --json visibility --jq .visibility)" == PUBLIC ]]
if ! git remote get-url origin > /dev/null 2>&1; then git remote add origin "https://github.com/$repo.git"; fi
case "$(git remote get-url --push origin)" in
  "https://github.com/$repo.git"|"git@github.com:$repo.git"|"https://github.com/$repo") ;;
  *) echo "Проверьте origin."; exit 1;;
esac
git -c credential.https://github.com.helper= -c 'credential.https://github.com.helper=!gh auth git-credential' push -u origin master
gh repo edit "$repo" --default-branch master
gh release create "$version" --repo "$repo" --target master --title "Листок 1.0.0" --notes-file docs/release.md "out/$name.apk" "out/$name.zip" out/SHA256SUMS.txt
gh release view "$version" --repo "$repo" --json url,assets --jq '{url,assets:[.assets[].name]}'
