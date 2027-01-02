# 把每个节日的背景小图拼成一张（在仓库根目录运行，需要 node 和 Pillow）
import json, subprocess
from PIL import Image
js = "import('./modules/card/data.js').then(m=>console.log(JSON.stringify(m.FESTIVALS.map(f=>[f.k,f.bg.map(b=>b[0])]))))"
for k, names in json.loads(subprocess.check_output(['node', '-e', js])):
    sheet = Image.new('RGB', (180 * len(names), 240))
    for i, n in enumerate(names):
        sheet.paste(Image.open(f'modules/card/bg/{n}.webp').convert('RGB').resize((180, 240), Image.LANCZOS), (180 * i, 0))
    sheet.save(f'modules/card/bg/{k}-all.webp', quality=80)
