"""Build fully offline WebView assets. Inline fonts to avoid file-origin font restrictions."""
from pathlib import Path
import base64,re,shutil
src=Path('assets')
dst=Path('out/bundle')
if dst.exists():shutil.rmtree(dst)
shutil.copytree(src,dst,ignore=shutil.ignore_patterns('*.ttf'))
def font(m):
    data=base64.b64encode((src/m.group(1)).read_bytes()).decode()
    return 'url("data:font/ttf;base64,'+data+'") format("truetype")'
css=re.sub(r'url\((fonts/[^)]+\.ttf)\)',font,(src/'style.css').read_text(encoding='utf-8'))
(dst/'style.css').write_text(css,encoding='utf-8')
