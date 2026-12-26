# Penumpang per stasiun (naik + turun per hari, 2024) dari data resmi MLIT S12, CC BY 4.0.
# python -I dev/data/penumpang.py <S12-25_GML.zip> <stasiun.json> > src/tokyo/data/penumpang.ts
# stasiun.json: node -e "import('./src/tokyo/data/tokyo.ts').then(d=>process.stdout.write(JSON.stringify(d.STATIONS)))"
import io, json, math, sys, zipfile
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8', newline='\n')
VALUE, SAME_AS = 'S12_061', 'S12_058'  # tahun terakhir; kode 2 = sudah dihitung di baris lain
z = zipfile.ZipFile(sys.argv[1])
rows = json.loads(z.read(next(n for n in z.namelist() if 'UTF-8' in n and n.endswith('.geojson'))).decode('utf-8'))['features']
ALIAS = {'ヶ': 'ケ', 'ヵ': 'カ', '龍': '竜', '塚': '塚', '驒': '騨', '檜': '桧'}
def clean(s):
    s = s.split('(')[0].split('（')[0].split('〈')[0].strip()
    return ''.join(ALIAS.get(c, c) for c in s)
def km(a, b, lat, lon): return math.hypot((a - lon) * 91.0, (b - lat) * 111.0)
def middle(f): c = f['geometry']['coordinates']; return sum(p[0] for p in c) / len(c), sum(p[1] for p in c) / len(c)
places = {}
for f in rows: places.setdefault(clean(f['properties']['S12_001']), []).append((middle(f), f['properties']))
out, missing, far = {}, [], []
for s in json.load(open(sys.argv[2], encoding='utf-8')):
    near = [(km(*m, s['lat'], s['lon']), p) for m, p in places.get(clean(s['kanji']), []) if km(*m, s['lat'], s['lon']) < 1.5]
    total = sum(p.get(VALUE) or 0 for _, p in near if p.get(SAME_AS) == 1)
    if near and min(d for d, _ in near) > 0.4: far.append(f"{s['id']} {min(d for d, _ in near):.1f}km")
    if total: out[s['id']] = round(total / 1000)
    else: missing.append(f"{s['id']}({s['kanji']},{len(near)})")
print("import type { StationId } from '../types.ts';\n\n/** Ribu penumpang naik + turun per hari, semua operator. Sumber: 国土交通省 国土数値情報 駅別乗降客数データ 2024 (CC BY 4.0), diolah. Dibuat oleh dev/data/penumpang.py. */")
print('export const RIDERS: Readonly<Record<StationId, number>> = {')
items = [f"'{k}': {v}" for k, v in out.items()]
for i in range(0, len(items), 8): print('  ' + ', '.join(items[i:i + 8]) + ',')
print('};')
print('tidak ada', len(missing), missing, file=sys.stderr); print('jauh', far, file=sys.stderr)
print('terbesar', sorted(out.items(), key=lambda e: -e[1])[:22], file=sys.stderr)
