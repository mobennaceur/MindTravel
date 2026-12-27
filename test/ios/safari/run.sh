#!/bin/bash
# Ouvre la page publiée dans Safari sur un iPhone simulé, l'installe en suivant ses propres étapes et joue depuis l'icône.
# Coupe ensuite l'accès au site, puis relit les étapes sur le même téléphone en français.
#   test/ios/safari/run.sh build
set -eo pipefail
OUT=${1:?dossier de sortie}
PAGE=${PAGE:-https://mobennaceur.github.io/MindTravel/}
mkdir -p "$OUT/safari"
ID=${SIM_ID:-$(xcrun simctl list devices available -j | python3 -c "import json,re,sys; d=json.load(sys.stdin)['devices']; ks=[k for k in d if '.iOS-' in k and any('iPhone' in x['name'] for x in d[k])]; k=max(ks,key=lambda k:[int(n) for n in re.findall('[0-9]+',k.split('.iOS-')[1])[:2]]); x=[x for x in d[k] if 'iPhone' in x['name']]; y=[z for z in x if 'Pro' in z['name'] and 'Max' not in z['name']] or x; print(y[0]['udid']); print(k.split('.')[-1], y[0]['name'], file=sys.stderr)")}
xcrun simctl list runtimes | grep iOS || true
en_francais() {
  xcrun simctl spawn "$ID" defaults write -g AppleLanguages -array fr
  xcrun simctl spawn "$ID" defaults write -g AppleLocale -string fr_FR
  xcrun simctl shutdown "$ID"
  xcrun simctl boot "$ID"
  xcrun simctl bootstatus "$ID" -b | tail -1
  sleep 75 # un téléphone qui redémarre travaille encore longtemps : le premier Safari en perdait l'adresse demandée
}
xcrun simctl boot "$ID" 2>/dev/null || true
xcrun simctl bootstatus "$ID" -b | tail -1
[ "$SEUL" != testPublic ] || en_francais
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
dns() { sudo dscacheutil -flushcache; sudo killall -HUP mDNSResponder || true; sleep 3; }

# SEUL=testDemarrage : un seul essai, pour aller vite sur une branche d'essai
if [ -n "$SEUL" ]; then
  un_essai seul "$SEUL"
  garder
  exit $rc
fi

un_essai installation testInstall
garder

# Sans réseau : le nom du site ne mène plus nulle part, pour la machine comme pour le téléphone simulé.
HOST=$(echo "$PAGE" | sed -E 's#https?://([^/]+)/.*#\1#')
echo "127.0.0.1 $HOST" | sudo tee -a /etc/hosts > /dev/null
dns
if curl -s -m 8 -o /dev/null "$PAGE"; then
  echo "le réseau n'est pas coupé, essai ignoré"
  rc=1
else
  un_essai horsligne testOffline
fi
sudo sed -i '' "/127.0.0.1 $HOST/d" /etc/hosts
dns
garder

# Le même téléphone en français : les mots de la page doivent être ceux de ses menus.
en_francais
un_essai francais testWords
garder

ls "$OUT/safari"
exit $rc
