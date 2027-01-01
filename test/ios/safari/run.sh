#!/bin/bash
# Ouvre une page dans Safari sur un iPhone simulé et y joue un essai de Install.swift.
#   SEUL=testInstall PAGE=http://localhost:8099/MindTravel/ test/ios/safari/run.sh build
set -eo pipefail
OUT=${1:?dossier de sortie}
PAGE=${PAGE:-https://mobennaceur.github.io/MindTravel/}
mkdir -p "$OUT/safari"
ID=${SIM_ID:-$(xcrun simctl list devices available -j | python3 -c "import json,re,sys; d=json.load(sys.stdin)['devices']; ks=[k for k in d if '.iOS-' in k and any('iPhone' in x['name'] for x in d[k])]; k=max(ks,key=lambda k:[int(n) for n in re.findall('[0-9]+',k.split('.iOS-')[1])[:2]]); x=[x for x in d[k] if 'iPhone' in x['name']]; y=[z for z in x if 'Pro' in z['name'] and 'Max' not in z['name']] or x; print(y[0]['udid']); print(k.split('.')[-1], y[0]['name'], file=sys.stderr)")}
xcrun simctl list runtimes | grep iOS || true
xcrun simctl boot "$ID" 2>/dev/null || true
xcrun simctl bootstatus "$ID" -b | tail -1
rc=0

# un_essai <nom> <méthode> : chaque tentative a son propre dossier de résultats
un_essai() {
  local tag=$1 essai=$2 k r log="$OUT/safari/$1.log" res
  for k in 1 2; do # une machine chargée ne lance pas toujours l'essai du premier coup
    # sans « never », un essai manqué passe vingt minutes à ramasser l'état du téléphone, que personne ne lit
    r=0
    res="$OUT/$tag-$k.xcresult"
    TEST_RUNNER_PAGE=$PAGE TEST_RUNNER_JOURNAL=$JOURNAL xcodebuild test -project test/ios/safari/Safari.xcodeproj -scheme Safari -destination "id=$ID" \
      -derivedDataPath "$OUT/saf" -resultBundlePath "$res" -only-testing:"SafariTests/Install/$essai" -collect-test-diagnostics never CODE_SIGN_IDENTITY=- > "$log" 2>&1 || r=$?
    grep -qE "Test Case.*(passed|failed)" "$log" && break
    echo "$tag : l'essai n'a pas démarré"
    grep -iE "error|timed out|failed" "$log" | tail -4 | cut -c1-300 || true
  done
  [ "$r" = 0 ] || rc=$r
  grep -E "error: |^MINDTRAVEL|Test Case.*(passed|failed)" "$log" | sed -E 's#^/[^ ]*/##' || true
  mkdir -p "$OUT/pieces-$tag"
  xcrun xcresulttool export attachments --path "$res" --output-path "$OUT/pieces-$tag" > /dev/null || true
  python3 - "$OUT/pieces-$tag" "$OUT/safari" "$tag" <<'PY'
import json, os, re, sys
d, to, tag = sys.argv[1:]
m = os.path.join(d, 'manifest.json')
for t in json.load(open(m)) if os.path.exists(m) else []:
    for a in t.get('attachments', []):
        f = os.path.join(d, a['exportedFileName'])
        n = re.sub(r'_\d+_[0-9A-F-]{36}(?=\.)', '', a.get('suggestedHumanReadableName') or '')
        if re.match(r'\d\d-.*\.png$', n) and os.path.exists(f):
            os.replace(f, os.path.join(to, tag + '-' + n))
PY
}
# Les images partent dès la fin de chaque essai, avec ce que l'essai a dit : la tâche dure plus d'une heure.
garder() {
  [ -n "$GARDER" ] || return 0
  local d="$OUT/images"
  rm -rf "$d" && mkdir -p "$d" && cp "$OUT"/safari/*.png "$d/" 2>/dev/null || return 0
  cat "$OUT"/safari/*.log | grep -E "error: |^MINDTRAVEL|Test Case.*(passed|failed)" | sed -E 's#^/[^ ]*/##' > "$d/journal.txt" || true
  # les boutons du téléphone là où un essai s'est arrêté : leurs noms changent d'un iOS à l'autre
  cat "$OUT"/safari/*.log | sed -n '/^TREE /,/^<<< TREE/p' | grep -E "^TREE|Button|Cell|MenuItem|Toolbar" | cut -c1-200 | head -400 > "$d/arbre.txt" || true
  (cd "$d" && for f in *.png; do sips -Z 1000 "$f" > /dev/null; done
   git init -q -b "${BRANCHE:-captures-installation}" && git add . && git -c user.name=build -c user.email=build@users.noreply.github.com commit -q -m "Images de l'installation, $GITHUB_SHA" && git push -q -f "$GARDER" "${BRANCHE:-captures-installation}") || true
}
un_essai seul "${SEUL:-testDemarrage}"
garder
exit $rc
