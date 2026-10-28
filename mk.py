import glob
js = ''.join(open(f).read() for f in sorted(glob.glob('src/*.js')))
open('truck.html','w').write('''<!doctype html>
<html lang="zh"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>压缩式垃圾车 · 结构拆解图</title></head><body>
<script>
''' + open('core.js').read() + '''
</script>
<script>
''' + js + '''</script></body></html>
''')
