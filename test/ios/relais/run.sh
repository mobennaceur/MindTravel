#!/bin/bash
# Ouvre chaque façon de faire dans Safari, sur un iPhone simulé, sans aucun geste : les pages jouent leur rôle seules.
set -o pipefail
OUT=${1:?dossier de sortie}; shift
mkdir -p "$OUT"
ID=$(xcrun simctl list devices available -j | python3 -c "import json,sys; d=json.load(sys.stdin)['devices']; ks=[k for k in d if '.iOS-' in k and any('iPhone' in x['name'] for x in d[k])]; k=max(ks,key=lambda k:[int(n) for n in k.split('.iOS-')[1].split('-')]); x=[x for x in d[k] if 'iPhone' in x['name']]; y=[z for z in x if 'Pro' in z['name'] and 'Max' not in z['name']] or x; print(y[0]['udid']); print(k.split('.')[-1], y[0]['name'], file=sys.stderr)")
xcrun simctl boot "$ID" 2> /dev/null || true
xcrun simctl bootstatus "$ID" -b | tail -1
python3 -u "$(dirname "$0")/serveur.py" 8097 > "$OUT/journal.txt" 2>&1 &
S=$!
sleep 1
echo "127.0.0.1 $(for v in "$@"; do printf '%s.localhost ' $v; done)" | sudo tee -a /etc/hosts > /dev/null # une adresse par façon : chacune a son propre gardien, dans son propre processus
sudo dscacheutil -flushcache; sudo killall -HUP mDNSResponder || true
ouvre() { xcrun simctl openurl "$ID" "$1" || { sleep 5; xcrun simctl openurl "$ID" "$1"; }; }
photo() { xcrun simctl io "$ID" screenshot "$OUT/$1.png" > /dev/null 2>&1; sips -Z 700 "$OUT/$1.png" > /dev/null 2>&1 || true; }
ouvre http://localhost:8097/rien; sleep 25 # Safari démarre une première fois
for v in "$@"; do
  U=http://$v.localhost:8097
  curl -s "$U/trace?$v%20%3D%3D%3D%3D%20d%C3%A9but" > /dev/null
  case $v in f | g | h) ouvre $U/$v/?0; sleep 14 ;; esac
  ouvre $U/$v/?1; sleep 42
  photo "$v-1-ensuite"
  curl -s "$U/trace?$v%20%3D%3D%3D%3D%20Safari%20ferm%C3%A9%2C%20puis%20rouvert" > /dev/null
  xcrun simctl terminate "$ID" com.apple.mobilesafari; sleep 3
  ouvre $U/$v/?3; sleep 16
  photo "$v-2-rouvert"
done
kill $S
python3 "$(dirname "$0")/lit.py" "$OUT/journal.txt"
