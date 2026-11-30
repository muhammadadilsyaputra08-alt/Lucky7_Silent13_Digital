#!/usr/bin/env python3
"""Bangun Lucky7_Silent13_Demo.html (1 file, offline) dari web/. Jalankan: python3 build_demo.py"""
import base64, glob, json, os, re
W = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'web')
b64 = lambda p, m: f'data:{m};base64,' + base64.b64encode(open(os.path.join(W, p), 'rb').read()).decode()
html = open(os.path.join(W, 'index.html'), encoding='utf8').read()
for f in ('Gloock-Regular', 'CrimsonPro-Regular', 'CrimsonPro-Bold'):
    html = html.replace(f'url(fonts/{f}.ttf)', f'url({b64(f"fonts/{f}.ttf", "font/ttf")})')
for f in ('table', 'avatars'):
    html = html.replace(f'url(img/{f}.png)', f'url({b64(f"img/{f}.png", "image/png")})')
imgs = {os.path.basename(p): b64('img/' + os.path.basename(p), 'image/webp') for p in sorted(glob.glob(W + '/img/*.webp'))}
js = lambda n: open(os.path.join(W, n), encoding='utf8').read()
scripts = '<script>window.IMGMAP=' + json.dumps(imgs) + ';</script>\n' + ''.join(f'<script>\n{js(n)}\n</script>' for n in ('data.js', 'engine.js', 'weights.js', 'ui.js'))
html = re.sub(r'<script src="data\.js"></script>.*?</script></body>', lambda m: scripts + '</body>', html, flags=re.S)
assert 'src="ui.js"' not in html and 'url(img/' not in html and 'url(fonts/' not in html
open(os.path.join(os.path.dirname(W), 'Lucky7_Silent13_Demo.html'), 'w', encoding='utf8').write(html)
print('OK', len(html) // 1024, 'KB,', len(imgs), 'gambar')
