// 贺卡的节日、背景、推荐祝福语和字体。加节日或改祝福语只改这里。
// bg：[图片名, 说明, 文字颜色, 文字后面垫多深（可以不写）]；文字颜色 w=白 g=金 r=红 d=深色。图片在 modules/card/bg/；小图按顺序拼在“节日-all.webp”里，加了背景要跑 tools/card_thumbs.py
// say：[中文大字, 英文, 祝福语, 适合谁]
export const FESTIVALS = [
  { k: 'ny', n: '元旦', zh: 'song', en: 'playfair', bg: [['ny1', '湖边烟花', 'g'], ['ny2', '金色彩纸', 'g'], ['ny3', '雪山日出', 'w'], ['ny4', '水彩烟花', 'd'], ['ny5', '金线烟花', 'g'], ['ny6', '动物看烟花', 'w', 0.68], ['ny7', '剪纸日出', 'r'], ['ny8', '举杯庆祝', 'd'], ['ny9', '红日飞鹤', 'r'], ['ny10', '国画雪松', 'd']], say: [
    ['新年快乐', 'Happy New Year', '愿新的一年，平安健康，万事顺心。', '通用'],
    ['元旦快乐', 'Happy New Year', '旧岁平安，新年可期。谢谢你一路相伴。', '朋友'],
    ['岁岁平安', 'Best Wishes for the New Year', '愿家人安康，朋友常在，日子越过越好。', '家人'],
    ['新年新开始', 'Cheers to a New Beginning', '愿你所求皆如愿，所行皆坦途。', '朋友'],
    ['福寿康宁', 'Health and Happiness', '祝您新年身体硬朗，吃得香，睡得好。', '长辈'],
    ['新年好邻居', 'Happy New Year, Neighbor', '去年多谢照应，今年还做好邻居！', '邻居'],
    ['开门大吉', 'A Prosperous New Year', '感谢您一年来的支持，祝您新年生意兴旺。', '客户'],
    ['学业进步', 'Shine in the New Year', '新的一年，长高一点，开心多一点！', '孩子'],
    ['天天开心', 'Happy Every Day', '少加班，多睡觉，钱包鼓，体重不鼓。', '轻松'],
    ['万象更新', 'New Year, New Hope', '愿每个清晨都有盼头，每个夜晚都能安睡。', '通用'],
    ['与你跨年', 'Another Year with You', '又一年了，还好身边是你。', '爱人'],
    ['想念你们', 'Missing You This New Year', '隔着大洋，也要第一个跟你们说新年好。', '远方']] },
  { k: 'cny', n: '春节', zh: 'mao', en: 'vibes', bg: [['cny3', '红墙梅花', 'g'], ['cny2', '金桔红包', 'g'], ['cny1', '大红灯笼', 'g'], ['cny4', '剪纸锦鲤', 'g'], ['cny5', '国画梅花', 'r'], ['cny6', '羊年小羊', 'r'], ['cny7', '金线牡丹', 'g'], ['cny8', '年货满满', 'w'], ['cny9', '年夜饭', 'r'], ['cny10', '刺绣凤凰', 'g']], say: [
    ['新春大吉', 'Happy Chinese New Year', '祝您和家人身体健康，阖家幸福，万事如意。', '通用'],
    ['恭贺新禧', 'Happy Lunar New Year', '身在他乡，年味不减。给您拜年了！', '邻居'],
    ['阖家欢乐', 'Happy Chinese New Year', '愿灯火可亲，家人常伴，岁岁常欢愉。', '家人'],
    ['恭喜发财', 'Wishing You Prosperity', '祝新的一年生意兴隆，财源广进，步步高升。', '客户'],
    ['福如东海', 'Blessings and Long Life', '给您拜年！祝您福寿绵长，笑口常开。', '长辈'],
    ['平安是福', 'Peace and Blessings', '不求大富大贵，只愿家里人人平安。', '家人'],
    ['年年有余', 'Abundance Every Year', '愿碗里有肉，兜里有钱，心里有光。', '轻松'],
    ['新年行大运', 'Good Fortune to You', '好事都来找你，烦恼都绕着走。', '朋友'],
    ['快高长大', 'Grow Big and Strong', '祝小朋友健康聪明，红包多多！', '孩子'],
    ['爸妈过年好', 'Happy New Year, Mom & Dad', '今年没能回家，给爸妈磕头拜年了。', '远方'],
    ['花开富贵', 'Blooming with Fortune', '春风送暖，愿您家中喜事连连。', '通用'],
    ['爆竹声中一岁除', 'Spring Is Here', '春风送暖入屠苏。祝您新春安康。', '诗句']] },
  { k: 'yx', n: '元宵', zh: 'mao', en: 'vibes', bg: [['yx1', '河上花灯', 'g'], ['yx2', '一碗汤圆', 'w'], ['yx3', '彩灯圆月', 'g'], ['yx4', '剪纸宫灯', 'g'], ['yx5', '水彩灯笼', 'd'], ['yx6', '卡通汤圆', 'r'], ['yx7', '国画石桥', 'w'], ['yx8', '金线灯笼', 'g'], ['yx9', '玉兔汤圆', 'w'], ['yx10', '油画灯市', 'g', 0.66]], say: [
    ['元宵快乐', 'Happy Lantern Festival', '花好月圆人团圆，愿您一家甜甜蜜蜜。', '通用'],
    ['团团圆圆', 'Happy Lantern Festival', '吃一碗汤圆，愿日子又圆又甜。', '家人'],
    ['花好月圆', 'Happy Lantern Festival', '月圆灯明，愿远方的家人平安喜乐。', '远方'],
    ['灯火可亲', 'Warm Lights, Warm Hearts', '愿每一盏灯下，都有等你回家的人。', '家人'],
    ['甜甜蜜蜜', 'Sweet as Tangyuan', '你是我碗里最甜的那一颗。', '爱人'],
    ['月圆人安', 'Peace Under the Full Moon', '祝您身体安康，儿孙绕膝，福气满满。', '长辈'],
    ['元宵安康', 'Happy Lantern Festival', '煮了汤圆，欢迎来家里尝一碗！', '邻居'],
    ['猜个灯谜', 'Guess the Riddle', '猜对有汤圆，猜错也有汤圆！', '轻松'],
    ['圆圆满满', 'A Full and Happy Year', '年过完了，好运才刚刚开始。', '朋友'],
    ['生意圆满', 'Success and Harmony', '愿合作圆圆满满，事业红红火火。', '客户'],
    ['提灯的孩子', 'Little Lantern, Big Dream', '提着小灯笼，照亮一整年的快乐。', '孩子'],
    ['月上柳梢头', 'Under the Festival Moon', '去年元夜时，花市灯如昼。', '诗句']] },
  { k: 'val', n: '情人节', zh: 'xing', en: 'vibes', bg: [['val1', '粉色玫瑰', 'r'], ['val2', '烛光玫瑰', 'w'], ['val3', '晚霞气球', 'd'], ['val4', '水彩花束', 'r'], ['val5', '剪纸爱心', 'r'], ['val6', '一对小鸟', 'd'], ['val7', '金线玫瑰', 'g'], ['val8', '樱花长椅', 'd'], ['val9', '抱抱小熊', 'r'], ['val10', '月下单车', 'w', 0.68]], say: [
    ['情人节快乐', "Happy Valentine's Day", '有你在的每一天，都值得纪念。', '通用'],
    ['我爱你', 'I Love You', '往后余生，柴米油盐是你，风花雪月也是你。', '爱人'],
    ['一直有你', 'Always and Forever', '谢谢你陪我走过这么多日子，以后也一起走。', '爱人'],
    ['遇见你真好', 'So Glad I Met You', '世界很大，还好我遇见了你。', '告白'],
    ['老伴辛苦了', 'Still in Love with You', '牵了几十年的手，还想再牵几十年。', '老伴'],
    ['余生请多指教', 'Grow Old with Me', '想和你一起，慢慢变老。', '爱人'],
    ['想你了', 'Thinking of You', '隔着时差，也隔不断想你。', '异地'],
    ['我喜欢你', 'You Make Me Smile', '见到你的时候，天气都变好了。', '告白'],
    ['谢谢你爱我', 'Thank You for Loving Me', '谢谢你包容我的坏脾气，也记得我的小习惯。', '爱人'],
    ['今晚我洗碗', "Dinner's on Me", '爱你，从不让你洗碗开始。', '轻松'],
    ['爱自己', 'Love Yourself First', '一个人也要好好吃饭，好好过节。', '自己'],
    ['执子之手', 'Hand in Hand', '愿得一心人，白头不相离。', '诗句']] },
  { k: 'mom', n: '母亲节', zh: 'kai', en: 'dancing', bg: [['mom1', '康乃馨', 'r'], ['mom2', '牡丹花园', 'w'], ['mom3', '粉色花框', 'r'], ['mom4', '水彩康乃馨', 'r'], ['mom5', '剪纸花环', 'd'], ['mom6', '鸭妈妈', 'd'], ['mom7', '窗边插花', 'd'], ['mom8', '刺绣花朵', 'r'], ['mom9', '下午茶', 'w'], ['mom10', '国画兰花', 'd']], say: [
    ['母亲节快乐', "Happy Mother's Day", '妈妈，您辛苦了。愿您永远健康，天天开心。', '妈妈'],
    ['谢谢妈妈', 'Thank You, Mom', '小时候您牵着我，以后换我牵着您。', '妈妈'],
    ['妈妈我爱你', 'Love You, Mom', '隔着再远的路，心里最惦记的还是您。', '远方'],
    ['妈妈最美', 'To My Beautiful Mom', '在我心里，您一直是最好看的那个人。', '妈妈'],
    ['妈妈的味道', "Nothing Beats Mom's Cooking", '走过那么多地方，还是最想吃您做的饭。', '妈妈'],
    ['老婆辛苦了', 'To the Best Mom at Home', '谢谢你把这个家照顾得这么好。', '爱人'],
    ['祝婆婆节日好', "Happy Mother's Day", '谢谢您把我当自己的孩子疼。', '婆婆'],
    ['祝岳母安康', "Happy Mother's Day", '谢谢您养育了这么好的她。', '岳母'],
    ['奶奶节日快乐', "Happy Mother's Day, Grandma", '您的怀抱，是我最暖和的地方。', '奶奶'],
    ['新手妈妈加油', "You're Doing Great, Mama", '你已经做得很好了，记得也抱抱自己。', '朋友'],
    ['祝所有妈妈', 'To All the Moms', '愿每一位妈妈，都有人疼，有人爱。', '通用'],
    ['慈母手中线', 'With Love to Mother', '谁言寸草心，报得三春晖。', '诗句']] },
  { k: 'dw', n: '端午', zh: 'mao', en: 'playfair', bg: [['dw1', '江上龙舟', 'd'], ['dw2', '粽子飘香', 'w'], ['dw3', '竹林清晨', 'd'], ['dw4', '国画龙舟', 'd'], ['dw5', '剪纸龙舟', 'd'], ['dw6', '粽子划船', 'd'], ['dw7', '水彩粽子', 'd'], ['dw8', '粽子宝宝', 'd'], ['dw9', '金线游龙', 'g'], ['dw10', '翠竹小河', 'd']], say: [
    ['端午安康', 'Happy Dragon Boat Festival', '粽叶飘香，愿您和家人平安健康。', '通用'],
    ['粽情端午', 'Happy Dragon Boat Festival', '送上一份粽香，愿日子有滋有味。', '朋友'],
    ['端午快乐', 'Happy Dragon Boat Festival', '愿烦恼随江水远去，好运随龙舟而来。', '通用'],
    ['粽有好运', 'Good Luck Comes Your Way', '咸粽甜粽，都是好粽！', '轻松'],
    ['福气粽来', 'Blessings for You', '祝您身体康健，百病不侵，福气满满。', '长辈'],
    ['粽香传邻里', 'Sharing Zongzi with You', '自家包了粽子，给您送几个尝尝！', '邻居'],
    ['一举高粽', 'Ace Your Exams', '祝考试顺顺利利，金榜题名。', '孩子'],
    ['乘风破浪', 'Row Together, Win Together', '同舟共济，愿合作一路领先。', '客户'],
    ['艾叶飘香', 'Fresh Mugwort, Fresh Start', '门前挂艾草，平安进家门。', '家人'],
    ['想念家乡粽', 'A Taste of Home', '最想吃的，还是家乡那一口粽子。', '远方'],
    ['夏日安康', 'Wishing You a Lovely Summer', '天气热了，记得喝水，照顾好自己。', '朋友'],
    ['五月五日午', 'Dragon Boat Day', '赠我一枝艾。愿您端午安康。', '诗句']] },
  { k: 'dad', n: '父亲节', zh: 'song', en: 'playfair', bg: [['dad1', '湖边清晨', 'w'], ['dad2', '咖啡手表', 'w'], ['dad3', '山路夕阳', 'w'], ['dad4', '水彩帆船', 'd'], ['dad5', '剪纸群山', 'w'], ['dad6', '小熊钓鱼', 'd'], ['dad7', '复古汽车', 'w'], ['dad8', '油画灯塔', 'w'], ['dad9', '工具箱', 'd'], ['dad10', '国画青松', 'd']], say: [
    ['父亲节快乐', "Happy Father's Day", '爸爸，谢谢您一直为这个家遮风挡雨。', '爸爸'],
    ['谢谢爸爸', 'Thank You, Dad', '您话不多，可您做的每一件事我都记得。', '爸爸'],
    ['爸爸辛苦了', 'Best Dad Ever', '愿您身体硬朗，少操心，多享福。', '爸爸'],
    ['爸爸我爱你', 'Love You, Dad', '平时不好意思说，今天一定要说出来。', '爸爸'],
    ['我的超人', 'My Hero', '小时候觉得您什么都会，现在还是这么觉得。', '爸爸'],
    ['老爸少喝点', 'Cheers, Dad', '酒少喝，觉多睡，陪您下棋管够！', '轻松'],
    ['老公辛苦了', 'To the Best Dad at Home', '孩子有你这样的爸爸，是我们的福气。', '爱人'],
    ['祝岳父安康', "Happy Father's Day", '谢谢您放心把女儿交给我。', '岳父'],
    ['爷爷节日快乐', "Happy Father's Day, Grandpa", '最喜欢听您讲从前的故事。', '爷爷'],
    ['新手爸爸加油', 'Welcome to Dadhood', '会换尿布的爸爸，最帅！', '朋友'],
    ['想念爸爸', 'Missing You, Dad', '隔着电话，也听得出您在惦记我。', '远方'],
    ['父爱如山', 'Strong as a Mountain', '您是山，让我一生都有依靠。', '通用']] },
  { k: 'mid', n: '中秋', zh: 'mao', en: 'vibes', bg: [['mid1', '桂花圆月', 'w', 0.72], ['mid2', '月饼清茶', 'w', 0.72], ['mid3', '玉兔花灯', 'g'], ['mid4', '剪纸玉兔', 'g'], ['mid5', '水彩荷塘', 'd'], ['mid6', '小兔月饼', 'w'], ['mid7', '国画明月', 'd'], ['mid8', '金线桂花', 'g'], ['mid9', '玉兔茶点', 'w'], ['mid10', '刺绣月兔', 'g']], say: [
    ['中秋快乐', 'Happy Mid-Autumn Festival', '月圆人圆，愿您阖家团圆，幸福安康。', '通用'],
    ['月圆人安', 'Happy Mid-Autumn Festival', '但愿人长久，千里共婵娟。', '诗句'],
    ['花好月圆', 'Happy Moon Festival', '同一轮明月下，想念远方的你。', '远方'],
    ['阖家团圆', 'Together Under the Moon', '桌上有月饼，身边有家人，就是好日子。', '家人'],
    ['福满中秋', 'Blessings of the Moon', '祝您福寿安康，儿孙满堂，年年团圆。', '长辈'],
    ['邻里共月', 'Same Moon, Same Street', '一条街，一轮月。祝好邻居中秋快乐！', '邻居'],
    ['月饼管够', 'Mooncakes for Everyone', '五仁的归我，蛋黄的归你！', '轻松'],
    ['感恩同行', 'With Thanks This Season', '感谢您的信任与支持，祝中秋团圆美满。', '客户'],
    ['月亮代表我的心', 'The Moon Knows My Heart', '今晚月色很美，你也是。', '爱人'],
    ['小兔子送福', 'A Hop of Good Luck', '愿小朋友像月亮一样，天天亮晶晶。', '孩子'],
    ['举杯邀明月', 'A Toast to the Moon', '朋友不在多，能一起看月亮就好。', '朋友'],
    ['海上生明月', 'Moon Over the Sea', '海上生明月，天涯共此时。', '诗句']] },
  { k: 'hw', n: '万圣节', zh: 'kuai', en: 'xmas', bg: [['hw1', '南瓜灯', 'w'], ['hw2', '月夜小屋', 'w'], ['hw3', '南瓜糖果', 'w'], ['hw4', '剪纸南瓜', 'w'], ['hw5', '水彩小鬼', 'd'], ['hw6', '女巫小猫', 'w'], ['hw7', '南瓜小鬼', 'w'], ['hw8', '月下黑猫', 'd'], ['hw9', '蝙蝠南瓜田', 'w', 0.6], ['hw10', '金线南瓜', 'g']], say: [
    ['万圣节快乐', 'Happy Halloween', '今晚糖果管够，开心也管够！', '通用'],
    ['不给糖就捣蛋', 'Trick or Treat', '小朋友们注意安全，玩得开心！', '孩子'],
    ['南瓜笑了', 'Hey Pumpkin', '愿你像南瓜灯一样，心里亮堂堂。', '朋友'],
    ['糖果在门口', 'Candy at Our Door', '欢迎来我家敲门，糖果给你留好了！', '邻居'],
    ['今晚谁最怪', "Let's Get Spooky", '平时太正经，今天可以怪一点。', '轻松'],
    ['小精灵出动', 'Little Monsters on the Loose', '拉好爸爸妈妈的手，装满小篮子回家。', '孩子'],
    ['不怕不怕', 'No Tricks, Just Treats', '有我在，小鬼都不敢来。', '爱人'],
    ['变装之夜', 'Costume Party Tonight', '今晚，想当谁就当谁！', '朋友'],
    ['甜蜜蜜', 'Stay Sweet', '糖可以少吃，快乐不能少。', '家人'],
    ['好运附体', 'May Luck Haunt You', '愿好运整晚缠着你，赶都赶不走。', '轻松'],
    ['第一次过万圣节', 'Our First Halloween', '来到这里的第一个万圣节，请多关照！', '邻居'],
    ['平安回家', 'Have a Safe Night', '天黑路滑，开车慢一点，孩子多。', '通用']] },
  { k: 'tg', n: '感恩节', zh: 'kai', en: 'dancing', bg: [['tg1', '丰收餐桌', 'w'], ['tg3', '枫叶花框', 'r'], ['tg2', '枫叶大道', 'w'], ['tg4', '水彩花环', 'r'], ['tg5', '剪纸秋山', 'r'], ['tg6', '火鸡松鼠', 'w'], ['tg7', '油画秋湖', 'd'], ['tg8', '南瓜派', 'r'], ['tg9', '农家餐桌', 'r'], ['tg10', '刺绣枫叶', 'r']], say: [
    ['感恩节快乐', 'Happy Thanksgiving', '谢谢生命中遇见的每一个你。', '通用'],
    ['感恩有你', 'Thankful for You', '在异乡能有您这样的好邻居，是我们的福气。', '邻居'],
    ['谢谢你', 'With Gratitude', '愿餐桌丰盛，家人围坐，温暖常在。', '家人'],
    ['谢谢您', 'Thank You for Everything', '谢谢您这些年的照顾，我都记在心里。', '长辈'],
    ['谢谢老师', 'Thank You, Teacher', '谢谢您耐心教导，孩子每天都盼着上学。', '老师'],
    ['感谢信任', 'Thank You for Your Trust', '因为有您的支持，我们才能走到今天。', '客户'],
    ['火鸡吃饱', 'Eat, Drink, Be Thankful', '今天不提减肥，明天再说！', '轻松'],
    ['谢谢老朋友', 'Grateful for Old Friends', '不常联系，但一直都在。', '朋友'],
    ['谢谢你陪着我', 'Grateful for Us', '平平淡淡的日子，因为有你才暖。', '爱人'],
    ['谢谢爸妈', 'Thank You, Mom & Dad', '谢谢你们，让我有勇气走这么远。', '远方'],
    ['谢谢同事', 'Thanks, Team', '一起扛过的忙碌，都值得说声谢谢。', '同事'],
    ['岁月温柔', 'Count Your Blessings', '一粥一饭，一家人，就是最好的福气。', '通用']] },
  { k: 'xmas', n: '圣诞', zh: 'song', en: 'xmas', bg: [['xmas1', '壁炉圣诞树', 'w'], ['xmas2', '雪夜小镇', 'w'], ['xmas3', '红丝绒松枝', 'g'], ['xmas4', '雪枝红鸟', 'r'], ['xmas5', '剪纸雪夜', 'w'], ['xmas6', '雪人驯鹿', 'r'], ['xmas7', '金线松枝', 'g'], ['xmas8', '姜饼屋', 'w'], ['xmas9', '复古红车', 'd'], ['xmas10', '油画教堂', 'w']], say: [
    ['圣诞快乐', 'Merry Christmas', '愿温暖和好运，陪你度过这个冬天。', '通用'],
    ['平安喜乐', 'Peace, Love & Joy', '平安夜里，愿你和家人平平安安，岁岁常欢。', '家人'],
    ['圣诞快乐', 'Merry Christmas & Happy New Year', '谢谢邻居们这一年的照应，祝大家节日快乐！', '邻居'],
    ['温馨圣诞', 'Warmest Wishes', '雪花飘落，炉火正暖，愿你被爱包围。', '朋友'],
    ['平安夜安', 'Silent Night, Peaceful Night', '愿今夜好梦，醒来有礼物，也有人爱。', '爱人'],
    ['圣诞老人来了', 'Santa Is Coming to Town', '听话的小朋友，今晚记得挂好袜子！', '孩子'],
    ['冬日安康', 'Health and Warmth', '天冷路滑，您多穿点，出门慢慢走。', '长辈'],
    ['感谢一路同行', "Season's Greetings", '感谢您一年的支持，祝节日愉快，来年更好。', '客户'],
    ['礼物在路上', 'Your Gift Is on Its Way', '礼物可能会迟到，祝福一定准时。', '轻松'],
    ['第一个雪季', 'Our First White Christmas', '第一次在这里看雪过圣诞，真好。', '远方'],
    ['最好的礼物', 'You Are My Best Gift', '圣诞树下最好的礼物，是你。', '爱人'],
    ['谢谢大家', 'Happy Holidays, Team', '忙了一年，放下工作，好好休息！', '同事']] },
  { k: 'bd', n: '生日', zh: 'kuai', en: 'pacifico', bg: [['bd1', '草莓蛋糕', 'w'], ['bd2', '彩色气球', 'r'], ['bd3', '金色气球', 'g'], ['bd4', '水彩蛋糕', 'r'], ['bd5', '剪纸气球', 'd'], ['bd6', '动物派对', 'r'], ['bd7', '纸杯蛋糕', 'd'], ['bd8', '国画仙鹤', 'r'], ['bd9', '金线寿桃', 'g'], ['bd10', '热气球', 'd']], say: [
    ['生日快乐', 'Happy Birthday', '愿你眼里有光，心里有爱，年年有今日。', '朋友'],
    ['福寿安康', 'Happy Birthday', '祝您福如东海，寿比南山，笑口常开。', '长辈'],
    ['又长大一岁', 'Make a Wish', '祝小寿星健康快乐，天天有惊喜！', '孩子'],
    ['生日快乐', 'Happy Birthday, My Love', '愿以后每一年的蜡烛，都是我陪你吹。', '爱人'],
    ['永远十八岁', 'Forever Young', '年龄只是数字，蛋糕才是正经事！', '轻松'],
    ['妈妈生日快乐', 'Happy Birthday, Mom', '谢谢您把我带到这个世界，今天您最大。', '妈妈'],
    ['爸爸生日快乐', 'Happy Birthday, Dad', '愿您身体健康，天天有好心情。', '爸爸'],
    ['松鹤延年', 'Long Life and Happiness', '恭祝寿辰，愿您精神矍铄，福寿双全。', '长辈'],
    ['满月快乐', 'Welcome, Little One', '欢迎小宝贝！愿你平安健康地长大。', '宝宝'],
    ['宝宝一岁啦', 'One Year of Joy', '谢谢你来到我们家，生日快乐！', '宝宝'],
    ['愿你如愿', 'May Your Wishes Come True', '许的愿望，今年都会实现。', '朋友'],
    ['生日快乐', 'Happy Birthday, Neighbor', '祝好邻居生日快乐，蛋糕记得留一块！', '邻居']] },
];
// ---------- 哪些节日现在显示 ----------
// 提前 20 天出现，过完节的第二天还在，再过一天就收起来；春节留到元宵节。生日全年都有。
const EARLY = 20, LATE = { cny: 14 };
// 农历节日换算成公历，写成 月*100+日，从 2027 年排到 2040 年（查表得来；别用浏览器自带的农历，2027 年春节它会算错一天）
const LUNAR = {
  cny: [206, 126, 213, 203, 123, 211, 131, 219, 208, 128, 215, 204, 124, 212],
  yx: [220, 209, 227, 217, 206, 225, 214, 305, 222, 211, 301, 218, 207, 226],
  dw: [609, 528, 616, 605, 624, 612, 601, 620, 610, 530, 618, 607, 527, 614],
  mid: [915, 1003, 922, 912, 1001, 919, 908, 927, 916, 1004, 924, 913, 1002, 920],
};
const nth = (y, m, wd, n) => 1 + ((wd - new Date(y, m - 1, 1).getDay() + 7) % 7) + (n - 1) * 7; // 某月第 n 个星期几是几号
function daysOf(k, y) { // 这一年是哪几天：[月, 日]
  if (LUNAR[k]) { const v = LUNAR[k][y - 2027]; return v ? [[Math.floor(v / 100), v % 100]] : []; }
  return { ny: [[1, 1]], val: [[2, 14]], hw: [[10, 31]], xmas: [[12, 25]], mom: [[5, nth(y, 5, 0, 2)]], dad: [[6, nth(y, 6, 0, 3)]], tg: [[10, nth(y, 10, 1, 2)], [11, nth(y, 11, 4, 4)]] }[k] || []; // 感恩节：加拿大十月、美国十一月
}
// 最近的一次：{ day 节日, from 开始显示, to 最后一天 }
export function windowOf(k, now = new Date()) {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()), all = [];
  for (const y of [today.getFullYear(), today.getFullYear() + 1]) for (const [m, d] of daysOf(k, y)) all.push({ day: new Date(y, m - 1, d), from: new Date(y, m - 1, d - EARLY), to: new Date(y, m - 1, d + (LATE[k] ?? 1)) });
  return all.find((w) => w.to >= today) || null;
}
// 现在该显示的节日，离得近的排前面，生日放最后
export function openFestivals(now = new Date()) {
  const list = FESTIVALS.filter((f) => f.k !== 'bd').map((f) => [f, windowOf(f.k, now)]).filter(([, w]) => w && w.from <= now).sort((a, b) => a[1].day - b[1].day).map(([f]) => f);
  return [...list, FESTIVALS.find((f) => f.k === 'bd')];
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
