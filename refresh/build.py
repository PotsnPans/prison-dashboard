"""Compile a portable HTML from editable web sources, preserving all releases."""
from update import SITE, PAYLOAD, CHECKS, decode
import json

def render():
    ui=SITE.parent/'web'
    def read(name):
        return (ui/name).read_text(encoding='utf8')
    old=SITE.read_text(encoding='utf8')
    scripts=['national-data','landscape','benchmarks','direction','sources','summary','topics','evidence','compare','insight','analysis','operations','outcomes','visuals','picker','history','multi','strengths','quality','findings','distribution','navigation','operational','freshness','trajectory','explore','incidents','pressure','progress','studio','linked-focus','linked-results','topic-specs','topic-focus','topic-page','topic-evidence','linked-sites','linked-compare','national-chart','national-profile','linked-national']
    app=read('app.js').replace('// MODULES','\n'.join(read(m+'.js') for m in scripts))
    css='\n'.join(read(k+'.css') for k in ['style','work','summary','topics','evidence','compare','insight','analysis','operations','outcomes','visuals','picker','history','multi','direction','strengths','quality','navigation','operational','freshness','trajectory','explore','incidents','pressure','progress','studio','linked-focus','linked-results','topic-focus','topic-page','topic-evidence','linked-sites','linked-compare','national-chart','national-profile','linked-national'])
    parts=dict(TOKENS=read('tokens.css'),CSS=css,LICENSE=read('LUCIDE-LICENSE.txt'),
               ICONS=read('icons.json'),DATA=PAYLOAD.search(old)[2],APP=app)
    doc=read('template.html').replace('Opening the local prison data','Opening prison data')
    doc=doc.replace('<title>', '<meta name="robots" content="noindex,nofollow,noarchive">\n<title>')
    doc=doc.replace('const icons=', 'const archiveEdition=false;\nconst icons=')
    for key,value in parts.items():
        assert '@'+key+'@' in doc
        doc=doc.replace('@'+key+'@',value)
    if match := CHECKS.search(old):
        doc=doc.replace('<script id="payload"',match[0]+'<script id="payload"')
    if doc!=old:
        assert decode(doc)==decode(old)
        SITE.write_text(doc,encoding='utf8',newline='\n')

if __name__=='__main__':
    render()
