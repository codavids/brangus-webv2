"""Genera public/carta-brangus-campestre.pdf desde src/data/carta.json.
Uso: python3 scripts/generar-carta-pdf.py   (requiere playwright + chromium)"""
import json, pathlib, asyncio, html, shutil
from PIL import Image
from playwright.async_api import async_playwright
R = pathlib.Path(__file__).resolve().parent.parent
carta = json.load(open(R/'src/data/carta.json')); rest = json.load(open(R/'src/data/restaurante.json')); marca = json.load(open(R/'src/data/marca.json'))
# Las fotos se reducen antes de incrustarlas: el PDF pesa la cuarta parte y se ve igual.
TMP = R/'scripts/.carta-img'; TMP.mkdir(exist_ok=True)
def chica(origen, ancho):
    destino = TMP/f"{ancho}-{pathlib.Path(origen).stem}.jpg"
    im = Image.open(origen).convert('RGB'); im.thumbnail((int(ancho * 2.2), int(ancho * 6.6)), Image.LANCZOS); im.save(destino, quality=86, optimize=True, progressive=True, subsampling=0)
    return destino.as_uri()

def horneada(origen, ancho_in, alto_in, paradas, nombre):
    """Recorta la foto al tamaño de la caja y le pinta el degradado oscuro encima.
    Así el PDF no lleva degradados con transparencia, que algunos visores muestran rosados."""
    from PIL import ImageOps
    import numpy as np
    W = int(ancho_in * 200); H = int(alto_in * 200)
    im = ImageOps.fit(Image.open(origen).convert('RGB'), (W, H), Image.LANCZOS)
    a = np.array(im).astype(float)
    y = 1 - (np.arange(H) / (H - 1))  # 0 abajo... 1 arriba (como 0deg en CSS)
    alfa = np.interp(y, [q for q, _ in paradas], [v for _, v in paradas])[:, None, None]
    base = np.array([12, 10, 9], float)
    a = a * (1 - alfa) + base * alfa
    destino = TMP/f"horneada-{nombre}.jpg"
    Image.fromarray(a.clip(0, 255).astype('uint8')).save(destino, quality=86, optimize=True, progressive=True, subsampling=0)
    return destino.as_uri()
FOTO = lambda nombre, ancho=520: chica(R/'src/assets/fotos'/nombre, ancho)
F = (R/'src/assets/fotos').as_uri(); FN = (R/'src/assets/fonts').as_uri(); LOGO = (R/'src/assets/logo-brangus-sin-circulo.png').as_uri()
cat = {c['id']: c for c in carta['categorias']}
precio = lambda n: '$' + f'{n:,}'.replace(',', '.')
PAGINAS = [
  ('Para compartir', ['entradas', 'ensaladas', 'picadas'], 'casaguas.jpeg'),
  ('Cortes', ['cortes-brangus', 'cortes-especiales'], 'tomahawk.jpeg'),
  ('Aves, cerdo y mar', ['aves', 'cerdo', 'pescados'], 'salmon-pasion.jpeg'),
  ('Hamburguesas y niños', ['hamburguesas', 'menu-infantil'], 'hamburguesa-brangus.jpeg'),
  ('Pastas y más', ['pastas', 'platos-tipicos', 'adiciones'], '@banner-pastas.jpg'),
  ('Bebidas y licores', ['bebidas', 'licores'], '@banner-bebidas.jpg'),
]
FOTOS = {2: ['Salmón pasión'], 3: ['Brangus', 'Latina', 'Tradicional']}
ARCH = {'Casaguas': 'casaguas', 'Tomahawk': 'tomahawk', 'Punta de anca': 'punta-de-anca', 'Filet mignon': 'filet-mignon', 'Salmón pasión': 'salmon-pasion', 'Brangus': 'hamburguesa-brangus', 'Latina': 'hamburguesa-latina', 'Tradicional': 'hamburguesa-tradicional'}
PRECIO = {i['nombre']: i['precio'] for c in carta['categorias'] for i in c['items'] if 'precio' in i}
def fotos(i):
    if i not in FOTOS: return ''
    return f"<div class='fotos{' fotos--bajas' if len(FOTOS[i]) == 3 and i == 1 else ''}'>" + ''.join(f"<figure><img src='{FOTO(ARCH[n]+'.jpeg')}'><figcaption>{n}<b>{precio(PRECIO[n])}</b></figcaption></figure>" for n in FOTOS[i]) + '</div>'
def seccion(c):
    filas = ''.join(f"<li><span>{html.escape(i['nombre'])}{'<small>'+html.escape(i['descripcion'])+'</small>' if i.get('descripcion') else ''}{'<small><em>'+html.escape(i['solo'])+'</em></small>' if i.get('solo') else ''}</span><i></i><b>{precio(i['precio']) if 'precio' in i else 'Pregunta'}</b></li>" for i in c['items'])
    nota = f"<p class='nota'>{html.escape(c['nota'])}</p>" if c.get('nota') else ''
    return f"<section><h3>{html.escape(c['nombre'])}</h3>{nota}<ul>{filas}</ul></section>"
def h12(t):
    hh, mm = map(int, t.split(':')); return f"{(hh - 1) % 12 + 1}:{mm:02d} {'a. m.' if hh < 12 else 'p. m.'}"
h = [f"{b['etiqueta']}: {h12(b['apertura'])} – {h12(b['cierre'])}" for b in rest['horarios']]
V = (R/'public/video').as_uri()
pie = f"<footer><span>Brangus Campestre · Since {marca['desde']}</span><span>Reservas WhatsApp 311 495 1089 · Eventos 313 204 2707</span></footer>"
pags = ''.join(f"<div class='pag'><header style=\"background-image:url('{horneada((R/'public/video'/foto[1:]) if foto[0]=='@' else (R/'src/assets/fotos'/foto), 8.5, 2.3, [(0,1),(0.02,1),(1,.25)], f'cab{i}')}')\"><p>{i+1:02d} / {len(PAGINAS):02d}</p><h2>{t}</h2></header><div class='cols'>{''.join(seccion(cat[c]) for c in ids)}</div>{fotos(i)}{pie}</div>" for i,(t,ids,foto) in enumerate(PAGINAS))
doc = f"""<!doctype html><html lang="es"><meta charset="utf-8"><title>Carta · Brangus Campestre</title><style>
@font-face{{font-family:T;src:url('{FN}/big-shoulders-display-latin-var.woff2');font-weight:100 900}}
@font-face{{font-family:X;src:url('{FN}/inter-latin-var.woff2');font-weight:100 900}}
@page{{size:Letter;margin:0}}*{{box-sizing:border-box;margin:0}}
body{{font:12.5pt/1.4 X,sans-serif;color:#F5EFE6;background:#0C0A09;-webkit-print-color-adjust:exact;print-color-adjust:exact}}
.pag{{position:relative;width:8.5in;height:11in;padding:0 .6in .7in;page-break-after:always;overflow:hidden;background:#0C0A09}}
.portada{{display:flex;flex-direction:column;align-items:center;justify-content:flex-end;text-align:center;padding-bottom:1in;background:url('{horneada(R/'src/assets/fotos'/'tomahawk.jpeg', 8.5, 11, [(0,1),(0.18,1),(0.6,.2),(1,.6)], 'portada')}') center/cover}}
.portada img{{width:3in;height:auto}}
.portada h1{{font:800 78pt/.85 T;text-transform:uppercase;margin-top:.3in}}.portada h1 em{{font-style:normal;color:#A8262B}}
.portada p{{margin-top:.15in;font-size:12pt}}.portada .lema{{font-style:italic;font-size:14pt}}.oro{{color:#A8262B;letter-spacing:.3em;font-size:9pt}}
header{{margin:0 -.6in;height:2.3in;padding:.35in .6in;display:flex;flex-direction:column;justify-content:flex-end;background-size:cover;background-position:center}}
header p{{font-weight:700;letter-spacing:.2em;font-size:9pt}}h2{{font:800 54pt/.85 T;text-transform:uppercase;color:#A8262B}}
.cols{{columns:2;column-gap:.45in;margin-top:.3in}}section{{break-inside:avoid;margin-bottom:.28in}}
h3{{font:800 25pt/1 T;text-transform:uppercase;border-bottom:1.5px solid #A8262B;padding-bottom:4pt;margin-bottom:5pt}}
.nota{{font-size:8.5pt;color:#BDB3A6;margin-bottom:4pt}}ul{{list-style:none;padding:0}}
li{{display:flex;align-items:baseline;gap:6pt;padding:5pt 0;break-inside:avoid}}li span{{flex:0 1 auto;max-width:80%}}li small em{{font-style:italic;color:#A8262B}}li:has(small) i{{border:0}}li i{{flex:1;border-bottom:1px dotted #6b6359;transform:translateY(-3pt)}}li b{{font-variant-numeric:tabular-nums}}small{{display:block;color:#BDB3A6;font-size:8pt;line-height:1.3;margin-top:1pt}}.fotos{{position:absolute;left:.6in;right:.6in;bottom:.75in;display:flex;gap:.2in}}.fotos figure{{flex:1;margin:0}}.fotos img{{width:100%;height:2.5in;object-fit:cover;border-radius:10pt;display:block}}.fotos--bajas img{{height:1.75in}}.fotos figcaption{{font:800 14pt/1.2 T;text-transform:uppercase;margin-top:5pt}}.fotos figcaption b{{color:#A8262B;float:right}}
footer{{position:absolute;left:.6in;right:.6in;bottom:.3in;display:flex;justify-content:space-between;font-size:8pt;color:#BDB3A6;border-top:1px solid #3a342d;padding-top:6pt}}
.cierre{{display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;gap:.16in;padding-top:.7in}}.cierre h2{{font-size:60pt;color:#F5EFE6}}.cierre h2 em{{font-style:normal;color:#A8262B}}
.caja{{border:1.5px solid #A8262B;border-radius:14pt;padding:.22in .4in;min-width:4.6in}}.caja b{{font:800 22pt/1.1 T;text-transform:uppercase;display:block;color:#A8262B}}
</style>
<div class="pag portada"><img src="{LOGO}"><h1>La <em>carta</em></h1><p class="lema">{marca['lema']}</p><p class="oro">★ ★ ★ ★ ★</p><p>{marca['descripcion']} · Villavicencio, Meta</p></div>
{pags}
<div class="pag cierre"><img src="{LOGO}" style="width:2in"><h2>Te <em>esperamos</em></h2><p class="oro">★ ★ ★ ★ ★</p>
<div class="caja"><b>Reservas</b>WhatsApp 311 495 1089</div><div class="caja"><b>Eventos y grupos</b>WhatsApp 313 204 2707</div>
<div class="caja"><b>Dónde</b>{rest['direccion']['calle']}, {rest['ciudad']['nombre']}, {rest['ciudad']['departamento']}<br>{rest['referencia']}</div>
<div class="caja"><b>Horario</b>{'<br>'.join(h)}</div><p>Instagram @brangusrestaurante</p></div></html>"""
tmp = R/'scripts/.carta.html'; tmp.write_text(doc)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(); await pg.goto(tmp.as_uri()); await pg.wait_for_timeout(800)
        await pg.pdf(path=str(R/'public/carta-brangus-campestre.pdf'), format='Letter', print_background=True, prefer_css_page_size=True); await b.close()
asyncio.run(main()); tmp.unlink(); shutil.rmtree(TMP)
