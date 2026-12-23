#!/bin/bash
# Installe une copie de test sur un iPhone simulé, la laisse parcourir le jeu et photographie chaque écran.
#   test/ios/run.sh build/sim/Build/Products/Debug-iphonesimulator/App.app build
set -eo pipefail
APP=$1; OUT=$2; APPID=fr.mindtravel.app; rm -rf "$OUT/Test.app" "$OUT/captures"; mkdir -p "$OUT/captures"; cp -R "$APP" "$OUT/Test.app"; P="$OUT/Test.app/public"
cp test/ios/autocontrole.js "$P/"; perl -pi -e 's#<script type="module" src="app.js"></script>#<script type="module" src="app.js"></script><script src="autocontrole.js" defer></script>#' "$P/index.html"; grep -q autocontrole.js "$P/index.html"
ID=${SIM_ID:-$(xcrun simctl list devices available -j | python3 -c "import json,sys; d=json.load(sys.stdin)['devices']; ks=[k for k in d if '.iOS-' in k and any('iPhone' in x['name'] for x in d[k])]; k=max(ks,key=lambda k:[int(n) for n in k.split('.iOS-')[1].split('-')]); x=[x for x in d[k] if 'iPhone' in x['name']]; y=[z for z in x if 'Pro' in z['name'] and 'Max' not in z['name']] or x; print(y[0]['udid']); print(k.split('.')[-1], y[0]['name'], file=sys.stderr)")}
xcrun simctl boot "$ID" 2>/dev/null || true; xcrun simctl bootstatus "$ID" -b | tail -1; sleep 45 # un téléphone tout juste créé est encore occupé
xcrun simctl install "$ID" "$OUT/Test.app"; L="$OUT/console.log"; : > "$L"; xcrun simctl launch --console-pty "$ID" $APPID > "$L" 2>&1 & PID=$!
n=0; seen=0; end=$((SECONDS + 900))
while [ $SECONDS -lt $end ]; do
  c=$(grep -c 'MT::vue::' "$L" || true)
  while [ "$seen" -lt "$c" ]; do seen=$((seen + 1)); name=$(grep 'MT::vue::' "$L" | sed -n "${seen}p" | sed -E 's/.*MT::vue::"([a-z]+)".*/\1/'); n=$((n + 1)); xcrun simctl io "$ID" screenshot "$OUT/captures/$(printf %02d $n)-$name.png" > /dev/null 2>&1 || true; done
  grep -q 'MT::fin::' "$L" && break; sleep 0.4
done
kill $PID 2>/dev/null || true; [ "$n" -gt 0 ] || xcrun simctl io "$ID" screenshot "$OUT/captures/00-bloque.png" > /dev/null 2>&1 || true
grep -q 'MT::fin::' "$L" || { echo "le parcours n'est pas allé au bout"; tail -30 "$L" | cut -c1-400; }
grep -E 'MT::panne|\[error\]|[Ee]rror' "$L" | sort -u | head -12 | cut -c1-400 || true
node test/ios/rapport.mjs "$L" "$OUT/autocontrole.json"
