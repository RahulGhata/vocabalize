from pathlib import Path
import re
root=Path('dist')
html=(root/'index.html').read_text(encoding='utf8')
css=next((root/'assets').glob('*.css')).read_text(encoding='utf8')
js=next((root/'assets').glob('*.js')).read_text(encoding='utf8')
html=re.sub(r'<script .*?</script>|<link rel="stylesheet"[^>]*>', '', html)
html=html.replace('<header>', '<style>'+css+'</style><header>').replace('</html>', '<script type="module">'+js+'</script></html>')
assert '<script type="module">' in html and '/assets/' not in html
Path('Vocabalize.html').write_text(html,encoding='utf8')
