#!/bin/bash
# Installe une copie de test sur un iPhone simulé, la laisse parcourir le jeu et photographie chaque écran.
#   test/ios/run.sh build/sim/Build/Products/Debug-iphonesimulator/App.app build
set -eo pipefail
APP=${1:?application compilée}
OUT=${2:?dossier de sortie}
APPID=fr.mindtravel.app
TEST="$OUT/essai-$$"
mkdir -p "$TEST" "$OUT/captures"
cp -R "$APP" "$TEST/Test.app"
P="$TEST/Test.app/public"
cp test/ios/autocontrole.js "$P/"
# ces machines dessinent sans carte graphique : la copie de test s'ouvre en dessinant peu, comme dans Safari
echo "history.replaceState(null, '', '?calme');" > "$P/calme.js"
perl -pi -e 's#<script type="module" src="app.js"></script>#<script src="calme.js"></script><script type="module" src="app.js"></script><script src="autocontrole.js" defer></script>#' "$P/index.html"
grep -q autocontrole.js "$P/index.html"

# le modèle Pro du système le plus récent
ID=${SIM_ID:-$(xcrun simctl list devices available -j | python3 -c "import json,re,sys; d=json.load(sys.stdin)['devices']; ks=[k for k in d if '.iOS-' in k and any('iPhone' in x['name'] for x in d[k])]; k=max(ks,key=lambda k:[int(n) for n in re.findall('[0-9]+',k.split('.iOS-')[1])[:2]]); x=[x for x in d[k] if 'iPhone' in x['name']]; y=[z for z in x if 'Pro' in z['name'] and 'Max' not in z['name']] or x; print(y[0]['udid']); print(k.split('.')[-1], y[0]['name'], file=sys.stderr)")}
xcrun simctl boot "$ID" 2>/dev/null || true
xcrun simctl bootstatus "$ID" -b | tail -1
sleep 45 # un téléphone tout juste créé est encore occupé
xcrun simctl install "$ID" "$TEST/Test.app"
DANS="$(xcrun simctl get_app_container "$ID" $APPID app)/public"
L="$OUT/console.log"
: > "$L"
xcrun simctl launch --console-pty "$ID" $APPID > "$L" 2>&1 &
PID=$!

photo() { xcrun simctl io "$ID" screenshot "$OUT/captures/$1.png" > /dev/null 2>&1 || true; }
n=0
end=$((SECONDS + 2400))
T0=$SECONDS
while [ $SECONDS -lt $end ]; do
  c=$(grep -c 'MT::vue::' "$L" || true)
  while [ "$n" -lt "$c" ]; do
    n=$((n + 1))
    name=$(grep 'MT::vue::' "$L" | sed -n "${n}p" | sed -E 's/.*MT::vue::"([a-z-]+)".*/\1/')
    s=$SECONDS
    photo "$(printf %02d $n)-$name"
    echo "$((s - T0)) s : $name, photo prise en $((SECONDS - s)) s"
    echo ok > "$DANS/vue-$n.txt" # le jeu attend ce fichier pour passer à la suite
  done
  grep -q 'MT::fin::' "$L" && break
  sleep 0.4
done
kill $PID 2>/dev/null || true
[ "$n" -gt 0 ] || photo 00-bloque
grep -q 'MT::fin::' "$L" || {
  echo "le parcours n'est pas allé au bout"
  tail -30 "$L" | cut -c1-400
}
# si WebKit a perdu un de ses processus, la raison qu'il donne et le début du rapport de plantage
xcrun simctl spawn "$ID" log show --last 45m --style compact --predicate 'subsystem == "com.apple.WebKit" AND (eventMessage CONTAINS "rocessExited" OR eventMessage CONTAINS "DidTerminate" OR eventMessage CONTAINS[c] "unresponsive" OR eventMessage CONTAINS[c] "context lost")' 2> /dev/null | cut -c1-330 | tail -12 || true
python3 test/ios/plantages.py || true
grep -E 'MT::panne|\[error\]' "$L" | sort -u | head -12 | cut -c1-400 || true
grep -oE 'MT::(vue|3d|panne)::.*' "$L" | cut -c1-160 | head -40 || true # photos, pertes et retours de la 3D, dans l'ordre
node test/ios/rapport.mjs "$L" "$OUT/autocontrole.json"
