from pathlib import Path
from html import escape
from base64 import b64encode
import argparse
parser = argparse.ArgumentParser()
parser.add_argument('--output', type=Path, default=Path('type_chance.html'))
output = parser.parse_args().output
def read(path):return Path(path).read_text('utf8').strip()
licenses='\n\n'.join(escape(read('vendor/'+x+'.txt')) for x in ['adhan','lucide','manrope','naskh'])
app=read('src/app.js').replace('APP_MARK',read('src/mark.svg')).replace('SCENE',read('src/scene.svg').replace('<svg ','<svg preserveAspectRatio="none" ')).replace('LICENSES',licenses)
html="""<!doctype html><html lang="uz"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'">
<title>Deeds</title><style>dialog{border:0;border-radius:22px;background:var(--paper);color:var(--ink);max-width:min(90%,390px)}dialog::backdrop{background:#06181899}"""+read('src/style.css')+read('src/finish.css')+read('src/bloom.css')+"""</style></head><body><header id="top"></header><main id="main"></main><nav id="nav"></nav><div id="toast" role="status"></div><dialog id="dlg"></dialog>"""
html=html.replace("img-src data:", "font-src data:; img-src data:")
for font in ['manrope','naskh']:
    html=html.replace('FONT_'+font,b64encode(Path('vendor/'+font+'.woff2').read_bytes()).decode())
for js in [read('vendor/adhan.umd.js').split('//# sourceMappingURL')[0],read('vendor/icons.js'),read('src/history.js'),read('src/zikr.js'),read('src/cloud.js'),read('src/garden.js'),read('src/habits.js'),read('src/journal.js'),read('src/device.js'),app]:
    html+='<script>'+js+'\n</script>'
output.parent.mkdir(parents=True, exist_ok=True)
with output.open('w', encoding='utf8', newline='\n') as bundle:
    bundle.write(html+'</body></html>')
