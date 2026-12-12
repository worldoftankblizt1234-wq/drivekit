#!/usr/bin/env python3
# Rewrite map/dictionary-signs.js from VN_CATALOG in gen-vn-signs.py:
# picker/report list = QCVN 41:2024 Vietnamese signs ONLY.
import importlib.util, json, os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
spec = importlib.util.spec_from_file_location('gen', os.path.join(ROOT, 'tools', 'gen-vn-signs.py'))
gen = importlib.util.module_from_spec(spec); spec.loader.exec_module(gen)
COMMON = {'P.102','P.103a','P.104','P.106a','P.112','P.123a','P.123b','P.124a','P.125',
 'P.127','P.128','P.130','P.131a','P.136','W.201a','W.201b','W.204','W.208','W.209',
 'W.212','W.224','W.225','W.227','W.233','R.122','R.301a','R.303','R.305','R.420',
 'I.401','I.406','I.407a','I.408','I.423a','I.425','I.428'}
rows = []
for vn, name, group, icon in gen.VN_CATALOG:
    rows.append({'code': gen.vn_icon_code(vn, icon), 'name': f'{vn} {name}',
                 'group': group, 'common': vn in COMMON, 'vn': vn})
out = ['/* Duong Viet - bien bao Viet Nam QCVN 41:2024 (chi bien co o Viet Nam).',
       '   Sinh tu tools/gen-vn-signs.py VN_CATALOG bang tools/gen-vn-dictionary.py. */',
       'window.DK_SIGN_DICT = {};', 'window.DK_SIGN_CATALOG = [']
out += [json.dumps(r, ensure_ascii=False) + ',' for r in rows]
out += ['];',
 'window.DK_SIGN_CATALOG.forEach(function(s){ window.DK_SIGN_DICT[s.code] = s; });',
 'window.dkSignName = function(code){',
 '  if (!code) return "";',
 '  var base = String(code).replace(/--g\\d+$/, "");',
 '  var hit = window.DK_SIGN_DICT[base] || window.DK_SIGN_DICT[code];',
 '  if (hit) return hit.name;',
 '  var m = /maximum-speed-limit-(\\d+)/.exec(base); if (m) return "P.127 Tốc độ tối đa " + m[1] + " km/h";',
 '  m = /minimum-speed-limit-(\\d+)/.exec(base); if (m) return "R.306 Tốc độ tối thiểu " + m[1] + " km/h";',
 '  if (base.indexOf("warning--") === 0) return "Biển cảnh báo";',
 '  if (base.indexOf("regulatory--") === 0) return "Biển cấm / hiệu lệnh";',
 '  if (base.indexOf("information--") === 0) return "Biển chỉ dẫn";',
 '  if (base.indexOf("complementary--") === 0) return "Biển phụ";',
 '  return "Biển báo";',
 '};', '']
open(os.path.join(ROOT, 'map', 'dictionary-signs.js'), 'w', encoding='utf-8').write('\n'.join(out))
print('dictionary rows', len(rows), 'common', sum(r['common'] for r in rows))
