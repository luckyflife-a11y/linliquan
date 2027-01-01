// 贺卡的节日、背景、推荐祝福语和字体。加节日或改祝福语只改这里。
// bg：[图片名, 说明, 文字颜色, 文字后面垫多深（可以不写）]；文字颜色 w=白 g=金 r=红 d=深色。图片在 modules/card/bg/（名字-s 是小图）
// say：[中文大字, 英文, 祝福语]
export const FESTIVALS = [
  { k: 'ny', n: '元旦', zh: 'song', en: 'playfair', bg: [['ny1', '湖边烟花', 'g'], ['ny2', '金色彩纸', 'g'], ['ny3', '雪山日出', 'w']], say: [
    ['新年快乐', 'Happy New Year', '愿新的一年，平安健康，万事顺心。'], ['元旦快乐', 'Happy New Year', '旧岁平安，新年可期。谢谢你一路相伴。'], ['岁岁平安', 'Best Wishes for the New Year', '愿家人安康，朋友常在，日子越过越好。'], ['新年新开始', 'Cheers to a New Beginning', '愿你所求皆如愿，所行皆坦途。']] },
  { k: 'cny', n: '春节', zh: 'mao', en: 'vibes', bg: [['cny3', '红墙梅花', 'g'], ['cny2', '金桔红包', 'g'], ['cny1', '大红灯笼', 'g']], say: [
    ['新春大吉', 'Happy Chinese New Year', '祝您和家人身体健康，阖家幸福，万事如意。'], ['恭贺新禧', 'Happy Lunar New Year', '身在他乡，年味不减。给您拜年了！'], ['阖家欢乐', 'Happy Chinese New Year', '愿灯火可亲，家人常伴，岁岁常欢愉。'], ['恭喜发财', 'Wishing You Prosperity', '祝新的一年生意兴隆，财源广进，步步高升。']] },
  { k: 'yx', n: '元宵', zh: 'mao', en: 'vibes', bg: [['yx1', '河上花灯', 'g'], ['yx2', '一碗汤圆', 'w'], ['yx3', '彩灯圆月', 'g']], say: [
    ['元宵快乐', 'Happy Lantern Festival', '花好月圆人团圆，愿您一家甜甜蜜蜜。'], ['团团圆圆', 'Happy Lantern Festival', '吃一碗汤圆，愿日子又圆又甜。'], ['花好月圆', 'Happy Lantern Festival', '月圆灯明，愿远方的家人平安喜乐。']] },
  { k: 'val', n: '情人节', zh: 'xing', en: 'vibes', bg: [['val1', '粉色玫瑰', 'r'], ['val2', '烛光玫瑰', 'w'], ['val3', '晚霞气球', 'd']], say: [
    ['情人节快乐', "Happy Valentine's Day", '有你在的每一天，都值得纪念。'], ['我爱你', 'I Love You', '往后余生，柴米油盐是你，风花雪月也是你。'], ['一直有你', 'Always and Forever', '谢谢你陪我走过这么多日子，以后也一起走。']] },
  { k: 'mom', n: '母亲节', zh: 'kai', en: 'dancing', bg: [['mom1', '康乃馨', 'r'], ['mom2', '牡丹花园', 'w'], ['mom3', '粉色花框', 'r']], say: [
    ['母亲节快乐', "Happy Mother's Day", '妈妈，您辛苦了。愿您永远健康，天天开心。'], ['谢谢妈妈', 'Thank You, Mom', '小时候您牵着我，以后换我牵着您。'], ['妈妈我爱你', 'Love You, Mom', '隔着再远的路，心里最惦记的还是您。']] },
  { k: 'dw', n: '端午', zh: 'mao', en: 'playfair', bg: [['dw1', '江上龙舟', 'd'], ['dw2', '粽子飘香', 'w'], ['dw3', '竹林清晨', 'd']], say: [
    ['端午安康', 'Happy Dragon Boat Festival', '粽叶飘香，愿您和家人平安健康。'], ['粽情端午', 'Happy Dragon Boat Festival', '送上一份粽香，愿日子有滋有味。'], ['端午快乐', 'Happy Dragon Boat Festival', '愿烦恼随江水远去，好运随龙舟而来。']] },
  { k: 'dad', n: '父亲节', zh: 'song', en: 'playfair', bg: [['dad1', '湖边清晨', 'w'], ['dad2', '咖啡手表', 'w'], ['dad3', '山路夕阳', 'w']], say: [
    ['父亲节快乐', "Happy Father's Day", '爸爸，谢谢您一直为这个家遮风挡雨。'], ['谢谢爸爸', 'Thank You, Dad', '您话不多，可您做的每一件事我都记得。'], ['爸爸辛苦了', 'Best Dad Ever', '愿您身体硬朗，少操心，多享福。']] },
  { k: 'mid', n: '中秋', zh: 'mao', en: 'vibes', bg: [['mid1', '桂花圆月', 'w', 0.72], ['mid2', '月饼清茶', 'w', 0.72], ['mid3', '玉兔花灯', 'g']], say: [
    ['中秋快乐', 'Happy Mid-Autumn Festival', '月圆人圆，愿您阖家团圆，幸福安康。'], ['月圆人安', 'Happy Mid-Autumn Festival', '但愿人长久，千里共婵娟。'], ['花好月圆', 'Happy Moon Festival', '同一轮明月下，想念远方的你。']] },
  { k: 'hw', n: '万圣节', zh: 'kuai', en: 'xmas', bg: [['hw1', '南瓜灯', 'w'], ['hw2', '月夜小屋', 'w'], ['hw3', '南瓜糖果', 'w']], say: [
    ['万圣节快乐', 'Happy Halloween', '今晚糖果管够，开心也管够！'], ['不给糖就捣蛋', 'Trick or Treat', '小朋友们注意安全，玩得开心！']] },
  { k: 'tg', n: '感恩节', zh: 'kai', en: 'dancing', bg: [['tg1', '丰收餐桌', 'w'], ['tg3', '枫叶花框', 'r'], ['tg2', '枫叶大道', 'w']], say: [
    ['感恩节快乐', 'Happy Thanksgiving', '谢谢生命中遇见的每一个你。'], ['感恩有你', 'Thankful for You', '在异乡能有您这样的好邻居，是我们的福气。'], ['谢谢你', 'With Gratitude', '愿餐桌丰盛，家人围坐，温暖常在。']] },
  { k: 'xmas', n: '圣诞', zh: 'song', en: 'xmas', bg: [['xmas1', '壁炉圣诞树', 'w'], ['xmas2', '雪夜小镇', 'w'], ['xmas3', '红丝绒松枝', 'g']], say: [
    ['圣诞快乐', 'Merry Christmas', '愿温暖和好运，陪你度过这个冬天。'], ['平安喜乐', 'Peace, Love & Joy', '平安夜里，愿你和家人平平安安，岁岁常欢。'], ['圣诞快乐', 'Merry Christmas & Happy New Year', '谢谢邻居们这一年的照应，祝大家节日快乐！'], ['温馨圣诞', 'Warmest Wishes', '雪花飘落，炉火正暖，愿你被爱包围。']] },
  { k: 'bd', n: '生日', zh: 'kuai', en: 'pacifico', bg: [['bd1', '草莓蛋糕', 'w'], ['bd2', '彩色气球', 'r'], ['bd3', '金色气球', 'g']], say: [
    ['生日快乐', 'Happy Birthday', '愿你眼里有光，心里有爱，年年有今日。'], ['福寿安康', 'Happy Birthday', '祝您福如东海，寿比南山，笑口常开。'], ['又长大一岁', 'Make a Wish', '祝小寿星健康快乐，天天有惊喜！']] },
];
// 每年大约在几月几日（农历节日取中间的日子），只用来决定先打开哪一个节日
const DAYS = { ny: [1, 1], cny: [2, 6], val: [2, 14], yx: [2, 20], mom: [5, 10], dw: [6, 12], dad: [6, 20], mid: [9, 22], tg: [10, 12], hw: [10, 31], xmas: [12, 25] };
export function nextFestival(now = new Date()) { // 过后 3 天内还算这个节日
  const y = now.getFullYear(), t = now.getTime() - 3 * 864e5;
  return Object.entries(DAYS).map(([k, [m, d]]) => { let x = new Date(y, m - 1, d, 23).getTime(); if (x < t) x = new Date(y + 1, m - 1, d, 23).getTime(); return [x, k]; }).sort((a, b) => a[0] - b[0])[0][1];
}
// 字体都来自 Google Fonts，可以免费商用。trad=繁体字齐全
export const ZH_FONTS = [
  { k: 'mao', n: '毛笔', f: 'Ma Shan Zheng', w: 400 }, { k: 'xing', n: '行书', f: 'Zhi Mang Xing', w: 400 }, { k: 'cao', n: '草书', f: 'Liu Jian Mao Cao', w: 400 },
  { k: 'kai', n: '楷体', f: 'LXGW WenKai TC', w: 700, trad: true }, { k: 'song', n: '宋体', f: 'Noto Serif SC', w: 900, t: 'Noto Serif TC', trad: true }, { k: 'hei', n: '黑体', f: 'Noto Sans SC', w: 900, t: 'Noto Sans TC', trad: true },
  { k: 'kuai', n: '卡通', f: 'ZCOOL KuaiLe', w: 400 }, { k: 'wen', n: '文艺', f: 'ZCOOL XiaoWei', w: 400 }, { k: 'shou', n: '手写', f: 'Long Cang', w: 400 },
];
export const EN_FONTS = [
  { k: 'vibes', n: 'Elegant', f: 'Great Vibes', w: 400, s: 1.2 }, { k: 'dancing', n: 'Handwriting', f: 'Dancing Script', w: 700, s: 1.05 }, { k: 'playfair', n: 'Classic', f: 'Playfair Display', w: 600, s: 0.9 },
  { k: 'xmas', n: 'Christmas', f: 'Mountains of Christmas', w: 700, s: 1.05 }, { k: 'pacifico', n: 'Round', f: 'Pacifico', w: 400, s: 0.9 }, { k: 'cinzel', n: 'Formal', f: 'Cinzel', w: 600, s: 0.85 }, { k: 'mont', n: 'Modern', f: 'Montserrat', w: 600, s: 0.8 },
];
export const COLORS = { w: ['白色', '#FFFFFF'], g: ['金色', '#FFDD94'], r: ['红色', '#A3182A'], d: ['深色', '#17352A'] };
