#!/usr/bin/env python3
"""生成新闻帖封面图（自制，无版权问题）。
用法: python3 tools/news_cover.py <输出.jpg> <话题> <标题> <来源> <日期> [城市]
"""
import sys, textwrap
from PIL import Image, ImageDraw, ImageFont

FONT = '/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc'
THEMES = {  # 背景, 深色, 标签
    '安全提醒': ((122, 33, 24), (88, 22, 16), '⚠ 安全提醒'),
    '公共服务': ((22, 78, 120), (14, 54, 86), '市政服务'),
    '本地新闻': ((16, 99, 72), (10, 70, 50), '本地新闻'),
    '社区活动': ((140, 82, 18), (100, 58, 10), '社区活动'),
}

def wrap(draw, text, font, maxw):
    lines, cur = [], ''
    for ch in text:
        if draw.textlength(cur + ch, font=font) > maxw:
            lines.append(cur); cur = ch.lstrip()
        else:
            cur += ch
    if cur: lines.append(cur)
    return lines

def main(out, topic, title, source, date, city='Guelph'):
    W, H = 1200, 880  # 适配网站 4:3 / 1.4 的图片框，四周留安全边距
    bg, dark, label = THEMES.get(topic, THEMES['本地新闻'])
    im = Image.new('RGB', (W, H), bg)
    d = ImageDraw.Draw(im)
    # 装饰：右下角大圆 + 细线网格
    d.ellipse((W - 460, H - 420, W + 240, H + 280), fill=dark)
    for x in range(0, W, 60):
        d.line((x, 0, x, H), fill=tuple(min(255, c + 8) for c in bg))
    f_lab = ImageFont.truetype(FONT, 34)
    f_tit = ImageFont.truetype(FONT, 74)
    f_foot = ImageFont.truetype(FONT, 30)
    f_city = ImageFont.truetype(FONT, 40)
    # 标签
    lab = label.replace('⚠ ', '')
    lw = d.textlength(lab, font=f_lab)
    d.rounded_rectangle((90, 100, 90 + lw + 48, 160), 30, fill=(247, 246, 239))
    d.text((114, 110), lab, font=f_lab, fill=dark)
    d.text((90 + lw + 80, 110), f'{city} · {date}', font=f_lab, fill=(240, 236, 220))
    # 标题
    lines = wrap(d, title, f_tit, W - 200)[:4]
    y = 260
    for ln in lines:
        d.text((90, y), ln, font=f_tit, fill='white'); y += 104
    # 底部
    d.line((90, H - 170, W - 90, H - 170), fill=(240, 236, 220), width=2)
    d.text((90, H - 140), f'来源：{source}', font=f_foot, fill=(240, 236, 220))
    brand = '邻里圈 · fongbee.com'
    d.text((W - 90 - d.textlength(brand, font=f_city), H - 146), brand, font=f_city, fill='white')
    im.save(out, quality=88)

if __name__ == '__main__':
    main(*sys.argv[1:])
