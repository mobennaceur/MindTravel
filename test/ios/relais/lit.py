import re, sys
par = {}
for l in open(sys.argv[1]):
    m = re.match(r'\s*([\d.]+) (\w) (.*)', l)
    if m:
        par.setdefault(m[2], []).append((float(m[1]), m[3]))
for v, l in par.items():
    t0, avant = l[0][0], None
    print('\n===== façon', v)
    for t, m in l:
        k = re.sub(r'\d+', '#', m)
        if 'vit' in m and k == avant:
            continue
        avant = k if 'vit' in m else avant
        print('%6.1f %s' % (t - t0, m))
