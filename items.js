// Ladezeiten (ms seit Seitenstart) für die Export-Info (Einstellungen → Werkzeuge). Nur beobachten, ändert nichts.
const _ladeMarken = {};
function _ladeMarke(name) { try { if (!(name in _ladeMarken)) _ladeMarken[name] = Math.round(performance.now()); } catch (e) {} }
_ladeMarke('items.js gestartet');
// ── Ladereihenfolge-Guard (SPLIT-04): persistence.js → bridge.js müssen VOR items.js geladen sein (docs/LOAD-ORDER.md). Fehlt ein Modul, bricht items.js hier sichtbar ab statt später still in einer Tab-Funktion. Bewusst ohne Abhängigkeit zu den geprüften Modulen.
(function () {
  const required = [['idbGet', 'persistence.js'], ['bcSend', 'bridge.js'], ['onBridgeMessage', 'bridge.js']];
  const missing = required.filter(function (e) { return typeof window[e[0]] !== 'function'; }).map(function (e) { return e[1]; }).filter(function (f, i, a) { return a.indexOf(f) === i; });
  if (!missing.length) return;
  const msg = 'FATAL: ' + missing.join(', ') + ' wurde nicht vor items.js geladen – Ladereihenfolge in index.html prüfen (siehe docs/LOAD-ORDER.md)';
  try {
    const box = document.createElement('div');
    box.id = 'loadOrderFatal';
    box.textContent = msg;
    box.style.cssText = 'position:fixed;top:0;left:0;right:0;z-index:99999;padding:16px 20px;background:#3b0a0a;color:#ffb4b4;font:14px/1.5 monospace;border-bottom:2px solid #f66;white-space:pre-wrap';
    (document.body || document.documentElement).appendChild(box);
  } catch (e) {}
  console.error('[BCK-Popup] ' + msg);
  throw new Error(msg);
})();

// ── Gedrosselte Speicher-/Render-Aufrufe (nutzen _debounce aus persistence.js) ──
const _debouncedSaveCurseDB      = _debounce(function() { _saveCurseDB(); }, 1200);
const _debouncedRenderCurseTab   = _debounce(function() { if (_activeTab === 'curse') renderCurseTab(); }, 220);   // _activeTab: erst beim Feuern prüfen – der Tab kann inzwischen verlassen (und geleert) sein
const _debouncedRenderOutfitList = _debounce(function() { renderOutfitList(); }, 160);
const _debouncedRenderProfileList= _debounce(function() { if (_activeTab === 'outfit') renderProfileList(); }, 160);
// Beim Aufnehmen vieler Bilder wurde der ganze Tab pro Bild neu gezeichnet
// (gemessen ~93 ms bei 400 Outfits). Einmal am Ende genuegt.
const _debouncedRenderOutfitScanTab = _debounce(function() { if (_activeTab === 'outfit-scan') renderOutfitScanTab(); }, 250);
const _debouncedRenderMbsWheelTab   = _debounce(function() { if (_activeTab === 'lscg-wheel') _renderMbsWheelTab(); }, 250);
function _debouncedRenderGroups(val) {
  clearTimeout(_debouncedRenderGroups._t);
  _debouncedRenderGroups._t = setTimeout(() => renderGroups(val), 160);
}

// Echo's Clothing Extension – Chinesisch → Englisch Lookup
// Quelle: Echo_Extension_CN_Items.docx
const ECHO_CN_NAMES = {
  '大衣': 'Overcoat',
  '插兜雨衣': 'Pocket Raincoat',
  '白大褂': 'White Lab Coat',
  '白布': 'White Sheet',
  '系腰外套小': 'Tied Waist Jacket (S)',
  '系腰外套大': 'Tied Waist Jacket (L)',
  '西装露肩': 'Off-Shoulder Suit',
  '小西装T': 'Cropped Suit T',
  '小西装S': 'Cropped Suit S',
  '敞夹克': 'Open Jacket',
  '假领子': 'Detachable Collar',
  '一块布': 'Simple Cloth',
  '圣诞25': 'Christmas Dress \'25',
  '黑白泳装': 'B&W Swimsuit',
  '奶牛': 'Cow Outfit',
  '披肩': 'Shawl',
  '斜肩上衣': 'Off-Shoulder Top',
  '时韵S': 'Shiyun Set S',
  '时韵B': 'Shiyun Set B',
  '露胸短袖': 'Open Chest Tee',
  '洋装': 'Western Dress',
  '白色礼服': 'White Formal Dress',
  '绛云墨韵旗袍裙': 'Crimson Cloud Ink Qipao',
  '花园连衣裙': 'Garden Dress',
  '花边连衣裙': 'Lace Dress',
  '蕾丝文胸睡裙': 'Lace Bra Nightgown',
  '运动套装top': 'Sports Outfit Top',
  '连体衣': 'Jumpsuit/Bodysuit',
  '连衣裙': 'Simple Dress',
  '透明兔女郎': 'Transparent Bunny Suit',
  '锦云绣雪旗袍': 'Brocade Snow Qipao',
  '长旗袍': 'Long Qipao',
  '露胸胶衣': 'Open Chest Latex',
  '女仆围裙': 'Maid Apron',
  '女仆围裙2': 'Maid Apron 2',
  '女仆装': 'Maid Outfit',
  '女仆装2': 'Maid Outfit 2',
  '女仆装3': 'Maid Outfit 3',
  '女仆装4': 'Maid Outfit 4',
  '长裙': 'Long Skirt',
  '羽毛内衣': 'Feather Lingerie',
  '乳贴1': 'Nipple Pasties 1',
  '乳贴2': 'Nipple Pasties 2',
  '创口贴': 'Bandage/Plaster',
  '皮革兔女郎镂空内衣': 'Leather Hollow Bunny Bra',
  '绷带全身': 'Full Body Bandage',
  '塑身衣1': 'Shapewear 1',
  '女仆胸罩': 'Maid Bra',
  '乳胶衣': 'Latex Bodysuit',
  '马油袜': 'Horse Oil Stockings Top',
  '乳胶紧身衣': 'Latex Catsuit 2',
  '束腰': 'Waist Cincher',
  '两侧镂空瑜伽裤': 'Side Cut-Out Yoga Pants',
  '半开百褶裙': 'Half-Open Pleated Skirt',
  '牛仔裤': 'Jeans',
  '皮革中空短裙': 'Leather Hollow Miniskirt',
  '裙': 'Skirt',
  '裙子': 'Skirt 2',
  '裙子2': 'Skirt 3',
  '运动套装bottom': 'Sports Outfit Bottom',
  '运动套装skirt': 'Sports Outfit Skirt',
  '迷你裤': 'Mini Shorts',
  '铅笔裙2': 'Pencil Skirt 2',
  '黑曜蝶翼裙': 'Obsidian Butterfly Skirt',
  '塑身衣2': 'Shapewear 2',
  '瑜伽裤': 'Yoga Pants',
  '蕾丝裤': 'Lace Pants',
  '裤子1': 'Pants 1',
  '马油袜下': 'Horse Oil Stockings Bottom',
  '丝袜': 'Silk Stockings',
  '猫袜': 'Cat Stockings',
  '珍珠带': 'Pearl Strap',
  '淫纹': 'Lewd Tattoo/Mark',
  '丝袜2': 'Silk Stockings 2',
  '丝袜3': 'Silk Stockings 3',
  '条纹袜': 'Striped Socks',
  '条纹袜2': 'Striped Socks 2',
  '网袜': 'Fishnet Socks',
  '荷叶边袜': 'Ruffle Socks',
  '袜套': 'Leg Warmers',
  '踩脚袜': 'Stirrup Socks',
  '露趾袜': 'Open-Toe Socks',
  '绷带': 'Bandage Wrap',
  '脚趾甲': 'Toenails',
  '脚趾戒指': 'Toe Ring',
  '兽蹄鞋': 'Beast Hoof Shoes',
  '凉鞋': 'Sandals',
  '洞洞鞋': 'Croc-style Shoes',
  '厚拖': 'Platform Slippers',
  '拖鞋': 'Slippers',
  '灰姑娘': 'Cinderella Heels',
  '玛丽珍皮鞋': 'Mary Jane Shoes',
  '绑带鞋': 'Lace-Up Shoes',
  '鱼嘴高跟鞋': 'Peep-Toe Heels',
  '拉链皮靴': 'Zipper Leather Boots',
  'NPC气泡': 'NPC Speech Bubble',
  '桂冠': 'Laurel Crown',
  '羽翼头饰': 'Wing Headpiece',
  '女巫帽子': 'Witch Hat 2',
  '冕旒': 'Emperor Crown',
  '狐狸面具': 'Fox Mask (Hat)',
  '帽子2': 'Hat 2',
  '斗笠1': 'Bamboo Hat 1',
  '斗笠2': 'Bamboo Hat 2',
  '医用眼罩左': 'Medical Eyepatch Left',
  '医用眼罩右': 'Medical Eyepatch Right',
  '单边眼镜左': 'Monocle Left',
  '单边眼镜右': 'Monocle Right',
  '眼镜卡': 'Glasses Clip',
  '爱心眼镜': 'Heart Glasses',
  '下半框眼镜': 'Half-Rim Glasses',
  '色散墨镜': 'Chromatic Sunglasses',
  '墨镜A': 'Sunglasses A',
  '羽翼眼罩': 'Wing Eye Mask',
  'X眼罩': 'X Eye Mask',
  '乳胶眼罩': 'Latex Eye Mask',
  '乳胶眼罩2': 'Latex Eye Mask 2',
  '乳胶口罩': 'Latex Face Mask',
  '时尚口罩': 'Fashion Face Mask',
  '嘴笼': 'Muzzle',
  '运动套装ha': 'Sports Outfit Headband',
  '茉莉花钿1': 'Jasmine Forehead Jewel 1',
  '茉莉花钿2': 'Jasmine Forehead Jewel 2',
  '发卡1': 'Hair Clip 1',
  '发卡2': 'Hair Clip 2',
  'X发卡': 'X Hair Clip',
  '心型发卡': 'Heart Hair Clip',
  '星星发卡': 'Star Hair Clip',
  '星星发卡2': 'Star Hair Clip 2',
  '月亮发饰': 'Moon Hair Ornament',
  '蝴蝶': 'Butterfly Hair Acc.',
  '蝴蝶2': 'Butterfly Hair Acc. 2',
  '蝙蝠翼发卡': 'Bat Wing Hair Clip',
  '天线': 'Antenna',
  '眉心坠': 'Brow Pendant',
  '蝴蝶结头饰小': 'Small Bow Headpiece',
  '蝴蝶结头饰大': 'Large Bow Headpiece',
  '铜钱簪': 'Copper Coin Hairpin',
  '树叶发饰': 'Leaf Hair Ornament',
  '金属发卡': 'Metal Hair Clip',
  '耳朵1': 'Ears Style 1',
  '耳朵2': 'Ears Style 2',
  '精灵耳2': 'Elf Ears 2',
  '小马耳2': 'Pony Ears 2',
  '鱼鳍耳朵': 'Fish Fin Ears',
  '耷拉下来的耳朵': 'Droopy Ears',
  '黑猫耳镜像': 'Black Cat Ears (Mirror)',
  '书包': 'School Bag / Restraint',
  '二胡': 'Erhu',
  '把手': 'Handle',
  '肩章': 'Epaulettes',
  '蝴蝶结背饰': 'Bow Back Decoration',
  '蝴蝶结装饰': 'Bow Decoration',
  '踝链A': 'Anklet A',
  '踝链B': 'Anklet B',
  '踝链C': 'Anklet C',
  '项链A': 'Necklace A',
  '围脖': 'Neck Warmer/Snood',
  '女巫小披肩': 'Witch Mini Cape',
  '披肩短': 'Short Cape',
  '披肩长': 'Long Cape',
  '立领披肩': 'Stand-Collar Cape',
  '白色礼服丝巾': 'White Formal Scarf',
  '运动套装nl': 'Sports Outfit Necklace',
  '围裙': 'Apron',
  '拐杖': 'Walking Cane',
  '电吉他': 'Electric Guitar',
  '铃铛C': 'Bell C',
  '枪套': 'Holster',
  'X腿带': 'X Leg Strap',
  '花边腿环': 'Lace Leg Ring',
  '蕾丝边': 'Lace Edge',
  '袜子蝴蝶结': 'Sock Bow',
  '花边大腿环': 'Lace Thigh Ring',
  '身体论文': 'Body Essay',
  '尾巴1': 'Tail Style 1',
  '尾巴2': 'Tail Style 2',
  '尾巴3': 'Tail Style 3',
  '雪豹尾巴': 'Snow Leopard Tail',
  '雪豹尾巴镜像': 'Snow Leopard Tail (Mirror)',
  '鱼尾1': 'Fish Tail 1',
  '鱼尾2': 'Fish Tail 2',
  '蝎子尾巴': 'Scorpion Tail',
  '穿戴式狗尾镜像': 'Wearable Dog Tail (M)',
  '白色穿戴式狼尾镜像': 'White Wolf Tail (M)',
  '穿戴式浅色猫尾镜像': 'Light Cat Tail (M)',
  '穿戴式软小狗尾镜像': 'Soft Puppy Tail (M)',
  '大型穿戴式狼尾镜像': 'Large Wolf Tail (M)',
  '小型穿戴式狼尾镜像': 'Small Wolf Tail (M)',
  '小型穿戴式软猫尾镜像': 'Small Soft Cat Tail (M)',
  '穿戴式浣熊尾镜像': 'Raccoon Tail (M)',
  '穿戴式猫尾镜像': 'Cat Tail (M)',
  '蛇身': 'Snake Body',
  '蜘蛛': 'Spider Body',
  '翅膀1': 'Wings Style 1',
  '翅2': 'Wings Style 2',
  '翅3': 'Wings Style 3',
  '刻度尺': 'Ruler Markings',
  '咬痕': 'Bite Marks',
  '大纹身': 'Large Tattoo',
  '标志纹饰': 'Logo Tattoo',
  '番茄酱': 'Ketchup',
  '花钿': 'Flower Jewel',
  '面部妆容': 'Face Makeup',
  '面部妆容1': 'Face Makeup 2',
  '小丑面妆': 'Clown Face Paint',
  '义肢拘束A': 'Prosthetic Arm Restraint A',
  '全身条带拘束': 'Full Body Strap Restraint',
  '拘束抱枕': 'Restraint Pillow',
  '花边手环': 'Lace Wrist Cuff',
  '举手杆': 'Arm-Raising Bar',
  '乳胶宠物拘束服': 'Latex Pet Restraint Suit',
  '充气式拘束袋': 'Inflatable Restraint Bag',
  '宠物服上': 'Pet Suit Upper',
  '简单绳': 'Simple Rope',
  '鬼手': 'Ghost Hands',
  '义肢拘束L': 'Prosthetic Leg Restraint',
  '电击器': 'Electric Shocker',
  '绳子': 'Rope',
  '分膝杆': 'Knee Spreader Bar',
  '宠物服下': 'Pet Suit Lower',
  '膝上过夜束缚器': 'Above-Knee Overnight Restraint',
  '绷带头部': 'Head Bandage',
  '义肢拘束H': 'Prosthetic Head Restraint',
  '毛毯头部': 'Blanket Hood',
  '麻袋': 'Burlap Sack',
  '乳胶头套': 'Latex Hood 2',
  '狗机仆头套': 'Robot Maid Hood',
  '汉堡头套': 'Hamburger Hood',
  '便携乳泵': 'Portable Breast Pump',
  '胶带全身': 'Full Body Tape',
  '睡袋改': 'Sleeping Bag (Modified)',
  '全包毛毯改': 'Full Wrap Blanket (Mod)',
  '全包毛毯': 'Full Wrap Blanket',
  '可移动玻璃柜': 'Portable Display Case',
  '尿袋': 'Urine Bag',
  '托盘': 'Serving Tray',
  '拘束套装': 'Restraint Suit Set',
  '触手服': 'Tentacle Suit',
  '鞍': 'Saddle',
  '缰绳': 'Reins',
  '南瓜马具口塞': 'Pumpkin Harness Gag',
  '蛋糕卷': 'Swiss Roll Gag',
  '棒棒糖': 'Lollipop',
  '烤鱼': 'Grilled Fish',
  '鸡腿': 'Chicken Leg',
  '煎包': 'Pan-Fried Bun',
  '曲奇': 'Cookie',
  '吐司': 'Toast',
  '蛋挞': 'Egg Tart',
  '月饼': 'Mooncake',
  '大号拉珠': 'Large Anal Beads',
  '肛鞭': 'Anal Whip',
  '哥布哥布': 'Goblin Leash',
  '栓柱': 'Tethering Post',
  '监控机器人': 'Surveillance Robot',
  '玩偶': 'Doll',
  '南瓜盆': 'Pumpkin Bowl',
  '斩标': 'Execution Mark',
  '扛起来的麻袋': 'Carried Burlap Sack',
  '抓住推车': 'Holding Cart',
  '抓住行李箱': 'Holding Suitcase',
  '抓住硬壳行李箱': 'Holding Hard Suitcase',
  '抓住宠物箱': 'Holding Pet Carrier',
  '拉紧的牵绳': 'Taut Leash',
  '拉紧的链子': 'Taut Chain',
  '贴贴': 'Sticker/Patch',
  '宠物箱': 'Pet Carrier Box',
  '猪猪': 'Piggy Device',
  '硬壳行李箱': 'Hard Shell Suitcase',
  '窝瓜': 'Pumpkin/Squash Device',
  '纸箱': 'Cardboard Box',
  '行李箱': 'Suitcase',
  '马车固定': 'Carriage Restraint',
  '马车': 'Carriage/Cart',
  '乳胶带床': 'Latex Strap Bed',
  '垃圾桶': 'Trash Can',
  '床左边': 'Bed Left Side',
  '床右边': 'Bed Right Side',
  '巨型玩偶': 'Giant Doll',
  '开腿展示架': 'Spread-Leg Display Stand',
  '拳击袋': 'Punching Bag',
  '木狗屋': 'Wooden Dog House',
  '架子鼓': 'Drum Kit',
  '树': 'Tree',
  '正坐椅': 'Seiza Chair',
  '正坐椅L': 'Seiza Chair L',
  '独角兽玩偶': 'Unicorn Doll',
  '玻璃罐子': 'Glass Jar',
  '铁架台': 'Iron Frame Stand',
  '单监': 'Single Monitor',
  '奶贩': 'Milk Vendor',
  '后背': 'Back Attachment',
  '隐形药水': 'Invisibility Potion',
  '裸空间': 'Naked Space',
  '调整高度': 'Height Adjustment',
  '被子左边': 'Duvet Left Side',
  '被子右边': 'Duvet Right Side',
  '香肠': 'Sausage',
  '阿巴阿巴': 'Abba Abba (Plush)',
  '折扇': 'Folding Fan',
  '油纸伞': 'Oiled Paper Umbrella',
  '刀': 'Knife/Sword',
  '分层剑': 'Layered Sword',
  '巧克力': 'Chocolate',
  '电蚊拍': 'Electric Mosquito Racket',
  '书': 'Book',
  '奶瓶': 'Baby Bottle',
  '红包': 'Red Envelope',
  '伊偶': 'Yi Doll',
  '武器组合': 'Weapon Combo',
  '杯饮': 'Cup Drink',
  '笔记本电脑': 'Laptop',
  '糖果手杖': 'Candy Cane',
  '汉堡': 'Hamburger',
  '奶茶': 'Bubble Tea',
  '榨汁枪': 'Juice Gun',
  '警棍': 'Police Baton',
  '更多有线跳蛋': 'More Wired Vibrating Eggs',
  '内套': 'Inner Sleeve',
  '乳夹': 'Nipple Clamps 3',
  '铃铛P': 'Bell Piercing',
  '穿环胸牌': 'Piercing Chest Badge',
  '短穿环': 'Short Piercing Bar',
  '贯穿穿刺': 'Through Piercing',
  '人偶': 'Puppet/Mannequin',
  '幽灵人形': 'Ghost Form',
  '生化人体': 'Bionic Body',
  '透明身体': 'Transparent Body',
  '鱼鱼尾': 'Fish Tail Body',
};

function echoTranslate(name) {
  return ECHO_CN_NAMES[name] || null;
}

// ══════════════════════════════════════════════════════
//  STATE
// ══════════════════════════════════════════════════════
let CACHE   = {};
let CURRENT = null;
window._BCCurrent = () => CURRENT; // expose for bot tab

// Asset-Basis fuer Vorschaubild-URLs (vom Loader gesetzt, persistiert)
let BC_ASSET_BASE   = '';
let BC_ASSET_FAMILY = 'Female3DCG';
try { BC_ASSET_BASE   = localStorage.getItem('BC_ASSET_BASE_v1')   || ''; } catch {}
try { BC_ASSET_FAMILY = localStorage.getItem('BC_ASSET_FAMILY_v1') || 'Female3DCG'; } catch {}

let dimMode      = {};
let dimSelected  = {};
let dimSubProps  = {};
let globalPropVals = {};
let colorIsDefault = {};  // i → true wenn "Default" aktiv

// ── Voller Browser-Speicher (localStorage) darf nie still scheitern ───────────────────────────────────────────────────
// Der localStorage fasst nur ~5 MB. Ist er voll, warf setItem – und fast jede Stelle schluckte den Fehler mit catch {}: Einstellungen
// und Favoriten waren nach dem Neuladen weg, ohne dass es jemand merkte. Jetzt meldet das Tool es (höchstens alle 30 s).
let _lsVollGemeldet = 0;
function _lsVollMelden(key, err) {
  console.error('[Speicher] localStorage voll – nicht gespeichert:', key, err);
  if (Date.now() - _lsVollGemeldet < 30000) return;
  _lsVollGemeldet = Date.now();
  if (typeof showStatus === 'function') {
    showStatus('⚠️ Der Browser-Speicher (localStorage) ist voll – "' + key + '" konnte dort nicht gespeichert werden. Favoriten sind trotzdem sicher in der Datenbank; alte Profil-Kopie unter Einstellungen → Gefahrenzone entfernen schafft wieder Platz.', 'error');
  }
}
try {
  if (typeof Storage !== 'undefined' && Storage.prototype && !Storage.prototype.__bcuQuota) {
    const _origSetItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      try { return _origSetItem.call(this, k, v); }
      catch (e) { if (this === window.localStorage) _lsVollMelden(k, e); throw e; }
    };
    Storage.prototype.__bcuQuota = true;
  }
} catch (e) {}

// ── Kleine Nutzerdaten (Favoriten): die Datenbank ist maßgeblich, der localStorage nur ein schneller Spiegel ─────────
// Jede Änderung geht in die IndexedDB (verlässlich, Fehler sind sichtbar) und zusätzlich in den localStorage (darf scheitern).
// Beim Start gilt sofort der localStorage-Stand (synchron, wie bisher); danach kommt die Datenbank: ist dort schon ein Stand
// gespeichert, ersetzt er den Spiegel – Klicks, die vor dem Laden kamen, werden darauf angewendet. Fehlt er noch, wird der
// localStorage-Stand dort angelegt (einmalige Übernahme).
const _kleinStatus = {};
function _kleinLaden(key, satz, nachLaden) {
  const st = _kleinStatus[key] = { satz, start: new Set(satz), geladen: false };
  idbGet(key).then(d => {
    if (Array.isArray(d)) {
      const neu = new Set(d);
      for (const k of st.start) if (!satz.has(k)) neu.delete(k);   // seit dem Start entfernt
      for (const k of satz) if (!st.start.has(k)) neu.add(k);      // seit dem Start hinzugefügt
      satz.clear();
      neu.forEach(k => satz.add(k));
    }
    st.geladen = true;
    _kleinSpeichern(key, satz);
    try { if (nachLaden) nachLaden(); } catch (e) {}
  });
}
function _kleinSpeichern(key, satz) {
  const st = _kleinStatus[key];
  try { localStorage.setItem(key, JSON.stringify([...satz])); } catch (e) {}   // Spiegel: darf scheitern (meldet es dann sichtbar)
  // In die Datenbank erst nach dem Lesen, sonst würde ein alter Spiegel den dort gespeicherten Stand überschreiben (_kleinLaden schreibt danach selbst)
  if (st && !st.geladen) return;
  idbSet(key, [...satz]);
}

let FAVORITES = new Set();
let OUTFIT    = [];

let tightnessOn  = false;
let tightnessVal = 0;

// ── Vibrating state ──────────────────────────────────
let vibratingMode      = 'Off';
let vibratingIntensity = -1;
let vibratingTR        = 0;
let vibratingEffects   = new Set();
let vibratingExtraEffects = [];   // Effekte eines geladenen Items, die kein Knopf abbildet (z. B. "Lock") – bleiben erhalten

// Craft-Objekt eines geladenen Profil-Items: Felder, die die Oberfläche nicht kennt (Color, Lock, MemberNumber …), bleiben erhalten
let craftBasis = null;
// Farben des geladenen Profil-Items, wie sie nach dem Laden im Item Manager standen: was unverändert bleibt, geht im Original zurück
let farbenBasisUi = null;
// Wurde die Option eines einfachen Items (Knebel o. Ä.) aus den Daten erkannt oder angeklickt? Sonst bleibt der gespeicherte Stand.
let directOptionFest = false;

// ── Direct options (BallGag) ─────────────────────────
let classicOptionSel = 0;

// ── Baseline / Punishment ────────────────────────────
let baselinePropVals = {};

// ── Outfit Profiles ──────────────────────────────────
let PROFILES = {};
try { PROFILES = JSON.parse(localStorage.getItem('BC_PROFILES_v11') || '{}'); } catch {}
// IDB-Migration: überschreibt localStorage-Fallback beim Start
// Zusammenfuehren statt ersetzen: das Laden ist asynchron, ein in der
// Zwischenzeit angelegtes Profil darf nicht verlorengehen. Bei gleichem
// Namen gewinnt die IndexedDB – sie ist der Primaerspeicher, der Wert im
// Arbeitsspeicher stammt an dieser Stelle nur aus dem localStorage-Spiegel.
const _profileLadung = idbGet('BC_PROFILES_v12').then(d => {
  const da = !!(d && typeof d === 'object' && Object.keys(d).length);
  if (da) PROFILES = { ...PROFILES, ...d };
  _ladeMarke('Profile geladen');
  return da;   // false = nichts aus der Datenbank (leer oder Lesefehler)
});
// Speichert Profile in IDB (primär) + localStorage (Fallback)
/* -- Gebuendeltes Speichern -----------------------------------------------
   Grosse Bestaende (vor allem die Screenshot-Sammlungen) wurden bisher bei
   JEDEM einzelnen neuen Bild komplett neu geschrieben. Da die Schreibdauer
   mit der Sammlungsgroesse waechst, war ein Scan-Durchlauf quadratisch:
   gemessen 135 ms je Schreibvorgang bei 1000 Bildern, also ueber eine halbe
   Minute allein fuers Speichern bei einem groesseren Stapellauf.

   Hier wird gebuendelt. WICHTIG fuer die Datensicherheit: gebuendelt heisst
   verzoegert, niemals verworfen.
     - Jeder Aufruf verschiebt den Schreibvorgang um hoechstens `ms`.
     - Wird die Seite versteckt oder geschlossen, wird sofort geschrieben.
     - bcSpeichernJetzt() erzwingt das Schreiben von Hand (Export, Backup).
   Damit kann hoechstens die Reihenfolge spaeter sein, nie der Inhalt weg.   */
const _sammelSpeicher = (() => {
  const offen = new Map();          // Name -> { fn, timer }

  function plane(name, fn, ms) {
    const vorhanden = offen.get(name);
    if (vorhanden) clearTimeout(vorhanden.timer);
    const timer = setTimeout(() => { offen.delete(name); _fuehreAus(name, fn); }, ms ?? 700);
    offen.set(name, { fn, timer });
  }

  function _fuehreAus(name, fn) {
    try { fn(); }
    catch (e) { console.error('[Speichern] "' + name + '" fehlgeschlagen:', e); }
  }

  function jetzt(grund) {
    if (!offen.size) return 0;
    const anzahl = offen.size;
    for (const [name, e] of offen) { clearTimeout(e.timer); _fuehreAus(name, e.fn); }
    offen.clear();
    if (grund) console.info('[Speichern] ' + anzahl + ' ausstehende Schreibvorgaenge sofort ausgefuehrt (' + grund + ')');
    return anzahl;
  }

  // Nichts darf beim Schliessen oder Tab-Wechsel offen bleiben
  addEventListener('pagehide', () => jetzt('Seite verlassen'));
  addEventListener('beforeunload', () => jetzt('Seite wird geschlossen'));
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') jetzt('Tab in den Hintergrund');
  });

  return { plane, jetzt, offen: () => offen.size };
})();

/* Von Hand ausloesbar, z.B. vor einem Export. */
function bcSpeichernJetzt() { return _sammelSpeicher.jetzt('von Hand'); }

// ── Speicherplatz-Anzeige (STAB-03) ─────────────────────────────────────
// navigator.storage.estimate liefert Bytes; Anzeige im Tweaks-Panel
// (#storageInfo). Kein toLocaleString, damit die Ausgabe umgebungsunabhaengig
// deterministisch bleibt (Testbarkeit) - Dezimalpunkt wird per replace() zum
// deutschen Komma.
function _speicherFormatBytes(n) {
  n = Number(n) || 0;
  if (n >= 1073741824) return (n / 1073741824).toFixed(2).replace('.', ',') + ' GB';
  return (n / 1048576).toFixed(1).replace('.', ',') + ' MB';
}
function _speicherFormat(usage, quota) {
  usage = Number(usage) || 0;
  quota = Number(quota) || 0;
  if (!quota) return _speicherFormatBytes(usage) + ' belegt (Kontingent unbekannt)';
  const pct = Math.round(usage / quota * 100);
  let txt = _speicherFormatBytes(usage) + ' von ' + _speicherFormatBytes(quota) + ' belegt (' + pct + ' %)';
  if (pct >= 90) txt += ' – Speicher fast voll!';
  return txt;
}
// Guard ist Pflicht: die vm-Sandbox der Tests hat kein `navigator`, und der
// Init-Hook unten feuert beim Laden von items.js in JEDER Testdatei.
async function _speicherZeigeStatus() {
  const el = document.getElementById('storageInfo');
  if (!el) return;
  if (typeof navigator === 'undefined' || !navigator.storage || typeof navigator.storage.estimate !== 'function') {
    el.textContent = 'Speicher-API nicht verfügbar';
    return;
  }
  try {
    const { usage, quota } = await navigator.storage.estimate();
    el.textContent = _speicherFormat(usage, quota);
  } catch (e) {
    console.warn('[Speicher] estimate:', e);
    el.textContent = 'Speicherabfrage fehlgeschlagen';
  }
}
try {
  if (document.readyState !== 'loading') _speicherZeigeStatus();
  else document.addEventListener('DOMContentLoaded', () => setTimeout(_speicherZeigeStatus, 1500));
} catch (e) {}

// ── Screenshot-Store-Anzeige (SPLIT-06) ─────────────────────────────────
// #screenshotStoreInfo (Plan 04-03) zeigt Migrationsstand + aktuelle
// Store-Groesse. Datumsformatierung bewusst ohne locale-abhaengige API,
// damit die Ausgabe umgebungsunabhaengig deterministisch bleibt (Testbarkeit,
// gleiche Konvention wie _speicherFormat).
async function _renderScreenshotStoreInfo() {
  const el = document.getElementById('screenshotStoreInfo');
  if (!el) return;
  try {
    await _screenshotStoreReady();
    const m = await idbGet(SCREENSHOT_MIGRATION_KEY);
    const n = (await idbScreenshotKeys()).length;
    if (m && m.done) {
      const c = m.counts || {};
      el.textContent = 'Migration abgeschlossen ' + new Date(m.ts).toISOString().slice(0, 16).replace('T', ' ') + ' UTC · '
        + m.count + ' Bilder übernommen (Profil ' + (c.profile || 0) + ' · Outfit-Scan ' + (c.lscg || 0) + ' · Wheel ' + (c.wheel || 0) + ') '
        + '· aktuell ' + n + ' Bilder im Store · Alt-Bestände bleiben unverändert erhalten';
    } else {
      el.textContent = 'Migration noch nicht abgeschlossen – wird beim nächsten Start wiederholt · aktuell ' + n + ' Bilder im Store';
    }
  } catch (e) {
    el.textContent = 'Screenshot-Store nicht abfragbar';
  }
}
try {
  if (document.readyState !== 'loading') _renderScreenshotStoreInfo();
  else document.addEventListener('DOMContentLoaded', () => _renderScreenshotStoreInfo());
} catch (e) {}

function _saveProfilesJetzt() {
  const bestand = Object.fromEntries(Object.entries(PROFILES).filter(([, p]) => !p?._temp));
  idbSet('BC_PROFILES_v12', bestand);
  // Spiegel im localStorage als Rueckfallebene. JSON.stringify plus der
  // synchrone Schreibvorgang blockieren den Hauptthread, darum gebuendelt.
  // Nur bei kleinen Bestaenden: der localStorage fasst ~5 MB. Tausende Profile passen nicht hinein – der Spiegel fuellte ihn dann
  // bis zum Rand, und alles andere dort (Favoriten, Einstellungen) liess sich nicht mehr speichern; ausserdem blockierte das
  // Serialisieren von zig MB bei jedem Speichern. Die Datenbank (oben) ist der verlaessliche Speicher.
  if (Object.keys(bestand).length <= 500) {
    try { localStorage.setItem('BC_PROFILES_v11', JSON.stringify(bestand)); } catch(e) {}
  }
}
function _saveProfiles() {
  _sammelSpeicher.plane('profile', _saveProfilesJetzt);
  if (typeof _autoSync === 'function') _autoSync();
  if (typeof _curseNachProfilAenderung === 'function') _curseNachProfilAenderung();
}

// ── Profile Screenshots (base64, per Profil-Name) ─────
// Screenshot-Store (SPLIT-05): die drei Maps bleiben Lese-Cache für alle
// Lesestellen; geschrieben wird nur die Differenz zum zuletzt persistierten
// Stand — ein put/delete je Bild, nie mehr das ganze Objekt. Alt-Blobs werden
// nach der Migration nicht mehr beschrieben und nie gelöscht (Kernwert).
const _screenshotShadow = { profile: new Map(), lscg: new Map(), wheel: new Map() };
function _screenshotShadowMerge(kind, map) {
  const s = _screenshotShadow[kind];
  for (const k of Object.keys(map || {})) s.set(k, map[k]);
}
async function _screenshotFlush(kind, map) {
  const shadow = _screenshotShadow[kind];
  const puts = [];
  const deletes = [];
  for (const k of Object.keys(map)) if (shadow.get(k) !== map[k]) puts.push([k, map[k]]);
  for (const k of shadow.keys()) if (!Object.prototype.hasOwnProperty.call(map, k)) deletes.push(k);
  if (!puts.length && !deletes.length) return true;
  const ok = await idbScreenshotBatch(kind, puts, deletes);
  if (ok) {
    for (const p of puts) shadow.set(p[0], p[1]);
    for (const k of deletes) shadow.delete(k);
  }
  return ok;
}

// ── Bilder während des Ladens ────────────────────────────────────────────────
// Die Bilder (zusammen leicht über 1 GB) werden im Hintergrund in Häppchen gelesen. Damit die Oberfläche trotzdem von Anfang an
// stimmt (Karten mit Bild, Filter "Mit/Ohne Bild", "hat schon ein Bild?"):
//  - _bildKeys[art] = Menge der gespeicherten Schlüssel, solange die Art noch lädt (null = fertig oder unbekannt). _hatBild() fragt
//    zuerst den Speicher, dann diese Menge. Die Schlüssel zu lesen dauert Millisekunden.
//  - Was sichtbar ist, aber noch nicht im Speicher liegt, wird einzeln aus der Datenbank geholt (_bildNachfordern).
//  - _bildFertig[art] = true, wenn ALLE Bilder gelesen sind. Alles, was ein vollständiges Bild-Archiv braucht (Sicherungen,
//    "alle löschen", Serien, die fehlende Bilder erzeugen), wartet darauf bzw. weicht auf _hatBild aus.
const _bildKeys  = { profile: null, lscg: null, wheel: null };
const _bildFertig = { profile: false, lscg: false, wheel: false };
function _verzoegert() { let res; const p = new Promise(r => { res = r; }); p.fertig = res; return p; }
const _bilderGeladen = { profile: _verzoegert(), lscg: _verzoegert(), wheel: _verzoegert() };
function _bildMap(kind) { return kind === 'profile' ? PROFILE_SCREENSHOTS : kind === 'lscg' ? LSCG_SCREENSHOTS : _mbsWheelShots; }
function _hatBild(kind, key) {
  const m = _bildMap(kind);
  if (m && m[key]) return true;
  const ks = _bildKeys[kind];
  return !!(ks && ks.has(key));
}
// Weiß das Tool sicher, welche Bilder es gibt? (Schlüssel bekannt oder alles geladen) – Voraussetzung für "fehlende Bilder erzeugen"
function _bildExistenzSicher(kind) { return _bildFertig[kind] || _bildKeys[kind] != null; }
// Gelöscht, während die Art noch lädt: ein Häppchen, das vor dem Löschen gelesen wurde, darf das Bild nicht wieder einsetzen
const _bildGeloescht = { profile: new Set(), lscg: new Set(), wheel: new Set() };
function _bildKeyWeg(kind, key) {
  if (_bildKeys[kind]) _bildKeys[kind].delete(key);
  if (!_bildFertig[kind]) _bildGeloescht[kind].add(key);
}
// Ein Häppchen oder Einzelbild in den Speicher übernehmen: neu aufgenommene Bilder haben Vorrang (nie ersetzen, nur auffüllen)
function _bilderEinfuegen(kind, teil) {
  const m = _bildMap(kind);
  const weg = _bildGeloescht[kind];
  for (const k of Object.keys(teil)) if (!(k in m) && !weg.has(k)) m[k] = teil[k];
  _screenshotShadowMerge(kind, teil);   // der Schatten kennt den gespeicherten Stand – so wird ein inzwischen gelöschtes Bild beim nächsten Speichern auch aus der Datenbank entfernt
}
// true nur, wenn alle drei Arten vollständig und ohne Fehler gelesen wurden. Stößt das Laden an, falls es noch nicht läuft (sonst käme die
// Antwort nie) – und lässt die Bilder dann im Speicher. Für Sicherungen lieber bilderAusleihen() (gibt sie danach wieder frei).
function bcBilderGeladen() {
  _bilderVoll(null, true);
  return Promise.all([_bilderGeladen.profile, _bilderGeladen.lscg, _bilderGeladen.wheel]).then(r => r.every(Boolean));
}
function _bilderAbwarten(maxMs) {
  return Promise.race([bcBilderGeladen(), new Promise(r => setTimeout(() => r(false), maxMs || 300000))]);
}
// Eine Art laden: erst die Schlüssel (falls noch nicht bekannt), dann die Bilder in Häppchen (jedes sofort in den Speicher).
// onFertig(ok) am Ende.
async function _bilderLaden(kind, onFertig, nachSchluessel) {
  let ok = false;
  try {
    await _screenshotStoreReady();
    const keys = _bildKeys[kind] ? null : await idbScreenshotKeysOf(kind);
    if (keys) {
      _bildKeys[kind] = new Set(keys.filter(k => !_bildGeloescht[kind].has(k)));
      _ladeMarke('Bilder-Schlüssel: ' + kind);
      try { if (nachSchluessel) nachSchluessel(); } catch (e) {}
    }
    const status = {};
    await idbScreenshotGetAll(kind, teil => _bilderEinfuegen(kind, teil), status);
    ok = status.ok === true;
    // Nur bei Erfolg ist der Speicher vollständig – sonst bleibt die Schlüsselmenge als Auskunft ("hat ein Bild") erhalten
    if (ok) { _bildKeys[kind] = null; _bildFertig[kind] = true; _bildGeloescht[kind].clear(); }
  } catch (e) { console.warn('[Bilder] Laden fehlgeschlagen:', kind, e); }
  try { if (onFertig) onFertig(ok); } catch (e) {}
  _bilderGeladen[kind].fertig(ok);
  return ok;
}

// ── Bilder nur bei Bedarf ────────────────────────────────────────────────────
// Beim Start werden nur die Schlüssel gelesen (Millisekunden). Die Bilder selbst kommen
//  - einzeln, wenn sie sichtbar werden (_bildNachfordern) oder eine Funktion genau dieses Bild braucht (_bildHolen),
//  - gesammelt, wenn etwas das GANZE Archiv braucht: Sicherung/Export (bilderAusleihen), Serien und "Alle löschen" (bilderVollLaden).
// Nichts in der Datenbank ändert sich dadurch. Wichtig für jede Stelle im Code: "nicht im Speicher" heißt NICHT "kein Bild" – die Frage
// "gibt es schon ein Bild?" stellt _hatBild(), nie ein Blick in die Map (sonst würde ein vorhandenes Bild überschrieben).
const _BILD_ARTEN = ['profile', 'lscg', 'wheel'];
const _bildVoll = { profile: null, lscg: null, wheel: null };        // Vollladung je Art: null = nicht gestartet, sonst das Versprechen
const _bildNachVoll = { profile: null, lscg: null, wheel: null };    // Rückruf nach der Vollladung (ok)
const _bildFest = { profile: false, lscg: false, wheel: false };     // true = jemand verlässt sich auf das volle Archiv ohne Leihe → nie freigeben
let _bildAusgeliehen = 0;
const _hat = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

function _bildVollLaden(kind) {
  if (!_bildVoll[kind]) _bildVoll[kind] = _bilderLaden(kind, _bildNachVoll[kind], null);
  return _bildVoll[kind];
}
function _bilderVoll(kinds, fest) {
  const arten = (kinds && kinds.length ? kinds : _BILD_ARTEN).filter(k => _BILD_ARTEN.includes(k));
  if (fest) for (const k of arten) _bildFest[k] = true;
  return Promise.all(arten.map(_bildVollLaden)).then(r => r.every(Boolean));
}
// Das ganze Archiv der Arten in den Speicher holen und dort lassen (Serien, "Alle löschen"). true = vollständig und fehlerfrei gelesen.
function bilderVollLaden(kinds) { return _bilderVoll(kinds, true); }
// Das ganze Archiv nur für die Dauer einer Sicherung/eines Exports: { ok, zurueck() }. Nach dem Zurückgeben werden die Bilder, die
// unverändert in der Datenbank stehen, wieder aus dem Speicher genommen (die Datenbank bleibt unberührt).
async function bilderAusleihen(kinds) {
  _bildAusgeliehen++;
  let ok = false;
  try { ok = await _bilderVoll(kinds, false); } catch (e) { ok = false; }
  let zurueck = false;
  return {
    ok,
    zurueck() {
      if (zurueck) return;
      zurueck = true;
      if (--_bildAusgeliehen <= 0) { _bildAusgeliehen = 0; _bilderFreigeben(); }
    },
  };
}
// Gelesene Bilder wieder aus dem Speicher nehmen – NUR die, die genau so in der Datenbank stehen (Schatten gleich Wert). Neu aufgenommene
// oder noch nicht gespeicherte Bilder bleiben. Aus Schatten und Map zugleich, damit der nächste Speichervorgang nichts löscht.
function _bilderFreigeben() {
  if (_bildAusgeliehen > 0) return;
  for (const kind of _BILD_ARTEN) {
    if (_bildFest[kind] || !_bildFertig[kind]) continue;
    const m = _bildMap(kind), schatten = _screenshotShadow[kind];
    if (!m || !schatten) continue;
    const frei = Object.keys(m).filter(k => schatten.get(k) === m[k]);
    for (const k of frei) { delete m[k]; schatten.delete(k); }
    _bildKeys[kind] = new Set(frei);
    _bildGeloescht[kind].clear();
    _bildFertig[kind] = false;
    _bildVoll[kind] = null;
    _bilderGeladen[kind] = _verzoegert();
  }
}
// Beim Start: nur die Schlüssel. Ließen sie sich nicht lesen, wird wie früher alles geladen – sonst wüsste das Tool nie, welche Bilder es gibt.
async function _bildStart(kind, nachSchluessel, nachVoll) {
  _bildNachVoll[kind] = nachVoll || null;
  let ok = false;
  try {
    await _screenshotStoreReady();
    const keys = await idbScreenshotKeysOf(kind);
    if (keys) {
      _bildKeys[kind] = new Set(keys.filter(k => !_bildGeloescht[kind].has(k)));
      _ladeMarke('Bilder-Schlüssel: ' + kind);
      try { if (nachSchluessel) nachSchluessel(); } catch (e) {}
      ok = true;
    }
  } catch (e) { console.warn('[Bilder] Schlüssel lesen fehlgeschlagen:', kind, e); }
  if (!ok) _bildVollLaden(kind);
}
// Bestimmte Bilder einzeln aus der Datenbank in den Speicher holen (nur die, die bekannt, aber noch nicht geladen sind)
async function _bildHolen(kind, keys) {
  const m = _bildMap(kind), ks = _bildKeys[kind];
  const fehlt = (keys || []).filter(k => !_hat(m, k) && ks && ks.has(k));
  if (!fehlt.length) return;
  _bilderEinfuegen(kind, await idbScreenshotGetMany(kind, fehlt));
}
// Für Funktionen, die das GANZE Archiv der Art brauchen (z. B. "Alle löschen", Serien). Ist es schon vollständig geladen: true (sofort, ohne
// zu warten). Sonst ein Versprechen: lädt es und lässt es im Speicher; false = nicht vollständig lesbar → die Funktion bricht ab, ohne etwas
// zu tun. Aufruf:  const v = _bilderVollstaendig(…);  if (v !== true && !(await v)) return;
function _bilderVollstaendig(kinds, wer) {
  const arten = [].concat(kinds);
  if (arten.every(k => _bildFertig[k])) return true;
  showStatus('⏳ ' + wer + ' werden zuerst vollständig geladen…', 'info');
  return bilderVollLaden(arten).then(ok => {
    if (!ok) showStatus('❌ Die Bilder konnten nicht vollständig gelesen werden – es wurde nichts verändert', 'error');
    return ok;
  });
}
// Wie viele Bilder gibt es? Geladene und noch nicht geladene (Schlüssel) zusammen
function _bildAnzahl(kind) {
  const m = _bildMap(kind), ks = _bildKeys[kind];
  let n = Object.keys(m).length;
  if (ks) for (const k of ks) if (!_hat(m, k)) n++;
  return n;
}

let PROFILE_SCREENSHOTS = {};
_bildStart('profile',
  // Schlüssel da: war die Profil-Liste vorher schon gezeichnet (ohne zu wissen, wer ein Bild hat), jetzt einmal neu zeichnen
  () => { if (_activeTab === 'outfit') _debouncedRenderProfileList(); },
  ok => { if (ok) _ladeMarke('Profil-Bilder geladen'); });
function _saveProfileScreenshotsJetzt() { return _screenshotFlush('profile', PROFILE_SCREENSHOTS); }
function _saveProfileScreenshots() {
  _sammelSpeicher.plane('profilScreenshots', _saveProfileScreenshotsJetzt);
}

// ── Profile Favoriten ─────────────────────────────────
let PROFILE_FAVS = new Set();
let PROFILE_TAGS = {};
let _profileTagFilter = null; // null = all, string = tag name
try { PROFILE_FAVS = new Set(JSON.parse(localStorage.getItem('BC_PROFILE_FAVS_v1') || '[]')); } catch {}
_kleinLaden('BC_PROFILE_FAVS_v1', PROFILE_FAVS, () => { if (typeof _activeTab !== 'undefined' && _activeTab === 'outfit') _debouncedRenderProfileList(); });
let _profileFilter = 'all'; // 'all' | 'fav' | 'noold'

// ── Profile Alt-Owner ─────────────────────────────────
// Speichert Owner-Namen die als "alt/veraltet" markiert sind
let PROFILE_ALT_OWNERS = new Set();
(async () => {
  const d = await idbGet('BC_PROFILE_ALT_OWNERS_v1');
  if (Array.isArray(d)) { PROFILE_ALT_OWNERS = new Set(d); }
})();
function _saveProfileAltOwners() { idbSet('BC_PROFILE_ALT_OWNERS_v1', [...PROFILE_ALT_OWNERS]); }

function toggleProfileAltOwner(owner) {
  if (PROFILE_ALT_OWNERS.has(owner)) PROFILE_ALT_OWNERS.delete(owner);
  else PROFILE_ALT_OWNERS.add(owner);
  _saveProfileAltOwners();
  renderProfileList();
}

// Benennt ALLE Profile um, indem " (old)" an den Owner-Teil des Namens angehängt wird.
// Danach erscheinen neue Profile desselben Chars als separate Einträge.
// Bild beim Umbenennen eines Profils mitnehmen. Liegt es noch nicht im Speicher (die Bilder laden im Hintergrund), wird es einzeln geholt;
// die alte Datenbank-Zeile wird dabei mit aufgeräumt (Schatten), sonst bliebe sie als Waise zurück.
function _profilBildUmziehen(altName, neuName) {
  const fertig = () => { _bildKeyWeg('profile', altName); _saveProfileScreenshots(); };
  if (PROFILE_SCREENSHOTS[altName]) {
    PROFILE_SCREENSHOTS[neuName] = PROFILE_SCREENSHOTS[altName];
    delete PROFILE_SCREENSHOTS[altName];
    fertig();
    return Promise.resolve(true);
  }
  if (!_hatBild('profile', altName)) return Promise.resolve(false);
  return idbScreenshotGetMany('profile', [altName]).then(g => {
    const bild = PROFILE_SCREENSHOTS[altName] || g[altName];
    if (!bild) return false;
    _screenshotShadowMerge('profile', { [altName]: g[altName] !== undefined ? g[altName] : bild });
    PROFILE_SCREENSHOTS[neuName] = bild;
    delete PROFILE_SCREENSHOTS[altName];
    fertig();
    _debouncedRenderProfileList();
    return true;
  });
}

function markAllProfilesOld() {
  const keys = Object.keys(PROFILES);
  if (!keys.length) { showStatus('ℹ️ Keine Profile vorhanden', 'info'); return; }

  // Sammle alle die noch kein (old) haben
  const toRename = [];
  for (const name of keys) {
    const parts = name.split(/\s*-\s+/);
    if (parts.length < 2) continue; // kein Owner-Suffix → überspringen
    const owner = parts[parts.length - 1].trim();
    if (/\(old\)/i.test(owner)) continue; // bereits markiert
    const prefix = parts.slice(0, -1).join(' - ');
    const newName = prefix + ' - ' + owner + ' (old)';
    toRename.push({ oldName: name, newName, oldOwner: owner, newOwner: owner + ' (old)' });
  }

  if (!toRename.length) { showStatus('ℹ️ Alle Profile bereits mit (old) markiert', 'info'); return; }
  if (!confirm('Alle ' + toRename.length + ' Profile umbenennen?\n\nDer Owner-Name bekommt "(old)" als Zusatz. Neue Profile desselben Chars werden dann als separate Einträge gespeichert.')) return;

  const ownersMoved = new Set();
  for (const { oldName, newName, oldOwner, newOwner } of toRename) {
    // Profil-Daten kopieren + Name intern aktualisieren
    const profileData = PROFILES[oldName];
    PROFILES[newName] = Object.assign({}, profileData, { name: newName });
    delete PROFILES[oldName];

    // Screenshot migrieren
    _profilBildUmziehen(oldName, newName);

    // Favorit migrieren
    if (PROFILE_FAVS.has(oldName)) {
      PROFILE_FAVS.delete(oldName);
      PROFILE_FAVS.add(newName);
    }

    ownersMoved.add(oldOwner);
  }

  // Alt-Owner-Markierungen ebenfalls migrieren
  for (const o of ownersMoved) {
    if (PROFILE_ALT_OWNERS.has(o)) {
      PROFILE_ALT_OWNERS.delete(o);
      PROFILE_ALT_OWNERS.add(o + ' (old)');
    }
  }

  _saveProfiles();
  _saveProfileScreenshots();
  _kleinSpeichern('BC_PROFILE_FAVS_v1', PROFILE_FAVS);
  _saveProfileAltOwners();
  renderProfileList();
  showStatus('✅ ' + toRename.length + ' Profile → "(old)" im Namen eingetragen', 'success');
}

// ── Init ─────────────────────────────────────────────
try {
  const fav = localStorage.getItem('BC_FAVORITES_v9');
  if (fav) FAVORITES = new Set(JSON.parse(fav));
} catch {}
_kleinLaden('BC_FAVORITES_v9', FAVORITES, () => { if (typeof renderGroups === 'function') renderGroups(document.querySelector('.sidebar-search')?.value || ''); });

// ══════════════════════════════════════════════════════
//  CACHE
// ══════════════════════════════════════════════════════
/* Entfernt: showImport() / pasteClipboard() / loadCache().

   Die drei bauten auf den Elementen #importBox, #importArea und #importError
   fuer ein manuelles Einfuegen des Item-Katalogs. Diese Elemente gibt es in
   index.html nicht (mehr), und aufgerufen wurden die Funktionen von nirgends –
   die Oberflaeche laedt ueber loadCacheFromBC() direkt aus dem Spiel. Ein
   Aufruf haette sofort eine TypeError geworfen. */

// clearCache defined in BC comms block

// [auto-load moved to BC comms block below]

// ══════════════════════════════════════════════════════
//  SIDEBAR & FAVORITES
// ══════════════════════════════════════════════════════
function favKey(g, n) { return `${g}::${n}`; }

function toggleFav(group, name, e) {
  e.stopPropagation();
  const k = favKey(group, name);
  if (FAVORITES.has(k)) FAVORITES.delete(k);
  else FAVORITES.add(k);
  _kleinSpeichern('BC_FAVORITES_v9', FAVORITES);
  renderGroups(document.querySelector('.sidebar-search')?.value || '');
}

function renderGroups(filter = '') {
  const fl = filter.toLowerCase();

  // Favoriten
  const favEl   = document.getElementById('favSection');
  const favList = document.getElementById('favList');
  const favItems = [...FAVORITES].filter(k => {
    const [g,n] = k.split('::');
    return CACHE[g]?.[n] && (!fl || n.toLowerCase().includes(fl) || g.toLowerCase().includes(fl));
  });
  favEl.classList.toggle('hidden', favItems.length === 0);
  favList.innerHTML = '';
  favItems.forEach(k => {
    const [g,n] = k.split('::');
    const row = document.createElement('div');
    row.className = 'item-row';
    row.innerHTML = `
      <button class="item-btn${CURRENT?.asset===n&&CURRENT?.group===g?' active':''}" onclick="selectItem('${g}','${n}')">${n}${echoTranslate(n)?'<span style="display:block;font-size:.6875rem;color:#a78bfa;line-height:1.1;pointer-events:none">'+echoTranslate(n)+'</span>':''}</button>
      <button class="star-btn fav" onclick="toggleFav('${g}','${n}',event)" title="Favorit entfernen">⭐</button>`;
    favList.appendChild(row);
  });

  // Gruppen
  const container = document.getElementById('groupsList');
  container.innerHTML = '';
  for (const group in CACHE) {
    const names = Object.keys(CACHE[group]).filter(n =>
      !fl || n.toLowerCase().includes(fl) || group.toLowerCase().includes(fl));
    if (!names.length) continue;
    const wrap    = document.createElement('div');
    const hdr     = document.createElement('div');
    hdr.className = 'group-hdr' + (fl ? ' open' : '');
    hdr.innerHTML = `<span>${group}</span><span style="font-size:.6875rem;color:var(--text3)">${names.length}</span>`;
    const itemsDiv = document.createElement('div');
    itemsDiv.className = 'group-items' + (fl ? ' open' : '');
    hdr.onclick = () => { hdr.classList.toggle('open'); itemsDiv.classList.toggle('open'); };
    wrap.append(hdr, itemsDiv);
    names.forEach(name => {
      const isFav = FAVORITES.has(favKey(group, name));
      const row   = document.createElement('div');
      row.className = 'item-row';
      row.innerHTML = `
        <button class="item-btn${CURRENT?.asset===name&&CURRENT?.group===group?' active':''}" id="ib_${group}_${name}" onclick="selectItem('${group}','${name}')">${name}${echoTranslate(name)?'<span style="display:block;font-size:.6875rem;color:#a78bfa;line-height:1.1;pointer-events:none">'+echoTranslate(name)+'</span>':''}</button>
        <button class="star-btn${isFav?' fav':''}" onclick="toggleFav('${group}','${name}',event)" title="${isFav?'Favorit entfernen':'Zu Favoriten'}">${isFav?'⭐':'☆'}</button>`;
      itemsDiv.appendChild(row);
    });
    container.appendChild(wrap);
  }
}

// ══════════════════════════════════════════════════════
//  ITEM AUSWÄHLEN
// ══════════════════════════════════════════════════════
function selectItem(group, asset) {
  const cfg = CACHE[group]?.[asset];
  if (!cfg) return;
  // Jede Auswahl (auch dasselbe Item nochmal) setzt die Oberfläche auf Standard – dann darf kein Profil-Item mehr "in Bearbeitung" sein,
  // sonst würde "Änderung übernehmen" es mit Standardwerten überschreiben. profileOpenInItemManager setzt den Kontext erst danach.
  if (_profilEditKontext) profilEditAbbrechen();
  CURRENT = { group, asset, cfg };
  dimMode = {}; dimSelected = {}; dimSubProps = {}; globalPropVals = {};
  colorIsDefault = {};
  tightnessOn = false; tightnessVal = 0;
  vibratingMode = 'Off'; vibratingIntensity = -1; vibratingTR = 0; vibratingEffects = new Set(['Egged']);
  classicOptionSel = 0; baselinePropVals = {};
  vibratingExtraEffects = []; craftBasis = null; farbenBasisUi = null; directOptionFest = false;

  for (const key in (cfg.typeKeys || {})) {
    dimMode[key]     = 'single';
    dimSelected[key] = new Set([0]);
    dimSubProps[key] = {};
    (cfg.typeKeys[key] || []).forEach((_, i) => { dimSubProps[key][i] = {}; });
  }

  buildConfigurator();
  renderGroups(document.querySelector('.sidebar-search')?.value || '');
}

function showEmpty() {
  document.getElementById('configurator').classList.add('hidden');
  document.getElementById('emptyState').classList.remove('hidden');
}

// ══════════════════════════════════════════════════════
//  KONFIGURATOR AUFBAUEN
// ══════════════════════════════════════════════════════
function buildConfigurator() {
  const { cfg } = CURRENT;
  document.getElementById('emptyState').classList.add('hidden');
  document.getElementById('configurator').classList.remove('hidden');
  buildModules();
  buildDirectOptions();
  buildVibrating();
  buildBaselinePropsUI();
  buildColors();
  buildTightness();
  buildGlobalPropsUI();

  const sel = document.getElementById('craftProp');
  sel.innerHTML = '';
  (cfg.allowedCraftProps?.length ? cfg.allowedCraftProps : ['Normal'])
    .forEach(p => { const o=document.createElement('option'); o.value=p; o.textContent=p; sel.appendChild(o); });
  document.getElementById('craftName').value = '';
  document.getElementById('craftDesc').value = '';
  _erweitertZuruecksetzen();
  document.getElementById('lockType').value  = '';
  onLockChange();
  generate();
}

// ── MODULE ─────────────────────────────────────────
function buildModules() {
  const { cfg, asset } = CURRENT;
  const grid    = document.getElementById('moduleGrid');
  grid.innerHTML = '';
  const dimKeys  = Object.keys(cfg.typeKeys || {});
  document.getElementById('moduleSection').classList.toggle('hidden', dimKeys.length === 0);
  if (!dimKeys.length) return;

  const badge = document.createElement('div');
  badge.className = `arch-badge ${cfg.isModular ? 'modular' : 'classic'}`;
  badge.textContent = cfg.isModular ? '🧩 Modular Archetype' : '📋 TypeRecord';
  grid.appendChild(badge);

  dimKeys.forEach(key => {
    const opts    = cfg.typeKeys[key] || [];
    const modName = cfg.moduleNames?.[key] || key;
    const block   = document.createElement('div');
    block.className = 'dim-block';
    block.innerHTML = `<div class="dim-hdr">
      <span class="key-badge">${key}</span>
      <span class="dim-title">${modName} <span style="color:var(--text3);font-size:.75rem">(${opts.length} Optionen)</span></span>
      <label class="multi-toggle">
        <input type="checkbox" id="multi_${key}" onchange="toggleMulti('${key}')"> Multi
      </label></div>
    <div class="dim-opts" id="opts_${key}"></div>`;
    grid.appendChild(block);
    renderDimOpts(key);
  });
}

function renderDimOpts(key) {
  const { cfg } = CURRENT;
  const opts = cfg.typeKeys[key] || [];
  const container = document.getElementById(`opts_${key}`);
  container.innerHTML = '';

  opts.forEach((opt, idx) => {
    const isSel      = dimSelected[key].has(idx);
    const configProps = getPropsForOpt(cfg, key, idx);

    const badges = [
      ...(opt.effect||[]).map(e => `<span class="b e">⬤ ${e}</span>`),
      ...(opt.block ||[]).map(b => `<span class="b bl">⬤ ${b}</span>`),
      ...(opt.hide  ||[]).map(h => `<span class="b y">👁 ${h}</span>`),
      ...(opt.intensity != null ? [`<span class="b p">I:${opt.intensity}</span>`] : []),
      ...(opt.inflate   != null ? [`<span class="b p">↑${opt.inflate}</span>`] : []),
      ...(opt.shock     != null ? [`<span class="b bl">⚡${opt.shock}</span>`] : []),
    ].join('');

    const infoItems = [];
    if (opt.effect?.length)    infoItems.push(`<span class="sub-info-label">Effekte:</span>` + opt.effect.map(e=>`<span class="b e">${e}</span>`).join(''));
    if (opt.block?.length)     infoItems.push(`<span class="sub-info-label">Blockiert:</span>` + opt.block.map(b=>`<span class="b bl">${b}</span>`).join(''));
    if (opt.hide?.length)      infoItems.push(`<span class="sub-info-label">Versteckt:</span>` + opt.hide.map(h=>`<span class="b y">${h}</span>`).join(''));
    if (opt.hideItem?.length)  infoItems.push(`<span class="sub-info-label">HideItem:</span>` + opt.hideItem.map(h=>`<span class="b gr">${h}</span>`).join(''));
    if (opt.prereq?.length)    infoItems.push(`<span class="sub-info-label">Voraussetzung:</span>` + opt.prereq.map(p=>`<span class="b p">${p}</span>`).join(''));
    if (opt.intensity  != null) infoItems.push(`<span class="b p">Intensity: ${opt.intensity}</span>`);
    if (opt.inflate    != null) infoItems.push(`<span class="b p">InflateLevel: ${opt.inflate}</span>`);
    if (opt.shock      != null) infoItems.push(`<span class="b bl">ShockLevel: ${opt.shock}</span>`);
    if (opt.desc)               infoItems.push(`<span style="font-size:.75rem;color:var(--text3)">${opt.desc}</span>`);

    const subInfoHtml = infoItems.length ? infoItems.map(i => `<div class="sub-info">${i}</div>`).join('') : '';

    let subPropsHtml = '';
    if (configProps.length > 0) {
      subPropsHtml = `<div style="font-size:.6875rem;color:var(--text3);margin:5px 0 3px">Konfigurierbare Properties:</div>
        <div class="sub-props">` +
        configProps.map(prop => {
          const id    = `sp_${key}_${idx}_${prop}`;
          const cur   = dimSubProps[key]?.[idx]?.[prop];
          const isBool = /^(Show|Punish|Enable|Allow|Has|Is|Can|Auto|Block)/.test(prop);
          const isNum  = /Level|Count|Timer|Num|Max|Min|Amount|Delay|Duration|Speed/.test(prop);
          if (isBool) return `<div class="sub-prop"><div class="sub-prop-label">${prop}</div>
              <select onchange="setSubProp('${key}',${idx},'${prop}',this.value)">
                <option value="null"${cur==null?' selected':''}>– nicht setzen –</option>
                <option value="true"${cur===true?' selected':''}>true</option>
                <option value="false"${cur===false?' selected':''}>false</option>
              </select></div>`;
          if (isNum) return `<div class="sub-prop"><div class="sub-prop-label">${prop}</div>
              <div class="sub-inline">
                <input type="checkbox" id="${id}_en"${cur!=null?' checked':''}
                  onchange="setSubPropN('${key}',${idx},'${prop}',this.checked,document.getElementById('${id}').value)">
                <input type="number" id="${id}" value="${cur??0}"
                  oninput="if(document.getElementById('${id}_en').checked)setSubPropN('${key}',${idx},'${prop}',true,this.value)">
              </div></div>`;
          return `<div class="sub-prop"><div class="sub-prop-label">${prop}</div>
              <div class="sub-inline">
                <input type="checkbox" id="${id}_en"${cur!=null?' checked':''}
                  onchange="setSubPropS('${key}',${idx},'${prop}',this.checked,document.getElementById('${id}').value)">
                <input type="text" id="${id}" value="${cur??''}" placeholder="Wert"
                  oninput="if(document.getElementById('${id}_en').checked)setSubPropS('${key}',${idx},'${prop}',true,this.value)">
              </div></div>`;
        }).join('') + '</div>';
    }

    const hasSubContent = infoItems.length > 0 || configProps.length > 0;
    const subHtml = hasSubContent ? `<div class="opt-sub">${subInfoHtml}${subPropsHtml}</div>` : '';

    const row = document.createElement('div');
    row.className = 'opt-row' + (isSel ? ' sel' : '');
    row.id = `optrow_${key}_${idx}`;
    row.innerHTML = `
      <div class="opt-hdr">
        <input type="checkbox" class="opt-check" ${isSel?'checked':''}>
        <span class="opt-idx">[${idx}]</span>
        <span class="opt-name">${opt.name}</span>
        <div class="opt-badge-row">${badges}</div>
      </div>
      ${subHtml}`;
    row.querySelector('.opt-hdr').addEventListener('click', () => toggleOpt(key, idx));
    container.appendChild(row);
  });
}

function toggleMulti(key) {
  const isMulti = document.getElementById(`multi_${key}`).checked;
  dimMode[key] = isMulti ? 'multi' : 'single';
  if (!isMulti) {
    const first = [...dimSelected[key]].sort((a,b)=>a-b)[0] ?? 0;
    dimSelected[key] = new Set([first]);
  }
  renderDimOpts(key);
  generate();
}

function toggleOpt(key, idx) {
  if (dimMode[key] === 'single') {
    dimSelected[key] = new Set([idx]);
  } else {
    if (dimSelected[key].has(idx)) {
      dimSelected[key].delete(idx);
      if (dimSelected[key].size === 0) dimSelected[key].add(0);
    } else {
      dimSelected[key].add(idx);
    }
  }
  renderDimOpts(key);
  generate();
}

function setSubProp(key, idx, prop, raw)        { dimSubProps[key][idx][prop] = raw==='null'?null:raw==='true'; generate(); }
function setSubPropN(key, idx, prop, en, raw)   { dimSubProps[key][idx][prop] = en?(parseInt(raw)||0):null; generate(); }
function setSubPropS(key, idx, prop, en, val)   { dimSubProps[key][idx][prop] = en?val:null; generate(); }

// ── FARBEN ─────────────────────────────────────────
function buildColors() {
  const { cfg } = CURRENT;
  const grid = document.getElementById('colorGrid');
  grid.innerHTML = '';
  const n    = cfg.colorCount || 1;
  const defs = cfg.defaultColors || [];

  for (let i = 0; i < n; i++) {
    const name       = cfg.layerNames?.[i] || `Layer ${i+1}`;
    const def        = defs[i] || 'Default';
    const isDefault  = !def || def === 'Default' || def === 'default';
    const hasKnown   = /^#[0-9a-fA-F]{6}$/.test(def);
    colorIsDefault[i] = isDefault;

    const div = document.createElement('div');
    div.className = 'color-item' + (isDefault ? ' is-default' : '');
    div.id = `ci_${i}`;

    if (hasKnown) {
      // Echte Hex-Farbe aus dem Asset → direkt anzeigen
      div.innerHTML = `
        <label>${name}</label>
        <div class="color-row">
          <input type="color" id="color_${i}" value="${def}"
            title="Asset-Standard: ${def}" oninput="onColorChange(${i})">
          <button class="color-default-btn" onclick="resetColor(${i})" title="Auf Standard zurücksetzen">↺</button>
        </div>`;
    } else {
      // Kein Hex bekannt → neutraler Platzhalter, Custom-Color auf Wunsch
      div.innerHTML = `
        <label>${name} <span style="color:var(--text3);font-size:.6875rem">(BC-Standard)</span></label>
        <div class="color-row">
          <div id="ci_placeholder_${i}" style="flex:1;height:26px;border:1px dashed var(--border2);border-radius:4px;display:flex;align-items:center;justify-content:center;cursor:pointer;font-size:.6875rem;color:var(--text3)" title="Klicken um eigene Farbe zu setzen" onclick="activateColorPicker(${i})">
            + Farbe setzen
          </div>
          <input type="color" id="color_${i}" value="#808080" style="display:none" oninput="onColorChange(${i})">
          <button class="color-default-btn" id="ci_reset_${i}" style="display:none" onclick="resetColor(${i})" title="Auf BC-Standard zurücksetzen">↺</button>
        </div>`;
    }
    grid.appendChild(div);
  }
}

function activateColorPicker(i) {
  const el   = document.getElementById(`color_${i}`);
  const ph   = document.getElementById(`ci_placeholder_${i}`);
  const rst  = document.getElementById(`ci_reset_${i}`);
  if (!el) return;
  el.style.display = '';
  el.style.flex = '1';
  if (ph)  ph.style.display  = 'none';
  if (rst) rst.style.display = '';
  el.click(); // Picker direkt öffnen
}

function onColorChange(i) {
  colorIsDefault[i] = false;
  const el  = document.getElementById(`color_${i}`);
  const ci  = document.getElementById(`ci_${i}`);
  const ph  = document.getElementById(`ci_placeholder_${i}`);
  const rst = document.getElementById(`ci_reset_${i}`);
  ci.classList.remove('is-default');
  const lbl = ci.querySelector('label');
  const name = CURRENT.cfg.layerNames?.[i] || `Layer ${i+1}`;
  lbl.textContent = name;
  // Platzhalter ausblenden, echten Picker + Reset zeigen
  if (ph)  ph.style.display  = 'none';
  el.style.display = '';
  el.style.flex    = '1';
  if (rst) rst.style.display = '';
  generate();
}

function resetColor(i) {
  const def     = CURRENT.cfg.defaultColors?.[i] || 'Default';
  const isDefault = !def || def === 'Default';
  const hasKnown  = /^#[0-9a-fA-F]{6}$/.test(def);
  colorIsDefault[i] = isDefault;
  const el = document.getElementById(`color_${i}`);
  const ci = document.getElementById(`ci_${i}`);
  if (hasKnown) {
    el.value = def;
    el.classList.remove('is-default-input');
  } else {
    // Platzhalter wiederherstellen
    el.value = '#808080';
    el.style.display = 'none';
    const ph  = document.getElementById(`ci_placeholder_${i}`);
    const rst = document.getElementById(`ci_reset_${i}`);
    if (ph)  ph.style.display  = '';
    if (rst) rst.style.display = 'none';
  }
  ci.classList.toggle('is-default', isDefault);
  const name = CURRENT.cfg.layerNames?.[i] || `Layer ${i+1}`;
  ci.querySelector('label').innerHTML = name
    + (isDefault ? ' <span style="color:var(--text3);font-size:.6875rem">' + (hasKnown ? '' : '(BC-Standard)') + '</span>' : '');
  generate();
}

function resetAllColors() {
  const n = CURRENT.cfg.colorCount || 1;
  for (let i = 0; i < n; i++) resetColor(i);
}

function getColors() {
  const n = CURRENT.cfg.colorCount || 1;
  return Array.from({length:n}, (_,i) => {
    if (colorIsDefault[i]) return 'Default';
    const el = document.getElementById(`color_${i}`);
    return el ? el.value : 'Default';
  });
}

// ── TIGHTNESS ──────────────────────────────────────
function buildTightness() {
  const { cfg } = CURRENT;
  // Anzeigen für alle Items (auch Direct-Options wie HarnessBallGag haben Tightness/Difficulty)
  document.getElementById('tightnessSection').classList.remove('hidden');
  const baseDiff = cfg.difficulty ?? 0;
  document.getElementById('tightnessBase').textContent = baseDiff;
  const minVal = baseDiff > 0 ? Math.max(-10, baseDiff - 20) : -10;
  const maxVal = Math.max(50, baseDiff + 30);
  const slider = document.getElementById('tightnessSlider');
  slider.min = minVal;
  slider.max = maxVal;
  slider.value = baseDiff;
  document.getElementById('tightnessMax').textContent = maxVal;
  const minEl = document.getElementById('tightnessMin'); if(minEl) minEl.textContent = minVal;
  document.getElementById('tightnessVal').textContent = baseDiff;
  document.getElementById('tightnessBody').classList.add('hidden');
  document.getElementById('tightnessEnabled').checked = false;
  tightnessOn  = false;
  tightnessVal = baseDiff;
}

function onTightnessToggle() {
  tightnessOn = document.getElementById('tightnessEnabled').checked;
  document.getElementById('tightnessBody').classList.toggle('hidden', !tightnessOn);
  generate();
}

function onTightnessChange() {
  tightnessVal = parseInt(document.getElementById('tightnessSlider').value) || 0;
  document.getElementById('tightnessVal').textContent = tightnessVal;
  generate();
}

// ── DIRECT OPTIONS (BallGag, FuturisticMittens...) ────
function buildDirectOptions() {
  const { cfg } = CURRENT;
  const sec = document.getElementById('directOptsSection');
  const opts = cfg.directOptions;
  sec.classList.toggle('hidden', !opts?.length);
  if (!opts?.length) return;
  classicOptionSel = 0;
  const container = document.getElementById('directOptsBtns');
  container.innerHTML = '';
  opts.forEach((name, i) => {
    const btn = document.createElement('button');
    btn.className = 'dir-opt-btn' + (i === 0 ? ' on' : '');
    btn.textContent = name;
    btn.onclick = () => {
      classicOptionSel = i; directOptionFest = true;
      container.querySelectorAll('.dir-opt-btn').forEach((b,j) => b.classList.toggle('on', j === i));
      generate();
    };
    container.appendChild(btn);
  });
  generate();
}

// ── VIBRATING (VibratingEgg, FuturisticTrainingBelt...) ─
function buildVibrating() {
  const { cfg } = CURRENT;
  const sec  = document.getElementById('vibratingSection');
  sec.classList.toggle('hidden', cfg.archetype !== 'vibrating');
  if (cfg.archetype !== 'vibrating') return;

  // BC kombiniert Mode+Intensität in einem einzigen TypeRecord-Wert 0–10
  // Wir zeigen genau dasselbe Grid wie BC intern
  const VIB_OPTIONS = [
    { tr:0,  label:'Off',      mode:'Off',      intensity:-1, group:'intensity' },
    { tr:1,  label:'Low',      mode:'Constant', intensity:0,  group:'intensity' },
    { tr:2,  label:'Medium',   mode:'Constant', intensity:1,  group:'intensity' },
    { tr:3,  label:'High',     mode:'Constant', intensity:2,  group:'intensity' },
    { tr:4,  label:'Maximum',  mode:'Constant', intensity:3,  group:'intensity' },
    { tr:5,  label:'Random',   mode:'Random',   intensity:3,  group:'mode' },
    { tr:6,  label:'Escalate', mode:'Escalate', intensity:3,  group:'mode' },
    { tr:7,  label:'Tease',    mode:'Tease',    intensity:3,  group:'mode' },
    { tr:8,  label:'Deny',     mode:'Deny',     intensity:3,  group:'mode' },
    { tr:9,  label:'Edge',     mode:'Edge',     intensity:3,  group:'mode' },
  ];
  window.__VIB_OPTIONS__ = VIB_OPTIONS;

  // Startzustand: Off
  vibratingMode      = 'Off';
  vibratingIntensity = -1;
  vibratingTR        = 0;

  // Effekte zurücksetzen
  vibratingEffects = new Set(['Egged']);

  // Bestehende Sektionen leeren und neu aufbauen
  const modeGrid = document.getElementById('vibModeGrid');
  const intRow   = document.getElementById('vibIntRow');
  const effRow   = document.getElementById('vibEffRow');
  modeGrid.innerHTML = '';
  intRow.innerHTML   = '';

  // Zeige ALLE Optionen in einem gemeinsamen Grid (wie BC intern)
  const allGrid = modeGrid; // modeGrid als Hauptcontainer
  intRow.style.display = 'none'; // Intensitäts-Reihe ausblenden - nicht mehr separat

  VIB_OPTIONS.forEach(opt => {
    const btn = document.createElement('button');
    btn.className = 'vib-mode-btn' + (opt.tr === 0 ? ' on' : '');
    btn.textContent = opt.label;
    // Gruppe-Indikator für Modi
    if (opt.group === 'mode') btn.style.borderColor = '#312e81';
    btn.onclick = () => {
      vibratingMode      = opt.mode;
      vibratingIntensity = opt.intensity;
      vibratingTR        = opt.tr;
      allGrid.querySelectorAll('.vib-mode-btn').forEach(b => b.classList.remove('on'));
      btn.classList.add('on');
      generate();
    };
    allGrid.appendChild(btn);
  });

  // Effekt-Buttons
  effRow.innerHTML = '';
  ['Egged','Vibrating','UseRemote','Edged'].forEach(eff => {
    const btn = document.createElement('button');
    btn.className = 'vib-eff-btn' + (['Egged'].includes(eff) ? ' on' : '');
    btn.textContent = eff;
    btn.onclick = () => {
      if (vibratingEffects.has(eff)) vibratingEffects.delete(eff);
      else vibratingEffects.add(eff);
      btn.classList.toggle('on', vibratingEffects.has(eff));
      generate();
    };
    effRow.appendChild(btn);
  });

  generate();
}

// ── BASELINE / PUNISHMENT PROPS ────────────────────────
function buildBaselinePropsUI() {
  const { cfg } = CURRENT;
  const sec      = document.getElementById('baselineSection');
  const baseline = cfg.vibratingInfo?.baselineProps;
  sec.classList.toggle('hidden', !baseline || Object.keys(baseline).length === 0);
  if (!baseline) return;
  baselinePropVals = { ...baseline };  // mit Defaults initialisieren
  const grid = document.getElementById('baselineGrid');
  grid.innerHTML = '';

  const BOOL_PROPS   = ['ShowText','PunishStruggle','PunishStruggleOther','PunishOrgasm','PunishStandup'];
  const NUM_PROPS    = ['PunishSpeech','PunishRequiredSpeech','PunishProhibitedSpeech'];
  const STR_PROPS    = ['PunishRequiredSpeechWord','PunishProhibitedSpeechWords'];
  const PERM_PROPS   = ['PublicModePermission','PublicModeCurrent'];
  const ACCESS_PROPS = ['AccessMode'];
  const TRIGGER_PROPS= ['TriggerValues'];

  function addCard(prop, ctrl) {
    const card = document.createElement('div');
    card.className = 'bl-card';
    card.innerHTML = '<div class="bl-card-label">' + prop.replace(/([A-Z])/g,' $1').trim() + '</div>';
    const wrapper = document.createElement('div');
    wrapper.appendChild(ctrl);
    card.appendChild(wrapper);
    grid.appendChild(card);
  }

  for (const prop of Object.keys(baseline)) {
    const val = baseline[prop];
    if (BOOL_PROPS.includes(prop)) {
      const sel = document.createElement('select');
      sel.innerHTML = '<option value="false">false</option><option value="true">true</option>';
      sel.value = String(val);
      sel.onchange = () => { baselinePropVals[prop] = sel.value === 'true'; generate(); };
      addCard(prop, sel);
    } else if (NUM_PROPS.includes(prop)) {
      // 0=None 1=Shock 2=Orgasm
      const sel = document.createElement('select');
      sel.innerHTML = '<option value="0">0 – None</option><option value="1">1 – Shock</option><option value="2">2 – Orgasm</option>';
      sel.value = String(val);
      sel.onchange = () => { baselinePropVals[prop] = parseInt(sel.value); generate(); };
      addCard(prop, sel);
    } else if (STR_PROPS.includes(prop)) {
      const inp = document.createElement('input');
      inp.type = 'text'; inp.value = val ?? '';
      inp.oninput = () => { baselinePropVals[prop] = inp.value; generate(); };
      addCard(prop, inp);
    } else if (PERM_PROPS.includes(prop)) {
      const PERM_LABELS = prop === 'PublicModePermission'
        ? ['0-Private','1-Public','2-Friends','3-Owner','4-Mistress','5-Lover']
        : ['0-None','1-Arousal','2-Vibrate','3-Orgasm','4-Edges','5-Deny','6-Punish'];
      const sel = document.createElement('select');
      sel.innerHTML = PERM_LABELS.map((l,i) => '<option value="'+i+'">'+l+'</option>').join('');
      sel.value = String(val ?? 0);
      sel.onchange = () => { baselinePropVals[prop] = parseInt(sel.value); generate(); };
      addCard(prop, sel);
    } else if (ACCESS_PROPS.includes(prop)) {
      // AccessMode: "" = Immer | "Locked" = Nur wenn gesperrt
      const sel = document.createElement('select');
      sel.innerHTML = '<option value="">Immer (Standard)</option><option value="Locked">Nur wenn gesperrt</option>';
      sel.value = String(val ?? '');
      sel.onchange = () => { baselinePropVals[prop] = sel.value; generate(); };
      addCard(prop, sel);
    } else if (TRIGGER_PROPS.includes(prop)) {
      // TriggerValues: kommagetrennte Checkbox-Liste
      const info = CURRENT.cfg.vibratingInfo;
      const allTriggers = info?.availTriggers ?? (val ? String(val).split(',') : ['Increase','Decrease','Disable','Edge','Random','Deny','Tease','Shock']);
      const active = new Set(val ? String(val).split(',') : allTriggers);
      const wrap = document.createElement('div');
      wrap.style.cssText = 'display:flex;flex-wrap:wrap;gap:5px;';
      allTriggers.forEach(t => {
        const lbl = document.createElement('label');
        lbl.style.cssText = 'display:flex;align-items:center;gap:3px;font-size:.75rem;color:var(--text2);cursor:pointer;';
        const cb = document.createElement('input');
        cb.type = 'checkbox'; cb.style.accentColor = 'var(--purple)';
        cb.checked = active.has(t);
        cb.onchange = () => {
          if (cb.checked) active.add(t); else active.delete(t);
          baselinePropVals[prop] = [...active].join(',');
          generate();
        };
        lbl.appendChild(cb);
        lbl.append(t);
        wrap.appendChild(lbl);
      });
      baselinePropVals[prop] = [...active].join(',');
      addCard(prop, wrap);
    } else {
      // fallback: text input
      const inp = document.createElement('input');
      inp.type = typeof val === 'number' ? 'number' : 'text';
      inp.value = val ?? '';
      inp.oninput = () => { baselinePropVals[prop] = typeof val === 'number' ? parseFloat(inp.value) : inp.value; generate(); };
      addCard(prop, inp);
    }
  }
}

// ── GLOBALE PROPS ──────────────────────────────────
const KW_GROUPS = {
  shock:   ['shock','punish','stun','zap','electr'],
  voice:   ['voice','trigger','speech','word'],
  inflate: ['inflate','pump','air','pressure'],
  orgasm:  ['orgasm','edge','ruin','denial'],
  vibe:    ['vibrat','buzz','tease','stimul'],
};

function getPropsForOpt(cfg, dimKey, optIdx) {
  const opt = (cfg.typeKeys[dimKey] || [])[optIdx];
  if (!opt || !cfg.props?.length) return [];
  const nameLow = (opt.name || '').toLowerCase();
  const matched = new Set();
  for (const [, kws] of Object.entries(KW_GROUPS)) {
    if (kws.some(k => nameLow.includes(k))) {
      for (const p of cfg.props) if (kws.some(k => p.toLowerCase().includes(k))) matched.add(p);
    }
  }
  const parts = nameLow.split(/\s+/).filter(w => w.length > 3);
  for (const p of cfg.props) if (parts.some(part => p.toLowerCase().includes(part))) matched.add(p);
  for (const eff of [...(opt.effect||[]),...(opt.block||[])]) {
    for (const p of cfg.props) if (p.toLowerCase().includes(eff.toLowerCase())) matched.add(p);
  }
  return [...matched];
}

function getGlobalProps(cfg) {
  if (!cfg.props?.length) return [];
  const used = new Set();
  for (const key in (cfg.typeKeys||{})) {
    const opts = cfg.typeKeys[key]||[];
    for (let i=0; i<opts.length; i++) for (const p of getPropsForOpt(cfg, key, i)) used.add(p);
  }
  return cfg.props.filter(p => !used.has(p));
}

function buildGlobalPropsUI() {
  const { cfg } = CURRENT;
  const grid    = document.getElementById('propsGrid');
  grid.innerHTML = '';
  const gp = getGlobalProps(cfg);
  document.getElementById('propsSection').classList.toggle('hidden', gp.length === 0);
  if (!gp.length) return;
  document.getElementById('propsHint').textContent = `${gp.length} erkannt`;

  gp.forEach(prop => {
    globalPropVals[prop] = null;
    const isBool = /^(Show|Punish|Enable|Allow|Has|Is|Can|Auto|Block)/.test(prop);
    const isNum  = /Level|Count|Timer|Num|Max|Min|Amount|Delay|Duration|Speed/.test(prop);
    const id     = `gp_${prop}`;
    const card   = document.createElement('div');
    card.className = 'prop-card';
    let ctrl = '';
    if (isBool) {
      ctrl = `<select onchange="globalPropVals['${prop}']=this.value==='null'?null:this.value==='true';generate()">
        <option value="null">– nicht setzen –</option>
        <option value="true">true</option>
        <option value="false">false</option>
      </select>`;
    } else if (isNum) {
      ctrl = `<input type="checkbox" id="${id}_en" style="accent-color:var(--purple);width:13px;height:13px;flex:none"
          onchange="globalPropVals['${prop}']=this.checked?(parseInt(document.getElementById('${id}').value)||0):null;generate()">
        <input type="number" id="${id}" value="0"
          oninput="if(document.getElementById('${id}_en').checked){globalPropVals['${prop}']=parseInt(this.value)||0;generate();}">`;
    } else {
      ctrl = `<input type="checkbox" id="${id}_en" style="accent-color:var(--purple);width:13px;height:13px;flex:none"
          onchange="globalPropVals['${prop}']=this.checked?(document.getElementById('${id}').value||''):null;generate()">
        <input type="text" id="${id}" value="" placeholder="Wert"
          oninput="if(document.getElementById('${id}_en').checked){globalPropVals['${prop}']=this.value;generate();}">`;
    }
    card.innerHTML = `<div class="prop-name">${prop}</div><div class="prop-ctrl">${ctrl}</div>`;
    grid.appendChild(card);
  });
}

// ══════════════════════════════════════════════════════
//  LOCK
// ══════════════════════════════════════════════════════
const REL_LOCKS = ['OwnerPadlock','LoversPadlock','MistressPadlock'];
const BCX_LOCKS = ['LewdCrestPadlock','DeviousPadlock','LuziPadlock'];
const PW_LOCKS  = ['PasswordPadlock','TimerPasswordPadlock'];

function onLockChange() {
  const lock     = document.getElementById('lockType').value;
  const isRel    = REL_LOCKS.includes(lock);
  const isBcx    = BCX_LOCKS.includes(lock);
  const isDevious = lock === 'DeviousPadlock';
  document.getElementById('timerGroup').classList.toggle('hidden',      !lock.includes('Timer') || isRel);
  document.getElementById('comboGroup').classList.toggle('hidden',      lock !== 'CombinationPadlock');
  document.getElementById('passwordGroup').classList.toggle('hidden',   !PW_LOCKS.includes(lock));
  document.getElementById('relLockGroup').classList.toggle('hidden',    !isRel);
  document.getElementById('bcxLockHint').classList.toggle('hidden',     !isBcx || isDevious);
  document.getElementById('deviousLockGroup').classList.toggle('hidden', !isDevious);
  generate();
}

function onTargetChange() {
  document.getElementById('targetMemberWrap').classList.toggle('hidden',
    document.getElementById('targetMode').value !== 'other');
  generate();
}

function validatePwInput(el) {
  const valid = /^[0-9]{4}$/.test(el.value);
  document.getElementById('pwHint').style.display = (!el.value || valid) ? 'none' : 'block';
  el.style.borderColor = valid || !el.value ? '' : 'var(--red)';
}

// ══════════════════════════════════════════════════════
//  CODE GENERIEREN
// ══════════════════════════════════════════════════════
function generate() {
  if (!CURRENT) return;
  const { group, asset, cfg } = CURRENT;
  const isOther   = document.getElementById('targetMode').value === 'other';
  const memberNum = parseInt(document.getElementById('targetMember')?.value) || 0;

  // TypeRecord (modular + classic TR)
  const tr = {};
  for (const key in (cfg.typeKeys||{})) {
    const sel = [...dimSelected[key]].sort((a,b)=>a-b);
    tr[key] = dimMode[key]==='multi' ? sel.reduce((acc,i)=>acc+Math.pow(2,i),0) : (sel[0]??0);
  }
  const hasTypeRecord = Object.keys(tr).length > 0;
  const trStr   = JSON.stringify(tr);
  const typeStr = Object.entries(tr).map(([k,v])=>k+v).join('');
  const colors  = getColors();

  // Sub-props + Global-props
  let propCode = '';
  for (const key in (cfg.typeKeys||{})) {
    for (const idx of dimSelected[key]) {
      const sp = dimSubProps[key]?.[idx]||{};
      for (const [prop,val] of Object.entries(sp)) {
        if (val!=null) propCode += '\n    item.Property.' + prop + ' = ' + encVal(val) + ';';
      }
    }
  }
  for (const [prop,val] of Object.entries(globalPropVals)) {
    if (val!=null) propCode += '\n    item.Property.' + prop + ' = ' + encVal(val) + ';';
  }

  // Tightness → item.Difficulty
  const tightCode = tightnessOn ? '\n    item.Difficulty = ' + tightnessVal + ';' : '';

  // Craft
  const craftName = document.getElementById('craftName').value.trim();
  const craftDesc = document.getElementById('craftDesc').value.trim();
  const craftProp = document.getElementById('craftProp').value;
  const firstColor = colors.find(c => c !== 'Default') ?? '#808080';
  const craftPrivat = !!document.getElementById('craftPrivate')?.checked;
  // Crafter: leer = du selbst; sonst die eingetragene Nummer (und der Name dazu)
  const craftCrafter = _craftCrafterLesen();
  const craftStr  = craftName
    ? ',\n  {\n    Name: ' + JSON.stringify(craftName) + ',\n    Description: ' + JSON.stringify(craftDesc) + ',\n    Property: "' + craftProp + '",\n    Color: ' + JSON.stringify(firstColor) + ',\n    Lock: "", Item: ' + JSON.stringify(asset) + ', Private: ' + craftPrivat
      + ', MemberNumber: ' + (craftCrafter.nummer ? craftCrafter.nummer : 'Player.MemberNumber')
      + (craftCrafter.name ? ', MemberName: ' + JSON.stringify(craftCrafter.name) : '') + ',\n  }'
    : '';

  // Erweitert: Override-Priorität, Ebenen und weitere Eigenschaften (JSON) – ungültige Eingaben werden gemeldet, nicht still verworfen
  const erw = _erweitertLesen();

  // Lock
  const lock   = document.getElementById('lockType').value;
  const isRel  = REL_LOCKS.includes(lock);
  let lockParams = { timer:0, combo:'', password:'', relMember:0, relTimer:0 };
  if (lock) {
    if (lock.includes('Timer')&&!isRel) {
      const h=parseInt(document.getElementById('timerH').value)||0;
      const m=parseInt(document.getElementById('timerM').value)||0;
      const s=parseInt(document.getElementById('timerS').value)||0;
      lockParams.timer=(h*3600+m*60+s)*1000;
    }
    if (lock==='CombinationPadlock') lockParams.combo    = document.getElementById('comboCode').value||'1234';
    if (PW_LOCKS.includes(lock))     lockParams.password = document.getElementById('lockPassword').value||'1234';
    if (isRel) {
      lockParams.relMember=parseInt(document.getElementById('relMemberNum').value)||0;
      lockParams.relTimer=(parseInt(document.getElementById('relTimerH').value)||0)*3600*1000;
    }
  }

  // ── Archetype-spezifischer Code ──────────────────────
  let archetypeCode = '';

  if (cfg.archetype === 'vibrating') {
    // Vibrating: Mode + Intensity + Effects + Baseline props
    // Auto-sync: Vibrating-Effekt nur wenn Mode nicht Off
    const _effClone = new Set(vibratingEffects);
    if (vibratingMode !== 'Off') _effClone.add('Vibrating'); else _effClone.delete('Vibrating');
    const effArr = JSON.stringify([..._effClone]);
    archetypeCode += '\n    // Vibrating-Konfiguration';
    archetypeCode += '\n    item.Property = { ...item.Property, Mode: ' + JSON.stringify(vibratingMode) + ', Intensity: ' + vibratingIntensity + ', Effect: ' + effArr + ' };';
    archetypeCode += '\n    if (!item.Property.TypeRecord) item.Property.TypeRecord = {};';
    archetypeCode += '\n    item.Property.TypeRecord.vibrating = ' + vibratingTR + ';';
    // Baseline/Punishment + AccessMode + TriggerValues
    for (const [prop,val] of Object.entries(baselinePropVals)) {
      if (val === null || val === undefined) continue;
      // Strings in Anführungszeichen, Booleans/Zahlen direkt
      archetypeCode += '\n    item.Property.' + prop + ' = ' + encVal(val) + ';';
    }

  } else if (cfg.directOptions?.length) {
    // Classic Direct Options (BallGag, FuturisticMittens): TypedItemSetOptionByName
    const optName = cfg.directOptions[classicOptionSel] ?? cfg.directOptions[0];
    archetypeCode += '\n    // Option setzen via TypedItemSetOptionByName';
    archetypeCode += '\n    TypedItemSetOptionByName(TARGET, item, ' + JSON.stringify(optName) + ');';
    archetypeCode += '\n    item.Color = ' + JSON.stringify(colors) + '; // Farbe erneut setzen (TypedItem überschreibt sie)';

  } else if (hasTypeRecord) {
    // Classic TypeRecord / Modular
    archetypeCode += '\n    item.Property.TypeRecord = ' + trStr + ';\n    item.Property.Type = "' + typeStr + '";';
    archetypeCode += propCode;
  } else {
    archetypeCode += propCode;
  }
  archetypeCode += tightCode;

  // ── Code-String zusammenbauen ────────────────────────
  const code = '// ═══════════════════════════════════════════\n'
    + '//  ' + asset + ' (' + group + ')' + (isOther&&memberNum ? ' → Spieler #'+memberNum : ' → Player') + '\n'
    + '// ═══════════════════════════════════════════\n'
    + buildItemCode({ group, asset, cfg, colors, tr, trStr, typeStr, propCode: archetypeCode, craftStr, lock, lockParams, tightCode:'', isOther, memberNum,
        property: Object.keys(erw.eig).length ? erw.eig : undefined, overridePriority: erw.override, layerProperties: erw.layer });

  document.getElementById('codeOut').value = code;

  // Preview
  const archLabel = cfg.archetype==='modular' ? '🧩 Modular' : cfg.archetype==='vibrating' ? '⚡ Vibrating' : (hasTypeRecord?'📋 TypeRecord': cfg.directOptions?.length?'🎛️ Classic-Opts':'');
  document.getElementById('typePreview').innerHTML =
    '<span style="color:var(--text3)">' + group + '</span> → <strong>' + asset + '</strong>' +
    (archLabel ? ' <span style="font-size:.6875rem;color:var(--text3)">['+archLabel+']</span>' : '') +
    (cfg.archetype==='vibrating' ? '<br>⚡ Mode: '+vibratingMode+' | Intensity: '+vibratingIntensity : '') +
    (cfg.directOptions?.length ? '<br>🎛️ Option: '+cfg.directOptions[classicOptionSel] : '') +
    (hasTypeRecord && cfg.archetype!=='vibrating' ? '<br>TypeRecord: { '+Object.entries(tr).map(([k,v])=>k+':'+v).join(' ')+' }' : '') +
    (tightnessOn ? '<br>🔧 Difficulty: '+tightnessVal : '') +
    (lock ? '<br>🔒 '+lock : '') +
    '<br>' + (isOther&&memberNum ? '👥 Spieler #'+memberNum : '👤 Player (selbst)');
}


function encVal(val) {
  return typeof val === 'boolean' ? val : typeof val === 'number' ? val : JSON.stringify(val);
}

// ── Innerer Code-Block (ohne TARGET-Deklaration) ────
function buildItemInner({ group, asset, colors, tr, trStr, typeStr, propCode, craftStr, lock, lockParams, tightCode, delayOffset,
                          overridePriority, layerProperties, difficulty, property }) {
  const delay = delayOffset ?? 600;
  const BCX_LOCKS_L = ['LewdCrestPadlock','DeviousPadlock','LuziPadlock'];
  const REL_LOCKS_L = ['OwnerPadlock','LoversPadlock','MistressPadlock'];

  // ── Build the full property snapshot ────────────────────────────────────
  // Prefer 'property' (full snapshot from loader). Fall back to legacy fields.
  // We exclude layer-visual props from propB64 so we can set them AFTER ExtendedItemInit.
  // ExtendedItemInit resets LayerProperties → must be set after.
  const fullProp = property ? Object.assign({}, property) : null;
  // Merge legacy fields into fullProp if not already there
  if (!fullProp?.TypeRecord && tr && Object.keys(tr).length) {
    (fullProp ?? {})[0]; // just a guard
  }

  // Properties to apply BEFORE ExtendedItemInit (TypeRecord sets the variant)
  const preProp = {};
  const hasTr = tr && Object.keys(tr).length;
  if (hasTr) {
    preProp.TypeRecord = tr;
    preProp.Type = Object.entries(tr).map(([k,v]) => k+v).join('');
  }
  // Also include non-visual props from fullProp
  if (fullProp) {
    for (const [k,v] of Object.entries(fullProp)) {
      if (k !== 'TypeRecord' && k !== 'Type' && k !== 'OverridePriority' && k !== 'LayerProperties') {
        preProp[k] = v;
      }
    }
  }

  // Properties to apply AFTER ExtendedItemInit (visual layer overrides)
  const postProp = {};
  if (fullProp?.OverridePriority != null) postProp.OverridePriority = fullProp.OverridePriority;
  else if (overridePriority != null)      postProp.OverridePriority = overridePriority;
  if (fullProp?.LayerProperties)          postProp.LayerProperties  = fullProp.LayerProperties;
  else if (layerProperties)               postProp.LayerProperties  = layerProperties;

  const hasPreProp  = Object.keys(preProp).length > 0;
  const hasPostProp = Object.keys(postProp).length > 0;

  const preB64  = hasPreProp  ? btoa(unescape(encodeURIComponent(JSON.stringify(preProp))))  : null;
  const postB64 = hasPostProp ? btoa(unescape(encodeURIComponent(JSON.stringify(postProp)))) : null;

  // ── Lock code ────────────────────────────────────────────────────────────
  let lockCode = '';
  if (lock) {
    const isBcx = BCX_LOCKS_L.includes(lock);
    const isRel = REL_LOCKS_L.includes(lock);
    let extra = '';
    if (lockParams?.timer > 0)    extra += '\n      item.Property.RemoveTimer = Date.now() + ' + lockParams.timer + ';';
    if (lockParams?.combo)         extra += '\n      item.Property.CombinationNumber = ' + JSON.stringify(lockParams.combo) + ';';
    if (lockParams?.password)      extra += '\n      item.Property.Password = ' + JSON.stringify(lockParams.password) + ';';
    if (isRel) {
      extra += '\n      item.Property.LockMemberNumber = ' + (lockParams?.relMember || 'Player.MemberNumber') + ';';
      if (lockParams?.relTimer > 0) extra += '\n      item.Property.RemoveTimer = Date.now() + ' + lockParams.relTimer + ';';
    }
    const findLock = isBcx
      ? 'Asset.find(a => a.Name === ' + JSON.stringify(lock) + ' && a.Group?.Name === "ItemMisc") ?? Asset.find(a => a.Name === ' + JSON.stringify(lock) + ')'
      : 'Asset.find(a => a.Name === ' + JSON.stringify(lock) + ' && a.Group?.Name === "ItemMisc")';
    lockCode = '\n    const lockAsset = ' + findLock + ';\n'
      + '    if (lockAsset) {\n      InventoryLock(TARGET, item, { Asset: lockAsset }, Player.MemberNumber, true);'
      + extra + '\n      CharacterLoadCanvas(TARGET);\n    }';
  }

  // ── Generated code ───────────────────────────────────────────────────────
  let code = '  InventoryWear(TARGET, ' + JSON.stringify(asset) + ', ' + JSON.stringify(group) + ',\n'
    + '    ' + JSON.stringify(colors) + ', 0, null' + (craftStr || '') + '\n  );\n'
    + '  setTimeout(() => {\n'
    + '    const item = InventoryGet(TARGET, ' + JSON.stringify(group) + ');\n'
    + '    if (!item) return console.error("❌ Item nicht gefunden: ' + asset + '");\n'
    + '    item.Color = ' + JSON.stringify(colors) + ';\n'
    + '    item.Property = item.Property ?? {};\n';

  // STEP A: Apply pre-props (TypeRecord etc.) then ExtendedItemInit
  if (preB64) {
    code += '    Object.assign(item.Property, JSON.parse(decodeURIComponent(escape(atob(' + JSON.stringify(preB64) + ')))));\n';
  }
  if (hasTr) {
    code += '    try{ExtendedItemInit(TARGET,item,false,false);}catch(e){}\n';
  }

  // STEP B: Apply post-props (LayerProperties, OverridePriority) AFTER ExtendedItemInit
  // ExtendedItemInit resets these – must be set last
  if (postB64) {
    code += '    Object.assign(item.Property, JSON.parse(decodeURIComponent(escape(atob(' + JSON.stringify(postB64) + ')))));\n';
  }

  // Difficulty
  if (difficulty != null) {
    code += '    item.Difficulty = ' + Number(difficulty) + ';\n';
  }

  // Legacy propCode extra fields (modular archetype etc.)
  const legacyExtra = (propCode || '')
    .replace(/\s*item\.Property\s*=\s*item\.Property\s*\?\?\s*\{\};\s*/g, '')
    .replace(/\s*item\.Property\.(TypeRecord|Type)\s*=.*?;\s*/g, '');
  if (legacyExtra.trim()) code += legacyExtra + '\n';

  code += lockCode + '\n'
    + '    CharacterRefresh(TARGET);\n'
    + '    console.log("✅ ' + asset + ' fertig");\n'
    + '  }, ' + delay + ');';

  return code;
}

// ── Einzelnes Item (mit TARGET-Deklaration + Sync) ──
function buildItemCode({ group, asset, cfg, colors, tr, trStr, typeStr, propCode, craftStr, lock, lockParams, tightCode, isOther, memberNum,
                         property, overridePriority, layerProperties }) {
  const inner = buildItemInner({ group, asset, colors, tr, trStr, typeStr, propCode, craftStr, lock, lockParams, tightCode,
                                 property, overridePriority, layerProperties });
  const wrapped = isOther && memberNum
    ? inner + '\n  setTimeout(() => { ChatRoomCharacterUpdate(TARGET); }, 900);'
    : inner + '\n  setTimeout(() => { ServerPlayerAppearanceSync(); setTimeout(()=>{ ChatRoomCharacterUpdate(TARGET); },600); }, 900);';
  if (isOther && memberNum) {
    return 'const TARGET = ChatRoomCharacter.find(c => c.MemberNumber === ' + memberNum + ');\n'
      + 'if (!TARGET) { console.error("❌ Spieler #' + memberNum + ' nicht im Raum!"); } else {\n' + wrapped + '\n}';
  }
  return 'const TARGET = Player;\n' + wrapped;
}

// ══════════════════════════════════════════════════════
//  COPY
// ══════════════════════════════════════════════════════
function copyCode() {
  const ta = document.getElementById('codeOut');
  const text = ta.value;
  const btn = document.getElementById('copyBtn');
  navigator.clipboard.writeText(text).then(() => {
    btn.textContent = '✅ Kopiert!'; btn.classList.add('copied');
    setTimeout(()=>{ btn.textContent='📋 Code kopieren'; btn.classList.remove('copied'); }, 2000);
  }).catch(() => {
    // Fallback für ältere Browser
    ta.select(); document.execCommand('copy');
    btn.textContent = '✅ Kopiert!'; btn.classList.add('copied');
    setTimeout(()=>{ btn.textContent='📋 Code kopieren'; btn.classList.remove('copied'); }, 2000);
  });
}

// ══════════════════════════════════════════════════════
//  OUTFIT BUILDER
// ══════════════════════════════════════════════════════
function openOutfit()  { switchTab('outfit'); }
function closeOutfit() { switchTab('items'); }
function clearOutfit() { OUTFIT = []; renderOutfitList(); _autoOutfitCode(); }

function addToOutfit() {
  if (!CURRENT) return;
  const { group, asset, cfg } = CURRENT;

  const tr = {};
  for (const key in (cfg.typeKeys||{})) {
    const sel = [...dimSelected[key]].sort((a,b)=>a-b);
    tr[key] = dimMode[key]==='multi' ? sel.reduce((acc,i)=>acc+Math.pow(2,i),0) : (sel[0]??0);
  }
  const trStr   = JSON.stringify(tr);
  const typeStr = Object.entries(tr).map(([k,v])=>`${k}${v}`).join('');
  const colors  = getColors();

  let propCode = '';
  for (const key in (cfg.typeKeys||{})) {
    for (const idx of dimSelected[key]) {
      const sp = dimSubProps[key]?.[idx]||{};
      for (const [prop,val] of Object.entries(sp)) {
        if (val!=null) propCode += `\n    item.Property.${prop} = ${encVal(val)};`;
      }
    }
  }
  for (const [prop,val] of Object.entries(globalPropVals)) {
    if (val!=null) propCode += `\n    item.Property.${prop} = ${encVal(val)};`;
  }

  const lock = document.getElementById('lockType').value;
  const isRel = REL_LOCKS.includes(lock);
  let lockParams = { timer:0, combo:'', password:'', relMember:0, relTimer:0 };
  if (lock) {
    if (lock.includes('Timer')&&!isRel) {
      const h=parseInt(document.getElementById('timerH').value)||0;
      const m=parseInt(document.getElementById('timerM').value)||0;
      const s=parseInt(document.getElementById('timerS').value)||0;
      lockParams.timer=(h*3600+m*60+s)*1000;
    }
    if (lock==='CombinationPadlock') lockParams.combo=document.getElementById('comboCode').value||'1234';
    if (PW_LOCKS.includes(lock))     lockParams.password=document.getElementById('lockPassword').value||'1234';
    if (isRel) {
      lockParams.relMember=parseInt(document.getElementById('relMemberNum').value)||0;
      lockParams.relTimer=(parseInt(document.getElementById('relTimerH').value)||0)*3600*1000;
    }
  }

  const craftName = document.getElementById('craftName').value.trim();
  const craftDesc = document.getElementById('craftDesc').value.trim();
  const craftProp = document.getElementById('craftProp').value;
  const craftStr = craftName ? `,\n  {\n    Name: ${JSON.stringify(craftName)},\n    Description: ${JSON.stringify(craftDesc)},\n    Property: "${craftProp}",\n    Color: ${JSON.stringify(colors[0]==='Default'?'#808080':colors[0])},\n    Lock: "", Item: ${JSON.stringify(asset)}, Private: false, MemberNumber: Player.MemberNumber,\n  }` : '';

  const isOther   = document.getElementById('targetMode').value === 'other';
  const memberNum = parseInt(document.getElementById('targetMember')?.value)||0;


  // ── Konflikt-Check: Neues Item blockt existierende Outfit-Slots ──────────
  if (cfg) {
    const blockedByAsset = new Set(cfg.block || []);

    // Optionen-Block: aktiv für gerade gewählte Optionen
    const blockedByOptions = new Set();
    for (const key in (cfg.typeKeys || {})) {
      for (const idx of (dimSelected[key] || new Set())) {
        const opt = cfg.typeKeys[key][idx];
        for (const b of (opt?.block || [])) blockedByOptions.add(b);
      }
    }
    const allBlocked = new Set([...blockedByAsset, ...blockedByOptions]);

    // Vorhandene Items die durch das neue blockiert würden
    const conflicts = OUTFIT.filter(item => allBlocked.has(item.group));
    if (conflicts.length > 0) {
      const src = blockedByAsset.size ? 'Asset-Block' : 'Options-Block';
      const msg =
        `⚠️ Slot-Konflikt!\n\n` +
        `„${asset}" (${group}) hat Block-Gruppen [${src}]:\n` +
        `${[...allBlocked].map(b => '  • ' + b).join('\n')}\n\n` +
        `Folgende Items würden dadurch entfernt:\n` +
        `${conflicts.map(i => `  • ${i.group}  →  „${i.asset}"`).join('\n')}\n\n` +
        `→ OK = Trotzdem hinzufügen   → Abbrechen = Nichts ändern`;
      if (!confirm(msg)) return;
    }

    // Umgekehrter Check: existierende Items blocken das neue
    const blockedByExisting = [];
    for (const existing of OUTFIT) {
      const eb = new Set(existing.cfg?.block || []);
      for (const key in (existing.cfg?.typeKeys || {})) {
        const selVal = (existing.tr || {})[key];
        if (selVal != null) {
          const opts = existing.cfg.typeKeys[key] || [];
          for (let idx = 0; idx < opts.length; idx++) {
            const isSel = (selVal & Math.pow(2, idx)) > 0 || selVal === idx;
            if (isSel) for (const b of (opts[idx]?.block || [])) eb.add(b);
          }
        }
      }
      if (eb.has(group)) blockedByExisting.push(existing);
    }
    if (blockedByExisting.length > 0) {
      const msg =
        `⚠️ Umgekehrter Konflikt!\n\n` +
        `Folgende Outfit-Items blockieren „${asset}" (${group}):\n` +
        `${blockedByExisting.map(i => `  • „${i.asset}" (${i.group})`).join('\n')}\n\n` +
        `Das bedeutet: „${asset}" würde von BC wieder entfernt.\n\n` +
        `→ OK = Trotzdem hinzufügen   → Abbrechen = Nichts ändern`;
      if (!confirm(msg)) return;
    }
  }

  // Alles, was der Item Manager einstellt, als echte Felder mitgeben (property, difficulty, craft …): der Outfit-Code und die
  // Profile lesen nur diese – propCode/tightCode/craftStr sind reine Text-Schnipsel für den Einzel-Code.
  const rec = _itemManagerAktuell();
  if (rec.fehler.length) { showStatus('❌ Erweitert: ' + rec.fehler.join(' · '), 'error'); return; }

  OUTFIT.push({
    group, asset, cfg, colors, tr: rec.tr, trStr, typeStr, propCode, craftStr,
    lock, lockParams,
    tightCode: tightnessOn ? `\n    item.Difficulty=${tightnessVal};` : '',
    isOther, memberNum,
    label: `${asset} (${group})`,
    property: rec.property, difficulty: rec.difficulty, craft: rec.craft, directOption: rec.directOption,
    ...(rec.lockMember ? { lockMember: rec.lockMember } : {}),
  });

  _autoOutfitCode();
}


function renderOutfitList() {
  const list = document.getElementById('outfitList');
  const q = (document.getElementById('outfitItemSearch')?.value || '').toLowerCase();
  const visItems = OUTFIT.map((item, i) => ({...item, _origIdx: i}))
                         .filter(item => !q || item.asset?.toLowerCase().includes(q) || item.group?.toLowerCase().includes(q));
  if (!visItems.length) {
    list.innerHTML = OUTFIT.length
      ? '<div class="outfit-empty-hint">🔍 Keine Treffer.</div>'
      : '<div class="outfit-empty-hint">Noch keine Items.<br>Konfiguriere ein Item im <strong>Item Manager</strong> und klicke <strong>„👗 Outfit"</strong>.</div>';
    return;
  }
  list.innerHTML = '';
  visItems.forEach(item => {
    const i = item._origIdx;
    const row = document.createElement('div');
    row.className = 'outfit-item-row';
    row.innerHTML = `
      <div style="flex:1">
        <div class="outfit-item-name">${item.asset}</div>
        <div class="outfit-item-group">${item.group}${item.lock ? ' | 🔒 '+item.lock : ''}${Object.keys(item.tr||{}).length ? ' | '+item.typeStr : ''}</div>
      </div>
      <div style="display:flex;gap:5px;align-items:center">
        <button class="btn btn-primary" style="padding:3px 8px;font-size:.75rem" onclick="moveOutfitItem(${i},-1)">↑</button>
        <button class="btn btn-primary" style="padding:3px 8px;font-size:.75rem" onclick="moveOutfitItem(${i},1)">↓</button>
        <button class="btn btn-red" style="padding:3px 7px;font-size:.75rem" onclick="removeOutfitItem(${i})">✕</button>
      </div>`;
    list.appendChild(row);
  });
}

function removeOutfitItem(i) { OUTFIT.splice(i,1); renderOutfitList(); _autoOutfitCode(); }
function moveOutfitItem(i, d) {
  const j = i + d;
  if (j < 0 || j >= OUTFIT.length) return;
  [OUTFIT[i], OUTFIT[j]] = [OUTFIT[j], OUTFIT[i]];
  renderOutfitList();
  _autoOutfitCode();
}

function generateOutfitCode() {
  const code = _outfitCodeBauen({});
  if (code != null) document.getElementById('outfitCode').value = code;
}

// Baut den Outfit-Code aus OUTFIT (ohne das Textfeld anzufassen).
// opts.ohneSchloesser: für Screenshot-Durchläufe – "bei Screenshots wird nie ein Schloss angelegt"
// (wie im Bundle-Pfad _lockSpielLogik, cfg.BILD). Dann fehlen sowohl das InventoryLock als auch die
// Schloss-Eigenschaften im gespeicherten Item-Snapshot (LockedBy …): Mods wie AFC und DOGS registrieren
// Schlösser selbst, sobald sie eins am Charakter sehen (AFC schon bei jedem CharacterRefresh) – das
// zeigte sich als Meldung "…Heart Padlock protection is temporarily disabled" und AFC_HeartLock-Updates.
function _outfitCodeBauen(opts) {
  const ohneSchloesser = !!(opts && opts.ohneSchloesser);
  if (!OUTFIT.length) return null;
  const isOther   = _outfitTargetNum !== null;
  const memberNum = _outfitTargetNum ?? 0;

  let code = '// ═══════════════════════════════════════════\n//  OUTFIT – ' + OUTFIT.length + ' Items';
  if (isOther) code += ' \u2192 Spieler #' + memberNum;
  code += '\n// ═══════════════════════════════════════════\n';

  // TARGET
  if (isOther && memberNum) {
    code += 'const TARGET = ChatRoomCharacter.find(c => c.MemberNumber === ' + memberNum + ');\n'
          + 'if (!TARGET) { console.error("\u274C Spieler #' + memberNum + ' nicht im Raum!"); throw new Error("TARGET"); }\n';
  } else {
    code += 'const TARGET = Player;\n';
  }

  // Strip + helper \u2013 unver\u00e4nderte Haargruppen aus dem Strip ausnehmen
  const _khg = _currentProfileKeepHairGroups;
  let stripFilter = 'i?.Asset?.Group?.AllowNone === false';
  if (_khg.length) {
    stripFilter += '||new Set(' + JSON.stringify(_khg) + ').has(i?.Asset?.Group?.Name??"")';
  }
  // Standard-Haar Fallback (nur du selbst): Haargruppen, die das Profil nicht setzt. Das gerade getragene Standard-Haar wird
  // vor dem Strip gemerkt – so kommt nach Standard 2 oder 3 nicht das Haar aus Standard 1 zurück.
  // Bringt das Outfit eigene Haare mit, kommen nur die Gruppen zurück, die beim Speichern als Standard herausgefallen sind
  // (keepHairGroups) – sonst läge dein Standard-Haar über den Haaren des Looks.
  const eigeneHaare = OUTFIT.some(i => _istHaarModell(i.group));
  const rueckfall = isOther ? [] : _standardHaarRueckfall()
    .filter(([g]) => !OUTFIT.some(i => i.group === g) && (!eigeneHaare || _khg.includes(g)));
  if (rueckfall.length) {
    const fb64 = btoa(unescape(encodeURIComponent(JSON.stringify(rueckfall))));
    code += 'const _STD=JSON.parse(decodeURIComponent(escape(atob(' + JSON.stringify(fb64) + '))));\n'
          + 'const _STD_AN=_STD.map(function(h){const i=InventoryGet(TARGET,h[0]);return i&&h[3].indexOf(i.Asset.Name)>=0?i:null;});\n';
  }

  code += '// \u2500\u2500 Strip \u2500\u2500\n'
        + 'TARGET.Appearance = TARGET.Appearance.filter(i => ' + stripFilter + ');\n'
        + '// \u2500\u2500 Helper \u2500\u2500\n'
        + 'function _ws(name,grp,col,preB64,ext,diff){\n'
        + '  InventoryWear(TARGET,name,grp,col,0,null,null,false);\n'
        + '  const it=InventoryGet(TARGET,grp);\n'
        + '  if(!it)return console.error("\u274C "+name);\n'
        + '  it.Color=col; it.Property=it.Property??{};\n'
        + '  if(preB64)Object.assign(it.Property,JSON.parse(decodeURIComponent(escape(atob(preB64)))));\n'
        + '  if(ext)try{ExtendedItemInit(TARGET,it,false,false);}catch(e){}\n'
        + '  it.Difficulty=diff??0;\n'
        + '}\n'
        + '// \u2500\u2500 Items \u2500\u2500\n';

  const BCX_LOCKS_L = ['LewdCrestPadlock','DeviousPadlock','LuziPadlock'];
  const REL_LOCKS_L = ['OwnerPadlock','LoversPadlock','MistressPadlock'];

  // Standard BC hair groups must be applied LAST so mods like 新前発_Luzi
  // (which internally reset HairFront/HairBack when worn) can't overwrite them.
  const _stdHairLast = new Set(['HairFront','HairBack','HairSide','HairFront2','HairBack2']);
  const _sortedOutfit = [...OUTFIT].sort((a, b) => {
    const aLast = _stdHairLast.has(a.group);
    const bLast = _stdHairLast.has(b.group);
    return aLast === bLast ? 0 : aLast ? 1 : -1;
  });

  _sortedOutfit.forEach((item, i) => {
    const { group, asset, colors, tr, property, overridePriority, layerProperties, difficulty, lock, lockParams, craft, _bodyOnly } = item;

    // Pre-props: TypeRecord + all non-visual properties
    const preProp = {};
    const fullProp = property ? Object.assign({}, property) : null;
    const hasTr = tr && Object.keys(tr).length;
    if (hasTr) { preProp.TypeRecord = tr; preProp.Type = Object.entries(tr).map(([k,v]) => k+v).join(''); }
    if (fullProp) {
      for (const [k,v] of Object.entries(fullProp)) {
        if (k !== 'TypeRecord' && k !== 'Type' && k !== 'OverridePriority' && k !== 'LayerProperties') preProp[k] = v;
      }
    }
    if (ohneSchloesser) {
      // Schloss-Eigenschaften raus (wie ohneSchloss() in _lockSpielLogik); der Rest des Items bleibt
      _LOCK_PROP_KEYS.forEach(k => { delete preProp[k]; });
      if (/Padlock$/.test(String(preProp.Name || ''))) delete preProp.Name;
      if (Array.isArray(preProp.Effect)) preProp.Effect = preProp.Effect.filter(e => e !== 'Lock');
    }
    // Post-props: OverridePriority + LayerProperties (must apply AFTER ExtendedItemInit)
    const postProp = {};
    if (fullProp?.OverridePriority != null) postProp.OverridePriority = fullProp.OverridePriority;
    else if (overridePriority != null)      postProp.OverridePriority = overridePriority;
    if (fullProp?.LayerProperties)          postProp.LayerProperties  = fullProp.LayerProperties;
    else if (layerProperties)               postProp.LayerProperties  = layerProperties;

    const hasPreProp  = Object.keys(preProp).length > 0;
    const hasPostProp = Object.keys(postProp).length > 0;
    const preB64  = hasPreProp  ? btoa(unescape(encodeURIComponent(JSON.stringify(preProp))))  : null;
    const postB64 = hasPostProp ? btoa(unescape(encodeURIComponent(JSON.stringify(postProp)))) : null;

    code += '// ' + (i+1) + '. ' + asset + ' (' + group + ')' + (_bodyOnly ? ' [Körper-Eigenschaft]' : '') + '\n';

    if (_bodyOnly) {
      // Body-group slot: item already exists (AllowNone===false), just patch properties
      const allProp = Object.assign({}, preProp, postProp);
      if (Object.keys(allProp).length > 0) {
        const allB64 = btoa(unescape(encodeURIComponent(JSON.stringify(allProp))));
        code += '{\n  const _bi=InventoryGet(TARGET,' + JSON.stringify(group) + ');\n'
              + '  if(_bi){_bi.Property=_bi.Property??{};Object.assign(_bi.Property,JSON.parse(decodeURIComponent(escape(atob(' + JSON.stringify(allB64) + ')))));\n'
              + '  try{CharacterRefreshSource(_bi,TARGET,false);}catch(e){}}\n}\n';
      }
    } else {
      code += '_ws(' + JSON.stringify(asset) + ',' + JSON.stringify(group) + ','
            + JSON.stringify(colors) + ','
            + (preB64 ? JSON.stringify(preB64) : 'null') + ','
            + (hasTr ? 'true' : 'false') + ','
            + (difficulty ?? 0) + ');\n';

      // Craft (Name, Beschreibung, Eigenschaft …): wie in den anderen Wegen NACH dem Anziehen direkt am Item setzen – nicht als
      // 7. Parameter von InventoryWear, das würde BC als Crafting-Rezept auswerten (u. a. ein Craft-Schloss anlegen).
      // Ohne diesen Schritt kam das Item ohne Namen und Beschreibung im Spiel an.
      if (craft && typeof craft === 'object' && craft.Name) {
        const craftB64 = btoa(unescape(encodeURIComponent(JSON.stringify(craft))));
        code += '{ const _ci=InventoryGet(TARGET,' + JSON.stringify(group) + ');\n'
              + '  if(_ci){ _ci.Craft=JSON.parse(decodeURIComponent(escape(atob(' + JSON.stringify(craftB64) + '))));\n'
              + '    if(_ci.Craft.MemberNumber==null&&TARGET===Player){_ci.Craft.MemberNumber=Player.MemberNumber;'
              + 'if(_ci.Craft.MemberName==null&&typeof Player.Name==="string")_ci.Craft.MemberName=Player.Name;} } }\n';
      }

      // Einfache Option (z. B. Knebel-Variante) wie im Einzel-Code: erst die Option setzen, danach die Farbe erneut (TypedItem überschreibt sie)
      if (item.directOption) {
        code += '{ const _di=InventoryGet(TARGET,' + JSON.stringify(group) + ');\n'
              + '  try{ TypedItemSetOptionByName(TARGET,_di,' + JSON.stringify(item.directOption) + '); _di.Color=' + JSON.stringify(colors) + '; }catch(e){} }\n';
      }

      // Post-props (OverridePriority / LayerProperties)
      if (hasPostProp) {
        code += 'Object.assign(InventoryGet(TARGET,' + JSON.stringify(group) + ').Property,'
              + 'JSON.parse(decodeURIComponent(escape(atob(' + JSON.stringify(postB64) + ')))));\n';
      }
    }

    // Lock (synchronous) – nicht bei Screenshot-Durchläufen
    if (lock && !ohneSchloesser) {
      const isBcx = BCX_LOCKS_L.includes(lock);
      const isRel = REL_LOCKS_L.includes(lock);
      const findLock = isBcx
        ? 'Asset.find(a=>a.Name===' + JSON.stringify(lock) + '&&a.Group?.Name==="ItemMisc")??Asset.find(a=>a.Name===' + JSON.stringify(lock) + ')'
        : 'Asset.find(a=>a.Name===' + JSON.stringify(lock) + '&&a.Group?.Name==="ItemMisc")';
      code += '{\n  const _li=InventoryGet(TARGET,' + JSON.stringify(group) + ');\n'
            + '  const _la=' + findLock + ';\n'
            // InventoryLock(..., true) ruft CharacterRefresh(C, true) auf - fuer den eigenen Charakter ein
            // AccountUpdate pro gesperrtem Item (15 Schloesser = 15 Pushes in einer Millisekunde, das loeste
            // "ErrorRateLimited" aus). Darum Update=false; was BC bei true zusaetzlich tut (Timer des Schlosses
            // setzen) steht eine Zeile darunter, der Push kommt gesammelt am Ende (Refresh + verzoegerter Sync).
            + '  if(_la&&_li){\n    InventoryLock(TARGET,_li,{Asset:_la},Player.MemberNumber,false);\n'
            + '    if(_la.RemoveTimer>0&&typeof TimerInventoryRemoveSet==="function")TimerInventoryRemoveSet(TARGET,' + JSON.stringify(group) + ',_la.RemoveTimer);\n';
      if (lockParams?.timer > 0)    code += '    _li.Property.RemoveTimer=Date.now()+' + lockParams.timer + ';\n';
      if (lockParams?.combo)         code += '    _li.Property.CombinationNumber=' + JSON.stringify(lockParams.combo) + ';\n';
      if (lockParams?.password)      code += '    _li.Property.Password=' + JSON.stringify(lockParams.password) + ';\n';
      if (isRel) {
        code += '    _li.Property.LockMemberNumber=' + (lockParams?.relMember || 'Player.MemberNumber') + ';\n';
        if (lockParams?.relTimer > 0) code += '    _li.Property.RemoveTimer=Date.now()+' + lockParams.relTimer + ';\n';
      }
      code += '  }\n}\n';
    }
    code += '\n';
  });

  // Single refresh + deferred sync \u2014 all items applied with push=false above,
  // so ONE combined sync after a short pause avoids BC rate-limit.
  // Standard-Haar Fallback: leer gebliebene Haargruppen wiederherstellen (siehe oben vor dem Strip)
  if (rueckfall.length) {
    code += '// \u2500\u2500 Standard-Haare Fallback (falls Gruppe nach Strip leer) \u2500\u2500\n'
          + '_STD.forEach(function(h,n){if(InventoryGet(TARGET,h[0]))return;'
          + 'if(_STD_AN[n])TARGET.Appearance.push(_STD_AN[n]);else InventoryWear(TARGET,h[1],h[0],h[2],0,null,null,false);});\n';
  }

  // Sync-Strategie: zwei schwere Server-Calls mit Abstand um Rate-Limit zu vermeiden.
  // AccountUpdate (ServerPlayerAppearanceSync) zuerst, dann 600ms sp\u00e4ter ChatRoomCharacterUpdate.
  // F\u00fcr fremde Targets reicht ChatRoomCharacterUpdate allein.
  let syncCode;
  if (isOther && memberNum) {
    syncCode = 'setTimeout(()=>{ ChatRoomCharacterUpdate(TARGET); console.log("\u2705 Outfit fertig!"); },2500);\n';
  } else {
    syncCode = 'setTimeout(()=>{\n'
             + '  ServerPlayerAppearanceSync();\n'
             + '  setTimeout(()=>{ ChatRoomCharacterUpdate(TARGET); console.log("\u2705 Outfit fertig!"); },600);\n'
             + '},2500);\n';
  }
  code += '// \u2500\u2500 Einmaliger Refresh + Sync (Rate-Limit-sicher) \u2500\u2500\n'
        + 'CharacterRefresh(TARGET,false,false);\n'
        + syncCode;

  return code;
}

function copyOutfitCode() {
  const ta = document.getElementById('outfitCode');
  navigator.clipboard.writeText(ta.value).then(() => {
    showStatus('✅ Outfit-Code kopiert!', 'success');
  }).catch(() => {
    ta.select(); document.execCommand('copy');
    showStatus('✅ Outfit-Code kopiert!', 'success');
  });
}

// ══════════════════════════════════════════════════════
//  OUTFIT-PROFILE
// ══════════════════════════════════════════════════════
function openProfiles()  { switchTab('outfit'); renderProfileList(); }
function closeProfiles() { switchTab('outfit'); }

function saveProfile() {
  if (!OUTFIT.length) { showStatus('❌ Erst Outfit-Items hinzufügen!', 'error'); return; }
  const name = document.getElementById('profileNameInput').value.trim();
  if (!name) { showStatus('❌ Profilname eingeben!', 'error'); return; }
  // Wie in allen anderen Speicherwegen nachfragen, statt ein vorhandenes
  // Profil stillschweigend zu ersetzen.
  if (PROFILES[name] && !confirm('Profil "' + name + '" existiert bereits. Überschreiben?')) return;

  // Nur die nötigen Felder speichern – cfg/propCode/craftStr sind zu groß (localStorage-Limit)
  const SAVE_KEYS = ['group','asset','colors','tr','trStr','typeStr','tightCode','lock','lockParams','isOther','memberNum','label',
                     'property','difficulty','craft','directOption','lockMember'];
  const stripped = OUTFIT.map(item => {
    const out = {};
    SAVE_KEYS.forEach(k => { if (item[k] !== undefined) out[k] = item[k]; });
    return out;
  });

  const curseKeys = PROFILES[name]?.curseKeys;   // Verknüpfung zu Craft & Curse bleibt beim Überschreiben
  PROFILES[name] = { name, date: new Date().toLocaleDateString('de-DE'), items: stripped, ...(curseKeys ? { curseKeys } : {}) };

  try {
    _saveProfiles();
    renderProfileList();
    document.getElementById('profileNameInput').value = '';
    showStatus('✅ Profil "' + name + '" gespeichert (' + stripped.length + ' Items)', 'success');
  } catch(e) {
    showStatus('❌ Speichern fehlgeschlagen: ' + e.message, 'error');
  }
}

let _currentProfileKeepHairGroups = []; // gesetzt von loadProfile, genutzt von generateOutfitCode

function loadProfile(name) {
  const profile = PROFILES[name];
  if (!profile) return;
  _currentProfileKeepHairGroups = profile.keepHairGroups ?? [];

  if (!Object.keys(CACHE).length) {
    showStatus('❌ Cache nicht geladen! Erst Dump-Script ausführen und Cache importieren.', 'error');
    return;
  }

  const restored = [];
  for (const item of profile.items) {
    const cfg = CACHE[item.group]?.[item.asset];
    if (!cfg) console.warn('⚠️ Item nicht im Cache: ' + item.group + '/' + item.asset);

    const tr = (item.tr && typeof item.tr === 'object' && Object.keys(item.tr).length) ? item.tr : null;

    let craftStr = '';
    const craft = item.craft;
    if (craft && craft.Name) {
      const craftCol = Array.isArray(item.colors) ? item.colors[0] : (item.colors ?? '#808080');
      craftStr = ',\n  {\n    Name: ' + JSON.stringify(craft.Name)
               + ',\n    Description: ' + JSON.stringify(craft.Description ?? '')
               + ',\n    Property: ' + JSON.stringify(craft.Property ?? 'Normal')
               + ',\n    Color: ' + JSON.stringify(craftCol === 'Default' ? '#808080' : craftCol)
               + ',\n    Lock: "", Item: ' + JSON.stringify(item.asset)
               + ', Private: ' + (craft.Private ? 'true' : 'false')
               + ', MemberNumber: Player.MemberNumber,\n  }';
    }

    // Eingestellte Schloss-Werte (Timer, Kombination, Passwort, Besitzer) aus dem Profil übernehmen – sonst wirken sie nie
    const lockParams = Object.assign({ timer: 0, combo: '', password: '', relMember: 0, relTimer: 0 },
      (item.lockParams && typeof item.lockParams === 'object') ? item.lockParams : {});
    if (!lockParams.relMember) lockParams.relMember = item.lockMember || 0;

    restored.push({
      ...item,
      cfg:              cfg ?? {},
      propCode:         '',
      craftStr,
      lockParams,
      trStr:            tr ? JSON.stringify(tr) : '{}',
      typeStr:          tr ? Object.entries(tr).map(([k,v]) => k+v).join('') : '',
      property:         item.property ?? null,
      overridePriority: item.overridePriority ?? null,
      layerProperties:  item.layerProperties  ?? null,
      difficulty:       item.difficulty       ?? null,
    });
  }

  OUTFIT = restored;
  _autoOutfitCode();
  showStatus('✅ Profil "' + name + '" geladen (' + restored.length + ' Items)', 'success');
}

// Ein Profil komplett entfernen: Daten, Bild, Favorit und Tags. Nur hinter bestätigten Aufrufern verwenden.
function _profilEntfernen(name) {
  delete PROFILES[name];
  if (PROFILE_SCREENSHOTS[name]) { delete PROFILE_SCREENSHOTS[name]; _bildKeyWeg('profile', name); _saveProfileScreenshots(); }
  else if (_hatBild('profile', name)) { _bildKeyWeg('profile', name); idbScreenshotDelete('profile', name); }   // Bild war noch nicht im Speicher
  if (PROFILE_FAVS.has(name)) {
    PROFILE_FAVS.delete(name);
    _kleinSpeichern('BC_PROFILE_FAVS_v1', PROFILE_FAVS);
  }
  if (PROFILE_TAGS[name]) { delete PROFILE_TAGS[name]; _saveProfileTags(); }
}

function deleteProfile(name) {
  if (!confirm('Profil "' + name + '" löschen?')) return;
  // Hat das Profil Kopien/ein Original, ändern sich ORG/DUP-Abzeichen anderer Karten → dann komplett neu zeichnen
  let hatKopien = true;
  try { hatKopien = [..._getProfileDuplicates().values()].some(names => names.includes(name)); } catch (e) {}
  _profilEntfernen(name);
  _saveProfiles();
  if (hatKopien || !_profilKarteAusListe(name)) renderProfileList();
}

// Die Karte eines gelöschten Profils aus der gezeichneten Liste nehmen, ohne alles neu zu bauen.
// true = erledigt (auch wenn keine Karte zu sehen war); false = komplett neu zeichnen.
function _profilKarteAusListe(name) {
  const el = document.getElementById('profileListEl');
  if (!el || !Array.isArray(el._profileKeys) || !el._profileKeys.length) return false;
  if (el._profilFrei) return true;   // Tab verlassen, DOM leer: beim Zurückkommen wird alles neu gezeichnet
  const slot = Object.keys(_profileNameMap).find(k => _profileNameMap[k] === name);
  const card = slot ? document.getElementById('prow_' + slot.slice(2)) : null;
  // Keine Karte: nicht in der Liste ODER (portionsweise) noch nicht gezeichnet – dann überspringt _profilBlockHtml das gelöschte Profil später
  if (!card) return true;
  return _profilKarteEntfernen(el, card);
}

// ── Profile name map for safe event binding ───────────
const _profileNameMap = {}; // slotKey → profileName

// ── Profil-Duplikat-Erkennung ─────────────────────────
// Der Fingerabdruck wird je Profil gemerkt (solange Items und Code dieselben sind). Vorher wurde er bei JEDEM Zeichnen der
// Liste für alle Profile neu berechnet (Sortieren mit localeCompare, mehrfach) – bei 2000 Profilen ~80 ms nur dafür.
const _profilFpCache = new WeakMap();   // Profil-Objekt → { items, len, oc, fp }
function _profileFingerprint(p) {
  if (!p) return '';
  const items = p.items, len = items ? items.length : -1;
  const c = _profilFpCache.get(p);
  if (c && c.items === items && c.len === len && c.oc === p._outfitCode) return c.fp;
  let fp;
  if (p._outfitCode) {
    fp = 'oc:' + p._outfitCode.trim();   // Outfit-Code Profile: Code-String als Fingerprint
  } else {
    // Normal-Profile: sortierte Group/Asset-Paare (Reihenfolge der Items ist egal)
    fp = (items || []).map(i => (i.group || '') + '/' + (i.asset || '')).sort().join('|');
  }
  _profilFpCache.set(p, { items, len, oc: p._outfitCode, fp });
  return fp;
}

function _getProfileDuplicates() {
  // Gibt Map<fingerprint → [name, ...]> zurück (nur Gruppen mit >1 Eintrag)
  const fpMap = new Map();
  Object.entries(PROFILES).forEach(([name, p]) => {
    const fp = _profileFingerprint(p);
    if (!fp) return;
    if (!fpMap.has(fp)) fpMap.set(fp, []);
    fpMap.get(fp).push(name);
  });
  const dupeGroups = new Map();
  fpMap.forEach((names, fp) => { if (names.length > 1) dupeGroups.set(fp, names); });
  return dupeGroups;
}

// Ein Profil gilt als "old", wenn sein Owner per (old) im Namen oder über die Alt-Markierung (🔘 (old)) markiert ist
function _profileIstOld(name) {
  const owner = _profileOwnerOf(name);
  // Beim erneuten Speichern desselben Namens hängt das Tool "v2", "v3" … an (_uniqueProfileName): "Kleid - Mia" → "Kleid - Miav2".
  // Solche Profile zählen wie (old)-Profile als alte Kopie.
  return PROFILE_ALT_OWNERS.has(owner) || /\(old\)/i.test(owner) || /v([2-9]|\d{2,})$/i.test(String(name).trim());
}

// Was "Duplikate entfernen" löschen darf: nur KOPIEN (DUP – das Original, ORG, bleibt immer), die als (old) markiert sind
// oder auf v2/v3 … enden.
// Duplikate bei aktuellen Profilen werden nie angefasst.
// Genauer als der Fingerabdruck der Duplikat-Erkennung (nur Gruppe/Asset): auch Farben, Variante, Craft-Name und Schloss
function _profilInhaltSig(p) {
  if (p && p._outfitCode) return 'oc:' + String(p._outfitCode).trim();
  return (p && p.items ? p.items : []).map(i => JSON.stringify([i.group, i.asset, i.colors ?? null, _trVonItem(i), i.craft?.Name ?? null, i.lock ?? null])).sort().join('|');
}
// Vom Nutzer als alt markiert ("(old)" im Namen oder 🔘-Markierung) – im Gegensatz zu "v2/v3", das das Tool beim erneuten Speichern vergibt
function _profileOldMarkiert(name) {
  const owner = _profileOwnerOf(name);
  return PROFILE_ALT_OWNERS.has(owner) || /\(old\)/i.test(owner);
}
function _profileOldDuplikate(gruppen) {
  const weg = [];
  (gruppen || _getProfileDuplicates()).forEach(names => {
    const behalten = [names[0]];
    names.slice(1).forEach(n => {
      if (!_profileIstOld(n)) { behalten.push(n); return; }
      // "(old)" hat der Nutzer selbst gesetzt. "v2/v3" entsteht automatisch – dahinter kann eine echte Variante stecken (andere Farben,
      // anderes Craft …): nur löschen, wenn der Inhalt genau dem eines behaltenen Profils entspricht.
      const gleich = () => behalten.some(b => _profilInhaltSig(PROFILES[b]) === _profilInhaltSig(PROFILES[n]));
      if (_profileOldMarkiert(n) || gleich()) weg.push(n); else behalten.push(n);
    });
  });
  return weg;
}

function removeProfileDuplicates() {
  const _weg = _profileOldDuplikate();
  if (!_weg.length) { showStatus('✅ Keine Duplikate mit (old) oder v2/v3 gefunden', 'success'); return; }
  if (!confirm(_weg.length + ' doppelte (old)/v2-Profile löschen?\n\n'
      + _weg.slice(0, 12).join('\n')
      + (_weg.length > 12 ? '\n… und ' + (_weg.length - 12) + ' weitere' : '')
      + '\n\nDas Original (ORG) bleibt jeweils erhalten. Das lässt sich nicht rückgängig machen.')) return;
  _weg.forEach(_profilEntfernen);
  _saveProfiles();
  renderProfileList();
  showStatus('🗑️ ' + _weg.length + ' doppelte (old)/v2-Profile entfernt', 'success');
}

function _profileDupSets() {
  // Gibt {dupSet, orgSet} zurück
  // orgSet: erstes Vorkommen einer Gruppe (hat Kopien)
  // dupSet: alle weiteren Vorkommen
  const dupSet = new Set();
  const orgSet = new Set();
  _getProfileDuplicates().forEach(names => {
    orgSet.add(names[0]);
    names.slice(1).forEach(n => dupSet.add(n));
  });
  return { dupSet, orgSet };
}

// Compat-Alias für bestehende Aufrufe
function _profileDupSet() { return _profileDupSets().dupSet; }

function _profileSortKey(name) {
  // Split on " - " or "- " (with or without leading space)
  const parts = name.split(/\s*-\s+/);
  const owner = parts.length > 1 ? parts[parts.length - 1].toLowerCase() : '';
  return owner + '\x00' + name.toLowerCase();
}

function _profileOwnerOf(name) {
  const parts = name.split(/\s*-\s+/);
  return parts.length > 1 ? parts[parts.length - 1].trim() : '– Ohne Zuordnung –';
}

function _profileShortName(name, owner) {
  // Entfernt " - Owner" am Ende (ohne für jede Karte einen neuen regulären Ausdruck zu bauen)
  if (!owner || !name.endsWith(owner)) return name.trim() || name;
  const kopf = name.slice(0, name.length - owner.length);
  return /\s*-\s+$/.test(kopf) ? (kopf.replace(/\s*-\s+$/, '').trim() || name) : (name.trim() || name);
}

// ── Profile Edit Mode State ───────────────────────────
let _profileEditMode = null; // profileName currently in edit mode

// Zugeklappte Besitzer-Blöcke (Ids, Standard = aufgeklappt). Der Zustand steht NICHT nur im DOM: die Liste wird portionsweise gezeichnet
// und beim Verlassen des Tabs geleert – ein noch nicht gezeichneter oder wieder abgebauter Block muss trotzdem wissen, ob er zu war.
const _profilZu = new Set();
// Entwurf des Umbenennen-Felds, der beim Tab-Wechsel nicht verloren gehen soll: { name: Profilname der Karte im Bearbeiten-Modus, wert: getippter Text }
let _profilNameEntwurf = null;
function toggleProfileOwnerBlock(blockId) {
  const zu = !_profilZu.has(blockId);   // war er offen (nicht im Set), ist er jetzt zu
  if (zu) _profilZu.add(blockId); else _profilZu.delete(blockId);
  const block = document.getElementById(blockId);
  if (block) block.classList.toggle('open', !zu);
}
function _profilBlockId(owner) { return 'pb_' + owner.replace(/[^a-zA-Z0-9]/g, '_'); }

// Eine Profil-Karte als HTML. Eigene Funktion, damit ein einzelnes neues Profil auch ohne Komplett-Rendern in die
// Liste kommt (_profilKarteEinfuegen). dup = { dupSet, orgSet, groupMap } aus _profilDupInfo().
function _profileCardHtml(name, idx, owner, blockId, dup) {
  const { dupSet: _dupProfileSet, orgSet: _orgProfileSet, groupMap: _dupGroupMap } = dup;
  const p = PROFILES[name];
  const shortName = _profileShortName(name, owner);
  const slotKey = 'p_' + idx;
  const isFav = PROFILE_FAVS.has(name);
  const isEdit = _profileEditMode === name;
  const isDup = _dupProfileSet.has(name);
  const isOrg = _orgProfileSet.has(name);
  const img = _hatBild('profile', name);
  const letter = escHtml((shortName[0] || '?').toUpperCase());

  const thumbContent = img
    ? _lazyImg('pf', name)
    : '<div class="pc-placeholder">' + letter + '</div>';

  const dupSiblings = (isDup || isOrg)
    ? (_dupGroupMap.get(name) || []).filter(n => n !== name).map(n => escHtml(n)).join(', ')
    : '';
  const dupBadge = isDup
    ? '<span class="pc-tag" title="Kopie von: ' + dupSiblings + '">DUP</span>'
    : isOrg
    ? '<span class="pc-tag" title="Original – Kopien: ' + dupSiblings + '">ORG</span>'
    : '<span class="pc-tag">Profil</span>';

  // Use data-slot + data-strip-owner for the modal click — avoids inline JSON escaping issues
  // Thumb click always opens the modal; screenshot capture only via explicit button
  const thumbHint = img ? '<span class="pc-zoom">🔍</span>' : '<span class="pc-capture-hint">📸</span>';

  return '<div class="pc' + (isEdit ? ' pc-edit-active' : '') + '" id="prow_' + idx + '">'
    + '<div class="pc-thumb" data-slot="' + slotKey + '" data-strip-owner="' + escHtml(blockId) + '" onclick="_openProfileCard(this.dataset.slot,this.dataset.stripOwner)">'
    + thumbContent
    + dupBadge
    + '<button class="pc-fav' + (isFav ? ' on' : '') + '" data-pkey="' + idx + '" onclick="event.stopPropagation();toggleProfileFav(_profileNameMap[\'p_\'+this.dataset.pkey])" title="Favorit">'
    + (isFav ? '⭐' : '☆') + '</button>'
    + thumbHint
    + '</div>'
    + '<div class="pc-name" title="' + escHtml(name) + '">' + escHtml(shortName) + '</div>'
    + '<div class="pc-meta">' + (p.items?.length ?? 0) + ' Items · ' + (p.date || '') + '</div>'
    + '<div class="pc-actions">'
    + '<button class="pc-btn primary" data-slot="' + slotKey + '" onclick="profileExecuteBySlot(this.dataset.slot)" title="Laden + ausführen">▶ Run</button>'
    + '<button class="pc-btn' + (isFav ? ' fav-on' : '') + '" data-pkey="' + idx + '" onclick="toggleProfileFav(_profileNameMap[\'p_\'+this.dataset.pkey])" title="Favorit">⭐</button>'
    + '<button class="pc-btn' + (isEdit ? ' edit-on' : '') + '" data-slot="' + slotKey + '" onclick="profileToggleEdit(this.dataset.slot)" title="Bearbeiten">✏️</button>'
    + '<button class="pc-btn" data-slot="' + slotKey + '" onclick="copyProfileToYuuki(_profileNameMap[this.dataset.slot])" title="Kopie unter Yuuki 998 erstellen" style="font-size:11px">📋 Yuuki</button>'
    + '<button class="pc-btn" data-slot="' + slotKey + '" onclick="_showCardColorFreq(this.dataset.slot)" title="Farb-Häufigkeit anzeigen und Farben ersetzen">🎨</button>'
    + '</div>'
    + '</div>';
}

// Duplikat-Zuordnung für die Karten (ORG/DUP-Abzeichen)
function _profilDupInfo() {
  const gruppen = _getProfileDuplicates();   // nur EINMAL berechnen (früher dreimal je Zeichnen)
  const dupSet = new Set(), orgSet = new Set();
  const groupMap = new Map(); // name → [alle siblings] für Tooltip
  gruppen.forEach(names => {
    orgSet.add(names[0]);
    names.forEach((n, i) => { if (i) dupSet.add(n); groupMap.set(n, names); });
  });
  return { dupSet, orgSet, groupMap, gruppen };
}

// ── Suche mit Datum (Outfit & Profile, LSCG Outfits, MBS Wheel) ──────────────────────────────────
// Die Suche besteht aus Begriffen (durch Leerzeichen getrennt); Textbegriffe müssen ALLE passen. Ein Begriff in
// Datumsform findet Einträge von diesem Tag – mit oder ohne führende Null ("5.10." = "05.10.2026"):
//   TT.MM · TT.MM. · TT.MM.JJ · TT.MM.JJJJ · MM.JJJJ
// Mehrere Datumsbegriffe sind Alternativen ("5.10. 6.10." = einer der beiden Tage). Ein Datumsbegriff passt auch,
// wenn der Text ihn enthält (z. B. "v1.2" im Profilnamen).
function _sucheZerlegen(q) {
  const such = { text: [], datum: [] };
  String(q == null ? '' : q).toLowerCase().split(/\s+/).filter(Boolean).forEach(function(t) {
    let tag = null, monat = null, jahr = null, m;
    if ((m = /^(\d{1,2})\.(\d{1,2})(?:\.(\d{4}|\d{2})?)?$/.exec(t))) {
      tag = +m[1]; monat = +m[2]; jahr = m[3] ? (m[3].length === 2 ? 2000 + (+m[3]) : +m[3]) : null;
    } else if ((m = /^(\d{1,2})\.(\d{4})$/.exec(t))) {
      monat = +m[1]; jahr = +m[2];
    }
    const gueltig = monat != null && monat >= 1 && monat <= 12 && (tag == null || (tag >= 1 && tag <= 31));
    if (gueltig) such.datum.push({ text: t, tag, monat, jahr }); else such.text.push(t);
  });
  return such;
}

// wert: Zeitstempel in ms oder "TT.MM.JJJJ" (so speichern Profile ihr Datum)
function _datumPasst(d, wert) {
  let t = null;
  if (typeof wert === 'number' && isFinite(wert)) t = new Date(wert);
  else if (typeof wert === 'string') {
    const m = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(wert.trim());
    if (m) t = new Date(+m[3], +m[2] - 1, +m[1]);
  }
  if (!t || isNaN(t.getTime())) return false;
  return (d.tag == null || t.getDate() === d.tag) && t.getMonth() + 1 === d.monat && (d.jahr == null || t.getFullYear() === d.jahr);
}

// text = durchsuchbarer Text des Eintrags (klein), daten = seine Zeitstempel/Datumsangaben
function _sucheTrifft(such, text, daten) {
  if (!such.text.every(t => text.includes(t))) return false;
  if (!such.datum.length) return true;
  return such.datum.some(d => text.includes(d.text) || (daten || []).some(w => _datumPasst(d, w)));
}

// Das Datum eines Profils ("5.10.2026", ohne Uhrzeit) als Tagesbeginn in ms; 0 = unbekannt
function _profilDatumMs(p) {
  const m = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(String(p?.date ?? '').trim());
  return m ? new Date(+m[3], +m[2] - 1, +m[1]).getTime() : 0;
}
// "Neu" = in den letzten 48 Stunden angelegt. Das Profil kennt nur den Tag, darum zählt ab Tagesbeginn von vor 48 Stunden.
function _profilIstNeu(p) {
  const ms = _profilDatumMs(p);
  if (!ms) return false;
  const grenze = new Date(Date.now() - NEU_MS); grenze.setHours(0, 0, 0, 0);
  return ms >= grenze.getTime();
}

// Sortierung der Liste: 'name' (nach Besitzer, dann Name) oder 'ts' (neueste zuerst; bei gleichem Tag das später angelegte)
let _profileSort = 'name';
try { if (localStorage.getItem('BC_PROFILE_SORT_v1') === 'ts') _profileSort = 'ts'; } catch (e) {}
function profileToggleSort() {
  _profileSort = _profileSort === 'name' ? 'ts' : 'name';
  try { localStorage.setItem('BC_PROFILE_SORT_v1', _profileSort); } catch (e) {}
  renderProfileList();
}
function _profilSortieren(keys) {
  if (_profileSort === 'ts') {
    const reihenfolge = new Map(Object.keys(PROFILES).map((k, i) => [k, i]));
    return keys.slice().sort((a, b) => (_profilDatumMs(PROFILES[b]) - _profilDatumMs(PROFILES[a])) || (reihenfolge.get(b) - reihenfolge.get(a)));
  }
  // Sortierschlüssel einmal je Profil berechnen statt bei jedem Vergleich
  const sk = new Map(keys.map(k => [k, _profileSortKey(k)]));
  return keys.slice().sort((a, b) => sk.get(a).localeCompare(sk.get(b)));
}

// Alle Profile, die Suche (Name, Items, Tags, Datum) und die gewählten Filter durchlassen.
function _profilGefiltert() {
  const such = _sucheZerlegen(document.getElementById('profileSearch')?.value || '');
  const suche = such.text.length || such.datum.length;
  let keys = Object.keys(PROFILES);
  if (suche) {
    keys = keys.filter(function(k) {
      const p = PROFILES[k];
      const text = [k, ...(p?.items || []).map(it => (it.asset || '') + ' ' + (it.group || '')), ...profileGetTags(k)].join(' ').toLowerCase();
      return _sucheTrifft(such, text, [p?.date]);
    });
  }
  if (_profileFilter === 'fav')      keys = keys.filter(k => PROFILE_FAVS.has(k));
  if (_profileFilter === 'new')      keys = keys.filter(k => _profilIstNeu(PROFILES[k]));
  if (_profileFilter === 'withshot') keys = keys.filter(k => _hatBild('profile', k));
  if (_profileFilter === 'noshot')   keys = keys.filter(k => !_hatBild('profile', k));
  // (old) ausblenden – alle Profile deren Owner "(old)" im Namen hat
  if (_profileFilter === 'noold')    keys = keys.filter(k => !/\(old\)/i.test(_profileOwnerOf(k)));
  if (_profileTagFilter)             keys = keys.filter(k => profileGetTags(k).includes(_profileTagFilter));
  return keys;
}

// ── Outfit & Profile: Liste portionsweise zeichnen ───────────────────────────────────────────────
// Früher baute renderProfileList ALLE Besitzer-Blöcke (4.300 Karten à ~30 Knoten) als EIN HTML-String. Jetzt entstehen zuerst nur die ersten
// (rund 150 Karten); den Rest holt beim Scrollen der Platzhalter am Listenende (siehe "Lange Listen portionsweise zeichnen", _plStart).
// Unverändert über ALLE Profile: Filter, Suche, Sortierung, Gruppierung, _profileNameMap, el._profileKeys, Duplikat-Erkennung und der
// Duplikat-Knopf – nur das GEZEICHNETE (DOM) ist begrenzt. Die Daten (PROFILES, Bilder, Favoriten, Tags) werden hier nie angefasst.
//   el._profilGruppen   die Besitzer-Gruppen der letzten Zeichnung ({ owner, profiles:[{name,idx}], blockId }), auch die noch nicht gezeichneten
//   el._profilFrei      true, solange der DOM geleert ist (Tab verlassen) – die Einzel-Updates haben dann nichts zu tun
// Weil die Gruppierung zum Zeitpunkt des Zeichnens entsteht, ein Besitzer aber erst beim Scrollen gebaut wird, prüft _profilNochInListe beim
// Bauen, ob das Profil noch dazugehört (gelöscht; Favorit/Bild geändert, solange der Filter danach fragt).

// Gehört das Profil beim Bauen noch in die Liste? (Dieselben Bedingungen wie in _profilGefiltert, soweit sie sich per Einzel-Update ändern können.)
function _profilNochInListe(name) {
  if (!PROFILES[name]) return false;
  if (_profileFilter === 'fav')      return PROFILE_FAVS.has(name);
  if (_profileFilter === 'withshot') return _hatBild('profile', name);
  if (_profileFilter === 'noshot')   return !_hatBild('profile', name);
  return true;
}

// Ein Besitzer-Block samt Karten (und dem Bearbeiten-Panel der Karte im Bearbeiten-Modus). g = { owner, profiles:[{name,idx}], blockId };
// ownerLabel(owner) liefert die Beschriftung im Kopf; dup = Ergebnis von _profilDupInfo(). Leer, wenn kein Profil des Besitzers mehr dazugehört.
function _profilBlockHtml(g, ownerLabel, dup) {
  const owner = g.owner, blockId = g.blockId;
  const profiles = g.profiles.filter(p => _profilNochInListe(p.name));
  if (!profiles.length) return '';
  const wasOpen = !_profilZu.has(blockId);

  // Build the edit panel for whichever card (if any) is in edit mode
  let editPanel = '';
  const editEntry = profiles.find(({ name }) => _profileEditMode === name);
  if (editEntry) {
    const { name, idx } = editEntry;
    const p = PROFILES[name];
    const slotKey = 'p_' + idx;
    const nameInput = '<div class="profile-edit-name-row">'
      + '<label style="font-size:.6875rem;color:var(--text3)">Profilname:</label>'
      + '<input class="profile-edit-name-inp" id="pedit_name_' + idx + '" value="' + escHtml(_profilNameEntwurf && _profilNameEntwurf.name === name ? _profilNameEntwurf.wert : name) + '" maxlength="60">'
      + '<button class="profile-gear-btn" data-slot="' + slotKey + '" onclick="profileRename(this.dataset.slot)" title="Umbenennen">💾 Speichern</button>'
      + '</div>';
    const itemRows = (p.items || []).map((item, iIdx) => {
      const hasCfg = !!CACHE[item.group]?.[item.asset];
      return '<div class="profile-item-row" id="pirow_' + idx + '_' + iIdx + '">'
        + '<span class="profile-item-asset">' + escHtml(item.asset) + '</span>'
        + '<span class="profile-item-group">' + escHtml(item.group) + '</span>'
        + (item.lock ? '<span class="profile-item-badge lock">🔒 ' + escHtml(item.lock) + '</span>' : '')
        + (item.craft?.Name ? '<span class="profile-item-badge craft">✏️ ' + escHtml(item.craft.Name) + '</span>' : '')
        + '<button class="profile-gear-btn' + (!hasCfg ? ' nocache' : '') + '" data-slot="' + slotKey + '" data-iidx="' + iIdx + '" onclick="profileOpenInItemManager(this.dataset.slot,this.dataset.iidx)" title="' + (hasCfg ? 'Im Item Manager öffnen' : 'Zur Gruppe navigieren (nicht im Cache)') + '">⚙️</button>'
        + '<button class="profile-row-del" data-slot="' + slotKey + '" data-iidx="' + iIdx + '" onclick="profileDeleteItem(this.dataset.slot,this.dataset.iidx)" title="Item entfernen" style="margin-left:4px">✕</button>'
        + '</div>';
    }).join('');
    editPanel = '<div class="pc-edit-panel"><div class="profile-item-list">' + nameInput + itemRows + '</div></div>';
  }

  // Build card strip
  const cards = profiles.map(({ name, idx }) => _profileCardHtml(name, idx, owner, blockId, dup)).join('');

  const isAltOwner = PROFILE_ALT_OWNERS.has(owner) || /\(old\)/i.test(owner);
  return '<div class="profile-owner-block' + (wasOpen ? ' open' : '') + '" id="' + blockId + '">'
    + '<div class="profile-owner-hdr" onclick="toggleProfileOwnerBlock(\'' + blockId + '\')">'
    + '<span class="profile-owner-name">' + ownerLabel(owner) + '</span>'
    + '<button class="profile-alt-btn' + (isAltOwner ? ' active' : '') + '" onclick="event.stopPropagation();toggleProfileAltOwner(\'' + owner.replace(/\\/g,'\\\\').replace(/'/g,"\\'") + '\')" title="Als Alt/Veraltet markieren – Name bekommt (old) Markierung">' + (isAltOwner ? '🔴 (old)' : '🔘 (old)') + '</button>'
    + '<span class="profile-owner-count">' + profiles.length + '</span>'
    + '<span class="profile-owner-chevron">▶</span>'
    + '</div>'
    + '<div class="profile-owner-rows"><div class="profile-strip">' + cards + '</div>' + editPanel + '</div>'
    + '</div>';
}

// Beobachter der Liste wegnehmen: den für "mehr laden" (Platzhalter) und den für Lazy-Bilder. Der Inhalt bleibt unberührt.
function _profilBeobachterLoesen(el) {
  _plAbbauen(el);
  const io = _lazyImgIOs.get(el);
  if (io) { try { io.disconnect(); } catch (e) {} _lazyImgIOs.delete(el); }
}

// Outfit & Profile: DOM beim Verlassen des Tabs freigeben (aufgerufen von switchTab). Die DATEN bleiben unberührt, ebenso el._profileKeys,
// _profileNameMap, _profilZu (zugeklappte Besitzer) und _profileEditMode: beim Zurückkommen zeichnet renderProfileList alles wieder auf.
// Verloren geht nur, was allein im DOM stand: ein offenes Bearbeiten-Panel wird mit der Liste neu gebaut (die Karte bleibt im Bearbeiten-Modus),
// der Text im Umbenennen-Feld (#pedit_name_<n>) wird als Entwurf (_profilNameEntwurf) gemerkt und beim Neuzeichnen wieder eingesetzt.
function _profilDomFreigeben() {
  const el = document.getElementById('profileListEl');
  if (!el) return;
  try {
    const inp = el.querySelector('.profile-edit-name-inp');
    if (inp && _profileEditMode && inp.value !== _profileEditMode) _profilNameEntwurf = { name: _profileEditMode, wert: inp.value };
  } catch (e) {}
  _profilBeobachterLoesen(el);
  el.innerHTML = '';
  el._profilGruppen = null;
  el._profilFrei = true;
}

// Steht das Profil in einem Besitzer-Block, der noch nicht gezeichnet wurde (portionsweise)? Dann gibt es keine Karte zum Anfassen.
function _profilUngezeichnet(el, name) {
  const gr = el && el._profilGruppen;
  if (!Array.isArray(gr)) return false;
  for (let i = _plGezeigt(el); i < gr.length; i++) if (gr[i].profiles.some(p => p.name === name)) return true;
  return false;
}

function renderProfileList() {
  const el = document.getElementById('profileListEl');
  if (!el) return;
  let keys = _profilGefiltert();
  document.querySelectorAll('.profile-fc').forEach(chip => chip.classList.toggle('on', chip.dataset.filter === _profileFilter));
  if (!keys.length) {
    _profilBeobachterLoesen(el);
    el.innerHTML = '<p style="color:var(--text3);font-size:.8125rem">Noch keine Profile gespeichert.</p>';
    el._profileKeys = [];
    el._profilGruppen = null;
    el._profilFrei = false;
    return;
  }
  keys = _profilSortieren(keys);
  el._profileKeys = keys;
  // Wie weit die Liste schon gezeichnet war: bei unveränderter Ansicht (Filter/Tag/Sortierung/Suche) nicht wieder auf die erste Portion
  // zurückfallen (z. B. nach dem Schließen des Bearbeiten-Modus tief in der Liste springt sonst die Scrollposition)
  const ansicht = [_profileFilter, _profileTagFilter, _profileSort, document.getElementById('profileSearch')?.value || ''].join('\x00');
  const vorher = (el._profilSig === ansicht && !el._profilFrei) ? _plGezeigt(el) : 0;
  el._profilSig = ansicht;
  el._profilFrei = false;
  const sortKnopf = document.getElementById('profileSortBtn');
  if (sortKnopf) sortKnopf.textContent = _profileSort === 'ts' ? '🕐 Zuletzt' : '🔤 Name';

  // Build name map for safe event binding
  Object.keys(_profileNameMap).forEach(k => delete _profileNameMap[k]);
  keys.forEach((name, idx) => { _profileNameMap['p_' + idx] = name; });

  // Group by owner
  const byOwner = {};
  keys.forEach((k, idx) => {
    const owner = _profileOwnerOf(k);
    if (!byOwner[owner]) byOwner[owner] = [];
    byOwner[owner].push({ name: k, idx });
  });

  // Baue Name→ID-Map aus CURSE_DB für live #ID-Anzeige
  const _ownerIdMap = {};
  for (const k in CURSE_DB) {   // for…in statt Object.values: bei 167.000 Einträgen keine Array-Kopie je Zeichnen
    const e = CURSE_DB[k];
    const n = e.Besitzer?.Name?.trim();
    const id = e.Besitzer?.Nummer ? String(e.Besitzer.Nummer) : null;
    if (n && id && !_ownerIdMap[n]) _ownerIdMap[n] = id;
  }
  // Gibt den Owner-Label zurück, ergänzt #ID wenn bekannt und noch nicht vorhanden
  // Wenn der Owner als Alt markiert ist, wird "(old)" angehängt
  function _ownerLabel(owner) {
    // Ist alt wenn: manuell im Set ODER "(old)" steckt bereits im Namen
    const isAlt = PROFILE_ALT_OWNERS.has(owner) || /\(old\)/i.test(owner);
    const altBadge = ' <span style="color:#e55;font-size:.6875rem;font-weight:700;border:1px solid #e55;border-radius:3px;padding:0 3px;vertical-align:middle;opacity:.9">(old)</span>';
    if (/#\d{4,}/.test(owner)) {
      // Bereits angereichert (hat #ID drin) – nur Badge anhängen wenn alt
      return escHtml(owner) + (isAlt ? altBadge : '');
    }
    // Basis-Name ohne #ID-Suffix und ohne (old)-Tag → für CURSE_DB-Lookup
    const baseName = owner.replace(/\s*#\d+.*$/, '').replace(/\s*\(old\)\s*$/i, '').trim();
    const displayName = owner.replace(/\s*\(old\)\s*$/i, '').trim(); // für Anzeige ohne doppeltes (old)
    const id = _ownerIdMap[baseName];
    if (id) {
      return escHtml(displayName) + (isAlt ? altBadge : '') + ' <span style="color:var(--text3);font-size:.6875rem;font-family:var(--font-mono)">#' + id + '</span>';
    }
    return escHtml(owner) + (isAlt && !/\(old\)/i.test(owner) ? altBadge : '');
  }

  // Duplikate berechnen: ORG = Original (erstes), DUP = Kopien
  const _dupInfo = _profilDupInfo();

  // Besitzer-Gruppen (Reihenfolge wie bisher: Object.entries(byOwner)). Gezeichnet werden zuerst nur die ersten (Gewicht = Kartenzahl, rund 150 Karten
  // je Portion); der Besitzer mit der Karte im Bearbeiten-Modus und – bei unveränderter Ansicht – alles bisher Gezeichnete ist immer gleich dabei.
  const gruppen = Object.entries(byOwner).map(([owner, profiles]) => ({ owner, profiles, blockId: _profilBlockId(owner) }));
  el._profilGruppen = gruppen;
  const editGruppe = _profileEditMode ? gruppen.findIndex(g => g.profiles.some(p => p.name === _profileEditMode)) : -1;
  let erstesMal = true;   // beim ersten Zeichnen den alten Lazy-Bild-Beobachter ablösen (neu=true), danach nur neue Bilder dazunehmen
  _plStart(el, {
    anzahl: gruppen.length,
    name: 'Besitzern',
    budget: 150,
    gewicht: i => Math.max(1, gruppen[i].profiles.length),
    mindestens: Math.max(editGruppe + 1, vorher),
    bauen: (von, bis) => gruppen.slice(von, bis).map(g => _profilBlockHtml(g, _ownerLabel, _dupInfo)).join(''),
    nachher: c => { _lazyImgBeobachten(c, erstesMal); erstesMal = false; },
  }, true);

  // Duplikat-Button ein-/ausblenden
  const dupBtn = document.getElementById('profileDupBtn');
  if (dupBtn) {
    const dupCount = _profileOldDuplikate(_dupInfo.gruppen).length;
    if (dupCount > 0) {
      dupBtn.textContent = '⚠️ ' + dupCount + ' (old)/v2-Duplikat' + (dupCount !== 1 ? 'e' : '') + ' entfernen';
      dupBtn.style.display = '';
    } else {
      dupBtn.style.display = 'none';
    }
  }
}

// Eine Karte, die durch ein neues Bild im Filter "mit Bild" erst jetzt in die Liste gehört, an der richtigen
// Stelle einsetzen – statt die ganze Liste (und damit jedes Bild) neu zu bauen. Beim Auto-Screenshot mit diesem
// Filter war das der Fall bei JEDEM Bild. false = der Aufrufer muss komplett neu zeichnen (Besitzer-Block fehlt,
// Suche/Tag-Filter aktiv: dort entscheidet renderProfileList, was zu sehen ist).
function _profilKarteEinfuegen(el, name) {
  if (_profileSort !== 'name') return false;   // die Einsortier-Stelle kennt nur die Namens-Sortierung
  if ((document.getElementById('profileSearch')?.value || '').trim()) return false;
  if (typeof _profileTagFilter !== 'undefined' && _profileTagFilter) return false;
  const owner = _profileOwnerOf(name);
  const blockId = _profilBlockId(owner);
  const strip = document.getElementById(blockId)?.querySelector('.profile-strip');
  if (!strip) return false;   // Besitzer-Block nicht im DOM (noch nicht gescrollt / neuer Besitzer): komplett neu zeichnen
  const idx = el._profileKeys.length;        // neue, freie Nummer: die Nummern der übrigen Karten bleiben gültig
  const html = _profileCardHtml(name, idx, owner, blockId, _profilDupInfo());
  const wrap = document.createElement('div');
  wrap.innerHTML = html;
  const karte = wrap.firstElementChild;
  if (!karte) return false;
  // Einsortieren mit demselben Schlüssel wie renderProfileList
  const mein = _profileSortKey(name);
  let davor = null;
  for (const c of strip.querySelectorAll('.pc')) {
    const n = _profileNameMap['p_' + String(c.id).replace(/^prow_/, '')];
    if (n && _profileSortKey(n).localeCompare(mein) > 0) { davor = c; break; }
  }
  el._profileKeys.push(name);
  _profileNameMap['p_' + idx] = name;
  strip.insertBefore(karte, davor);
  const block = strip.closest('.profile-owner-block');
  const zaehler = block && block.querySelector('.profile-owner-count');
  if (zaehler) zaehler.textContent = String(strip.querySelectorAll('.pc').length);
  _lazyImgBeobachten(el);
  return true;
}

// Eine Karte aus der Liste nehmen, ohne neu zu zeichnen. _profileKeys und die Slot-Nummern der übrigen Karten
// bleiben absichtlich unverändert. false = letzte Karte weg → Leermeldung per Komplett-Rendern.
function _profilKarteEntfernen(el, card) {
  const block = card.closest('.profile-owner-block');
  card.remove();
  if (block) {
    const rest = block.querySelectorAll('.pc').length;
    if (!rest) block.remove();
    else { const zaehler = block.querySelector('.profile-owner-count'); if (zaehler) zaehler.textContent = String(rest); }
  }
  return !!el.querySelector('.pc');
}

// Favorit gesetzt/entfernt: nur der Stern DIESER Karte ändert sich. renderProfileList() würde die ganze Liste
// (jede Karte, jedes Bild, die Duplikat-Prüfung über alle Profile) neu bauen – das war das Warten nach dem Klick.
// Die Sortierung hängt nicht vom Favoriten ab. Nur im Filter "Favoriten" verschwindet die Karte beim Entfernen.
// true = erledigt; false = der Aufrufer muss komplett neu zeichnen.
function _profilFavAktualisieren(name) {
  const el = document.getElementById('profileListEl');
  if (!el || !Array.isArray(el._profileKeys) || !el._profileKeys.length) return false;
  if (el._profilFrei) return true;   // Tab verlassen, DOM leer: beim Zurückkommen wird alles neu gezeichnet
  const slot = Object.keys(_profileNameMap).find(k => _profileNameMap[k] === name);
  const card = slot ? document.getElementById('prow_' + slot.slice(2)) : null;
  const isFav = PROFILE_FAVS.has(name);
  // Keine Karte: nicht sichtbar (Suche/Filter) oder (portionsweise) noch nicht gezeichnet – beim Zeichnen wird der Stern frisch gelesen.
  // Im Favoriten-Filter müsste sie erscheinen bzw. verschwinden: dann komplett neu zeichnen.
  if (!card) return _profileFilter !== 'fav';
  if (_profileFilter === 'fav' && !isFav) return _profilKarteEntfernen(el, card);
  const stern = card.querySelector('.pc-fav');
  if (stern) { stern.classList.toggle('on', isFav); stern.textContent = isFav ? '⭐' : '☆'; }
  const knopf = card.querySelector('.pc-btn[title="Favorit"]');
  if (knopf) knopf.classList.toggle('fav-on', isFav);
  return true;
}

// ── Einzelnes Profil-Bild nachziehen ───────────────────────────────────────
// renderProfileList() baut die ganze Liste per innerHTML neu: jedes Bild wird neu angelegt und neu
// dekodiert – beim Auto-Screenshot nach JEDEM Bild. Hier wird nur die Vorschau der einen Karte
// ausgetauscht, alle anderen Karten und Bilder bleiben unberührt.
// true = erledigt; false = der Aufrufer muss die Liste komplett neu zeichnen (Liste noch nie
// gezeichnet, Profil erscheint durch den Filter erst jetzt, letzte Karte verschwindet).
function _profilBildAktualisieren(name) {
  const el = document.getElementById('profileListEl');
  if (!el || !Array.isArray(el._profileKeys) || !el._profileKeys.length) return false;
  if (el._profilFrei) return true;   // Tab verlassen, DOM leer (der Auto-Screenshot läuft weiter): beim Zurückkommen wird alles neu gezeichnet
  const hatBild = _hatBild('profile', name);
  const filterNachBild = _profileFilter === 'withshot' || _profileFilter === 'noshot';
  const sichtbar = _profileFilter === 'withshot' ? hatBild : _profileFilter === 'noshot' ? !hatBild : true;
  const slot = Object.keys(_profileNameMap).find(k => _profileNameMap[k] === name);
  const card = slot ? document.getElementById('prow_' + slot.slice(2)) : null;
  // Keine Karte: das Profil ist durch Suche/Filter ohnehin nicht zu sehen. Nur wenn das Bild es durch
  // den Bild-Filter ("mit Bild") jetzt erst sichtbar macht, fehlt die Karte – die wird einzeln eingesetzt.
  // Steht das Profil in einem Besitzer, der erst beim Scrollen drankommt: dort wird das Bild (und der Filter mit/ohne Bild) beim Zeichnen
  // frisch geprüft (_profilBlockHtml) – nichts zu tun, kein Neuzeichnen (der Auto-Screenshot geht nicht in Anzeige-Reihenfolge durch).
  if (!card && _profilUngezeichnet(el, name)) return true;
  if (!card) return (sichtbar && filterNachBild) ? _profilKarteEinfuegen(el, name) : true;
  if (!sichtbar) {
    // z. B. Filter "ohne Bild": die Karte hat jetzt ein Bild und gehört nicht mehr in die Liste.
    return _profilKarteEntfernen(el, card);
  }
  const thumb = card.querySelector('.pc-thumb');
  if (!thumb) return false;
  thumb.querySelectorAll('img[data-lz], .pc-placeholder, .pc-zoom, .pc-capture-hint').forEach(n => n.remove());
  let vorne;
  if (hatBild) {
    vorne = document.createElement('img');
    vorne.dataset.lz = 'pf';
    vorne.dataset.lk = name;
    vorne.alt = '';
    vorne.decoding = 'async';
  } else {
    vorne = document.createElement('div');
    vorne.className = 'pc-placeholder';
    vorne.textContent = (_profileShortName(name, _profileOwnerOf(name))[0] || '?').toUpperCase();
  }
  thumb.insertBefore(vorne, thumb.firstChild);
  const hinweis = document.createElement('span');
  hinweis.className = hatBild ? 'pc-zoom' : 'pc-capture-hint';
  hinweis.textContent = hatBild ? '🔍' : '📸';
  thumb.appendChild(hinweis);
  _lazyImgBeobachten(el); // bestehender Observer; nur das neue Bild kommt dazu
  return true;
}

// ══════════════════════════════════════════════════════
//  Standard-Looks (Haare + Körper)
// ══════════════════════════════════════════════════════
// Bis zu drei gespeicherte Standard-Looks. Platz 1 liegt unter dem bisherigen Schlüssel (die alten Standard-Haare bleiben erhalten).
const _STANDARD_LOOK_KEYS = ['BC_DEFAULT_HAIR_v1', 'BC_DEFAULT_HAIR_2_v1', 'BC_DEFAULT_HAIR_3_v1'];
let DEFAULT_LOOKS = _STANDARD_LOOK_KEYS.map(() => ({})); // je Platz { groupName: { name, colors, property? } }

const _standardLadung = Promise.all(_STANDARD_LOOK_KEYS.map(async (key, platz) => {
  const d = await idbGet(key);
  if (d && typeof d === 'object') {
    DEFAULT_LOOKS[platz] = d;
    console.log('[BCK] Standard ' + (platz + 1) + ' geladen:', Object.keys(d));
    _renderDefaultHairList();
  }
}));

// Erkennt Haargruppen anhand des Gruppennamens
function _isHairGroupName(gn) {
  return /hair/i.test(gn) || gn.includes('发') || gn.includes('髪') || gn.includes('髮');
}

// Körper-Gruppen des Spiels (Aussehen, keine Kleidung) – für eingefügte Codes und für einen Spiel-Tab mit älterem Loader ohne "koerper"
const _KOERPER_GRUPPEN = new Set(['BodyMarkings', 'FaceMarkings', 'Height', 'BodyStyle', 'BodyUpper', 'ArmsLeft', 'ArmsRight', 'HandsLeft',
  'HandsRight', 'BodyLower', 'FacialHair', 'Eyebrows', 'Eyes', 'Eyes2', 'Mouth', 'Nipples', 'Pussy', 'Pronouns', 'Head', 'Blush', 'Fluids', 'Emoticon']);
// Gehört das Teil zu dem, was ein Standard-Look sich merkt? (Haare und Körper – keine Kleidung, keine Items)
function _istStandardTeil(item) {
  const gn = item.group ?? '';
  if (/^HairAccessory/.test(gn)) return false;   // Haarschmuck ist im Spiel Kleidung
  return !!item.koerper || _KOERPER_GRUPPEN.has(gn) || _isHairGroupName(gn);
}

// Farbe zum Vergleichen: Outfit-Codes lassen "Default" weg, das Spiel liefert Text oder Liste; Groß-/Kleinschreibung egal
function _farbeNorm(c) {
  const l = (Array.isArray(c) ? c : [c]).map(x => String(x ?? 'Default').toLowerCase());
  return l.every(x => x === 'default') ? 'default' : l.join(',');
}
function _colorsEqual(a, b) { return _farbeNorm(a) === _farbeNorm(b); }

// Eigenschaften zum Vergleichen: ohne den Gesichtsausdruck (der wechselt ständig), Schlüssel sortiert
function _eigenschaftNorm(p) {
  return JSON.stringify(Object.keys(p || {}).filter(k => k !== 'Expression').sort().map(k => [k, p[k]]));
}

// Gleicht das Teil dem Eintrag eines Standard-Looks (Modell, Farbe, Eigenschaft)?
function _gleichtStandardTeil(b, item) {
  if (!b || b.name !== item.asset || !_colorsEqual(b.colors, item.colors)) return false;
  // Alte Standard-Haare haben keine Eigenschaften gespeichert: dort zählen nur Modell und Farbe
  if (!('property' in b) && !item._bodyOnly) return true;
  return _eigenschaftNorm(b.property) === _eigenschaftNorm(item.property);
}

// Steckt das Teil unverändert in einem der Standard-Looks?
function _passtZumStandard(item) {
  return DEFAULT_LOOKS.some(look => _gleichtStandardTeil(look[item.group], item));
}

// Haar-Modellgruppen: ohne Haarschmuck und ohne Farb-Überlagerungen
function _istHaarModell(gn) {
  return _isHairGroupName(gn) && !/hairaccessory/i.test(gn) && !_HAIR_COLOR_GROUP_NAMES.has(gn);
}

// Haargruppen, die beim Anwenden auf dich nachgelegt werden, wenn sie leer blieben: nur solche, die in JEDEM gefüllten
// Standard vorkommen (Werte aus dem ersten) – sonst bekäme ein Look Zusatzhaare aus einem anderen.
function _standardHaarRueckfall() {
  const gefuellt = DEFAULT_LOOKS.filter(l => Object.keys(l).length);
  if (!gefuellt.length) return [];
  return Object.entries(gefuellt[0])
    .filter(([g]) => _isHairGroupName(g) && gefuellt.every(l => l[g]))
    .map(([g, v]) => [g, v.name, _farbeNorm(v.colors) === 'default' ? null : v.colors, [...new Set(gefuellt.map(l => l[g].name))]]);
}

// Rendert die drei Plätze mit ihren gespeicherten Teilen
function _renderDefaultHairList() {
  const el = document.getElementById('defaultHairList');
  if (!el) return;
  const knopf = 'font-size:.75rem;padding:3px 9px';
  el.innerHTML = DEFAULT_LOOKS.map((look, platz) => {
    const nr = platz + 1;
    const keys = Object.keys(look);
    const teile = keys.map(g => {
      const entry = look[g];
      const cols = Array.isArray(entry.colors) ? entry.colors : (entry.colors ? [entry.colors] : []);
      // Farbfelder – 'Default' hat keine echte Farbe zum Zeigen
      const swatches = cols
        .filter(c => c && c !== 'Default')
        .map(c => '<span style="display:inline-block;width:10px;height:10px;border-radius:2px;border:1px solid rgba(255,255,255,.25);background:' + escHtml(c) + ';flex-shrink:0" title="' + escHtml(c) + '"></span>')
        .join('');
      return '<span style="display:inline-flex;align-items:center;gap:4px;background:var(--bg3);border:1px solid var(--border);border-radius:6px;padding:2px 8px;font-size:.75rem;margin:2px 2px">'
        + '<span style="color:var(--text2);max-width:90px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="' + escHtml(g) + '">' + escHtml(g) + '</span>'
        + '<span style="color:var(--text4)">→</span>'
        + '<span style="color:var(--accent-text)">' + escHtml(entry.name || '–') + '</span>'
        + (swatches ? '<span style="display:inline-flex;gap:2px;align-items:center">' + swatches + '</span>' : '')
        + '<button onclick="removeDefaultHairGroup(' + platz + ',\'' + escJsAttr(g) + '\')" title="Aus diesem Standard entfernen" style="background:none;border:none;color:var(--red);cursor:pointer;font-size:11px;padding:0 2px;line-height:1">✕</button>'
        + '</span>';
    }).join('');
    return '<div style="width:100%;border-top:1px solid var(--border);padding-top:6px;margin-top:3px">'
      + '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:3px">'
      + '<span style="font-size:.75rem;font-weight:700;color:var(--text)">Standard ' + nr + (keys.length ? ' · ' + keys.length + ' Teile' : '') + '</span>'
      + '<span style="display:flex;gap:6px;flex-wrap:wrap">'
      + '<button class="btn btn-green" onclick="captureDefaultHair(' + platz + ')" style="' + knopf + '" title="Aktuellen Charakter scannen und Haare + Körper als Standard ' + nr + ' speichern">📡 Jetzt scannen</button>'
      + '<button class="btn btn-primary" onclick="importDefaultLook(' + platz + ')" style="' + knopf + '" title="BC-Outfit-Code einfügen – daraus werden nur Haare + Körper übernommen">📋 Code einfügen</button>'
      + (keys.length ? '<button class="btn btn-red" onclick="clearDefaultHair(' + platz + ')" style="' + knopf + '" title="Standard ' + nr + ' zurücksetzen">🗑️ Leeren</button>' : '')
      + '</span></div>'
      + (teile || '<span style="color:var(--text3);font-size:.75rem;font-style:italic">Noch nicht gesetzt</span>')
      + '</div>';
  }).join('');
}

function _saveStandardLook(platz) { return idbSet(_STANDARD_LOOK_KEYS[platz], DEFAULT_LOOKS[platz]); }

// Haare + Körper aus einer Teileliste in einen Platz übernehmen. Ohne passende Teile bleibt der Platz, wie er ist.
async function _standardUebernehmen(platz, items) {
  const nr = platz + 1;
  const teile = (items || []).filter(_istStandardTeil);
  if (!teile.length) { showStatus('❌ Keine Haare oder Körperteile gefunden – Standard ' + nr + ' bleibt unverändert', 'error'); return; }
  const look = {};
  teile.forEach(it => { look[it.group] = { name: it.asset, colors: it.colors, property: it.property ?? null }; });
  DEFAULT_LOOKS[platz] = look;
  const gespeichert = _saveStandardLook(platz);
  _renderDefaultHairList();
  // ein Speicherfehler wird von der Speicher-Funktion selbst gemeldet
  if (await gespeichert !== false) showStatus('✅ Standard ' + nr + ' gespeichert: ' + teile.length + ' Teile', 'success');
}

function removeDefaultHairGroup(platz, gn) {
  delete DEFAULT_LOOKS[platz][gn];
  _saveStandardLook(platz);
  _renderDefaultHairList();
  showStatus('🗑️ Aus Standard ' + (platz + 1) + ' entfernt: ' + gn, 'info');
}

function toggleDefaultHairPanel() {
  const el = document.getElementById('defaultHairPanel');
  if (!el) return;
  const open = el.style.display !== 'none';
  el.style.display = open ? 'none' : 'flex';
  if (!open) _renderDefaultHairList();
}

function clearDefaultHair(platz) {
  if (!confirm('Standard ' + (platz + 1) + ' zurücksetzen?')) return;
  DEFAULT_LOOKS[platz] = {};
  _saveStandardLook(platz);
  _renderDefaultHairList();
  showStatus('🗑️ Standard ' + (platz + 1) + ' geleert', 'info');
}

function _standardErsetzenOk(platz, womit) {
  return !Object.keys(DEFAULT_LOOKS[platz]).length || confirm('Standard ' + (platz + 1) + ' durch ' + womit + ' ersetzen?');
}

// Scannt den aktuellen Charakter und speichert Haare + Körper in einen der Plätze
function captureDefaultHair(platz) {
  if (!_connected) { showStatus('❌ Nicht verbunden mit BC', 'error'); return; }
  if (!_standardErsetzenOk(platz, 'das aktuelle Aussehen')) return;
  const reqId = 'dh_' + Date.now();
  _pendingOutfitSave[reqId] = function(items) {
    if (!items?.length) { showStatus('❌ Keine Items erhalten', 'error'); return; }
    return _standardUebernehmen(platz, items);
  };
  bcSend({ type: 'GET_CHAR_APPEARANCE', memberNum: null, reqId });
  showStatus('⏳ Scanne Haare und Körper…', 'info');
}

// Liest einen BC-Outfit-Code (komprimiert oder als JSON-Liste) – null, wenn es keiner ist
function _standardAusCode(text) {
  const t = String(text || '').trim();
  let liste = null;
  try { liste = JSON.parse(t.startsWith('[') ? t : LZString.decompressFromBase64(t.replace(/\s+/g, ''))); } catch (e) {}
  if (!Array.isArray(liste)) return null;
  return liste
    .filter(e => e && typeof e.Group === 'string' && typeof e.Name === 'string')
    .map(e => ({ group: e.Group, asset: e.Name, colors: e.Color ?? 'Default', property: e.Property ?? null }));
}

// Standard aus einem eingefügten Code – geht auch ohne Verbindung zum Spiel
function importDefaultLook(platz) {
  if (!_standardErsetzenOk(platz, 'den eingefügten Code')) return;
  const text = prompt('Standard ' + (platz + 1) + ' – Outfit-Code einfügen:');
  if (!text?.trim()) return;
  const items = _standardAusCode(text);
  if (!items) { showStatus('❌ Das ist kein lesbarer Outfit-Code – Standard ' + (platz + 1) + ' bleibt unverändert', 'error'); return; }
  return _standardUebernehmen(platz, items);
}

// Filtert Items gegen die Standard-Looks:
//  • Unverändert wie in einem der Standards → aus Profil entfernen, Gruppe in keepHairGroups (Strip schont sie)
//  • Alles andere (Modell, Farbe oder Eigenschaft geändert) → komplett mit echten Werten aufnehmen
//
// Hinweis: 'Default' als Farbwert wird NICHT verwendet – InventoryWear akzeptiert das nicht
// und würde das Item unsichtbar/ungültig machen, was dann den Standard-Haar-Fallback auslöst.
// HairColor-Gruppen niemals in keepHairGroups – die Farbe muss immer explizit gesetzt werden,
// sonst behält der Zielcharakter seine eigene Haarfarbe (statt der Quell-Farbe).
const _HAIR_COLOR_GROUP_NAMES = new Set(['HairColor','HairColorAccessory','HairColorUnder']);

function _applyHairBaseline(items) {
  if (!DEFAULT_LOOKS.some(l => Object.keys(l).length)) return { filteredItems: items, keepHairGroups: [] };
  const filteredItems = [];
  const keepHairGroups = [];
  for (const item of items) {
    // Farb-Overlay-Gruppen immer in Profil aufnehmen – nie als "unverändert" werten,
    // damit die Ziel-Figur die korrekte Haarfarbe bekommt (auch bei Cross-Char-Anwendung).
    if (!_HAIR_COLOR_GROUP_NAMES.has(item.group) && _passtZumStandard(item)) {
      // Exakt unverändert → Strip schont diese Gruppe, Profil braucht sie nicht
      keepHairGroups.push(item.group);
    } else {
      // Neu oder vom Curse verändert → komplett mit echten Werten speichern
      filteredItems.push(item);
    }
  }
  if (!_hatEigenesVorderhaar(items)) return { filteredItems, keepHairGroups, ponyWeg: false };
  // Bei eigenem Vorderhaar läge dein Standard-Pony nur obendrauf: er fällt heraus, ohne als "behalten" vermerkt zu werden
  const behalten = keepHairGroups.filter(g => !/前发|^HairFront/.test(g));
  return { filteredItems, keepHairGroups: behalten, ponyWeg: behalten.length < keepHairGroups.length };
}

// Bringt der Look ein eigenes Vorderhaar mit (ein Modell, das in keinem Standard steckt – z. B. durch einen Curse)?
function _hatEigenesVorderhaar(items) {
  const standard = DEFAULT_LOOKS.map(l => l.HairFront?.name).filter(Boolean);
  return standard.length > 0 && items.some(i => i.group === 'HairFront' && i.asset !== 'HairNone' && !standard.includes(i.asset));
}

// ── Einmalige Bereinigung: eingeschriebenes Standard-Haar ───────────────────
// Vor den drei Standard-Looks kannte das Speichern nur einen Standard: trug man einen anderen, landete sein Haar im Profil –
// ganz oder nur ein Teil. Erkannt wird das an einem unveränderten Standard-Haar mit eigener Farbe (nicht "HairNone", nicht
// Standardfarbe – damit gibt es Hunderte ältere Profile, die so bleiben). Das Ergebnis entspricht einem heutigen Speichern
// (nur die Haare, Körper und Kleidung bleiben). Die Originale werden vorher gesichert.
const _HAAR_SICHERUNG_KEY = 'BC_PROFIL_HAARE_SICHERUNG_v2';   // { ts, fertig, profile: { Name: { items, keepHairGroups } } }; v1 = erster Lauf, bleibt liegen

// Was aus dem Profil herausgehört: { raus: [Teile], keep: [Gruppen für keepHairGroups] } oder null
function _eingeschriebeneStandardHaare(profile) {
  if (profile?._temp) return null;   // Zwischenstand "Ursprungs-Outfit": dort gehört alles 1:1 hinein
  const haare = (profile?.items || []).filter(i => _istHaarModell(i.group));
  if (!haare.some(i => i.asset !== 'HairNone' && _farbeNorm(i.colors) !== 'default' && _passtZumStandard(i))) return null;
  const { filteredItems, keepHairGroups } = _applyHairBaseline(haare);
  return { raus: haare.filter(i => !filteredItems.includes(i)), keep: keepHairGroups };
}

// Liefert die Zahl der bereinigten Profile. Abgehakt wird erst, wenn Sicherung und Profile wirklich gespeichert sind.
async function _standardHaareEinmaligBereinigen() {
  const alt = await idbGetStreng(_HAAR_SICHERUNG_KEY);
  if (alt?.fertig) return 0;
  const treffer = Object.entries(PROFILES)
    .map(([name, p]) => [name, p, _eingeschriebeneStandardHaare(p)])
    .filter(t => t[2]);
  if (!treffer.length) return 0;
  const sicherung = { ts: Date.now(), fertig: false, profile: {} };
  for (const [name, p] of treffer) sicherung.profile[name] = { items: p.items, keepHairGroups: p.keepHairGroups ?? null };
  Object.assign(sicherung.profile, alt?.profile);   // nach einem abgebrochenen Lauf zählt das erste Original
  if (await idbSet(_HAAR_SICHERUNG_KEY, sicherung) !== true) return 0;
  for (const [name, p, { raus, keep }] of treffer) {
    const neu = { ...p, items: p.items.filter(i => !raus.includes(i)) };
    if (keep.length) neu.keepHairGroups = [...new Set([...(p.keepHairGroups || []), ...keep])];
    PROFILES[name] = neu;
  }
  if (await idbSet('BC_PROFILES_v12', PROFILES) !== true) return 0;
  _saveProfiles();
  await idbSet(_HAAR_SICHERUNG_KEY, { ...sicherung, fertig: true });
  console.log('[BCK] Standard-Haare einmalig entfernt aus:', treffer.map(t => t[0]));
  showStatus('🧹 Einmalig: eingeschriebene Standard-Haare aus ' + treffer.length + ' Profilen entfernt (Originale gesichert)', 'success');
  if (_activeTab === 'outfit') renderProfileList();
  return treffer.length;
}

// Erst wenn Profile und Standards aus der Datenbank da sind
Promise.all([_profileLadung, _standardLadung])
  .then(([profileDa]) => profileDa ? _standardHaareEinmaligBereinigen() : 0)
  .catch(e => console.warn('[BCK] Haar-Bereinigung:', e));

// ── Spiel-Server-Wächter: laufende Abläufe bei DC pausieren ─────────────────
// Verliert BC die Verbindung zum Server ("Server connection lost" → Relog),
// lebt der Loader weiter – die Bridge merkt davon nichts. Der Loader meldet den
// Zustand darum per GAME_STATE (bei jeder Änderung), PONG und PLAYER_DATA:
//   { online, loggedIn, screen, inRoom, room }
// Lange Abläufe (Auto-Screenshot, Bilderserien, Curse-Test, Import-Serie)
// melden sich hier an. Fällt der Server (oder die Bridge) weg, werden sie
// angehalten und ihr laufender Schritt zurück in die Warteschlange gelegt.
// Weiter geht es erst, wenn BC wieder eingeloggt ist, – falls der Ablauf im
// Raum gestartet wurde – wieder in einem Raum steht und das DC_SETTLE_MS lang
// stabil bleibt (nach dem Relog braucht BC Zeit für Raum-Sync und Aussehen).
// Den Raum freiwillig verlassen hält nur alwaysRoom-Abläufe an (Curse-Test –
// ohne Raum-Chat erkennt er keine Curses); alle anderen prüfen den Raum erst
// bei der Rückkehr nach einem DC.
// Alter Loader ohne GAME_STATE: _gameState bleibt null → Verhalten wie bisher.
const DC_SETTLE_MS = 5000;
let _gameState = null;
const _dcJobs = {};  // id → { label, active(), pause(reason), resume(), alwaysRoom, needRoom, paused, readySince, waitMsg }

function _gameOk(needRoom) {
  if (!_connected) return false;
  const g = _gameState;
  if (!g) return true;
  if (!g.online || !g.loggedIn) return false;
  return !needRoom || g.inRoom;
}

// Verbunden und eingeloggt (ohne Raum-Bedingung): für "Aussehen zurückstellen" beim Stopp einer Serie
function _gameOnline() {
  if (!_connected) return false;
  const g = _gameState;
  return !g || !!(g.online && g.loggedIn);
}

function _gameWaitReason(needRoom) {
  if (!_connected) return 'Verbindung zum BC-Tab verloren';
  const g = _gameState;
  if (!g) return '';
  if (!g.online) return 'BC-Server getrennt';
  if (!g.loggedIn) return 'BC noch nicht wieder eingeloggt';
  if (needRoom && !g.inRoom) return 'nicht in einem Raum';
  return '';
}

function _dcRegisterJob(id, job) {
  _dcJobs[id] = Object.assign({ alwaysRoom: false, needRoom: false, paused: false, readySince: 0, waitMsg: '' }, job);
}

// Beim Start eines Ablaufs: im Raum begonnen → muss nach einem DC wieder im Raum sein
function _dcJobStart(id) {
  const j = _dcJobs[id];
  if (!j) return;
  j.paused = false; j.readySince = 0; j.waitMsg = '';
  j.needRoom = j.alwaysRoom || !!_gameState?.inRoom;
}

function _dcIsPaused(id) { return !!_dcJobs[id]?.paused; }

// Vor jedem Schritt eines Ablaufs: BC nicht erreichbar → anhalten, true zurück
function _dcHalt(id) {
  const j = _dcJobs[id];
  const needRoom = !!j?.alwaysRoom;
  if (_gameOk(needRoom)) return false;
  _dcPauseJob(id, _gameWaitReason(needRoom));
  return true;
}

// Anhalten – vom Wächter selbst oder von außen (z. B. Screenshot-Timeout).
// Die Wiederaufnahme übernimmt immer _dcEvaluate.
function _dcPauseJob(id, reason) {
  const j = _dcJobs[id];
  if (!j || j.paused) return;
  j.paused = true; j.readySince = 0; j.waitMsg = reason || '';
  try { j.pause(reason); } catch (e) { console.warn('[DC] Pause fehlgeschlagen:', id, e); }
  console.warn('[DC] ' + j.label + ' pausiert:', reason);
  showStatus('⏸ ' + j.label + ' pausiert – ' + (reason || 'wartet') + ' · läuft danach automatisch weiter', 'info');
  _dcPopupNote('⏸ ' + j.label + ' pausiert');
  if (_dcPopupIsOpen()) _dcPopupRender(_dcLinkState());
}

function _dcEvaluate() {
  _dcPopupTick();
  const now = Date.now();
  for (const id of Object.keys(_dcJobs)) {
    const j = _dcJobs[id];
    let active = false;
    try { active = !!j.active(); } catch (e) {}
    if (!active) { j.paused = false; j.readySince = 0; j.waitMsg = ''; continue; }
    if (!j.paused) {
      if (!_gameOk(j.alwaysRoom)) _dcPauseJob(id, _gameWaitReason(j.alwaysRoom));
      continue;
    }
    if (!_gameOk(j.needRoom)) {
      j.readySince = 0;
      const why = _gameWaitReason(j.needRoom);
      if (why && why !== j.waitMsg) {
        j.waitMsg = why;
        showStatus('⏸ ' + j.label + ' wartet – ' + why, 'info');
      }
      continue;
    }
    if (!j.readySince) { j.readySince = now; continue; }
    if (now - j.readySince < DC_SETTLE_MS) continue;
    j.paused = false; j.readySince = 0; j.waitMsg = '';
    const room = _gameState?.room;
    console.log('[DC] ' + j.label + ' wird fortgesetzt', room ? '(Raum ' + room + ')' : '');
    showStatus('▶ ' + j.label + ' läuft weiter' + (room ? ' (Raum „' + room + '“)' : ''), 'info');
    _dcPopupNote('▶ ' + j.label + ' läuft weiter');
    try { j.resume(); } catch (e) { console.warn('[DC] Fortsetzen fehlgeschlagen:', id, e); }
    if (_dcPopupIsOpen()) _dcPopupRender(_dcLinkState());
  }
}
setInterval(_dcEvaluate, 1000);

function _gameStateBadge() {
  const cs = document.getElementById('connStatus');
  if (!cs || !_connected) return;
  const g = _gameState;
  if (!g || (g.online && g.loggedIn)) { cs.textContent = 'Verbunden'; cs.dataset.conn = 'on'; return; }
  cs.textContent = g.online ? 'BC: Relog…' : 'BC-Server getrennt';
  cs.dataset.conn = 'warn';
}

function _gameStateSet(g) {
  const prev = _gameState;
  _gameState = (g && typeof g === 'object')
    ? { online: g.online !== false, loggedIn: !!g.loggedIn, screen: String(g.screen || ''), inRoom: !!g.inRoom, room: g.room ? String(g.room) : null }
    : null;
  if (_gameState && prev?.online !== _gameState.online) {
    if (!_gameState.online) console.warn('[BCK-Popup] BC-Server getrennt');
    else if (prev) console.log('[BCK-Popup] BC-Server wieder verbunden');
  }
  _gameStateBadge();
  _dcEvaluate();
}

// ── Disconnect-Popup (Einstellungen → Werkzeuge → Verbindungswächter) ──────
// Zur eigenen Kontrolle: Popup mit Verlauf vom DC bis zur Rückkehr und den
// pausierten Abläufen. Rein informativ – das Pausieren läuft immer, auch aus.
// Bridge-Verlust zählt erst nach 3 s, weil "🔄 Verbinden" absichtlich kurz trennt.
const DC_POPUP_KEY = 'BC_DC_POPUP_v1';
const DC_BRIDGE_GRACE_MS = 3000;
const _DC_LINK_TEXT = {
  bridge: 'Verbindung zum BC-Tab verloren',
  server: 'BC-Server getrennt',
  relog:  'Server wieder da – BC im Relog',
  noroom: 'Eingeloggt – nicht in einem Raum',
  ok:     'Wieder verbunden',
};
let _dcPopupOn = true;
try { _dcPopupOn = localStorage.getItem(DC_POPUP_KEY) !== '0'; } catch (e) {}
let _dcLinkPrev    = null;  // letzter Verbindungszustand; null = noch nie verbunden
let _dcBridgeSince = 0;
let _dcPopupSeit   = 0;     // Beginn des aktuellen DCs

function _dcLinkState() {
  if (_playerAbgelehnt) return 'aus';
  if (!_connected) return 'bridge';
  const g = _gameState;
  if (!g) return 'ok';
  if (!g.online) return 'server';
  if (!g.loggedIn) return 'relog';
  return g.inRoom ? 'ok' : 'noroom';
}

function _dcPopupIsOpen() {
  return document.getElementById('dcPopup')?.style.display === 'flex';
}

function _dcPopupNote(text) {
  if (!_dcPopupIsOpen()) return;
  const el = document.getElementById('dcPopupLog');
  if (!el) return;
  const t = new Date().toLocaleTimeString('de-DE');
  el.textContent += (el.textContent ? '\n' : '') + t + '  ' + text;
  el.scrollTop = el.scrollHeight;
}

function _dcPopupRender(st) {
  const title = document.getElementById('dcPopupTitle');
  const state = document.getElementById('dcPopupState');
  const jobs  = document.getElementById('dcPopupJobs');
  const weg = st === 'bridge' || st === 'server' || st === 'relog';
  if (title) title.textContent = weg ? '⚠️ Verbindung getrennt' : '✅ ' + (_DC_LINK_TEXT[st] || 'Verbunden');
  if (state) {
    let txt = _DC_LINK_TEXT[st] || st;
    if (st === 'ok' && _gameState?.room) txt += ' – Raum „' + _gameState.room + '“';
    if (_dcPopupSeit) {
      const s = Math.round((Date.now() - _dcPopupSeit) / 1000);
      txt += ' · ' + (weg ? 'seit ' : 'Dauer ') + Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0') + ' min';
    }
    state.textContent = txt;
  }
  if (jobs) {
    const pausiert = Object.values(_dcJobs).filter(j => j.paused).map(j => j.label);
    jobs.textContent = pausiert.length ? '⏸ Pausiert: ' + pausiert.join(', ') : 'Keine laufenden Abläufe pausiert.';
  }
}

function _dcPopupOpen(st) {
  const box = document.getElementById('dcPopup');
  if (!box) return;
  const log = document.getElementById('dcPopupLog');
  if (log) log.textContent = '';
  box.style.display = 'flex';
  _dcPopupNote(_DC_LINK_TEXT[st] || st);
  _dcPopupRender(st);
  try { window.focus(); } catch (e) {}
}

function dcPopupClose() {
  const box = document.getElementById('dcPopup');
  if (box) box.style.display = 'none';
}

function dcPopupTest() {
  const box = document.getElementById('dcPopup');
  if (!box) return;
  document.getElementById('dcPopupLog').textContent = '';
  box.style.display = 'flex';
  _dcPopupNote('TEST – so meldet sich ein Disconnect');
  document.getElementById('dcPopupTitle').textContent = '⚠️ Verbindung getrennt (Test)';
  document.getElementById('dcPopupState').textContent = 'Aktuell: ' + (_DC_LINK_TEXT[_dcLinkState()] || 'nicht verbunden');
  const pausiert = Object.values(_dcJobs).filter(j => j.paused).map(j => j.label);
  document.getElementById('dcPopupJobs').textContent = pausiert.length ? '⏸ Pausiert: ' + pausiert.join(', ') : 'Keine laufenden Abläufe pausiert.';
}

function dcPopupSetOn(on) {
  _dcPopupOn = !!on;
  try { localStorage.setItem(DC_POPUP_KEY, _dcPopupOn ? '1' : '0'); } catch (e) {}
  _dcPopupSyncButtons();
  showStatus(_dcPopupOn ? '🔌 Disconnect-Popup an' : '🔌 Disconnect-Popup aus', 'info');
}

function _dcPopupSyncButtons() {
  document.getElementById('dcPopupOnBtn')?.classList.toggle('on', _dcPopupOn);
  document.getElementById('dcPopupOffBtn')?.classList.toggle('on', !_dcPopupOn);
}
try {
  if (document.readyState !== 'loading') _dcPopupSyncButtons();
  else document.addEventListener('DOMContentLoaded', _dcPopupSyncButtons);
} catch (e) {}

// Läuft bei jeder Auswertung des Wächters (Zustandsmeldung + 1-s-Takt)
function _dcPopupTick() {
  const st = _dcLinkState();
  if (st === 'aus') { _dcLinkPrev = null; _dcBridgeSince = 0; return; }
  if (st === 'bridge') {
    if (!_dcBridgeSince) _dcBridgeSince = Date.now();
    if (Date.now() - _dcBridgeSince < DC_BRIDGE_GRACE_MS) return;
  } else {
    _dcBridgeSince = 0;
  }
  if (_dcLinkPrev === null) {            // erst ab der ersten echten Verbindung zählen
    if (st !== 'bridge') _dcLinkPrev = st;
    return;
  }
  if (st === _dcLinkPrev) {
    if (_dcPopupIsOpen()) _dcPopupRender(st);  // Dauer mitlaufen lassen
    return;
  }
  const prev = _dcLinkPrev;
  _dcLinkPrev = st;
  const warDa  = prev === 'ok' || prev === 'noroom';
  const istWeg = st === 'bridge' || st === 'server' || st === 'relog';
  if (warDa && istWeg) {
    _dcPopupSeit = Date.now();
    if (_dcPopupOn && !_dcPopupIsOpen()) { _dcPopupOpen(st); return; }
  }
  _dcPopupNote(_DC_LINK_TEXT[st] || st);
  if (_dcPopupIsOpen()) _dcPopupRender(st);
}

// ── Profile Screenshot: Canvas-Capture via BC ────────
const _pendingScreenshot = {}; // reqId → profileName

// nachher (optional): wird genau EINMAL aufgerufen – sobald das Bild gespeichert ist, bei einem Fehler, oder spätestens nach 8 s.
// So kann etwas erst NACH dem Foto passieren (z. B. das Outfit wechseln).
const _screenshotNachher = {};   // reqId → einmal()
function captureProfileScreenshot(pname, nachher) {
  const name = _profileNameMap[pname] || pname;
  let einmal = () => {};
  if (typeof nachher === 'function') {
    let erledigt = false;
    einmal = () => { if (erledigt) return; erledigt = true; try { nachher(); } catch (e) { console.warn('[Screenshot] nachher:', e); } };
  }
  if (!name || !PROFILES[name]) { einmal(); return; }
  if (!_connected) { showStatus('❌ Nicht verbunden mit BC', 'error'); einmal(); return; }
  const reqId = 'ss_' + Date.now();
  _pendingScreenshot[reqId] = name;
  _screenshotNachher[reqId] = einmal;
  setTimeout(() => { delete _screenshotNachher[reqId]; einmal(); }, 8000);   // Sicherheitsnetz: bleibt die Antwort aus, geht es trotzdem weiter

  // Nutzt Player.Canvas (wie LSCG-Outfit): schneller, nur der Charakter, kein UI-Hintergrund.
  // Sendet SCREENSHOT_DATA (nicht CANVAS_PREVIEW_DATA) damit kein Slideshow-Callback ausgelöst wird.
  const J_reqId = JSON.stringify(reqId);
  const code = '(function(){'
    + 'CharacterRefresh(Player,false,false);'
    + 'CharacterLoadCanvas(Player);'
    + 'setTimeout(function(){'
    + '  try{'
    + '    var src=Player.Canvas;'
    + '    if(!src||!src.width)throw new Error("Canvas leer");'
    + '    var oc=document.createElement("canvas");oc.width=src.width;oc.height=src.height;'
    + '    oc.getContext("2d").drawImage(src,0,0);'
    + '    var id=oc.getContext("2d").getImageData(0,0,oc.width,oc.height);'
    + '    var px=id.data,W=oc.width,H=oc.height;'
    + '    var x0=W,x1=0,y0=H,y1=0;'
    + '    for(var r=0;r<H;r++){for(var c=0;c<W;c++){'
    + '      var ii=(r*W+c)*4;'
    + '      if(px[ii]>5||px[ii+1]>5||px[ii+2]>5){'
    + '        if(c<x0)x0=c;if(c>x1)x1=c;if(r<y0)y0=r;if(r>y1)y1=r;'
    + '      }'
    + '    }}'
    + '    if(x1<x0){x0=0;y0=0;x1=W-1;y1=H-1;}'
    + '    var pad=20;'
    + '    x0=Math.max(0,x0-pad);y0=Math.max(0,y0-pad);'
    + '    x1=Math.min(W-1,x1+pad);y1=Math.min(H-1,y1+pad);'
    + '    var cw=x1-x0+1,ch=y1-y0+1;'
    + '    var cc=document.createElement("canvas");cc.width=cw;cc.height=ch;'
    + '    var ctx2=cc.getContext("2d");'
    + '    ctx2.fillStyle="#000";ctx2.fillRect(0,0,cw,ch);'
    + '    ctx2.drawImage(oc,x0,y0,cw,ch,0,0,cw,ch);'
    + '    window.__BCK_popupRef.postMessage({app:"BCKonfigurator",type:"SCREENSHOT_DATA",reqId:' + J_reqId + ',data:cc.toDataURL("image/jpeg",0.88)},"' + TOOL_ORIGIN + '");'
    + '  }catch(e){'
    + '    window.__BCK_popupRef.postMessage({app:"BCKonfigurator",type:"SCREENSHOT_DATA",reqId:' + J_reqId + ',err:e.message},"' + TOOL_ORIGIN + '");'
    + '  }'
    + '},250);'
    + '})();';

  bcSend({ type: 'EXEC', code }, true);
  showStatus('📸 Screenshot wird aufgenommen…', 'info');
}

// ── Auto-Screenshot Slideshow ─────────────────────────
let _slideshowTimer   = null;
let _slideshowQueue   = [];
let _slideshowTotal   = 0;
let _slideshowPaused  = false; // true = pausiert (Disconnect), wartet auf Reconnect
let _slideshowRunning = false; // true sobald Slideshow läuft (auch wenn Queue leer aber Capture läuft)
const SLIDESHOW_GAP_MS = 30;   // Pause zwischen zwei Profilen (früher 250 ms, siehe Handler der Antwort)
let _slideshowStat = null;     // Zeitmessung des laufenden Durchlaufs: { n, ms, a, r, c, mit }

// Eine fertige Aufnahme verbuchen: Umlaufzeit (Anfrage → Antwort) und – falls der Spiel-Tab sie mitschickt –
// die Aufteilung im Spiel (Anlegen / Zeichnen / Bild erzeugen). So lässt sich sehen, wo die Zeit bleibt.
function _slideshowStatErfassen(entry, data) {
  const s = _slideshowStat;
  if (!s || !_slideshowRunning) return;
  const ms = entry && entry.t0 ? Date.now() - entry.t0 : 0;
  s.n++; s.ms += ms;
  if (data && data.t) { s.a += data.t.a || 0; s.r += data.t.r || 0; s.c += data.t.c || 0; s.mit++; }
  console.log('[BCU] Auto-Screenshot "' + (entry?.name ?? entry) + '": ' + ms + ' ms'
    + (data && data.t ? ' (Spiel: Anlegen ' + data.t.a + ' · Zeichnen ' + data.t.r + ' · Bild ' + data.t.c + ' ms)' : ''));
}

function _slideshowZeitText(lang) {
  const s = _slideshowStat;
  if (!s || s.n < 1) return '';
  const fmt = ms => (ms / 1000).toFixed(1).replace('.', ',');
  let t = 'Ø ' + fmt(s.ms / s.n + SLIDESHOW_GAP_MS) + ' s/Profil';
  if (lang && s.mit) {
    t += ' (im Spiel: Anlegen ' + Math.round(s.a / s.mit) + ' · Zeichnen ' + Math.round(s.r / s.mit) + ' · Bild ' + Math.round(s.c / s.mit) + ' ms)';
  }
  return t;
}

function toggleProfileSlideshow() {
  if (_slideshowRunning || _slideshowTimer !== null || _slideshowQueue.length || _slideshowPaused) {
    _stopProfileSlideshow();
    showStatus('⏹ Auto-Screenshot gestoppt', 'info');
    return;
  }
  _startProfileSlideshow();
}

function _startProfileSlideshow() {
  if (!_connected) { showStatus('❌ Nicht verbunden mit BC', 'error'); return; }
  if (!_gameOk(false)) { showStatus('❌ ' + _gameWaitReason(false) + ' – Auto-Screenshot nicht gestartet', 'error'); return; }
  // Alle Profile ohne Screenshot sammeln – nur wenn bekannt ist, welche Bilder es gibt (sonst würden vorhandene neu erzeugt)
  if (!_bildExistenzSicher('profile')) { showStatus('⏳ Die Bilder werden noch geladen – gleich nochmal versuchen', 'info'); return; }
  _slideshowQueue = Object.keys(PROFILES).filter(n => !_hatBild('profile', n));
  _slideshowTotal  = _slideshowQueue.length;
  if (!_slideshowTotal) {
    showStatus('✅ Alle Profile haben bereits einen Screenshot', 'info');
    return;
  }
  _slideshowRunning = true;
  _slideshowPaused  = false;
  _slideshowStat    = { n: 0, ms: 0, a: 0, r: 0, c: 0, mit: 0 };
  _dcJobStart('slideshow');
  // Originaloutfit vor dem Start sichern – wird vor jedem Profil wiederhergestellt
  // damit Haare/Slots aus Profil N nicht in Profil N+1 überlaufen.
  // AFK-Symbol (falls schon gesetzt) vorher weg, sonst steckt es in der gesicherten Ausgangslage
  bcSend({ type: 'EXEC', code: '(function(){try{if(typeof AfkTimerReset==="function")AfkTimerReset();}catch(_e){}'
    + 'window.__BCU_slideshowOrig=Player.Appearance.slice();})();' }, true);
  const btn = document.getElementById('profileSlideshowBtn');
  if (btn) { btn.textContent = '⏹ Stop (' + _slideshowTotal + ')'; btn.classList.add('btn-red'); btn.classList.remove('btn-primary'); }
  showStatus('📸 Auto-Screenshot gestartet – ' + _slideshowTotal + ' Profile', 'info');
  _runNextSlideshow();
}

function _runNextSlideshow() {
  // Verspätete Timer nach Stop/Pause dürfen nichts mehr anstoßen
  if (!_slideshowRunning || _slideshowPaused) return;
  if (!_slideshowQueue.length) {
    const zeit = _slideshowZeitText(true);
    _stopProfileSlideshow();
    showStatus('✅ Auto-Screenshot fertig – alle Screenshots generiert!' + (zeit ? ' · ' + zeit : ''), 'success');
    return;
  }
  // Server/Bridge weg → pausieren, der Wächter setzt fort (Profil bleibt in der Queue)
  if (_dcHalt('slideshow')) return;
  const name = _slideshowQueue.shift();
  const remaining = _slideshowQueue.length;
  const done = _slideshowTotal - remaining;
  // Profil ausführen (lädt Outfit in BC)
  const p = PROFILES[name];
  if (p) {
    // Restore-Präambel: stellt Originaloutfit wieder her bevor das Profil-Outfit angewendet wird.
    // So überlaufen Haare/Slots aus Profil N nicht in Profil N+1.
    const restorePreamble = ''
      + 'if(window.__BCU_slideshowOrig){'
      + '  Player.Appearance.splice(0,Player.Appearance.length);'
      + '  window.__BCU_slideshowOrig.forEach(function(i){Player.Appearance.push(i);});'
      + '  CharacterRefresh(Player,false,false);'
      + '}';
    if (p._outfitCode) {
      // LSCG-Profil: LZString-Bundle → single EXEC (apply + capture atomar)
      captureProfileViaCanvas(name, p._outfitCode, null);
    } else {
      // Normales Profil: raw-JS-Code aus UI → in single EXEC einbetten
      loadProfile(name);
      // 20ms reichen – loadProfile ist synchron, wir brauchen nur einen Microtask-Flush
      setTimeout(() => {
        // Code direkt aus OUTFIT bauen, ohne Schlösser (Screenshots legen nie ein Schloss an). Das Textfeld
        // bleibt unverändert mit Schlössern – "Run" soll sie weiter anlegen.
        const rawCode = _outfitCodeBauen({ ohneSchloesser: true });
        captureProfileViaCanvas(name, null, rawCode ? rawCode.trim() : null);
      }, 20);
    }
    const zeit = _slideshowZeitText(false);
    showStatus('📸 (' + done + '/' + _slideshowTotal + ') "' + name + '" – noch ' + remaining + ' übrig' + (zeit ? ' · ' + zeit : ''), 'info');
    const btn = document.getElementById('profileSlideshowBtn');
    if (btn) btn.textContent = '⏹ Stop (' + remaining + ')';
    // Kein _slideshowTimer mehr – _handleCanvasPreviewData ruft _runNextSlideshow() nach Capture auf
  } else {
    // Profil nicht vorhanden → überspringen
    _runNextSlideshow();
  }
}

// DC-Pause: laufende Aufnahme verwerfen (sie könnte mitten im Relog entstehen)
// und das Profil vorne wieder einreihen – nichts wird übersprungen.
function _slideshowPause() {
  _slideshowPaused = true;
  clearTimeout(_slideshowTimer);
  _slideshowTimer = null;
  Object.keys(_pendingProfileCapture).forEach(k => {
    const e = _pendingProfileCapture[k];
    clearTimeout(e?.timeoutId);
    delete _pendingProfileCapture[k];
    const n = e?.name ?? e;
    if (n && !_slideshowQueue.includes(n)) _slideshowQueue.unshift(n);
  });
  const btn = document.getElementById('profileSlideshowBtn');
  if (btn) btn.textContent = '⏸ Pausiert (' + _slideshowQueue.length + ')';
}

function _slideshowResume() {
  _slideshowPaused = false;
  const btn = document.getElementById('profileSlideshowBtn');
  if (btn) btn.textContent = '⏹ Stop (' + _slideshowQueue.length + ')';
  // Originaloutfit nur neu sichern, wenn es fehlt (BC-Tab neu geladen). Nach
  // einem Relog lädt BC das Aussehen vom Server – das ist das Original, weil der
  // Durchlauf nie synchronisiert. Ein erneutes Sichern könnte sonst ein gerade
  // lokal angelegtes Profil-Outfit zum "Original" machen.
  bcSend({ type: 'EXEC', code: '(function(){if(!window.__BCU_slideshowOrig)window.__BCU_slideshowOrig=Player.Appearance.slice();})();' }, true);
  setTimeout(_runNextSlideshow, 500);
}

_dcRegisterJob('slideshow', {
  label: 'Auto-Screenshot',
  active: () => _slideshowRunning,
  pause: _slideshowPause,
  resume: _slideshowResume,
});

function _stopProfileSlideshow() {
  clearTimeout(_slideshowTimer);
  _slideshowTimer   = null;
  _slideshowQueue   = [];
  _slideshowTotal   = 0;
  _slideshowPaused  = false;
  _slideshowRunning = false;
  // Laufende Canvas-Captures abbrechen + Timeouts clearen
  Object.values(_pendingProfileCapture).forEach(e => clearTimeout(e?.timeoutId));
  Object.keys(_pendingProfileCapture).forEach(k => delete _pendingProfileCapture[k]);
  // Originaloutfit nach dem Slideshow wiederherstellen + Server-Sync.
  // Ist BC gerade vom Server getrennt, lädt der Relog das Original ohnehin vom Server.
  if (_gameOnline()) {
    // Pose von vor dem Durchlauf zurück (alle Bilder wurden stehend aufgenommen), dann Aussehen + Sync
    bcSend({ type: 'EXEC', code: _SHOT_POSE_ZURUECK + '(function(){'
      + 'if(!window.__BCU_slideshowOrig)return;'
      + 'Player.Appearance.splice(0,Player.Appearance.length);'
      + 'window.__BCU_slideshowOrig.forEach(function(i){Player.Appearance.push(i);});'
      + 'CharacterRefresh(Player,false,false);'
      + 'if(typeof ServerPlayerAppearanceSync==="function")ServerPlayerAppearanceSync();'
      + 'else if(typeof ServerSend==="function")ServerSend("AccountUpdate",{Appearance:Player.Appearance});'
      + 'window.__BCU_slideshowOrig=null;'
      + '})();' }, true);
  }
  const btn = document.getElementById('profileSlideshowBtn');
  if (btn) { btn.textContent = '📸 Auto-Screenshot'; btn.classList.remove('btn-red'); btn.classList.add('btn-primary'); }
}

// Called from postMessage handler when BC responds with SCREENSHOT_DATA
function _handleScreenshotData(data) {
  // Wheel-Screenshots haben eigenen Pending-Store (reqId-Präfix 'wss_')
  if (typeof data.reqId === 'string' && data.reqId.startsWith('wss_')) {
    _handleWheelShotData(data);
    return;
  }
  const name = _pendingScreenshot[data.reqId];
  delete _pendingScreenshot[data.reqId];
  const nach = _screenshotNachher[data.reqId] || (() => {});
  delete _screenshotNachher[data.reqId];
  if (!name) { nach(); return; }
  if (data.err) { showStatus('❌ Screenshot: ' + data.err, 'error'); nach(); return; }
  if (!data.data) { showStatus('❌ Screenshot: Keine Daten', 'error'); nach(); return; }

  // Resize to max 520×693 before storing (keeps file small)
  const imgEl = new Image();
  imgEl.onload = () => {
    const MAX_W = 520, MAX_H = 1040;
    let w = imgEl.naturalWidth, h = imgEl.naturalHeight;
    const scale = Math.min(1, MAX_W / w, MAX_H / h);
    w = Math.round(w * scale); h = Math.round(h * scale);
    const canvas = document.createElement('canvas');
    canvas.width = w; canvas.height = h;
    canvas.getContext('2d').drawImage(imgEl, 0, 0, w, h);
    PROFILE_SCREENSHOTS[name] = canvas.toDataURL('image/jpeg', 0.88);
    _saveProfileScreenshots();
    if (_activeTab === 'outfit' && !_profilBildAktualisieren(name)) renderProfileList();   // nur im sichtbaren Tab zeichnen (die Aufnahme läuft auch im Hintergrund)
    showStatus('✅ Screenshot gespeichert für "' + name + '"', 'success');
    const mod = document.getElementById('profileModal');
    if (mod?.classList.contains('open') && _profileModalName === name) _renderProfileModal(name);
    nach();
  };
  imgEl.onerror = () => { showStatus('❌ Screenshot: Bild nicht lesbar', 'error'); nach(); };
  imgEl.src = data.data;
}

// ── Canvas-Vorschau: öffnet TARGET.Canvas als styled Tab ─
const _pendingCanvasPreview = {};

function openCanvasPreview() {
  if (!_connected) { showStatus('❌ Nicht verbunden mit BC', 'error'); return; }

  const mode = document.getElementById('targetMode')?.value;
  let memberNum = null;
  if (mode === 'other') {
    const sel = document.getElementById('targetMember')?.value;
    const dir = document.getElementById('targetMemberDirect')?.value;
    const raw = sel || dir;
    if (raw) memberNum = parseInt(raw, 10);
  }

  const reqId = 'cv_' + Date.now();
  _pendingCanvasPreview[reqId] = true;

  const targetExpr = memberNum
    ? 'ChatRoomCharacter.find(function(c){return c.MemberNumber===' + memberNum + ';})'
    : 'Player';

  const code = '(function(){'
    + 'var T=' + targetExpr + ';'
    + 'if(!T){window.__BCK_popupRef.postMessage({app:"BCKonfigurator",type:"CANVAS_PREVIEW_DATA",reqId:' + JSON.stringify(reqId) + ',err:"Spieler nicht im Raum"},"' + TOOL_ORIGIN + '");return;}'
    + 'try{CharacterLoadCanvas(T);}catch(e){}'
    + 'requestAnimationFrame(function(){'
    + 'try{'
    + 'var src=T.Canvas;'
    + 'if(!src||!src.width)throw new Error("Canvas leer");'
    + 'var oc=document.createElement("canvas");oc.width=src.width;oc.height=src.height;'
    + 'oc.getContext("2d").drawImage(src,0,0);'
    + 'var d=oc.toDataURL("image/png");'
    + 'window.__BCK_popupRef.postMessage({app:"BCKonfigurator",type:"CANVAS_PREVIEW_DATA",reqId:' + JSON.stringify(reqId) + ','
    + 'data:d,name:T.Nickname||T.Name,memberNumber:T.MemberNumber,'
    + 'itemCount:(T.Appearance||[]).length,width:src.width,height:src.height},"' + TOOL_ORIGIN + '");'
    + '}catch(e){'
    + 'window.__BCK_popupRef.postMessage({app:"BCKonfigurator",type:"CANVAS_PREVIEW_DATA",reqId:' + JSON.stringify(reqId) + ',err:e.message},"' + TOOL_ORIGIN + '");'
    + '}'
    + '});'
    + '})();';

  bcSend({ type: 'EXEC', code }, true);
  showStatus('🖼 Canvas wird geladen…', 'info');
}

function _handleCanvasPreviewData(data) {
  // ── LSCG-Capture (reqId beginnt mit 'os_') ──────────
  if (_pendingOsCapture[data.reqId] !== undefined) {
    const { mk, fp, vIdx } = _pendingOsCapture[data.reqId];
    delete _pendingOsCapture[data.reqId];

    if (data.err) {
      if (data.err.startsWith('DECODE_FAIL:') || data.err.startsWith('APPLY_FAIL:')) {
        // Kaputten Code markieren → Karte zeigt Repair-Button
        const vKey = fp ? (mk + '|' + fp) : mk;
        _osBrokenCodes[vKey] = data.err;
        showStatus('⚠️ #' + mk + ': Code fehlerhaft – Reparieren?', 'error');
        if (_activeTab === 'outfit-scan') renderOutfitScanTab();
      } else if (String(data.err).startsWith('SPERRE_FAIL')) {
        // Ohne Sync-Sperre wird nichts angelegt – Serie beenden, den Code NICHT als kaputt markieren
        _osCaptureQueue = [];
        showStatus('❌ Bilderserie abgebrochen: Sync-Sperre im Spiel-Tab nicht möglich – es wurde nichts angelegt', 'error');
      } else {
        showStatus('❌ #' + mk + ': ' + data.err, 'error');
      }
    } else if (data.data) {
      // Vollständig? Sonst bis zu SHOT_WIEDERHOLUNGEN Mal neu aufnehmen; bleibt es unvollständig, ersetzt es nie ein vorhandenes Bild
      const storeKey = fp ? (mk + '|' + fp) : mk;
      const flag = 'lscg:' + storeKey;
      const wer = '#' + mk + (LSCG_DB[mk]?.name ? ' ' + LSCG_DB[mk].name : '') + (typeof vIdx === 'number' ? ' · Version ' + (vIdx + 1) : '');
      const urteil = _shotDiagUrteil(data.diag);
      const ent = _shotEntscheiden(flag, urteil, typeof vIdx === 'number');
      const unvoll = ent.art === 'unvollstaendig';
      if (ent.art === 'wiederholen') {
        _shotProtokollEintrag('LSCG', wer, data.diag, urteil, ent.versuch, 'wiederholt');
        showStatus('⚠️ ' + wer + ': Bild unvollständig (' + urteil.grund + ') – Wiederholung ' + ent.versuch + '/' + SHOT_WIEDERHOLUNGEN, 'error');
        if (!_osCaptureQueue.some(i => i.mk === mk && i.vIdx === vIdx)) _osCaptureQueue.unshift({ mk, vIdx });
        _runNextOsCapture();
        return;
      }
      if (unvoll && _hatBild('lscg', storeKey) && !_bildUnvoll.has(flag)) {
        _shotProtokollEintrag('LSCG', wer, data.diag, urteil, ent.versuch, 'nicht gespeichert – das vorhandene Bild bleibt');
        showStatus('⚠️ ' + wer + ': auch nach ' + SHOT_WIEDERHOLUNGEN + ' Wiederholungen unvollständig (' + urteil.grund + ') – das vorhandene Bild bleibt', 'error');
        _runNextOsCapture();
        return;
      }
      _shotProtokollEintrag('LSCG', wer, data.diag, urteil, ent.versuch, unvoll ? 'gespeichert, als unvollständig markiert' : 'gespeichert');
      const imgEl = new Image();
      imgEl.onload = function() {
        const MAX_W = 520, MAX_H = 1040;
        let w = imgEl.naturalWidth, h = imgEl.naturalHeight;
        const scale = Math.min(1, MAX_W / w, MAX_H / h);
        w = Math.round(w * scale); h = Math.round(h * scale);
        const oc = document.createElement('canvas');
        oc.width = w; oc.height = h;
        oc.getContext('2d').drawImage(imgEl, 0, 0, w, h);
        const dataUrl = oc.toDataURL('image/jpeg', 0.88);
        // Versionsspezifisch speichern: mk|fp (falls fp bekannt)
        LSCG_SCREENSHOTS[storeKey] = dataUrl;
        _saveLscgScreenshots();
        _syncLscgScreenshotToProfiles(mk, fp);
        // Markierung: unvollständig → ⚠ an der Karte; ein vollständiges Bild nimmt sie weg
        if (unvoll !== _bildUnvoll.has(flag)) {
          if (unvoll) _bildUnvoll.add(flag); else _bildUnvoll.delete(flag);
          _kleinSpeichern(BILD_UNVOLL_KEY, _bildUnvoll);
        }
        if (_activeTab === 'outfit-scan' && !_osBildAktualisieren(storeKey)) _debouncedRenderOutfitScanTab();
        if (unvoll) showStatus('⚠️ ' + wer + ': Bild gespeichert, aber unvollständig (' + urteil.grund + ') – mit „Bild neu aufnehmen“ wiederholen', 'error');
        else showStatus('✅ Bild gespeichert', 'success');
        if (_pendingOsTab === mk) {
          _pendingOsTab = null;
          openOsLightbox(mk);
        }
      };
      imgEl.src = data.data;
    }
    _runNextOsCapture();
    return;
  }

  // ── Profil-Canvas-Capture (reqId beginnt mit 'ps_') ──────────
  if (_pendingProfileCapture[data.reqId] !== undefined) {
    const entry = _pendingProfileCapture[data.reqId];
    const name = entry?.name ?? entry; // Kompatibilität: früher war es ein String
    clearTimeout(entry?.timeoutId);
    delete _pendingProfileCapture[data.reqId];
    console.log('[BCU] ps_ capture empfangen:', name, 'err:', data.err || 'none');

    // Nächstes Profil SOFORT anstoßen. Das Spiel hat sein Aussehen schon wieder zurückgesetzt (_restore
    // läuft direkt nach dem Senden), und das Dekodieren/Verkleinern/Speichern unten braucht der nächste
    // Lauf nicht. Früher: erst danach plus 250 ms Pause – die Pause stammte aus der Zeit, als pro Bild
    // Server-Pushes rausgingen; die gibt es im Screenshot-Durchlauf nicht mehr.
    setTimeout(_runNextSlideshow, SLIDESHOW_GAP_MS);
    _slideshowStatErfassen(entry, data);

    if (data.err) {
      if (String(data.err).startsWith('SPERRE_FAIL') && _slideshowRunning) {
        // Ohne Sync-Sperre wird nichts angelegt (dein Aussehen dürfte sonst beim Raum-Beitritt zum Server gehen)
        _stopProfileSlideshow();
        showStatus('❌ Auto-Screenshot abgebrochen: Sync-Sperre im Spiel-Tab nicht möglich – es wurde nichts angelegt', 'error');
      } else {
        showStatus('⚠️ Profil-Screenshot "' + name + '": ' + data.err, 'error');
      }
    } else if (data.data) {
      // Vollständig? Sonst (im Durchlauf) bis zu SHOT_WIEDERHOLUNGEN Mal neu aufnehmen; bleibt es unvollständig, ersetzt es nie ein vorhandenes Bild
      const wer = 'Profil: ' + name;
      const urteil = _shotDiagUrteil(data.diag);
      const ent = _shotEntscheiden('profil:' + name, urteil, _slideshowRunning);
      const unvoll = ent.art === 'unvollstaendig';
      if (ent.art === 'wiederholen') {
        _shotProtokollEintrag('Profil', wer, data.diag, urteil, ent.versuch, 'wiederholt');
        showStatus('⚠️ ' + wer + ': Bild unvollständig (' + urteil.grund + ') – Wiederholung ' + ent.versuch + '/' + SHOT_WIEDERHOLUNGEN, 'error');
        if (!_slideshowQueue.includes(name)) _slideshowQueue.unshift(name);   // der schon geplante nächste Lauf nimmt es zuerst
        return;
      }
      if (unvoll && _hatBild('profile', name)) {
        _shotProtokollEintrag('Profil', wer, data.diag, urteil, ent.versuch, 'nicht gespeichert – das vorhandene Bild bleibt');
        showStatus('⚠️ ' + wer + ': unvollständig (' + urteil.grund + ') – das vorhandene Bild bleibt', 'error');
        return;
      }
      _shotProtokollEintrag('Profil', wer, data.diag, urteil, ent.versuch, unvoll ? 'gespeichert (unvollständig)' : 'gespeichert');
      const imgEl = new Image();
      imgEl.onload = function() {
        const MAX_W = 520, MAX_H = 1040;
        let w = imgEl.naturalWidth, h = imgEl.naturalHeight;
        const scale = Math.min(1, MAX_W / w, MAX_H / h);
        w = Math.round(w * scale); h = Math.round(h * scale);
        const oc = document.createElement('canvas');
        oc.width = w; oc.height = h;
        oc.getContext('2d').drawImage(imgEl, 0, 0, w, h);
        PROFILE_SCREENSHOTS[name] = oc.toDataURL('image/jpeg', 0.88);
        _saveProfileScreenshots();
        if (_activeTab === 'outfit' && !_profilBildAktualisieren(name)) renderProfileList();   // nur im sichtbaren Tab zeichnen (die Aufnahme läuft auch im Hintergrund)
        // Im Durchlauf zeigt die Fortschrittszeile den Stand; eine Meldung je Bild würde sie überschreiben
        if (unvoll) showStatus('⚠️ ' + wer + ': gespeichert, aber unvollständig (' + urteil.grund + ')', 'error');
        else if (!_slideshowRunning) showStatus('✅ Screenshot: "' + name + '"', 'success');
        const mod = document.getElementById('profileModal');
        if (mod?.classList.contains('open') && _profileModalName === name) _renderProfileModal(name);
      };
      imgEl.src = data.data;
    }
    return;
  }

  // ── Standard Canvas-Vorschau (Tab öffnen) ───────────
  if (!_pendingCanvasPreview[data.reqId]) return;
  delete _pendingCanvasPreview[data.reqId];

  if (data.err) { showStatus('❌ Canvas-Vorschau: ' + data.err, 'error'); return; }
  if (!data.data) { showStatus('❌ Canvas-Vorschau: Keine Daten', 'error'); return; }

  const name      = data.name      || '–';
  const membNum   = data.memberNumber ?? '–';
  const itemCount = data.itemCount  ?? '–';
  const w         = data.width      ?? '–';
  const h         = data.height     ?? '–';

  const tab = window.open('', '_blank');
  if (!tab) { showStatus('❌ Popup blockiert – bitte Popup-Blocker deaktivieren', 'error'); return; }

  tab.document.write(`<!DOCTYPE html>
<html lang="de">
<head>
<meta charset="UTF-8">
<title>#${escHtml(membNum)} – ${escHtml(name)}</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Inter+Tight:wght@400;600;700;800&family=JetBrains+Mono:wght@400;500&display=swap" rel="stylesheet">
<style>
:root{
  --bg:#0d0d0f;--bg2:#141418;--bg3:#1a1a20;
  --border:rgba(255,255,255,0.06);--border2:rgba(255,255,255,0.12);
  --accent:oklch(72% 0.13 58);--accent-text:oklch(82% 0.1 62);
  --accent-soft:oklch(72% 0.13 58 / 0.14);--accent-line:oklch(72% 0.13 58 / 0.35);
  --text:#f4f2ee;--text2:#a8a69f;--text3:#6d6b66;
  --green:#34d399;--gd:rgba(6,78,59,0.6);
  --shadow-lg:0 16px 48px rgba(0,0,0,0.5),0 4px 12px rgba(0,0,0,0.35);
  --r-xl:22px;--font-ui:'Inter Tight',system-ui,sans-serif;--font-mono:'JetBrains Mono',monospace;
}
*,*::before,*::after{box-sizing:border-box;margin:0;padding:0}
html,body{min-height:100vh;background:var(--bg);color:var(--text);font-family:var(--font-ui);font-size:13.5px}
body{display:flex;align-items:flex-start;justify-content:center;padding:32px 16px}
.card{background:var(--bg2);border:1px solid var(--border2);border-radius:var(--r-xl);box-shadow:var(--shadow-lg);overflow:hidden;width:340px}
.card-header{padding:16px 18px 12px;border-bottom:1px solid var(--border);display:flex;align-items:center;gap:10px}
.dot{width:8px;height:8px;border-radius:50%;background:var(--green);box-shadow:0 0 6px var(--green);flex-shrink:0}
.card-title{font-size:1rem;font-weight:800;color:var(--accent-text)}
.card-sub{font-size:.75rem;color:var(--text3);font-family:var(--font-mono);margin-top:1px}
.img-wrap{background:var(--bg3);display:flex;align-items:center;justify-content:center;border-bottom:1px solid var(--border);overflow:hidden}
.img-wrap img{width:100%;display:block}
.card-footer{padding:12px 18px;display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}
.badge{display:inline-flex;align-items:center;gap:5px;padding:3px 9px;border-radius:9999px;font-size:.75rem;font-weight:600;font-family:var(--font-mono);background:var(--accent-soft);color:var(--accent-text);border:1px solid var(--accent-line)}
.badge-green{background:var(--gd);color:var(--green);border-color:rgba(52,211,153,0.25)}
.meta{font-size:.75rem;color:var(--text3);font-family:var(--font-mono)}
</style>
</head>
<body>
<div class="card">
  <div class="card-header">
    <div class="dot"></div>
    <div>
      <div class="card-title">${escHtml(name)}</div>
      <div class="card-sub">#${escHtml(membNum)}</div>
    </div>
  </div>
  <div class="img-wrap"><img src="${escHtml(data.data)}" alt="${escHtml(name)}"></div>
  <div class="card-footer">
    <span class="badge badge-green">✅ Canvas OK</span>
    <span class="badge">${itemCount} Items</span>
    <span class="meta">${w}\xd7${h}px</span>
  </div>
</div>
</body></html>`);
  tab.document.close();
  showStatus('🖼 Canvas-Vorschau geöffnet', 'success');
}

// ── Bild neu aufnehmen (Profil) ───────────────────────
// Wie ein Durchlauf des Auto-Screenshots für ein einzelnes Profil: das Profil wird lokal angezogen (stehend, ohne
// Schloss, AFK-Uhr zurück), fotografiert und dein Aussehen kommt zurück. Das vorhandene Bild wird erst ersetzt,
// wenn das neue fertig ist. (Ein Hochladen eigener Dateien gibt es nicht mehr.)

// Den Aufnahmecode eines Profils erzeugen, OHNE deinen Outfit-Aufbau im Item Manager zu verändern (loadProfile überschreibt
// ihn – das darf eine Aufnahme im Hintergrund nicht, dort können ungespeicherte Items stehen). null = nicht möglich.
function _profilCodeOhneEingriff(name) {
  const p = PROFILES[name];
  if (!p || !(p.items || []).length || !Object.keys(CACHE).length) return null;
  const outfit = OUTFIT, keep = _currentProfileKeepHairGroups, ziel = _outfitTargetNum;
  let code = null;
  try {
    // Das Bild zeigt immer dein eigenes Aussehen (Player.Canvas) – ein gewähltes Outfit-Ziel (anderer Spieler) darf hier nicht greifen
    _outfitTargetNum = null;
    loadProfile(name);
    if (OUTFIT.length === p.items.length) code = _outfitCodeBauen({ ohneSchloesser: true });
  } finally {
    OUTFIT = outfit; _currentProfileKeepHairGroups = keep; _outfitTargetNum = ziel;
    try { _autoOutfitCode(); } catch (e) {}
  }
  return code ? code.trim() : null;
}

// Gemeinsamer Kern (Knopf im Profil-Fenster und Auto-Bild): true = die Aufnahme wurde gestartet. meldung=false: leise.
function _profilBildAufnehmen(name, meldung) {
  const p = PROFILES[name];
  if (!p) return false;
  const sag = (t, art) => { if (meldung !== false) showStatus(t, art); };
  if (!_connected) { sag('❌ Nicht verbunden mit BC', 'error'); return false; }
  if (_slideshowRunning) { sag('⏳ Der Auto-Screenshot läuft – danach einzeln aufnehmen', 'info'); return false; }
  if (!_gameOk(false)) { sag('❌ ' + _gameWaitReason(false) + ' – Bild nicht aufgenommen', 'error'); return false; }
  if (p._outfitCode) {
    captureProfileViaCanvas(name, p._outfitCode, null);
  } else {
    if (!(p.items || []).length) { sag('❌ Profil "' + name + '" hat keine Items', 'error'); return false; }
    if (!Object.keys(CACHE).length) { sag('❌ Cache nicht geladen! Erst Dump-Script ausführen und Cache importieren.', 'error'); return false; }
    const roh = _profilCodeOhneEingriff(name);
    if (!roh) { sag('❌ Kein Code generiert', 'error'); return false; }
    captureProfileViaCanvas(name, null, roh);
  }
  return true;
}

function profilBildNeu(pname) {
  const name = _profileNameMap[pname] || pname;
  if (!name || !PROFILES[name]) return;
  if (_profilBildAufnehmen(name)) showStatus('📸 Bild von "' + name + '" wird aufgenommen…', 'info');
}

function removeProfileScreenshot(pname) {
  const name = _profileNameMap[pname] || pname;
  if (!name) return;
  if (!_hatBild('profile', name)) return;
  if (!confirm('Profil-Bild von "' + name + '" entfernen?')) return;
  if (PROFILE_SCREENSHOTS[name]) delete PROFILE_SCREENSHOTS[name]; else idbScreenshotDelete('profile', name);   // ggf. noch nicht im Speicher
  _bildKeyWeg('profile', name);
  _saveProfileScreenshots();
  if (!_profilBildAktualisieren(name)) renderProfileList();
  const mod = document.getElementById('profileModal');
  if (mod?.classList.contains('open') && _profileModalName === name) _renderProfileModal(name);
}

// ── Profile Modal ─────────────────────────────────────
// Resolves strip sibling names from the DOM (avoids inline JSON in onclick)
function _openProfileCard(slotKey, blockId) {
  // Collect all .pc-thumb elements in the same strip owner block
  const block = document.getElementById(blockId);
  const thumbs = block ? Array.from(block.querySelectorAll('.pc-thumb[data-slot]')) : [];
  const stripNames = thumbs.map(th => _profileNameMap[th.dataset.slot]).filter(Boolean);
  openProfileModal(slotKey, stripNames.length ? stripNames : null);
}

let _profileModalNames = []; // names in current strip
let _profileModalIdx   = 0;
let _profileModalSlot  = null; // 'p_N'
let _profileModalName  = null; // real name

function openProfileModal(slotOrName, stripNamesOrJson) {
  // stripNamesOrJson can be a JS array or a JSON string
  if (stripNamesOrJson) {
    const arr = typeof stripNamesOrJson === 'string' ? JSON.parse(stripNamesOrJson) : stripNamesOrJson;
    _profileModalNames = arr;
  }
  // Resolve name from slot or direct name
  const name = _profileNameMap[slotOrName] || slotOrName;
  _profileModalIdx = Math.max(0, _profileModalNames.indexOf(name));
  _profileModalName = _profileModalNames[_profileModalIdx] || name;
  // Find slot
  const slotIdx = Object.entries(_profileNameMap).find(([,v]) => v === _profileModalName)?.[0];
  _profileModalSlot = slotIdx || slotOrName;
  _renderProfileModal(_profileModalName);
  document.getElementById('profileModal').classList.add('open');
}

function _renderProfileModal(name) {
  const p = PROFILES[name];
  if (!p) return;
  _profileModalName = name;
  const slotEntry = Object.entries(_profileNameMap).find(([,v]) => v === name);
  _profileModalSlot = slotEntry ? slotEntry[0] : null;

  // Reset color freq panel on profile switch
  _pmodColorFreqOpen = false;
  const _cfPanel = document.getElementById('pmodColorFreqPanel');
  if (_cfPanel) { _cfPanel.style.display = 'none'; _cfPanel.innerHTML = ''; }
  const _cfBtn = document.getElementById('pmodColorFreqBtn');
  if (_cfBtn) _cfBtn.textContent = '🎨 Farben';

  const owner = _profileOwnerOf(name);
  const shortName = _profileShortName(name, owner);
  const isFav = PROFILE_FAVS.has(name);
  const img = PROFILE_SCREENSHOTS[name];
  if (!img && _hatBild('profile', name)) {   // Bild liegt noch in der Datenbank: einzeln holen, danach das Fenster nachzeichnen
    idbScreenshotGetMany('profile', [name]).then(g => {
      if (!g[name]) return;
      _bilderEinfuegen('profile', g);
      if (document.getElementById('profileModal')?.classList.contains('open') && _profileModalName === name) _renderProfileModal(name);
    });
  }
  const idx = _profileModalIdx;
  const total = _profileModalNames.length;

  // Title / sub
  document.getElementById('pmodTitle').textContent = shortName;
  document.getElementById('pmodSub').textContent = (p.items?.length ?? 0) + ' Items · ' + (p.date || '—');
  document.getElementById('pmodItemCount').textContent = (p.items?.length ?? 0);
  document.getElementById('pmodDate').textContent = p.date || '—';
  document.getElementById('pmodOwner').textContent = owner;

  // Image
  const imgPanel = document.getElementById('pmodImgPanel');
  // Remove old img if any
  imgPanel.querySelectorAll('img,.pmod-img-placeholder').forEach(el => el.remove());
  if (img) {
    const imgEl = document.createElement('img');
    imgEl.src = img;
    imgPanel.insertBefore(imgEl, imgPanel.firstChild);
  } else {
    const ph = document.createElement('div');
    ph.className = 'pmod-img-placeholder';
    ph.textContent = (shortName[0] || '?').toUpperCase();
    imgPanel.insertBefore(ph, imgPanel.firstChild);
  }

  // Bild aufnehmen / neu aufnehmen / entfernen
  const captureBtn = document.getElementById('pmodCaptureBtn');
  const removeBtn  = document.getElementById('pmodRemoveBtn');
  if (captureBtn) { captureBtn.dataset.pname = name; captureBtn.textContent = img ? '🔄 Bild neu aufnehmen' : '📸 Bild aufnehmen'; }
  if (removeBtn)  { removeBtn.dataset.pname = name; removeBtn.style.display = img ? '' : 'none'; }

  // Fav button
  const favBtn = document.getElementById('pmodFavBtn');
  if (favBtn) { favBtn.textContent = (isFav ? '⭐ Favorit' : '☆ Favorit'); favBtn.classList.toggle('fav-on', isFav); }

  // Nav visibility
  const prevBtn = document.getElementById('pmodPrev');
  const nextBtn = document.getElementById('pmodNext');
  if (prevBtn) prevBtn.style.display = idx > 0 ? '' : 'none';
  if (nextBtn) nextBtn.style.display = idx < total - 1 ? '' : 'none';
}

function closeProfileModal() {
  document.getElementById('profileModal')?.classList.remove('open');
  _pmodColorFreqOpen = false;
}

function profileModalPrev() {
  if (_profileModalIdx > 0) {
    _profileModalIdx--;
    _profileModalName = _profileModalNames[_profileModalIdx];
    const slotEntry = Object.entries(_profileNameMap).find(([,v]) => v === _profileModalName);
    _profileModalSlot = slotEntry ? slotEntry[0] : null;
    _renderProfileModal(_profileModalName);
  }
}
function profileModalNext() {
  if (_profileModalIdx < _profileModalNames.length - 1) {
    _profileModalIdx++;
    _profileModalName = _profileModalNames[_profileModalIdx];
    const slotEntry = Object.entries(_profileNameMap).find(([,v]) => v === _profileModalName);
    _profileModalSlot = slotEntry ? slotEntry[0] : null;
    _renderProfileModal(_profileModalName);
  }
}
function _pmodToggleFav() {
  if (_profileModalName) {
    toggleProfileFav(_profileModalName);
    _renderProfileModal(_profileModalName);
  }
}
function _pmodOpenEdit() {
  closeProfileModal();
  if (_profileModalSlot) profileToggleEdit(_profileModalSlot);
}
function _pmodDelete() {
  if (!_profileModalName) return;
  const pkey = Object.keys(_profileNameMap).find(k => _profileNameMap[k] === _profileModalName);
  if (!pkey) return;
  closeProfileModal();
  deleteProfileByIdx(pkey.replace('p_', ''));
}

// Keyboard navigation for modal
document.addEventListener('keydown', (e) => {
  const mod = document.getElementById('profileModal');
  if (!mod?.classList.contains('open')) return;
  if (e.key === 'Escape') closeProfileModal();
  else if (e.key === 'ArrowLeft') profileModalPrev();
  else if (e.key === 'ArrowRight') profileModalNext();
});

function profileLoadBySlot(slot) {
  const name = _profileNameMap[slot];
  if (name) loadProfile(name);
}

// Lädt Profil UND führt Code sofort aus (▶ Ausführen Button)
function profileExecuteBySlot(slot) {
  const name = _profileNameMap[slot];
  if (!name) return;
  if (!_connected) { showStatus('❌ Nicht verbunden', 'error'); return; }
  const p = PROFILES[name];
  // Handle raw outfit code profiles (from Outfit Import)
  if (p?._outfitCode) {
    if (typeof _oiBuildExecCode === 'function') {
      bcSend({ type: 'EXEC', code: _oiBuildExecCode(p._outfitCode) });
    } else {
      // Fallback if outfit-import.js not loaded yet
      bcSend({ type: 'EXEC', code: '(function(){ try { var _d=LZString.decompressFromBase64(' + JSON.stringify(p._outfitCode) + '); var _a=JSON.parse(_d); if(Array.isArray(_a)){ ServerPlayerInventoryLoad(_a); CharacterRefresh(Player,true,false); } } catch(e){ console.error("[OI]",e); } })();' });
    }
    showStatus('▶ Outfit-Code "' + name + '" ausgeführt', 'success');
    return;
  }
  // Normal profile execution
  loadProfile(name);
  setTimeout(() => {
    const code = document.getElementById('outfitCode')?.value?.trim();
    if (!code) { showStatus('❌ Kein Code generiert – Cache geladen?', 'error'); return; }
    bcSend({ type: 'EXEC', code: '(function(){\n' + code + '\n})();' });
    showStatus('▶ Profil "' + name + '" ausgeführt (' + OUTFIT.length + ' Items)', 'success');
    // Auto-Screenshot falls noch keiner vorhanden – warten bis BC den Outfit gerendert hat. "Vorhanden" fragt die Schlüssel mit
    // (ein Bild, das nur noch nicht geladen ist, darf nicht durch ein neues ersetzt werden); ist unbekannt, welche es gibt: nichts tun.
    if (_bildExistenzSicher('profile') && !_hatBild('profile', name)) {
      setTimeout(() => captureProfileScreenshot(name), 2800);
    }
  }, 60);
}

function toggleProfileFav(name) {
  if (PROFILE_FAVS.has(name)) PROFILE_FAVS.delete(name);
  else PROFILE_FAVS.add(name);
  _kleinSpeichern('BC_PROFILE_FAVS_v1', PROFILE_FAVS);
  if (!_profilFavAktualisieren(name)) renderProfileList();
}

function setProfileFilter(f) {
  _profileFilter = f;
  document.querySelectorAll('.profile-fc').forEach(el => el.classList.toggle('on', el.dataset.filter === f));
  renderProfileList();
}

function profileToggleEdit(slot) {
  const name = _profileNameMap[slot];
  if (!name) return;
  _profileEditMode = _profileEditMode === name ? null : name;
  _profilNameEntwurf = null;   // bewusst geöffnet/geschlossen: kein alter Entwurf
  renderProfileList();
}

function profileRename(slot) {
  const oldName = _profileNameMap[slot];
  if (!oldName) return;
  // Find input by iterating since we can't use the idx directly
  const inputs = document.querySelectorAll('.profile-edit-name-inp');
  let newName = null;
  inputs.forEach(inp => { if (inp.value.trim() && _profileEditMode === oldName) newName = inp.value.trim(); });
  if (!newName || newName === oldName) return;
  if (PROFILES[newName] && !confirm('Name "' + newName + '" existiert bereits. Überschreiben?')) return;
  PROFILES[newName] = { ...PROFILES[oldName], name: newName };
  delete PROFILES[oldName];
  // Migrate screenshot to new name
  _profilBildUmziehen(oldName, newName);
  _profileEditMode = newName;
    _saveProfiles();
  showStatus('✅ Profil umbenannt → "' + newName + '"', 'success');
  renderProfileList();
}

function profileDeleteItem(slot, iIdx) {
  const name = _profileNameMap[slot];
  if (!name) return;
  const p = PROFILES[name];
  if (!p?.items) return;
  const _it = p.items[parseInt(iIdx)];
  if (!_it) return;
  if (!confirm('Item „' + (_it.Name || _it.name || _it.Asset || _it.asset || ('#' + iIdx)) + '“ endgültig aus dem Profil „' + name + '“ entfernen?')) return;
  p.items.splice(parseInt(iIdx), 1);
  _saveProfiles();
  renderProfileList();
}

// ── Item Manager: alle Werte eines Items lesen/schreiben + Profil-Item bearbeiten ───────────────────────────────────────
// Der Knopf ⚙️ am Item eines Profils öffnet den Item Manager mit der gespeicherten Konfiguration 1:1 (Optionen, Farben,
// Eigenschaften, Vibrator, Schwierigkeit, Schloss, Craft, Priorität, Ebenen und alle übrigen Eigenschaften) – man passt nur noch an.
// Oben erscheint eine Leiste: "Änderung ins Profil übernehmen" ersetzt genau dieses Item im Profil, "Abbrechen" lässt es unberührt.
// Werte, für die es oben kein passendes Feld gibt (oder deren Typ nicht zum Feld passt), stehen im Bereich "Erweitert" als JSON –
// so geht beim Öffnen und Zurückschreiben nichts verloren.
let _profilEditKontext = null;   // { name, idx } solange ein Profil-Item bearbeitet wird

const _EIG_BOOL = /^(Show|Punish|Enable|Allow|Has|Is|Can|Auto|Block)/;
const _EIG_NUM  = /Level|Count|Timer|Num|Max|Min|Amount|Delay|Duration|Speed/;
// Passt der Wert zum Feld, das der Item Manager für diese Eigenschaft anbietet (Auswahl / ganze Zahl / Text)?
function _eigenschaftPasst(prop, v) {
  if (_EIG_BOOL.test(prop)) return typeof v === 'boolean';
  if (_EIG_NUM.test(prop)) return Number.isInteger(v);
  return typeof v === 'string';
}

// Bereich "Erweitert" lesen. Ungültiges JSON wird rot gemeldet und NICHT stillschweigend verworfen (Aufrufer prüfen .fehler).
function _erweitertLesen() {
  const r = { eig: {}, override: null, layer: null, fehler: [] };
  const istObj = v => v !== null && typeof v === 'object' && !Array.isArray(v);
  const lies = (id, name, passt) => {
    const t = (document.getElementById(id)?.value || '').trim();
    if (!t) return undefined;
    let v;
    try { v = JSON.parse(t); } catch (e) { r.fehler.push(name + ': kein gültiges JSON'); return undefined; }
    if (!passt(v)) { r.fehler.push(name + ': falsche Form'); return undefined; }
    return v;
  };
  const e = lies('extraProps', 'Weitere Eigenschaften', istObj);
  if (e !== undefined) r.eig = e;
  const l = lies('extraLayers', 'Ebenen-Eigenschaften', v => v !== null && typeof v === 'object');
  if (l !== undefined) r.layer = l;
  const o = lies('extraOverride', 'Override-Priorität', v => typeof v === 'number' || istObj(v));
  if (o !== undefined) r.override = o;
  const f = document.getElementById('extraFehler');
  if (f) { f.textContent = r.fehler.length ? '⚠️ ' + r.fehler.join(' · ') : ''; f.style.display = r.fehler.length ? 'block' : 'none'; }
  return r;
}

// Crafter-Felder im Craft-Bereich: nummer = positive ganze Zahl (0 = leer), name = Text
function _craftCrafterLesen() {
  const n = parseInt(document.getElementById('craftMember')?.value);
  return { nummer: Number.isInteger(n) && n > 0 ? n : 0, name: (document.getElementById('craftMemberName')?.value || '').trim() };
}
// „Auf mich“: Nummer und Name des verbundenen Spielers als Crafter eintragen
function craftCrafterAufMich() {
  if (!_myMemberNumber) { showStatus('❌ Deine Mitgliedsnummer ist noch nicht bekannt – erst mit dem BC-Tab verbinden', 'error'); return; }
  const n = document.getElementById('craftMember'), nm = document.getElementById('craftMemberName');
  if (n) n.value = _myMemberNumber;
  if (nm) nm.value = _myMemberName || '';
  if (CURRENT) generate();
  showStatus('👤 Crafter: du (#' + _myMemberNumber + ')', 'info');
}

function _erweitertZuruecksetzen() {
  ['extraProps', 'extraLayers', 'extraOverride'].forEach(id => { const e = document.getElementById(id); if (e) e.value = ''; });
  const p = document.getElementById('craftPrivate'); if (p) p.checked = false;
  ['craftMember', 'craftMemberName'].forEach(id => { const e = document.getElementById(id); if (e) e.value = ''; });
  const f = document.getElementById('extraFehler'); if (f) { f.textContent = ''; f.style.display = 'none'; }
}

// Die Eigenschaften, die der Item Manager über eigene Felder verwaltet (Optionen-Eigenschaften, weitere Properties, Vibrator, Option)
function _itemManagerEigenschaften() {
  const { cfg } = CURRENT;
  const p = {};
  for (const key in (cfg.typeKeys || {})) {
    for (const idx of dimSelected[key]) {
      for (const [prop, val] of Object.entries(dimSubProps[key]?.[idx] || {})) if (val != null) p[prop] = val;
    }
  }
  for (const [prop, val] of Object.entries(globalPropVals)) if (val != null) p[prop] = val;
  if (cfg.archetype === 'vibrating') {
    const eff = new Set(vibratingEffects);
    if (vibratingMode !== 'Off') eff.add('Vibrating'); else eff.delete('Vibrating');
    p.Mode = vibratingMode; p.Intensity = vibratingIntensity;
    p.Effect = [...eff, ...vibratingExtraEffects.filter(e => !eff.has(e))];
    for (const [prop, val] of Object.entries(baselinePropVals)) if (val != null) p[prop] = val;
  } else if (cfg.directOptions?.length) {
    p.Type = cfg.directOptions[classicOptionSel] ?? cfg.directOptions[0];
  }
  return p;
}

function _itemManagerSchloss() {
  const lock = document.getElementById('lockType').value;
  const lockParams = { timer: 0, combo: '', password: '', relMember: 0, relTimer: 0 };
  if (lock) {
    const rel = REL_LOCKS.includes(lock);
    const zahl = id => parseInt(document.getElementById(id).value) || 0;
    if (lock.includes('Timer') && !rel) lockParams.timer = (zahl('timerH') * 3600 + zahl('timerM') * 60 + zahl('timerS')) * 1000;
    if (lock === 'CombinationPadlock') lockParams.combo = document.getElementById('comboCode').value || '1234';
    if (PW_LOCKS.includes(lock)) lockParams.password = document.getElementById('lockPassword').value || '1234';
    if (rel) { lockParams.relMember = zahl('relMemberNum'); lockParams.relTimer = zahl('relTimerH') * 3600 * 1000; }
  }
  return { lock, lockParams };
}

// Der aktuelle Stand des Item Managers als Profil-Item (mit echten Feldern: tr, property, difficulty, lock, craft …)
function _itemManagerAktuell() {
  const { group, asset, cfg } = CURRENT;
  const tr = {};
  for (const key in (cfg.typeKeys || {})) {
    const sel = [...dimSelected[key]].sort((a, b) => a - b);
    tr[key] = dimMode[key] === 'multi' ? sel.reduce((acc, i) => acc + Math.pow(2, i), 0) : (sel[0] ?? 0);
  }
  const hatTr = Object.keys(tr).length > 0;
  const trStr = JSON.stringify(tr);
  const typeStr = Object.entries(tr).map(([k, v]) => k + v).join('');
  const colors = getColors();
  const erw = _erweitertLesen();

  const property = _itemManagerEigenschaften();
  if (hatTr && !cfg.directOptions?.length && cfg.archetype !== 'vibrating') property.Type = typeStr;
  Object.assign(property, erw.eig);                       // "Erweitert" hat das letzte Wort
  if (erw.override != null) property.OverridePriority = erw.override;
  if (erw.layer != null) property.LayerProperties = erw.layer;
  if (cfg.archetype === 'vibrating' && !('vibrating' in tr)) tr.vibrating = vibratingTR;
  // Wie im Spiel-Snapshot steht die Variante auch in property.TypeRecord – Bots und andere Wege lesen nur property
  if (Object.keys(tr).length) property.TypeRecord = Object.assign({}, tr);

  const { lock, lockParams } = _itemManagerSchloss();

  const cName = (document.getElementById('craftName').value || '').trim();
  let craft = null;
  if (cName) {
    craft = Object.assign({ Color: colors.find(c => c !== 'Default') ?? '#808080', Lock: '' }, craftBasis || {}, {
      Name: cName,
      Description: (document.getElementById('craftDesc').value || '').trim(),
      Property: document.getElementById('craftProp').value,
      Item: asset,
      Private: !!document.getElementById('craftPrivate')?.checked,
    });
    // Crafter: eine eingetragene Nummer gilt. Leer lassen = so lassen, wie es war (neues Craft: beim Anlegen du selbst).
    const crafter = _craftCrafterLesen();
    const alteNummer = craftBasis && craftBasis.MemberNumber;
    if (crafter.nummer) craft.MemberNumber = crafter.nummer;
    if (crafter.name) craft.MemberName = crafter.name;
    else if (crafter.nummer && crafter.nummer !== alteNummer) delete craft.MemberName;   // anderer Crafter, aber kein Name: der alte Name passt nicht mehr
  }

  return {
    group, asset, colors, tr, trStr, typeStr,
    property: Object.keys(property).length ? property : null,
    difficulty: tightnessOn ? tightnessVal : null,
    lock: lock || null, lockParams, lockMember: lockParams.relMember || null,
    craft,
    directOption: (cfg.directOptions?.length && cfg.archetype !== 'vibrating') ? (cfg.directOptions[classicOptionSel] ?? cfg.directOptions[0]) : null,
    fehler: erw.fehler,
  };
}

// Ein Eigenschaftsfeld ("Weitere Properties") im Item Manager auf einen Wert setzen
function _globalPropFeldSetzen(prop, wert) {
  const karten = Array.from(document.querySelectorAll('#propsGrid .prop-card'));
  const karte = karten.find(k => (k.querySelector('.prop-name')?.textContent || '') === prop);
  if (!karte) return;
  const auswahl = karte.querySelector('select');
  if (auswahl) { auswahl.value = wert == null ? 'null' : String(wert); return; }
  const haken = karte.querySelector('input[type=checkbox]');
  const feld = karte.querySelector('input[type=number], input[type=text]');
  if (haken) haken.checked = wert != null;
  if (feld && wert != null) feld.value = wert;
}

// Ein Feld der Punishment-/Zusatz-Einstellungen eines Vibrators setzen
function _baselineFeldSetzen(prop, v) {
  const label = prop.replace(/([A-Z])/g, ' $1').trim();
  const karte = Array.from(document.querySelectorAll('#baselineGrid .bl-card')).find(k => k.querySelector('.bl-card-label')?.textContent === label);
  if (!karte) return;
  const c = karte.querySelector('select, input');
  if (c) c.value = String(v);
}

// Die UI des Item Managers mit der gespeicherten Konfiguration eines Profil-Items belegen (selectItem ist schon gelaufen)
// Die Variante eines Profil-Items: Feld tr, sonst property.TypeRecord (so speichern Bots und Spiel-Snapshots sie)
function _trVonItem(item) {
  if (item && item.tr && typeof item.tr === 'object' && Object.keys(item.tr).length) return item.tr;
  const t = item && item.property && item.property.TypeRecord;
  return (t && typeof t === 'object') ? t : {};
}

function _itemManagerBelegen(item) {
  const { cfg } = CURRENT;
  const eig = (item.property && typeof item.property === 'object') ? item.property : {};
  const typeKeys = cfg.typeKeys || {};
  const vib = cfg.archetype === 'vibrating';
  const angewendet = new Set();   // Eigenschaften, die ein Feld oben übernommen hat – alle anderen landen in "Erweitert"

  // 1. Optionen (TypeRecord): ein Wert unter der Optionszahl ist ein Index, größere Werte sind eine Bitmaske (Mehrfachauswahl)
  const tr = _trVonItem(item);
  for (const key in typeKeys) {
    const opts = typeKeys[key] || [];
    const v = tr[key];
    if (Number.isInteger(v) && v >= 0) {
      if (v < opts.length) { dimMode[key] = 'single'; dimSelected[key] = new Set([v]); }
      else {
        const menge = new Set();
        opts.forEach((_, i) => { if (v & (1 << i)) menge.add(i); });
        if (menge.size) { dimMode[key] = 'multi'; dimSelected[key] = menge; }
      }
    }
    const haken = document.getElementById('multi_' + key);
    if (haken) haken.checked = dimMode[key] === 'multi';
  }

  // 2. Eigenschaften der gewählten Optionen (nur wenn der Wert zum Feld passt)
  for (const key in typeKeys) {
    for (const idx of dimSelected[key]) {
      for (const p of getPropsForOpt(cfg, key, idx)) {
        if (p in eig && _eigenschaftPasst(p, eig[p])) {
          (dimSubProps[key][idx] = dimSubProps[key][idx] || {})[p] = eig[p];
          angewendet.add(p);
        }
      }
    }
  }
  for (const key in typeKeys) renderDimOpts(key);
  buildGlobalPropsUI();   // setzt die weiteren Properties zurück – danach erst befüllen
  for (const p of getGlobalProps(cfg)) {
    if (p in eig && _eigenschaftPasst(p, eig[p])) { globalPropVals[p] = eig[p]; _globalPropFeldSetzen(p, eig[p]); angewendet.add(p); }
  }

  // 3. Vibrator: Modus/Intensität (BC kodiert beides in einem Wert 0–9), Effekte, Punishment-Einstellungen
  if (vib) {
    const VIB = window.__VIB_OPTIONS__ || [];
    let opt = null;
    if (Number.isInteger(tr.vibrating)) opt = VIB.find(o => o.tr === tr.vibrating) || null;
    if (!opt && typeof eig.Mode === 'string') opt = VIB.find(o => o.mode === eig.Mode && o.intensity === eig.Intensity) || VIB.find(o => o.mode === eig.Mode) || null;
    if (opt) {
      vibratingMode = opt.mode; vibratingIntensity = opt.intensity; vibratingTR = opt.tr;
      document.querySelectorAll('#vibModeGrid .vib-mode-btn').forEach((b, j) => b.classList.toggle('on', VIB[j] === opt));
      // nur wenn der gespeicherte Wert genau dem Knopf entspricht – sonst bleibt er unter "Erweitert" unverändert erhalten
      if (eig.Mode === opt.mode) angewendet.add('Mode');
      if (eig.Intensity === opt.intensity) angewendet.add('Intensity');
    }
    if (Array.isArray(eig.Effect)) {
      const bekannt = ['Egged', 'Vibrating', 'UseRemote', 'Edged'];
      vibratingEffects = new Set(eig.Effect.filter(e => bekannt.includes(e)));
      vibratingExtraEffects = eig.Effect.filter(e => !bekannt.includes(e));
      document.querySelectorAll('#vibEffRow .vib-eff-btn').forEach(b => b.classList.toggle('on', vibratingEffects.has(b.textContent)));
      angewendet.add('Effect');
    }
    for (const k of Object.keys(baselinePropVals)) {
      // TriggerValues: eigene Wörter und ihre Reihenfolge gehen nicht über die Häkchen → bleiben unter "Erweitert" unverändert
      if (!(k in eig) || k === 'TriggerValues') continue;
      const v = eig[k], d = baselinePropVals[k];
      if (d != null && typeof v === typeof d) {
        baselinePropVals[k] = v;
        _baselineFeldSetzen(k, v);
        angewendet.add(k);
      }
    }
  }

  // 4. Einfache Optionen (z. B. Knebel-Varianten)
  if (cfg.directOptions?.length && !vib) {
    const name = typeof item.directOption === 'string' ? item.directOption : eig.Type;
    let i = typeof name === 'string' ? cfg.directOptions.indexOf(name) : -1;
    if (i < 0 && Number.isInteger(tr.typed) && tr.typed >= 0 && tr.typed < cfg.directOptions.length) i = tr.typed;   // sonst: Index im TypeRecord
    if (i >= 0) {
      directOptionFest = true;
      classicOptionSel = i;
      document.querySelectorAll('#directOptsBtns .dir-opt-btn').forEach((b, j) => b.classList.toggle('on', j === i));
    }
  }

  // 5. Farben (nur echte Hex-Farben; "Default" bleibt Standard)
  const n = cfg.colorCount || 1;
  // ein Text gilt in BC für alle Ebenen
  const farben = Array.isArray(item.colors) ? item.colors : (typeof item.colors === 'string' ? Array(n).fill(item.colors) : []);
  for (let i = 0; i < n; i++) {
    let c = farben[i];
    if (typeof c !== 'string') continue;
    if (/^#[0-9a-fA-F]{3}$/.test(c)) c = '#' + c[1] + c[1] + c[2] + c[2] + c[3] + c[3];
    if (!/^#[0-9a-fA-F]{6}$/.test(c)) continue;
    const el = document.getElementById('color_' + i);
    if (el) { el.value = c.toLowerCase(); onColorChange(i); }
  }
  farbenBasisUi = getColors();   // so sieht es nach dem Laden aus; Ebenen, die so bleiben, gehen beim Übernehmen im Original zurück

  // 6. Schwierigkeit (Tightness) – auch wenn sie dem Basiswert des Items entspricht, damit sie 1:1 sichtbar bleibt
  let d = item.difficulty;
  if (d == null && typeof item.tightCode === 'string') { const m = /Difficulty\s*=\s*(-?\d+)/.exec(item.tightCode); if (m) d = +m[1]; }
  if (Number.isFinite(d)) {
    const regler = document.getElementById('tightnessSlider');
    if (regler) {
      regler.min = Math.min(+regler.min, d); regler.max = Math.max(+regler.max, d); regler.value = d;
      document.getElementById('tightnessEnabled').checked = true;
      onTightnessToggle();
      onTightnessChange();
    }
  }

  // 7. Schloss – die tatsächlichen Werte (Kombination, Passwort, Besitzer) kommen aus lockParams, sonst aus den Eigenschaften des Items
  const schloss = typeof item.lock === 'string' ? item.lock : '';
  const lockSel = document.getElementById('lockType');
  if (schloss && !Array.from(lockSel.options || []).some(o => o.value === schloss)) {
    const o = document.createElement('option'); o.value = schloss; o.textContent = schloss; lockSel.appendChild(o);
  }
  lockSel.value = schloss;
  onLockChange();
  const lp = item.lockParams || {};
  const setze = (id, v) => { const e = document.getElementById(id); if (e && v != null) e.value = v; };
  const sek = Math.floor((lp.timer || 0) / 1000);
  setze('timerH', Math.floor(sek / 3600)); setze('timerM', Math.floor(sek % 3600 / 60)); setze('timerS', sek % 60);
  setze('comboCode', lp.combo || eig.CombinationNumber || ''); setze('lockPassword', lp.password || eig.Password || '');
  setze('relMemberNum', lp.relMember || item.lockMember || eig.LockMemberNumber || '');
  setze('relTimerH', lp.relTimer ? Math.round(lp.relTimer / 3600000) : 0);

  // 8. Craft (Felder ohne eigenes Eingabefeld bleiben in craftBasis erhalten)
  const cr = item.craft && typeof item.craft === 'object' ? item.craft : null;
  if (cr && cr.Name) {
    craftBasis = JSON.parse(JSON.stringify(cr));
    setze('craftName', cr.Name); setze('craftDesc', cr.Description || '');
    const prop = document.getElementById('craftProp');
    const wert = typeof cr.Property === 'string' ? cr.Property : 'Normal';
    if (prop && !Array.from(prop.options || []).some(o => o.value === wert)) {
      const o = document.createElement('option'); o.value = wert; o.textContent = wert; prop.appendChild(o);
    }
    if (prop) prop.value = wert;
    const priv = document.getElementById('craftPrivate'); if (priv) priv.checked = !!cr.Private;
    setze('craftMember', cr.MemberNumber != null ? cr.MemberNumber : ''); setze('craftMemberName', cr.MemberName != null ? cr.MemberName : '');
  }

  // 9. Erweitert: Priorität, Ebenen und alles, was oben kein Feld bekommen hat
  const extras = {};
  const STRUKTUR = ['TypeRecord', 'Type', 'OverridePriority', 'LayerProperties'];
  for (const [k, v] of Object.entries(eig)) {
    if (STRUKTUR.includes(k) || angewendet.has(k) || _LOCK_PROP_KEYS.includes(k)) continue;
    if (k === 'Name' && /Padlock$/.test(String(v))) continue;
    extras[k] = v;
    delete baselinePropVals[k];   // sonst würde der Standardwert des Vibrator-Felds den echten Wert im Code überschreiben
  }
  const feld = (id, text) => { const e = document.getElementById(id); if (e) e.value = text; };
  feld('extraProps', Object.keys(extras).length ? JSON.stringify(extras, null, 2) : '');
  const ov = eig.OverridePriority != null ? eig.OverridePriority : item.overridePriority;
  feld('extraOverride', ov == null ? '' : JSON.stringify(ov));
  const ly = eig.LayerProperties != null ? eig.LayerProperties : item.layerProperties;
  feld('extraLayers', ly == null ? '' : JSON.stringify(ly, null, 2));
  generate();
}

function profileOpenInItemManager(slot, iIdx) {
  const name = _profileNameMap[slot];
  if (!name) return;
  const p = PROFILES[name];
  const idx = parseInt(iIdx);
  const item = p?.items?.[idx];
  if (!item) return;
  switchTab('items');
  const cfg = CACHE[item.group]?.[item.asset];
  if (cfg) {
    selectItem(item.group, item.asset);
    let geladen = true;
    try { _itemManagerBelegen(item); } catch (e) {
      geladen = false;
      console.warn('[Profil-Item] Belegen:', e);
      showStatus('❌ „' + item.asset + '" konnte nicht vollständig geladen werden (' + e.message + ') – Bearbeiten abgebrochen, das Profil ist unverändert', 'error');
    }
    if (geladen) {
      // sig: so sah das Item beim Öffnen aus – hat es sich bis zum Übernehmen geändert (z. B. neu gespeichert), wird nichts überschrieben
      _profilEditKontext = { name, idx, sig: JSON.stringify(item) };
      showStatus('✏️ ' + item.asset + ' aus „' + name + '" geladen – anpassen und „Änderung ins Profil übernehmen"', 'info');
    }
    _profilEditLeisteZeigen();
  } else {
    // Nicht im Cache – Sidebar-Suche auf Asset-Name setzen
    const searchEl = document.querySelector('.sidebar-search');
    if (searchEl) { searchEl.value = item.asset; renderGroups(item.asset); }
    showStatus('⚠️ ' + item.asset + ' nicht im Cache – Suche gesetzt', 'info');
  }
}

function _profilEditLeisteZeigen() {
  const leiste = document.getElementById('profilEditBar');
  if (!leiste) return;
  leiste.classList.toggle('hidden', !_profilEditKontext);
  const t = document.getElementById('profilEditText');
  if (t && _profilEditKontext) t.textContent = 'Profil „' + _profilEditKontext.name + '" · Item ' + (_profilEditKontext.idx + 1);
}
function profilEditAbbrechen() {
  _profilEditKontext = null;
  _profilEditLeisteZeigen();
}

// Gespeicherte Farben (Text für alle Ebenen oder Liste) mit den Farben des Item Managers zusammenführen, ohne etwas zu verfälschen:
// Ebenen, die seit dem Laden nicht angefasst wurden (ui == basisUi), gehen im Original zurück ('Default', Text, Nicht-Hex …);
// nur geänderte Ebenen bekommen den neuen Wert. Ein Text bleibt ein Text, solange alle Ebenen so geblieben sind; Ebenen,
// die der Item Manager nicht kennt, bleiben erhalten.
function _farbenZusammen(alt, ui, basisUi) {
  if (!basisUi) return ui;
  const altAt = (i) => typeof alt === 'string' ? alt : (Array.isArray(alt) ? alt[i] : undefined);
  const aus = ui.map((c, i) => (c === basisUi[i] && altAt(i) !== undefined) ? altAt(i) : c);
  if (typeof alt === 'string') return aus.every(c => c === alt) ? alt : aus;
  if (Array.isArray(alt) && alt.length > aus.length) return aus.concat(alt.slice(aus.length));
  return aus;
}

// Den aktuellen Stand des Item Managers ins Profil zurückschreiben: ersetzt genau dieses Item. Was die Oberfläche nicht kennt
// (z. B. unbekannte TypeRecord-Schlüssel, Schloss-Eigenschaften bei unverändertem Schloss), bleibt erhalten.
function profilItemUebernehmen() {
  const k = _profilEditKontext;
  const p = k && PROFILES[k.name];
  const alt = p && p.items && p.items[k.idx];
  if (!alt || !CURRENT) { showStatus('❌ Kein Profil-Item in Bearbeitung', 'error'); return; }
  if (k.sig && JSON.stringify(alt) !== k.sig) {
    showStatus('⚠️ „' + alt.asset + '" im Profil hat sich seit dem Öffnen geändert – nichts übernommen. Bitte über ⚙️ neu öffnen', 'error');
    _profilEditKontext = null;
    _profilEditLeisteZeigen();
    return;
  }
  if (CURRENT.group !== alt.group || CURRENT.asset !== alt.asset) {
    showStatus('⚠️ Im Item Manager ist jetzt ein anderes Item gewählt – „' + alt.asset + '" erneut über ⚙️ öffnen', 'info');
    return;
  }
  const rec = _itemManagerAktuell();
  if (rec.fehler.length) { showStatus('❌ Erweitert: ' + rec.fehler.join(' · ') + ' – nichts übernommen', 'error'); return; }
  const cfg = CURRENT.cfg;
  const neu = JSON.parse(JSON.stringify(alt));
  const eigAlt = (alt.property && typeof alt.property === 'object') ? alt.property : {};

  // Optionen und Farben
  const tr = Object.assign({}, rec.tr);
  for (const [key, v] of Object.entries(_trVonItem(alt))) if (!(key in tr)) tr[key] = v;
  neu.tr = tr;
  neu.trStr = JSON.stringify(tr);
  neu.typeStr = Object.entries(tr).map(([a, b]) => a + b).join('');
  neu.colors = _farbenZusammen(alt.colors, rec.colors, farbenBasisUi);

  // Eigenschaften
  const eig = rec.property ? Object.assign({}, rec.property) : {};
  const trGleich = Object.keys(cfg.typeKeys || {}).every(key => _trVonItem(alt)[key] === rec.tr[key]);
  if (trGleich && eigAlt.Type !== undefined && !cfg.directOptions?.length) eig.Type = eigAlt.Type;
  const schlossGleich = (alt.lock || null) === (rec.lock || null);
  if (schlossGleich) {   // Schloss-Eigenschaften (LockedBy, Zeiten …) gehören zum Schloss: unverändert lassen
    for (const key of _LOCK_PROP_KEYS) if (key in eigAlt) eig[key] = eigAlt[key];
    if (/Padlock$/.test(String(eigAlt.Name || ''))) eig.Name = eigAlt.Name;
  }
  if (!rec.lock && Array.isArray(eig.Effect)) eig.Effect = eig.Effect.filter(e => e !== 'Lock');
  // Die Variante steht (wie im Spiel-Snapshot) auch in property.TypeRecord – Bots und andere Wege lesen nur property
  if (Object.keys(tr).length) eig.TypeRecord = Object.assign({}, tr);
  // Option eines einfachen Items: nicht erkannt und nicht angeklickt → gespeicherten Stand lassen, nichts erfinden
  const optOffen = !!cfg.directOptions?.length && !directOptionFest;
  if (optOffen) { if (eigAlt.Type !== undefined) eig.Type = eigAlt.Type; else delete eig.Type; }
  neu.property = Object.keys(eig).length ? eig : null;
  neu.overridePriority = null;   // steht jetzt (wie im Spiel-Snapshot) in property
  neu.layerProperties = null;
  if (optOffen) { if (alt.directOption !== undefined) neu.directOption = alt.directOption; else delete neu.directOption; }
  else if (rec.directOption) neu.directOption = rec.directOption; else delete neu.directOption;

  // Schwierigkeit, Schloss, Craft
  if (rec.difficulty != null) neu.difficulty = rec.difficulty; else delete neu.difficulty;
  delete neu.tightCode;
  neu.lock = rec.lock;
  neu.lockParams = rec.lockParams;
  if (rec.lockMember) neu.lockMember = rec.lockMember; else if (!schlossGleich) delete neu.lockMember;
  neu.craft = rec.craft;

  p.items[k.idx] = neu;
  _saveProfiles();
  _profilEditKontext = null;
  _profilEditLeisteZeigen();
  if (_activeTab === 'outfit') renderProfileList();   // der Knopf sitzt im Item Manager: dort die Profil-Liste nicht im versteckten Tab aufbauen
  const mod = document.getElementById('profileModal');
  if (mod?.classList.contains('open') && _profileModalName === k.name) _renderProfileModal(k.name);
  showStatus('✅ „' + alt.asset + '" in „' + k.name + '" aktualisiert' + (_hatBild('profile', k.name) ? ' – Bild ggf. neu aufnehmen' : ''), 'success');
}

// ── Kopie unter Yuuki 998 ────────────────────────────────────────────────
const YUUKI_OWNER = 'Yuuki 998';

function copyProfileToYuuki(name) {
  const p = PROFILES[name];
  if (!p) return;
  const owner = _profileOwnerOf(name);
  const shortName = _profileShortName(name, owner);
  const newName = shortName + ' - ' + YUUKI_OWNER;
  if (PROFILES[newName] && !confirm('Profil "' + newName + '" existiert bereits. Überschreiben?')) return;
  PROFILES[newName] = {
    name: newName,
    date: new Date().toLocaleDateString('de-DE'),
    items: JSON.parse(JSON.stringify(p.items || [])),
    ...(p.keepHairGroups ? { keepHairGroups: [...p.keepHairGroups] } : {}),
  };
  _saveProfiles();
  renderProfileList();
  showStatus('✅ Kopie "' + newName + '" unter Yuuki 998 erstellt', 'success');
}

function _pmodCopyToYuuki() {
  if (_profileModalName) copyProfileToYuuki(_profileModalName);
}

// ── Farb-Häufigkeit / Color Frequency v4 ─────────────────────────────────

// ── State ──
let _cfreqCtxType          = '';
let _cfreqCtxKey           = '';
let _cfreqChanges          = {};        // global: { origLower → newHex }
let _cfreqLinked           = new Set(); // global exact link:  set of origLower
let _cfreqLinkedShift      = new Set(); // global shift link:  set of origLower
let _cfreqViewMode         = 'global';
let _cfreqSrcItems         = null;
let _cfreqItemChanges      = {};        // item: { 'iidx:lidx' → newHex }
let _cfreqLinkedItems      = new Set(); // item exact link:  set of 'iidx:lidx'
let _cfreqLinkedItemsShift = new Set(); // item shift link:  set of 'iidx:lidx'
let _cfreqThemePanelOpen   = false;
let _cfreqActiveTheme      = null;  // { id, name, icon, colors:[], selected:[] }

// ── Vordefinierte Farbthemen ──────────────────────────────
const CFREQ_THEMES = [

  // ════ LATEX – Einfarbig ═══════════════════════════════
  { id:'latex_bk',   icon:'🖤', name:'Latex Schwarz',    colors:['#050505','#0f0f0f','#1e1e1e','#2e2e2e','#f0f0f0'] },
  { id:'latex_wh',   icon:'🤍', name:'Latex Weiß',      colors:['#c0c0c0','#d8d8d8','#ebebeb','#f5f5f5','#ffffff'] },
  { id:'latex_rd',   icon:'🔴', name:'Latex Rot',       colors:['#140000','#5c0000','#b30000','#ff1a1a','#ffd6d6'] },
  { id:'latex_pk',   icon:'🩷', name:'Latex Pink',      colors:['#1a0010','#700040','#cc0077','#ff44bb','#ffccee'] },
  { id:'latex_np',   icon:'🌺', name:'Latex Neon-Pink', colors:['#140008','#55002a','#cc0066','#ff33aa','#ffaadd'] },
  { id:'latex_pu',   icon:'💜', name:'Latex Lila',      colors:['#0d0015','#3a0060','#7700cc','#bb44ff','#f0ccff'] },
  { id:'latex_bl',   icon:'💙', name:'Latex Blau',      colors:['#000a1a','#001a66','#0044cc','#3377ff','#cce0ff'] },
  { id:'latex_tc',   icon:'🩵', name:'Latex Cyan',      colors:['#001414','#004040','#009999','#00eeee','#ccffff'] },
  { id:'latex_tl',   icon:'💎', name:'Latex Türkis',    colors:['#001a14','#005040','#009980','#33ddbb','#aaffee'] },
  { id:'latex_gr',   icon:'💚', name:'Latex Grün',      colors:['#001400','#004d00','#009900','#33dd44','#ccffdd'] },
  { id:'latex_ng',   icon:'🍀', name:'Latex Neon-Grün', colors:['#000a00','#003300','#00aa00','#33ff33','#ccffcc'] },
  { id:'latex_or',   icon:'🧡', name:'Latex Orange',    colors:['#140800','#5c2200','#b34400','#ff7700','#ffd6aa'] },
  { id:'latex_no',   icon:'🔶', name:'Latex Neon-Org',  colors:['#140500','#5c1500','#cc4400','#ff6600','#ffcc99'] },
  { id:'latex_gd',   icon:'💛', name:'Latex Gold',      colors:['#1a1000','#4d3300','#997700','#ffcc00','#fff5aa'] },
  { id:'latex_yl',   icon:'🌻', name:'Latex Gelb',      colors:['#141000','#4d4000','#999900','#eeee00','#ffff99'] },
  { id:'latex_sv',   icon:'🪩', name:'Latex Silber',    colors:['#1a1a1a','#404040','#707070','#aaaaaa','#e8e8e8'] },
  { id:'latex_bz',   icon:'🟤', name:'Latex Bronze',    colors:['#1a0c00','#5c3300','#a05a00','#d4891a','#f0c87a'] },
  { id:'latex_nd',   icon:'🫧', name:'Latex Nude',      colors:['#2a1510','#7a4030','#c07850','#e0a880','#f5d5c0'] },
  { id:'latex_wr',   icon:'🍷', name:'Latex Weinrot',   colors:['#0d0005','#3a000f','#7a0020','#b01040','#e05070'] },
  { id:'latex_br',   icon:'🪵', name:'Latex Braun',     colors:['#0a0500','#2d1500','#5c2e00','#8b4513','#c47a3a'] },

  // ════ LATEX – Zweifarbig / Spezial ════════════════════
  { id:'latex_bkrd', icon:'🖤', name:'Latex Schwarz/Rot',   colors:['#050505','#1e1e1e','#5c0000','#aa0000','#ff2222'] },
  { id:'latex_bkpk', icon:'🖤', name:'Latex Schwarz/Pink',  colors:['#050505','#1e1e1e','#660044','#cc0077','#ff44bb'] },
  { id:'latex_bkpu', icon:'🖤', name:'Latex Schwarz/Lila',  colors:['#050505','#1e1e1e','#3a0060','#7700cc','#cc88ff'] },
  { id:'latex_bkgd', icon:'🖤', name:'Latex Schwarz/Gold',  colors:['#050505','#1e1e1e','#3d2d00','#997700','#ffcc00'] },
  { id:'latex_bkbl', icon:'🖤', name:'Latex Schwarz/Blau',  colors:['#050505','#1e1e1e','#001a66','#0055cc','#4499ff'] },
  { id:'latex_bkwh', icon:'🐼', name:'Latex Schwarz/Weiß',  colors:['#050505','#111111','#888888','#e0e0e0','#ffffff'] },
  { id:'latex_rdgd', icon:'🔴', name:'Latex Rot/Gold',      colors:['#140000','#5c0000','#aa0000','#cc6600','#ffcc00'] },
  { id:'latex_pugd', icon:'💜', name:'Latex Lila/Gold',     colors:['#0d0015','#3a0060','#7700cc','#bb8800','#ffcc00'] },
  { id:'latex_suit', icon:'🫀', name:'Vollanzug (Skin)',     colors:['#050505','#0f0f0f','#1a1a1a','#c07858','#f0c8a8'] },

  // ════ BDSM / FETISCH – Styles ═════════════════════════
  { id:'bondage',    icon:'⛓️', name:'Bondage',          colors:['#0a0807','#1a1410','#2e2218','#5a3e28','#c8b090'] },
  { id:'rope',       icon:'🪢', name:'Seil (Jute)',      colors:['#1a1000','#4a3010','#8b6914','#c4a458','#f0dca0'] },
  { id:'rope_silk',  icon:'🎀', name:'Seil (Seide)',     colors:['#e8d0f0','#d0a8d8','#a87ec0','#7850a0','#502880'] },
  { id:'mistress',   icon:'👑', name:'Mistress',         colors:['#0d0010','#3d0050','#800080','#cc0044','#f5d0e0'] },
  { id:'slave',      icon:'🔒', name:'Slave',            colors:['#0a0a0a','#1e1e1e','#2d2d2d','#888888','#c8c8c8'] },
  { id:'dungeon',    icon:'🏰', name:'Dungeon',          colors:['#080808','#1a1008','#2d200a','#4a3a20','#706040'] },
  { id:'cage',       icon:'🗝️', name:'Käfig / Stahl',   colors:['#101010','#202020','#404040','#707070','#c0c8d0'] },
  { id:'maid',       icon:'🎀', name:'Maid',             colors:['#080808','#1e1e1e','#f5f5f5','#ffffff','#cc2244'] },
  { id:'nurse',      icon:'💉', name:'Krankenschwester', colors:['#800000','#cc0000','#f0f0f0','#ffffff','#e8f0e8'] },
  { id:'catsuit',    icon:'🐈', name:'Catsuit',          colors:['#020202','#0a0a0a','#141414','#2a2a2a','#f0f0f0'] },
  { id:'corset',     icon:'🪭', name:'Korsett',          colors:['#1a0808','#5c1a1a','#8b3030','#c47070','#f0d0d0'] },
  { id:'petplay',    icon:'🐾', name:'Pet Play',         colors:['#0a0605','#2d1a0a','#7a5030','#c49060','#f0d0a0'] },
  { id:'ponyplay',   icon:'🐴', name:'Pony Play',        colors:['#1a1000','#4a3010','#8b6030','#c4a068','#f0e0c0'] },
  { id:'medical',    icon:'🏥', name:'Medizinisch',      colors:['#1a2e1a','#2d5c2d','#50b050','#e8f5e8','#ffffff'] },
  { id:'prison',     icon:'🔐', name:'Gefängnis',        colors:['#1a1a1a','#333333','#555555','#888888','#aaaaaa'] },
  { id:'rubber_doll',icon:'🪆', name:'Rubber Doll',      colors:['#0a0a0a','#1e1e1e','#c07858','#e8b090','#f5d5c0'] },
  { id:'exhib',      icon:'💋', name:'Exhibitionist',    colors:['#b07040','#d09060','#e8a880','#f0c0a0','#f5d5c0'] },
  { id:'leather',    icon:'🪶', name:'Leder (dunkel)',   colors:['#080808','#1a1008','#2d1a08','#4a2e14','#6b4423'] },
  { id:'leather_rd', icon:'🩸', name:'Leder Rot',        colors:['#0a0000','#2d0000','#660000','#8b1a00','#c44422'] },
  { id:'leather_wh', icon:'🤍', name:'Leder Weiß',       colors:['#c8c0b8','#d8d0c8','#e8e0d8','#f0ecea','#ffffff'] },

  // ════ DARK / GOTHIC / HORROR ══════════════════════════
  { id:'gothic',     icon:'🕷️', name:'Gothic',           colors:['#0d0d0d','#5c0a0a','#8b0000','#b0b0b0','#f0f0f0'] },
  { id:'vampire',    icon:'🧛', name:'Vampir',           colors:['#0d0010','#1c0021','#4a0050','#990033','#f5e6e8'] },
  { id:'blood',      icon:'🩸', name:'Blut',             colors:['#050000','#1e0000','#5c0000','#9b0000','#d40000'] },
  { id:'demon',      icon:'😈', name:'Dämon',            colors:['#050000','#200000','#500000','#990000','#ff2000'] },
  { id:'succubus',   icon:'💋', name:'Succubus',         colors:['#0d0010','#300030','#700040','#cc0066','#ff44aa'] },
  { id:'fallen_a',   icon:'🪽', name:'Gefallener Engel', colors:['#0a0a14','#1a1430','#4a2870','#8050c0','#f0e8ff'] },
  { id:'witch',      icon:'🧙', name:'Hexe',             colors:['#080010','#1c0030','#3a006a','#006633','#cccc00'] },
  { id:'necro',      icon:'💀', name:'Nekromant',        colors:['#050808','#101818','#204040','#408070','#80d0c0'] },
  { id:'darkacad',   icon:'📚', name:'Dark Academia',    colors:['#1a1408','#3d2d14','#6b5030','#a08050','#d4c090'] },
  { id:'witchcore',  icon:'🔮', name:'Witchcore',        colors:['#080010','#1e0030','#3a006a','#6a0090','#c8a8d8'] },
  { id:'obsidian',   icon:'🪨', name:'Obsidian',         colors:['#050305','#100a15','#1e1028','#3a2050','#6040a0'] },
  { id:'dungeon2',   icon:'🔦', name:'Dunkelkammer',     colors:['#020202','#0a0808','#1a1210','#301e18','#504030'] },
  { id:'steampunk',  icon:'⚙️', name:'Steampunk',        colors:['#1a1005','#3d2510','#7a4a1e','#b8831a','#e8c87a'] },
  { id:'industrial', icon:'🏭', name:'Industrial',       colors:['#0a0a08','#1e1e1a','#383830','#606050','#909080'] },

  // ════ FANTASY / CHARAKTERE ════════════════════════════
  { id:'angel',      icon:'😇', name:'Engel',            colors:['#d4cc80','#e8e0a0','#f5f0d8','#fffaee','#ffffff'] },
  { id:'fairy',      icon:'🧚', name:'Fee',              colors:['#f8eeff','#e8d0ff','#c0e8ff','#d0ffd0','#ffe8f0'] },
  { id:'mermaid',    icon:'🧜', name:'Meerjungfrau',     colors:['#001428','#006666','#00aaaa','#50e0d0','#a0fff0'] },
  { id:'elf',        icon:'🧝', name:'Elfe',             colors:['#0a1a0a','#1e4428','#4a8a50','#90c898','#e0f5e0'] },
  { id:'princess',   icon:'👸', name:'Prinzessin',       colors:['#3d0030','#800060','#cc44aa','#ff99dd','#fff0f8'] },
  { id:'queen',      icon:'👑', name:'Königin',          colors:['#0a0010','#2a0050','#6600aa','#cc0055','#ffd700'] },
  { id:'dragon',     icon:'🐉', name:'Drachenlady',      colors:['#0d0505','#4d0000','#990000','#cc8800','#f5e0a0'] },
  { id:'pirate',     icon:'🏴‍☠️', name:'Piratin',         colors:['#0a0500','#2d1a00','#5c0000','#aa2200','#d4aa00'] },
  { id:'ninja',      icon:'🥷', name:'Ninja',            colors:['#050505','#0f0f0f','#1a1a1a','#333333','#cc2222'] },
  { id:'samurai',    icon:'⚔️', name:'Samurai',          colors:['#0a0500','#2d1a08','#8b3020','#c4702a','#e8c860'] },
  { id:'geisha',     icon:'🌸', name:'Geisha',           colors:['#0a0808','#880022','#cc4444','#f0c0c0','#f5e0e0'] },
  { id:'lolita_g',   icon:'🕸️', name:'Gothic Lolita',   colors:['#050505','#150010','#3d0030','#800060','#f5e0f0'] },
  { id:'lolita_s',   icon:'🎀', name:'Sweet Lolita',     colors:['#fff0f8','#ffc0e0','#ff80c0','#ff40a0','#ffffff'] },
  { id:'lolita_c',   icon:'🌹', name:'Classic Lolita',   colors:['#1a0808','#5c2020','#9c6060','#d4b0a0','#f5ece8'] },

  // ════ NATUR & JAHRESZEITEN ════════════════════════════
  { id:'sakura',     icon:'🌸', name:'Sakura',           colors:['#590d22','#c9184a','#ff85a1','#ffc2d1','#fff0f3'] },
  { id:'forest',     icon:'🌿', name:'Wald',             colors:['#1b2108','#386641','#6a994e','#a7c957','#f2e8cf'] },
  { id:'autumn',     icon:'🍁', name:'Herbst',           colors:['#1a0800','#6b2a00','#c45e1e','#e8a84a','#f5dfa0'] },
  { id:'winter',     icon:'❄️', name:'Winter',           colors:['#0a1628','#1e3a5f','#4a90b8','#b8d4e8','#eaf4fb'] },
  { id:'spring',     icon:'🌱', name:'Frühling',         colors:['#1a2e00','#5a8a00','#90c850','#f0e060','#fff8d0'] },
  { id:'tropical',   icon:'🌴', name:'Tropisch',         colors:['#003318','#006633','#00cc66','#ffdd00','#ff6600'] },
  { id:'desert',     icon:'🏜️', name:'Wüste',            colors:['#1a1205','#4a3818','#8b6938','#c4a868','#f5e8c8'] },
  { id:'deepsea',    icon:'🌊', name:'Tiefsee',          colors:['#000508','#001428','#002d5c','#005090','#a0d4f0'] },
  { id:'ocean',      icon:'🐚', name:'Ozean',            colors:['#03045e','#0077b6','#00b4d8','#90e0ef','#caf0f8'] },
  { id:'sunset',     icon:'🌅', name:'Sonnenuntergang',  colors:['#0d0508','#4a1428','#c04028','#f07830','#ffd080'] },
  { id:'aurora',     icon:'🌌', name:'Aurora Borealis',  colors:['#020810','#002030','#005050','#00aa88','#aa00ff'] },
  { id:'volcano',    icon:'🌋', name:'Vulkan',           colors:['#050000','#200500','#5a1000','#cc3300','#ff8800'] },
  { id:'storm',      icon:'⛈️', name:'Sturm',            colors:['#0a0c10','#161c28','#2a3448','#4a5870','#8898b0'] },
  { id:'moonlight',  icon:'🌙', name:'Mondlicht',        colors:['#05080d','#0a1628','#1e3d5c','#7ab0d4','#e8f4fb'] },
  { id:'earth',      icon:'🌍', name:'Erde',             colors:['#1c1208','#4a3520','#7d5a3c','#c4a882','#f0e6d0'] },
  { id:'stone',      icon:'🪨', name:'Naturstein',       colors:['#1a1410','#3d3020','#6b5a40','#a09070','#d4c8b0'] },

  // ════ EDELSTEINE & METALLE ════════════════════════════
  { id:'emerald',    icon:'💚', name:'Smaragd',          colors:['#001a08','#003d18','#006633','#00aa55','#aaffcc'] },
  { id:'ruby',       icon:'❤️', name:'Rubin',            colors:['#140000','#5c0000','#aa0000','#dd2244','#ffaaaa'] },
  { id:'sapphire',   icon:'💙', name:'Saphir',           colors:['#000814','#001a4d','#003399','#4477cc','#aaccff'] },
  { id:'amethyst',   icon:'💜', name:'Amethyst',         colors:['#0d0018','#2a0055','#6633aa','#9966cc','#e0ccff'] },
  { id:'opal',       icon:'🌈', name:'Opal',             colors:['#f0e8ff','#e8f8ff','#e8fff0','#fff8e8','#ffe8f8'] },
  { id:'crystal',    icon:'💎', name:'Kristall',         colors:['#c0d8f0','#d8ecff','#eef8ff','#f5faff','#ffffff'] },
  { id:'ice',        icon:'🧊', name:'Eis',              colors:['#c8dce8','#d8eaf5','#ecf5ff','#f5faff','#ffffff'] },
  { id:'gold_gem',   icon:'🏆', name:'Gold',             colors:['#1a1000','#5c3d00','#aa7700','#ffcc00','#fff5aa'] },
  { id:'silver_m',   icon:'🪙', name:'Silber',           colors:['#1a1a1a','#404040','#707070','#b0b0b0','#e8e8e8'] },
  { id:'copper',     icon:'🟤', name:'Kupfer',           colors:['#1a0800','#5c2800','#a05000','#c87830','#e8b878'] },
  { id:'onyx',       icon:'⬛', name:'Onyx',             colors:['#030303','#080808','#101010','#1e1e1e','#303030'] },
  { id:'pearl',      icon:'🫧', name:'Perle',            colors:['#d8d0c8','#e8e0d8','#f0ecec','#f8f5f5','#ffffff'] },

  // ════ MODERNE AESTHETICS ══════════════════════════════
  { id:'neon',       icon:'⚡', name:'Neon',             colors:['#0d0d0d','#1a0030','#f72585','#00f5d4','#ffffff'] },
  { id:'cyber',      icon:'🤖', name:'Cyber',            colors:['#0a0f14','#0d2137','#004080','#00f5d4','#ccff00'] },
  { id:'vaporwave',  icon:'📼', name:'Vaporwave',        colors:['#0d0030','#3d0060','#9900cc','#ff44dd','#44ffee'] },
  { id:'y2k',        icon:'💿', name:'Y2K',              colors:['#c0d8ff','#d0c8ff','#ffc8e8','#ffd8a0','#ffffff'] },
  { id:'toxic',      icon:'☢️', name:'Toxic',            colors:['#0a0f00','#1a3300','#39ff14','#ccff00','#f5ff80'] },
  { id:'egirl',      icon:'🖤', name:'E-Girl',           colors:['#0a0a1a','#2a0050','#cc0066','#ff4488','#00ffcc'] },
  { id:'kawaii',     icon:'🩷', name:'Kawaii',           colors:['#fff0f5','#ffd6e8','#ffb3d1','#ff80ba','#ff4da6'] },
  { id:'harajuku',   icon:'🗼', name:'Harajuku',         colors:['#ff44bb','#ff9933','#33ccff','#99ff33','#cc33ff'] },
  { id:'cottagecore',icon:'🌻', name:'Cottagecore',      colors:['#2a3a18','#5a7040','#a0c870','#e8dfa0','#fff8e8'] },
  { id:'darkacad2',  icon:'🕯️', name:'Dark Academia',    colors:['#1a1408','#3d2d14','#6b5030','#a08050','#d4c090'] },
  { id:'vkei',       icon:'🎭', name:'Visual Kei',       colors:['#0a0010','#2a0030','#6600aa','#cc0044','#ffffff'] },
  { id:'grunge',     icon:'🎸', name:'Grunge',           colors:['#0a0a08','#1e1a14','#3a3030','#6a5a50','#aa9888'] },

  // ════ PASTELL / SÜSS ══════════════════════════════════
  { id:'pastel',     icon:'🍬', name:'Pastell',          colors:['#fdeff9','#f7c5e0','#d4a5d4','#a8d5e2','#c3f0ca'] },
  { id:'candy',      icon:'🍭', name:'Candy',            colors:['#f9f9ff','#ffb3de','#d4aaff','#aaffee','#ffeeaa'] },
  { id:'bubblegum',  icon:'🫧', name:'Bubblegum',        colors:['#ff80b0','#ff99c8','#ffb3d8','#ffcce8','#fff0f8'] },
  { id:'cottoncandy',icon:'🩷', name:'Cotton Candy',     colors:['#f8e0ff','#f0c8ff','#d0b0ff','#b0e8ff','#ffe0f8'] },
  { id:'rainbow',    icon:'🌈', name:'Regenbogen',       colors:['#ff0000','#ff8800','#ffff00','#00cc00','#0000ff'] },
  { id:'sunset_p',   icon:'🌇', name:'Pastell Sunset',   colors:['#ffe0cc','#ffc8d8','#f0b8e8','#d8b0f0','#c8d0ff'] },
  { id:'mint',       icon:'🌿', name:'Mint',             colors:['#004433','#008860','#00bb88','#66ddb8','#ccf5e8'] },
  { id:'lavender',   icon:'💜', name:'Lavendel',         colors:['#1a0030','#5500aa','#9966cc','#ccaaee','#f0e8ff'] },
  { id:'rosegold',   icon:'✨', name:'Roségold',         colors:['#1a0808','#6d2b3d','#c47c7c','#e8b4b8','#f5e6e0'] },
  { id:'peach',      icon:'🍑', name:'Pfirsich',         colors:['#3a1000','#885530','#cc9960','#f0cc99','#fff0e0'] },
  { id:'lilac',      icon:'🌸', name:'Flieder',          colors:['#1a0030','#5500aa','#bb66ee','#ddb0f8','#f8f0ff'] },
  { id:'sakura',     icon:'🌸', name:'Sakura',           colors:['#590d22','#c9184a','#ff85a1','#ffc2d1','#fff0f3'] },

  // ════ FARBE SATT / KRÄFTIG ════════════════════════════
  { id:'fire',       icon:'🔥', name:'Feuer',            colors:['#1a0000','#7d0000','#c1121f','#f48c06','#ffd60a'] },
  { id:'lava',       icon:'🌋', name:'Lava',             colors:['#0a0000','#3d0000','#8b1a00','#e05000','#ff9900'] },
  { id:'blood_moon', icon:'🌕', name:'Blutmond',         colors:['#050000','#1e0000','#6b0000','#cc2200','#ee7700'] },
  { id:'electric',   icon:'🔌', name:'Elektrisch',       colors:['#000a14','#001a3d','#0044aa','#0099ff','#44ddff'] },
  { id:'poison',     icon:'🐍', name:'Gift',             colors:['#0a1400','#1e3300','#3d6600','#77bb00','#ccee44'] },
  { id:'deep_pu',    icon:'💜', name:'Deep Violet',      colors:['#050008','#10001e','#2a0050','#5500aa','#9922dd'] },
  { id:'midnight',   icon:'🌌', name:'Mitternacht',      colors:['#020408','#080c14','#101828','#1e3048','#4a7090'] },

  // ════ MONOCHROM & EINFARBIG ═══════════════════════════
  { id:'allblack',   icon:'⬛', name:'All Black',        colors:['#000000','#050505','#0a0a0a','#111111','#1a1a1a'] },
  { id:'allwhite',   icon:'⬜', name:'All White',        colors:['#e0e0e0','#ebebeb','#f3f3f3','#f9f9f9','#ffffff'] },
  { id:'mono_gray',  icon:'🔘', name:'Grauschattierung', colors:['#111111','#333333','#666666','#999999','#cccccc'] },
  { id:'mono_bw',    icon:'◼', name:'Schwarz/Weiß',     colors:['#000000','#222222','#666666','#cccccc','#ffffff'] },
  { id:'mono_br',    icon:'🔴', name:'Schwarz/Rot',      colors:['#000000','#1a0000','#550000','#aa0000','#ff0000'] },
  { id:'mono_bg',    icon:'💛', name:'Schwarz/Gold',     colors:['#000000','#1a1400','#554400','#aa8800','#ffcc00'] },
  { id:'mono_bs',    icon:'⬜', name:'Schwarz/Silber',   colors:['#000000','#1a1a1a','#444444','#888888','#e0e0e0'] },
  { id:'mono_bbl',   icon:'💙', name:'Schwarz/Blau',     colors:['#000000','#000a1a','#001a55','#0044aa','#4488ff'] },
  { id:'mono_bpu',   icon:'💜', name:'Schwarz/Lila',     colors:['#000000','#0d0018','#2a0055','#6633aa','#cc88ff'] },
  { id:'mono_rg',    icon:'🟡', name:'Rot/Gold',         colors:['#3a0000','#880000','#cc3300','#ee8800','#ffcc00'] },
  { id:'wine',       icon:'🍷', name:'Weinrot',          colors:['#0d0005','#2d0010','#6b0020','#aa1040','#d4608a'] },
  { id:'navy',       icon:'🌊', name:'Navy',             colors:['#010308','#030c1e','#061838','#0a2a60','#1a4a90'] },
  { id:'forest_m',   icon:'🌲', name:'Waldgrün',         colors:['#030a03','#0a1e0a','#143014','#284e28','#406640'] },

  // ════ LATEX – Tricolor / Spezial ══════════════════════
  { id:'latex_bkrdwh',icon:'🔴',name:'Schwarz/Rot/Weiß', colors:['#050505','#550000','#aa0000','#f0f0f0','#ffffff'] },
  { id:'latex_bkpkwh',icon:'🩷',name:'Schwarz/Pink/Weiß',colors:['#050505','#660044','#cc0077','#f0f0f0','#ffffff'] },
  { id:'latex_bkpugd',icon:'💜',name:'Schwarz/Lila/Gold',colors:['#050505','#3a0060','#7700cc','#aa8800','#ffcc00'] },
  { id:'latex_rdwh',  icon:'🤍',name:'Rot/Weiß',         colors:['#5c0000','#aa0000','#cc3333','#f5f5f5','#ffffff'] },
  { id:'latex_pkwh',  icon:'🩷',name:'Pink/Weiß',        colors:['#880055','#cc0077','#ff44bb','#f5f5f5','#ffffff'] },
  { id:'latex_ngbk',  icon:'💚',name:'Neongrün/Schwarz', colors:['#050505','#0f0f0f','#003300','#00aa00','#33ff33'] },
  { id:'latex_cyber', icon:'🤖',name:'Latex Cyber',      colors:['#050505','#001428','#004080','#00f5d4','#ccff00'] },
  { id:'latex_rainbow',icon:'🌈',name:'Latex Regenbogen',colors:['#cc0000','#cc6600','#aaaa00','#006600','#0000cc'] },
  { id:'latex_pastel',icon:'🍬',name:'Latex Pastell',    colors:['#e8c0d8','#d8b0e8','#b8c8f0','#b0e8d8','#f0e8b0'] },
  { id:'latex_metal', icon:'🪩',name:'Metallic',         colors:['#101010','#303030','#606060','#aaaaaa','#e8e8e8'] },

  // ════ BDSM – Uniformen & Rollen ═══════════════════════
  { id:'schuluni',   icon:'📐', name:'Schuluniform',     colors:['#0a0a28','#1a1a66','#c0c0c0','#f5f5f5','#cc2222'] },
  { id:'polizei',    icon:'👮', name:'Polizei',          colors:['#0a0a14','#0d1e3d','#1a2d6b','#888899','#c8c8d8'] },
  { id:'militar',    icon:'🪖', name:'Militär',          colors:['#0a0e08','#1e2810','#3a4820','#6a7840','#8a9860'] },
  { id:'cheerleader',icon:'📣', name:'Cheerleader',      colors:['#0a0a0a','#880000','#cc0000','#f5f5f5','#ffffff'] },
  { id:'krkpfleger', icon:'💊', name:'Pfleger (Blau)',   colors:['#0a1428','#1a3a6b','#3366aa','#e8f0f8','#ffffff'] },
  { id:'koechin',    icon:'👩‍🍳', name:'Köchin',          colors:['#0a0a0a','#2d2d2d','#f5f5f5','#ffffff','#cc4400'] },
  { id:'buero',      icon:'👔', name:'Business',         colors:['#0a0e14','#1a2840','#3d5070','#b0b8c8','#f0f0f5'] },
  { id:'latex_art',  icon:'🎨', name:'Artisten-Latexanzug',colors:['#0a0a0a','#3d003d','#006600','#ccaa00','#dd0000'] },

  // ════ FANTASY – Mythologie & Kreaturen ════════════════
  { id:'nixe',       icon:'💧', name:'Nixe',             colors:['#000814','#002244','#005588','#00aacc','#88eeee'] },
  { id:'phoenix',    icon:'🦅', name:'Phönix',           colors:['#1a0000','#6b0000','#cc3300','#ff8800','#ffdd44'] },
  { id:'eiselfe',    icon:'🌨️', name:'Eis-Elfe',         colors:['#0a1428','#1a4488','#5599cc','#aaddff','#ffffff'] },
  { id:'schattenj',  icon:'🗡️', name:'Schattenjägerin',  colors:['#050505','#1a1a1a','#333333','#880000','#c8c8c8'] },
  { id:'waldelfe',   icon:'🍃', name:'Waldgeist',        colors:['#0a1005','#1e3010','#3a6020','#70a840','#c8e8a0'] },
  { id:'fuchs',      icon:'🦊', name:'Fuchs',            colors:['#1a0800','#5c2000','#b84400','#e87000','#f5c880'] },
  { id:'woelfin',    icon:'🐺', name:'Wölfin',           colors:['#0a0a0a','#1e1e1e','#444444','#888888','#c0c0c0'] },
  { id:'schmetterling',icon:'🦋',name:'Schmetterling',   colors:['#0d0028','#3300aa','#6633dd','#ff88cc','#ffeeaa'] },
  { id:'blumenmaedchen',icon:'🌼',name:'Blumenmädchen',  colors:['#1a2e00','#5a8a20','#d4e870','#ffcc44','#ff8888'] },
  { id:'engelsfall2',icon:'⚡', name:'Engel des Sturms', colors:['#050808','#102030','#204888','#6088c8','#f0f0f0'] },

  // ════ MODERNE AESTHETICS – Neu ════════════════════════
  { id:'balletcore', icon:'🩰', name:'Balletcore',       colors:['#f5e8f0','#eec8d8','#e0a0b8','#c87090','#a04870'] },
  { id:'coquette',   icon:'🎀', name:'Coquette',         colors:['#0a0005','#2a0020','#cc2266','#ff88bb','#ffd8e8'] },
  { id:'oldmoney',   icon:'🎩', name:'Old Money',        colors:['#0a0c08','#1e2810','#3a4830','#88997a','#d8d8c8'] },
  { id:'cleangirl',  icon:'✨', name:'Clean Girl',       colors:['#e8d8c8','#f0e4d4','#f8f0e8','#fbf5ef','#ffffff'] },
  { id:'barbiecore', icon:'🩷', name:'Barbiecore',       colors:['#3a0028','#880066','#ee00aa','#ff55cc','#ffbbee'] },
  { id:'mobwife',    icon:'🐆', name:'Mob Wife',         colors:['#0a0800','#2d2000','#6b4a00','#aa8800','#d4aa44'] },
  { id:'academia_l', icon:'📖', name:'Light Academia',   colors:['#1e1808','#4a3818','#8b7040','#c8b080','#f5ecd8'] },
  { id:'mermaidcore',icon:'🌊', name:'Mermaidcore',      colors:['#001428','#005555','#00aaaa','#55ddcc','#f0ffee'] },
  { id:'fairycore',  icon:'🧚', name:'Fairycore',        colors:['#f0e8ff','#e0d0f8','#c8d8ff','#d8f8e8','#fff8e8'] },
  { id:'animecore',  icon:'⭐', name:'Animecore',        colors:['#1a0030','#4400aa','#cc0066','#ff88cc','#ffeeaa'] },
  { id:'darkfairy',  icon:'🖤', name:'Dark Fairy',       colors:['#0a0010','#200040','#5500aa','#cc44ee','#f8e0ff'] },
  { id:'royalcore',  icon:'👑', name:'Royalcore',        colors:['#050010','#150040','#3300aa','#6622cc','#ffcc00'] },

  // ════ LEBENSMITTEL & NATUR-TÖNE ═══════════════════════
  { id:'chocolate',  icon:'🍫', name:'Schokolade',       colors:['#0a0500','#2d1400','#5c2e00','#8b4513','#c48050'] },
  { id:'vanilla',    icon:'🍦', name:'Vanille',          colors:['#2a1e00','#6b5020','#c4a050','#e8d090','#fdf5e0'] },
  { id:'berry',      icon:'🫐', name:'Beere',            colors:['#0d0018','#2a0050','#5c2888','#9944cc','#d4aaee'] },
  { id:'raspberry',  icon:'🍓', name:'Himbeere',         colors:['#3a000a','#880022','#cc1144','#ee5588','#ffaabb'] },
  { id:'coffee',     icon:'☕', name:'Kaffee',           colors:['#0a0800','#2a1e08','#5a3a18','#8b6030','#c4a068'] },
  { id:'matcha',     icon:'🍵', name:'Matcha',           colors:['#0a1405','#1e3010','#3a6020','#70a050','#d4e8b0'] },
  { id:'coral',      icon:'🪸', name:'Koralle',          colors:['#3a0808','#882020','#cc5040','#ee8870','#f5c0a8'] },
  { id:'peach2',     icon:'🍑', name:'Pfirsich Satt',   colors:['#5c1e00','#aa4400','#e07030','#f0a870','#f8d8b8'] },
  { id:'lemon',      icon:'🍋', name:'Zitrone',          colors:['#1e1e00','#666600','#aaaa00','#eeee00','#ffffaa'] },
  { id:'wine2',      icon:'🍇', name:'Traube',           colors:['#0d0018','#2a0040','#550077','#8833aa','#cc99dd'] },
  { id:'honey',      icon:'🍯', name:'Honig',            colors:['#1a0e00','#5c3800','#aa7000','#dda830','#f5cc70'] },
  { id:'rose_tea',   icon:'🌹', name:'Rosentee',         colors:['#2a0818','#6b2244','#aa5580','#d498b8','#f5d8e8'] },

  // ════ EINZELFARBEN SATT ════════════════════════════════
  { id:'magenta',    icon:'🌸', name:'Magenta',          colors:['#1a0014','#5c0044','#aa0077','#ee00aa','#ffaaee'] },
  { id:'indigo',     icon:'🔵', name:'Indigo',           colors:['#030014','#0d0040','#1a0088','#3300cc','#8866ff'] },
  { id:'plum',       icon:'💜', name:'Pflaume',          colors:['#0d0018','#2d0050','#5a0077','#8844aa','#ccaadd'] },
  { id:'teal_m',     icon:'🩵', name:'Petrol/Teal',     colors:['#001414','#003030','#005555','#008888','#44cccc'] },
  { id:'olive',      icon:'🫒', name:'Olive',            colors:['#0a0e00','#222e00','#445500','#778800','#aacc44'] },
  { id:'khaki',      icon:'🌾', name:'Khaki',            colors:['#0e0e00','#2e2e08','#5c5820','#9a9050','#d8d090'] },
  { id:'burgundy',   icon:'🍷', name:'Burgund',          colors:['#0d0008','#2d0018','#680030','#990044','#cc3366'] },
  { id:'terracotta', icon:'🏺', name:'Terrakotta',       colors:['#1a0800','#5c2000','#aa5030','#d48060','#f0b898'] },
  { id:'sage',       icon:'🌿', name:'Salbei',           colors:['#0e1a0a','#283e20','#4a6a3a','#7a9a60','#b8ccaa'] },
  { id:'dustyrose',  icon:'🌹', name:'Altrosa',          colors:['#1a0808','#5c2828','#9a6060','#c89898','#f0d8d8'] },
  { id:'slate',      icon:'🔷', name:'Schieferblau',     colors:['#0a1018','#1e2e3a','#3a5068','#6080a0','#98b8d0'] },
  { id:'chartreuse', icon:'🟢', name:'Limonengrün',      colors:['#0e1400','#2e4000','#557700','#99cc00','#ccee44'] },

  // ════ KULTURELL / HISTORISCH ══════════════════════════
  { id:'japanisch',  icon:'⛩️', name:'Japanisch',        colors:['#0a0808','#880000','#cc0000','#f5f5f5','#ffffff'] },
  { id:'chinesisch', icon:'🏮', name:'Chinesisch',       colors:['#1a0000','#880000','#cc0000','#cc9900','#ffcc00'] },
  { id:'aegyptisch', icon:'🏺', name:'Ägyptisch',        colors:['#050808','#1a1400','#005555','#aa8800','#ffcc00'] },
  { id:'vikinger',   icon:'⚔️', name:'Wikinger',         colors:['#0a0808','#2d2018','#5c4028','#9a7040','#c8b888'] },
  { id:'mittelalter',icon:'🏰', name:'Mittelalter',      colors:['#0a0808','#2d1400','#6b3010','#aa6030','#cc9900'] },
  { id:'samurai2',   icon:'🗡️', name:'Ronin',            colors:['#050505','#1a0800','#4d0000','#888888','#c0b890'] },
  { id:'roman',      icon:'🏛️', name:'Römisch',          colors:['#1a1005','#5c4020','#aa8040','#ddc090','#f5ead8'] },

  // ════ SPEZIAL / SPASSL ════════════════════════════════
  { id:'holographic',icon:'🌈', name:'Holografisch',     colors:['#cc00ff','#0066ff','#00ffcc','#ccff00','#ff6600'] },
  { id:'galaxy',     icon:'🌌', name:'Galaxie',          colors:['#020408','#0a1428','#2a1050','#8822cc','#ff88ff'] },
  { id:'sunflower',  icon:'🌻', name:'Sonnenblume',      colors:['#1a1400','#5c4800','#aa8800','#eecc00','#f5ee80'] },
  { id:'toxic2',     icon:'🧪', name:'Giftgrün',         colors:['#0a1400','#1e3300','#33660a','#77bb00','#ccee33'] },
  { id:'bloodmoon2', icon:'🌕', name:'Roter Mond',       colors:['#050000','#1a0000','#5c1100','#cc4400','#ee8800'] },
  { id:'shadow',     icon:'👤', name:'Schatten',         colors:['#020202','#060606','#0e0e0e','#181818','#242424'] },
  { id:'smoke',      icon:'💨', name:'Rauch',            colors:['#101010','#282828','#484848','#787878','#a8a8a8'] },
  { id:'aurora2',    icon:'✨', name:'Aurora Pink',      colors:['#050010','#1a0040','#5500aa','#ff00cc','#ffaaff'] },
];

function _getColorFreq(items) {
  const freq = {};
  for (const item of (items || [])) {
    const cols = Array.isArray(item.colors) ? item.colors : (item.colors ? [item.colors] : []);
    cols.forEach((c, li) => {
      if (!c || c === 'Default') return;
      const key = c.toLowerCase();
      if (!freq[key]) freq[key] = { color: c, count: 0, usages: [] };
      freq[key].count++;
      freq[key].usages.push({ asset: item.asset, group: item.group, layer: li });
    });
  }
  return Object.values(freq).sort((a, b) => b.count - a.count);
}

// ── HSL-Mathe ────────────────────────────────────────────
function _hexToHsl(hex) {
  let r=parseInt(hex.slice(1,3),16)/255, g=parseInt(hex.slice(3,5),16)/255, b=parseInt(hex.slice(5,7),16)/255;
  const mx=Math.max(r,g,b), mn=Math.min(r,g,b); let h,s,l=(mx+mn)/2;
  if(mx===mn){h=s=0;}else{const d=mx-mn;s=l>.5?d/(2-mx-mn):d/(mx+mn);switch(mx){case r:h=((g-b)/d+(g<b?6:0))/6;break;case g:h=((b-r)/d+2)/6;break;default:h=((r-g)/d+4)/6;}}
  return{h:h*360,s,l};
}
function _hslToHex(h,s,l){
  h=((h%360)+360)%360;s=Math.max(0,Math.min(1,s));l=Math.max(0,Math.min(1,l));
  function hr(p,q,t){if(t<0)t+=1;if(t>1)t-=1;if(t<1/6)return p+(q-p)*6*t;if(t<1/2)return q;if(t<2/3)return p+(q-p)*(2/3-t)*6;return p;}
  let r,g,b;if(s===0){r=g=b=l;}else{const q=l<.5?l*(1+s):l+s-l*s,p=2*l-q;r=hr(p,q,h/360+1/3);g=hr(p,q,h/360);b=hr(p,q,h/360-1/3);}
  const t=x=>Math.round(x*255).toString(16).padStart(2,'0');return'#'+t(r)+t(g)+t(b);
}
// Wendet dieselbe HSL-Verschiebung (from→to) auf targetHex an
function _applyHslShift(targetHex, fromHex, toHex) {
  try{
    const f=_hexToHsl(fromHex), t=_hexToHsl(toHex), tg=_hexToHsl(targetHex);
    let dH=t.h-f.h; if(dH>180)dH-=360; if(dH<-180)dH+=360;
    return _hslToHex(tg.h+dH, tg.s+(t.s-f.s), tg.l+(t.l-f.l));
  }catch(e){return targetHex;}
}

// ── Render-Einstieg ───────────────────────────────────────
function _renderColorFreqHtml(freqData, ctxType, ctxKey) {
  _cfreqCtxType          = ctxType;
  _cfreqCtxKey           = ctxKey || '';
  _cfreqChanges          = {};
  _cfreqItemChanges      = {};
  _cfreqLinked           = new Set();
  _cfreqLinkedShift      = new Set();
  _cfreqLinkedItems      = new Set();
  _cfreqLinkedItemsShift = new Set();
  _cfreqViewMode         = 'global';
  _cfreqSrcItems         = (ctxType === 'profile' && ctxKey) ? (PROFILES[ctxKey]?.items || []) : OUTFIT;

  if (!freqData.length && !_cfreqSrcItems.length)
    return '<div style="color:var(--text3);font-size:.8125rem;padding:6px 0">Keine Items/Farben vorhanden.</div>';

  const copyName = escHtml((ctxType === 'profile' && ctxKey)
    ? _profileShortName(ctxKey, _profileOwnerOf(ctxKey)) + ' (Farbanpassung)'
    : 'Mein Outfit (Farbanpassung)');

  // Theme-Panel HTML vorbauen
  _cfreqActiveTheme = null;
  const themeGridHtml = CFREQ_THEMES.map(th => {
    const swatches = th.colors.map(c=>'<span class="cfreq-tswatch" style="background:'+c+'"></span>').join('');
    return '<div class="cfreq-theme-card" id="cfreq-tcard-'+th.id+'" onclick="_cfreqSelectTheme(\''+th.id+'\')" title="'+escHtml(th.name)+'">'
      + '<div class="cfreq-tswatches">'+swatches+'</div>'
      + '<div class="cfreq-tname">'+escHtml(th.icon+' '+th.name)+'</div>'
      + '</div>';
  }).join('');

  return '<div id="cfreq-inner">'
    + '<div class="cfreq-header">'
    +   '<span class="cfreq-hint">🔗 = 1:1 &nbsp; ≈ = Farbmuster verschieben &nbsp;·&nbsp; Hex oder Picker &nbsp;·&nbsp; Testen / Speichern</span>'
    +   '<div style="display:flex;align-items:center;gap:5px">'
    +     '<button class="cfreq-mode-btn" id="cfreqThemeBtn" onclick="_cfreqToggleThemePanel()" title="Vordefinierte Farbthemen anwenden">🎨 Themen</button>'
    +     '<div class="cfreq-mode-tabs">'
    +       '<button class="cfreq-mode-btn active" data-mode="global" onclick="_cfreqSetMode(\'global\')">Gesamt</button>'
    +       '<button class="cfreq-mode-btn" data-mode="item" onclick="_cfreqSetMode(\'item\')">Nach Item</button>'
    +     '</div>'
    +   '</div>'
    + '</div>'
    + '<div id="cfreq-theme-panel" class="cfreq-theme-panel" style="display:none">'
    +   '<div class="cfreq-theme-grid">' + themeGridHtml + '</div>'
    +   '<div id="cfreq-theme-editor"></div>'
    + '</div>'
    + '<div id="cfreq-content">' + _renderGlobalRows(freqData) + '</div>'
    + '<div class="cfreq-actions">'
    +   '<div class="cfreq-act-row">'
    +     '<button class="btn btn-primary cfreq-act-btn" onclick="_cfreqTest()">▶ Testen</button>'
    +     '<button class="btn btn-green cfreq-act-btn" onclick="_cfreqSave()">💾 Speichern</button>'
    +   '</div>'
    +   '<div class="cfreq-act-row">'
    +     '<input type="text" class="cfreq-copy-name" id="cfreqCopyName" value="' + copyName + '" placeholder="Name der Kopie..." maxlength="60">'
    +     '<button class="btn cfreq-act-btn" onclick="_cfreqSaveCopy()" style="white-space:nowrap">📋 Als Kopie</button>'
    +   '</div>'
    + '</div>'
    + '</div>';
}

// ── Globale Ansicht ───────────────────────────────────────
function _renderGlobalRows(freqData) {
  if (!freqData.length) return '<div style="color:var(--text3);font-size:.8125rem;padding:6px 0">Keine Farbdaten vorhanden.</div>';
  return '<div style="display:flex;flex-direction:column;gap:3px">'
    + freqData.map((f, idx) => {
      const hex    = f.color.toLowerCase();
      const hexS   = escHtml(hex);
      const curHex = escHtml(_cfreqChanges[hex] || hex);  // zeigt Thema/Änderung sofort
      const isChanged = !!_cfreqChanges[hex];
      const tip  = f.usages.slice(0,6).map(u=>u.asset).join(', ')+(f.usages.length>6?' …':'');
      return '<div class="cfreq-row' + (isChanged?' cfreq-row-changed':'') + '" data-orig="' + hexS + '" title="' + escHtml(tip) + '">'
        + _cfreqLinkBtns('data-orig="' + hexS + '"', 'ex', '_cfreqGlobalLinkToggle(this,\'ex\')', '_cfreqGlobalLinkToggle(this,\'sh\')')
        + '<span class="cfreq-swatch" id="cfswt_' + idx + '" style="background:' + curHex + '"></span>'
        + '<input type="text" class="cfreq-hex-inp" id="cfhex_' + idx + '" value="' + curHex + '"'
        +   ' maxlength="7" spellcheck="false" data-orig="' + hexS + '" data-idx="' + idx + '"'
        +   ' oninput="_cfreqHexInput(this)" onchange="_cfreqHexCommit(this)">'
        + '<input type="color" class="cfreq-picker" id="cfpick_' + idx + '" value="' + curHex + '"'
        +   ' data-orig="' + hexS + '" data-idx="' + idx + '" oninput="_cfreqPickerInput(this)">'
        + '<span class="cfreq-count">' + f.count + '×</span>'
        + '</div>';
    }).join('')
    + '</div>';
}

// ── Item-Ansicht ──────────────────────────────────────────
function _renderItemRows(items) {
  const filtered = (items||[]).map((item,iidx)=>({item,iidx,cols:Array.isArray(item.colors)?item.colors:(item.colors?[item.colors]:[])}))
    .filter(({cols})=>cols.some(c=>c&&c!=='Default'));
  if (!filtered.length) return '<div style="color:var(--text3);font-size:.8125rem;padding:6px 0">Keine farbigen Items.</div>';

  return filtered.map(({item,iidx,cols})=>{
    const nm = escHtml(item.label||item.asset||'?'), gr = escHtml(item.group||'');
    const nc = cols.filter(c=>c&&c!=='Default').length;
    const rows = cols.map((c,lidx)=>{
      if (!c||c==='Default') return '<div class="cfreq-icolor-row" style="opacity:.3">'
        + '<div class="cfreq-link-grp" style="visibility:hidden">' + _cfreqLinkBtnsHtml('','','') + '</div>'
        + '<span class="cfreq-ilabel">L'+(lidx+1)+'</span>'
        + '<span class="cfreq-swatch" style="background:#808080;border-style:dashed"></span>'
        + '<span style="font-size:.6875rem;color:var(--text3);font-family:var(--font-mono)">Default</span></div>';
      const hex=c.toLowerCase(), hexS=escHtml(hex), uid=iidx+'_'+lidx;
      const iiS=String(iidx), llS=String(lidx);
      const curHex=escHtml(_cfreqItemChanges[iidx+':'+lidx]||_cfreqChanges[hex]||hex);
      return '<div class="cfreq-icolor-row" data-iidx="'+iiS+'" data-lidx="'+llS+'">'
        + _cfreqLinkBtns('data-iidx="'+iiS+'" data-lidx="'+llS+'"', 'it', '_cfreqItemLinkToggle(this,\'ex\')', '_cfreqItemLinkToggle(this,\'sh\')')
        + '<span class="cfreq-ilabel">L'+(lidx+1)+'</span>'
        + '<span class="cfreq-swatch" id="cfswt_i'+uid+'" style="background:'+curHex+'"></span>'
        + '<input type="text" class="cfreq-hex-inp" id="cfhex_i'+uid+'" value="'+curHex+'"'
        +   ' maxlength="7" spellcheck="false" data-orig="'+hexS+'" data-iidx="'+iiS+'" data-lidx="'+llS+'"'
        +   ' oninput="_cfreqItemHexInput(this)" onchange="_cfreqItemHexCommit(this)">'
        + '<input type="color" class="cfreq-picker" id="cfpick_i'+uid+'" value="'+curHex+'"'
        +   ' data-orig="'+hexS+'" data-iidx="'+iiS+'" data-lidx="'+llS+'" oninput="_cfreqItemPickerInput(this)">'
        + '</div>';
    }).join('');
    return '<div class="cfreq-item-block">'
      + '<div class="cfreq-item-hdr"><span class="cfreq-item-name">'+nm+'</span><span class="cfreq-item-group">'+gr+'</span>'
      + '<span class="cfreq-item-ncols">'+nc+' Farbe'+(nc!==1?'n':'')+'</span></div>'
      + '<div class="cfreq-item-colors">'+rows+'</div></div>';
  }).join('');
}

// Hilfsfunktion: erzeugt Link-Button-HTML (shared)
function _cfreqLinkBtns(dataAttrs, kind, onEx, onSh) {
  return '<div class="cfreq-link-grp">'
    + '<button class="cfreq-lbtn" ' + dataAttrs + ' data-lkind="' + kind + '" data-type="ex" onclick="' + onEx + '"'
    +   ' title="🔗 1:1 – exakt gleiche Farbe">🔗</button>'
    + '<button class="cfreq-lbtn" ' + dataAttrs + ' data-lkind="' + kind + '" data-type="sh" onclick="' + onSh + '"'
    +   ' title="≈ Verschieben – gleiche HSL-Verschiebung, Farbmuster bleibt">≈</button>'
    + '</div>';
}
function _cfreqLinkBtnsHtml(a,b,c){return _cfreqLinkBtns(a,b,c,c);}

// ── Mode-Wechsel ──────────────────────────────────────────
function _cfreqSetMode(mode) {
  if (_cfreqViewMode === mode) return;
  _cfreqViewMode = mode; _cfreqChanges = {}; _cfreqItemChanges = {};
  _cfreqLinked = new Set(); _cfreqLinkedShift = new Set();
  _cfreqLinkedItems = new Set(); _cfreqLinkedItemsShift = new Set();
  const content = document.getElementById('cfreq-content');
  if (!content) return;
  content.innerHTML = (mode === 'global')
    ? _renderGlobalRows(_getColorFreq(_cfreqSrcItems||[]))
    : _renderItemRows(_cfreqSrcItems||[]);
  document.querySelectorAll('.cfreq-mode-btn[data-mode]').forEach(b=>b.classList.toggle('active',b.dataset.mode===mode));
}

// ── Themen-Panel Toggle ───────────────────────────────────
function _cfreqToggleThemePanel() {
  _cfreqThemePanelOpen = !_cfreqThemePanelOpen;
  if (!_cfreqThemePanelOpen) {
    _cfreqActiveTheme = null;
    document.querySelectorAll('.cfreq-theme-card').forEach(c => c.classList.remove('active'));
    const ed = document.getElementById('cfreq-theme-editor');
    if (ed) ed.innerHTML = '';
  }
  const panel = document.getElementById('cfreq-theme-panel');
  const btn   = document.getElementById('cfreqThemeBtn');
  if (panel) panel.style.display = _cfreqThemePanelOpen ? '' : 'none';
  if (btn)   btn.classList.toggle('active', _cfreqThemePanelOpen);
}

// ── Thema auswählen (Klick auf Karte) ────────────────────
function _cfreqSelectTheme(themeId) {
  const th = CFREQ_THEMES.find(t => t.id === themeId);
  if (!th) return;
  // Nochmal klicken → Auswahl aufheben
  if (_cfreqActiveTheme && _cfreqActiveTheme.id === themeId) {
    _cfreqActiveTheme = null;
    document.querySelectorAll('.cfreq-theme-card').forEach(c => c.classList.remove('active'));
    _cfreqRenderThemeEditor();
    return;
  }
  _cfreqActiveTheme = { id: themeId, name: th.name, icon: th.icon,
    colors: [...th.colors], selected: th.colors.map(() => true) };
  document.querySelectorAll('.cfreq-theme-card').forEach(c => c.classList.remove('active'));
  document.getElementById('cfreq-tcard-' + themeId)?.classList.add('active');
  _cfreqRenderThemeEditor();
}

// ── Editor rendern ────────────────────────────────────────
function _cfreqRenderThemeEditor() {
  const el = document.getElementById('cfreq-theme-editor');
  if (!el) return;
  if (!_cfreqActiveTheme) { el.innerHTML = ''; return; }
  const th = _cfreqActiveTheme;
  const selCnt = th.selected.filter(Boolean).length;

  const swatchCols = th.colors.map((c, i) => {
    const on = th.selected[i];
    const canR = i < th.colors.length - 1;
    return '<div class="cfreq-te-col">'
      + '<div class="cfreq-te-sw' + (on ? ' on' : '') + '" style="background:' + c + '"'
      +   ' onclick="_cfreqThemeSwatchToggle(' + i + ')" title="' + (on ? 'Abwählen' : 'Auswählen') + '">'
      +   (on ? '<span class="cfreq-te-ck">✓</span>' : '') + '</div>'
      + (canR ? '<button class="cfreq-te-swap" onclick="_cfreqThemeSwapColors(' + i + ',' + (i+1) + ')" title="Tauschen">⇄</button>'
              : '<span class="cfreq-te-swph"></span>')
      + '</div>';
  }).join('');

  el.innerHTML = '<div class="cfreq-te-wrap">'
    + '<div class="cfreq-te-hdr">'
    +   '<span class="cfreq-te-nm">' + escHtml(th.icon + ' ' + th.name) + '</span>'
    +   '<span class="cfreq-te-cnt">' + selCnt + ' von ' + th.colors.length + ' gewählt · ⇄ Reihenfolge bestimmt Zuordnung</span>'
    + '</div>'
    + '<div class="cfreq-te-row">' + swatchCols + '</div>'
    + '<div class="cfreq-te-acts">'
    +   '<button class="btn btn-primary cfreq-te-btn" onclick="_cfreqApplyActiveTheme()"' + (selCnt===0?' disabled':'') + '>✓ Anwenden</button>'
    +   '<button class="btn cfreq-te-btn" onclick="_cfreqCancelTheme()">✕</button>'
    + '</div>'
    + '</div>';
}

// ── Swatch ein/ausschalten ────────────────────────────────
function _cfreqThemeSwatchToggle(idx) {
  if (!_cfreqActiveTheme) return;
  const s = _cfreqActiveTheme.selected;
  if (s[idx] && s.filter(Boolean).length <= 1) {
    showStatus('⚠️ Mindestens 1 Farbe muss ausgewählt sein', 'info'); return;
  }
  s[idx] = !s[idx];
  _cfreqRenderThemeEditor();
}

// ── Farben tauschen ───────────────────────────────────────
function _cfreqThemeSwapColors(i, j) {
  if (!_cfreqActiveTheme) return;
  const c = _cfreqActiveTheme.colors, s = _cfreqActiveTheme.selected;
  [c[i], c[j]] = [c[j], c[i]];
  [s[i], s[j]] = [s[j], s[i]];
  _cfreqRenderThemeEditor();
}

// ── Editor abbrechen ──────────────────────────────────────
function _cfreqCancelTheme() {
  _cfreqActiveTheme = null;
  document.querySelectorAll('.cfreq-theme-card').forEach(c => c.classList.remove('active'));
  _cfreqRenderThemeEditor();
}

// ── Thema mit gewählten Farben anwenden ───────────────────
function _cfreqApplyActiveTheme() {
  if (!_cfreqActiveTheme) return;
  const th = _cfreqActiveTheme;
  const selColors = th.colors.filter((_, i) => th.selected[i]);
  if (!selColors.length) { showStatus('⚠️ Keine Farbe ausgewählt', 'info'); return; }

  // Outfit-Farben sammeln
  const colSet = new Set();
  (_cfreqSrcItems || []).forEach(item => {
    const cols = Array.isArray(item.colors) ? item.colors : (item.colors ? [item.colors] : []);
    cols.forEach(c => { if (c && c !== 'Default' && /^#[0-9a-fA-F]{6}$/i.test(c)) colSet.add(c.toLowerCase()); });
  });
  if (!colSet.size) { showStatus('⚠️ Keine Farben im Outfit', 'info'); return; }

  // Outfit-Farben nach Helligkeit sortieren (dunkelste → hellste).
  // Theme-Farben bleiben in der vom Nutzer per ⇄ eingestellten Reihenfolge —
  // nur so hat der Swap-Button eine sichtbare Wirkung.
  const outfitCols = [...colSet].sort((a, b) => _hexToHsl(a).l - _hexToHsl(b).l);
  const themeCols  = [...selColors]; // Nutzer-Reihenfolge beibehalten

  _cfreqChanges = {}; _cfreqItemChanges = {};
  _cfreqLinked = new Set(); _cfreqLinkedShift = new Set();
  _cfreqLinkedItems = new Set(); _cfreqLinkedItemsShift = new Set();
  outfitCols.forEach((hex, i) => { _cfreqChanges[hex] = themeCols[i % themeCols.length]; });

  // Inhalt neu rendern
  const content = document.getElementById('cfreq-content');
  if (content) {
    content.innerHTML = (_cfreqViewMode === 'global')
      ? _renderGlobalRows(_getColorFreq(_cfreqSrcItems || []))
      : _renderItemRows(_cfreqSrcItems || []);
  }

  // Panel schließen
  _cfreqThemePanelOpen = false;
  _cfreqActiveTheme = null;
  const panel = document.getElementById('cfreq-theme-panel');
  const btn   = document.getElementById('cfreqThemeBtn');
  if (panel) panel.style.display = 'none';
  if (btn)   btn.classList.remove('active');

  showStatus('🎨 "' + th.name + '" · ' + selColors.length + ' Farbe' + (selColors.length!==1?'n':'') + ' angewendet · Testen oder Speichern', 'success');
}

// ── Global: Picker + Hex ──────────────────────────────────
function _cfreqPickerInput(el) {
  const idx=el.dataset.idx, orig=el.dataset.orig, newC=el.value;
  _cfreqSyncUI(idx,'g',newC); _cfreqSetChange(orig,newC);
}
function _cfreqHexInput(el) {
  const raw=el.value.trim(); if(!/^#[0-9a-fA-F]{6}$/.test(raw))return;
  const idx=el.dataset.idx;
  const s=document.getElementById('cfswt_'+idx),p=document.getElementById('cfpick_'+idx);
  if(s)s.style.background=raw; if(p)p.value=raw;
}
function _cfreqHexCommit(el) {
  const raw=el.value.trim(),idx=el.dataset.idx,orig=el.dataset.orig;
  if(!/^#[0-9a-fA-F]{6}$/.test(raw)){el.value=_cfreqChanges[orig]||orig;return;}
  _cfreqSyncUI(idx,'g',raw); _cfreqSetChange(orig,raw);
}
function _cfreqSyncUI(idx,mode,hex){
  const p=document.getElementById('cfpick_'+idx),h=document.getElementById('cfhex_'+idx),s=document.getElementById('cfswt_'+idx);
  if(p)p.value=hex; if(h)h.value=hex; if(s)s.style.background=hex;
}

// ── Global: Link-Toggle ───────────────────────────────────
function _cfreqGlobalLinkToggle(btn, type) {
  const orig = btn.dataset.orig; // lowercase hex
  if (type==='ex'){
    if(_cfreqLinked.has(orig)){_cfreqLinked.delete(orig);}
    else{_cfreqLinkedShift.delete(orig);_cfreqLinked.add(orig);}
  } else {
    if(_cfreqLinkedShift.has(orig)){_cfreqLinkedShift.delete(orig);}
    else{_cfreqLinked.delete(orig);_cfreqLinkedShift.add(orig);}
  }
  _cfreqUpdateRowClass(btn.closest('.cfreq-row'), _cfreqLinked.has(orig), _cfreqLinkedShift.has(orig));
}

// ── Global: Change + Propagation ─────────────────────────
function _cfreqSetChange(orig, newHex) {
  const ol = orig.toLowerCase();
  if (_cfreqLinked.has(ol)) {
    // 1:1 exakt
    _cfreqLinked.forEach(lc => { _cfreqChanges[lc]=newHex; _cfreqUpdateGlobalRowUI(lc,newHex); });
  } else if (_cfreqLinkedShift.has(ol)) {
    // HSL verschieben
    const fromHex = _cfreqChanges[ol] || ol;
    _cfreqLinkedShift.forEach(lc => {
      const cur = _cfreqChanges[lc] || lc;
      const shifted = (lc===ol) ? newHex : _applyHslShift(cur, fromHex, newHex);
      _cfreqChanges[lc] = shifted; _cfreqUpdateGlobalRowUI(lc, shifted);
    });
  } else {
    _cfreqChanges[ol] = newHex;
  }
}

function _cfreqUpdateGlobalRowUI(origLower, newHex) {
  document.querySelectorAll('.cfreq-row[data-orig]').forEach(row => {
    if (row.dataset.orig !== origLower) return;
    const rp = row.querySelector('.cfreq-picker'); if(!rp)return;
    const ri = rp.dataset.idx;
    _cfreqSyncUI(ri,'g',newHex);
  });
}

// ── Item: Picker + Hex ────────────────────────────────────
function _cfreqItemPickerInput(el) {
  const ii=el.dataset.iidx,li=el.dataset.lidx,newC=el.value,uid=ii+'_'+li;
  _cfreqSyncItemUI(uid,newC); _cfreqItemSetChange(ii,li,newC);
}
function _cfreqItemHexInput(el) {
  const raw=el.value.trim(); if(!/^#[0-9a-fA-F]{6}$/.test(raw))return;
  const uid=el.dataset.iidx+'_'+el.dataset.lidx;
  const s=document.getElementById('cfswt_i'+uid),p=document.getElementById('cfpick_i'+uid);
  if(s)s.style.background=raw; if(p)p.value=raw;
}
function _cfreqItemHexCommit(el) {
  const raw=el.value.trim(),ii=el.dataset.iidx,li=el.dataset.lidx,uid=ii+'_'+li;
  if(!/^#[0-9a-fA-F]{6}$/.test(raw)){el.value=_cfreqItemChanges[ii+':'+li]||el.dataset.orig;return;}
  _cfreqSyncItemUI(uid,raw); _cfreqItemSetChange(ii,li,raw);
}
function _cfreqSyncItemUI(uid,hex){
  const p=document.getElementById('cfpick_i'+uid),h=document.getElementById('cfhex_i'+uid),s=document.getElementById('cfswt_i'+uid);
  if(p)p.value=hex; if(h)h.value=hex; if(s)s.style.background=hex;
}

// ── Item: Link-Toggle ─────────────────────────────────────
function _cfreqItemLinkToggle(btn, type) {
  const ii=btn.dataset.iidx, li=btn.dataset.lidx, key=ii+':'+li;
  if (type==='ex'){
    if(_cfreqLinkedItems.has(key)){_cfreqLinkedItems.delete(key);}
    else{_cfreqLinkedItemsShift.delete(key);_cfreqLinkedItems.add(key);}
  } else {
    if(_cfreqLinkedItemsShift.has(key)){_cfreqLinkedItemsShift.delete(key);}
    else{_cfreqLinkedItems.delete(key);_cfreqLinkedItemsShift.add(key);}
  }
  _cfreqUpdateRowClass(btn.closest('.cfreq-icolor-row'), _cfreqLinkedItems.has(key), _cfreqLinkedItemsShift.has(key));
}

// ── Item: Change + Propagation ────────────────────────────
function _cfreqItemCurrentColor(ii, li) {
  const key=String(ii)+':'+String(li);
  if(_cfreqItemChanges[key]) return _cfreqItemChanges[key];
  const item=(_cfreqSrcItems||[])[parseInt(ii)]; if(!item) return '#808080';
  const cols=Array.isArray(item.colors)?item.colors:(item.colors?[item.colors]:[]);
  return (cols[parseInt(li)]||'#808080').toLowerCase();
}

function _cfreqItemSetChange(iidx, lidx, newHex) {
  const key=String(iidx)+':'+String(lidx);
  if (_cfreqLinkedItems.has(key)) {
    // 1:1 exakt
    _cfreqLinkedItems.forEach(lk=>{
      _cfreqItemChanges[lk]=newHex;
      const [li,ll]=lk.split(':'); _cfreqSyncItemUI(li+'_'+ll,newHex);
    });
  } else if (_cfreqLinkedItemsShift.has(key)) {
    // HSL verschieben
    const fromHex=_cfreqItemCurrentColor(iidx,lidx);
    _cfreqLinkedItemsShift.forEach(lk=>{
      const [li,ll]=lk.split(':');
      const cur=_cfreqItemCurrentColor(li,ll);
      const shifted=(lk===key)?newHex:_applyHslShift(cur,fromHex,newHex);
      _cfreqItemChanges[lk]=shifted; _cfreqSyncItemUI(li+'_'+ll,shifted);
    });
  } else {
    _cfreqItemChanges[key]=newHex;
  }
}

// ── Hilfsfunktionen ───────────────────────────────────────
function _cfreqUpdateRowClass(row, isEx, isSh) {
  if (!row) return;
  const exBtn=row.querySelector('[data-type="ex"]'), shBtn=row.querySelector('[data-type="sh"]');
  if(exBtn)exBtn.classList.toggle('active',isEx);
  if(shBtn)shBtn.classList.toggle('active',isSh);
  row.classList.toggle('cfreq-linked',   isEx && !isSh);
  row.classList.toggle('cfreq-linked-sh', isSh);
}

// ── Apply ─────────────────────────────────────────────────
function _cfreqApplyChanges(items, globalCh, itemCh) {
  (items||[]).forEach((item,iidx)=>{
    if(!item.colors)return;
    if(Array.isArray(item.colors)){
      item.colors=item.colors.map((c,lidx)=>{
        const ik=iidx+':'+lidx;
        if(itemCh&&itemCh[ik])return itemCh[ik];
        if(!c||c==='Default')return c;
        return globalCh[c.toLowerCase()]??c;
      });
    } else if(typeof item.colors==='string'){
      const ik=iidx+':0';
      if(itemCh&&itemCh[ik])item.colors=itemCh[ik];
      else if(item.colors!=='Default')item.colors=globalCh[item.colors.toLowerCase()]??item.colors;
    }
  });
}
function _cfreqHasChanges(){return Object.keys(_cfreqChanges).length>0||Object.keys(_cfreqItemChanges).length>0;}

// ── Testen ────────────────────────────────────────────────
// Nur Farb-Patches senden (kein Strip/InventoryWear) → kein Rate-Limit
function _cfreqTest() {
  if(!_cfreqHasChanges()){showStatus('⚠️ Keine Farbänderungen vorhanden','info');return;}
  if(!_connected){showStatus('❌ Nicht verbunden mit BC','error');return;}

  // Quell-Items ermitteln (Profil-Kopie oder aktuelles Outfit)
  let srcItems;
  if(_cfreqCtxType==='profile'&&_cfreqCtxKey){
    const p=PROFILES[_cfreqCtxKey];
    if(!p){showStatus('❌ Profil nicht gefunden','error');return;}
    srcItems=JSON.parse(JSON.stringify(p.items));
  } else {
    srcItems=OUTFIT.map(it=>({group:it.group,colors:Array.isArray(it.colors)?[...it.colors]:it.colors}));
  }

  // Farbänderungen auf Kopie anwenden
  _cfreqApplyChanges(srcItems,_cfreqChanges,_cfreqItemChanges);

  // Nur geänderte Items als Color-Patch-Code generieren
  const origItems=_cfreqCtxType==='profile'&&_cfreqCtxKey
    ? PROFILES[_cfreqCtxKey].items
    : OUTFIT;

  const patches=[];
  srcItems.forEach((item,i)=>{
    const orig=origItems[i];
    if(!orig)return;
    if(JSON.stringify(item.colors)!==JSON.stringify(orig.colors)){
      patches.push({group:item.group,colors:item.colors});
    }
  });

  if(!patches.length){showStatus('⚠️ Keine Farbänderungen erkannt','info');return;}

  // Leichtgewichtiger BC-Code: nur Color-Property patchen, kein InventoryWear
  const isOther=_outfitTargetNum!==null;
  let code='(function(){\n';
  if(isOther&&_outfitTargetNum){
    code+='var T=ChatRoomCharacter.find(function(c){return c.MemberNumber==='+_outfitTargetNum+';});\n';
    code+='if(!T){console.error("❌ Spieler #'+_outfitTargetNum+' nicht im Raum!");return;}\n';
  } else {
    code+='var T=Player;\n';
  }
  patches.forEach(function(p){
    code+='(function(){var _it=InventoryGet(T,'+JSON.stringify(p.group)+');'
        +'if(_it)_it.Color='+JSON.stringify(p.colors)+';})();\n';
  });
  code+='CharacterRefresh(T,false,false);\n';
  if(isOther&&_outfitTargetNum){
    code+='setTimeout(function(){ChatRoomCharacterUpdate(T);console.log("✅ Farb-Test ('+patches.length+' Items)");},1500);\n';
  } else {
    code+='setTimeout(function(){ServerPlayerAppearanceSync();setTimeout(function(){ChatRoomCharacterUpdate(T);console.log("✅ Farb-Test ('+patches.length+' Items)");},600);},1500);\n';
  }
  code+='})();';

  bcSend({type:'EXEC',code});
  showStatus('▶ Farb-Test: '+patches.length+' Item(s) aktualisiert','success');
}

// ── Speichern ─────────────────────────────────────────────
function _cfreqSave() {
  if(!_cfreqHasChanges()){showStatus('⚠️ Keine Farbänderungen vorhanden','info');return;}
  const n=Object.keys(_cfreqChanges).length+Object.keys(_cfreqItemChanges).length;
  if(_cfreqCtxType==='profile'&&_cfreqCtxKey){
    const p=PROFILES[_cfreqCtxKey];if(!p)return;
    _cfreqApplyChanges(p.items,_cfreqChanges,_cfreqItemChanges); _saveProfiles();
    showStatus('✅ '+n+' Änderung(en) in "'+_cfreqCtxKey+'" gespeichert','success');
    _cfreqChanges={};_cfreqItemChanges={};
    const panel=document.getElementById('pmodColorFreqPanel')||document.getElementById('outfitColorFreqPanel');
    if(panel)panel.innerHTML=_renderColorFreqHtml(_getColorFreq(p.items),_cfreqCtxType,_cfreqCtxKey);
  } else {
    _cfreqApplyChanges(OUTFIT,_cfreqChanges,_cfreqItemChanges); _autoOutfitCode();
    showStatus('✅ '+n+' Änderung(en) im Outfit gespeichert','success');
    _cfreqChanges={};_cfreqItemChanges={};
    const panel=document.getElementById('outfitColorFreqPanel');
    if(panel)panel.innerHTML=_renderColorFreqHtml(_getColorFreq(OUTFIT),'outfit','');
  }
}

// ── Als Kopie speichern ───────────────────────────────────
function _cfreqSaveCopy() {
  const rawName=document.getElementById('cfreqCopyName')?.value?.trim();
  if(!rawName){showStatus('❌ Bitte Namen eingeben','error');return;}
  if(PROFILES[rawName]&&!confirm('Profil "'+rawName+'" existiert bereits. Überschreiben?'))return;
  let srcItems;
  if(_cfreqCtxType==='profile'&&_cfreqCtxKey){
    srcItems=JSON.parse(JSON.stringify(PROFILES[_cfreqCtxKey]?.items||[]));
  } else {
    const SK=['group','asset','colors','tr','trStr','typeStr','tightCode','lock','lockParams','isOther','memberNum','label'];
    srcItems=JSON.parse(JSON.stringify(OUTFIT.map(item=>{const o={};SK.forEach(k=>{if(item[k]!==undefined)o[k]=item[k];});return o;})));
  }
  _cfreqApplyChanges(srcItems,_cfreqChanges,_cfreqItemChanges);
  const n=Object.keys(_cfreqChanges).length+Object.keys(_cfreqItemChanges).length;
  PROFILES[rawName]={name:rawName,date:new Date().toLocaleDateString('de-DE'),items:srcItems};
  _saveProfiles();if(_activeTab==='outfit')renderProfileList();   // Farbeditor ist auch aus dem Item Manager erreichbar
  showStatus('✅ Kopie "'+rawName+'" mit '+n+' Farbänderung(en) gespeichert','success');
}

// ── Outfit-Tab: Panel-Toggle ──────────────────────────────
let _outfitColorFreqOpen = false;
function toggleOutfitColorFreq() {
  _outfitColorFreqOpen=!_outfitColorFreqOpen;
  const panel=document.getElementById('outfitColorFreqPanel'),btn=document.getElementById('outfitColorFreqBtn');
  if(!panel)return;
  if(_outfitColorFreqOpen){
    panel.innerHTML=_renderColorFreqHtml(_getColorFreq(OUTFIT),'outfit','');
    panel.style.display=''; if(btn)btn.textContent='🎨 Farben ▲';
  } else {panel.style.display='none';if(btn)btn.textContent='🎨 Farben';}
}
function refreshOutfitColorFreq(){
  const panel=document.getElementById('outfitColorFreqPanel');
  if(!panel||!_outfitColorFreqOpen)return;
  panel.innerHTML=_renderColorFreqHtml(_getColorFreq(OUTFIT),'outfit','');
}

// ── Profil-Modal: Panel-Toggle ────────────────────────────
let _pmodColorFreqOpen = false;
function _pmodToggleColorFreq(){
  _pmodColorFreqOpen=!_pmodColorFreqOpen; _refreshPmodColorFreq();
  const btn=document.getElementById('pmodColorFreqBtn');
  if(btn)btn.textContent=_pmodColorFreqOpen?'🎨 Farben ▲':'🎨 Farben';
}
function _refreshPmodColorFreq(){
  const panel=document.getElementById('pmodColorFreqPanel');if(!panel)return;
  if(!_pmodColorFreqOpen||!_profileModalName){panel.style.display='none';return;}
  const p=PROFILES[_profileModalName];
  panel.innerHTML=_renderColorFreqHtml(_getColorFreq(p?.items||[]),'profile',_profileModalName);
  panel.style.display='';
}
function _showCardColorFreq(slot){
  const name=_profileNameMap[slot];if(!name)return;
  _pmodColorFreqOpen=true; openProfileModal(slot,null);
  setTimeout(()=>{_refreshPmodColorFreq();const btn=document.getElementById('pmodColorFreqBtn');if(btn)btn.textContent='🎨 Farben ▲';},60);
}

// ── Export / Import ──────────────────────────────────────────────────────

// Alle Profile exportieren
function profilesExportAll() {
  const count = Object.keys(PROFILES).length;
  if (!count) { showStatus('❌ Keine Profile zum Exportieren', 'error'); return; }
  const payload = {
    _meta: { exportedAt: new Date().toISOString(), version: 1, count },
    profiles: PROFILES,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'BC_Profile_' + new Date().toISOString().slice(0, 10) + '.json';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(a.href);
  showStatus('✅ ' + count + ' Profile exportiert', 'success');
}

// Einzelnes Profil exportieren (per Index aus _profileKeys)
function profileExportSingle(idx) {
  const el = document.getElementById('profileListEl');
  const keys = el._profileKeys;
  if (!keys || !keys[idx]) return;
  const name = keys[idx];
  const profile = PROFILES[name];
  if (!profile) return;
  const payload = {
    _meta: { exportedAt: new Date().toISOString(), version: 1, count: 1 },
    profiles: { [name]: profile },
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  // Sanitize filename
  const safeName = name.replace(/[^a-zA-Z0-9_\- ]/g, '_').trim().slice(0, 60);
  a.download = 'Profil_' + safeName + '.json';
  a.click();
  URL.revokeObjectURL(a.href);
  showStatus('✅ Profil "' + name + '" exportiert', 'success');
}

// Profile importieren (mit Duplikat-Behandlung)
function profilesImport() {
  const inp = document.createElement('input');
  inp.type = 'file';
  inp.accept = '.json';
  inp.onchange = e => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => {
      try {
        const data = JSON.parse(ev.target.result);
        // Support both {profiles:{...}} format and raw {name:{items:[...]}} format
        const incoming = data.profiles ?? data;
        if (typeof incoming !== 'object' || !Object.keys(incoming).length) {
          showStatus('❌ Keine Profile in der Datei gefunden', 'error');
          return;
        }
        let added = 0, skipped = 0, overwritten = 0;
        for (const [name, profile] of Object.entries(incoming)) {
          if (!profile?.items) continue;
          if (PROFILES[name]) {
            // Eindeutigen Namen vergeben statt leise überschreiben
            const unique = _uniqueProfileName(name);
            PROFILES[unique] = { ...profile, name: unique };
            overwritten++;
          } else {
            PROFILES[name] = profile;
            added++;
          }
        }
        _saveProfiles();
        if (_activeTab === 'outfit') renderProfileList();   // der Import-Knopf sitzt in den Einstellungen: aus jedem Tab erreichbar
        const msg = [
          added    ? added + ' neu'           : '',
          overwritten ? overwritten + ' umbenannt' : '',
          skipped  ? skipped + ' übersprungen'  : '',
        ].filter(Boolean).join(', ');
        showStatus('✅ Import: ' + msg, 'success');
      } catch(err) {
        showStatus('❌ Import fehlgeschlagen: ' + err.message, 'error');
      }
    };
    reader.readAsText(file);
  };
  inp.click();
}

function loadProfileByIdx(idx) {
  const el = document.getElementById('profileListEl');
  const keys = el._profileKeys;
  if (!keys || !keys[idx]) return;
  loadProfile(keys[idx]);
}

function deleteProfileByIdx(idx) {
  const el = document.getElementById('profileListEl');
  const keys = el._profileKeys;
  if (!keys || !keys[idx]) return;
  deleteProfile(keys[idx]);
}

// Init profile button visibility
(function() {
  // FIX: was 'BC_CACHE_v11' (wrong version) and also duplicated the same key in fallback
  const s = localStorage.getItem('BC_CACHE_v12');
  if (s) {
    try {
      const data = JSON.parse(s);
      const items = Object.values(data).reduce((n,g)=>n+Object.keys(g).length,0);
      if (items > 0) {
      }
    } catch {}
  }
})();


// ══════════════════════════════════════════════════════
//  TABS
// ══════════════════════════════════════════════════════
let _activeTab = 'items';
// Obertab-Gruppen: welche Untertabs gehören zu welchem Obertab
const TAB_GROUPS = {
  items: ['items','outfit','curse','outfit-scan','lscg-wheel','outfit-import','locks'],
  bots:  ['bot','shop','rank','money','itemdefs','inventar','log','spieler','variablen','scan'],
};
let _activeGroup = 'items';
function _tabGroupOf(tab){
  for (const g in TAB_GROUPS) if (TAB_GROUPS[g].includes(tab)) return g;
  return 'items';
}
function _applyGroupUI(group){
  _activeGroup = group;
  // Obertab-Buttons markieren
  ['items','bots'].forEach(g => document.getElementById('ot-'+g+'-btn')?.classList.toggle('active', g===group));
  // Untertab-Buttons der jeweiligen Gruppe ein-/ausblenden
  for (const g in TAB_GROUPS) {
    TAB_GROUPS[g].forEach(t => { const b=document.getElementById('tab-'+t+'-btn'); if (b) b.style.display = (g===group)?'':'none'; });
  }
}
function switchGroup(group){
  if (!TAB_GROUPS[group]) return;
  _applyGroupUI(group);
  // Wenn der aktuelle Tab nicht zur Gruppe gehört → ersten Tab der Gruppe öffnen
  if (!TAB_GROUPS[group].includes(_activeTab)) switchTab(TAB_GROUPS[group][0]);
}

function switchTab(tab) {
  const prev = _activeTab;   // der Tab, der gerade verlassen wird (unten: sein DOM freigeben)
  _activeTab = tab;
  // Sichtbarkeits-Schleife nur, wenn sich der Obertab wirklich ändert (verhindert Lag bei Tab-Wechsel innerhalb einer Gruppe)
  const _grp = _tabGroupOf(tab);
  if (_grp !== _activeGroup) _applyGroupUI(_grp);
  ['items','outfit','curse','bot','log','money','events','rank','shop','outfit-import','outfit-scan','lscg-wheel','locks','spieler','variablen','itemdefs','inventar','scan'].forEach(t => {
    document.getElementById('tab-'+t)?.classList.toggle('active', t===tab);
    document.getElementById('tab-'+t+'-btn')?.classList.toggle('active', t===tab);
  });
  // Den verlassenen Tab entlasten: seine langen Listen aus dem DOM nehmen (die Daten bleiben unberührt, beim Zurückkommen zeichnet der Render neu)
  if (prev && prev !== tab) _tabDomFreigeben(prev);
  // Schwere Render-Funktionen erst nach dem Paint ausführen → Tab schaltet sofort um, kein Lag beim Klick
  // (Wache: wurde der Tab bis dahin schon wieder verlassen, würde der Render den eben geleerten Tab im Hintergrund neu aufbauen)
  if (tab === 'outfit')        { setTimeout(()=>{ if (_activeTab !== 'outfit') return; renderOutfitList(); renderOutfitMemberChips(); renderProfileList(); _autoOutfitCode(); }, 0); }
  if (tab === 'curse')         { setTimeout(()=>{ if (_activeTab !== 'curse') return; renderCurseTab(); _updateCurseDefaultOutfitBtn(); }, 0); }
  if (tab === 'bot')           { renderBotTab(); }
  if (tab === 'log')           { renderLogTab(); }
  if (tab === 'money')         { renderMoneyTab(); }
  if (tab === 'rank')          { renderRankTab(); }
  if (tab === 'shop')          { renderShopTab(); }
  if (tab === 'itemdefs')      { if (typeof renderItemDefsTab === 'function') renderItemDefsTab(); }
  if (tab === 'inventar')      { if (typeof renderInventarTab === 'function') renderInventarTab(); }
  if (tab === 'scan')          { if (typeof renderScanTab === 'function') renderScanTab(); }
  if (tab === 'outfit-import') { renderOutfitImportTab(); }
  // Start-Schlossfilter: osSetLockFilter entpackt die Codes in Häppchen und zeichnet danach selbst
  if (tab === 'outfit-scan')   { if (!_sfOsErstmals()) renderOutfitScanTab(); }
  if (tab === 'lscg-wheel')   { if (_mbsWheelData.length) _renderMbsWheelTab(); scanWheelOutfits(); }
  if (tab === 'locks')         { renderLocksTab(); _startLocksTimer(); }
  if (tab !== 'locks')         { _stopLocksTimer(); }
  if (tab === 'spieler')       { if (typeof renderSpielerTab==='function') renderSpielerTab(); if (typeof _spielerRefreshRequest==='function') _spielerRefreshRequest(); if (typeof _startSpielerTimer==='function') _startSpielerTimer(); }
  if (tab !== 'spieler')       { if (typeof _stopSpielerTimer==='function') _stopSpielerTimer(); }
  if (tab === 'variablen')     { if (typeof renderVariablenTab==='function') renderVariablenTab(); if (typeof _spielerRefreshRequest==='function') _spielerRefreshRequest(); if (typeof _startVariablenTimer==='function') _startVariablenTimer(); }
  if (tab !== 'variablen')     { if (typeof _stopVariablenTimer==='function') _stopVariablenTimer(); }

}
// Beim Verlassen eines Tabs den DOM seiner langen Listen freigeben (besuchte Tabs behielten sonst ihre 100.000+ Knoten).
// Gezeichnet wird nur um; PROFILES, LSCG_DB, CURSE_DB, _mbsWheelData und alle Bilder bleiben unberührt. Die Freigabe-Funktionen
// liegen bei ihren Tabs und werden erst beim Aufruf nachgeschlagen (fehlt eine, wird der Tab übersprungen). Ein Fehler darin
// darf den Tab-Wechsel nie blockieren.
function _tabDomFreigeben(tab) {
  try {
    switch (tab) {
      case 'curse':       if (typeof _curseDomFreigeben === 'function') _curseDomFreigeben(); break;
      case 'outfit':      if (typeof _profilDomFreigeben === 'function') _profilDomFreigeben(); break;
      case 'outfit-scan': if (typeof _osDomFreigeben === 'function') _osDomFreigeben(); break;
      case 'lscg-wheel':  if (typeof _mbsDomFreigeben === 'function') _mbsDomFreigeben(); break;
    }
  } catch (e) { console.warn('[Tab] DOM freigeben:', tab, e); }
}
// Initiale Obertab-Sichtbarkeit: nur Items-Gruppe zeigen
try { if (document.readyState!=='loading') _applyGroupUI('items'); else document.addEventListener('DOMContentLoaded', ()=>_applyGroupUI('items')); } catch(e){}

// ════════════════════ JSON IMPORT (Bot-Trigger / Shop / Rang) ════════════════════
let _jsonImportTarget = null;
const _JSON_IMPORT_HINTS = {
  bot:  'Einzelner Trigger oder Array von Triggern. Wird zum aktuell gewählten Bot HINZUGEFÜGT. Item/Curse/Outfit-Aktionen brauchen keine Config – die stellst du danach im Tool ein.',
  shop: 'Einzelner Artikel oder Array. Wird zusammengeführt – bei gleichem Namen/ID wird pro Eintrag gefragt, ob überschrieben wird.',
  rank: 'Einzelner Rang oder Array. Wird zusammengeführt – bei gleichem Namen/ID wird pro Eintrag gefragt, ob überschrieben wird.'
};
const _JSON_IMPORT_TITLES = { bot:'📥 Trigger-JSON importieren', shop:'📥 Shop-JSON importieren', rank:'📥 Rang-JSON importieren' };
function jsonImportOpen(target){
  _jsonImportTarget = target;
  if (target === 'bot' && typeof _selBot === 'function' && !_selBot()) { showStatus('❌ Erst einen Bot auswählen','error'); return; }
  const t=document.getElementById('json-import-title'); if(t) t.textContent=_JSON_IMPORT_TITLES[target]||'📥 JSON Import';
  const h=document.getElementById('json-import-hint'); if(h) h.textContent=_JSON_IMPORT_HINTS[target]||'';
  const ta=document.getElementById('json-import-text'); if(ta) ta.value='';
  const er=document.getElementById('json-import-err'); if(er){ er.style.display='none'; er.textContent=''; }
  const ov=document.getElementById('json-import-overlay'); if(ov) ov.style.display='flex';
}
function jsonImportClose(){ const ov=document.getElementById('json-import-overlay'); if(ov) ov.style.display='none'; }
function jsonImportFile(){
  const inp=document.createElement('input'); inp.type='file'; inp.accept='.json,application/json';
  inp.onchange=e=>{ const r=new FileReader(); r.onload=ev=>{ const ta=document.getElementById('json-import-text'); if(ta) ta.value=ev.target.result; }; r.readAsText(e.target.files[0]); };
  inp.click();
}
function jsonImportRun(){
  const ta=document.getElementById('json-import-text'); const er=document.getElementById('json-import-err');
  let data;
  try { data=JSON.parse(((ta&&ta.value)||'').trim()); }
  catch(ex){ if(er){ er.style.display=''; er.textContent='❌ Ungültiges JSON: '+ex.message; } return; }
  try {
    if(_jsonImportTarget==='bot')       _importTriggersJSON(data);
    else if(_jsonImportTarget==='shop') _importShopJSON(data);
    else if(_jsonImportTarget==='rank') _importRankJSON(data);
    jsonImportClose();
  } catch(ex){ if(er){ er.style.display=''; er.textContent='❌ '+ex.message; } }
}

// ── addToOutfit: auto-switch tab + auto-generate code after adding ──

// ══════════════════════════════════════════════════════
//  OUTFIT AUTO-CODE
// ══════════════════════════════════════════════════════
function _autoOutfitCode() {
  if (!OUTFIT.length) {
    document.getElementById('outfitCode').value = '';
    document.getElementById('outfitAutoStatus').textContent = '– kein Outfit –';
    return;
  }
  generateOutfitCode();
  document.getElementById('outfitAutoStatus').textContent =
    OUTFIT.length + ' Items · ' + (_outfitTargetNum ? 'Spieler #'+_outfitTargetNum : 'Player');
}

// ══════════════════════════════════════════════════════
//  CURSE STATE
// ══════════════════════════════════════════════════════

// ── Intervall-Event Laufzeit-Status (Countdown im UI) ────────────────────
let _evIntervalStatus = {};
function _evIntervalStatusUpdate(evId, nextMs, lo, hi, cnt) {
  _evIntervalStatus[evId] = { nextFireAt: Date.now() + nextMs, lo, hi, cnt };
  if (_activeTab === 'bot') _renderIntervalCountdowns();
}
function _renderIntervalCountdowns() {
  Object.entries(_evIntervalStatus).forEach(([evId, s]) => {
    const el = document.getElementById('trig-countdown-' + evId);
    if (!el) return;
    const rem = Math.max(0, Math.ceil((s.nextFireAt - Date.now()) / 1000));
    el.textContent = '⏱ ' + rem + 's | 🔥 ' + s.cnt + '×';
  });
}
setInterval(() => {
  if (_activeTab === 'bot' && Object.keys(_evIntervalStatus).length) _renderIntervalCountdowns();
}, 1000);

// ── Change-Detection für Curse-Scan ──────────────────────────
function _showChangeBadge(added, updated) {
  const el = document.getElementById('csChangeBadge');
  if (!el) return;
  if (!added.length && !updated.length) { el.style.display = 'none'; return; }
  const parts = [];
  if (added.length)   parts.push(`<span class="change-added">+${added.length} neu</span>`);
  if (updated.length) parts.push(`<span class="change-updated">~${updated.length} geändert</span>`);
  el.innerHTML = '🔔 Änderungen: ' + parts.join(' · ');
  el.style.display = '';
  setTimeout(() => { el.style.display = 'none'; }, 15000);
}

let CURSE_DB    = {};   // key → entry (from CurseScanner.database)
// Seitenleisten-Zähler der Curse-Einträge: Object.keys(CURSE_DB) erzeugte alle 3 s ein Array mit 167.000 Schlüsseln. Jetzt wird ohne Array
// gezählt und höchstens alle 15 s (oder nach _updateCurseStats).
const _curseZaehlStand = { n: 0, ts: 0 };
function _curseZaehlen() { let n = 0; for (const k in CURSE_DB) n++; return n; }
function _curseAnzahlGedrosselt() {
  const jetzt = Date.now();
  if (jetzt - _curseZaehlStand.ts > 15000) { _curseZaehlStand.n = _curseZaehlen(); _curseZaehlStand.ts = jetzt; }
  return _curseZaehlStand.n;
}
let CURSE_LSCG  = {};   // key → entry (from CurseScanner.lscgTable)
let CURSE_CACHE_LSCG = {}; // from lscgCache

// ── Scan-Meta: Raum + Zeitpunkt pro Owner ────────────────────────────────────
// ownerNum (string) → { room: string, time: string }
// Wird bei jedem Scan für die aktuell im Raum anwesenden Personen aktualisiert.
let CURSE_SCAN_META = {};
idbGet('BC_CURSE_SCAN_META_v1').then(function(d) {
  // Gespeichertes fuellt nur Luecken – ein waehrend des Ladens eingetroffener
  // Scan ist aktueller und behaelt Vorrang.
  if (d && typeof d === 'object') CURSE_SCAN_META = Object.assign({}, d, CURSE_SCAN_META);
});
function _saveCurseScanMeta() { idbSet('BC_CURSE_SCAN_META_v1', CURSE_SCAN_META); }

// Comments: persisted in IndexedDB
let CURSE_COMMENTS = {};
function _saveCurseComments() { idbSet('BC_CURSE_COMMENTS_v1', CURSE_COMMENTS); }
// ── Outfit-Flags ─────────────────────────────────────────────
let CURSE_OUTFIT_FLAGS = {};  // dbKey → timestamp (wann Outfit-Tag gesetzt wurde)
let CURSE_APPLIED_TS  = {};  // dbKey → timestamp (wann Item zuletzt angewendet wurde)
function _saveCurseOutfitFlags() {
  // Outfit-Flags sofort separat speichern (schnell, kein Freeze)
  idbSet('BC_CURSE_OUTFIT_v1', CURSE_OUTFIT_FLAGS);
  // Vollständige CurseDB debounced speichern (27k Items, teuer)
  _debouncedSaveCurseDB();
}
// ── Gruppen-Overrides ────────────────────────────────────────
let CURSE_GRUPPE_OVERRIDES = {};  // dbKey → string (manuell gesetzter Gruppe-Name)
function _saveCurseGruppeOverrides() { idbSet('BC_CURSE_GRUPPE_v1', CURSE_GRUPPE_OVERRIDES); }
// Welche Gruppe ein Item hat: 1. von Hand gesetzt, 2. beim Scan erkannt, 3. aus dem Item-Cache des Tools nachgeschlagen
// (der Scan im Spiel konnte den Namen manchmal nicht auflösen – dann stand "UNBEKANNT" und man konnte das Item nicht anziehen).
let _assetGruppenIndex = null, _assetGruppenIndexQuelle = null, _assetGruppenIndexGruppen = -1;
function _assetGruppeAusCache(assetName) {
  if (!assetName) return null;
  const gruppen = Object.keys(CACHE);
  if (!gruppen.length) return null;
  if (!_assetGruppenIndex || _assetGruppenIndexQuelle !== CACHE || _assetGruppenIndexGruppen !== gruppen.length) {
    _assetGruppenIndex = new Map();
    for (const g of gruppen) for (const a of Object.keys(CACHE[g] || {})) if (!_assetGruppenIndex.has(a)) _assetGruppenIndex.set(a, g);
    _assetGruppenIndexQuelle = CACHE; _assetGruppenIndexGruppen = gruppen.length;
  }
  return _assetGruppenIndex.get(assetName) || null;
}
function _getEffectiveGruppe(entry, dbKey) {
  if (CURSE_GRUPPE_OVERRIDES[dbKey]) return CURSE_GRUPPE_OVERRIDES[dbKey];
  if (entry.Gruppe && entry.Gruppe !== 'UNBEKANNT') return entry.Gruppe;
  return _assetGruppeAusCache(entry.ItemName) || 'UNBEKANNT';
}
// ── Favoriten ────────────────────────────────────────────────
let CURSE_FAVOURITES = new Set();
function _saveCurseFavourites() { idbSet('BC_CURSE_FAV_v1', [...CURSE_FAVOURITES]); }
function toggleCurseFavourite(dbKey, cellEl) {
  const wasFav = CURSE_FAVOURITES.has(dbKey);
  if (wasFav) CURSE_FAVOURITES.delete(dbKey); else CURSE_FAVOURITES.add(dbKey);
  _saveCurseFavourites();
  if (cellEl) {
    const isFav = !wasFav;
    cellEl.innerHTML = '<button class="curse-fav-btn' + (isFav ? ' fav' : '') + '" style="pointer-events:none">⭐</button>';
    const row = cellEl.closest('.cg-row');
    if (row) row.classList.toggle('fav', isFav);
    // Fav-Zähler im Owner-Block aktualisieren
    const block = cellEl.closest('.curse-owner-block');
    if (block) {
      const badge = block.querySelector('.curse-owner-fav-badge');
      const cnt = block.querySelectorAll('.cg-row.fav').length;
      if (badge) {
        badge.textContent = '⭐ ' + cnt;
        badge.style.display = cnt > 0 ? '' : 'none';
      }
    }
  } else {
    renderCurseTab();
  }
}



// ── Scan ─────────────────────────────────────────────
// Delta-Protokoll: BC schickt nur die im Scan erfassten Einträge (Personen im Raum). Die volle Spiel-Datenbank wird NICHT mehr
// beim Verbinden geholt (und auch nicht mehr hineingeschoben) – bei großen Beständen standen Spiel und Tool dadurch viele Sekunden.
// Voll nur, wenn beim Start noch nichts gespeichert war (einmal entschieden – „Leeren“ löst das nicht aus), oder über ⋯ Mehr → „Alles aus dem Spiel holen“.
let _curseVollHolen = false;
let _curseDBLaedt = false;   // solange der eigene Bestand gelesen wird, wird nicht gescannt (sonst träfe das Ergebnis auf eine leere Liste)
function _curseDBIstLeer() { for (const k in CURSE_DB) return false; return true; }

function _sendCurseScanRequest(auto) {
  if (_curseDBLaedt) { setTimeout(() => _sendCurseScanRequest(auto), 500); return true; }
  return bcSend({ type: 'SCAN_CURSES', _auto: auto === true, full: _curseVollHolen }, auto === true);
}

function curseAllesHolen() {
  if (!_connected) { showStatus('❌ Nicht verbunden', 'error'); return; }
  _curseVollHolen = true;
  showStatus('⏳ Hole alle Einträge aus dem Spiel – das kann einige Sekunden hängen', 'info');
  curseScan();
}

function curseScan() {
  const statusEl = document.getElementById('csScanStatus');
  statusEl.textContent = '⏳ Scanne...';
  // Kein GET_CACHE mehr: Der Item-Cache (Asset-Array) ist statisch und für den
  // Curse-Scan irrelevant. buildBCCache() blockierte BC + Popup bei jedem Scan.
  _sendCurseScanRequest(false);
}

// ── Handle SCAN_RESULT ────────────────────────────────
// called from postMessage handler


/* Namen quer nachtragen: Der Curse-Scanner erfasst nur Leute, die Crafts
   besitzen – der LSCG-Scanner jeden im Raum. Wer ueber LSCG erfasst wurde,
   aber nie ein Craft hatte, blieb daher namenlos. Sieht der Curse-Scan so
   jemanden spaeter doch, wird der Name hier in den LSCG-Bestand uebernommen. */
function _lscgNameNachtragen(besitzer) {
  if (!besitzer || besitzer.Nummer == null || !besitzer.Name) return;
  const mk = String(besitzer.Nummer);
  const nm = String(besitzer.Name).trim();
  if (!nm || nm === mk || nm === '#' + mk) return;
  const e = (typeof LSCG_DB !== 'undefined') ? LSCG_DB[mk] : null;
  if (!e) return;
  if (e.name && e.name !== mk && e.name !== '#' + mk) return;
  e.name = nm;
  if (typeof _saveLscgDB === 'function') _saveLscgDB();
}

// Nach einem Scan wird die (große) Datenbank nur sofort geschrieben, wenn sich am INHALT etwas geändert hat. Hat BC nur die
// Uhrzeiten erneuert ("zuletzt gesehen/gescannt"), werden sie gesammelt: spätestens nach 5 Minuten oder wenn das Fenster verdeckt wird.
const CURSE_ZEITEN_MS = 5 * 60 * 1000;
let _curseZeitenTimer = null;
function _curseInhalt(o) {
  return JSON.stringify(o, (k, v) => (k === 'ZuletztGesehen' || k === 'ZuletztGescannt' || k === '_cachedAt') ? undefined : v);
}
function _curseZeitenVormerken() {
  if (_curseZeitenTimer === null) _curseZeitenTimer = setTimeout(() => { _curseZeitenTimer = null; _saveCurseDB(); }, CURSE_ZEITEN_MS);
}
try {
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && _curseZeitenTimer !== null) _saveCurseDB();
  });
} catch (e) {}

function _saveCurseDB() {
  if (_curseZeitenTimer !== null) { clearTimeout(_curseZeitenTimer); _curseZeitenTimer = null; }
  idbSet('BC_CURSE_DB_v1', {database:CURSE_DB,lscgTable:CURSE_LSCG,lscgCache:CURSE_CACHE_LSCG,favourites:[...CURSE_FAVOURITES],outfitFlags:CURSE_OUTFIT_FLAGS});
  if (typeof _autoSync === 'function') _autoSync();
}

let _curseDBFresh = false; // true once BC sends live data — prevents IDB startup overwrite

function _handleCurseData(data) {
  if (data.err) { showStatus('❌ Curse-Scan: ' + data.err, 'error'); return; }
  _curseDBFresh = true;

  const isDelta = !data.database && data.delta;
  const _now = Date.now();
  const _roomNums = data.roomMembers?.length
    ? new Set(data.roomMembers.map(String))
    : new Set(_lastRoomMembers.map(function(m) { return String(m.num); }));

  let _addedKeys = [];
  // Delta-Scan: hat sich etwas geändert, das in der Liste zu SEHEN ist? (nur Zeitstempel = nein → die Liste bleibt, wie sie ist)
  let _sichtbarGeaendert = false, _gruppeGeaendert = false, _cursedGeaendert = false, _seenOwnersListe = [];
  let _inhaltGeaendert = false;   // mehr als nur Uhrzeiten? → sofort speichern

  if (isDelta) {
    // ── Delta-Merge: nur geänderte Einträge ersetzen, Rest bleibt unberührt ──
    // (inkl. vorhandener ZuletztGescannt-Timestamps abwesender Besitzer)
    for (const k in data.delta) {
      const entry = data.delta[k];
      const alt = CURSE_DB[k];
      if (!alt) _addedKeys.push(k);
      if (entry.IstCursed) {
        const ownerNum = String(entry.Besitzer?.Nummer ?? '');
        if (_roomNums.has(ownerNum)) entry.ZuletztGescannt = _now;
        else if (alt?.ZuletztGescannt) entry.ZuletztGescannt = alt.ZuletztGescannt;
      }
      CURSE_DB[k] = entry;
      if (!_inhaltGeaendert && (!alt || _curseInhalt(alt) !== _curseInhalt(entry))) _inhaltGeaendert = true;
      if (!alt || _curseSicht(alt) !== _curseSicht(entry)) _sichtbarGeaendert = true;
      if (!alt || alt.Gruppe !== entry.Gruppe) _gruppeGeaendert = true;
      if (!alt || !!alt.IstCursed !== !!entry.IstCursed) _cursedGeaendert = true;
      _lscgNameNachtragen(entry.Besitzer);
    }
    // lscgTable/lscgCache sind klein – BC sendet sie weiterhin vollständig
    if (data.lscgTable) {
      if (!_inhaltGeaendert && _curseInhalt(CURSE_LSCG) !== _curseInhalt(data.lscgTable)) _inhaltGeaendert = true;
      CURSE_LSCG = data.lscgTable;
    }
    if (data.lscgCache) {
      const zusammen = Object.assign({}, CURSE_CACHE_LSCG, data.lscgCache);   // ergänzend: Gespeichertes bleibt
      if (!_inhaltGeaendert && _curseInhalt(CURSE_CACHE_LSCG) !== _curseInhalt(zusammen)) _inhaltGeaendert = true;
      CURSE_CACHE_LSCG = zusammen;
    }
  } else {
    // ── Full-Sync (erster Scan nach Connect/Reload) ──
    // Je Schluessel gewinnt die BC-Sicht (sie ist aktueller, etwa wenn ein Curse
    // entfernt wurde), aber Eintraege, die es nur lokal gibt, bleiben stehen.
    // Frueher wurde hier komplett ersetzt – kannte BC den ueber Monate
    // gewachsenen Bestand nicht, war er damit weg.
    // ZuletztGescannt-Timestamps aus dem alten CURSE_DB retten.
    const _prevTs = {};
    const _prevKeys = new Set(Object.keys(CURSE_DB));
    for (const k of _prevKeys) {
      const ts = CURSE_DB[k]?.ZuletztGescannt;
      if (ts) _prevTs[k] = ts;
    }

    CURSE_DB         = Object.assign({}, CURSE_DB, data.database ?? {});
    CURSE_LSCG       = data.lscgTable   ?? {};   // reine BC-Ableitung, wird nirgends gelesen
    CURSE_CACHE_LSCG = Object.assign({}, CURSE_CACHE_LSCG, data.lscgCache ?? {});
    _curseVollHolen = false;

    // Timestamps setzen: nur cursed Items, nur einmal über CURSE_DB iterieren (O(n))
    for (const k in CURSE_DB) {
      const entry = CURSE_DB[k];
      if (!entry.IstCursed) continue;
      const ownerNum = String(entry.Besitzer?.Nummer ?? '');
      if (_roomNums.has(ownerNum)) {
        entry.ZuletztGescannt = _now;
      } else if (_prevTs[k]) {
        entry.ZuletztGescannt = _prevTs[k];
      }
    }
    _addedKeys = Object.keys(CURSE_DB).filter(k => !_prevKeys.has(k));
  }

  // Scan-Meta: Raum + Zeitpunkt für aktuellen Raum speichern.
  // Bei Delta reicht der Durchlauf über die geänderten Einträge (Besitzer im Raum).
  if (_roomNums.size > 0 && data.room) {
    const _scanRoom = data.room;
    const _scanTime = new Date().toLocaleString('de-DE', { day:'2-digit', month:'2-digit', hour:'2-digit', minute:'2-digit' });
    const _seenOwners = new Set();
    const _metaSrc = isDelta ? data.delta : CURSE_DB;
    for (const k in _metaSrc) {
      const on = String(_metaSrc[k].Besitzer?.Nummer ?? '');
      if (on && _roomNums.has(on)) _seenOwners.add(on);
    }
    _seenOwners.forEach(function(on) { CURSE_SCAN_META[on] = { room: _scanRoom, time: _scanTime }; });
    _seenOwnersListe = [..._seenOwners];
    if (_seenOwners.size > 0) _saveCurseScanMeta();
  }

  // Früher baute schon ein Delta mit 3 Einträgen Statistik, Slot-Liste und die GANZE Liste neu (bei 167.000 Einträgen 0,7 s und ein DOM aus
  // 170.000 Knoten bei jedem Join/Scan). Jetzt nur, was sich wirklich geändert hat; sonst werden nur Raum/Zeit im Besitzer-Kopf nachgezogen.
  if (!isDelta || _addedKeys.length || _cursedGeaendert) _updateCurseStats(); else _updateCurseStats(true);
  if (!isDelta || _addedKeys.length || _gruppeGeaendert) _populateSlotFilter();
  if (_activeTab === 'curse') {
    if (!isDelta) renderCurseTab();
    else {
      // Die Suche schaut auch auf den Raumnamen (CURSE_SCAN_META), und die "Neu"-Markierungen laufen mit der Zeit ab (5 min / 1 h):
      // dann trotz unveränderter Einträge höchstens einmal pro Minute neu zeichnen. Die gezeigte Länge bleibt (_curseBehalten).
      const suche = (document.getElementById('curseSearch')?.value || '').trim();
      const raumSucheBetroffen = !!suche && _seenOwnersListe.length > 0;
      const zeitAbgelaufen = Date.now() - _curseLetzterRender > 60000;
      if (_sichtbarGeaendert || _addedKeys.length || raumSucheBetroffen || zeitAbgelaufen) { _curseBehalten = true; _debouncedRenderCurseTab(); }
      else _curseMetaAktualisieren(_seenOwnersListe);
    }
  }

  const total  = _curseZaehlen();
  const isAuto = data._auto === true;

  // Change-Detection: BC sendet neuDB/aktualisiert direkt mit → kein teurer JSON.stringify-Vergleich
  const addedCount   = data.neuDB       ?? 0;
  const updatedCount = data.aktualisiert ?? 0;
  const _finalAdded   = addedCount   || _addedKeys.length;
  const _finalUpdated = updatedCount || 0;

  let statusText = '✅ ' + total + ' Crafts';
  if (_finalAdded || _finalUpdated) {
    statusText += ' | +' + _finalAdded + ' neu, ' + _finalUpdated + ' geändert';
    if (_addedKeys.length) _showChangeBadge(_addedKeys, []);
    else if (addedCount)   _showChangeBadge([], []);
  } else if (!isAuto) {
    statusText += ' | keine Änderungen';
  }
  document.getElementById('csScanStatus').textContent = isAuto
    ? '🔄 ' + new Date().toLocaleTimeString() + ' — ' + total + ' Crafts'
    : statusText;
  if (!isAuto || _finalAdded || _finalUpdated) {
    showStatus(statusText, _finalAdded + _finalUpdated > 0 ? 'success' : 'info');
  }
  // Die ganze Datenbank zu schreiben kostet bei großen Beständen spürbar Zeit: sofort (entprellt) nur beim ersten Scan nach dem
  // Verbinden und bei geändertem Inhalt, reine Uhrzeiten später.
  if (!isDelta || _inhaltGeaendert) _debouncedSaveCurseDB();
  else if (Object.keys(data.delta).length) _curseZeitenVormerken();
}


// ── CURSE FILTER STATE ───────────────────────────────
// Multi-select; mutual exclusion: outfit ↔ {neu, no-outfit}, hat-profil ↔ kein-profil
const _curseActiveFilters = new Set();  // 'neu' | 'cursed' | 'fav' | 'outfit' | 'no-outfit' | 'hat-profil' | 'kein-profil'
let _pendingExport = false;
let _curseEntryMap = {};    // rowId → dbKey, for safe onclick
let _curseOwnerData = {};   // ownerNum → { name, num, items[] } — für Lazy Row Rendering
const _curseOffenMerk = new Set();   // gemerkte aufgeklappte Besitzer-Blöcke (ids): beim Verlassen des Tabs und alle, die gerade nicht gezeichnet sind
let _curseLetzterRender = 0;         // Zeitpunkt des letzten Zeichnens (die "Neu"-Markierungen sind zeitabhängig: 5 min / 1 h)
let _curseBehalten = false;          // true: das nächste Zeichnen hält die bisher gezeigte Länge (Scan – die Scrollposition bleibt); false: von vorn (Filter/Suche)
const CURSE_MAX_VORAB = 1500;        // so viele Besitzer-Blöcke höchstens vorab; aufgeklappte dahinter öffnen sich, sobald ihre Portion kommt

function toggleCacheFilter() {
  const el = document.getElementById('fc-cache');
  if (el) el.classList.toggle('on');
  renderCurseTab();
}

function toggleCurseFilterPanel(e) {
  e.stopPropagation();
  const panel = document.getElementById('cfpPanel');
  const btn   = document.getElementById('cfpBtn');
  if (!panel) return;
  const isOpen = panel.classList.toggle('open');
  if (btn) btn.classList.toggle('active', isOpen);
  if (isOpen) {
    // close on outside click
    const close = (ev) => {
      if (!document.getElementById('cfpWrap')?.contains(ev.target)) {
        panel.classList.remove('open');
        if (btn) btn.classList.remove('active');
        document.removeEventListener('click', close);
      }
    };
    setTimeout(() => document.addEventListener('click', close), 0);
  }
}

// Gibt zurueck welcher Neu-Typ zutrifft:
//   'normal'  → nicht-gecurstes Item ohne Outfit-Tag: nie angewendet ODER angewendet vor <5min
//   'cursed'  → gecurstes Item ohne Outfit-Tag: in letzter Stunde gescannt
//   false     → kein Badge
// Von Hand abgehakte Einträge („Neu entfernen“): für nicht gecurste Items, die sonst bis zum Anziehen „Neu“ blieben
const CURSE_NEU_WEG_KEY = 'BC_CURSE_NEU_WEG_v1';
const CURSE_NEU_WEG = new Set();
function _curseNeuKey(entry) { return (entry.Besitzer?.Nummer ?? '') + ':' + entry.ItemName + ':' + entry.CraftName; }
function _getNeuType(entry) {
  const k   = _curseNeuKey(entry);
  const now = Date.now();
  if (entry.IstCursed) {
    // Curse-Neu: in letzter Stunde gescannt → Neu; egal ob Outfit-Tag gesetzt
    const fresh = entry.ZuletztGescannt && now - entry.ZuletztGescannt < 3600000;
    return fresh ? 'cursed' : false;
  }
  // Normal-Items: Outfit-Tag gesetzt → nie Neu
  if (CURSE_OUTFIT_FLAGS[k] || CURSE_NEU_WEG.has(k)) return false;
  // Normal-Neu: nie angewendet → immer Neu; angewendet → noch 5min sichtbar, dann weg
  const appliedAt = CURSE_APPLIED_TS[k];
  if (!appliedAt) return 'normal';
  return (now - appliedAt) < 300000 ? 'normal' : false;
}
// Compat-Wrapper fuer Filter-Logik
function _isNeu(entry) { return !!_getNeuType(entry); }

// Das „⋯ Mehr“-Menü schließt sich beim Klick daneben
try {
  document.addEventListener('click', (ev) => {
    const m = document.getElementById('curseMehr');
    if (m && m.open && !m.contains(ev.target)) m.open = false;
  });
} catch (e) {}

function toggleCurseFilter(key) {
  if (_curseActiveFilters.has(key)) {
    _curseActiveFilters.delete(key);
  } else {
    _curseActiveFilters.add(key);
    // Mutual exclusion: outfit ↔ {neu, no-outfit}
    if (key === 'outfit') {
      _curseActiveFilters.delete('neu');
      _curseActiveFilters.delete('no-outfit');
    } else if (key === 'neu' || key === 'no-outfit') {
      _curseActiveFilters.delete('outfit');
    }
    if (key === 'hat-profil') _curseActiveFilters.delete('kein-profil');
    if (key === 'kein-profil') _curseActiveFilters.delete('hat-profil');
  }
  _syncCurseFilterUI();
  renderCurseTab();
}

function _syncCurseFilterUI() {
  const hasOutfit   = _curseActiveFilters.has('outfit');
  const hasNeuOrNO  = _curseActiveFilters.has('neu') || _curseActiveFilters.has('no-outfit');

  ['neu','cursed','fav','outfit','no-outfit','hat-profil','kein-profil'].forEach(k => {
    const cb = document.getElementById('fcb-' + k);
    if (cb) cb.checked = _curseActiveFilters.has(k);
    // Grey out mutually exclusive options (not the checked ones)
    const row = document.getElementById('cfpl-' + k);
    if (row) {
      let disabled = false;
      if (k === 'outfit'   && hasNeuOrNO && !hasOutfit) disabled = true;
      if ((k === 'neu' || k === 'no-outfit') && hasOutfit) disabled = true;
      if (k === 'hat-profil'  && _curseActiveFilters.has('kein-profil')) disabled = true;
      if (k === 'kein-profil' && _curseActiveFilters.has('hat-profil'))  disabled = true;
      row.classList.toggle('cfp-disabled', disabled);
    }
  });

  // Badge count
  const total   = _curseActiveFilters.size;
  const countEl = document.getElementById('cfpCount');
  const btnEl   = document.getElementById('cfpBtn');
  if (countEl) { countEl.textContent = total; countEl.style.display = total > 0 ? '' : 'none'; }
  if (btnEl)   btnEl.classList.toggle('active', total > 0);
}

function _populateSlotFilter() {
  const sel = document.getElementById('slotFilter');
  if (!sel) return;
  // Start-Slot aus den Einstellungen: gilt genau einmal, sobald die Liste das erste Mal befüllt wird
  const current = sel.value || _sfSlotWunsch;
  _sfSlotWunsch = '';
  // Use effective gruppe (override wins) – ein einziger Durchlauf über die DB
  // (statt 2×): sammelt Slots + zählt UNBEKANNT in einem Pass (27k Einträge/Scan).
  const slotSet = new Set();
  let unknownCount = 0;
  for (const k in CURSE_DB) {
    const g = _getEffectiveGruppe(CURSE_DB[k], k);
    if (!g) continue;
    slotSet.add(g);
    if (g === 'UNBEKANNT') unknownCount++;
  }
  const slots = [...slotSet].sort((a, b) => {
    if (a === 'UNBEKANNT') return -1;  // UNBEKANNT zuerst
    if (b === 'UNBEKANNT') return 1;
    return a.localeCompare(b);
  });
  sel.innerHTML = '<option value="">Alle Slots</option>' +
    slots.map(s => {
      const label = s === 'UNBEKANNT' ? '⚠️ UNBEKANNT (' + unknownCount + ')' : s;
      return '<option value="' + s + '"' + (s === current ? ' selected' : '') + '>' + label + '</option>';
    }).join('');
}

function _updateCurseStats(nurKlein) {
  _curseZaehlStand.ts = 0;   // der Seitenleisten-Zähler zählt beim nächsten Takt neu
  document.getElementById('csStat-lscg').textContent   = Object.keys(CURSE_LSCG).length;
  document.getElementById('csStat-cache').textContent  = Object.keys(CURSE_CACHE_LSCG).length;
  if (nurKlein) return;   // Delta ohne neue/geänderte Crafts: Gesamt- und Cursed-Zahl bleiben, wie sie sind
  let n = 0, cursed = 0;
  for (const k in CURSE_DB) { n++; if (CURSE_DB[k]?.IstCursed) cursed++; }
  document.getElementById('csStat-total').textContent  = n;
  document.getElementById('csStat-cursed').textContent = cursed;
}

// Alles, was an einem Eintrag in der Liste zu sehen ist (für den Delta-Vergleich: nur Zeitstempel zählen nicht)
function _curseSicht(e) {
  const l = e.LSCG;
  return [e.CraftName, e.ItemName, e.Gruppe, e.IstCursed ? 1 : 0, e.IstLSCGCurse ? 1 : 0, e.Property, e.Private ? 1 : 0, e.Farbe, e.Description,
    e.LSCGAusCache ? 1 : 0, l ? [l.Name, l.OutfitKey, l.Speed, l.Enabled, l.Inexhaustable].join('~') : '', e.Besitzer && e.Besitzer.Name, _getNeuType(e)].join('|');
}

// Craft & Curse: DOM beim Verlassen des Tabs freigeben. Die DATEN bleiben unberührt; aufgeklappte Besitzer werden gemerkt und beim
// Zurückkommen wieder aufgeklappt, noch wartende Notizen vorher geschrieben. Aufgerufen von switchTab.
function _curseDomFreigeben() {
  _curseKommentareSichern();
  const body = document.getElementById('curseBody');
  if (!body) return;
  body.querySelectorAll('.curse-owner-block.open').forEach(b => _curseOffenMerk.add(b.id));
  _plAbbauen(body);
  body.querySelectorAll('.curse-owner-block').forEach(b => b.remove());
  _curseOwnerData = {};
  _curseEntryMap = {};
}

// Raum und Zeit im Kopf eines Besitzers ("📍Raum 🕐Zeit"); eigene Klasse, damit ein Scan sie nachziehen kann, ohne die Liste neu zu bauen
function _curseMetaHtml(num) {
  const meta = CURSE_SCAN_META[String(num)] ?? null;
  return meta
    ? '<span class="curse-owner-meta" style="font-size:.6875rem;color:var(--text3);white-space:nowrap;margin-left:4px" title="Zuletzt gescannt">'
      + '📍' + (meta.room ? escHtml(meta.room) : '?') + ' &nbsp;🕐' + escHtml(meta.time) + '</span>'
    : '';
}
function _curseMetaAktualisieren(nummern) {
  for (const num of nummern || []) {
    const block = document.getElementById('co_' + num);
    const hdr = block && block.querySelector('.curse-owner-hdr');
    if (!hdr) continue;   // Besitzer gerade nicht im DOM (noch nicht gescrollt / gefiltert): beim Zeichnen kommt die Meta ohnehin mit
    const html = _curseMetaHtml(num);
    if (!html) continue;
    const alt = hdr.querySelector('.curse-owner-meta');
    if (alt) alt.outerHTML = html;
    else { const nr = hdr.querySelector('.curse-owner-num'); if (nr) nr.insertAdjacentHTML('afterend', html); }
  }
}

// Ein Besitzer-Block (Kopf; die Zeilen entstehen erst beim Aufklappen). Zählt die Abzeichen in EINEM Durchlauf.
function _curseBlockHtml(owner, wasOpen) {
  const blockId = 'co_' + owner.num;
  let lscgCount = 0, cursedCount = 0, ownerFavCount = 0, ownerOutfitCount = 0;
  for (const i of owner.items) {
    if (i.IstLSCGCurse) lscgCount++;
    if (i.IstCursed) cursedCount++;
    const k2 = (i.Besitzer?.Nummer ?? '') + ':' + i.ItemName + ':' + i.CraftName;
    if (CURSE_FAVOURITES.has(k2)) ownerFavCount++;
    if (CURSE_OUTFIT_FLAGS[k2]) ownerOutfitCount++;
  }
  return '<div class="curse-owner-block' + (wasOpen ? ' open' : '') + '" id="' + blockId + '">'
    + '<div class="curse-owner-hdr" onclick="toggleCurseOwner(\'' + blockId + '\')">'
    + '<span class="curse-owner-name">' + escHtml(owner.name) + '</span>'
    + '<span class="curse-owner-num">#' + owner.num + '</span>'
    + _curseMetaHtml(owner.num)
    + (lscgCount ? '<span class="curse-owner-count" style="background:var(--gd);color:var(--green)">🧿 ' + lscgCount + '</span>' : '')
    + (cursedCount ? '<span class="curse-owner-count">🔮 ' + cursedCount + '</span>' : '')
    + '<span class="curse-owner-count" style="background:var(--bg3);color:var(--text2)">' + owner.items.length + '</span>'
    + (ownerFavCount ? '<span class="curse-owner-count curse-owner-fav-badge" style="background:rgba(251,191,36,.12);color:#fbbf24;border-color:rgba(251,191,36,.3)">⭐ ' + ownerFavCount + '</span>' : '<span class="curse-owner-fav-badge" style="display:none"></span>')
    + '<span class="curse-owner-count curse-owner-outfit-badge" style="background:rgba(52,211,153,0.12);color:#6ee7b7;border-color:rgba(52,211,153,0.3);' + (!ownerOutfitCount ? 'display:none' : '') + '" title="Als Outfit markierte Items">👗 ' + ownerOutfitCount + '</span>'
    + '<button onclick="event.stopPropagation();curseSaveAllAsProfile(\'' + owner.num + '\')"'
      + ' style="margin-left:auto;background:rgba(139,92,246,0.12);border:1px solid rgba(139,92,246,0.3);color:#a78bfa;cursor:pointer;font-size:.75rem;padding:2px 8px;border-radius:4px;white-space:nowrap"'
      + ' title="Alle Curses als Outfit-Profil speichern">💾 Alle speichern</button>'
    + '<span class="curse-owner-chevron">▶</span>'
    + '</div>'
    + '<div class="curse-rows-body" id="cb_' + owner.num + '"></div>'
    + '</div>';
}

// ── „Hat Outfit in Outfit & Profile“ ──────────────────
// Ein Curse-Eintrag hat dort ein Outfit, wenn ein Profil
//   1. aus diesem Eintrag gespeichert wurde (curseKeys – bleibt auch nach dem Umbenennen), oder
//   2. so heißt, wie „💾 Profil“ es vorschlägt: „Craft-Name - Besitzer“ (Zusätze v2, (old), (2) zählen nicht; steht eine
//      #Nummer im Namen, muss sie zum Besitzer passen), oder
//   3. das Curse-Item selbst als Datenbank-Eintrag enthält (ohne Spielverbindung gespeichert).
// Geprüft wird bei jedem Zeichnen gegen den aktuellen Profil-Bestand.
function _curseNameNorm(s) { return String(s ?? '').trim().replace(/\s+/g, ' ').toLowerCase(); }

function _curseProfilNamen(name) {
  const namen = [];
  let n = _curseNameNorm(name);
  while (n && !namen.includes(n)) {
    namen.push(n);
    const mitNummer = /^(.*) - [^#]*#(\d+)$/.exec(n);   // „X - alter Spitzname #123“ gilt auch als „X - #123“
    if (mitNummer) namen.push(mitNummer[1] + ' - #' + mitNummer[2]);
    n = n.replace(/\s*(v\d+|\(old\)|\(\d+\))$/, '').trim();   // die #Nummer bleibt: gleiche Spitznamen unterscheidet nur sie
  }
  return namen;
}

// Liefert eine Prüf-Funktion (Eintrag, dbKey) → true/false; der Index entsteht einmal je Zeichnen
function _curseProfilPruefer() {
  const namen = new Set(), schluessel = new Set(), teile = new Set();
  for (const pName in PROFILES) {
    const p = PROFILES[pName];
    if (!p || p._temp) continue;   // das gesicherte Ursprungs-Outfit ist kein Profil
    for (const n of _curseProfilNamen(pName)) namen.add(n);
    for (const k of p.curseKeys || []) schluessel.add(k);
    for (const i of p.items || []) {
      if (i?._fromCurse && i.craft?.MemberNumber) teile.add(i.craft.MemberNumber + ':' + i.asset + ':' + i._craftName);
    }
  }
  // Besitzer wechseln den Spitznamen: alle Namen gelten, die zu dieser Nummer in der Datenbank stehen (auch der Kontoname)
  const besitzer = new Map();
  for (const k in CURSE_DB) {
    const e = CURSE_DB[k], num = e?.Besitzer?.Nummer;
    if (!num) continue;
    let s = besitzer.get(num);
    if (!s) besitzer.set(num, s = new Set());
    if (e.Besitzer.Name) s.add(e.Besitzer.Name);
    if (e.Craft?.MemberName && e.Craft.MemberNumber === num) s.add(e.Craft.MemberName);
  }
  return (e) => {
    const num = e.Besitzer?.Nummer ?? '';
    if (schluessel.has(num + ':' + e.ItemName + ':' + e.CraftName)) return true;
    const craft = e.CraftName || e.ItemName || 'Curse';
    if (teile.has(num + ':' + e.ItemName + ':' + craft)) return true;
    for (const b of [...(besitzer.get(num) || []), e.Besitzer?.Name, num ? '#' + num : 'Player']) {
      if (b && namen.has(_curseNameNorm(craft + ' - ' + b))) return true;
    }
    return false;
  };
}

// Profile geändert (gespeichert, gelöscht, geladen), während der Profil-Filter in Craft & Curse offen ist → neu zeichnen
function _curseNachProfilAenderung() {
  try {
    if (_activeTab !== 'curse' || !(_curseActiveFilters.has('hat-profil') || _curseActiveFilters.has('kein-profil'))) return;
    _curseBehalten = true;
    _debouncedRenderCurseTab();
  } catch (e) { console.warn('[Curse] Profil-Filter auffrischen:', e); }
}
_profileLadung.then(_curseNachProfilAenderung);

// ── Render Curse Tab ──────────────────────────────────
function renderCurseTab() {
  const body      = document.getElementById('curseBody');
  const colHdrEl  = document.getElementById('curseColHdr');
  const empty     = document.getElementById('curseEmpty');
  if (!body) return;

  // ── Apply filters ──
  const searchTerm = (document.getElementById('curseSearch')?.value || '').toLowerCase();
  const slotFilter = document.getElementById('slotFilter')?.value || '';
  const cacheOnly  = document.getElementById('fc-cache')?.classList.contains('on') ?? false;

  let entries = Object.values(CURSE_DB);
  if (_curseActiveFilters.has('cursed'))   entries = entries.filter(e => !!e.IstCursed);
  if (_curseActiveFilters.has('fav'))      entries = entries.filter(e => {
    const k = (e.Besitzer?.Nummer ?? '') + ':' + e.ItemName + ':' + e.CraftName;
    return CURSE_FAVOURITES.has(k);
  });
  if (_curseActiveFilters.has('neu'))      entries = entries.filter(e => _isNeu(e));
  if (_curseActiveFilters.has('outfit'))   entries = entries.filter(e => {
    const k = (e.Besitzer?.Nummer ?? '') + ':' + e.ItemName + ':' + e.CraftName;
    return !!CURSE_OUTFIT_FLAGS[k];
  });
  if (_curseActiveFilters.has('no-outfit')) entries = entries.filter(e => {
    const k = (e.Besitzer?.Nummer ?? '') + ':' + e.ItemName + ':' + e.CraftName;
    return !CURSE_OUTFIT_FLAGS[k];
  });
  if (_curseActiveFilters.has('hat-profil') || _curseActiveFilters.has('kein-profil')) {
    const hatProfil = _curseProfilPruefer();
    const gesucht = _curseActiveFilters.has('hat-profil');
    entries = entries.filter(e => hatProfil(e) === gesucht);
  }
  if (cacheOnly)   entries = entries.filter(e => !!e.IstLSCGCurse);
  if (slotFilter)  entries = entries.filter(e => {
    const k2 = (e.Besitzer?.Nummer ?? '') + ':' + e.ItemName + ':' + e.CraftName;
    return _getEffectiveGruppe(e, k2) === slotFilter;
  });
  if (searchTerm)  entries = entries.filter(e => {
    if (e.CraftName?.toLowerCase().includes(searchTerm))        return true;
    if (e.ItemName?.toLowerCase().includes(searchTerm))         return true;
    if (e.Gruppe?.toLowerCase().includes(searchTerm))           return true;
    if (e.Besitzer?.Name?.toLowerCase().includes(searchTerm))   return true;
    if (String(e.Besitzer?.Nummer ?? '').includes(searchTerm))  return true;
    // Kommentar durchsuchen
    const dbKey = (e.Besitzer?.Nummer ?? '') + ':' + e.ItemName + ':' + e.CraftName;
    if (CURSE_COMMENTS[dbKey]?.toLowerCase().includes(searchTerm)) return true;
    // Raumname durchsuchen
    const ownerMeta = CURSE_SCAN_META[String(e.Besitzer?.Nummer ?? '')];
    if (ownerMeta?.room?.toLowerCase().includes(searchTerm))    return true;
    return false;
  });

  if (!entries.length) {
    empty.style.display = '';
    empty.querySelector ? (empty.innerHTML = Object.keys(CURSE_DB).length
      ? '<div style="font-size:1.5rem;margin-bottom:8px">🔍</div>Keine Treffer für die gewählten Filter.'
      : '<div style="font-size:2rem;margin-bottom:8px">🔮</div>Noch kein Scan. Klicke <strong>Scannen</strong>.') : null;
    _plAbbauen(body);
    _curseBehalten = false;
    body.querySelectorAll('.curse-owner-block.open').forEach(b => _curseOffenMerk.add(b.id));   // aufgeklappte Besitzer merken: nach dem Löschen der Suche sind sie wieder offen
    body.querySelectorAll('.curse-owner-block').forEach(b => b.remove());
    if (colHdrEl) colHdrEl.innerHTML = '';   // Spaltenkopf ohne Zeilen darunter wäre verwaist
    return;
  }
  empty.style.display = 'none';

  // Group by owner (skip entries without Besitzer). Die Einträge selbst werden NICHT kopiert (früher {...e,_idx}: ~55 MB und ~100 ms je Zeichnen).
  _curseKommentareSichern();   // noch wartende Notizen schreiben, bevor die Zeilen (und ihre rowIds) neu entstehen
  const byOwner = new Map();
  _curseOwnerData = {};  // Reset Lazy-Cache
  _curseEntryMap  = {};  // Reset Row-Map
  for (const e of entries) {
    if (!e?.Besitzer?.Nummer) continue;
    const key = e.Besitzer.Nummer + ':' + e.Besitzer.Name;
    let o = byOwner.get(key);
    if (!o) { o = { name: e.Besitzer.Name, num: e.Besitzer.Nummer, items: [] }; byOwner.set(key, o); }
    o.items.push(e);
  }
  const owners = [...byOwner.values()];
  // Store for lazy rendering
  owners.forEach(o => { _curseOwnerData[o.num] = o; });

  // Offene Blöcke merken, BEVOR sie entfernt werden – sonst findet die wasOpen-Abfrage unten nichts
  // und jedes Neu-Rendern (Suche, Filter, Scan) klappt alle Besitzer wieder zu.
  const openBlockIds = new Set([...body.querySelectorAll('.curse-owner-block.open')].map(b => b.id));
  _curseOffenMerk.forEach(id => openBlockIds.add(id));   // beim Verlassen des Tabs gemerkt (der DOM war dann leer)
  _curseOffenMerk.clear();
  const vorherGezeigt = _curseBehalten ? _plGezeigt(body) : 0;   // Scan: die bisher gezeigte Länge halten, sonst springt die Scrollposition
  _curseBehalten = false;
  _curseLetzterRender = Date.now();
  // Remove existing owner blocks from body (col-headers live in #curseColHdr, separate element)
  _plAbbauen(body);
  body.querySelectorAll('.curse-owner-block').forEach(b => b.remove());

  // Inject/refresh column header row into the fixed header container above the scroll body
  if (colHdrEl) {
    colHdrEl.innerHTML = '';
    const colHeaders = document.createElement('div');
    colHeaders.className = 'curse-col-headers';
    colHeaders.innerHTML =
      '<div class="cg-hdr center" title="Favorit">⭐</div>'+
      '<div class="cg-hdr center" title="Als Outfit markiert">👗</div>'+
      '<div class="cg-hdr">Name</div>'+
      '<div class="cg-hdr">Item</div>'+
      '<div class="cg-hdr">Gruppe</div>'+
      '<div class="cg-hdr">Flags</div>'+
      '<div class="cg-hdr center">Neu</div>'+
      '<div class="cg-hdr"></div>'+
      '<div class="cg-hdr">Kommentar</div>'+
      '<div class="cg-hdr right">Aktionen</div>';
    colHdrEl.appendChild(colHeaders);
  }

  // Besitzer-Blöcke portionsweise: zuerst die ersten, der Rest beim Scrollen (siehe _plStart). Aufgeklappte Besitzer sind immer gleich dabei.
  // (Früher alle 12.000 auf einmal: 170.000 DOM-Knoten.) Die Daten und alle Filter/Suchen arbeiten weiter auf ALLEN Einträgen.
  // Aufgeklappte Besitzer bis CURSE_MAX_VORAB kommen gleich mit; weiter hinten liegende öffnen sich, sobald ihre Portion nachgeladen wird
  // (sonst zöge ein einziger offener Besitzer ganz unten die ganze Liste vor – das alte Speicherproblem).
  let letzterOffen = -1;
  owners.forEach((o, i) => { if (i < CURSE_MAX_VORAB && openBlockIds.has('co_' + o.num)) letzterOffen = i; });
  _plStart(body, {
    anzahl: owners.length,
    name: 'Besitzern',
    gewicht: i => (openBlockIds.has('co_' + owners[i].num) ? 1 + owners[i].items.length : 1),
    mindestens: Math.min(owners.length, Math.max(letzterOffen + 1, Math.min(vorherGezeigt, CURSE_MAX_VORAB))),
    bauen: (von, bis) => owners.slice(von, bis).map(o => _curseBlockHtml(o, openBlockIds.has('co_' + o.num))).join(''),
    nachher: () => {
      openBlockIds.forEach(id => {
        if (document.getElementById(id)) { _renderCurseOwnerRows(id.replace('co_', '')); _curseOffenMerk.delete(id); }
      });
    },
  }, false);
  // Aufgeklappte Besitzer, die (noch) nicht gezeichnet sind, für das nächste Zeichnen merken
  openBlockIds.forEach(id => { if (!document.getElementById(id)) _curseOffenMerk.add(id); });
}

// ── Lazy Row Renderer: füllt tbody eines Owner-Blocks ────────
function _renderCurseOwnerRows(ownerNum) {
  const tbody = document.getElementById('cb_' + ownerNum);
  if (!tbody) return;
  if (tbody.dataset.rendered === '1') return; // bereits gerendert
  const owner = _curseOwnerData[ownerNum];
  if (!owner) return;

  const frag = document.createDocumentFragment();

  owner.items.forEach((entry, rowIdx) => {
    if (!entry?.Besitzer?.Nummer) return;
    const dbKey   = entry.Besitzer.Nummer + ':' + entry.ItemName + ':' + entry.CraftName;
    const rowId   = 'cr_' + owner.num + '_' + rowIdx;
    const detId   = 'cd_' + owner.num + '_' + rowIdx;
    const comment = CURSE_COMMENTS[dbKey] || '';
    const isLSCG   = entry.IstLSCGCurse;
    const isCursed = entry.IstCursed;
    const isOutfit = !!CURSE_OUTFIT_FLAGS[dbKey];
    const isFav    = CURSE_FAVOURITES.has(dbKey);
    const neuType  = _getNeuType(entry); // 'normal' | 'cursed' | false
    const effGruppe = _getEffectiveGruppe(entry, dbKey);
    const isUnbekannt = effGruppe === 'UNBEKANNT';
    const hasOverride = !!CURSE_GRUPPE_OVERRIDES[dbKey];

    _curseEntryMap[rowId] = dbKey;

    const tr = document.createElement('div');
    tr.className = 'cg-row' + (isFav ? ' fav' : '') + (isOutfit ? ' outfit-flagged' : '');
    tr.id = rowId;
    tr.innerHTML =
      '<div class="cg-fav" data-dbkey="' + escHtml(dbKey) + '" onclick="toggleCurseFavourite(this.dataset.dbkey,this)" title="Favorit">'
      + '<button class="curse-fav-btn' + (isFav ? ' fav' : '') + '" style="pointer-events:none">\u2B50</button>'
      + '</div>'
      + '<div class="cg-outfit" data-dbkey="' + escHtml(dbKey) + '" onclick="toggleCurseOutfitFlag(this.dataset.dbkey,this)" title="Outfit-Markierung">'
      + '<button class="curse-outfit-btn' + (isOutfit ? ' on' : '') + '" style="pointer-events:none">' + (isOutfit ? '\uD83D\uDC57 Outfit' : '+ Outfit') + '</button>'
      + '</div>'
      + '<div class="cg-name"><span class="cursor-detail-toggle" onclick="toggleCurseDetail(\'' + detId + '\',\'' + rowId + '\')">\u25B6</span>' + escHtml(entry.CraftName) + (echoTranslate(entry.CraftName) ? '<span style="font-size:.6875rem;color:#a78bfa;margin-left:4px">(' + echoTranslate(entry.CraftName) + ')</span>' : '') + '</div>'
      + '<div class="cg-item">' + escHtml(entry.ItemName) + (echoTranslate(entry.ItemName) ? '<span style="font-size:.6875rem;color:var(--text3);margin-left:4px">(' + echoTranslate(entry.ItemName) + ')</span>' : '') + '</div>'
      + '<div class="cg-grp' + (isUnbekannt ? ' grp-unknown' : '') + '" data-dbkey="' + escHtml(dbKey) + '" onclick="_openCurseGruppeEditor(this)" title="Gruppe bearbeiten">'
      + escHtml(effGruppe) + (isUnbekannt ? ' <span class="grp-edit-hint">\u270F\uFE0F</span>' : (hasOverride ? ' <span class="grp-edit-hint">\uD83D\uDCCC</span>' : ''))
      + '</div>'
      + '<div class="cg-flags">'
      + (isCursed ? '<span class="curse-detail-badge cursed">\uD83D\uDD2E</span>' : '')
      + (entry.Private ? '<span class="curse-detail-badge">\uD83D\uDD12</span>' : '')
      + (entry.Property ? '<span class="curse-detail-badge">' + escHtml(entry.Property) + '</span>' : '')
      + '</div>'
      + '<div class="cg-neu">'
      + (neuType === 'normal' ? '<span class="neu-badge">Neu</span>' : '')
      + (neuType === 'cursed' ? '<span class="neu-badge neu-cursed">🔮 Neu</span>' : '')
      + '</div>'
      + '<div class="cg-spacer"></div>'
      + '<div class="cg-comment"><textarea class="curse-comment-input" placeholder="Notiz..." data-rowid="' + rowId + '" oninput="_debounceCurseComment(this)" onchange="saveCurseCommentById(this.dataset.rowid,this.value)">' + escHtml(comment) + '</textarea></div>'
      + '<div class="cg-actions">'
      + '<button class="curse-apply-btn" data-rid="' + rowId + '" data-tgt="" onclick="wearCurseByData(this)" title="Auf mich anwenden">\uD83D\uDC64</button>'
      + (_selectedMemberNum ? '<button class="curse-apply-btn other" data-rid="' + rowId + '" data-tgt="' + _selectedMemberNum + '" onclick="wearCurseByData(this)" title="Auf #' + _selectedMemberNum + '">\uD83D\uDC65 #' + _selectedMemberNum + '</button>' : '')
      + '<button class="curse-apply-btn" data-rid="' + rowId + '" onclick="curseOutfitByData(this)" title="Verbuggter Curse: ganzen Outfitcode holen, auf mich anziehen und das Curse-Item ablegen">👗 Code</button>'
      + '<button class="curse-apply-btn" data-rid="' + rowId + '" onclick="curseOutfitByData(this,true)" title="Curse-Outfitcode in die Zwischenablage kopieren, ohne das Outfit anzuziehen. Läuft der Curse noch nicht, wird das Item dafür kurz angelegt und wieder abgenommen">📋</button>'
      + '<button data-rid="' + rowId + '" onclick="curseSaveAsProfile(this.dataset.rid)" style="background:rgba(139,92,246,0.12);border:1px solid rgba(139,92,246,0.3);color:#a78bfa;cursor:pointer;font-size:.75rem;padding:2px 6px;border-radius:4px;margin-left:2px" title="Als Outfit-Profil speichern, dann eigenes Outfit wiederherstellen">\uD83D\uDCBE Profil</button>'
      + '<button data-dbkey="' + escHtml(dbKey) + '" onclick="deleteCurseEntry(this.dataset.dbkey)" style="background:none;border:none;color:var(--red);cursor:pointer;font-size:.8125rem;padding:2px 5px;margin-left:2px" title="L\u00f6schen">\u2715</button>'
      + '</div>';

    frag.appendChild(tr);

    // Detail-Zeile
    const lscgEntry = entry.LSCG;
    const detailFields = [
      ['Beschreibung', entry.Description || '\u2013'],
      ['Farbe', entry.Farbe || '\u2013'],
      ['Property', entry.Property || '\u2013'],
      ['Private', entry.Private ? 'Ja' : 'Nein'],
      ['Zuletzt', entry.ZuletztGesehen],
      ...(isLSCG ? [
        ['LSCG Name', lscgEntry?.Name || '\u2013'],
        ['Outfit Key', lscgEntry?.OutfitKey || '\u2013'],
        ['Speed', lscgEntry?.Speed ?? '\u2013'],
        ['Enabled', lscgEntry?.Enabled ? 'Ja' : 'Nein'],
        ['Inexhaustable', lscgEntry?.Inexhaustable ? 'Ja' : 'Nein'],
        ['Aus Cache', entry.LSCGAusCache ? 'Ja \uD83D\uDCBE' : 'Nein \u2705'],
      ] : []),
    ];
    const detTr = document.createElement('div');
    detTr.className = 'cg-detail-row';
    detTr.id = detId;
    detTr.innerHTML =
      '<div class="curse-detail-cell">'
      + '<div style="font-size:.6875rem;color:var(--text3);margin-bottom:4px">Details f\u00fcr ' + escHtml(entry.CraftName) + '</div>'
      + '<div class="curse-detail-grid">'
      + detailFields.map(([label, val]) =>
          '<div class="curse-detail-field">'
          + '<div class="curse-detail-label">' + label + '</div>'
          + '<div class="curse-detail-val">' + escHtml(String(val)) + '</div>'
          + '</div>'
        ).join('')
      + '</div></div>';
    frag.appendChild(detTr);
  });

  tbody.appendChild(frag);
  tbody.dataset.rendered = '1'; // marks this rows-body as rendered
}

function toggleCurseOwner(id) {
  const block = document.getElementById(id);
  if (!block) return;
  const wasOpen = block.classList.contains('open');
  block.classList.toggle('open');
  // Lazy: Rows beim ersten Öffnen rendern
  if (!wasOpen) _renderCurseOwnerRows(id.replace('co_', ''));
}

function toggleCurseDetail(detId, rowId) {
  const det = document.getElementById(detId);
  const row = document.getElementById(rowId);
  if (!det || !row) return;
  const open = det.classList.toggle('open');
  row.classList.toggle('expanded', open);
  // Make sure owner block stays open
  const block = det.closest('.curse-owner-block');
  if (open && block) block.classList.add('open');
}

// Debounce-Speicherung während des Tippens (500ms nach letzter Eingabe).
// Verhindert Kommentar-Verlust wenn renderCurseTab den DOM neu baut bevor onchange feuert.
// Der Eintrag (dbKey) wird SOFORT beim Tippen aufgelöst, nicht erst im Timer: renderCurseTab leert _curseEntryMap, und dieselbe rowId zeigt nach
// einem Neuzeichnen (Filter, Suche, Scan) auf einen anderen Eintrag – der Kommentar ging verloren oder landete am falschen Item.
// _curseKommentareSichern() schreibt noch wartende Kommentare vor jedem Neuzeichnen und beim Verlassen des Tabs.
const _commentDebounceTimers = {};
function _debounceCurseComment(el) {
  const rowId = el.dataset.rowid;
  if (!rowId) return;
  const key = _curseEntryMap[rowId];
  if (!key) return;
  if (_commentDebounceTimers[rowId]) clearTimeout(_commentDebounceTimers[rowId].t);
  _commentDebounceTimers[rowId] = {
    key, el,
    t: setTimeout(function() {
      delete _commentDebounceTimers[rowId];
      saveCurseComment(key, el.value);
    }, 500),
  };
}
function _curseKommentareSichern() {
  for (const rowId of Object.keys(_commentDebounceTimers)) {
    const w = _commentDebounceTimers[rowId];
    delete _commentDebounceTimers[rowId];
    clearTimeout(w.t);
    try { saveCurseComment(w.key, w.el.value); } catch (e) { console.warn('[Curse] Kommentar sichern:', e); }
  }
}

function saveCurseCommentById(rowId, val) {
  const key = _curseEntryMap[rowId];
  if (key) saveCurseComment(key, val);
}

function saveCurseComment(key, val) {
  if (val.trim()) CURSE_COMMENTS[key] = val.trim();
  else delete CURSE_COMMENTS[key];
  _saveCurseComments();
}

function toggleCurseOutfitFlag(dbKey, cellEl) {
  const wasSet = !!CURSE_OUTFIT_FLAGS[dbKey];
  if (wasSet) delete CURSE_OUTFIT_FLAGS[dbKey];
  else CURSE_OUTFIT_FLAGS[dbKey] = Date.now();
  _saveCurseOutfitFlags();
  if (cellEl) {
    const isSet = !wasSet;
    cellEl.innerHTML = '<button class="curse-outfit-btn' + (isSet ? ' on' : '') + '" style="pointer-events:none">' + (isSet ? '👗 Outfit' : '+ Outfit') + '</button>';
    const row = cellEl.closest('.cg-row');
    if (row) {
      row.classList.toggle('outfit-flagged', isSet);
    }
    // Owner-Block Badge aktualisieren
    const block = cellEl.closest('.curse-owner-block');
    if (block) {
      const badge = block.querySelector('.curse-owner-outfit-badge');
      const cnt = block.querySelectorAll('.cg-row.outfit-flagged').length;
      if (badge) {
        badge.textContent = '👗 ' + cnt;
        badge.style.display = cnt > 0 ? '' : 'none';
      }
    }
  } else {
    renderCurseTab();
  }
}

function clearAllOutfitFlags() {
  const count = Object.keys(CURSE_OUTFIT_FLAGS).length;
  if (count === 0) { showStatus('ℹ️ Keine Outfit-Tags vorhanden', 'info'); return; }
  if (!confirm('Alle ' + count + ' Outfit-Tags löschen? Das kann nicht rückgängig gemacht werden.')) return;
  CURSE_OUTFIT_FLAGS = {};
  _saveCurseOutfitFlags();
  if (_activeTab === 'curse') renderCurseTab();
  showStatus('✅ Alle ' + count + ' Outfit-Tags gelöscht', 'success');
}

function curseAutoMarkOutfit() {
  let marked = 0;
  for (const [key, comment] of Object.entries(CURSE_COMMENTS)) {
    if (/outfit/i.test(comment) && !CURSE_OUTFIT_FLAGS[key]) {
      CURSE_OUTFIT_FLAGS[key] = Date.now();
      marked++;
    }
  }
  _saveCurseOutfitFlags();
  if (_activeTab === 'curse') renderCurseTab();
  showStatus(marked > 0
    ? '✅ ' + marked + ' Item(s) als Outfit markiert'
    : 'ℹ️ Keine neuen Kommentare mit „outfit" gefunden', marked > 0 ? 'success' : 'info');
}

function deleteCurseEntry(dbKey) {
  if (!CURSE_DB[dbKey]) return;
  if (!confirm('Diesen Curse-Eintrag aus der Datenbank löschen?\n\n' + dbKey + '\n\n(Der Eintrag selbst kommt beim nächsten Scan wieder.)')) return;
  delete CURSE_DB[dbKey];
  _saveCurseDB();
  _updateCurseStats();
  renderCurseTab();
  showStatus('🗑️ Eintrag gelöscht – kommt beim nächsten Scan wieder', 'info');
}

function wearCurseByData(btn) {
  const rowId = btn.dataset.rid;
  const tgt   = btn.dataset.tgt;
  const targetNum = tgt ? parseInt(tgt) : null;
  const key = _curseEntryMap[rowId];
  if (!key) { showStatus('❌ Eintrag nicht gefunden', 'error'); return; }
  wearCurse(key, targetNum);
}


// ── Vor-Curse-Snapshot (in-memory, nicht persistiert) ───────────────────────
// Gespeichertes Profil (Items-Array) des Outfits VOR dem letzten Curse-Anwenden auf sich selbst.
// Wird als temporäres Profil '__ursprung_temp__' gespeichert und genau wie ein normales
// Profil ausgeführt (loadProfile + outfitCode → bcSend EXEC).
const _URSPRUNG_PROFILE_KEY = '__ursprung_temp__';
let _preCurseSnapshotCode = null;   // gesetzt sobald Snapshot-Items vorliegen (Sentinel für "aktiv")
let _pendingPreCurseSnapshotCb = null;
// Nach dem Wiederherstellen (🔄 Ursprung oder 💾 Profil) bleibt die Sicherung noch so lange erhalten, erst dann ist sie weg.
// Solange nichts wiederhergestellt wurde, bleibt sie unbegrenzt.
const CURSE_URSPRUNG_HALTEN_MS = 2 * 60 * 1000;
let _ursprungAblaufTimer = null;   // gesetzt = wiederhergestellt, die 2 Minuten laufen

function _ursprungAblaufStarten() {
  clearTimeout(_ursprungAblaufTimer);
  _ursprungAblaufTimer = setTimeout(() => {
    _ursprungAblaufTimer = null;
    _preCurseSnapshotCode = null;
    delete PROFILES[_URSPRUNG_PROFILE_KEY];
  }, CURSE_URSPRUNG_HALTEN_MS);
}

function wearCurse(dbKey, targetNum) {
  if (!_connected) { showStatus('❌ Nicht verbunden', 'error'); return; }
  _curseWaechterStopp();   // ein neuer Klick ersetzt die laufende Nachprüfung
  const entry = CURSE_DB[dbKey] ?? null;
  if (!entry) { showStatus('❌ Eintrag nicht in DB: ' + dbKey, 'error'); return; }
  const effGruppe = _getEffectiveGruppe(entry, dbKey);   // von Hand gesetzt, erkannt oder aus dem Cache
  const effectiveEntry = effGruppe !== entry.Gruppe ? { ...entry, Gruppe: effGruppe } : entry;
  CURSE_APPLIED_TS[dbKey] = Date.now();

  // Erst Standard-Outfit (falls gesetzt), dann der Curse
  const mitStandard = () => {
    if (CURSE_DEFAULT_OUTFIT_CODE) {
      bcSend({ type: 'EXEC', code: _applyBundleWithSync(CURSE_DEFAULT_OUTFIT_CODE) });
      showStatus('🏠 Standard-Outfit wird ausgerüstet…', 'info');
      setTimeout(() => {
        _curseAnlegen(dbKey, null, effectiveEntry);
        showStatus('⏳ Curse wird angelegt…', 'info');
      }, 2000);
    } else {
      _curseAnlegen(dbKey, null, effectiveEntry);
      showStatus('⏳ Curse wird angelegt…', 'info');
    }
  };

  // Nächster Curse innerhalb der 2 Minuten: die Sicherung bleibt die alte (nicht neu aufnehmen) und läuft nicht mehr ab
  if (!targetNum && _ursprungAblaufTimer !== null) {
    clearTimeout(_ursprungAblaufTimer);
    _ursprungAblaufTimer = null;
    mitStandard();
    return;
  }

  // Nur bei Selbst-Anwendung ohne aktiven Snapshot: Outfit sichern + Standard-Outfit + Curse
  if (!targetNum && !_preCurseSnapshotCode) {
    showStatus('⏳ Outfit wird gesichert…', 'info');
    const reqId = 'pcs_' + Date.now();

    _pendingOutfitSave[reqId] = function(items) {
      if (items?.length) {
        // Kein _applyHairBaseline: beim eigenen Ursprungs-Outfit alle Items inkl. Haare 1:1 sichern
        PROFILES[_URSPRUNG_PROFILE_KEY] = {
          name: _URSPRUNG_PROFILE_KEY,
          date: new Date().toLocaleDateString('de-DE'),
          items: items.map(_appearanceItemToProfile),
          _temp: true,
        };
        _preCurseSnapshotCode = reqId;  // Sentinel: Snapshot aktiv
        showStatus('📸 Outfit gesichert', 'success');
      } else {
        showStatus('⚠️ Snapshot leer – Curse wird trotzdem angelegt', 'info');
        _preCurseSnapshotCode = reqId;  // Weiter machen
      }
      if (typeof _pendingPreCurseSnapshotCb === 'function') {
        const cb = _pendingPreCurseSnapshotCb;
        _pendingPreCurseSnapshotCb = null;
        cb();
      }
    };

    bcSend({ type: 'GET_CHAR_APPEARANCE', memberNum: null, reqId });

    _pendingPreCurseSnapshotCb = mitStandard;
    return;
  }

  // Fremd-Anwendung oder Snapshot bereits aktiv → direkt anlegen
  _curseAnlegen(dbKey, targetNum, effectiveEntry);
  showStatus('⏳ Curse wird angelegt...', 'info');
}

// ── Nachprüfen: sitzt das Outfit noch? ─────────────────────────────────
// Nur nach 👗 Code und nach dem Wiederherstellen des Ursprungs-Outfits durch 💾 Profil wird alle 5 s im Spiel nachgesehen, ob alle Teile da sind. Fehlt
// etwas (BC ist auf das alte Outfit zurückgesprungen), wird erneut angezogen und wieder 5 s gewartet – bis alles sitzt, höchstens
// CURSE_PRUEF_MAX-mal. Beendet wird sie durch 💾 Profil, einen neuen Klick, Safewort und jede andere Aktion des Tools im Spiel.
const CURSE_PRUEF_MS = 5000;
const CURSE_PRUEF_MAX = 5;
let _curseWaechter = null;
let _curseWaechterNr = 0;

// Ein/Aus über den Schieberegler „Nachprüfen“ in Craft & Curse (Standard: an)
const CURSE_PRUEF_KEY = 'BC_CursePruefen_v1';
function curseNachpruefenAn() { try { return localStorage.getItem(CURSE_PRUEF_KEY) !== '0'; } catch (e) { return true; } }
function _curseNachpruefenZeigen() {
  const s = document.getElementById('curseNachpruefenSchalter');
  if (s) s.setAttribute('aria-checked', curseNachpruefenAn() ? 'true' : 'false');
}
function curseNachpruefenUmschalten() {
  const an = !curseNachpruefenAn();
  try { localStorage.setItem(CURSE_PRUEF_KEY, an ? '1' : '0'); } catch (e) { console.warn('[Curse] Nachprüfen speichern:', e); }
  if (!an) _curseWaechterStopp();
  _curseNachpruefenZeigen();
  showStatus(an ? '🔁 Nachprüfen an: bei 👗 Code und bei 💾 Profil (Ursprungs-Outfit) wird alle 5 s kontrolliert' : '⏹ Nachprüfen aus: es wird nur einmal angezogen', 'info');
}
try {
  if (document.readyState !== 'loading') setTimeout(_curseNachpruefenZeigen, 0); else document.addEventListener('DOMContentLoaded', _curseNachpruefenZeigen);
} catch (e) {}

function _curseWaechterStopp() {
  if (!_curseWaechter) return;
  clearTimeout(_curseWaechter.timer);
  _curseWaechter = null;
}

// Aufgerufen von bcSend bei jeder nicht stillen Nachricht. Befehle an laufende Bots (kommen auch ohne Klick, etwa nach dem
// Speichern eines Profils) ändern dein Outfit nicht von Hand und beenden die Prüfung deshalb nicht.
function _curseWaechterBeiSendung(msg) {
  if (msg.type === 'WEAR_CURSE' || (msg.type === 'EXEC' && !/_BCBot_|__BCKBotState/.test(String(msg.code)))) _curseWaechterStopp();
}

// Spiel-Code anhängen: das Angezogene auch dem Raum melden, sonst holt die nächste Raum-Aktualisierung das alte Outfit zurück
function _curseMitRaumSync(code) {
  return code + ';setTimeout(function(){try{if(typeof ChatRoomCharacterUpdate==="function")ChatRoomCharacterUpdate(Player);}'
    + 'catch(e){console.warn("[BCU] Raum-Sync:",e.message);}},800);';
}

// plan: { name, soll: [[Gruppe, Asset]], ganz: nichts Zusätzliches erlaubt, curse: {craftName, hersteller} | null,
//         curseWeg: Curse-Item darf nicht mehr getragen werden, anwenden(): erneut anziehen (still senden) }
function _curseWaechterStart(plan) {
  _curseWaechterStopp();
  if (!curseNachpruefenAn()) return;
  _curseWaechter = { ...plan, id: 'cw_' + Date.now() + '_' + (++_curseWaechterNr), versuche: 0 };
  _curseWaechterPlanen(_curseWaechter);
}

function _curseWaechterPlanen(w) {
  clearTimeout(w.timer);
  w.timer = setTimeout(() => _curseWaechterPruefen(w), CURSE_PRUEF_MS);
}

function _aufnahmeLaeuft() {
  return !!(_slideshowRunning || _wheelGenRunning || _osCaptureRunning || Object.keys(_pendingProfileCapture).length);
}

function _curseWaechterPruefen(w) {
  if (w !== _curseWaechter) return;
  if (!_connected) { _curseWaechterStopp(); return; }
  // Während einer Aufnahme trägt die Figur absichtlich etwas anderes – später nachsehen
  if (_aufnahmeLaeuft()) { _curseWaechterPlanen(w); return; }
  const cfg = { reqId: w.id, ORIGIN: TOOL_ORIGIN, soll: w.soll || null, ganz: !!w.ganz, curse: w.curse || null };
  bcSend({ type: 'EXEC', code: '(' + _curseOutfitPruefLogik.toString() + ')(' + JSON.stringify(cfg) + ');' }, true);
}

function _curseWaechterAntwort(d) {
  const w = _curseWaechter;
  if (!w || d.reqId !== w.id) return;
  if (d.err || d.abbruch) { _curseWaechterStopp(); showStatus('⚠️ Nachprüfen beendet: ' + (d.abbruch || d.err), 'error'); return; }
  if (_aufnahmeLaeuft()) { _curseWaechterPlanen(w); return; }
  const ok = !d.fehlt.length && !d.fremd.length && !(w.curseWeg && d.itemDa);
  if (ok) {
    _curseWaechterStopp();
    showStatus('✅ „' + w.name + '“ sitzt vollständig', 'success');
    return;
  }
  const was = [d.fehlt?.length ? 'fehlt: ' + d.fehlt.join(', ') : '', d.fremd?.length ? 'zu viel: ' + d.fremd.join(', ') : '',
    w.curseWeg && d.itemDa ? 'Curse-Item wieder dran' : ''].filter(Boolean).join(' · ');
  if (w.versuche >= CURSE_PRUEF_MAX) { _curseWaechterStopp(); showStatus('❌ „' + w.name + '“ sitzt nach ' + CURSE_PRUEF_MAX + ' Versuchen nicht – ' + was, 'error'); return; }
  w.versuche++;
  if (w.anwenden(w) === false) { _curseWaechterStopp(); return; }
  showStatus('🔁 „' + w.name + '“ erneut angezogen (' + w.versuche + '/' + CURSE_PRUEF_MAX + ') – ' + was, 'info');
  _curseWaechterPlanen(w);
}

// Läuft im Spiel-Tab (per toString): LSCG-Outfitcode ohne Ober-/Unterkörper; ungecraftete Teile ohne Farbe bekommen die Standardfarbe
function _curseCodeAufbereiten(code) {
  try {
    const liste = JSON.parse(LZString.decompressFromBase64(code))
      .filter(b => b.Group !== 'BodyUpper' && b.Group !== 'BodyLower');
    for (const b of liste) {
      const a = AssetGet(Player.AssetFamily, b.Group, b.Name);
      if (a && !b.Craft && (!b.Color || b.Color === 'Default') && Array.isArray(a.DefaultColor)) b.Color = [...a.DefaultColor];
    }
    return LZString.compressToBase64(JSON.stringify(liste));
  } catch (x) { console.warn('[BCU] Curse-Outfit: Code nicht aufbereitet:', x.message); return code; }
}

// Läuft im Spiel-Tab (per toString): vergleicht das Getragene mit dem Soll. Verglichen werden nur Items und Kleidung.
function _curseOutfitPruefLogik(cfg) {
  const melde = (extra) => window.__BCK_popupRef.postMessage(
    Object.assign({ app: 'BCKonfigurator', type: 'CURSE_PRUEF_DATA', reqId: cfg.reqId }, extra), cfg.ORIGIN);
  try {
    const k = cfg.curse;
    if (k && Player.LSCG?.CursedItemModule?.Vulnerable === false) { melde({ abbruch: 'LSCG „Vulnerable“ ist aus (Safewort?)' }); return; }
    const soll = cfg.soll;
    const zaehlt = (g) => !!g && (g.Category === undefined || g.Category === 'Item' || g.Clothing === true);
    const getragen = Player.Appearance.filter(i => i?.Asset?.Group);
    const fehlt = (soll || []).filter(([g, n]) => {
      const a = AssetGet(Player.AssetFamily, g, n);
      if (!a || !zaehlt(a.Group)) return false;   // unbekannte Teile ließen sich nie anziehen; Körper/Haare/Mimik zählen nicht
      return !getragen.some(i => i.Asset.Group.Name === g && i.Asset.Name === n);
    }).map(([, n]) => n);
    const gruppen = new Set((soll || []).map(x => x[0]));
    const fremd = cfg.ganz && soll ? getragen.filter(i => i.Asset.Name && i.Asset.Group.AllowNone !== false && zaehlt(i.Asset.Group)
      && !gruppen.has(i.Asset.Group.Name)).map(i => i.Asset.Name) : [];
    const itemDa = !!k && getragen.some(i => i.Craft?.Name === k.craftName && i.Craft?.MemberNumber === k.hersteller);
    melde({ fehlt, fremd, itemDa });
  } catch (x) { melde({ err: x.message }); }
}

function _curseAnlegen(dbKey, targetNum, entry) {
  bcSend({ type: 'WEAR_CURSE', dbKey, targetNum, entry });
}

// ── Curse → Outfitcode holen und anziehen (verbuggte Curses) ────────────
// LSCG fragt beim Hersteller eines getragenen Cursed Items den Outfitcode an und protokolliert die Antwort per console.debug.
// Ablauf: Item anlegen (falls noch nicht getragen) → Antwort abfangen → Curse-Item ablegen, falls es noch getragen wird →
// Code anziehen. Läuft der Curse schon, kommt der Code direkt aus LSCG. „Allowed crafter“ ist egal: das Curse-Item geht ab, noch
// während LSCG die Antwort verarbeitet, der Curse breitet sich also nicht aus. Für eine neue Anfrage muss „Vulnerable“ an sein.
const CURSE_OUTFIT_WARTE_MS = 25000;   // LSCG prüft nur alle 5 s auf neue Cursed Items, dazu der Weg zum Hersteller und zurück
let _pendingCurseOutfit = null;        // { reqId, craftName, hersteller }

// Läuft im Spiel-Tab (wird per toString übertragen): darf nichts aus dem Tool benutzen.
function _curseOutfitSpielLogik(cfg, aufbereitet) {
  const melde = (extra) => window.__BCK_popupRef.postMessage(
    Object.assign({ app: 'BCKonfigurator', type: 'CURSE_OUTFIT_DATA', reqId: cfg.reqId }, extra), cfg.ORIGIN);
  try {
    if (window.__BCU_curseOutfitStop) window.__BCU_curseOutfitStop();   // ein noch wartender früherer Klick wird beendet
    const e = cfg.entry;
    const getragen = () => Player.Appearance.find(i => i?.Asset?.Name === e.ItemName && i.Asset.Group?.Name === e.Gruppe
      && i.Craft?.Name === cfg.craftName && i.Craft?.MemberNumber === cfg.hersteller);
    let selbstAngelegt = false, vorher = null;
    // Legt nur genau dieses Curse-Item ab (falls es noch getragen wird) und meldet den Code ans Tool.
    // Beim reinen Kopieren nur, wenn der Klick es selbst angelegt hat – was vorher auf dem Platz war, kommt zurück.
    const liefere = (item) => {
      const { abgelegt, ablegeFehler } = ablegen();
      melde({ code: aufbereitet(item.OutfitCode), curseName: item.CurseName, abgelegt, ablegeFehler });
    };
    const ablegen = () => {
      let abgelegt = false, ablegeFehler = null;
      if ((!cfg.nurKopieren || selbstAngelegt) && getragen()) {
        try {
          InventoryRemove(Player, e.Gruppe, false);
          if (cfg.nurKopieren && vorher) Player.Appearance.push(vorher);
          CharacterRefresh(Player);
          if (typeof ChatRoomCharacterUpdate === 'function') ChatRoomCharacterUpdate(Player);
          abgelegt = true;
        } catch (x) { ablegeFehler = x.message; }
      }
      return { abgelegt, ablegeFehler };
    };
    // Hängt der Curse schon als aktiv in LSCG, fragt LSCG nicht erneut an – dann liegt der Code bereits dort
    const laufender = () => {
      try {
        const roh = Player.LSCG?.StateModule?.states?.find(z => z.type === 'cursed-item')?.extensions?.outfits;
        return (roh ? JSON.parse(LZString.decompressFromBase64(roh)) : [])
          .find(a => a?.Crafter === cfg.hersteller && a.ItemName === cfg.craftName && a.OutfitCode) ?? null;
      } catch (x) { console.warn('[BCU] Curse-Outfit: aktive Curses nicht lesbar:', x.message); return null; }
    };
    const schon = laufender();
    if (schon) { liefere(schon); return; }
    const s = Player.LSCG?.CursedItemModule;
    if (!s || s.enabled === false) { melde({ err: 'LSCG „Cursed Items“ ist nicht aktiv' }); return; }
    if (!s.Vulnerable) { melde({ err: 'Erst in LSCG „Vulnerable“ einschalten' }); return; }

    const orig = console.debug;
    let aktiv = true, timer = null;
    const ende = () => {
      aktiv = false;
      clearTimeout(timer);
      if (console.debug === haken) console.debug = orig;
      if (window.__BCU_curseOutfitStop === ende) delete window.__BCU_curseOutfitStop;
    };
    const pruefe = (text) => {
      const m = /^Receiving cursed item response: (\d+) -- /.exec(text);
      if (!m || Number(m[1]) !== cfg.hersteller) return;
      const item = JSON.parse(text.slice(m[0].length)).args.find(a => a.name === 'item')?.value;
      if (!item?.OutfitCode || item.ItemName !== cfg.craftName) return;
      ende();
      liefere(item);   // noch während LSCG die Antwort verarbeitet – so wird der Curse gar nicht erst aktiv
    };
    function haken(...args) {
      if (aktiv) { try { pruefe(String(args[0])); } catch (x) { console.warn('[BCU] Curse-Outfit:', x.message); } }
      return orig.apply(this, args);
    }
    console.debug = haken;
    window.__BCU_curseOutfitStop = ende;
    timer = setTimeout(() => {
      ende();
      const doch = laufender();   // Antwort verpasst, LSCG hat den Curse aber inzwischen gestartet
      if (doch) { liefere(doch); return; }
      const zurueck = cfg.nurKopieren && ablegen().abgelegt;
      melde({ err: 'Keine Antwort mit Outfitcode. Hersteller online? Hat das Item „cursed“/„enchanted“ in Name oder Beschreibung? '
        + (zurueck ? 'Das Curse-Item ist wieder abgenommen.' : 'Ein angelegtes Curse-Item bleibt an dir.') });
    }, cfg.warteMs);

    if (!getragen()) {
      vorher = Player.Appearance.find(i => i?.Asset?.Group?.Name === e.Gruppe) ?? null;
      selbstAngelegt = true;
      window.CurseScanner.injectEntry(cfg.dbKey, e, true);
      const r = window.CurseScanner.wear(cfg.dbKey);
      if (r?.err || !getragen()) { ende(); melde({ err: r?.err || 'Curse-Item ließ sich nicht anlegen (Platz gesperrt?)' }); return; }
    }
    setTimeout(() => { if (aktiv) melde({ wartet: true }); }, 150);   // nach EXEC_OK, damit der Hinweis stehen bleibt
  } catch (x) {
    if (window.__BCU_curseOutfitStop) window.__BCU_curseOutfitStop();
    melde({ err: x.message });
  }
}

// nurKopieren: Code in die Zwischenablage statt anziehen (📋-Knopf)
function curseOutfitByData(btn, nurKopieren) {
  const key = _curseEntryMap[btn.dataset.rid];
  if (!key) { showStatus('❌ Eintrag nicht gefunden', 'error'); return; }
  curseOutfitHolen(key, nurKopieren);
}

function curseOutfitHolen(dbKey, nurKopieren) {
  if (!_connected) { showStatus('❌ Nicht verbunden', 'error'); return; }
  _curseWaechterStopp();
  const entry = CURSE_DB[dbKey] ?? null;
  if (!entry) { showStatus('❌ Eintrag nicht in DB: ' + dbKey, 'error'); return; }
  const hersteller = Number(entry.Craft?.MemberNumber ?? entry.Besitzer?.Nummer);
  if (!entry.Craft || !hersteller) { showStatus('❌ Eintrag ohne Craft-Daten – LSCG kann den Hersteller nicht fragen (neu scannen)', 'error'); return; }
  const craftName = entry.Craft.Name ?? entry.CraftName;
  const cfg = {
    reqId: 'cof_' + Date.now(), ORIGIN: TOOL_ORIGIN, dbKey, craftName, hersteller, warteMs: CURSE_OUTFIT_WARTE_MS,
    entry: { ...entry, Gruppe: _getEffectiveGruppe(entry, dbKey), Craft: { ...entry.Craft, MemberNumber: hersteller } },
    nurKopieren: !!nurKopieren,
  };
  _pendingCurseOutfit = { reqId: cfg.reqId, craftName, hersteller, nurKopieren: !!nurKopieren };
  CURSE_APPLIED_TS[dbKey] = Date.now();
  const code = '(' + _curseOutfitSpielLogik.toString() + ')(' + JSON.stringify(cfg) + ',' + _curseCodeAufbereiten.toString() + ');';
  if (bcSend({ type: 'EXEC', code })) {
    showStatus('⏳ Outfitcode wird angefragt…', 'info');
  }
}

// Der Code kommt von einem anderen Spieler: nur eine echte Item-Liste annehmen (nie etwas, das als JavaScript ausgeführt würde).
// Liefert die Items ohne das Curse-Item selbst, oder null bei ungültigem Code.
function _curseOutfitTeile(code, p) {
  try {
    const arr = JSON.parse(LZString.decompressFromBase64(String(code).trim()));
    if (!Array.isArray(arr) || !arr.every(i => i && typeof i.Group === 'string' && typeof i.Name === 'string')) return null;
    return arr.filter(i => !(i.Craft?.Name === p.craftName && i.Craft?.MemberNumber === p.hersteller));
  } catch (e) { return null; }
}

function _curseOutfitAntwort(d) {
  const p = _pendingCurseOutfit;
  if (!p || d.reqId !== p.reqId) return;
  if (d.wartet) { showStatus('⏳ Warte auf den Outfitcode (bis ' + (CURSE_OUTFIT_WARTE_MS / 1000) + ' s)…', 'info'); return; }
  _pendingCurseOutfit = null;
  if (d.err) { showStatus('❌ ' + d.err, 'error'); return; }
  const ablage = d.ablegeFehler ? 'Curse-Item ließ sich nicht ablegen: ' + d.ablegeFehler
    : d.abgelegt ? 'Curse-Item abgelegt' : p.nurKopieren ? 'am Getragenen nichts geändert' : 'Curse-Item war nicht mehr angelegt';
  const teile = _curseOutfitTeile(d.code, p);
  if (!teile?.length) { showStatus('❌ Kein gültiger Outfitcode – nichts angezogen. ' + ablage, 'error'); return; }
  if (p.nurKopieren) { _curseCodeKopieren(d.code, ablage); return; }
  const code = _curseMitRaumSync(_oiBuildExecCode(LZString.compressToBase64(JSON.stringify(teile)), { ergaenzen: true }));
  if (!bcSend({ type: 'EXEC', code })) return;
  const curse = { craftName: p.craftName, hersteller: p.hersteller };
  _curseWaechterStart({
    name: d.curseName || p.craftName, soll: teile.map(t => [t.Group, t.Name]), curse, curseWeg: true,
    anwenden: () => bcSend({ type: 'EXEC', code: _curseAblegenCode(curse) + code }, true),
  });
  // kurz warten, sonst überschreibt die allgemeine EXEC_OK-Meldung diesen Hinweis sofort
  setTimeout(() => showStatus('✅ Outfit „' + (d.curseName || p.craftName) + '“ angezogen (' + teile.length + ' Items) – ' + ablage, 'success'), 400);
}

// Spiel-Code: genau dieses Curse-Item ablegen, falls es (wieder) getragen wird
function _curseAblegenCode(curse) {
  return '(function(){try{var k=' + JSON.stringify(curse) + ';'
    + 'Player.Appearance.filter(function(i){return i&&i.Craft&&i.Craft.Name===k.craftName&&i.Craft.MemberNumber===k.hersteller;})'
    + '.forEach(function(i){InventoryRemove(Player,i.Asset.Group.Name,false);});'
    + '}catch(e){console.warn("[BCU] Curse-Item ablegen:",e.message);}})();';
}

function _curseCodeKopieren(code, ablage) {
  const fertig = () => showStatus('📋 Outfitcode in der Zwischenablage – ' + ablage, 'success');
  // Die Antwort kommt erst nach dem Klick: verweigert der Browser das Kopieren, steht der Code markiert in einem Fenster
  const vonHand = () => { prompt('Outfitcode kopieren (Strg+C):', code); };
  try { navigator.clipboard.writeText(code).then(fertig, vonHand); } catch (e) { vonHand(); }
}

// ── Curse → Outfit-Profil speichern ─────────────────────────────────────
// Pending GET_CHAR_APPEARANCE callbacks: reqId → callback(items, name)
const _pendingOutfitSave = {};

// Convert a single BC Appearance item (from GET_CHAR_APPEARANCE response) to profile format
function _appearanceItemToProfile(item) {
  return {
    asset:      item.asset,
    group:      item.group,
    colors:     item.colors     ?? '#ffffff',
    craft:      item.craft      ?? null,
    lock:       item.lock       ?? null,
    tr:         item.tr         ?? {},
    lockMember: item.lockMember ?? null,
    property:   item.property   ?? null,   // full WCE/mod property snapshot
    difficulty: item.difficulty ?? null,
    // legacy separate fields kept for backward compat
    overridePriority: item.overridePriority ?? null,
    layerProperties:  item.layerProperties  ?? null,
  };
}

// Fallback: build a single-item profile from a CURSE_DB entry (when offline)
function _curseEntryToProfileItem(entry) {
  let col = entry.Farbe;
  if (typeof col === 'string' && col.includes(',')) col = col.split(',');
  if (!Array.isArray(col)) col = col ? [col] : ['#ffffff'];
  return {
    asset: entry.ItemName,
    group: _getEffectiveGruppe(entry, (entry.Besitzer?.Nummer ?? '') + ':' + entry.ItemName + ':' + entry.CraftName),
    colors: col, craft: entry.Craft || null,
    lock: null, tr: {},
    _fromCurse: true, _craftName: entry.CraftName || entry.ItemName
  };
}

// Hilfsfunktion: einzigartigen Profilnamen generieren
// Basis: "{craftName} - {ownerName}", bei Duplikat: "...v2", "...v3", ...
function _uniqueProfileName(base) {
  if (!PROFILES[base]) return base;
  let i = 2;
  while (PROFILES[base + 'v' + i]) i++;
  return base + 'v' + i;
}

// Core save helper – called after we have the item list (online or fallback)
// afterSave: optional callback, called after successful save (e.g. to apply default outfit)
// vomTragen: die Items wurden gerade aus dem getragenen Aussehen von DIR gelesen (nicht aus der Datenbank / von einem anderen Spieler)
// curseKeys: Curse-Einträge, aus denen gespeichert wird (für den Filter „Hat Outfit in Profile“)
function _doSaveProfile(items, defaultName, keepHairGroups, afterSave, vomTragen, curseKeys) {
  const suggested = _uniqueProfileName(defaultName);
  const name = prompt('Profil-Name:', suggested);
  if (!name?.trim()) return;
  const trimmed = name.trim();
  if (PROFILES[trimmed] && !confirm('Profil "' + trimmed + '" existiert bereits. Überschreiben?')) return;
  const verknuepft = [...new Set([...(PROFILES[trimmed]?.curseKeys || []), ...(curseKeys || [])])];
  PROFILES[trimmed] = {
    name: trimmed,
    date: new Date().toLocaleDateString('de-DE'),
    items,
    keepHairGroups: keepHairGroups?.length ? keepHairGroups : undefined,
    curseKeys: verknuepft.length ? verknuepft : undefined,
  };
  try {
    _saveProfiles();
    showStatus('✅ Profil "' + trimmed + '" gespeichert (' + items.length + ' Items) – nutzbar in Bot-Triggern!', 'success');
    const weiter = () => {
      if (typeof afterSave === 'function') afterSave();
      _autoBildPlanen(trimmed);   // klappt das Foto nicht, holt Auto-Bild es wie sonst nach (ein vorhandenes Bild wird nie ersetzt)
    };
    // Du trägst das Profil gerade: ERST fotografieren, DANN das Outfit wechseln (afterSave). Sonst wäre es schon weg (oder müsste
    // erst wieder angezogen werden). Nur wenn gerade nichts anderes aufnimmt und es noch kein Bild gibt.
    const frei = !_slideshowRunning && !_wheelGenRunning && !_osCaptureRunning && Object.keys(_pendingProfileCapture).length === 0;
    if (vomTragen && autoBildAn() && _connected && _gameOk(false) && _bildExistenzSicher('profile') && !_hatBild('profile', trimmed) && frei) {
      captureProfileScreenshot(trimmed, weiter);
    } else {
      weiter();
    }
  } catch(e) { showStatus('❌ Speichern fehlgeschlagen: ' + e.message, 'error'); }
}

// ── Bild automatisch beim Speichern (z. B. Craft & Curse → Outfit & Profile) ─────────────────────────────────────────
// Ein neu gespeichertes Profil bekommt gleich sein Bild. Es wird kurz gewartet (das Wiederherstellen deines Outfits nach
// dem Speichern läuft noch), dann – nacheinander, nie parallel zu einer anderen Aufnahme – lokal angezogen und fotografiert.
// Ein vorhandenes Bild wird dabei nie ersetzt. In den Einstellungen (Werkzeuge) abschaltbar.
const AUTOBILD_KEY = 'BC_AutoBild_v1';
const AUTOBILD_WARTE_MS = 5000;
const AUTOBILD_MAX_VERSUCHE = 20;      // 20 × 3 s, dann wird aufgegeben (das Profil bleibt ohne Bild; Auto-Screenshot holt es nach)
const _autoBildQueue = [];
let _autoBildTimer = null, _autoBildVersuche = 0;

function autoBildAn() { try { return localStorage.getItem(AUTOBILD_KEY) !== '0'; } catch (e) { return true; } }
function autoBildSetzen(an) {
  try { localStorage.setItem(AUTOBILD_KEY, an ? '1' : '0'); } catch (e) {}
  showStatus(an ? '📸 Neue Profile bekommen beim Speichern automatisch ein Bild' : '📸 Kein automatisches Bild beim Speichern', 'info');
}

function _autoBildPlanen(name) {
  if (!autoBildAn() || !PROFILES[name] || _hatBild('profile', name)) return;
  if (!_autoBildQueue.includes(name)) _autoBildQueue.push(name);
  if (!_autoBildTimer) { _autoBildVersuche = 0; _autoBildTimer = setTimeout(_autoBildSchritt, AUTOBILD_WARTE_MS); }
}

function _autoBildSchritt() {
  _autoBildTimer = null;
  if (!_autoBildQueue.length) return;
  // Nicht dazwischenfunken: läuft eine andere Aufnahme/Serie oder ist BC gerade nicht stabil, später noch einmal
  const belegt = _slideshowRunning || _wheelGenRunning || _osCaptureRunning || !_connected || !_gameOk(false) || !_bildExistenzSicher('profile')
    || Object.keys(_pendingProfileCapture).length > 0;
  if (belegt) {
    if (++_autoBildVersuche > AUTOBILD_MAX_VERSUCHE) { _autoBildQueue.length = 0; return; }
    _autoBildTimer = setTimeout(_autoBildSchritt, 3000);
    return;
  }
  const name = _autoBildQueue.shift();
  if (name && PROFILES[name] && !_hatBild('profile', name)) _profilBildAufnehmen(name, false);
  if (_autoBildQueue.length) { _autoBildVersuche = 0; _autoBildTimer = setTimeout(_autoBildSchritt, 3000); }
}
try {
  const _autoBildSync = () => { const c = document.getElementById('autoBildChk'); if (c) c.checked = autoBildAn(); };
  if (document.readyState !== 'loading') setTimeout(_autoBildSync, 0); else document.addEventListener('DOMContentLoaded', _autoBildSync);
} catch (e) {}

// ── Curse Standard-Outfit ─────────────────────────────────────────────────────
// Speichert das aktuell getragene Outfit (Player.Appearance) als LZString-Bundle.
// Nach jedem "💾 Profil"-Speichern im Curse-Tab wird es automatisch wieder ausgerüstet.
let CURSE_DEFAULT_OUTFIT_CODE = null;  // LZString-komprimiertes Appearance-Bundle
let CURSE_DEFAULT_OUTFIT_DATE = null;  // Datum als String für die Anzeige

// IDB-Schlüssel (v3 = IDB statt localStorage, Bundle-Format)
const _CURSE_DEFAULT_OUTFIT_IDB_KEY = 'BC_CURSE_DEFAULT_OUTFIT_v3';

// Beim Start aus IDB laden (async – Button wird nach dem Laden aktualisiert)
idbGet(_CURSE_DEFAULT_OUTFIT_IDB_KEY).then(function(d) {
  if (d && d.code) {
    CURSE_DEFAULT_OUTFIT_CODE = d.code;
    CURSE_DEFAULT_OUTFIT_DATE = d.date || null;
    _updateCurseDefaultOutfitBtn();
  }
});
// Alte localStorage-Einträge aufräumen
try { localStorage.removeItem('BC_CURSE_DEFAULT_OUTFIT_v1'); } catch {}
try { localStorage.removeItem('BC_CURSE_DEFAULT_OUTFIT_v2'); } catch {}

function _saveCurseDefaultOutfit() {
  if (CURSE_DEFAULT_OUTFIT_CODE) {
    idbSet(_CURSE_DEFAULT_OUTFIT_IDB_KEY, {
      code: CURSE_DEFAULT_OUTFIT_CODE,
      date: CURSE_DEFAULT_OUTFIT_DATE,
    });
  } else {
    idbSet(_CURSE_DEFAULT_OUTFIT_IDB_KEY, null);
  }
}

function _updateCurseDefaultOutfitBtn() {
  const btn = document.getElementById('curseDefaultOutfitBtn');
  if (!btn) return;
  if (CURSE_DEFAULT_OUTFIT_CODE) {
    btn.textContent = '🏠 Standard-Outfit ✓';
    btn.title = 'Standard-Outfit gespeichert am ' + (CURSE_DEFAULT_OUTFIT_DATE || '?')
      + '\nKlicken → aktuelles Outfit neu merken\nRechtsklick → entfernen';
    btn.style.background = 'rgba(52,211,153,0.15)';
    btn.style.borderColor = 'rgba(52,211,153,0.4)';
    btn.style.color = '#6ee7b7';
  } else {
    btn.textContent = '🏠 Standard-Outfit';
    btn.title = 'Klicken → aktuelles Outfit merken und nach jedem 💾 Profil automatisch ausrüsten';
    btn.style.background = '';
    btn.style.borderColor = '';
    btn.style.color = '';
  }
}

// Klick auf Button → aktuelles Outfit 1:1 per EXEC aus BC lesen und merken.
// CharacterAppearanceBundle(Player) gibt genau das Bundle zurück das BC intern verwendet
// und das CharacterAppearanceSetFromBundle (= _buildApplyCode) direkt wieder einlesen kann.
let _pendingDefaultOutfitCapture = null; // reqId
function captureAndSetCurseDefaultOutfit() {
  if (!_connected) { showStatus('❌ Nicht verbunden mit BC', 'error'); return; }
  const reqId = 'cdo_' + Date.now();
  _pendingDefaultOutfitCapture = reqId;
  const J_reqId = JSON.stringify(reqId);
  const code = '(function(){'
    + 'try{'
    + '  var bundle;'
    + '  if(typeof CharacterAppearanceBundle==="function"){'
    + '    bundle=CharacterAppearanceBundle(Player);'
    + '  }else{'
    // Fallback: manuell aus Player.Appearance
    + '    bundle=Player.Appearance.map(function(i){'
    + '      return{Group:i.Asset.Group.Name,Name:i.Asset.Name,Color:i.Color,'
    + '        Difficulty:i.Difficulty||0,Property:i.Property?JSON.parse(JSON.stringify(i.Property)):{}};'
    + '    });'
    + '  }'
    + '  var compressed=LZString.compressToBase64(JSON.stringify(bundle));'
    + '  window.__BCK_popupRef.postMessage({app:"BCKonfigurator",type:"DEFAULT_OUTFIT_DATA",'
    + '    reqId:' + J_reqId + ',data:compressed,count:bundle.length},"' + TOOL_ORIGIN + '");'
    + '}catch(e){'
    + '  window.__BCK_popupRef.postMessage({app:"BCKonfigurator",type:"DEFAULT_OUTFIT_DATA",'
    + '    reqId:' + J_reqId + ',err:e.message},"' + TOOL_ORIGIN + '");'
    + '}'
    + '})();';
  bcSend({ type: 'EXEC', code }, true);
  showStatus('⏳ Lese aktuelles Outfit…', 'info');
}

// Rechtsklick → Standard-Outfit entfernen
function clearCurseDefaultOutfit(e) {
  e.preventDefault();
  if (!CURSE_DEFAULT_OUTFIT_CODE) return;
  CURSE_DEFAULT_OUTFIT_CODE = null;
  CURSE_DEFAULT_OUTFIT_DATE = null;
  _saveCurseDefaultOutfit();
  _updateCurseDefaultOutfitBtn();
  showStatus('🗑️ Standard-Outfit entfernt', 'info');
}

// Wendet das Standard-Outfit an – wird nach erfolgreichem Profil-Speichern aufgerufen
function _applyCurseDefaultOutfit() {
  if (!CURSE_DEFAULT_OUTFIT_CODE) return;
  if (!_connected) { showStatus('⚠️ Standard-Outfit: nicht verbunden', 'info'); return; }
  try {
    const code = _curseMitRaumSync(_applyBundleWithSync(CURSE_DEFAULT_OUTFIT_CODE));
    if (!bcSend({ type: 'EXEC', code })) return;
    showStatus('🏠 Standard-Outfit ausgerüstet', 'success');
  } catch(e) {
    showStatus('❌ Standard-Outfit konnte nicht angewendet werden: ' + e.message, 'error');
  }
}
// ── Ende Standard-Outfit ──────────────────────────────────────────────────────

// Hilfsfunktion: Bundle anlegen + ServerSend (wie _oiBuildExecCode, aber ohne Prompt)
function _applyBundleWithSync(lzCode) {
  return '(function(){'
    + 'try{'
    + _buildApplyCode(lzCode, true)
    + '  setTimeout(function(){'
    + '    if(typeof ServerPlayerAppearanceSync==="function")ServerPlayerAppearanceSync();'
    + '    else if(typeof ServerSend==="function")ServerSend("AccountUpdate",{Appearance:Player.Appearance});'
    + '  },200);'
    + '}catch(e){console.error("[BCU] Ursprung-Apply Fehler:",e.message);}'
    + '})();';
}

// 🔄 Ursprung – Ursprungs-Outfit genau wie ein normales Profil ausführen
/* Safewort – fuehrt /safeworditem im BC-Chat aus.

   Bewusst OHNE Rueckfrage: ein Safewort muss sofort greifen, ein
   Bestaetigungsdialog wuerde genau den Zweck aushebeln.

   Der Befehl darf nicht ueber ServerSend('ChatRoomChat', ...) gehen – das
   landet direkt beim Server und BCs Befehls-Parser sieht ihn nie, der Slash-
   Befehl erschiene dann als blosser Text im Raum. Stattdessen genau der Weg,
   den BC beim Tippen selbst nimmt: Text in #InputChat legen und
   ChatRoomSendChat() aufrufen. Ein bereits angefangener Chat-Text wird vorher
   gesichert und danach zurueckgeschrieben. */
function curseSafewordItem() {
  if (!_connected) { showStatus('❌ Nicht verbunden', 'error'); return; }
  const code = '(function(){'
    + 'var _befehl="/safeworditem";'
    + 'try{'
    +   'var _inp=document.getElementById("InputChat");'
    +   'if(_inp&&typeof ChatRoomSendChat==="function"){'
    +     'var _vorher=_inp.value;'                       // angefangene Nachricht retten
    +     '_inp.value=_befehl;'
    +     'try{ChatRoomSendChat();}finally{'
    +       'if(_inp.value===_befehl||_inp.value==="")_inp.value=_vorher;'
    +     '}'
    +   '}'
    +   'else if(typeof CommandParse==="function"){CommandParse(_befehl);}'
    +   'else if(typeof ChatRoomSendChat==="function"){ChatRoomSendChat(_befehl);}'
    +   'else{throw new Error("Weder InputChat noch CommandParse verfügbar");}'
    +   'console.log("[BCU] Safewort gesendet:",_befehl);'
    + '}catch(e){console.error("[BCU] Safewort fehlgeschlagen:",e.message);}'
    + '})();';
  bcSend({ type: 'EXEC', code });
  showStatus('🛟 Safewort gesendet: /safeworditem', 'success');
}

// ── Dauer-Emote (Craft & Curse, obere Leiste) ─────────────────────────────
// Hält ein Symbol über dem Kopf (Gruppe „Emoticon“) dauerhaft an: Im Spiel-Tab läuft ein kleiner Wächter (alle 800 ms), der es neu setzt,
// sobald BC, ein Item oder ein Mod es wegnimmt oder überschreibt. Die Wahl bleibt gespeichert und wird nach jedem Verbinden neu gesetzt –
// erst nach der Spieler-Prüfung, und der Wächter gilt nur für den Account, bei dem er gestartet ist.
//  - Während einer Aufnahme (Sync-Sperre bzw. laufende Bilderserie) tut er nichts: dort gehört kein Symbol ins Bild.
//  - Jede Korrektur geht an den Server: höchstens alle 2 s, nach 5 in einer Minute nur noch alle 15 s (sonst ErrorRateLimited).
const DAUEREMOTE_KEY = 'BC_DauerEmote_v1';   // localStorage { an, emote, liste, raus } – raus: Entfernen steht noch aus

function _dauerEmoteName(n) { return typeof n === 'string' && n.length > 0 && n.length <= 60 ? n : ''; }
function dauerEmoteLesen() {
  try {
    const v = JSON.parse(localStorage.getItem(DAUEREMOTE_KEY) || 'null');
    if (v && typeof v === 'object') {
      const emote = _dauerEmoteName(v.emote);
      const an = v.an === true && !!emote;
      return { an, emote, liste: Array.isArray(v.liste) ? v.liste.filter(_dauerEmoteName) : [], raus: !an && v.raus === true };
    }
  } catch (e) {}
  return { an: false, emote: '', liste: [], raus: false };
}
function _dauerEmoteSpeichern(d) {
  try { localStorage.setItem(DAUEREMOTE_KEY, JSON.stringify(d)); }
  catch (e) { showStatus('⚠️ Dauer-Emote konnte nicht gespeichert werden: ' + e.message, 'error'); }
}
// Vorschlag, solange nichts gewählt ist: das Schloss, sonst der erste Eintrag
function _dauerEmoteVorschlag(namen) { return namen.find(n => n.toLowerCase().includes('lock')) || namen[0] || ''; }
// Alle Symbole, die BC selbst mitbringt (aus einem Spiel-Scan) – so ist die Auswahl auch ohne Verbindung vollständig.
// Neue und Mod-Symbole meldet das Spiel beim Verbinden (liste); sie stehen dann dahinter.
const DAUEREMOTE_STANDARD = {
  Afk: 'Abwesend', Brb: 'Gleich zurück', SOS: 'SOS', Whisper: 'Flüstern', Sleep: 'Schlafen', Hearts: 'Herzen', Tear: 'Träne',
  Hearing: 'Zuhören', Confusion: 'Verwirrt', Exclamation: 'Ausrufezeichen', Annoyed: 'Genervt', Read: 'Lesen', RaisedHand: 'Hand heben',
  Spectator: 'Zuschauen', ThumbsDown: 'Daumen runter', ThumbsUp: 'Daumen hoch', LoveRope: 'Liebe: Seil', LoveGag: 'Liebe: Knebel',
  LoveLock: 'Liebe: Schloss', Wardrobe: 'Kleiderschrank', Gaming: 'Zocken', Work: 'Arbeit', Shopping: 'Einkaufen', Coffee: 'Kaffee',
  Fork: 'Essen', Music: 'Musik', Car: 'Auto', Hanger: 'Kleiderbügel', Call: 'Anruf', Lightbulb: 'Idee', Warning: 'Warnung',
  BrokenHeart: 'Gebrochenes Herz', Drawing: 'Zeichnen', Coding: 'Programmieren', TV: 'Fernsehen', Bathing: 'Baden',
};
function _dauerEmoteAlle(d) { return [...new Set([...Object.keys(DAUEREMOTE_STANDARD), ...d.liste, d.emote].filter(Boolean))]; }
function _dauerEmoteText(n) {
  return Object.prototype.hasOwnProperty.call(DAUEREMOTE_STANDARD, n) ? DAUEREMOTE_STANDARD[n] + ' (' + n + ')' : n;
}

// Im Spiel-Tab: die Gruppe mit dem Symbol über dem Kopf
const _DAUEREMOTE_GRUPPE = 'function _gruppe(){try{return AssetGroup.find(function(g){'
  + 'return g.Family===Player.AssetFamily&&String(g.Name).toLowerCase().indexOf("emot")>=0;})||null;}catch(e){return null;}}';

function _dauerEmoteCode(emote) {
  return '(function(){'
    + 'var W=' + JSON.stringify(String(emote)) + ';'
    + 'if(window.__BCU_emoteTimer)clearInterval(window.__BCU_emoteTimer);'
    // ein von Hand in der Konsole gestartetes Wächter-Skript würde dagegenhalten
    + 'if(window._lockEmoteWatcher){clearInterval(window._lockEmoteWatcher);delete window._lockEmoteWatcher;}'
    + _DAUEREMOTE_GRUPPE
    + 'window.__BCU_emoteWunsch=W;'
    + 'var _wer=null,_zuletzt=0,_korr=[],_gen=window.__BCU_captureGen,_aufnahme=0,_gewarnt=false;'
    + 'function _hat(n){var i=InventoryGet(Player,n);return !!(i&&i.Property&&i.Property.Expression===W);}'
    + 'function _pruefen(){try{'
    +   'var t=Date.now();'
    // Aufnahme läuft → Finger weg (siehe _shotApplyUmhuellen). Eine hängengebliebene Serien-Marke blockiert höchstens 30 s.
    +   'if(window.__BCU_captureGen!==_gen){_gen=window.__BCU_captureGen;_aufnahme=t;}'
    +   'if(window.__BCU_sperreBis>t){_aufnahme=t;return;}'
    +   'if((window.__BCU_slideshowOrig||window.__BCU_wheelOrig)&&t-_aufnahme<30000)return;'
    +   'if(typeof Player==="undefined"||!Player||!Player.MemberNumber||!Array.isArray(Player.Appearance))return;'
    +   'if(_wer===null)_wer=Player.MemberNumber;'
    +   'if(Player.MemberNumber!==_wer)return;'
    +   'var g=_gruppe();if(!g||_hat(g.Name))return;'
    +   '_korr=_korr.filter(function(x){return t-x<60000;});'
    +   'if(t-_zuletzt<(_korr.length>=5?15000:2000))return;'
    +   '_zuletzt=t;_korr.push(t);'
    +   'if(typeof CharacterSetFacialExpression==="function")CharacterSetFacialExpression(Player,g.Name,W);'
    +   'if(_hat(g.Name))return;'
    // BC lehnt still ab oder ein Mod/Item blockiert das reguläre Setzen → direkt setzen
    +   'var i=InventoryGet(Player,g.Name);'
    +   'if(!i){var a=g.Asset&&g.Asset[0];if(a&&typeof InventoryWear==="function"){InventoryWear(Player,a.Name,g.Name);i=InventoryGet(Player,g.Name);}}'
    +   'if(!i)return;'
    +   'i.Property=i.Property||{};i.Property.Expression=W;'
    +   'CharacterRefresh(Player,false);'
    +   'if(typeof ChatRoomCharacterExpressionUpdate==="function"&&CurrentScreen==="ChatRoom")ChatRoomCharacterExpressionUpdate(Player,g.Name);'
    + '}catch(e){if(!_gewarnt){_gewarnt=true;console.warn("[BCU] Dauer-Emote:",e.message);}}}'
    + '_pruefen();'
    + 'window.__BCU_emoteTimer=setInterval(_pruefen,800);'
    + '})();';
}

// direkt = der Nutzer hat ausgeschaltet: Symbol wegnehmen (auch das eines Konsolen-Skripts).
// Sonst (beim Verbinden): nur einen eigenen, noch laufenden Wächter beenden und nur dessen Symbol wegnehmen.
function _dauerEmoteAusCode(direkt) {
  return '(function(){try{'
    + 'var W=window.__BCU_emoteWunsch,lief=!!window.__BCU_emoteTimer;'
    + 'if(lief){clearInterval(window.__BCU_emoteTimer);window.__BCU_emoteTimer=null;}'
    + 'window.__BCU_emoteWunsch=null;'
    + (direkt ? 'if(window._lockEmoteWatcher){clearInterval(window._lockEmoteWatcher);delete window._lockEmoteWatcher;}'
              : 'if(!lief)return;')
    + _DAUEREMOTE_GRUPPE
    + 'function _weg(){try{'
    +   'if(window.__BCU_emoteTimer)return;'                                       // inzwischen wieder eingeschaltet
    +   'if(window.__BCU_sperreBis>Date.now()){setTimeout(_weg,500);return;}'      // Aufnahme läuft → danach
    +   'var g=_gruppe(),n=g?g.Name:"Emoticon";'
    +   (direkt ? '' : 'var i=InventoryGet(Player,n);if(!i||!i.Property||i.Property.Expression!==W)return;')
    +   'if(typeof CharacterSetFacialExpression==="function")CharacterSetFacialExpression(Player,n,null);'
    + '}catch(e){console.warn("[BCU] Dauer-Emote aus:",e.message);}}'
    + '_weg();'
    + '}catch(e){console.warn("[BCU] Dauer-Emote aus:",e.message);}})();';
}

// Die Namen der Symbole kommen aus dem Spiel (auch die von Mods). Wartet notfalls, bis BC die Assets geladen hat.
function _dauerEmoteListeCode() {
  return '(function(){var n=0;'
    + _DAUEREMOTE_GRUPPE
    + 'function _senden(){try{'
    +   'var g=_gruppe(),l=[];'
    +   'var dazu=function(x){if(typeof x==="string"&&x&&l.indexOf(x)<0)l.push(x);};'
    +   'if(g){(g.AllowExpression||[]).forEach(dazu);'
    +     '(g.Asset||[]).forEach(function(a){((a&&a.AllowExpression)||[]).forEach(dazu);if(a&&a.Name!==g.Name)dazu(a.Name);});}'
    +   'if(l.length){window.__BCK_popupRef.postMessage({app:"BCKonfigurator",type:"DAUEREMOTE_LISTE",liste:l},"' + TOOL_ORIGIN + '");return;}'
    + '}catch(e){}'
    + 'if(++n<30)setTimeout(_senden,2000);}'
    + '_senden();})();';
}

function dauerEmoteListeLaden() {
  if (!_connected) return false;
  return bcSend({ type: 'EXEC', code: _dauerEmoteListeCode() }, true);
}
// Den gespeicherten Stand in den Spiel-Tab bringen
function dauerEmoteAnwenden() {
  if (!_connected) return false;
  const d = dauerEmoteLesen();
  if (!d.emote) return false;   // nie benutzt → nichts anfassen
  const ok = bcSend({ type: 'EXEC', code: d.an ? _dauerEmoteCode(d.emote) : _dauerEmoteAusCode(d.raus) }, true);
  if (ok && d.raus) { d.raus = false; _dauerEmoteSpeichern(d); }
  return ok;
}
let _dauerEmoteOffen = false;   // nach dem Verbinden: Liste holen und Stand setzen, sobald der Spieler geprüft ist
function _dauerEmoteVerbunden() {
  if (!_dauerEmoteOffen) return;
  _dauerEmoteOffen = false;
  dauerEmoteListeLaden();
  dauerEmoteAnwenden();
}

function dauerEmoteUmschalten() {
  const d = dauerEmoteLesen();
  if (!d.an) {
    const sel = document.getElementById('dauerEmoteSelect');
    d.emote = _dauerEmoteName(sel && sel.value) || d.emote || _dauerEmoteVorschlag(_dauerEmoteAlle(d));
  }
  d.an = !d.an;
  const ok = _connected && bcSend({ type: 'EXEC', code: d.an ? _dauerEmoteCode(d.emote) : _dauerEmoteAusCode(true) });
  d.raus = !d.an && !ok;
  _dauerEmoteSpeichern(d);
  _dauerEmoteZeigen();
  showStatus(d.an ? '😀 Dauer-Emote an: ' + _dauerEmoteText(d.emote) + (ok ? '' : ' (wird beim Verbinden gesetzt)')
                  : '⏹ Dauer-Emote aus' + (ok ? '' : ' (wird beim Verbinden entfernt)'), ok ? 'success' : 'info');
}
function dauerEmoteWaehlen(name) {
  const emote = _dauerEmoteName(name);
  if (!emote) return;
  const d = dauerEmoteLesen();
  d.emote = emote;
  _dauerEmoteSpeichern(d);
  _dauerEmoteZeigen();
  if (!d.an) return;
  const ok = _connected && bcSend({ type: 'EXEC', code: _dauerEmoteCode(emote) });
  showStatus('😀 Dauer-Emote: ' + _dauerEmoteText(emote) + (ok ? '' : ' (wird beim Verbinden gesetzt)'), ok ? 'success' : 'info');
}
function dauerEmoteAuswahlFokus() {
  if (!dauerEmoteLesen().liste.length) dauerEmoteListeLaden();
}
function _dauerEmoteZeigen() {
  const d = dauerEmoteLesen();
  const sel = document.getElementById('dauerEmoteSelect');
  if (sel) {
    const namen = _dauerEmoteAlle(d);
    sel.innerHTML = namen.map(n => '<option value="' + escHtml(n) + '">' + escHtml(_dauerEmoteText(n)) + '</option>').join('');
    sel.value = d.emote || _dauerEmoteVorschlag(namen);
  }
  const schalter = document.getElementById('dauerEmoteSchalter');
  if (schalter) {
    schalter.setAttribute('aria-checked', d.an ? 'true' : 'false');
    schalter.title = d.an ? 'An: „' + _dauerEmoteText(d.emote) + '“ bleibt dauerhaft. Klicken → ausschalten und Symbol entfernen'
                          : 'Aus. Klicken → das gewählte Symbol dauerhaft über deinem Kopf halten';
  }
}
try {
  if (document.readyState !== 'loading') setTimeout(_dauerEmoteZeigen, 0); else document.addEventListener('DOMContentLoaded', _dauerEmoteZeigen);
} catch (e) {}

function curseRestoreUrsprung() {
  if (!_connected) { showStatus('❌ Nicht verbunden', 'error'); return; }
  if (!_preCurseSnapshotCode || !PROFILES[_URSPRUNG_PROFILE_KEY]) {
    showStatus('⚠️ Kein Ursprungs-Outfit gespeichert – erst einen Curse per 👤 anwenden', 'info');
    return;
  }
  if (_ursprungAnziehen(false)) showStatus('🔄 Ursprungs-Outfit wiederhergestellt', 'success');
  else showStatus('❌ Kein Code generiert – Cache geladen?', 'error');
}

// Zieht das gesicherte Ursprungs-Outfit DIR an (auch wenn im Outfit-Tab ein anderer Spieler gewählt ist); pruefen: danach nachsehen.
// false, wenn kein Code gebaut werden kann (z. B. ohne Item-Cache) – dann bleibt die Sicherung erhalten.
function _ursprungAnziehen(pruefen) {
  const gesichert = PROFILES[_URSPRUNG_PROFILE_KEY];
  if (!_preCurseSnapshotCode || !gesichert || !Object.keys(CACHE).length) return false;
  const ziel = _outfitTargetNum;
  let outfit = null;
  try {
    _outfitTargetNum = null;
    loadProfile(_URSPRUNG_PROFILE_KEY);
    outfit = _outfitCodeBauen({});
  } finally { _outfitTargetNum = ziel; }
  if (!outfit) return false;
  const code = '(function(){\n' + outfit + '\n})();';
  const soll = gesichert.items.map(i => [i.group, i.asset]);
  if (!bcSend({ type: 'EXEC', code })) return false;
  _ursprungAblaufStarten();   // Sicherung noch 2 Minuten behalten
  if (pruefen) _curseWaechterStart({ name: 'Ursprungs-Outfit', soll, ganz: true, anwenden: () => bcSend({ type: 'EXEC', code }, true) });
  return true;
}

// Request full Appearance for ownerNum, then call cb(items, charName)
// Falls back to CURSE_DB-only if not connected
// afterSave: optional callback forwarded to _doSaveProfile (e.g. _applyCurseDefaultOutfit)
function _fetchOutfitAndSave(ownerNum, defaultName, fallbackItems, afterSave, curseKeys) {
  if (!_connected) {
    if (!fallbackItems?.length) { showStatus('❌ Nicht verbunden und keine lokalen Daten', 'error'); return; }
    showStatus('⚠️ Nicht verbunden – nur Curse-Items aus DB gespeichert', 'info');
    _doSaveProfile(fallbackItems, defaultName, undefined, afterSave, false, curseKeys);
    return;
  }

  const reqId  = 'os_' + Date.now();
  const tgtNum = ownerNum ? Number(ownerNum) : null;

  _pendingOutfitSave[reqId] = function(items, charName) {
    if (!items?.length) {
      if (fallbackItems?.length) {
        showStatus('⚠️ Outfit leer – Fallback auf Curse-Einträge', 'info');
        _doSaveProfile(fallbackItems, defaultName, undefined, afterSave, false, curseKeys);
      } else {
        showStatus('❌ Keine Items erhalten', 'error');
      }
      return;
    }
    const { filteredItems, keepHairGroups, ponyWeg } = _applyHairBaseline(items);
    // ponyWeg: am Körper sitzt noch der Pony – das Bild entsteht dann erst vom gespeicherten Profil
    _doSaveProfile(filteredItems.map(_appearanceItemToProfile), defaultName, keepHairGroups, afterSave, !tgtNum && !ponyWeg, curseKeys);
  };

  bcSend({ type: 'GET_CHAR_APPEARANCE', memberNum: tgtNum, reqId });
  showStatus('⏳ Lese Outfit aus BC…', 'info');
}

// Scan Outfit Button im Outfit-Tab
function scanOutfitAndSave() {
  if (!_connected) { showStatus('❌ Nicht verbunden mit BC', 'error'); return; }
  const reqId  = 'os_scan_' + Date.now();
  const tgtNum = _outfitTargetNum ?? null;
  const defaultName = tgtNum
    ? ('Scan - ' + (_lastRoomMembers.find(m => m.num === tgtNum)?.name || ('#' + tgtNum)))
    : 'Scan - Player';

  _pendingOutfitSave[reqId] = function(items) {
    if (!items?.length) { showStatus('❌ Keine Items erhalten', 'error'); return; }
    const { filteredItems, keepHairGroups, ponyWeg } = _applyHairBaseline(items);
    _doSaveProfile(filteredItems.map(_appearanceItemToProfile), defaultName, keepHairGroups, undefined, !tgtNum && !ponyWeg);
    if (_activeTab === 'outfit') renderProfileList();   // die Antwort aus dem Spiel kommt asynchron – der Tab kann inzwischen verlassen sein
  };

  bcSend({ type: 'GET_CHAR_APPEARANCE', memberNum: tgtNum, reqId });
  showStatus('⏳ Scanne Outfit aus BC…', 'info');
}
// ── Stille Version: kein prompt(), Name 1:1 aus CraftName - OwnerName ────────
// Erstellt einen Fingerprint aus Items: sortiertes "group:asset" Set
function _ctItemFingerprint(items) {
  return (items || [])
    .map(i => ((i.group || i.Group || '') + ':' + (i.asset || i.Name || '')).toLowerCase())
    .filter(s => s !== ':')
    .sort()
    .join('|');
}

// Fingerprint des Standard-Outfits aus CURSE_DEFAULT_OUTFIT_CODE
function _ctStdOutfitFingerprint() {
  if (!CURSE_DEFAULT_OUTFIT_CODE) return null;
  try {
    const raw = LZString.decompressFromBase64(CURSE_DEFAULT_OUTFIT_CODE);
    const arr = JSON.parse(raw);
    if (!Array.isArray(arr)) return null;
    return _ctItemFingerprint(arr);
  } catch(e) { return null; }
}

function _curseSaveAsProfileSilent(dbKey, afterSave) {
  const entry = CURSE_DB[dbKey];
  if (!entry) { showStatus('❌ Curse-Eintrag nicht gefunden: ' + dbKey, 'error'); return; }
  _curseWaechterStopp();   // gespeichert wird das Getragene – ab jetzt nichts mehr nachziehen

  const craftName   = entry.CraftName || entry.ItemName || 'Curse';
  const ownerName   = entry.Besitzer?.Name || (entry.Besitzer?.Nummer ? '#' + entry.Besitzer.Nummer : 'Player');
  const baseName    = craftName + ' - ' + ownerName;
  const profileName = _uniqueProfileName(baseName);

  // Curse kam, Outfit gleich wie Standard → in Check-Liste
  const _addToCheck = () => {
    _ctCheckAdd(dbKey, craftName, ownerName);
    showStatus('☑️ Curse ohne Outfit-Änderung — "' + baseName + '" in Check-Liste', 'info');
    if (typeof afterSave === 'function') afterSave();
  };

  const _save = (items, keepHairGroups) => {
    PROFILES[profileName] = {
      name:  profileName,
      date:  new Date().toLocaleDateString('de-DE'),
      items,
      keepHairGroups: keepHairGroups?.length ? keepHairGroups : undefined,
      curseKeys: [dbKey],
    };
    _saveProfiles();
    if (_activeTab === 'outfit') renderProfileList();   // läuft aus Craft & Curse / dem Bot-Takt heraus, nicht im Profil-Tab
    showStatus('✅ Profil "' + profileName + '" gespeichert (' + items.length + ' Items)', 'success');
    if (typeof afterSave === 'function') afterSave();
  };

  // Outfit-Flag setzen
  if (!CURSE_OUTFIT_FLAGS[dbKey]) {
    CURSE_OUTFIT_FLAGS[dbKey] = Date.now();
    _saveCurseOutfitFlags();
  }

  if (!_connected) {
    _save([_curseEntryToProfileItem(entry)], undefined);
    return;
  }

  const reqId = 'ct_save_' + Date.now();
  _pendingOutfitSave[reqId] = function(items) {
    if (!items?.length) {
      _addToCheck();
      return;
    }
    // Vergleich VOR _applyHairBaseline: Haar-Items sind im Standard-Outfit-Bundle enthalten,
    // werden aber durch _applyHairBaseline entfernt → Fingerprints würden nie übereinstimmen.
    const stdFp = _ctStdOutfitFingerprint();
    if (stdFp) {
      const rawFp = _ctItemFingerprint(items.map(_appearanceItemToProfile));
      if (stdFp === rawFp) {
        _addToCheck();
        return;
      }
    }
    const { filteredItems, keepHairGroups } = _applyHairBaseline(items);
    _save(filteredItems.map(_appearanceItemToProfile), keepHairGroups);
  };
  bcSend({ type: 'GET_CHAR_APPEARANCE', memberNum: null, reqId });
  showStatus('⏳ Outfit wird ausgelesen für "' + baseName + '"…', 'info');
}

// Button: 💾 Profil (pro Curse-Zeile) → Profil speichern, dann Mein Outfit wiederherstellen
function curseSaveAsProfile(rowIdOrDbKey) {
  const dbKey = _curseEntryMap[rowIdOrDbKey] ?? rowIdOrDbKey;
  const entry = CURSE_DB[dbKey];
  if (!entry) { showStatus('❌ Eintrag nicht gefunden', 'error'); return; }
  _curseWaechterStopp();   // gespeichert wird das Getragene – ab jetzt nichts mehr nachziehen
  // Auto-Flag setzen
  if (!CURSE_OUTFIT_FLAGS[dbKey]) {
    CURSE_OUTFIT_FLAGS[dbKey] = Date.now();
    _saveCurseOutfitFlags();
    const row = document.getElementById(rowIdOrDbKey);
    if (row) {
      row.classList.add('outfit-flagged');
      const cell = row.querySelector('.cg-outfit');
      if (cell) cell.innerHTML = '<button class="curse-outfit-btn on" style="pointer-events:none">👗 Outfit</button>';
    }
  }
  const craftName = entry.CraftName || entry.ItemName || 'Curse';
  const ownerName = entry.Besitzer?.Name || (entry.Besitzer?.Nummer ? '#' + entry.Besitzer.Nummer : 'Player');
  const defaultName = craftName + ' - ' + ownerName;

  // Nach dem Speichern: Mein Outfit wiederherstellen (falls Snapshot da), sonst Standard-Outfit
  const afterSave = () => {
    if (_connected && _ursprungAnziehen(true)) showStatus('👗 Mein Outfit wiederhergestellt', 'success');
    else _applyCurseDefaultOutfit();
  };

  _fetchOutfitAndSave(null, defaultName, [_curseEntryToProfileItem(entry)], afterSave, [dbKey]);
}

// Button: 💾 Alle speichern (Owner-Header) → "{OwnerName} Outfit" (Sammlung mehrerer Items)
function curseSaveAllAsProfile(ownerNum) {
  _curseWaechterStopp();
  const entries = Object.entries(CURSE_DB)
    .filter(([, e]) => String(e.Besitzer?.Nummer ?? '') === String(ownerNum))
    .map(([, e]) => e);
  const ownerName = entries[0]?.Besitzer?.Name || ('#' + ownerNum);
  // Auto-Flag alle Einträge dieses Owners
  let flagged = 0;
  for (const e of entries) {
    const k = (e.Besitzer?.Nummer ?? '') + ':' + e.ItemName + ':' + e.CraftName;
    if (!CURSE_OUTFIT_FLAGS[k]) { CURSE_OUTFIT_FLAGS[k] = Date.now(); flagged++; }
  }
  if (flagged > 0) _saveCurseOutfitFlags();
  const defaultName = ownerName + ' Outfit';
  _fetchOutfitAndSave(null, defaultName, entries.map(_curseEntryToProfileItem), _applyCurseDefaultOutfit);
}

// ── Export / Import ───────────────────────────────────
// Gesammelte Caches für Export
let _exportLscgCache  = null;
let _exportCraftCache = null;

function _tryFinishExport() {
  if (_exportLscgCache === null || _exportCraftCache === null) return; // warten bis beide da
  const mergedLscg  = Object.assign({}, CURSE_CACHE_LSCG, _exportLscgCache);
  const mergedCraft = Object.assign({}, CURSE_DB, _exportCraftCache);
  Object.assign(CURSE_CACHE_LSCG, _exportLscgCache);
  Object.assign(CURSE_DB, _exportCraftCache);
  _saveCurseDB();
  const payload = {
    _meta: { exportedAt: new Date().toISOString(), version: 3 },
    database: mergedCraft,
    lscgTable: CURSE_LSCG,
    lscgCache: mergedLscg,
    comments: CURSE_COMMENTS,
  };
  _exportLscgCache = null; _exportCraftCache = null;
  const blob = new Blob([JSON.stringify(payload)], {type:'application/json'});
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement('a');
  a.href = url; a.download = 'CurseScanner_' + new Date().toISOString().slice(0,10) + '.json';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  showStatus('✅ Export: ' + Object.keys(mergedCraft).length + ' Crafts, ' + Object.keys(mergedLscg).length + ' LSCG-Cache-Einträge', 'success');
}

function curseExport() {
  if (!Object.keys(CURSE_DB).length) { showStatus('❌ Nichts zum Exportieren', 'error'); return; }
  if (_connected) {
    showStatus('⏳ Lade Cache aus BC...', 'info');
    _pendingExport = true;
    _exportLscgCache  = null;
    _exportCraftCache = null;
    bcSend({ type: 'GET_LSCG_CACHE' });
    bcSend({ type: 'GET_CRAFT_CACHE' });
  } else {
    _exportLscgCache  = {};
    _exportCraftCache = {};
    _tryFinishExport();
  }
}

function curseImport() {
  const inp = document.createElement('input');
  inp.type = 'file'; inp.accept = '.json';
  inp.onchange = e => {
    const r = new FileReader();
    r.onload = ev => {
      try {
        const d = JSON.parse(ev.target.result);
        // Ergaenzen statt ersetzen. Frueher stand hier  CURSE_DB = d.database ,
        // womit eine Teil-Datei den gesamten ueber Monate gewachsenen Bestand
        // geloescht hat – ohne Warnung und ohne Weg zurueck.
        const _vorher = Object.keys(CURSE_DB).length;
        const _neueDb = d.database ?? d;
        let _dazu = 0;
        for (const [k, v] of Object.entries(_neueDb || {})) {
          if (!CURSE_DB[k]) { CURSE_DB[k] = v; _dazu++; }
        }
        if (d.lscgTable) Object.assign(CURSE_LSCG, d.lscgTable);
        if (d.lscgCache) Object.assign(CURSE_CACHE_LSCG, d.lscgCache);
        if (d.comments) Object.assign(CURSE_COMMENTS, d.comments);
        _saveCurseComments();
        _saveCurseDB();
        if (d.favourites) { d.favourites.forEach(k => CURSE_FAVOURITES.add(k)); _saveCurseFavourites(); }
        // Daten gespeichert -> Erfolg melden BEVOR Render (Render-Fehler sollen Import nicht blockieren)
        showStatus('✅ Import: ' + _dazu + ' neue Crafts ergänzt (vorher ' + _vorher
          + ', jetzt ' + Object.keys(CURSE_DB).length + ')', 'success');
        // BC updaten
        if (_connected && Object.keys(CURSE_DB).length > 0) {
          bcSend({ type: 'LOAD_CURSE_DB', database: CURSE_DB }, true);
          if (Object.keys(CURSE_CACHE_LSCG).length > 0) bcSend({ type: 'LOAD_LSCG_CACHE', cache: CURSE_CACHE_LSCG }, true);
          bcSend({ type: 'LOAD_CRAFT_CACHE', cache: CURSE_DB }, true);
        }
        // Render separat (Fehler hier sollen Erfolg nicht rueckgaengig machen)
        try { _updateCurseStats(); } catch(e) { console.warn('[Curse Import] stats render error:', e); }
        try { if (_activeTab === 'curse') renderCurseTab(); } catch(e) { console.warn('[Curse Import] tab render error:', e); }
      } catch (err) { showStatus('❌ Import fehlgeschlagen: ' + err.message, 'error'); }
    };
    r.readAsText(e.target.files[0]);
  };
  inp.click();
}

// ── Gruppen-Editor ───────────────────────────────────────────
// cellEl hat data-dbkey gesetzt — kein String-Escaping-Bug mehr
function _openCurseGruppeEditor(cellEl) {
  const dbKey = cellEl.dataset.dbkey;
  if (!dbKey) return;
  // Toggle: schon offen → schließen
  if (cellEl.querySelector('.grp-editor')) { _closeGruppeEditor(cellEl); return; }

  const entry = CURSE_DB[dbKey];
  if (!entry) return;
  const current = _getEffectiveGruppe(entry, dbKey);

  const knownGroups = [...new Set(
    Object.entries(CURSE_DB).map(([k,e]) => _getEffectiveGruppe(e,k)).filter(g => g && g !== 'UNBEKANNT')
  )].sort();

  cellEl.innerHTML =
    '<div class="grp-editor" onclick="event.stopPropagation()">'
    + '<select onchange="this.nextElementSibling.value=this.value">'
    + '<option value="">— Gruppe wählen —</option>'
    + knownGroups.map(g => '<option value="' + escHtml(g) + '"' + (g === current ? ' selected' : '') + '>' + escHtml(g) + '</option>').join('')
    + '</select>'
    + '<input type="text" placeholder="Oder eigene Gruppe..." value="' + (current !== 'UNBEKANNT' ? escHtml(current) : '') + '" '
    + 'onkeydown="if(event.key===\'Enter\') setCurseGruppe(this.closest(\'[data-dbkey]\').dataset.dbkey, this.value.trim(), this.closest(\'[data-dbkey]\'))" />'
    + '<div class="grp-editor-btns">'
    + '<button class="grp-save-btn" onclick="setCurseGruppe(this.closest(\'[data-dbkey]\').dataset.dbkey, this.closest(\'.grp-editor\').querySelector(\'input\').value.trim(), this.closest(\'[data-dbkey]\'))">✓ Speichern</button>'
    + '<button class="grp-cancel-btn" onclick="_closeGruppeEditor(this.closest(\'[data-dbkey]\'))">✕</button>'
    + '</div>'
    + '</div>';

  setTimeout(() => cellEl.querySelector('input')?.focus(), 0);
}

function _closeGruppeEditor(cellEl) {
  const dbKey = cellEl?.dataset?.dbkey;
  const entry = dbKey ? CURSE_DB[dbKey] : null;
  if (!entry) return;
  const eg  = _getEffectiveGruppe(entry, dbKey);
  const unk = eg === 'UNBEKANNT';
  const ovr = !!CURSE_GRUPPE_OVERRIDES[dbKey];
  cellEl.className = 'cg-grp' + (unk ? ' grp-unknown' : '');
  cellEl.innerHTML = escHtml(eg) + (unk ? ' <span class="grp-edit-hint">\u270F\uFE0F</span>' : (ovr ? ' <span class="grp-edit-hint">\uD83D\uDCCC</span>' : ''));
}

function setCurseGruppe(dbKey, value, cellEl) {
  if (!dbKey) return;
  const trimmed = (value || '').trim();
  if (!trimmed) { showStatus('⚠️ Bitte eine Gruppe eingeben', 'info'); return; }
  if (trimmed !== 'UNBEKANNT') {
    CURSE_GRUPPE_OVERRIDES[dbKey] = trimmed;
  } else {
    delete CURSE_GRUPPE_OVERRIDES[dbKey];
  }
  _saveCurseGruppeOverrides();
  if (cellEl) _closeGruppeEditor(cellEl);
  _populateSlotFilter();
  showStatus('\u2705 Gruppe gesetzt: ' + trimmed, 'success');
}

// Entfernt jedes „Neu“-Badge. Gecurste Items: Scan-Zeit weg – der nächste Fund im Raum setzt sie wieder. Übrige: als gesehen merken.
function curseNeuEntfernen() {
  let count = 0, cursed = 0, normal = 0;
  for (const dbKey in CURSE_DB) {
    const e = CURSE_DB[dbKey];
    if (!_isNeu(e)) continue;
    count++;
    if (e.IstCursed) { delete e.ZuletztGescannt; cursed++; }
    else { CURSE_NEU_WEG.add(_curseNeuKey(e)); normal++; }
  }
  if (!count) { showStatus('ℹ️ Nichts ist als „Neu“ markiert', 'info'); return; }
  if (cursed) _saveCurseDB();
  if (normal) idbSet(CURSE_NEU_WEG_KEY, [...CURSE_NEU_WEG]);
  if (_activeTab === 'curse') renderCurseTab();
  showStatus('✅ „Neu“ bei ' + count + ' Einträgen entfernt', 'success');
}

function curseClear() {
  const total = Object.keys(CURSE_DB).length;
  if (!total) { showStatus('ℹ️ Datenbank ist bereits leer', 'info'); return; }
  if (!confirm('Alle ' + total + ' Einträge löschen?\nDanach kannst du neu scannen oder importieren.')) return;
  CURSE_DB         = {};
  CURSE_LSCG       = {};
  CURSE_CACHE_LSCG = {};
  _curseVollHolen  = false;   // Geleertes nicht sofort wieder aus dem Spiel zurückholen
  _saveCurseDB();
  CURSE_NEU_WEG.clear();   // ein frischer Bestand beginnt wieder mit „Neu“
  idbSet(CURSE_NEU_WEG_KEY, []);
  _updateCurseStats();
  renderCurseTab();
  showStatus('🗑️ Datenbank geleert', 'success');
}

// ── Load curse DB + comments + favourites from IndexedDB on startup ────
(async function() {
  try {
    for (const key of ['BC_CURSE_DB_v1', 'BC_CURSE_COMMENTS_v1', 'BC_CURSE_FAV_v1']) {
      const lsRaw = localStorage.getItem(key);
      if (lsRaw) {
        const existing = await idbGet(key);
        // Nur aufraeumen, wenn der Bestand auch wirklich in der IDB liegt
        if (existing || await idbSet(key, JSON.parse(lsRaw))) localStorage.removeItem(key);
        else console.warn('[IDB] Migration verschoben, localStorage bleibt:', key);
      }
    }
    _curseDBLaedt = true;
    const d = await idbGet('BC_CURSE_DB_v1');
    _ladeMarke('Curse-DB gelesen');
    if (d) {
      // Immer ergänzend: Gespeichertes füllt auf, was schon (frisch aus dem Spiel) im Speicher steht, bleibt. Nie überspringen –
      // sonst würde beim nächsten Speichern nur der kleine Live-Ausschnitt den ganzen Bestand ersetzen.
      CURSE_DB         = Object.assign({}, d.database  ?? {}, CURSE_DB);
      CURSE_LSCG       = Object.assign({}, d.lscgTable ?? {}, CURSE_LSCG);
      CURSE_CACHE_LSCG = Object.assign({}, d.lscgCache ?? {}, CURSE_CACHE_LSCG);
      _updateCurseStats();
      console.log('[BCK-Popup] Curse DB geladen: ' + Object.keys(CURSE_DB).length + ' Crafts, ' + Object.keys(CURSE_OUTFIT_FLAGS).length + ' Outfit-Flags');
      // Always restore favourites + outfitFlags from IDB (they merge, don't overwrite)
      if (d.favourites)   d.favourites.forEach(k => CURSE_FAVOURITES.add(k));
      if (d.outfitFlags && typeof d.outfitFlags === 'object') Object.assign(CURSE_OUTFIT_FLAGS, d.outfitFlags);
    }
    const comments = await idbGet('BC_CURSE_COMMENTS_v1');
    if (comments) Object.assign(CURSE_COMMENTS, comments);
    const favs = await idbGet('BC_CURSE_FAV_v1');
    if (Array.isArray(favs)) favs.forEach(k => CURSE_FAVOURITES.add(k));
    const neuWeg = await idbGet(CURSE_NEU_WEG_KEY);
    if (Array.isArray(neuWeg)) neuWeg.forEach(k => CURSE_NEU_WEG.add(k));
    // Fallback: separaten Outfit-Key prüfen (für ältere gespeicherte Daten)
    const outfitFlags = await idbGet('BC_CURSE_OUTFIT_v1');
    if (outfitFlags && typeof outfitFlags === 'object') Object.assign(CURSE_OUTFIT_FLAGS, outfitFlags);
    // Gruppen-Overrides laden
    const gruppeOverrides = await idbGet('BC_CURSE_GRUPPE_v1');
    if (gruppeOverrides && typeof gruppeOverrides === 'object') Object.assign(CURSE_GRUPPE_OVERRIDES, gruppeOverrides);
    // Erst rendern nachdem ALLE Daten geladen sind. Die Slot-Liste wird bisher nur durch einen Scan befüllt –
    // nach einem Neustart wäre sie leer (und ein Start-Slot aus den Einstellungen wirkungslos).
    // (Die Liste selbst nur zeichnen, wenn der Tab gerade offen ist; sonst baut ihn switchTab beim Öffnen auf – nicht schon beim Start im versteckten Tab.)
    if (document.getElementById('curseBody') && Object.keys(CURSE_DB).length) { _populateSlotFilter(); if (_activeTab === 'curse') renderCurseTab(); }
    if (_curseDBIstLeer()) _curseVollHolen = true;   // neuer Browser / noch nie gespeichert: einmal alles aus dem Spiel holen
    // War die Verbindung schneller als dieses Laden, ging der LSCG-Cache beim PONG leer raus – jetzt nachholen
    _pushLscgCacheToBC();
  } catch(e) { console.warn('[BCK-Popup] Curse IDB load error:', e); }
  finally { _curseDBLaedt = false; }
})();

// ── Bridge-Konsumenten: APP, bcSend, onBridgeMessage, _connected/_bcOrigin usw. liefert bridge.js (SPLIT-02/03) ──
// Tool-eigene Origin für injizierten Code (STAB-05): im Tool-Fenster berechnet und als Literal in die
// EXEC-Zeichenketten eingebettet — im Spiel-Tab darf die Location des Popup-Fensters nicht gelesen
// werden (Cross-Origin, SecurityError). Einzige Tool-seitige Origin-Definition (STAB-06); bot-engine.js
// und bot-ui.js nutzen dieses Global.
const TOOL_ORIGIN = window.location.origin;


// ── EXEC-Log (STAB-08) ──────────────────────────────────────────────────
// Betriebs-Telemetrie, KEIN Scan-Datensatz: der Ringpuffer verwirft nur
// eigene Log-Einträge (älteste zuerst), nie Outfits/Screenshots/Bots.
// Geloggt wird ausschließlich in bcSend – dem einzigen Sendepfad aller
// EXEC-Aufrufstellen.
const EXEC_LOG_KEY = 'BC_ExecLog_v1';
const EXEC_LOG_MAX = 200;
const EXEC_LOG_SHOWN = 30;
const EXEC_LOG_DESC_LEN = 60;
let _execLog = [];

function _execLogDesc(msg) {
  if (typeof msg.desc === 'string' && msg.desc.trim()) return msg.desc.trim();
  const code = String(msg.code || '').replace(/\s+/g, ' ').trim();
  return code ? code.slice(0, EXEC_LOG_DESC_LEN) : '(leer)';
}

function _execLogAppend(msg) {
  _execLog.push({ ts: Date.now(), desc: _execLogDesc(msg), len: String(msg.code || '').length });
  if (_execLog.length > EXEC_LOG_MAX) _execLog.splice(0, _execLog.length - EXEC_LOG_MAX);
  _debouncedSaveExecLog();
  _renderExecLog();
}

function _saveExecLog() { return idbSet(EXEC_LOG_KEY, _execLog); }
const _debouncedSaveExecLog = _debounce(_saveExecLog, 1200);

async function _loadExecLog() {
  try {
    const stored = await idbGet(EXEC_LOG_KEY);
    if (Array.isArray(stored)) _execLog = stored.concat(_execLog).slice(-EXEC_LOG_MAX);
  } catch (e) {
    console.warn('[ExecLog] IDB load error:', e);
  }
  _renderExecLog();
}

function _execLogFormat(e) {
  const d = new Date(e.ts);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  const ss = String(d.getSeconds()).padStart(2, '0');
  return hh + ':' + mm + ':' + ss + ' · ' + e.desc + ' (' + e.len + ' Zeichen)';
}

function _renderExecLog() {
  const el = document.getElementById('execLogInfo');
  if (!el) return;
  if (!_execLog.length) { el.textContent = 'Noch kein EXEC gesendet'; return; }
  const shown = _execLog.slice(-EXEC_LOG_SHOWN).reverse();
  let text = shown.map(_execLogFormat).join('\n');
  if (_execLog.length > shown.length) {
    text += '\n… ' + (_execLog.length - shown.length) + ' ältere Einträge';
  }
  el.textContent = text;
}
try {
  if (document.readyState !== 'loading') _loadExecLog();
  else document.addEventListener('DOMContentLoaded', () => _loadExecLog());
} catch (e) {}


// ── Sende-Monitor (Einstellungen → Werkzeuge) ───────────────────────────
// Der Loader im Spiel-Tab zählt, was BC an den Server SENDET (Typ, Aufrufer,
// nie Texte). Bei "ErrorRateLimited"-Trennungen zeigt das, wer sendet. Wie das
// EXEC-Log Betriebs-Telemetrie, kein Scan-Datensatz; das Log selbst liegt im
// BC-Tab (Ringpuffer), hier wird nur der letzte Abruf angezeigt.
let _sendMonLog = null;

function _smZeit(ts, mitMs) {
  const d = new Date(ts);
  const p = (n, l) => String(n).padStart(l || 2, '0');
  return p(d.getHours()) + ':' + p(d.getMinutes()) + ':' + p(d.getSeconds()) + (mitMs ? '.' + p(d.getMilliseconds(), 3) : '');
}

function _smZeile(e) {
  return e.typ + (e.sub ? ':' + e.sub : '') + ' [' + e.quelle + ']' + (e.screen ? ' (' + e.screen + ')' : '') + (e.tool ? '  ◀ TOOL' : '') + (e.aufnahme ? '  ◀ AUFNAHME' : '') + (e.dup ? '  ≡' : '');
}

function _smSortiert(objekt, max) {
  return Object.keys(objekt || {}).map(k => [k, objekt[k]]).sort((a, b) => b[1] - a[1]).slice(0, max)
    .map(x => x[0] + ' ' + x[1]).join(', ') || '–';
}

function _sendMonText(log) {
  if (!log) {
    return 'Keine Daten. „Aktualisieren“ klicken – der BC-Tab muss verbunden sein und das Bookmarklet nach dem Tool-Update neu gestartet worden sein.';
  }
  const z = [];
  z.push('Sende-Monitor · Stand ' + _smZeit(log.jetzt) + ' · läuft seit ' + _smZeit(log.seit));
  z.push('ServerSend-Aufrufe seit Start: ' + log.gesamt + ' · davon vom Tool: ' + (log.vomTool || 0)
    + ' · während einer Bild-Aufnahme: ' + (log.waehrendAufnahme || 0)
    + ' · Spitze: ' + (log.spitze?.n || 0) + ' in 1 s'
    + (log.spitze?.n ? ' (um ' + _smZeit(log.spitze.t) + ')' : '') + ' · Warnschwelle: ' + log.warnAb + ' in 1 s');
  if (log.leitung?.aktiv) {
    z.push('An der Leitung (socket.emit, nach BCs Warteschlange): ' + log.leitung.gesamt
      + ' · Spitze: ' + (log.leitung.spitze?.n || 0) + ' in 1 s');
  } else {
    z.push('An der Leitung: nicht gemessen (socket.emit nicht erreichbar)');
  }
  const bc = log.bc || {};
  z.push('BCs eigenes Limit: ServerSendRateLimit=' + (bc.limit ?? '?') + ' pro ' + (bc.intervall ?? '?')
    + ' ms · Warteschlange jetzt: ' + (bc.warteschlange ?? '?'));
  z.push('Nach Typ: ' + _smSortiert(log.nachTyp, 12));
  if (log.dup) {
    const von = Object.values(log.dup.von || {}).reduce((a, b) => a + b, 0);
    z.push('Identische Wiederholungen (≡, gleicher Inhalt wie die vorige Sendung derselben Art innerhalb ' + Math.round((log.dup.fensterMs || 0) / 1000)
      + ' s): ' + log.dup.gesamt + ' von ' + von + ' geprüften (' + _smSortiert(log.dup.nachTyp, 6) + ')');
  }
  z.push('Nach Aufrufer (letzte ' + (log.ringSendungen ?? '?') + ' Sendungen' + (log.wrapper?.length ? ', durchgereicht über ' + log.wrapper.join(' ← ') + ' – ausgeblendet' : '') + '): '
    + _smSortiert(log.nachQuelle, 12));
  z.push('(„eval@loader.js“ = vom Tool eingespielter Code, also EXEC/Bots, und im Verlauf mit ◀ TOOL markiert; ◀ AUFNAHME = gesendet, während das Tool gerade ein Bild aufnahm; ≡ = identische Wiederholung; sonst der Dateiname des Aufrufers)');
  const vf = Array.isArray(log.vorfaelle) ? log.vorfaelle : [];
  z.push('');
  z.push('TRENNUNGEN (' + vf.length + ')' + (vf.length ? '' : ' – bisher keine seit dem Start des Monitors'));
  vf.slice().reverse().forEach(v => {
    z.push('● ' + _smZeit(v.t) + '  ' + v.grund);
    z.push('  letzte 10 s: ' + v.n10 + ' ServerSend-Aufrufe (Spitze ' + (v.spitze10?.n || 0) + ' in 1 s), davon vom Tool: ' + (v.tool10 || 0));
    z.push('  An der Leitung: ' + (v.leitung10 ?? '?') + ' (Spitze ' + (v.leitungSpitze10?.n ?? '?') + ' in 1 s)');
    z.push('  davon identische Wiederholungen (≡): ' + (v.dup10 ?? '?'));
    z.push('  davon während einer Bild-Aufnahme des Tools (◀ AUFNAHME): ' + (v.aufnahme10 ?? '?'));
    z.push('  Hauptsender: ' + ((v.top || []).map(x => x.n + '× ' + x.was).join(' | ') || '–'));
    z.push('  Ablauf (Sekunden vor der Trennung):');
    (v.lauf || []).forEach(e => {
      const vor = ((e.t - v.t) / 1000).toFixed(1).padStart(6);
      if (e.k === 'state') {
        z.push('  ' + vor + '  Zustand: ' + (e.online ? '' : 'GETRENNT · ') + (e.screen || '?') + ' · Raum ' + (e.room ?? '–'));
      } else {
        z.push('  ' + vor + '  ' + _smZeile(e));
      }
    });
    // Was hat das Tool in dieser Zeit selbst an den Spiel-Tab geschickt? (EXEC-Log des Tools,
    // gleiche Uhr) – so lässt sich eine Salve mit "◀ TOOL" einer Aktion zuordnen
    const execs = (typeof _execLog !== 'undefined' && Array.isArray(_execLog) ? _execLog : [])
      .filter(x => x && x.ts >= v.t - 30000 && x.ts <= v.t + 1000);
    z.push('  EXEC-Aufrufe des Tools in diesem Zeitraum (' + execs.length + '):');
    execs.forEach(x => {
      z.push('  ' + ((x.ts - v.t) / 1000).toFixed(1).padStart(6) + '  ' + x.desc + ' (' + x.len + ' Zeichen)');
    });
  });
  const ring = Array.isArray(log.ring) ? log.ring : [];
  z.push('');
  z.push('LETZTE SENDUNGEN UND ZUSTANDSWECHSEL (' + Math.min(ring.length, 40) + ')');
  ring.slice(-40).reverse().forEach(e => {
    if (e.k === 'state') z.push(_smZeit(e.t, true) + '  Zustand: ' + (e.online ? '' : 'GETRENNT · ') + (e.screen || '?') + ' · Raum ' + (e.room ?? '–'));
    else z.push(_smZeit(e.t, true) + '  ' + _smZeile(e));
  });
  return z.join('\n');
}

function _renderSendMon() {
  const el = document.getElementById('sendMonInfo');
  if (el) el.textContent = _sendMonText(_sendMonLog);
}

function sendMonRefresh() {
  if (!_connected) { showStatus('❌ Nicht verbunden mit BC', 'error'); return; }
  bcSend({ type: 'GET_SEND_LOG' }, true);
}

function sendMonCopy() {
  const text = _sendMonText(_sendMonLog);
  navigator.clipboard.writeText(text).then(
    () => showStatus('📋 Sende-Monitor kopiert', 'success'),
    () => showStatus('❌ Kopieren fehlgeschlagen', 'error')
  );
}

onBridgeMessage('SEND_LOG_DATA', function(ev) {
      _sendMonLog = ev.data.log || null;
      _renderSendMon();
});

// Der Loader meldet jede Trennung sofort – Bericht gleich mitholen, solange der Ablauf frisch ist
onBridgeMessage('SEND_MON_VORFALL', function(ev) {
      showStatus('⚠️ Server-Trennung (' + String(ev.data.grund || '?').slice(0, 60) + ') – Ablauf unter Einstellungen → Werkzeuge → Sende-Monitor', 'error');
      sendMonRefresh();
});

// ── Sende-Bremse (Einstellungen → Werkzeuge) ─────────────────────────────
// BC schickt höchstens ServerSendRateLimit (14) Nachrichten pro ServerSendRateLimitInterval (1,2 s) an den Server und stellt den Rest in
// eine Warteschlange. Beim Raumbeitritt senden BC und alle Mods gleichzeitig (Aussehen, versteckte Mod-Nachrichten, Ausdruck, …): die
// Warteschlange läuft dann am Anschlag, und der Server trennt mit "ErrorRateLimited". Die Bremse senkt das Limit im Spiel-Tab –
// Nachrichten kommen etwas später an, es geht keine verloren. Gilt bis BC neu geladen wird; beim Verbinden wird sie neu gesetzt.
// Ausgeschaltet stellt sie den Originalwert wieder her. (Das tatsächliche Server-Limit kennt das Tool nicht.)
const SENDEBREMSE_KEY = 'BC_SendeBremse_v1';
const SENDEBREMSE_STANDARD = { an: true, limit: 9 };
const SENDEBREMSE_MIN = 4, SENDEBREMSE_MAX = 14;

function _sendeBremseLimit(n) {
  n = (n === '' || n == null) ? NaN : Math.round(Number(n));
  return Number.isFinite(n) ? Math.min(SENDEBREMSE_MAX, Math.max(SENDEBREMSE_MIN, n)) : SENDEBREMSE_STANDARD.limit;
}
function sendeBremseLesen() {
  try {
    const v = JSON.parse(localStorage.getItem(SENDEBREMSE_KEY) || 'null');
    if (v && typeof v === 'object') return { an: v.an !== false, limit: _sendeBremseLimit(v.limit) };
  } catch (e) {}
  return { ...SENDEBREMSE_STANDARD };
}
// Der Code für den Spiel-Tab: Originalwert einmal merken, dann setzen bzw. zurückstellen
function _sendeBremseCode(an, limit) {
  return '(function(){try{'
    + 'if(typeof ServerSendRateLimit!=="number")return;'
    + 'if(window.__BCU_origRateLimit==null)window.__BCU_origRateLimit=ServerSendRateLimit;'
    + (an ? 'ServerSendRateLimit=' + _sendeBremseLimit(limit) + ';'
          : 'ServerSendRateLimit=window.__BCU_origRateLimit;')
    + '}catch(e){}})();';
}
function sendeBremseAnwenden() {
  if (!_connected) return false;
  const b = sendeBremseLesen();
  return bcSend({ type: 'EXEC', code: _sendeBremseCode(b.an, b.limit) }, true);
}
function sendeBremseSetzen() {
  const chk = document.getElementById('sendeBremseChk'), lim = document.getElementById('sendeBremseLimit');
  const b = { an: chk ? !!chk.checked : true, limit: _sendeBremseLimit(lim ? lim.value : SENDEBREMSE_STANDARD.limit) };
  if (lim) lim.value = b.limit;
  try { localStorage.setItem(SENDEBREMSE_KEY, JSON.stringify(b)); } catch (e) {}
  const ok = sendeBremseAnwenden();
  showStatus(b.an ? '🐢 Sende-Bremse: ' + b.limit + ' Nachrichten pro 1,2 s' + (ok ? '' : ' (wird beim Verbinden gesetzt)')
                  : '🐢 Sende-Bremse aus – BC-Standard' + (ok ? '' : ' (wird beim Verbinden zurückgestellt)'), 'info');
}
try {
  const _sendeBremseSync = () => {
    const b = sendeBremseLesen();
    const c = document.getElementById('sendeBremseChk'), l = document.getElementById('sendeBremseLimit');
    if (c) c.checked = b.an;
    if (l) l.value = b.limit;
  };
  if (document.readyState !== 'loading') setTimeout(_sendeBremseSync, 0); else document.addEventListener('DOMContentLoaded', _sendeBremseSync);
} catch (e) {}


// ══════════════════════════════════════════════════════
//  START-FILTER (Einstellungen → Darstellung)
// ══════════════════════════════════════════════════════
// Welche Filter beim Start eines Tabs schon gesetzt sind. Craft & Curse startet mit "Neu + Cursed + Kein Outfit"
// (das stellt man dort sonst jedes Mal von Hand ein), die übrigen Tabs ungefiltert. Alles lässt sich in den
// Einstellungen ändern – oder im Tab einstellen und dort mit "Aktuelle Auswahl" festhalten.
// Gespeichert wird im localStorage (kleine Einstellung wie die Schloss-Regeln); ein kaputter oder fehlender
// Eintrag fällt auf die Standardwerte zurück, es geht nie etwas verloren.
const START_FILTER_KEY = 'BC_StartFilter_v1';
const SF_CURSE_FILTER  = ['neu', 'cursed', 'fav', 'outfit', 'no-outfit', 'hat-profil', 'kein-profil'];
// Die gemeinsamen Filter von Outfit & Profile, LSCG Outfits und MBS Wheel (überall gleich; "noold" gibt es nur bei den Profilen)
const FILTER_GEMEINSAM = [['all', 'Alle'], ['fav', '⭐ Favoriten'], ['new', '🆕 Neu'], ['withshot', '📷 Mit Bild'], ['noshot', '🚫 Ohne Bild']];
const NEU_MS = 48 * 60 * 60 * 1000;   // "Neu" = in den letzten 48 Stunden gesehen/angelegt
const SF_PROFIL_FILTER = [...FILTER_GEMEINSAM.map(f => f[0]), 'noold'];
const SF_WHEEL_FILTER  = FILTER_GEMEINSAM.map(f => f[0]);
const SF_OS_FILTER     = FILTER_GEMEINSAM.map(f => f[0]);
const SF_OS_SCHLOESSER = ['', 'schloss', 'dogs', 'afc', 'lover', 'owner', 'timer', 'code', 'mod'];
const SF_TEXT_MAX      = 80;
const START_FILTER_STANDARD = {
  curse:   { filter: ['neu', 'cursed', 'no-outfit'], cache: false, slot: '', suche: '' },
  profile: { filter: 'all', tag: '', suche: '' },
  os:      { filter: 'all', schloss: '', suche: '' },
  wheel:   { filter: 'all', suche: '' },
};

function _sfText(v) { return typeof v === 'string' ? v.slice(0, SF_TEXT_MAX) : ''; }

// Beliebiges (auch kaputtes) Objekt → gültiger Stand. Unbekannte Werte fliegen raus, fehlende kommen aus den Standardwerten.
function _sfNormieren(roh) {
  const r = (roh && typeof roh === 'object') ? roh : {};
  const std = START_FILTER_STANDARD;
  const teil = (k) => (r[k] && typeof r[k] === 'object') ? r[k] : {};
  const c = teil('curse'), p = teil('profile'), o = teil('os'), w = teil('wheel');
  let cf = Array.isArray(c.filter) ? [...new Set(c.filter.filter(k => SF_CURSE_FILTER.includes(k)))] : std.curse.filter.slice();
  // Wie im Tab: "Outfit" schließt "Neu" und "Kein Outfit" aus
  if (cf.includes('outfit') && (cf.includes('neu') || cf.includes('no-outfit'))) cf = cf.filter(k => k !== 'outfit');
  if (cf.includes('hat-profil') && cf.includes('kein-profil')) cf = cf.filter(k => k !== 'kein-profil');
  return {
    curse:   { filter: cf, cache: c.cache === true, slot: _sfText(c.slot), suche: _sfText(c.suche) },
    profile: { filter: SF_PROFIL_FILTER.includes(p.filter) ? p.filter : std.profile.filter, tag: _sfText(p.tag), suche: _sfText(p.suche) },
    os:      { filter: SF_OS_FILTER.includes(o.filter) ? o.filter : std.os.filter,
               schloss: SF_OS_SCHLOESSER.includes(o.schloss) ? o.schloss : std.os.schloss, suche: _sfText(o.suche) },
    wheel:   { filter: SF_WHEEL_FILTER.includes(w.filter) ? w.filter : std.wheel.filter, suche: _sfText(w.suche) },
  };
}

function _sfLaden() {
  try {
    const raw = localStorage.getItem(START_FILTER_KEY);
    return _sfNormieren(raw ? JSON.parse(raw) : null);
  } catch (e) { return _sfNormieren(null); }
}
let _startFilter = _sfLaden();
function _sfSpeichern() {
  try { localStorage.setItem(START_FILTER_KEY, JSON.stringify(_startFilter)); } catch (e) {}
}

let _sfSlotWunsch = '';      // Start-Slot für Craft & Curse – gilt, sobald die Slot-Liste das erste Mal befüllt ist
let _sfOsSchlossOffen = '';  // Start-Schlossfilter der LSCG Outfits – wird beim ersten Öffnen des Tabs angewendet

// Den Stand in die Tabs übernehmen (Start und "Jetzt anwenden"). bereich: 'curse' | 'profile' | 'os' | 'wheel' | leer = alle.
function startFilterAnwenden(bereich) {
  const f = _startFilter;
  const alle = !bereich;
  const el = (id) => document.getElementById(id);
  if (alle || bereich === 'curse') {
    _curseActiveFilters.clear();
    f.curse.filter.forEach(k => _curseActiveFilters.add(k));
    _syncCurseFilterUI();
    el('fc-cache')?.classList.toggle('on', f.curse.cache);
    const s = el('curseSearch'); if (s) s.value = f.curse.suche;
    const sel = el('slotFilter');
    _sfSlotWunsch = f.curse.slot;
    if (sel) {
      if (!f.curse.slot) sel.value = '';
      else if (Array.from(sel.options || []).some(o => o.value === f.curse.slot)) { sel.value = f.curse.slot; _sfSlotWunsch = ''; }
    }
    if (_activeTab === 'curse') renderCurseTab();
  }
  if (alle || bereich === 'profile') {
    _profileFilter = f.profile.filter;
    _profileTagFilter = f.profile.tag || null;
    document.querySelectorAll('.profile-fc').forEach(c => c.classList.toggle('on', c.dataset.filter === _profileFilter));
    try { _renderProfileTagFilterRow(); } catch (e) {}
    const s = el('profileSearch'); if (s) s.value = f.profile.suche;
    if (_activeTab === 'outfit') renderProfileList();
  }
  if (alle || bereich === 'os') {
    const s = el('osSearchInput'); if (s) s.value = f.os.suche;
    _osSearchQuery = f.os.suche.trim().toLowerCase();
    _osFilterSetzen(f.os.filter);
    if (_activeTab === 'outfit-scan') {
      osSetLockFilter(f.os.schloss);   // entpackt die Codes in Häppchen und zeichnet danach
    } else {
      // Der Schlossfilter muss alle Codes entpacken – das nicht beim Start, sondern beim ersten Öffnen des Tabs
      _osLockFilter = '';
      const sel = el('osLockFilter'); if (sel) sel.value = f.os.schloss;
      _sfOsSchlossOffen = f.os.schloss;
    }
  }
  if (alle || bereich === 'wheel') {
    _mbsWheelFilter = f.wheel.filter;
    const s = el('wheelSearchInput'); if (s) s.value = f.wheel.suche;
    _mbsWheelSearch = f.wheel.suche.trim().toLowerCase();
    if (_activeTab === 'lscg-wheel') _renderMbsWheelTab();
  }
}

// Beim ersten Öffnen der LSCG Outfits: gibt true zurück, wenn der Schlossfilter das Zeichnen übernommen hat
function _sfOsErstmals() {
  const v = _sfOsSchlossOffen;
  _sfOsSchlossOffen = '';
  if (!v) return false;
  osSetLockFilter(v);
  return true;
}

// Aktuelle Auswahl eines Tabs als Start-Filter festhalten
function startFilterUebernehmen(bereich) {
  const el = (id) => document.getElementById(id);
  if (bereich === 'curse') {
    _startFilter.curse = {
      filter: [..._curseActiveFilters], cache: !!el('fc-cache')?.classList.contains('on'),
      slot: el('slotFilter')?.value || '', suche: el('curseSearch')?.value || '',
    };
  } else if (bereich === 'profile') {
    _startFilter.profile = { filter: _profileFilter, tag: _profileTagFilter || '', suche: el('profileSearch')?.value || '' };
  } else if (bereich === 'os') {
    _startFilter.os = { filter: _osFilterWert(), schloss: _osLockFilter || '', suche: el('osSearchInput')?.value || '' };
  } else if (bereich === 'wheel') {
    _startFilter.wheel = { filter: _mbsWheelFilter, suche: el('wheelSearchInput')?.value || '' };
  } else return;
  _startFilter = _sfNormieren(_startFilter);
  _sfSpeichern();
  startFilterRender();
  showStatus('✅ Start-Filter übernommen: ' + _sfName(bereich), 'success');
}

function startFilterStandard(bereich) {
  if (!START_FILTER_STANDARD[bereich]) return;
  _startFilter[bereich] = JSON.parse(JSON.stringify(START_FILTER_STANDARD[bereich]));
  _startFilter = _sfNormieren(_startFilter);
  _sfSpeichern();
  startFilterRender();
}

// Einzelwerte aus den Einstellungen
function sfSet(bereich, feld, wert) {
  const b = _startFilter[bereich];
  if (!b || !(feld in b) || feld === 'filter' && bereich === 'curse') return;
  b[feld] = (feld === 'cache') ? wert === true : wert;
  _startFilter = _sfNormieren(_startFilter);
  _sfSpeichern();
  startFilterRender();
}
function sfCurseFilter(key, an) {
  if (!SF_CURSE_FILTER.includes(key)) return;
  const menge = new Set(_startFilter.curse.filter);
  if (an) {
    menge.add(key);
    if (key === 'outfit') { menge.delete('neu'); menge.delete('no-outfit'); }
    else if (key === 'neu' || key === 'no-outfit') menge.delete('outfit');
    if (key === 'hat-profil') menge.delete('kein-profil');
    if (key === 'kein-profil') menge.delete('hat-profil');
  } else menge.delete(key);
  _startFilter.curse.filter = [...menge];
  _startFilter = _sfNormieren(_startFilter);
  _sfSpeichern();
  startFilterRender();
}
function sfSlotListeFuellen() {
  const liste = document.getElementById('sfSlotListe');
  const sel = document.getElementById('slotFilter');
  if (!liste || !sel) return;
  liste.innerHTML = Array.from(sel.options || []).map(o => o.value).filter(Boolean)
    .map(v => '<option value="' + escHtml(v) + '"></option>').join('');
}

function _sfName(bereich) {
  return { curse: 'Craft & Curse', profile: 'Outfit & Profile', os: 'LSCG Outfits', wheel: 'MBS Wheel' }[bereich] || bereich;
}

// Die Karte in den Einstellungen
function startFilterRender() {
  const box = document.getElementById('startFilterBox');
  if (!box) return;
  const f = _startFilter;
  const chk = (an, js, text, titel) => '<label class="set-hint lr-chk"' + (titel ? ' title="' + escHtml(titel) + '"' : '') + '><input type="checkbox"'
    + (an ? ' checked' : '') + ' onchange="' + js + '"> ' + text + '</label>';
  const wahl = (optionen, aktuell, js) => '<select class="os-filter-btn" onchange="' + js + '">'
    + optionen.map(([v, t]) => '<option value="' + escHtml(v) + '"' + (v === aktuell ? ' selected' : '') + '>' + escHtml(t) + '</option>').join('') + '</select>';
  const suche = (wert, bereich, breite) => '<input class="os-search" type="text" maxlength="' + SF_TEXT_MAX + '" placeholder="Suchtext (optional)" value="' + escHtml(wert) + '"'
    + ' style="width:' + (breite || 150) + 'px" onchange="sfSet(\'' + bereich + '\',\'suche\',this.value)">';
  const knoepfe = (bereich) => '<button class="tweaks-btn" onclick="startFilterUebernehmen(\'' + bereich + '\')" title="Die Filter, die gerade im Tab eingestellt sind, als Start-Filter festhalten">⤓ Aktuelle Auswahl</button>'
    + '<button class="tweaks-btn" onclick="startFilterStandard(\'' + bereich + '\')" title="Zurück auf die Standardwerte">↺</button>';
  const zeile = (titel, hinweis, bereich, ctrl) => '<div class="set-li lr-zeile"><div class="lr-text"><b>' + titel + '</b>'
    + '<div class="set-hint">' + hinweis + '</div></div><div class="set-r lr-ctrl">' + ctrl + knoepfe(bereich) + '</div></div>';
  const cf = f.curse.filter;
  const cc = (k, text) => chk(cf.includes(k), 'sfCurseFilter(\'' + k + '\',this.checked)', text);
  let html = zeile('🔮 Craft &amp; Curse', 'Beim Start gesetzt, ohne dass du im Tab etwas anklicken musst.', 'curse',
      cc('neu', '🆕 Neu') + cc('cursed', '🔮 Cursed') + cc('fav', '⭐ Favoriten') + cc('outfit', '👗 Outfit') + cc('no-outfit', 'Kein Outfit')
      + cc('hat-profil', '💾 Hat Outfit in Profile') + cc('kein-profil', '🚫 Kein Outfit in Profile')
      + chk(f.curse.cache, 'sfSet(\'curse\',\'cache\',this.checked)', '💾 Im Cache')
      + '<input class="os-search" list="sfSlotListe" maxlength="' + SF_TEXT_MAX + '" placeholder="Slot (leer = alle)" value="' + escHtml(f.curse.slot) + '" style="width:130px"'
      + ' onfocus="sfSlotListeFuellen()" onchange="sfSet(\'curse\',\'slot\',this.value.trim())"><datalist id="sfSlotListe"></datalist>'
      + suche(f.curse.suche, 'curse'));
  const tagListe = (() => { try { return _allUsedTags(); } catch (e) { return []; } })();
  if (f.profile.tag && !tagListe.includes(f.profile.tag)) tagListe.push(f.profile.tag);   // ein gesetzter, aber (noch) nicht vergebener Tag bleibt wählbar
  html += zeile('👗 Outfit &amp; Profile', 'Filter oben in der Profil-Liste.', 'profile',
      wahl([...FILTER_GEMEINSAM, ['noold', '🙈 (old) aus']], f.profile.filter, 'sfSet(\'profile\',\'filter\',this.value)')
      + wahl([['', 'Tag: alle'], ...tagListe.map(t => [t, '#' + t])], f.profile.tag, 'sfSet(\'profile\',\'tag\',this.value)')
      + suche(f.profile.suche, 'profile'));
  html += zeile('🧬 LSCG Outfits', 'Der Schlossfilter wird beim ersten Öffnen des Tabs angewendet (die Codes müssen dafür entpackt werden).', 'os',
      wahl(FILTER_GEMEINSAM, f.os.filter, 'sfSet(\'os\',\'filter\',this.value)')
      + wahl([['', 'Schloss: alle Outfits'], ['schloss', 'Mit Schloss (jede Art)'], ['dogs', 'DOGS Devious'], ['afc', 'AFC Heart Padlock'], ['lover', 'Lover (BC)'],
        ['owner', 'Owner'], ['timer', 'Timer (jede Art)'], ['code', 'Passwort / Kombination / Safeword'], ['mod', 'Andere Mod-Schlösser']], f.os.schloss, 'sfSet(\'os\',\'schloss\',this.value)')
      + suche(f.os.suche, 'os'));
  html += zeile('🎡 MBS Wheel', 'Die Knöpfe oben im Tab.', 'wheel',
      wahl(FILTER_GEMEINSAM, f.wheel.filter, 'sfSet(\'wheel\',\'filter\',this.value)')
      + suche(f.wheel.suche, 'wheel'));
  box.innerHTML = html;
}

try {
  // Jeder Tab für sich: ein Fehler in einem Bereich verhindert die anderen nicht. Der Start läuft erst, wenn
  // items.js vollständig ausgeführt ist (spätere let-Variablen existieren dann) und das DOM steht.
  const _sfStart = () => {
    for (const b of ['curse', 'profile', 'os', 'wheel']) {
      try { startFilterAnwenden(b); } catch (e) { console.warn('[StartFilter] ' + b + ':', e); }
    }
    try { startFilterRender(); } catch (e) { console.warn('[StartFilter] Einstellungen:', e); }
    _ladeMarke('Start-Filter angewendet');
  };
  if (document.readyState !== 'loading') setTimeout(_sfStart, 0);
  else document.addEventListener('DOMContentLoaded', _sfStart);
} catch (e) {}


// ══════════════════════════════════════════════════════
//  GEFAHRENZONE (Einstellungen): Aktionen am eigenen Charakter
// ══════════════════════════════════════════════════════
// Diese Knöpfe liegen im Tool-Fenster, aber Player, InventoryGet, LZString … gibt es nur im BC-TAB. Früher stand
// der Code (aus dem Userscript kopiert) direkt im Tool-Fenster und meldete immer "Nicht mit BC verbunden". Jetzt
// läuft er per EXEC im Spiel-Tab und meldet das Ergebnis zurück (GEFAHR_ERGEBNIS).
const GEFAHR_STATUS = { dogs: 'dogsLockStatus', dts: 'dtsResetStatus' };
const GEFAHR_KNOPF  = { dogs: 'dogsLockRemoverBtn', dts: 'dtsResetBtn' };
const _gefahrTimer = {};

// antwort(ok, text, geaendert) im Spiel-Tab → Ergebnis ans Tool-Fenster (Origin als Literal, STAB-05)
function _gefahrAntwortCode(id) {
  return 'var antwort=function(ok,text,geaendert){try{window.__BCK_popupRef.postMessage({app:"BCKonfigurator",type:"GEFAHR_ERGEBNIS",id:'
    + JSON.stringify(id) + ',ok:ok,text:text,geaendert:!!geaendert},' + JSON.stringify(TOOL_ORIGIN) + ');}catch(e){}};';
}

// Alle DOGS-Schlösser vom eigenen Charakter entfernen. Erkannt wird, was in DOGS' Liste steht ODER als DOGS-Schloss
// am Item hängt (ExclusivePadlock mit Name "DeviousPadlock"). Danach DOGS' Liste leeren und das Aussehen einmal senden.
function _dogsEntfernenCode() {
  return '(function(){' + _gefahrAntwortCode('dogs')
    + 'try{'
    + 'var felder=' + JSON.stringify([..._LOCK_PROP_KEYS, 'Name']) + ';'
    + 'var dogs=null;'
    + 'try{dogs=JSON.parse(LZString.decompressFromBase64(Player.ExtensionSettings.DOGS));}catch(e){}'
    + 'var reg=dogs&&dogs.deviousPadlock&&dogs.deviousPadlock.itemGroups;'
    + 'var registriert=Object.keys(reg||{});'
    + 'var ziele=Player.Appearance.filter(function(it){'
    +   'if(!it||!it.Asset||!it.Asset.Group||!it.Property)return false;'
    +   'var p=it.Property;'
    // Nur Exclusive-Schlösser: ein normales Schloss auf einer in DOGS eingetragenen Gruppe gehört nicht DOGS
    +   'return p.LockedBy==="ExclusivePadlock"&&(p.Name==="DeviousPadlock"||registriert.indexOf(it.Asset.Group.Name)>=0);});'
    + 'if(!ziele.length&&!registriert.length){antwort(true,"\\u2705 Keine DOGS-Schl\\u00f6sser gefunden",false);return;}'
    + 'var gruppen=ziele.map(function(it){return it.Asset.Group.Name;});'
    + 'ziele.forEach(function(it){var p=it.Property;felder.forEach(function(k){delete p[k];});'
    +   'p.Effect=(p.Effect||[]).filter(function(e){return e!=="Lock";});});'
    + 'if(reg){dogs.deviousPadlock.itemGroups={};Player.ExtensionSettings.DOGS=LZString.compressToBase64(JSON.stringify(dogs));'
    +   'ServerPlayerExtensionSettingsSync("DOGS");}'
    + 'CharacterRefresh(Player);'
    + 'if(typeof ServerPlayerIsInChatRoom==="function"&&ServerPlayerIsInChatRoom())ChatRoomCharacterUpdate(Player);'
    + 'antwort(true,"\\u2705 "+(gruppen.length?gruppen.length+" DOGS-Schloss/Schl\\u00f6sser entfernt ("+gruppen.join(", ")+")"'
    +   ':"DOGS-Liste geleert ("+registriert.length+" Eintr\\u00e4ge ohne Schloss am K\\u00f6rper)")+" \\u2014 bitte BC neu laden",true);'
    + '}catch(e){antwort(false,"\\u274c Fehler: "+e.message,false);}'
    + '})();';
}

function _dtsResetCode() {
  return '(function(){' + _gefahrAntwortCode('dts')
    + 'try{'
    + 'var dts=Player.ExtensionSettings&&Player.ExtensionSettings["DTSbyZajucd"];'
    + 'if(!dts){antwort(true,"\\u2705 Kein DTS-Status gefunden",false);return;}'
    // Nur ein Objekt lässt sich so ändern; bei Text würde die Zuweisung stillschweigend ins Leere laufen
    + 'if(typeof dts!=="object"){antwort(false,"\\u274c DTS-Daten haben ein unbekanntes Format \\u2013 nichts ge\\u00e4ndert",false);return;}'
    + 'var war=dts.isDrone;'
    + 'dts.isDrone=false;dts.ownerId=-1;dts.isOwner=false;'
    + 'ServerPlayerExtensionSettingsSync("DTSbyZajucd");'
    + 'antwort(true,war?"\\u2705 Drone-Status entfernt \\u2014 bitte BC neu laden":"\\u2705 War bereits keine Drone",!!war);'
    + '}catch(e){antwort(false,"\\u274c Fehler: "+e.message,false);}'
    + '})();';
}

function _gefahrAusfuehren(id, code) {
  const statusEl = document.getElementById(GEFAHR_STATUS[id]);
  const setze = (t) => { if (statusEl) statusEl.textContent = t; };
  if (!_connected) { setze('❌ Nicht mit BC verbunden – Bookmarklet im BC-Tab klicken'); return; }
  setze('⏳ Wird im BC-Tab ausgeführt …');
  clearTimeout(_gefahrTimer[id]);
  _gefahrTimer[id] = setTimeout(() => {
    if (statusEl && statusEl.textContent.startsWith('⏳')) statusEl.textContent = '⚠️ Keine Antwort vom BC-Tab – ist das Bookmarklet noch aktiv?';
  }, 8000);
  if (!bcSend({ type: 'EXEC', code }, true)) {
    clearTimeout(_gefahrTimer[id]);
    setze('❌ Senden an BC fehlgeschlagen – 🔄 Verbinden klicken');
  }
}

function removeAllDOGSLocks() { _gefahrAusfuehren('dogs', _dogsEntfernenCode()); }
function dtsResetDrone()      { _gefahrAusfuehren('dts', _dtsResetCode()); }

onBridgeMessage('GEFAHR_ERGEBNIS', function(ev) {
      const id = ev.data.id;
      if (!Object.prototype.hasOwnProperty.call(GEFAHR_STATUS, id)) return;
      clearTimeout(_gefahrTimer[id]);
      const el = document.getElementById(GEFAHR_STATUS[id]);
      if (el) el.textContent = String(ev.data.text ?? '').slice(0, 300);
      // Nur nach einer echten Änderung sperren (bis zum Neuladen); sonst darf man es nochmal versuchen
      if (ev.data.ok === true && ev.data.geaendert === true) {
        const knopf = document.getElementById(GEFAHR_KNOPF[id]);
        if (knopf) knopf.disabled = true;
      }
});

// ══════════════════════════════════════════════════════
//  EXPORT-INFO (Einstellungen → Werkzeuge): alles, was man für eine Leistungsprüfung braucht, als Text
// ══════════════════════════════════════════════════════
// Zählt die Bestände, die Größen der Bilder und des Speichers, misst die Ladezeiten (ms seit Seitenstart, siehe
// _ladeMarke) und die Zeit, die das Zeichnen der Listen JETZT braucht. Liest nur; geändert wird nichts (außer dass die
// Listen einmal neu gezeichnet werden).
async function exportInfoSammeln() {
  const z = [];
  const zahl = (n) => Number(n || 0).toLocaleString('de-DE');
  const MB = (n) => (Number(n || 0) / 1048576).toFixed(1).replace('.', ',') + ' MB';
  const KB = (n) => Math.round(Number(n || 0) / 1024).toLocaleString('de-DE') + ' KB';
  const jetzt = () => { try { return performance.now(); } catch (e) { return Date.now(); } };
  const messen = (fn) => { const t0 = jetzt(); let r; try { r = fn(); } catch (e) { r = { fehler: e.message }; } return { ms: Math.round(jetzt() - t0), r }; };
  const sicher = (fn, fallback) => { try { const v = fn(); return v === undefined ? fallback : v; } catch (e) { return fallback; } };
  // Bilder: Anzahl, Summe der Zeichen (≈ Bytes, Base64), größtes Bild
  const bilder = (obj) => {
    let summe = 0, max = 0, n = 0;
    for (const k in obj) { const l = String(obj[k] || '').length; summe += l; if (l > max) max = l; n++; }
    return { n, summe, max };
  };

  z.push('Export-Info · ' + new Date().toLocaleString('de-DE'));
  z.push('Tool: ' + sicher(() => document.title, '?'));
  z.push('Browser: ' + sicher(() => navigator.userAgent.replace(/^Mozilla\/5\.0 /, '').slice(0, 110), '?')
    + ' · Fenster ' + sicher(() => window.innerWidth + '×' + window.innerHeight, '?')
    + ' · Kerne ' + sicher(() => navigator.hardwareConcurrency, '?')
    + sicher(() => navigator.deviceMemory ? ' · Gerätespeicher ≥ ' + navigator.deviceMemory + ' GB' : '', ''));
  try {
    const est = await navigator.storage.estimate();
    z.push('Browser-Speicher: ' + MB(est.usage) + ' von ' + MB(est.quota) + ' belegt');
  } catch (e) { z.push('Browser-Speicher: nicht abfragbar'); }
  try {
    if (navigator.storage && typeof navigator.storage.persisted === 'function') {
      z.push('Dauerhafter Speicher (vom Browser nicht von selbst räumbar): ' + ((await navigator.storage.persisted()) ? 'ja' : 'nein – bei knappem Plattenplatz könnte der Browser aufräumen; regelmäßig ein Gesamt-Backup anlegen'));
    }
  } catch (e) {}

  // ── Bestände ──
  z.push('');
  z.push('BESTÄNDE');
  const pKeys = Object.keys(PROFILES);
  const pItems = pKeys.reduce((s, k) => s + ((PROFILES[k].items || []).length), 0);
  const pMax = pKeys.reduce((m, k) => Math.max(m, (PROFILES[k].items || []).length), 0);
  const pBild = pKeys.filter(k => _hatBild('profile', k)).length;
  const dupGruppen = sicher(() => _getProfileDuplicates().size, 0);
  z.push('Outfit & Profile: ' + zahl(pKeys.length) + ' Profile (' + zahl(pBild) + ' mit Bild) · ' + zahl(pItems) + ' Items gesamt · größtes Profil ' + pMax
    + ' Items · ' + zahl(Object.keys(PROFILE_TAGS || {}).length) + ' mit Tags · ' + zahl(PROFILE_FAVS.size) + ' Favoriten · ' + zahl(dupGruppen) + ' Duplikat-Gruppen');
  const lKeys = Object.keys(LSCG_DB);
  const lVers = lKeys.reduce((s, k) => s + ((LSCG_DB[k].versions || []).length), 0);
  const lMax = lKeys.reduce((m, k) => Math.max(m, (LSCG_DB[k].versions || []).length), 0);
  let lCodeZeichen = 0, lMitBild = 0;
  for (const k of lKeys) for (const v of (LSCG_DB[k].versions || [])) {
    lCodeZeichen += String(v.code || '').length;
    if (_hatBild('lscg', v.fingerprint ? k + '|' + v.fingerprint : k)) lMitBild++;
  }
  z.push('LSCG Outfits: ' + zahl(lKeys.length) + ' Spieler · ' + zahl(lVers) + ' Versionen (' + zahl(lMitBild) + ' mit Bild) · meiste Versionen bei einem Spieler ' + zahl(lMax)
    + ' · Codes ' + MB(lCodeZeichen) + ' · Favoriten: ' + zahl(_osFavs.size) + ' Spieler, ' + zahl(_osOutfitFavs.size) + ' Outfits');
  const wOutfits = _mbsWheelData.reduce((s, r) => s + (r.outfits || []).length, 0);
  const wShots = bilder(_mbsWheelShots);
  const wNiedrig = sicher(() => Object.keys(_mbsWheelShots).filter(k => _wheelBildNiedrig(_mbsWheelShots[k], k)).length, 0);
  z.push('MBS Wheel: ' + zahl(_mbsWheelData.length) + ' Spieler · ' + zahl(wOutfits) + ' Outfits · ' + zahl(_bildAnzahl('wheel')) + ' Bilder ('
    + (_bildFertig.wheel ? zahl(wNiedrig) + ' in niedriger Auflösung' : 'Auflösung nur der ' + zahl(wShots.n) + ' geladenen geprüft') + ') · Favoriten: ' + zahl(_mbsWheelFavs.size) + ' Spieler, ' + zahl(_mbsWheelOutfitFavs.size) + ' Outfits');
  const cKeys = Object.keys(CURSE_DB);
  const cOwner = new Set(cKeys.map(k => CURSE_DB[k]?.Besitzer?.Nummer));
  const cUnbekannt = cKeys.filter(k => _getEffectiveGruppe(CURSE_DB[k], k) === 'UNBEKANNT').length;
  z.push('Craft & Curse: ' + zahl(cKeys.length) + ' Einträge von ' + zahl(cOwner.size) + ' Besitzern · ' + zahl(cUnbekannt) + ' mit unbekannter Gruppe · '
    + zahl(Object.keys(CURSE_COMMENTS).length) + ' Notizen · ' + zahl(Object.keys(CURSE_OUTFIT_FLAGS).length) + ' Outfit-Markierungen · ' + zahl(CURSE_FAVOURITES.size) + ' Favoriten');
  z.push('Weitere: Outfit Import ' + zahl(sicher(() => OI_LIST.length, 0)) + ' · Bots ' + zahl(sicher(() => _bots.length, 0)) + ' · Shop-Artikel ' + zahl(sicher(() => _shop.items.length, 0))
    + ' · Ränge ' + zahl(sicher(() => _rankData.defs.length, 0)) + ' · Konten ' + zahl(sicher(() => Object.keys(_money.balances).length, 0))
    + ' · Inventar-Spieler ' + zahl(sicher(() => Object.keys(_inventar.spieler).length, 0)) + ' · Item-Cache ' + zahl(Object.keys(CACHE).length) + ' Gruppen / '
    + zahl(Object.values(CACHE).reduce((s, g) => s + Object.keys(g || {}).length, 0)) + ' Assets');

  // ── Bilder ──
  z.push('');
  z.push('BILDER');
  const bp = bilder(PROFILE_SCREENSHOTS), bl = bilder(LSCG_SCREENSHOTS);
  // Anzahl = alle gespeicherten Bilder; Größe/größtes nur von denen, die gerade im Arbeitsspeicher liegen (der Rest wird erst bei Bedarf geladen)
  z.push('Profil-Bilder: ' + zahl(_bildAnzahl('profile')) + ' · im Speicher ' + zahl(bp.n) + ' (' + MB(bp.summe) + ') · größtes geladenes ' + KB(bp.max));
  z.push('LSCG-Bilder: ' + zahl(_bildAnzahl('lscg')) + ' · im Speicher ' + zahl(bl.n) + ' (' + MB(bl.summe) + ') · größtes geladenes ' + KB(bl.max));
  z.push('Wheel-Bilder: ' + zahl(_bildAnzahl('wheel')) + ' · im Speicher ' + zahl(wShots.n) + ' (' + MB(wShots.summe) + ') · größtes geladenes ' + KB(wShots.max));
  z.push('Bilder im Arbeitsspeicher zusammen: ' + MB(bp.summe + bl.summe + wShots.summe));
  z.push('Bilder-Laden (nur bei Bedarf: sichtbare einzeln, ganze Archive für Sicherung/Export/Serien): ' + [['Profil', 'profile'], ['LSCG', 'lscg'], ['Wheel', 'wheel']]
    .map(([n, k]) => n + (_bildFertig[k] ? ' ✓ komplett im Speicher' : _bildKeys[k] ? ' · nur Schlüssel + angesehene Bilder' : ' … Schlüssel werden gelesen')).join(' · '));

  // ── Speicher im Browser ──
  z.push('');
  z.push('SPEICHER IM BROWSER');
  let kvAnzahl = 0, kvZeichen = 0, kvGroesster = '', kvMax = 0;
  try {
    const kv = await idbKvAlle();
    for (const k of Object.keys(kv)) {
      kvAnzahl++;
      const l = sicher(() => JSON.stringify(kv[k]).length, 0);
      kvZeichen += l;
      if (l > kvMax) { kvMax = l; kvGroesster = k; }
    }
  } catch (e) {}
  z.push('Datenbank: ' + zahl(kvAnzahl) + ' Schlüssel · ca. ' + MB(kvZeichen) + (kvGroesster ? ' · größter: ' + kvGroesster + ' (' + MB(kvMax) + ')' : '') + ' (ohne die Alt-Kopien der Bilder: sie werden nie in den Speicher gelesen)');
  try {
    const altKopien = (await idbKvSchluessel()).filter(k => Object.values(SCREENSHOT_LEGACY_KEYS).includes(k));
    if (altKopien.length) z.push('Alt-Kopien der Bilder (eingefroren, nicht gelesen): ' + altKopien.join(', ') + ' – entfernbar unter Einstellungen → Speicher');
  } catch (e) {}
  try { const sm = (typeof speicherLesen === 'function') ? speicherLesen() : null; if (sm) z.push('Arbeitsspeicher dieses Fensters: ' + zahl(Math.round(sm.genutzt)) + ' MB von ' + zahl(Math.round(sm.limit)) + ' MB'); } catch (e) {}
  let lsAnzahl = 0, lsZeichen = 0;
  const lsGroesse = [];
  try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); const l = String(localStorage.getItem(k) || '').length + k.length; lsAnzahl++; lsZeichen += l; lsGroesse.push([k, l]); } } catch (e) {}
  lsGroesse.sort((x, y) => y[1] - x[1]);
  // Der localStorage fasst nur ~5 MB (5,0 "MB" hier = voll): ist er voll, scheitert dort jedes Speichern
  z.push('localStorage: ' + zahl(lsAnzahl) + ' Schlüssel · ca. ' + MB(lsZeichen) + ' von etwa 5 MB' + (lsZeichen > 4.5 * 1048576 ? ' ⚠️ FAST VOLL – Speichern dort schlägt fehl' : '')
    + (lsGroesse.length ? ' · größte: ' + lsGroesse.slice(0, 3).map(([k, l]) => k + ' (' + MB(l) + ')').join(', ') : ''));
  let scanAnzahl = 0;
  try { scanAnzahl = (await idbSnapshotKeys()).length; } catch (e) {}
  z.push('Spiel-Scans: ' + zahl(scanAnzahl));

  // ── Oberfläche ──
  z.push('');
  z.push('OBERFLÄCHE (jetzt gezeichnet)');
  const n = (sel) => sicher(() => document.querySelectorAll(sel).length, 0);
  z.push('DOM-Knoten gesamt: ' + zahl(n('*')) + ' · Bilder mit Quelle: ' + zahl(n('img[src]')) + ' von ' + zahl(n('img[data-lk]')) + ' Lazy-Bildern');
  // Die Listen werden portionsweise gezeichnet: "gezeichnet von gesamt" (die Gesamtzahl kommt aus den Daten, nicht aus dem DOM)
  const lscgGesamt = sicher(() => Object.values(LSCG_DB).reduce((s, e) => s + (e?.versions?.length || 0), 0), 0);
  z.push('Karten gezeichnet: Profile ' + zahl(n('#profileListEl .pc')) + ' von ' + zahl(sicher(() => Object.keys(PROFILES).length, 0))
    + ' · LSCG ' + zahl(n('#outfitScanBody .os-card')) + ' von ' + zahl(lscgGesamt) + ' (Karten entstehen erst in Sichtnähe) · Wheel ' + zahl(n('#wheelOutfitBody .os-card')));

  // ── Ladezeiten ──
  z.push('');
  z.push('LADEZEITEN (ms seit Seitenstart)');
  const marken = Object.entries(_ladeMarken).sort((a, b) => a[1] - b[1]);
  for (const [name, ms] of marken) z.push(String(ms).padStart(7) + '  ' + name);
  try {
    const nav = performance.getEntriesByType('navigation')[0];
    if (nav) z.push(String(Math.round(nav.domContentLoadedEventEnd)).padStart(7) + '  Seite: DOMContentLoaded · ' + Math.round(nav.loadEventEnd) + ' ms Seite komplett (load)');
  } catch (e) {}
  if (!marken.length) z.push('  (keine Messpunkte)');

  // ── Zeichnen ──
  z.push('');
  z.push('ZEICHNEN (jetzt gemessen)');
  const liste = [
    ['Profil-Liste', () => renderProfileList(), '#profileListEl .pc'],
    ['LSCG Outfits', () => renderOutfitScanTab(), '#outfitScanBody .os-card'],
    ['MBS Wheel', () => _renderMbsWheelTab(), '#wheelOutfitBody .os-card'],
    ['Craft & Curse', () => renderCurseTab(), '#curseBody [id^="co_"]'],   // Besitzer-Blöcke (die Zeilen entstehen erst beim Aufklappen)
  ];
  for (const [name, fn, sel] of liste) {
    const m = messen(fn);
    z.push(name + ': ' + m.ms + ' ms' + (m.r && m.r.fehler ? ' (Fehler: ' + m.r.fehler + ')' : '') + ' · ' + zahl(n(sel)) + ' Einträge im DOM');
  }
  // Die Messung hat auch die Listen der gerade nicht offenen Tabs aufgebaut: wieder freigeben (der offene Tab bleibt, wie er ist)
  ['outfit', 'outfit-scan', 'lscg-wheel', 'curse'].forEach(t => { if (t !== _activeTab) _tabDomFreigeben(t); });
  z.push('Duplikat-Erkennung (alle Profile): ' + messen(() => _profilDupInfo()).ms + ' ms');
  z.push('Profil-Filter/Suche: ' + messen(() => _profilGefiltert()).ms + ' ms');

  // ── Backup ──
  z.push('');
  z.push('GESAMT-BACKUP (Zusammenstellen, ohne Datei)');
  const t0 = jetzt();
  let ex = { idb: {}, ls: {} }, sc = {};
  try { ex = await _backupExtras(); } catch (e) {}
  const tEx = Math.round(jetzt() - t0);
  const t1 = jetzt();
  try { sc = await _backupScans(); } catch (e) {}
  const tSc = Math.round(jetzt() - t1);
  z.push('Einstellungen/Schlüssel: ' + zahl(Object.keys(ex.idb).length + Object.keys(ex.ls).length) + ' · ' + tEx + ' ms · Spiel-Scans: ' + zahl(Object.keys(sc).length) + ' · ' + tSc + ' ms');
  z.push('Geschätzte Größe der Backup-Datei: ca. ' + MB(bp.summe + bl.summe + wShots.summe + lCodeZeichen + kvZeichen));
  return z.join('\n');
}

// Alte Profil-Kopie im localStorage (BC_PROFILES_v11): Rückfallebene aus der Zeit vor der Datenbank. Bei tausenden Profilen füllt sie
// den ~5 MB großen localStorage und veraltet; nur mit Rückfrage entfernen, und erst wenn alles davon in der Datenbank steht.
function lsProfilKopieEntfernen() {
  let roh = null;
  try { roh = localStorage.getItem('BC_PROFILES_v11'); } catch (e) {}
  if (!roh) { showStatus('ℹ️ Keine alte Profil-Kopie im Browser-Speicher vorhanden', 'info'); return; }
  let kopie = null;
  try { kopie = JSON.parse(roh); } catch (e) {}
  const mb = (roh.length / 1048576).toFixed(1).replace('.', ',');
  const nurKopie = (kopie && typeof kopie === 'object') ? Object.keys(kopie).filter(n => !PROFILES[n]) : [];
  if (nurKopie.length) {
    if (!confirm(nurKopie.length + ' Profile stehen nur in der alten Kopie, nicht in der Datenbank:\n\n'
        + nurKopie.slice(0, 10).join('\n') + (nurKopie.length > 10 ? '\n… und ' + (nurKopie.length - 10) + ' weitere' : '')
        + '\n\nOK = diese Profile zuerst in die Datenbank übernehmen (nichts geht verloren)\nAbbrechen = nichts verändern')) return;
    nurKopie.forEach(n => { PROFILES[n] = kopie[n]; });
    _saveProfilesJetzt();
    showStatus('✅ ' + nurKopie.length + ' Profile aus der alten Kopie in die Datenbank übernommen', 'success');
  }
  if (!confirm('Alte Profil-Kopie (' + mb + ' MB) aus dem Browser-Speicher entfernen?\n\nAlle ' + Object.keys(PROFILES).length
      + ' Profile bleiben in der Datenbank erhalten. Danach ist im Browser-Speicher wieder Platz für Einstellungen.')) return;
  try { localStorage.removeItem('BC_PROFILES_v11'); showStatus('🧹 Alte Profil-Kopie (' + mb + ' MB) entfernt – die Profile liegen in der Datenbank', 'success'); }
  catch (e) { showStatus('❌ Entfernen fehlgeschlagen: ' + e.message, 'error'); }
}

// Katalog-Kopie im localStorage (BC_CACHE_v12) entfernen – der Item-Katalog liegt in der Datenbank. Nur mit Rückfrage; steht er dort noch
// nicht, wird er vorher übernommen.
async function lsKatalogKopieEntfernen() {
  let roh = null;
  try { roh = localStorage.getItem(KATALOG_KEY); } catch (e) {}
  if (!roh) { showStatus('ℹ️ Keine Katalog-Kopie im Browser-Speicher vorhanden', 'info'); return; }
  const mb = (roh.length / 1048576).toFixed(1).replace('.', ',');
  if (!confirm('Katalog-Kopie (' + mb + ' MB) aus dem Browser-Speicher entfernen?\n\nDer Item-Katalog liegt in der Datenbank (und wird beim nächsten Laden aus dem Spiel erneuert).')) return;
  const inDb = await idbGet(KATALOG_KEY);
  if (!(inDb && Object.keys(inDb).length)) {
    let kopie = null;
    try { kopie = JSON.parse(roh); } catch (e) {}
    if (!kopie || !Object.keys(kopie).length) { showStatus('❌ Katalog-Kopie nicht lesbar – nichts entfernt', 'error'); return; }
    if (!(await idbSet(KATALOG_KEY, kopie))) { showStatus('❌ Katalog konnte nicht in die Datenbank übernommen werden – nichts entfernt', 'error'); return; }
  }
  try { localStorage.removeItem(KATALOG_KEY); showStatus('🧹 Katalog-Kopie (' + mb + ' MB) entfernt – der Katalog liegt in der Datenbank', 'success'); }
  catch (e) { showStatus('❌ Entfernen fehlgeschlagen: ' + e.message, 'error'); }
}

let _exportInfoText = '';
async function exportInfoErzeugen() {
  const box = document.getElementById('exportInfoText');
  if (box) box.textContent = '⏳ Wird gemessen …';
  try {
    _exportInfoText = await exportInfoSammeln();
    if (box) box.textContent = _exportInfoText;
  } catch (e) {
    _exportInfoText = '';
    if (box) box.textContent = '❌ Fehler: ' + e.message;
  }
}
async function exportInfoKopieren() {
  if (!_exportInfoText) await exportInfoErzeugen();
  try { await navigator.clipboard.writeText(_exportInfoText); showStatus('📋 Export-Info kopiert', 'success'); }
  catch (e) { showStatus('❌ Kopieren fehlgeschlagen – Text bitte von Hand markieren', 'error'); }
}


/* Nur der (kleine) LSCG-Cache geht beim Verbinden ins Spiel. Die Curse-Datenbank selbst wird nicht mehr hinübergeschoben:
   zum Anziehen schickt das Tool den einzelnen Eintrag mit (WEAR_CURSE/injectEntry). */
function _pushLscgCacheToBC() {
  if (!_connected || Object.keys(CURSE_CACHE_LSCG).length === 0) return false;
  bcSend({ type: 'LOAD_LSCG_CACHE', cache: CURSE_CACHE_LSCG }, true);
  return true;
}

// ── Bridge-Handler: Nachrichtentypen aus dem Spiel, registriert bei bridge.js (SPLIT-02/03). Körper unverändert aus dem früheren switch; break → return. ──
onBridgeMessage('PONG', function(ev) {
      console.log('[BCK-Popup] PONG \u2705 Verbunden!');
      if (!_connected) {
        _connected = true;
        if (_pingInterval) { clearInterval(_pingInterval); _pingInterval = null; }
        document.getElementById('connStatus').textContent = 'Verbunden';
        document.getElementById('connStatus').dataset.conn = 'on';
        document.getElementById('connectHint')?.classList.add('hidden');
        _pushLscgCacheToBC();
        // Sende-Bremse (Limit der BC-Sendewarteschlange) nach jedem Verbinden neu setzen – BC kann neu geladen worden sein
        try { sendeBremseAnwenden(); } catch (e) {}
        // Dauer-Emote erst setzen, wenn PLAYER_DATA den Spieler bestätigt hat (siehe dort)
        _dauerEmoteOffen = true;
        // Sofort Raum scannen + Interval starten
        bcSend({ type: 'GET_PLAYER' }, true);
        startRoomScan();
        // Auto-Scan: Craft/Curse + LSCG-Outfits beim Room-Join
        // Erster Scan nach 3s – BC braucht Zeit um ChatRoomCharacter zu befüllen
        setTimeout(function() {
          if (!_connected) return;
          _triggerAutoScan('join');
        }, 3000);
        // Zweiter LSCG-Scan nach 12s: fängt Charaktere die beim ersten Scan (3s) noch
        // nicht fertig geladen hatten. Direkt aufrufen (kein Debounce-Reset nötig).
        setTimeout(function() {
          if (!_connected) return;
          _triggerLscgScan('join-retry');
          _updateAutoScanBadge('join-retry');
        }, 12000);
        // Pausierte Abläufe (Auto-Screenshot, Bilderserien …) setzt der
        // Spiel-Server-Wächter fort, sobald BC eingeloggt/im Raum und stabil ist.
      }
      // Alter Loader schickt keinen Zustand mit → null = "unbekannt, wie bisher"
      _gameStateSet(ev.data.game);
});

// Loader meldet jede Änderung des Spiel-Server-Zustands (DC, Relog, Raumwechsel)
onBridgeMessage('GAME_STATE', function(ev) {
      _gameStateSet(ev.data.game);
});

// Schloss-Regeln (_lockFilterPrelude) haben beim Anlegen ein fremdes Schloss
// entfernt oder zu deinem High-Security-Schloss gemacht. Meldungen eines
// Outfits kommen in einem Rutsch → innerhalb von 2 s in einer Zeile sammeln.
let _lockStripBuf = [];
let _lockStripTs  = 0;
onBridgeMessage('LOCK_STRIPPED', function(ev) {
      const now = Date.now();
      if (now - _lockStripTs > 2000) _lockStripBuf = [];
      _lockStripTs = now;
      _lockStripBuf.push(String(ev.data.lock || '?') + ' an ' + String(ev.data.group || '?')
        + (ev.data.by != null ? ' (von #' + ev.data.by + ')' : '')
        + (ev.data.aktion === 'meins' ? ' → dein High-Security' + (ev.data.info ? ' (' + String(ev.data.info) + ')' : '')
          : ev.data.aktion === 'dogs' ? ' → DOGS, du als Besitzerin'
          : ev.data.aktion === 'setzer' ? ' → behalten, Setzer: ' + String(ev.data.info || '?')
          : ev.data.aktion === 'afc' ? ' → AFC-Herzschloss, Besitzer: ' + String(ev.data.info || '?')
          : ev.data.aktion === 'umwandeln' ? ' → umgewandelt: ' + String(ev.data.info || '?')
          : ev.data.aktion === 'zeit' ? ' → behalten, Timer ' + String(ev.data.info || '?')
          : ' entfernt'));
      const n = _lockStripBuf.length;
      showStatus('🔓 ' + (n === 1 ? 'Fremdes Schloss' : n + ' fremde Schlösser') + ': '
        + _lockStripBuf.join(', '), 'success');
});

// Spiel-Tab ist auf ein unbekanntes Mod-Schloss gestoßen → eigene Regel-Zeile anbieten
onBridgeMessage('LOCK_SEEN', function(ev) {
      if (!_lockModSeenAdd(ev.data.lock)) return;
      _lockRulesRender();
      showStatus('🧩 Neues Mod-Schloss entdeckt: ' + String(ev.data.lock).trim()
        + ' – eigene Regel unter Einstellungen → Werkzeuge → Fremde Schlösser', 'info');
});

onBridgeMessage('CACHE_DATA', function(ev) {
      console.log('[BCK-Popup] CACHE_DATA err=' + ev.data.err, 'groups=' + Object.keys(ev.data.cache ?? {}).length);
      document.getElementById('loadingSpinner').classList.add('hidden');
      document.getElementById('loadCacheBtn').disabled = false;
      if (ev.data.err) { showStatus('\u274c ' + ev.data.err, 'error'); return; }
      const _data  = ev.data.cache ?? {};
      const _items = Object.values(_data).reduce((s,g) => s + Object.keys(g).length, 0);
      if (_items === 0) { showStatus('\u274c Kein Cache erhalten \u2013 Bist du im Spiel?', 'error'); return; }
      CACHE = _data;
      // Asset-Basis fuer Vorschaubild-URLs merken (Export-Katalog)
      if (ev.data.assetBase)   { BC_ASSET_BASE   = ev.data.assetBase;   try { localStorage.setItem('BC_ASSET_BASE_v1', BC_ASSET_BASE); } catch {} }
      if (ev.data.assetFamily) { BC_ASSET_FAMILY = ev.data.assetFamily; try { localStorage.setItem('BC_ASSET_FAMILY_v1', BC_ASSET_FAMILY); } catch {} }
      _katalogVomSpiel = true;
      // Datenbank statt localStorage (der Katalog sprengt dort das 5-MB-Limit); die alte Kopie dort geht erst nach erfolgreichem Schreiben weg
      idbSet(KATALOG_KEY, _data).then(ok => { if (ok) { try { localStorage.removeItem(KATALOG_KEY); } catch {} } });
      const _mc = Object.values(_data).flatMap(g => Object.values(g)).filter(i => i.archetype === 'modular').length;
      document.getElementById('cacheInfo').textContent = '\u2705 ' + _items + ' Items \u00b7 ' + Object.keys(_data).length + ' Gruppen \u00b7 \ud83e\udde9 ' + _mc + ' modular';
      document.getElementById('clearBtn').classList.remove('hidden');
      document.getElementById('connectHint')?.classList.add('hidden');
      renderGroups();
      showEmpty();
      showStatus('\u2705 ' + _items + ' Items geladen!', 'success');
      bcSend({ type: 'GET_PLAYER' });
});

onBridgeMessage('POS_DATA', function(ev) {
      _handlePosData(ev.data);
});

onBridgeMessage('PLAYER_DATA', function(ev) {
      if (ev.data.game) _gameStateSet(ev.data.game);
      if (!ev.data.err) {
        // Spieler-Check: anderer BC-Account als beim letzten Mal → nachfragen
        if (!_playerChecked && ev.data.memberNumber) {
          _playerChecked = true;
          const last = localStorage.getItem(_LAST_MEMBER_KEY);
          if (last && Number(last) !== ev.data.memberNumber) {
            if (!confirm('⚠️ Anderer Spieler erkannt!\n\nJetzt: ' + ev.data.name + ' #' + ev.data.memberNumber
                + '\nZuletzt: #' + last + '\n\nTrotzdem verbinden?')) {
              _connected = false;
              _playerChecked = false;
              _playerAbgelehnt = true;
              stopRoomScan();
              const cs = document.getElementById('connStatus');
              if (cs) { cs.textContent = 'Falscher Spieler – nicht verbunden'; cs.dataset.conn = 'off'; }
              showStatus('❌ Verbindung abgelehnt: anderer Spieler (#' + ev.data.memberNumber + ')', 'error');
              return;
            }
          }
          try { localStorage.setItem(_LAST_MEMBER_KEY, String(ev.data.memberNumber)); } catch {}
        }
        if (ev.data.memberNumber) { try { _dauerEmoteVerbunden(); } catch (e) { console.warn('[BCK-Popup] Dauer-Emote:', e); } }
        const _pi = document.getElementById('playerInfo');
        if (_pi) { _pi.textContent = '👤 ' + ev.data.name + ' #' + ev.data.memberNumber; _pi.style.display = ''; }
        renderRoomMembers(ev.data);
        if (typeof _spielerSetRoom === 'function') _spielerSetRoom(ev.data);
      } else {
        console.warn('[BCK-Popup] PLAYER_DATA Fehler:', ev.data.err);
      }
});

onBridgeMessage('BOT_EV_STATUS', function(ev) {
      _evIntervalStatusUpdate(ev.data.evId, ev.data.nextMs, ev.data.lo, ev.data.hi, ev.data.cnt);
});

onBridgeMessage('BOT_LOG', function(ev) {
      logPush(ev.data.entry);
});

onBridgeMessage('BOT_MONEY', function(ev) {
      _moneyApply(ev.data.memberNum, ev.data.name, ev.data.delta, ev.data.setVal);
});

onBridgeMessage('BOT_SHOP', function(ev) {
      _shopLogPurchase(ev.data);
});

onBridgeMessage('BOT_RANG', function(ev) {
      _rankApply(ev.data.memberNum, ev.data.name, ev.data.rankId, 'bot');
});

onBridgeMessage('BOT_SET_ZONE', function(ev) {
      _botSetZone(ev.data.botId, ev.data.zoneName, ev.data.slot, ev.data.x, ev.data.y);
});

onBridgeMessage('BOT_VAR', function(ev) {
      _botVarApply(ev.data.memberNum, ev.data.name, ev.data.value);
});

// Antwort auf einen Probelauf – die Anzeige baut bot-ui.js
onBridgeMessage('BOT_PROBE', function(ev) {
      if (typeof _probeEmpfangen === 'function') _probeEmpfangen(ev.data);
});

// Der Bot meldet eine Inventar-Buchung oder den Stand der Ausleihen.
onBridgeMessage('BOT_KEYBERICHT', function(ev) {
      if (typeof _keyBerichtZeigen === 'function') _keyBerichtZeigen(ev.data.bericht);
});

onBridgeMessage('BOT_INVENTAR', function(ev) {
      if (typeof _invApply === 'function') _invApply(ev.data);
});

onBridgeMessage('BOT_MAPKEY', function(ev) {
      if (typeof _playerKeyApply === 'function') _playerKeyApply(ev.data.memberNum, ev.data.name, ev.data.key, ev.data.has);
});

onBridgeMessage('RANG_INIT', function(ev) {
      // Spieler registrieren ohne Rang – nur wenn noch nicht bekannt
      const rid = String(ev.data.memberNum);
      if (rid && !_rankData.players[rid]) {
        _rankData.players[rid] = { name: ev.data.name || ('#'+rid), rankId: null, assignedAt: Date.now(), history: [] };
        _saveRank();
        if (document.getElementById('tab-rank')?.classList.contains('active')) renderRankPlayers();
        const btn = document.getElementById('tab-rank-btn');
        if (btn) { const total = Object.values(_rankData.players).filter(x=>x.rankId).length; btn.textContent = '🏆 Rang ('+total+')'; }
        if (document.getElementById('tab-rank')?.classList.contains('active')) renderRankPlayers();
      } else if (rid && _rankData.players[rid]) {
        // Name aktuell halten bei Rejoin
        _rankData.players[rid].name = ev.data.name || _rankData.players[rid].name;
        _saveRank();
      }
});

onBridgeMessage('MONEY_INIT_NEW', function(ev) {
      // Neuer Spieler - nur eintragen wenn noch nicht vorhanden (0 Gold)
      const mn = ev.data.memberNum;
      if (mn && !_money.balances[mn]) {
        _money.balances[mn] = { name: ev.data.name || ('#'+mn), balance: 0 };
        _saveMoney();
        // Tab-Badge immer aktualisieren (nicht nur wenn Tab aktiv)
        const _moneyBtn = document.getElementById('tab-money-btn');
        if (_moneyBtn) _moneyBtn.textContent = '💰 Money (' + Object.keys(_money.balances).length + ')';
        if (document.getElementById('tab-money')?.classList.contains('active')) renderMoneyTab();
      } else if (mn && _money.balances[mn] && ev.data.name) {
        // Name aktuell halten bei Rejoin
        _money.balances[mn].name = ev.data.name;
      }
});

onBridgeMessage('MONEY_QUERY', function(ev) {
      const id = ev.data.memberNum; // raw MemberNumber key
      const p = _money.balances[id];
      const bal = p?.balance ?? 0;
      const cur = _money.settings.name || 'Gold';
      const name = ev.data.name || ('#'+ev.data.memberNum);
      // Find any active bot to send the response
      const actBot = _bots.find(b=>b.laufend);
      if (actBot) {
        const queryTyp = _money.settings.queryTyp ?? 'whisper';
        const msgType = queryTyp === 'whisper' ? 'Whisper' : 'Chat';
        const memberNum = ev.data.memberNum;
        const msg = `Du hast ${bal} ${cur}`;
        const code = msgType === 'Whisper'
          ? `ServerSend('ChatRoomChat',{Content:${JSON.stringify(msg)},Type:'Whisper',Target:${memberNum}});`
          : `ServerSend('ChatRoomChat',{Content:${JSON.stringify(name+': '+msg)},Type:'Chat'});`;
        bcSend({type:'EXEC', code});
      }
});

onBridgeMessage('BOT_ROOM_EVER', function(ev) {
      // Spieler die je da waren persistieren – überlebt Konfigurator-Neustart
      const reKey = 'BC_RoomEver_v1';
      try {
        const reData = JSON.parse(localStorage.getItem(reKey)||'{}');
        reData[ev.data.botId] = ev.data.members;
        localStorage.setItem(reKey, JSON.stringify(reData));
      } catch {}
});

onBridgeMessage('EXEC_OK', function(ev) {
      console.log('[BCK-Popup] EXEC_OK \u2705');
      showStatus('\u2705 Ausgef\u00fchrt!', 'success');
});

onBridgeMessage('EXEC_ERR', function(ev) {
      console.error('[BCK-Popup] EXEC_ERR:', ev.data.msg);
      showStatus('\u274c Fehler: ' + ev.data.msg, 'error');
});

onBridgeMessage('CURSE_DATA', function(ev) {
      _handleCurseData(ev.data);
});

onBridgeMessage('LSCG_CACHE_DATA', function(ev) {
      Object.assign(CURSE_CACHE_LSCG, ev.data.cache ?? {});
      if (_pendingExport) {
        _exportLscgCache = ev.data.cache ?? {};
        _tryFinishExport();
      }
});

onBridgeMessage('CRAFT_CACHE_DATA', function(ev) {
      // FIX: was incorrectly merging into CURSE_DB, corrupting it with craft-cache entries
      // Craft-cache is already part of CURSE_DB structure; just merge missing keys safely
      if (ev.data.cache) {
        for (const [k, v] of Object.entries(ev.data.cache)) {
          if (!CURSE_DB[k]) CURSE_DB[k] = v; // only add truly new entries, don't overwrite
        }
      }
      if (_pendingExport) {
        _exportCraftCache = ev.data.cache ?? {};
        _tryFinishExport();
      }
});

onBridgeMessage('WEAR_CURSE_OK', function(ev) {
      showStatus('\u2705 ' + (ev.data.msg || 'Curse angelegt!'), 'success');
});

onBridgeMessage('WEAR_CURSE_ERR', function(ev) {
      _curseWaechterStopp();   // lie\u00df sich gar nicht anlegen \u2013 nichts nachzupr\u00fcfen
      showStatus('\u274c Curse-Fehler: ' + ev.data.msg, 'error');
});

onBridgeMessage('CURSE_OUTFIT_DATA', function(ev) {
      _curseOutfitAntwort(ev.data);
});

onBridgeMessage('CURSE_PRUEF_DATA', function(ev) {
      _curseWaechterAntwort(ev.data);
});

onBridgeMessage('CT_CHAT_MSG', function(ev) {
      console.log('%c[CURSE-TEST] ' + (ev.data.event === 'curse_end' ? '✅ CURSE ENDE' : '🔮 CURSE START') + ' erkannt → "' + ev.data.content + '"',
        'background:' + (ev.data.event === 'curse_end' ? '#064e3b' : '#78350f') + ';color:#fff;font-weight:700;padding:2px 6px;border-radius:3px');
      _ctHandleChatMsg(ev.data.event, ev.data.content);
});

onBridgeMessage('CHAR_APPEARANCE_DATA', function(ev) {
      const _cb = _pendingOutfitSave[ev.data.reqId];
      if (!_cb) return;
      delete _pendingOutfitSave[ev.data.reqId];
      if (ev.data.err) { showStatus('\u274c Outfit-Laden fehlgeschlagen: ' + ev.data.err, 'error'); return; }
      _cb(ev.data.items ?? [], ev.data.name ?? '');
});

onBridgeMessage('DAUEREMOTE_LISTE', function(ev) {
      const liste = Array.isArray(ev.data.liste) ? ev.data.liste.filter(_dauerEmoteName).slice(0, 200) : [];
      if (!liste.length) return;
      const d = dauerEmoteLesen();
      if (JSON.stringify(d.liste) === JSON.stringify(liste)) return;   // unverändert → offene Auswahl nicht neu aufbauen
      d.liste = liste;
      _dauerEmoteSpeichern(d);
      _dauerEmoteZeigen();
});

onBridgeMessage('DEFAULT_OUTFIT_DATA', function(ev) {
      if (ev.data.reqId !== _pendingDefaultOutfitCapture) return;
      _pendingDefaultOutfitCapture = null;
      if (ev.data.err) { showStatus('\u274c Standard-Outfit Fehler: ' + ev.data.err, 'error'); return; }
      CURSE_DEFAULT_OUTFIT_CODE = ev.data.data;
      CURSE_DEFAULT_OUTFIT_DATE = new Date().toLocaleString('de-DE', { day:'2-digit', month:'2-digit', hour:'2-digit', minute:'2-digit' });
      _saveCurseDefaultOutfit();
      _updateCurseDefaultOutfitBtn();
      showStatus('\ud83c\udfe0 Standard-Outfit gemerkt (' + (ev.data.count ?? '?') + ' Items)', 'success');
});

onBridgeMessage('SCREENSHOT_DATA', function(ev) {
      _handleScreenshotData(ev.data);
});

onBridgeMessage('CANVAS_PREVIEW_DATA', function(ev) {
      _handleCanvasPreviewData(ev.data);
});

onBridgeMessage('OUTFIT_SCAN_DATA', function(ev) {
      _handleOutfitScanData(ev.data);
});

onBridgeMessage('LSCG_OUTFITS_DATA', function(ev) {
      _handleLscgOutfitsData(ev.data);
});

onBridgeMessage('MBS_WHEEL_DATA', function(ev) {
      _handleMbsWheelData(ev.data);
});

onBridgeMessage('LOCKS_DATA', function(ev) {
      _handleLocksData(ev.data);
});


function loadCacheFromBC() {
  console.log('[BCK-Popup] loadCacheFromBC() | opener=' + !!window.opener + ' closed=' + window.opener?.closed);
  const btn = document.getElementById('loadCacheBtn');
  btn.disabled = true;
  document.getElementById('loadingSpinner').classList.remove('hidden');
  showStatus('\u23f3 Verbinde mit Spiel\u2026', 'info');
  if (!bcSend({ type: 'GET_CACHE', force: true })) {
    document.getElementById('loadingSpinner').classList.add('hidden');
    btn.disabled = false;
  }
}

function clearCache() {
  if (!confirm('Cache l\u00f6schen?')) return;
  CACHE = {};
  _katalogVomSpiel = true;
  idbSet(KATALOG_KEY, {});
  try { localStorage.removeItem(KATALOG_KEY); } catch {}
  document.getElementById('cacheInfo').textContent = 'Kein Cache';
  document.getElementById('clearBtn').classList.add('hidden');
  document.getElementById('connectHint')?.classList.remove('hidden');
  document.getElementById('groupsList').innerHTML = '';
  showEmpty();
}

function showStatus(msg, type) {
  type = type || 'info';
  const el = document.getElementById('statusMsg');
  if (!el) return;
  el.textContent = msg;
  el.className = 'status-msg status-' + type;
  el.classList.remove('hidden');
  clearTimeout(el._t);
  el._t = setTimeout(function() { el.classList.add('hidden'); }, 4000);
}

function executeCode() {
  const code = document.getElementById('codeOut').value.trim();
  if (!code) return;
  showStatus('\u23f3 Wird ausgef\u00fchrt\u2026', 'info');
  bcSend({ type: 'EXEC', code: '(function(){\n' + code + '\n})();' });
}

// copyCode: see above

function executeOutfitCode() {
  const code = document.getElementById('outfitCode').value.trim();
  if (!code) return;
  showStatus('\u23f3 Outfit wird ausgef\u00fchrt\u2026', 'info');
  bcSend({ type: 'EXEC', code: '(function(){\n' + code + '\n})();' });
}

// copyOutfitCode: see above


// ══════════════════════════════════════════════════════
//  RAUM-SCANNER
// ══════════════════════════════════════════════════════
let _roomScanInterval = null;
let _myMemberNumber    = null;
let _myMemberName      = null;
let _selectedMemberNum = null;  // Konfigurator-Ziel
let _outfitTargetNum   = null;  // Outfit-Ziel (null = selbst)
let _lastRoomMembers   = [];    // letzter bekannter Raum-Snapshot

// Grace-Period: Spieler muss GRACE_NEEDED aufeinanderfolgende Scans fehlen
// bevor er als "verlassen" gilt. BC leert ChatRoomCharacter kurz beim Sync.
const GRACE_NEEDED = 2;  // 2 × 5s = 10s grace for sync drops
const _missCount   = {};  // memberNum → aufeinanderfolgende Fehlscans

// ── Room Dropdown + Leiste ────────────────────────────────────────────────
let _favMembers        = new Set();   // member numbers that are favorited
let _leisteMembers     = [];          // [{num, name}] — ordered
let _leisteActiveNum   = null;        // currently active chip in Leiste
let _roomDdOpen        = false;
let _roomDdFilter      = '';

try {
  const _fv = localStorage.getItem('BC_FAV_MEMBERS_v1');
  if (_fv) _favMembers = new Set(JSON.parse(_fv));
} catch(e) {}
_kleinLaden('BC_FAV_MEMBERS_v1', _favMembers);   // die Raumliste zeichnet sich beim nächsten Spieler-Update von selbst neu

function _saveFavMembers() {
  _kleinSpeichern('BC_FAV_MEMBERS_v1', _favMembers);
}

// ── Auto-Scan: Craft/Curse + LSCG-Outfits ─────────────────────
// Debounce statt Cooldown: Rapid-Fire-Events werden zu einem einzigen Scan zusammengefasst.
// Beide Scanner laufen immer synchron – kein gegenseitiges Blockieren mehr.
let _autoScanDebounce  = null;   // gemeinsamer Debounce-Timer
let _autoScanLastReason = '';    // Grund des letzten Events für Badge

function _triggerLscgScan(reason) {
  if (!_connected) return;
  console.log('[BCU] LSCG-Scan:', reason);
  bcSend({ type: 'GET_OUTFIT_SCAN', _auto: true }, true);
  bcSend({ type: 'GET_LSCG_OUTFITS' }, true);
  _mbsWheelPending = false;
  bcSend({ type: 'GET_MBS_WHEEL', _auto: true }, true);
}

function _triggerCurseScan(reason) {
  if (!_connected) return;
  console.log('[BCU] Curse-Scan:', reason);
  _sendCurseScanRequest(true);
}

function _triggerAutoScan(reason) {
  if (!_connected) return;
  // Letzten Grund merken (wichtig wenn mehrere Events kommen bevor Debounce feuert)
  _autoScanLastReason = reason;
  clearTimeout(_autoScanDebounce);
  _autoScanDebounce = setTimeout(function() {
    _autoScanDebounce = null;
    if (!_connected) return;
    _triggerLscgScan(_autoScanLastReason);
    _triggerCurseScan(_autoScanLastReason);
    _updateAutoScanBadge(_autoScanLastReason);
  }, 1500);
}

function _updateAutoScanBadge(reason) {
  const time = new Date().toLocaleTimeString();
  const label = reason === 'join' ? '🚪 Join' : reason === 'join-retry' ? '🔁 Join-Retry' : ('👤 +' + reason);
  ['csAutoScanStatus', 'osAutoScanStatus'].forEach(function(id) {
    const el = document.getElementById(id);
    if (el) { el.textContent = '🔄 Auto-Scan: ' + label + ' ' + time; el.style.display = ''; }
  });
}

function scanRoom() {
  if (!_connected) return;
  const btn = document.getElementById('roomRefreshBtn');
  if (btn) { btn.textContent = '⏳'; btn.classList.add('room-scanning'); }
  bcSend({ type: 'GET_PLAYER' }, true);
}

function startRoomScan() {
  if (_roomScanInterval) clearInterval(_roomScanInterval);
  _roomScanInterval = setInterval(function() {
    if (_connected) scanRoom();
  }, 5000);
  console.log('[BCK-Popup] Raum-Scanner gestartet (alle 5s)');
}

function stopRoomScan() {
  if (_roomScanInterval) { clearInterval(_roomScanInterval); _roomScanInterval = null; }
}

function renderRoomMembers(data) {
  const btn = document.getElementById('roomRefreshBtn');
  if (btn) { btn.textContent = '🔄'; btn.classList.remove('room-scanning'); }

  _myMemberNumber = data.memberNumber;
  if (typeof data.name === 'string' && data.name) _myMemberName = data.name;
  const freshMembers = data.members ?? [];
  const freshNums    = new Set(freshMembers.map(m => m.num));

  // ── Neue Spieler erkennen → Auto-Scan auslösen ───────────────────────────
  const prevNums = new Set(_lastRoomMembers.map(function(m) { return m.num; }));
  const newJoiners = freshMembers.filter(function(m) {
    return m.num !== _myMemberNumber && !prevNums.has(m.num);
  });
  if (newJoiners.length > 0) {
    const names = newJoiners.map(function(m) { return m.name; }).join(', ');
    // _triggerAutoScan hat eingebauten 1.5s Debounce – direkt aufrufen.
    // Mehrere schnell-joinende Spieler werden automatisch zu einem Scan zusammengefasst.
    _triggerAutoScan(names);
  }

  // ── Grace-Period-Logik ────────────────────────────────────────────────────
  // Frische Spieler: Miss-Zähler auf 0 zurücksetzen
  for (const m of freshMembers) _missCount[m.num] = 0;

  // Vermisste Spieler: Zähler hochzählen, erst nach GRACE_NEEDED resetten
  const tracked = new Set([
    ...(_selectedMemberNum ? [_selectedMemberNum] : []),
    ...(_outfitTargetNum   ? [_outfitTargetNum]   : []),
  ]);
  for (const num of tracked) {
    if (!freshNums.has(num)) {
      _missCount[num] = (_missCount[num] || 0) + 1;
      console.log('[BCK-Popup] Spieler #' + num + ' fehlt im Scan (' + _missCount[num] + '/' + GRACE_NEEDED + ')');
    }
  }

  // Konfigurator-Ziel zurücksetzen wenn GRACE_NEEDED überschritten
  if (_selectedMemberNum && (_missCount[_selectedMemberNum] || 0) >= GRACE_NEEDED) {
    console.log('[BCK-Popup] Spieler #' + _selectedMemberNum + ' hat Raum verlassen → reset Konfig-Ziel');
    delete _missCount[_selectedMemberNum];
    _selectedMemberNum = null;
    const modeEl = document.getElementById('targetMode');
    if (modeEl) { modeEl.value = 'self'; onTargetChange(); }
  }

  // Outfit-Ziel zurücksetzen wenn GRACE_NEEDED überschritten
  if (_outfitTargetNum && (_missCount[_outfitTargetNum] || 0) >= GRACE_NEEDED) {
    console.log('[BCK-Popup] Outfit-Ziel #' + _outfitTargetNum + ' hat Raum verlassen → reset');
    delete _missCount[_outfitTargetNum];
    _outfitTargetNum = null;
  }

  // ── Snapshot: frische Daten PLUS bekannte aber kurz fehlende speichern ────
  // Spieler die noch innerhalb der Grace-Period sind trotzdem in der Liste lassen
  const graceMembers = _lastRoomMembers.filter(m =>
    !freshNums.has(m.num) &&
    m.num !== _myMemberNumber &&
    (_missCount[m.num] || 0) < GRACE_NEEDED
  );
  _lastRoomMembers = [...freshMembers, ...graceMembers];

  // ── Dropdown-Trigger Label aktualisieren ─────────────────────────────────
  const lbl = document.getElementById('roomDdLabel');
  if (lbl) {
    const cnt = _lastRoomMembers.length;
    lbl.textContent = cnt ? cnt + ' Spieler im Raum' : '– Niemand im Raum –';
  }

  // ── Leiste: Mitglieder die den Raum verlassen haben entfernen ────────────
  const validNums = new Set(_lastRoomMembers.map(m => m.num));
  _leisteMembers = _leisteMembers.filter(m => validNums.has(m.num));
  if (_leisteActiveNum && !validNums.has(_leisteActiveNum)) _leisteActiveNum = null;

  // ── Dropdown-Liste neu rendern ────────────────────────────────────────────
  renderRoomDropdown();

  // ── Leiste neu rendern ────────────────────────────────────────────────────
  renderLeiste();

  // ── Konfigurator-Dropdown aktualisieren ───────────────────────────────────
  const sel = document.getElementById('targetMember');
  if (sel) {
    const others = _lastRoomMembers.filter(m => m.num !== _myMemberNumber);
    sel.innerHTML = '<option value="">– Auswählen –</option>' +
      others.map(m => '<option value="' + m.num + '"' + (m.num === _selectedMemberNum ? ' selected' : '') + '>' + escHtml(m.name) + ' #' + m.num + '</option>').join('');
    if (_selectedMemberNum) sel.value = _selectedMemberNum;
  }

  // ── Outfit-Chips aktualisieren ────────────────────────────────────────────
  renderOutfitMemberChips();
}

function renderOutfitMemberChips() {
  const el = document.getElementById('outfitMemberChips');
  if (!el) return;
  const members = _lastRoomMembers;
  if (!members.length) {
    el.innerHTML = '<span style="color:var(--text3);font-size:.75rem">– Niemand im Raum –</span>';
    return;
  }
  el.innerHTML = members.map(m => {
    const isSelf = m.num === _myMemberNumber;
    const isSel  = isSelf ? _outfitTargetNum === null : m.num === _outfitTargetNum;
    const cls    = 'outfit-chip' + (isSelf ? ' self' : '') + (isSel ? ' sel-out' : '');
    return '<span class="' + cls + '" onclick="setOutfitTarget(' + (isSelf ? 'null' : m.num) + ')">'
      + (isSelf ? '👤' : '👥') + ' ' + escHtml(m.name)
      + ' <span class="onum">#' + m.num + '</span></span>';
  }).join('');
}

function setOutfitTarget(num) {
  _outfitTargetNum = num;
  renderOutfitMemberChips();
  // Code neu generieren falls bereits vorhanden
  _autoOutfitCode();
  console.log('[BCK-Popup] Outfit-Ziel:', num === null ? 'selbst (Player)' : '#' + num);
  // FIX: removed duplicate _autoOutfitCode() call that was here
}

/* Fuer HTML-Text und Attributwerte. Das Apostroph muss mit: der Browser
   dekodiert Entities BEVOR er den Inhalt eines onclick-Attributs als JS liest –
   ein Name wie  O'Brien  wuerde sonst das umgebende String-Literal beenden. */
function escHtml(s) {
  return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')
                  .replace(/"/g,'&quot;').replace(/'/g,'&#39;');
}

// ── Lazy-Bilder ─────────────────────────────────────────────────────────
// Screenshots sind Data-URLs (je 50–500 KB). Frueher standen sie direkt im
// HTML: bei tausenden Karten entstanden hunderte MB HTML-Text, und der Browser
// dekodierte JEDES Bild sofort – auch weit ausserhalb des Sichtbereichs.
// Jetzt steht nur der Schluessel im HTML (data-lz = Sammlung, data-lk = Key);
// ein IntersectionObserver setzt src erst kurz bevor das Bild sichtbar wird.
const _LAZY_IMG_QUELLEN = {
  os: k => (typeof LSCG_SCREENSHOTS    !== 'undefined' ? LSCG_SCREENSHOTS[k]    : null),
  pf: k => (typeof PROFILE_SCREENSHOTS !== 'undefined' ? PROFILE_SCREENSHOTS[k] : null),
  mw: k => (typeof _mbsWheelShots      !== 'undefined' ? _mbsWheelShots[k]      : null),
};
function _lazyImg(quelle, key) {
  return '<img data-lz="' + quelle + '" data-lk="' + escHtml(key) + '" alt="" decoding="async">';
}
const _LAZY_ART = { os: 'lscg', pf: 'profile', mw: 'wheel' };
function _lazyImgLaden(img) {
  const q = _LAZY_IMG_QUELLEN[img.dataset.lz];
  const src = q ? q(img.dataset.lk) : null;
  if (src) { img.src = src; return; }
  const art = _LAZY_ART[img.dataset.lz];
  if (art && _bildKeys[art]) _bildNachfordern(art, img);   // noch nicht im Speicher → einzeln aus der Datenbank
}
// Anfragen sammeln und je Art in EINER Abfrage holen (Einzelabrufe dauern Millisekunden, auch während die große Ladung läuft)
const _bildAnfragen = { profile: new Map(), lscg: new Map(), wheel: new Map() };
let _bildAnfrageTimer = null;
function _bildNachfordern(art, img) {
  const m = _bildAnfragen[art], k = img.dataset.lk;
  if (!m.has(k)) m.set(k, []);
  m.get(k).push(img);
  if (!_bildAnfrageTimer) _bildAnfrageTimer = setTimeout(_bildAnfragenAbarbeiten, 0);
}
async function _bildAnfragenAbarbeiten() {
  _bildAnfrageTimer = null;
  for (const art of Object.keys(_bildAnfragen)) {
    const m = _bildAnfragen[art];
    if (!m.size) continue;
    const anfragen = new Map(m);
    m.clear();
    const gefunden = await idbScreenshotGetMany(art, [...anfragen.keys()]);
    _bilderEinfuegen(art, gefunden);
    const karte = _bildMap(art);
    for (const [k, imgs] of anfragen) {
      const v = karte[k];
      if (v) imgs.forEach(i => { if (!i.getAttribute('src')) i.src = v; });
    }
  }
}
// Pro Container ein Observer. neu=true beim kompletten Neu-Rendern: der alte
// Observer wird getrennt, damit er keine abgehaengten Elemente festhaelt.
const _lazyImgIOs = new Map();
function _lazyImgBeobachten(container, neu) {
  if (!container) return;
  const imgs = container.querySelectorAll('img[data-lk]:not([src])');
  if (typeof IntersectionObserver === 'undefined') { imgs.forEach(_lazyImgLaden); return; }
  let io = _lazyImgIOs.get(container);
  if (io && neu) { io.disconnect(); io = null; }
  if (!io) {
    io = new IntersectionObserver(function (entries) {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        io.unobserve(e.target);
        _lazyImgLaden(e.target);
      }
    }, { rootMargin: '2000px 1200px' });   // weit vor dem Sichtbereich: beim Scrollen ist das Bild schon da
    _lazyImgIOs.set(container, io);
  }
  imgs.forEach(i => io.observe(i));
}

// ── Lange Listen portionsweise zeichnen ─────────────────────────────────
// Craft & Curse (12.000 Besitzer), Outfit & Profile (4.300 Karten) und LSCG Outfits (6.900 Spieler) bauten früher ALLES auf einmal: über
// 170.000 DOM-Knoten (je rund 2,3 KB) – und bei jedem Scan wieder von vorn. Jetzt entstehen zuerst nur die ersten Einträge; ein Platzhalter
// am Ende der Liste (IntersectionObserver) holt beim Scrollen die nächste Portion. An den DATEN ändert sich nichts, nur daran, was gerade
// im DOM steht. Beim Verlassen des Tabs gibt _plAbbauen den Beobachter frei.
//   opt.anzahl          Einträge insgesamt
//   opt.bauen(von, bis) HTML der Einträge von (inklusive) bis (exklusive)
//   opt.gewicht(i)      Gewicht des Eintrags i (Standard 1); eine Portion endet, sobald ihr Gewicht das Budget erreicht
//   opt.budget          Gewicht einer Portion (Standard PL_BUDGET)
//   opt.mindestens      so viele Einträge müssen gleich da sein (aufgeklappte Besitzer, Karte im Bearbeiten-Modus …)
//   opt.nachher(cont)   nach jedem Einfügen (z. B. Lazy-Bilder beobachten)
//   opt.name            Beschriftung im Platzhalter ("Besitzern")
// Ohne IntersectionObserver (alte Umgebungen, Tests) wird wie früher alles auf einmal gebaut.
const PL_BUDGET = 120;
const OS_MAX_VORAB = 1500;   // LSCG Outfits: so viele Spieler-Hüllen höchstens vorab beim Neuzeichnen (wie CURSE_MAX_VORAB)
const _plZustand = new WeakMap();   // Container → { opt, bis, io }

// Ende (exklusiv) der Portion, die bei `von` beginnt. Mindestens ein Eintrag je Portion, damit es immer weitergeht.
function _plGrenze(von, opt) {
  const n = opt.anzahl, budget = opt.budget || PL_BUDGET, gew = opt.gewicht;
  let bis = von, g = 0;
  while (bis < n && (bis === von || g < budget)) { const w = gew ? gew(bis) : 1; g += (w >= 1 ? w : 1); bis++; }   // Gewicht 0/NaN zählt als 1, sonst käme nie eine Grenze
  return bis;
}
function _plIstPlatzhalter(el) { return !!(el && el.classList && el.classList.contains('liste-mehr')); }
function _plPlatzhalterHtml(z) {
  const n = z.opt.anzahl;
  return '<div class="liste-mehr" data-pl="1"><span class="liste-mehr-txt">' + z.bis.toLocaleString('de-DE') + ' von ' + n.toLocaleString('de-DE')
    + ' ' + escHtml(z.opt.name || 'Einträgen') + ' gezeigt – der Rest erscheint beim Scrollen</span> '
    + '<button type="button" class="liste-mehr-alle" onclick="_plAlle(this)" title="Alles auf einmal zeichnen (braucht bei großen Listen viel Arbeitsspeicher; Strg+F findet dann alles)">Alle anzeigen</button></div>';
}
// Beobachter und Platzhalter wegnehmen (Tab verlassen, neu zeichnen). Der Inhalt der Liste bleibt unberührt.
function _plAbbauen(container) {
  if (!container) return;
  const z = _plZustand.get(container);
  if (z && z.io) { try { z.io.disconnect(); } catch (e) {} }
  _plZustand.delete(container);
  const l = container.lastElementChild;
  if (_plIstPlatzhalter(l)) l.remove();
}
function _plNachher(container, z) {
  if (!z.opt.nachher) return;
  try { z.opt.nachher(container); } catch (e) { console.warn('[Liste] nachher:', e); }
}
// Nächster scrollbarer Vorfahre (null = die Seite selbst). Mit dem Standard-Root greift rootMargin NICHT über den Rand eines
// verschachtelten Scroll-Containers hinaus – das Vorladen würde erst im sichtbaren Bereich beginnen.
function _plScrollRoot(el) {
  if (typeof getComputedStyle !== 'function' || typeof document === 'undefined') return null;
  for (let p = el && el.parentElement; p && p !== document.body && p !== document.documentElement; p = p.parentElement) {
    let oy = '';
    try { oy = getComputedStyle(p).overflowY; } catch (e) { return null; }
    if (oy === 'auto' || oy === 'scroll') return p;
  }
  return null;
}
function _plBeobachten(container, z) {
  const sent = container.lastElementChild;
  if (!_plIstPlatzhalter(sent) || typeof IntersectionObserver === 'undefined') return;
  z.io = new IntersectionObserver(function (entries) {
    for (const e of entries) if (e.isIntersecting) { _plMehr(container, false); return; }
  }, { root: _plScrollRoot(container), rootMargin: '1500px 0px' });   // genug Vorlauf: beim Scrollen ist die nächste Portion schon da
  z.io.observe(sent);
}
// Liste zeichnen. ersetzen=true: Inhalt des Containers ersetzen; false: hinten anfügen (der Aufrufer hat Altes schon entfernt).
// Gibt zurück, wie viele Einträge jetzt im DOM stehen.
function _plStart(container, opt, ersetzen) {
  if (!container) return 0;
  _plAbbauen(container);
  const n = opt.anzahl;
  const z = { opt, bis: 0, io: null };
  _plZustand.set(container, z);
  if (!n) { if (ersetzen) container.innerHTML = ''; return 0; }
  let bis = _plGrenze(0, opt);
  if (opt.mindestens && opt.mindestens > bis) bis = Math.min(n, opt.mindestens);
  if (typeof IntersectionObserver === 'undefined') bis = n;
  z.bis = bis;
  const html = opt.bauen(0, bis) + (bis < n ? _plPlatzhalterHtml(z) : '');
  if (ersetzen) container.innerHTML = html; else container.insertAdjacentHTML('beforeend', html);
  if (bis < n) _plBeobachten(container, z);
  _plNachher(container, z);
  return bis;
}
// Nächste Portion (oder alles) vor den Platzhalter setzen
function _plMehr(container, alle) {
  const z = _plZustand.get(container);
  if (!z || z.bis >= z.opt.anzahl) return false;
  const sent = container.lastElementChild;
  if (!_plIstPlatzhalter(sent)) return false;
  const bis = alle ? z.opt.anzahl : _plGrenze(z.bis, z.opt);
  const html = z.opt.bauen(z.bis, bis);
  z.bis = bis;
  sent.insertAdjacentHTML('beforebegin', html);
  if (bis >= z.opt.anzahl) {
    sent.remove();
    if (z.io) { try { z.io.disconnect(); } catch (e) {} z.io = null; }
  } else {
    const t = sent.querySelector('.liste-mehr-txt');
    if (t) t.textContent = bis.toLocaleString('de-DE') + ' von ' + z.opt.anzahl.toLocaleString('de-DE') + ' ' + (z.opt.name || 'Einträgen') + ' gezeigt – der Rest erscheint beim Scrollen';
    if (z.io) { z.io.unobserve(sent); z.io.observe(sent); }   // noch im Blick? Dann kommt sofort die nächste Portion
  }
  _plNachher(container, z);
  return true;
}
function _plAlle(btn) {
  const sent = btn && btn.closest ? btn.closest('.liste-mehr') : null;
  if (sent && sent.parentElement) _plMehr(sent.parentElement, true);
}
// Wie viele Einträge stehen gerade im DOM? (0, wenn die Liste nicht portionsweise gezeichnet wurde)
function _plGezeigt(container) { const z = container && _plZustand.get(container); return z ? z.bis : 0; }

/* Fuer Werte, die INNERHALB eines JS-String-Literals in einem Inline-Handler
   stehen, also  onclick="f('<hier>')" . Zwei Ebenen: erst JS-Escaping, damit
   das Literal nicht bricht, dann HTML-Escaping, damit das Attribut nicht
   bricht. Der Browser dreht beides in genau dieser Reihenfolge wieder auf.
   escHtml allein genuegt hier NICHT – dessen &#39; wuerde vom HTML-Parser zu
   einem echten Apostroph und damit wieder zum Problem. */
function escJsAttr(s) {
  return String(s)
    .replace(/\\/g, '\\\\').replace(/'/g, "\\'")
    .replace(/\r/g, '\\r').replace(/\n/g, '\\n')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function selectRoomMember(num) {
  _selectedMemberNum = num;
  const modeEl = document.getElementById('targetMode');
  if (modeEl) { modeEl.value = 'other'; onTargetChange(); }
  const sel = document.getElementById('targetMember');
  if (sel) { sel.value = num; }
  const direct = document.getElementById('targetMemberDirect');
  if (direct) { direct.value = num; }
  if (typeof generate === 'function') generate();
  console.log('[BCK-Popup] Ziel gesetzt: #' + num);
}

// ── Room Dropdown ─────────────────────────────────────────────────────────

function toggleRoomDropdown() {
  _roomDdOpen = !_roomDdOpen;
  const panel   = document.getElementById('roomDdPanel');
  const trigger = document.getElementById('roomDdTrigger');
  const search  = document.getElementById('roomDdSearch');
  if (!panel) return;
  panel.classList.toggle('open', _roomDdOpen);
  trigger?.classList.toggle('open', _roomDdOpen);
  if (_roomDdOpen) {
    _roomDdFilter = '';
    if (search) { search.value = ''; search.focus(); }
    renderRoomDropdown();
    // Close on outside click
    setTimeout(() => {
      document.addEventListener('click', _closeRoomDdOutside, { once: true, capture: true });
    }, 0);
  }
}

function _closeRoomDdOutside(e) {
  const wrap = document.getElementById('roomDdWrap');
  if (wrap && !wrap.contains(e.target)) {
    _roomDdOpen = false;
    document.getElementById('roomDdPanel')?.classList.remove('open');
    document.getElementById('roomDdTrigger')?.classList.remove('open');
  } else if (_roomDdOpen) {
    // Re-attach if click was inside
    setTimeout(() => {
      document.addEventListener('click', _closeRoomDdOutside, { once: true, capture: true });
    }, 0);
  }
}

function filterRoomDropdown(val) {
  _roomDdFilter = (val || '').toLowerCase();
  renderRoomDropdown();
}

function renderRoomDropdown() {
  const list = document.getElementById('roomDdList');
  if (!list) return;

  const all = _lastRoomMembers;
  const filter = _roomDdFilter;

  // Split into favs and others
  const favs   = all.filter(m => _favMembers.has(m.num) && (!filter || m.name.toLowerCase().includes(filter) || String(m.num).includes(filter)));
  const others  = all.filter(m => !_favMembers.has(m.num) && (!filter || m.name.toLowerCase().includes(filter) || String(m.num).includes(filter)));

  function rowHtml(m) {
    const isSelf     = m.num === _myMemberNumber;
    const isFav      = _favMembers.has(m.num);
    const inLeiste   = _leisteMembers.some(x => x.num === m.num);
    let cls = 'room-dd-row';
    if (isSelf)    cls += ' is-self';
    if (inLeiste)  cls += ' in-leiste';
    const favCls = 'room-dd-fav' + (isFav ? ' on' : '');
    const check  = inLeiste ? '<span class="room-dd-check">✓</span>' : '';
    const nameClick = isSelf ? '' : 'onclick="toggleLeisteMember(' + m.num + ',\'' + escJsAttr(m.name) + '\')"';
    return '<div class="' + cls + '">'
      + '<button class="' + favCls + '" onclick="toggleFavMember(' + m.num + ',\'' + escJsAttr(m.name) + '\')" title="Favorit">⭐</button>'
      + '<div class="room-dd-name" ' + nameClick + ' title="' + (isSelf ? 'Du selbst' : (inLeiste ? 'Aus Leiste entfernen' : 'Zur Leiste hinzufügen')) + '">'
      + escHtml(m.name) + ' <span class="room-num">#' + m.num + '</span>' + check
      + '</div>'
      + '</div>';
  }

  let html = '';
  if (favs.length) {
    html += '<div class="room-dd-divider">⭐ Favoriten</div>';
    html += favs.map(rowHtml).join('');
  }
  if (others.length) {
    if (favs.length) html += '<div class="room-dd-divider">Alle</div>';
    html += others.map(rowHtml).join('');
  }
  if (!favs.length && !others.length) {
    html = '<div style="padding:12px;color:var(--text3);font-size:.8125rem;text-align:center">' + (filter ? 'Keine Treffer' : 'Niemand im Raum') + '</div>';
  }
  list.innerHTML = html;
}

function toggleFavMember(num, name) {
  if (_favMembers.has(num)) {
    _favMembers.delete(num);
  } else {
    _favMembers.add(num);
  }
  _saveFavMembers();
  renderRoomDropdown();
}

function toggleLeisteMember(num, name) {
  const idx = _leisteMembers.findIndex(m => m.num === num);
  if (idx !== -1) {
    // Already in Leiste → remove
    _leisteMembers.splice(idx, 1);
    if (_leisteActiveNum === num) {
      _leisteActiveNum = _leisteMembers.length ? _leisteMembers[0].num : null;
      if (_leisteActiveNum) selectRoomMember(_leisteActiveNum);
    }
  } else {
    // Add to Leiste and make active
    _leisteMembers.push({ num, name });
    _leisteActiveNum = num;
    selectRoomMember(num);
  }
  renderLeiste();
  renderRoomDropdown();
}

function removeFromLeiste(num) {
  _leisteMembers = _leisteMembers.filter(m => m.num !== num);
  if (_leisteActiveNum === num) {
    _leisteActiveNum = _leisteMembers.length ? _leisteMembers[0].num : null;
    if (_leisteActiveNum) selectRoomMember(_leisteActiveNum);
  }
  renderLeiste();
  renderRoomDropdown();
}

function setActiveLeisteMember(num) {
  _leisteActiveNum = num;
  selectRoomMember(num);
  renderLeiste();
}

function renderLeiste() {
  const el = document.getElementById('roomLeiste');
  if (!el) return;

  if (!_leisteMembers.length) {
    el.style.display = 'none';
    return;
  }

  el.style.display = 'flex';
  el.innerHTML = _leisteMembers.map(m => {
    const isSelf   = m.num === _myMemberNumber;
    const isActive = m.num === _leisteActiveNum;
    const isFav    = _favMembers.has(m.num);
    let cls = 'room-leiste-chip';
    if (isSelf)   cls += ' is-self';
    if (isActive) cls += ' active';
    return '<span class="' + cls + '" onclick="setActiveLeisteMember(' + m.num + ')" title="Als Ziel setzen">'
      + (isFav ? '<span class="room-leiste-fav">⭐</span>' : '')
      + (isSelf ? '👤 ' : '👥 ')
      + escHtml(m.name) + ' <span class="room-num">#' + m.num + '</span>'
      + '<button class="room-leiste-remove" onclick="event.stopPropagation();removeFromLeiste(' + m.num + ')" title="Entfernen">✕</button>'
      + '</span>';
  }).join('');
}

// ── Auto-load + initial PING ──────────────────────────
const KATALOG_KEY = 'BC_CACHE_v12';
let _katalogVomSpiel = false;   // true, sobald der Katalog frisch aus dem Spiel kam (dann darf kein älterer Stand ihn ersetzen)
(function() {
  console.log('[BCK-Popup] Auto-Init | opener=' + !!window.opener);
  // Item-Katalog des Spiels (mehrere MB): die Datenbank ist maßgeblich – der localStorage fasst nur ~5 MB und scheiterte still. Der
  // Stand älterer Versionen im localStorage wird weiter sofort gelesen und einmalig in die Datenbank übernommen.
  const katalogAnzeigen = (quelle) => {
    const items = Object.values(CACHE).reduce((n,g) => n + Object.keys(g).length, 0);
    if (!(items > 0)) return false;
    const mc = Object.values(CACHE).flatMap(g => Object.values(g)).filter(i => i.archetype === 'modular').length;
    document.getElementById('cacheInfo').textContent = '\u2705 ' + items + ' Items (lokal gecacht) \u00b7 \ud83e\udde9 ' + mc + ' modular';
    document.getElementById('clearBtn').classList.remove('hidden');
    document.getElementById('connectHint')?.classList.add('hidden');
    renderGroups(); showEmpty(); renderProfileList();
    console.log('[BCK-Popup] Cache aus ' + quelle + ': ' + items + ' Items');
    return true;
  };
  try {
    const s = localStorage.getItem(KATALOG_KEY);
    if (s) { CACHE = JSON.parse(s); katalogAnzeigen('localStorage'); }
  } catch(e) { console.warn('[BCK-Popup] localStorage Fehler:', e.message); }
  idbGet(KATALOG_KEY).then(d => {
    if (_katalogVomSpiel) return;   // frischere Daten aus dem Spiel haben Vorrang
    if (d && typeof d === 'object' && Object.keys(d).length) {
      CACHE = d;
      katalogAnzeigen('Datenbank');
    } else if (Object.keys(CACHE).length) {
      // einmalige Übernahme des alten localStorage-Stands; die Kopie dort wird erst nach erfolgreichem Schreiben entfernt
      idbSet(KATALOG_KEY, CACHE).then(ok => { if (ok) { try { localStorage.removeItem(KATALOG_KEY); } catch (e) {} } });
    }
  }).catch(() => {});
  // Dauerhafter Speicher: schützt die Daten davor, dass der Browser sie bei knappem Plattenplatz von selbst aufräumt
  try {
    if (navigator.storage && typeof navigator.storage.persist === 'function') {
      navigator.storage.persist().then(ok => console.info('[Speicher] Dauerhafter Speicher:', ok ? 'gewährt' : 'nicht gewährt')).catch(() => {});
    }
  } catch (e) {}

  // Sofortiger PING + Retry-Schleife
  // Bootstrap-PING über bcSend: vor dem Handshake lässt bcSend nur PING durch (an '*', STAB-04-Ausnahme in bridge.js)
  if (window.opener && !window.opener.closed) {
    console.log('[BCK-Popup] Sende ersten PING...');
    bcSend({ type: 'PING' }, true);
  }
  // Always render sidebar on startup
  renderGroups();
  renderProfileList();
  startPingRetry();
})();

// ── UserID-Anreicherung ───────────────────────────────────────────────────────
// Ergänzt fehlende #IDs in Profil- und Outfit-Namen basierend auf Curse/Craft-DB
function enrichProfileNamesWithIDs() {
  // 1. Spielername → Nummer aus CURSE_DB aufbauen
  const nameToNum = {};
  for (const entry of Object.values(CURSE_DB)) {
    const n  = entry.Besitzer?.Name?.trim();
    const id = entry.Besitzer?.Nummer ? String(entry.Besitzer.Nummer) : null;
    if (n && id && !nameToNum[n]) nameToNum[n] = id;
  }

  if (!Object.keys(nameToNum).length) {
    showStatus('❌ Keine Spielerdaten in Craft/Curse-DB – bitte zuerst scannen', 'error');
    return;
  }

  // Namen nach Länge absteigend sortieren (Partial-Match vermeiden)
  const playerNames = Object.keys(nameToNum).sort((a, b) => b.length - a.length);

  function _enrichOne(key) {
    // Bereits vollständig mit #ID? → überspringen
    if (/#\d{4,}/.test(key)) return key;

    // Muster 1: "CraftName - Ada"  →  "CraftName - Ada #219508"
    const dashIdx = key.lastIndexOf(' - ');
    if (dashIdx !== -1) {
      const prefix = key.slice(0, dashIdx);
      const owner  = key.slice(dashIdx + 3).trim();
      if (!/#\d{4,}/.test(owner) && nameToNum[owner]) {
        return prefix + ' - ' + owner + ' #' + nameToNum[owner];
      }
    }

    // Muster 2: "Ada Outfit", "Ada #219508 Outfit" usw. → "Ada #219508 Outfit"
    for (const pName of playerNames) {
      if (key === pName) {
        return pName + ' #' + nameToNum[pName];
      }
      if (key.startsWith(pName + ' ') && !/#\d{4,}/.test(key.slice(0, pName.length + 1))) {
        return pName + ' #' + nameToNum[pName] + key.slice(pName.length);
      }
    }

    return key; // kein Treffer
  }

  const oldKeys  = Object.keys(PROFILES);
  const changes  = [];
  const newProfiles = {};

  for (const key of oldKeys) {
    let newKey = _enrichOne(key);
    // Trifft der angereicherte Name auf ein bereits vergebenes Profil, wuerde
    // das eine das andere ueberschreiben. Lieber durchnummerieren.
    if (newKey !== key && newProfiles[newKey]) {
      let n = 2;
      while (newProfiles[newKey + ' (' + n + ')']) n++;
      newKey = newKey + ' (' + n + ')';
    }
    const profile = PROFILES[key];
    newProfiles[newKey] = { ...profile, name: newKey };
    if (newKey !== key) changes.push({ from: key, to: newKey });
  }

  if (!changes.length) {
    showStatus('ℹ️ Alle Profile bereits angereichert (oder kein Treffer)', 'info');
    return;
  }

  // Anwenden
  Object.keys(PROFILES).forEach(k => delete PROFILES[k]);
  Object.assign(PROFILES, newProfiles);
  _saveProfiles();
  if (_activeTab === 'outfit') renderProfileList();   // Knopf in den Einstellungen: aus jedem Tab erreichbar

  // Vorschau im Panel anzeigen
  const box = document.getElementById('enrichPreviewBox');
  if (box) {
    box.style.display = 'block';
    box.innerHTML = changes.map(c =>
      '<div style="margin-bottom:4px;padding-bottom:4px;border-bottom:1px solid var(--border)">'
      + '<div style="color:var(--text3);text-decoration:line-through">' + escHtml(c.from) + '</div>'
      + '<div style="color:var(--green)">→ ' + escHtml(c.to) + '</div>'
      + '</div>'
    ).join('');
  }

  showStatus('✅ ' + changes.length + ' von ' + oldKeys.length + ' Profilen angereichert', 'success');
}

// ── Item-Katalog Export ──────────────────────────────────────────────────────
// Exportiert JEDES Item + jede Klamotte aus dem Cache mit allen Feldern als JSON.
// Jedes Item bekommt zusaetzlich eine previewUrl (BC Asset-Vorschaubild).
function _catalogPreviewUrl(group, name) {
  if (!BC_ASSET_BASE) return null;
  return BC_ASSET_BASE + 'Assets/' + BC_ASSET_FAMILY + '/' + group + '/Preview/' + name + '.png';
}

function itemsExportCatalog() {
  try {
    const groups = Object.keys(CACHE);
    if (!groups.length) {
      showStatus('⚠️ Kein Cache geladen – erst „⚡ Laden" klicken', 'info');
      return;
    }

    const items = [];
    let withPreview = 0;
    for (const group of groups) {
      for (const name of Object.keys(CACHE[group])) {
        const cfg = CACHE[group][name] || {};
        const previewUrl = _catalogPreviewUrl(group, name);
        if (previewUrl) withPreview++;
        items.push({
          group,
          name,
          isClothing: group.startsWith('Cloth'),
          previewUrl,                              // BC Vorschaubild-URL (kann 404 sein, wenn kein Preview existiert)
          ...cfg,                                  // alle gecachten Felder: archetype, colorCount, layerNames,
                                                   // defaultColors, typeKeys, moduleNames, directOptions,
                                                   // vibratingInfo, props, difficulty, allowedCraftProps,
                                                   // hasLock, functions
        });
      }
    }

    // Sortiert: erst Gruppe, dann Name – stabil & lesbar
    items.sort((a, b) => a.group.localeCompare(b.group) || a.name.localeCompare(b.name));

    const payload = {
      _meta: {
        exportedAt:   new Date().toISOString(),
        version:      1,
        tool:         'BC Konfigurator',
        type:         'item-catalog',
        assetBase:    BC_ASSET_BASE || null,
        assetFamily:  BC_ASSET_FAMILY,
        counts: {
          items:       items.length,
          groups:      groups.length,
          clothing:    items.filter(i => i.isClothing).length,
          withPreview,
        },
      },
      items,
    };

    const json = JSON.stringify(payload, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const a    = document.createElement('a');
    a.href     = URL.createObjectURL(blob);
    a.download = 'BC_Item_Katalog_' + new Date().toISOString().slice(0, 10) + '.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(a.href);

    const noBase = BC_ASSET_BASE ? '' : ' (⚠️ ohne Bild-URLs – Cache neu laden für Bilder)';
    showStatus('✅ Katalog: ' + items.length + ' Items aus ' + groups.length + ' Gruppen exportiert' + noBase, 'success');
  } catch (err) {
    showStatus('❌ Katalog-Export fehlgeschlagen: ' + err.message, 'error');
    console.error('[itemsExportCatalog]', err);
  }
}

// ── Komplett-Backup Export / Import ──────────────────────────────────────────
/* JSON in Teilstrings zerlegen. Ein einzelner String darf nicht ueber das
   V8-Limit (~512 MB) wachsen, sonst wirft JSON.stringify "Invalid string
   length". Massgeblich ist die tatsaechliche Groesse, nicht die Anzahl der
   Schluessel: ein Objekt mit drei Schluesseln kann 700 MB Bilddaten
   enthalten. Das Ergebnis ist normales JSON. */
function _jsonParts(value, parts, tiefe) {
  parts = parts || [];
  tiefe = tiefe || 0;
  const MAX   = 32 * 1024 * 1024;   // Obergrenze je Teilstueck
  const VIELE = 64;                 // ab so vielen Eintraegen gar nicht erst am Stueck

  if (value === undefined) { parts.push('null'); return parts; }
  if (value === null || typeof value !== 'object') {
    parts.push(JSON.stringify(value)); return parts;
  }

  const gross = Array.isArray(value) ? value.length > VIELE
                                     : Object.keys(value).length > VIELE;
  // FIX: die Abkürzung "am Stück" erst ab Tiefe 2. Die oberen Ebenen (Datei, Sammlungen) haben oft nur wenige Schlüssel, stecken aber
  // den ganzen Bestand in sich – der Versuch baute vorab einen Riesen-Text im Arbeitsspeicher.
  if (!gross && tiefe >= 2) {
    let s = null;
    try { s = JSON.stringify(value); } catch (e) { s = null; }
    if (typeof s === 'string' && s.length <= MAX) { parts.push(s); return parts; }
  }

  if (Array.isArray(value)) {
    parts.push('[');
    for (let i = 0; i < value.length; i++) {
      if (i) parts.push(',');
      _jsonParts(value[i], parts, tiefe + 1);
    }
    parts.push(']');
    return parts;
  }

  parts.push('{');
  let first = true;
  for (const k of Object.keys(value)) {
    const v = value[k];
    if (v === undefined) continue;
    if (!first) parts.push(',');
    first = false;
    parts.push(JSON.stringify(k) + ':');
    _jsonParts(v, parts, tiefe + 1);
  }
  parts.push('}');
  return parts;
}

/* ── Sicherung stückweise schreiben ───────────────────────────────────────
   Die Datei bleibt ein ganz normales JSON, entsteht aber in Blöcken: je ~8 MB Text werden sofort zu einem Blob (den der Browser
   selbst verwaltet, notfalls auf der Platte), danach sind die Zeichenketten wieder frei. Am Ende ergeben alle Blöcke EINE Datei.
   Große Bestände (Bilder, Datenbank-Schlüssel, Spiel-Scans) werden erst beim Schreiben Häppchen für Häppchen gelesen. */
let BACKUP_BLOCK_ZEICHEN = 8 * 1024 * 1024;
let BACKUP_BILD_HAEPPCHEN = 50;

function _backupSchreiber() {
  const bloecke = [];
  let teile = [], laenge = 0;
  const leeren = () => { if (teile.length) { bloecke.push(new Blob(teile)); teile = []; laenge = 0; } };
  return {
    schreib(s) { teile.push(s); laenge += s.length; if (laenge >= BACKUP_BLOCK_ZEICHEN) leeren(); },
    fertig() { leeren(); return new Blob(bloecke, { type: 'application/json' }); },
  };
}

// Ein Objekt, dessen Einträge erst beim Schreiben geholt werden: lauf(eintrag) ruft eintrag(schluessel, wert) je Eintrag auf
class _BackupStrom { constructor(lauf) { this.lauf = lauf; } }

async function _jsonStrom(wert, aus, tiefe) {
  tiefe = tiefe || 0;
  const schreibWert = (v, t) => { for (const p of _jsonParts(v, [], t)) aus.schreib(p); };
  if (wert instanceof _BackupStrom) {
    let n = 0;
    aus.schreib('{');
    await wert.lauf((k, v) => { aus.schreib((n++ ? ',' : '') + JSON.stringify(k) + ':'); schreibWert(v, 2); });
    aus.schreib('}');
    return;
  }
  if (tiefe >= 2 || wert === null || typeof wert !== 'object' || typeof wert.toJSON === 'function') { schreibWert(wert, tiefe); return; }
  const liste = Array.isArray(wert);
  let n = 0;
  aus.schreib(liste ? '[' : '{');
  for (const k of liste ? wert.keys() : Object.keys(wert)) {
    if (!liste && wert[k] === undefined) continue;
    aus.schreib((n++ ? ',' : '') + (liste ? '' : JSON.stringify(k) + ':'));
    await _jsonStrom(wert[k], aus, tiefe + 1);
  }
  aus.schreib(liste ? ']' : '}');
}

// Alle Bilder einer Art, häppchenweise: was im Speicher liegt, von dort, der Rest aus der Datenbank (und danach gleich wieder frei).
// fehlt.n zählt, was sich nicht lesen ließ.
function _backupBilderStrom(kind, fehlt) {
  return new _BackupStrom(async (eintrag) => {
    const map = _bildMap(kind), schatten = _screenshotShadow[kind];
    const inDb = await idbScreenshotKeysOf(kind);
    if (!inDb) fehlt.n++;
    // Im Schatten, aber nicht mehr in der Map = gelöscht und noch nicht gespeichert → gehört nicht in die Sicherung
    const keys = [...new Set([...(inDb || []), ...Object.keys(map)])].filter(k => _hat(map, k) || !schatten.has(k));
    for (let i = 0; i < keys.length; i += BACKUP_BILD_HAEPPCHEN) {
      const teil = keys.slice(i, i + BACKUP_BILD_HAEPPCHEN);
      const ausDb = await idbScreenshotGetMany(kind, teil.filter(k => !_hat(map, k)));
      for (const k of teil) {
        const bild = _hat(map, k) ? map[k] : ausDb[k];
        if (bild === undefined) fehlt.n++; else eintrag(k, bild);
      }
      showStatus('⏳ Backup: Bilder ' + (kind === 'profile' ? 'Profile' : kind === 'lscg' ? 'LSCG' : 'Wheel') + ' '
        + Math.min(i + BACKUP_BILD_HAEPPCHEN, keys.length) + ' / ' + keys.length + '…', 'info');
      await _idbLuft();
    }
  });
}

/* ── Verlustfreies Zusammenfuehren ────────────────────────────────────────
   Beide Funktionen fuegen nur hinzu und ueberschreiben nie einen bestehenden
   Eintrag. Sie werden an zwei Sorten von Stellen gebraucht:

     · beim Einspielen eines Backups
     · beim Laden aus der IndexedDB direkt nach dem Start

   Der zweite Fall ist der unauffaellige: das Laden ist asynchron, waehrend
   BC ueber die Bruecke schon Scan-Ergebnisse schicken kann. Ein  X = geladen
   haette dann genau das weggeworfen, was in der Zwischenzeit hereinkam. */

/* LSCG: Spieler ueber die MemberNumber, Outfits ueber den Fingerprint
   (ersatzweise den Code, falls ein alter Eintrag keinen hat). */
function _lscgMerge(ziel, quelle) {
  let neu = 0;
  for (const [mk, entry] of Object.entries(quelle || {})) {
    if (!entry) continue;
    const cur = ziel[mk];
    if (!cur) {
      // Fehlender/0-Zeitstempel → jetzt, sonst zeigt die UI 01.01.1970
      for (const v of (entry.versions || [])) { if (v && !v.ts) v.ts = Date.now(); }
      ziel[mk] = entry; neu += (entry.versions || []).length; continue;
    }
    if (!Array.isArray(cur.versions)) cur.versions = [];
    const bekannt = new Set(cur.versions.map(v => v.fingerprint || v.code));
    for (const v of (entry.versions || [])) {
      const id = v.fingerprint || v.code;
      if (id && bekannt.has(id)) continue;
      if (!v.ts) v.ts = Date.now();
      cur.versions.push(v);
      if (id) bekannt.add(id);
      neu++;
    }
    if (!cur.name && entry.name) cur.name = entry.name;
    if (!cur.nickname && entry.nickname) cur.nickname = entry.nickname;
  }
  return neu;
}

/* MBS-Wheel: Spieler ueber die MemberNumber, Outfits ueber den Fingerprint.
   Name und Raum uebernimmt nur der neuere Zeitstempel. */
function _mbsMerge(ziel, quelle) {
  let neu = 0;
  for (const r of (quelle || [])) {
    if (!r) continue;
    const mn = _mbsNum(r.memberNumber);
    const idx = ziel.findIndex(x => _mbsNum(x.memberNumber) === mn);
    if (idx < 0) { r.memberNumber = mn; ziel.push(r); neu += (r.outfits || []).length; continue; }
    const cur = ziel[idx];
    if (!Array.isArray(cur.outfits)) cur.outfits = [];
    const bekannt = new Set(cur.outfits.map(o => _mbsOutfitFp(o)));
    for (const o of (r.outfits || [])) {
      const fp = _mbsOutfitFp(o);
      if (bekannt.has(fp)) continue;
      cur.outfits.push(o); bekannt.add(fp); neu++;
    }
    if ((r.ts || 0) > (cur.ts || 0)) {
      cur.ts = r.ts;
      if (r.name) cur.name = r.name;
      if (r.room) cur.room = r.room;
    }
  }
  return neu;
}

/* Bot-, Shop-, Rang- und Money-Bestand einsammeln. Jede Quelle einzeln
   abgesichert: die Dateien werden per document.write nachgeladen, eine davon
   kann fehlen, ohne dass deshalb das ganze Backup ausfaellt. Die Feldnamen
   sind mit bc-autobackup.js abgestimmt. */
function _backupNebenDaten() {
  const g = (fallback, fn) => { try { const v = fn(); return v === undefined ? fallback : v; } catch (e) { return fallback; } };
  return {
    bots:       g([],   () => _bots),
    botGroups:  g([],   () => _botGroups),
    botVars:    g({},   () => _botVars),
    playerKeys: g({},   () => _playerKeys),
    botLogs:    g([],   () => window._BCBotLog),
    shopDaten:  g(null, () => _shop),
    rangDaten:  g(null, () => _rankData),
    moneyDaten: g(null, () => _money),
    itemDefs:   g(null, () => _itemDefs),
    inventar:   g(null, () => _inventar),
  };
}

/* Gegenstueck zum Import: fuehrt die Nebendaten mit dem Bestand zusammen.
   Wie beim Rest des Restores gilt "nur ergaenzen" – vorhandene Eintraege
   werden nie ueberschrieben. Gibt zurueck, was tatsaechlich dazukam. */
function _backupNebenDatenImport(d) {
  const dazu = { bots: 0, botGroups: 0, shopItems: 0, raenge: 0, konten: 0, logs: 0,
                 gegenstaende: 0, inventarPosten: 0 };

  // Bots + Gruppen: Identitaet ist die id
  if (Array.isArray(d.bots) && typeof _bots !== 'undefined') {
    const da = new Set(_bots.map(b => b.id));
    for (const b of d.bots) {
      if (!b || da.has(b.id)) continue;
      _bots.push({ ...b, laufend: false });   // ein importierter Bot laeuft nicht
      da.add(b.id); dazu.bots++;
    }
    if (dazu.bots) _saveBots();
  }
  if (Array.isArray(d.botGroups) && typeof _botGroups !== 'undefined') {
    const da = new Set(_botGroups.map(x => x.id));
    for (const gr of d.botGroups) {
      if (!gr || da.has(gr.id)) continue;
      _botGroups.push(gr); da.add(gr.id); dazu.botGroups++;
    }
    if (dazu.botGroups) _saveBotGroups();
  }
  if (d.botVars && typeof _botVars !== 'undefined') {
    let n = 0;
    for (const [mk, vars] of Object.entries(d.botVars)) {
      const ziel = (_botVars[mk] = _botVars[mk] || {});
      for (const [k, v] of Object.entries(vars || {})) if (!(k in ziel)) { ziel[k] = v; n++; }
    }
    if (n) _saveBotVars();
  }
  if (d.playerKeys && typeof _playerKeys !== 'undefined') {
    let n = 0;
    for (const [mk, rec] of Object.entries(d.playerKeys)) if (!_playerKeys[mk]) { _playerKeys[mk] = rec; n++; }
    if (n) _savePlayerKeys();
  }

  // Logs: ueber Zeitstempel + Trigger entdoppeln, danach chronologisch
  if (Array.isArray(d.botLogs) && window._BCBotLog) {
    const da = new Set(window._BCBotLog.map(e => e.ts + '|' + (e.trigId ?? '') + '|' + (e.memberNum ?? '')));
    for (const e of d.botLogs) {
      if (!e) continue;
      const k = e.ts + '|' + (e.trigId ?? '') + '|' + (e.memberNum ?? '');
      if (da.has(k)) continue;
      window._BCBotLog.push(e); da.add(k); dazu.logs++;
    }
    if (dazu.logs) {
      window._BCBotLog.sort((a, b) => (b.ts || 0) - (a.ts || 0));
      if (typeof _saveLogsToStorage === 'function') _saveLogsToStorage();
    }
  }

  // Shop: Artikel nach id ergaenzen, Kaufverlauf entdoppeln, Einstellungen
  // nur fuellen wo noch nichts steht
  if (d.shopDaten && typeof _shop !== 'undefined') {
    _shop.items = _shop.items || [];
    const da = new Set(_shop.items.map(i => i.id));
    for (const it of (d.shopDaten.items || [])) {
      if (!it || da.has(it.id)) continue;
      _shop.items.push(it); da.add(it.id); dazu.shopItems++;
    }
    _shop.log = _shop.log || [];
    const logDa = new Set(_shop.log.map(e => e.ts + '|' + (e.buyerNum ?? '')));
    for (const e of (d.shopDaten.log || [])) {
      if (!e || logDa.has(e.ts + '|' + (e.buyerNum ?? ''))) continue;
      _shop.log.push(e); logDa.add(e.ts + '|' + (e.buyerNum ?? ''));
    }
    _shop.log.sort((a, b) => (a.ts || 0) - (b.ts || 0));
    _shop.settings = Object.assign({}, d.shopDaten.settings || {}, _shop.settings || {});
    _saveShop();
  }

  // Rang: Definitionen nach id, Spieler nach MemberNumber
  if (d.rangDaten && typeof _rankData !== 'undefined') {
    _rankData.defs = _rankData.defs || [];
    const da = new Set(_rankData.defs.map(r => r.id));
    for (const r of (d.rangDaten.defs || [])) {
      if (!r || da.has(r.id)) continue;
      _rankData.defs.push(r); da.add(r.id); dazu.raenge++;
    }
    _rankData.players = _rankData.players || {};
    for (const [mk, p] of Object.entries(d.rangDaten.players || {})) {
      if (!_rankData.players[mk]) _rankData.players[mk] = p;
    }
    _rankData.settings = Object.assign({}, d.rangDaten.settings || {}, _rankData.settings || {});
    _saveRank();
  }

  // Money: Konten nach MemberNumber
  if (d.moneyDaten && typeof _money !== 'undefined') {
    _money.balances = _money.balances || {};
    for (const [mk, b] of Object.entries(d.moneyDaten.balances || {})) {
      if (!_money.balances[mk]) { _money.balances[mk] = b; dazu.konten++; }
    }
    _money.settings = Object.assign({}, d.moneyDaten.settings || {}, _money.settings || {});
    _saveMoney();
  }

  // Item-Katalog: Identitaet ist die id, vorhandene bleiben unangetastet
  if (d.itemDefs && typeof _itemDefs !== 'undefined') {
    _itemDefs.items = _itemDefs.items || [];
    const da = new Set(_itemDefs.items.map(x => x.id));
    for (const it of (d.itemDefs.items || [])) {
      if (!it || da.has(it.id)) continue;
      _itemDefs.items.push(it); da.add(it.id); dazu.gegenstaende++;
    }
    _saveItemDefs();
  }

  // Inventar: je Spieler die hoehere Anzahl behalten, nie etwas wegnehmen.
  // Offene Ausleihen aus der Sicherung nur ergaenzen - eine laufende
  // Ausleihe darf ein Import nicht ueberschreiben.
  if (d.inventar && typeof _inventar !== 'undefined') {
    _inventar.spieler = _inventar.spieler || {};
    for (const [mk, sp] of Object.entries(d.inventar.spieler || {})) {
      const ziel = (_inventar.spieler[mk] = _inventar.spieler[mk] || { name: sp.name || ('#' + mk), eintraege: {} });
      ziel.eintraege = ziel.eintraege || {};
      for (const [did, e] of Object.entries(sp.eintraege || {})) {
        const alt = ziel.eintraege[did];
        if (!alt) { ziel.eintraege[did] = e; dazu.inventarPosten++; }
        else if ((e.anzahl || 0) > (alt.anzahl || 0)) alt.anzahl = e.anzahl;
      }
    }
    _inventar.ausleihe = _inventar.ausleihe || [];
    const offen = new Set(_inventar.ausleihe.map(x => x.id));
    for (const l of (d.inventar.ausleihe || []))
      if (l && !offen.has(l.id)) { _inventar.ausleihe.push(l); offen.add(l.id); }
    _inventar.settings = Object.assign({}, d.inventar.settings || {}, _inventar.settings || {});
    _saveInventar();
  }

  return dazu;
}

// ══ Gesamt-Backup: wirklich alles ═════════════════════════════════════════════════════════════
// Neben den benannten Feldern (Profile, LSCG, Wheel, Bilder, Bots …) sichert das Backup JEDEN Schlüssel der Datenbank und
// des localStorage ('extras') und alle Spiel-Scans ('spielScans'). Dadurch fehlt nichts – auch nichts, was später
// dazukommt. Einzige Ausnahmen: was schon in einem eigenen Feld steckt (nicht doppelt) und was sich nicht sichern lässt.
const BACKUP_EXTRAS_AUSSER = {
  idb: [
    'BC_AUTOBACKUP_v2',                                                           // Ordner-Zugriff, nicht speicherbar
    'BC_LSCG_OUTFITS_v3', 'BC_PROFILES_v12', 'BC_CURSE_DB_v1', 'BC_MBS_WHEEL_v1', // eigene Felder: lscgDB, profiles, curseDatabase, mbsWheel
    ...Object.values(SCREENSHOT_LEGACY_KEYS),                                     // eingefrorene Alt-Kopien der Bilder (die Bilder selbst sind im Backup)
    SCREENSHOT_MIGRATION_KEY,                                                     // Marke dieses Rechners "Bilder sind umgezogen" – darf auf einem anderen nicht gesetzt werden
  ],
  ls: ['BC_PROFILES_v11', 'BC_LSCG_OUTFITS_LS_v3'],                              // Spiegel dieser Bestände
};
let _backupNachWartezeitMs = 1500;   // nach dem Einspielen kurz warten, bis laufende Schreibvorgänge fertig sind (vor der Frage nach dem Neuladen)
// Beim Einspielen nie übernehmen: gehört zur Sitzung (sonst Meldung "anderer Account" o. ä.)
const BACKUP_EXTRAS_NICHT_EINSPIELEN = ['BC_LAST_MEMBER_v1'];

// Alle Schlüssel/Werte der Datenbank und des localStorage (außer BACKUP_EXTRAS_AUSSER)
async function _backupExtras() {
  const idb = {}, ls = {};
  try {
    const alle = await idbKvAlle();
    for (const [k, v] of Object.entries(alle)) if (!BACKUP_EXTRAS_AUSSER.idb.includes(k)) idb[k] = v;
  } catch (e) { console.warn('[Backup] Datenbank-Schlüssel:', e); }
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k != null && !BACKUP_EXTRAS_AUSSER.ls.includes(k)) ls[k] = localStorage.getItem(k);
    }
  } catch (e) { console.warn('[Backup] localStorage:', e); }
  return { idb, ls };
}

// Alle Spiel-Scans als Objekt id → Datensatz
async function _backupScans() {
  const aus = {};
  try { (await idbSnapshotGetAll()).forEach(r => { if (r && r.id != null) aus[String(r.id)] = r; }); }
  catch (e) { console.warn('[Backup] Spiel-Scans:', e); }
  return aus;
}

// Ergänzt "alt" um alles, was in "neu" steht und noch fehlt – ersetzt nie etwas Vorhandenes.
// Listen: Vereinigung; Objekte: fehlende Einträge (rekursiv); Einzelwerte: das Vorhandene bleibt.
function _ergaenzen(alt, neu, tiefe) {
  tiefe = tiefe || 0;
  const istObj = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
  if (alt === undefined || alt === null) return { wert: neu, geaendert: neu !== undefined && neu !== null };
  if (Array.isArray(alt) && Array.isArray(neu)) {
    const bekannt = new Set(alt.map(x => JSON.stringify(x)));
    const dazu = neu.filter(x => !bekannt.has(JSON.stringify(x)));
    return dazu.length ? { wert: alt.concat(dazu), geaendert: true } : { wert: alt, geaendert: false };
  }
  if (istObj(alt) && istObj(neu) && tiefe < 6) {
    const wert = Object.assign({}, alt);
    let geaendert = false;
    for (const k of Object.keys(neu)) {
      if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
      if (!(k in wert)) { wert[k] = neu[k]; geaendert = true; continue; }
      const r = _ergaenzen(wert[k], neu[k], tiefe + 1);
      if (r.geaendert) { wert[k] = r.wert; geaendert = true; }
    }
    return { wert, geaendert };
  }
  return { wert: alt, geaendert: false };
}

// Spiegelt die gesicherten Schlüssel zurück – nur Ergänzungen. Gibt die Anzahl der Schlüssel zurück, an denen sich etwas
// geändert hat. Die Module lesen ihre Einstellungen beim Start; sie greifen daher nach dem Neuladen.
async function _backupExtrasImport(extras) {
  if (!extras || typeof extras !== 'object') return 0;
  let geaendert = 0;
  const skip = (k) => BACKUP_EXTRAS_NICHT_EINSPIELEN.includes(k);
  for (const [k, v] of Object.entries(extras.idb || {})) {
    if (skip(k) || BACKUP_EXTRAS_AUSSER.idb.includes(k)) continue;
    // Nur die Schlüssel aus der Datei lesen, einzeln. Lesefehler: auslassen – sonst sähe Vorhandenes wie "fehlt" aus und würde ersetzt
    let vorhanden;
    try { vorhanden = await idbGetStreng(k); } catch (e) { console.warn('[Backup] Lesen:', k, e); continue; }
    const r = _ergaenzen(vorhanden, v);
    if (r.geaendert && await idbSet(k, r.wert)) geaendert++;
  }
  for (const [k, v] of Object.entries(extras.ls || {})) {
    if (skip(k) || BACKUP_EXTRAS_AUSSER.ls.includes(k) || typeof v !== 'string') continue;
    try {
      const alt = localStorage.getItem(k);
      if (alt === null) { localStorage.setItem(k, v); geaendert++; continue; }
      let a, b;
      try { a = JSON.parse(alt); b = JSON.parse(v); } catch (e) { continue; }   // kein JSON: das Vorhandene bleibt
      const r = _ergaenzen(a, b);
      if (r.geaendert) { localStorage.setItem(k, JSON.stringify(r.wert)); geaendert++; }
    } catch (e) { console.warn('[Backup] localStorage-Import:', k, e); }
  }
  return geaendert;
}

// Spiel-Scans einspielen: nur die, deren id noch fehlt (Scans werden nie überschrieben)
async function _backupScansImport(scans) {
  if (!scans || typeof scans !== 'object') return 0;
  const vorhanden = new Set((await idbSnapshotKeys()).map(String));
  let neu = 0;
  for (const [id, rec] of Object.entries(scans)) {
    if (!rec || typeof rec !== 'object' || vorhanden.has(String(id))) continue;
    if (await idbSnapshotPut(rec)) neu++;
  }
  return neu;
}

// Vor einer Sicherung: alle Bilder müssen gelesen sein, sonst fehlen sie in der Datei. Leiht das ganze Archiv (lädt es, falls nötig) und gibt die
// Leihe zurück – diese MUSS der Aufrufer nach dem Schreiben zurückgeben (leihe.zurueck()). Bei einem Lesefehler Rückfrage; null = abgebrochen.
async function _bilderFuerSicherung() {
  if (!(_bildFertig.profile && _bildFertig.lscg && _bildFertig.wheel)) showStatus('⏳ Die Bilder werden geladen – die Sicherung wartet darauf…', 'info');
  const leihe = await bilderAusleihen();
  if (leihe.ok) return leihe;
  if (confirm('Nicht alle Bilder konnten gelesen werden – die Sicherung wäre unvollständig.\n\nTrotzdem erstellen?')) return leihe;
  leihe.zurueck();
  return null;
}

async function exportAllData() {
  try {
    showStatus('⏳ Backup wird erstellt…', 'info');
    await _screenshotStoreReady();
    // Nichts Ausstehendes im Puffer lassen - der Export liest zwar aus dem
    // Arbeitsspeicher, aber danach soll die Datenbank denselben Stand haben.
    bcSpeichernJetzt();
    const profileCount = Object.keys(PROFILES).length;
    const curseCount   = Object.keys(CURSE_DB).length;
    const wheelCount   = _mbsWheelData.length;
    const lscgCount    = Object.keys(LSCG_DB).length;
    const botCount   = (typeof _bots !== 'undefined' ? _bots.length : 0);
    const shopCount  = (typeof _shop !== 'undefined' ? (_shop.items || []).length : 0);
    if (!profileCount && !curseCount && !wheelCount && !lscgCount && !botCount && !shopCount) {
      showStatus('⚠️ Keine Daten zum Exportieren', 'info');
      return;
    }
    // Datenbank-Schlüssel und Spiel-Scans: hier nur die Namen, die Werte erst beim Schreiben, einer nach dem anderen
    const fehlt = { n: 0 };
    let kvKeys = [];
    try { kvKeys = (await idbKvSchluessel(true)).filter(k => !BACKUP_EXTRAS_AUSSER.idb.includes(k)); }
    catch (e) { fehlt.n++; }
    const scanIds = await idbSnapshotKeys();
    const ls = {};
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k != null && !BACKUP_EXTRAS_AUSSER.ls.includes(k)) ls[k] = localStorage.getItem(k);
      }
    } catch (e) { console.warn('[Backup] localStorage:', e); }
    const extras = { idb: new _BackupStrom(async (eintrag) => {
      for (const k of kvKeys) {
        try { const v = await idbGetStreng(k); if (v !== null) eintrag(k, v); }
        catch (e) { console.warn('[Backup] Datenbank-Schlüssel:', k, e); fehlt.n++; }
      }
    }), ls };
    const spielScans = new _BackupStrom(async (eintrag) => {
      for (const id of scanIds) {
        const r = await idbSnapshotGet(id);
        if (r) eintrag(String(r.id), r); else fehlt.n++;
      }
    });
    const payload = {
      _meta: {
        exportedAt: new Date().toISOString(),
        version:    4,
        tool:       'BC Konfigurator',
        counts: {
          profiles:  profileCount,
          curseDB:   curseCount,
          lscgCache: Object.keys(CURSE_CACHE_LSCG).length,
          extras:    kvKeys.length + Object.keys(ls).length,
          spielScans: scanIds.length,
        }
      },
      profiles:         PROFILES,
      curseDatabase:    CURSE_DB,
      lscgTable:        CURSE_LSCG,
      lscgCache:        CURSE_CACHE_LSCG,
      curseComments:    CURSE_COMMENTS,
      curseOutfitFlags: CURSE_OUTFIT_FLAGS,
      curseFavourites:  [...CURSE_FAVOURITES],
      // v2: LSCG-Outfit-DB, Wheel-DB, Screenshots, Favoriten, Standard-Outfit
      lscgDB:             LSCG_DB,
      lscgSlots:          _lscgSlots,
      lscgScreenshots:    _backupBilderStrom('lscg', fehlt),
      profileScreenshots: _backupBilderStrom('profile', fehlt),
      profileFavs:        [...PROFILE_FAVS],
      mbsWheel:           _mbsWheelData,
      mbsWheelFavs:       [..._mbsWheelFavs],
      mbsWheelOutfitFavs: [..._mbsWheelOutfitFavs],
      lscgOutfitFavs:     [..._osOutfitFavs],
      mbsWheelShots:      _backupBilderStrom('wheel', fehlt),
      defaultOutfit:     CURSE_DEFAULT_OUTFIT_CODE ? { code: CURSE_DEFAULT_OUTFIT_CODE, date: CURSE_DEFAULT_OUTFIT_DATE } : null,
      // v3: Bot, Shop, Rang, Money – lagen vorher in keinem der beiden Backups.
      // Namen identisch zu bc-autobackup.js, damit bcBackupRekonstruieren()
      // eine Datei erzeugt, die importAllData() lesen kann.
      ..._backupNebenDaten(),
      // v4: wirklich alles – jeder übrige Schlüssel der Datenbank/des localStorage und alle Spiel-Scans
      extras,
      spielScans,
    };
    // Blockweise schreiben (siehe _backupSchreiber): nie liegt die ganze Datei als Text im Arbeitsspeicher
    const aus = _backupSchreiber();
    await _jsonStrom(payload, aus);
    if (fehlt.n && !confirm('Nicht alle Bilder und Daten konnten gelesen werden (' + fehlt.n + ' fehlen) – die Sicherung wäre unvollständig.\n\nTrotzdem erstellen?')) {
      showStatus('ℹ️ Backup abgebrochen', 'info');
      return;
    }
    const blob = aus.fertig();
    const a    = document.createElement('a');
    a.href     = URL.createObjectURL(blob);
    a.download = 'BC_Backup_' + new Date().toISOString().slice(0, 10) + '.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    const mb = (blob.size / 1048576).toFixed(1);
    showStatus('✅ Backup: ' + profileCount + ' Profile, ' + curseCount + ' Curse-Eintraege, '
      + wheelCount + ' Wheel-Spieler, ' + botCount + ' Bots, ' + shopCount + ' Shop-Artikel ('
      + mb + ' MB)', 'success');
  } catch(err) {
    showStatus('❌ Export fehlgeschlagen: ' + err.message, 'error');
    console.error('[exportAllData]', err);
  }
}

// Nur die drei Screenshot-Sammlungen sichern (SPLIT-07, Sicherung vor der Migration in Plan 04-04). Gleiche Feldnamen wie exportAllData() -> importAllData() liest die Datei unveraendert. Liest nur; mutiert weder Maps noch IDB.
async function exportScreenshotsOnly() {
  let leihe = null;
  try {
    // Ohne das ganze Archiv im Speicher fehlten Bilder in der Datei (früher still, wenn sie noch luden)
    leihe = await _bilderFuerSicherung();
    if (!leihe) { showStatus('ℹ️ Screenshot-Export abgebrochen', 'info'); return; }
    bcSpeichernJetzt();
    const profileCount = Object.keys(PROFILE_SCREENSHOTS).length;
    const lscgCount    = Object.keys(LSCG_SCREENSHOTS).length;
    const wheelCount   = Object.keys(_mbsWheelShots).length;
    if (!profileCount && !lscgCount && !wheelCount) {
      showStatus('⚠️ Keine Screenshots zum Exportieren', 'info');
      return;
    }
    const payload = {
      _meta: {
        exportedAt: new Date().toISOString(),
        version:    1,
        tool:       'BC Konfigurator – Screenshot-Export',
        counts: {
          profileScreenshots: profileCount,
          lscgScreenshots:    lscgCount,
          mbsWheelShots:      wheelCount,
        }
      },
      profileScreenshots: PROFILE_SCREENSHOTS,
      lscgScreenshots:    LSCG_SCREENSHOTS,
      mbsWheelShots:      _mbsWheelShots,
    };
    const parts = _jsonParts(payload);
    const blob  = new Blob(parts, { type: 'application/json' });
    const a    = document.createElement('a');
    a.href     = URL.createObjectURL(blob);
    a.download = 'BC_Screenshots_' + new Date().toISOString().slice(0, 10) + '.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    const mb = (blob.size / 1048576).toFixed(1);
    showStatus('✅ Screenshot-Export: ' + profileCount + ' Profil-Bilder, ' + lscgCount + ' Outfit-Scan-Bilder, '
      + wheelCount + ' Wheel-Bilder (' + mb + ' MB)', 'success');
  } catch (err) {
    showStatus('❌ Screenshot-Export fehlgeschlagen: ' + (err && err.message ? err.message : err), 'error');
    console.error('[exportScreenshotsOnly]', err);
  } finally {
    if (leihe) leihe.zurueck();
  }
}

/* Backup-Datei einlesen, ohne sie als einen einzigen String zu halten.

   exportAllData() serialisiert bewusst stueckweise, weil ein einzelner String
   am V8-Limit (~512 MB) scheitert – beim Import fehlte das Gegenstueck: genau
   die grossen Backups liessen sich nicht mehr zurueckspielen.

   Der Parser laeuft ueber den Datei-Stream und baut dasselbe Objekt auf, das
   JSON.parse liefern wuerde. Werte auf oberster Ebene, die selbst Objekte sind
   (Screenshot-Sammlungen), werden Feld fuer Feld gelesen; damit bleibt jeder
   Einzelwert so klein wie das, was er enthaelt – ein Bild statt aller Bilder. */
async function _backupDateiParsen(file, aufFortschritt, bilder, behalten) {
  const leser = file.stream().pipeThrough(new TextDecoderStream()).getReader();
  let buf = '', i = 0, ende = false, gelesen = 0, seitPause = 0;
  let bsPos = -2;   // Position des naechsten Backslash im aktuellen Puffer (-2 = unbekannt, -1 = keiner)

  // Sorgt dafuer, dass buf[i] existiert. false = Datei zu Ende.
  async function nachfuellen() {
    while (i >= buf.length) {
      if (ende) return false;
      const { value, done } = await leser.read();
      if (done) { ende = true; return false; }
      gelesen += buf.length; buf = value; i = 0; bsPos = -2;
    }
    return true;
  }
  // Naechstes Zeichen ohne Leerraum – wird nicht verbraucht.
  async function ws() {
    for (;;) {
      if (!(await nachfuellen())) return null;
      const c = buf[i];
      if (c === ' ' || c === '\n' || c === '\r' || c === '\t') { i++; continue; }
      return c;
    }
  }
  // Zeichenkette ab buf[i] === '"' roh einlesen (mit Anfuehrungszeichen).
  // Springt per indexOf von Anfuehrungszeichen zu Anfuehrungszeichen statt
  // Zeichen fuer Zeichen – Screenshots sind Base64 ohne Escapes, bei 1 GB war
  // die Zeichenschleife der teuerste Teil des Einlesens.
  async function leseStringRoh() {
    const teile = []; let start = i, escape = false;
    i++;                                   // oeffnendes "
    for (;;) {
      while (i < buf.length) {
        if (escape) { escape = false; i++; continue; }
        if (bsPos !== -1 && bsPos < i) bsPos = buf.indexOf('\\', i);
        const q = buf.indexOf('"', i);
        if (bsPos !== -1 && (q === -1 || bsPos < q)) { i = bsPos + 1; escape = true; continue; }
        if (q === -1) { i = buf.length; break; }
        i = q + 1;
        teile.push(buf.slice(start, i)); return teile.join('');
      }
      teile.push(buf.slice(start, i));
      if (!(await nachfuellen())) throw new Error('Datei endet mitten in einer Zeichenkette');
      start = i;
    }
  }
  // Objekt/Array ab buf[i] === '{' oder '[' roh einlesen.
  async function leseKlammerRoh() {
    const teile = []; let start = i, tiefe = 0, imString = false, escape = false;
    for (;;) {
      while (i < buf.length) {
        const c = buf[i]; i++;
        if (imString) {
          if (escape) escape = false;
          else if (c === '\\') escape = true;
          else if (c === '"') imString = false;
          continue;
        }
        if (c === '"') { imString = true; continue; }
        if (c === '{' || c === '[') { tiefe++; continue; }
        if (c === '}' || c === ']') {
          if (--tiefe === 0) { teile.push(buf.slice(start, i)); return teile.join(''); }
        }
      }
      teile.push(buf.slice(start, i));
      if (!(await nachfuellen())) throw new Error('Datei endet mitten in einer Klammer');
      start = i;
    }
  }
  // Einen vollstaendigen JSON-Wert roh einlesen.
  async function leseRohwert() {
    const c = await ws();
    if (c === null) throw new Error('Datei endet, wo ein Wert stehen muesste');
    if (c === '"') return leseStringRoh();
    if (c === '{' || c === '[') return leseKlammerRoh();
    const teile = [];                      // Zahl / true / false / null
    for (;;) {
      if (!(await nachfuellen())) break;
      const start = i;
      while (i < buf.length && ',}] \n\r\t'.indexOf(buf[i]) < 0) i++;
      teile.push(buf.slice(start, i));
      if (i < buf.length) break;           // Abschlusszeichen bleibt stehen
    }
    return teile.join('');
  }
  // Einen kompletten JSON-Wert ueberspringen, OHNE ihn aufzubauen (behalten()
  // sagt nein). Strings werden per indexOf uebersprungen, nichts wird kopiert –
  // so kostet ein 1-GB-Screenshot-Block nur Lesezeit, keinen Speicher.
  async function ueberspringeString() {
    let escape = false;
    i++;                                   // oeffnendes "
    for (;;) {
      while (i < buf.length) {
        if (escape) { escape = false; i++; continue; }
        if (bsPos !== -1 && bsPos < i) bsPos = buf.indexOf('\\', i);
        const q = buf.indexOf('"', i);
        if (bsPos !== -1 && (q === -1 || bsPos < q)) { i = bsPos + 1; escape = true; continue; }
        if (q === -1) { i = buf.length; break; }
        i = q + 1; return;
      }
      if (!(await nachfuellen())) throw new Error('Datei endet mitten in einer Zeichenkette');
    }
  }
  async function ueberspringe() {
    const c = await ws();
    if (c === null) throw new Error('Datei endet, wo ein Wert stehen muesste');
    if (c === '"') return ueberspringeString();
    if (c !== '{' && c !== '[') { await leseRohwert(); return; }
    let tiefe = 0;
    for (;;) {
      if (!(await nachfuellen())) throw new Error('Datei endet mitten in einer Klammer');
      const z = buf[i];
      if (z === '"') { await ueberspringeString(); continue; }
      i++;
      if (z === '{' || z === '[') tiefe++;
      else if (z === '}' || z === ']') { if (--tiefe === 0) return; }
      if (++seitPause >= 20000) { seitPause = 0; if (aufFortschritt) aufFortschritt(gelesen + i, file.size); await new Promise(r => setTimeout(r, 0)); }
    }
  }

  // Gelegentlich die Kontrolle abgeben, sonst friert die Oberflaeche ein.
  async function vielleichtPause() {
    if (++seitPause < 400) return;
    seitPause = 0;
    if (aufFortschritt) aufFortschritt(gelesen + i, file.size);
    await new Promise(r => setTimeout(r, 0));
  }
  // Schluessel/Doppelpunkt-Paar einlesen; gibt den Schluessel zurueck.
  async function leseSchluessel(wo) {
    const k = JSON.parse(await leseStringRoh());
    if (await ws() !== ':') throw new Error('":" erwartet in ' + wo);
    i++;
    return k;
  }

  try {
    if (await ws() !== '{') throw new Error('Die Datei beginnt nicht mit einem JSON-Objekt');
    // Rekursiv in JEDER Tiefe Wert fuer Wert lesen. Frueher nur zwei Ebenen
    // (oberste + eine Sammlung) – beim Auto-Backup liegt aber alles unter
    // "daten" bzw. "geaendert", dann wurde z. B. die komplette Screenshot-
    // Sammlung als EIN String gelesen → "Invalid string length" (V8 ~512 MB).
    // Jetzt ist der groesste Einzelstring ein einzelner Blattwert (ein Bild).
    const setze = (obj, k, v) => {
      // "__proto__" als Schluessel wuerde sonst den Prototyp setzen statt ein Feld
      if (k === '__proto__') Object.defineProperty(obj, k, { value: v, enumerable: true, writable: true, configurable: true });
      else obj[k] = v;
    };
    async function leseWert(pfad) {
      const c = await ws();
      if (c === null) throw new Error('Datei unvollstaendig – vermutlich abgebrochener Download' + (pfad ? ' (in "' + pfad + '")' : ''));
      // Bild-Sammlungen nicht festhalten, sondern Eintrag fuer Eintrag direkt
      // weiterreichen (bilder.add speichert stueckweise) – so bleibt auch bei
      // GB-grossen Backups nur ein Bild gleichzeitig im Speicher.
      const abzweig = (c === '{' && bilder) ? _bildSammlungVonPfad(pfad) : null;
      if (abzweig) {
        i++;
        for (;;) {
          const d = await ws();
          if (d === null) throw new Error('Datei unvollstaendig in "' + pfad + '"');
          if (d === '}') { i++; return undefined; }
          if (d === ',') { i++; continue; }
          if (d !== '"') throw new Error('Unerwartetes Zeichen "' + d + '" in "' + pfad + '"');
          const k = await leseSchluessel('"' + pfad + '"');
          await bilder.add(abzweig, k, await leseWert(pfad + '.' + k));
          await vielleichtPause();
        }
      }
      if (c === '{') {
        i++;
        const obj = {};
        for (;;) {
          const d = await ws();
          if (d === null) throw new Error('Datei unvollstaendig in "' + (pfad || 'oberster Ebene') + '"');
          if (d === '}') { i++; return obj; }
          if (d === ',') { i++; continue; }
          if (d !== '"') throw new Error('Unerwartetes Zeichen "' + d + '" in "' + (pfad || 'oberster Ebene') + '"');
          const k = await leseSchluessel('"' + (pfad || 'oberster Ebene') + '"');
          const kpfad = pfad ? pfad + '.' + k : k;
          if (behalten && !behalten(kpfad)) { await ueberspringe(); await vielleichtPause(); continue; }
          const wert = await leseWert(kpfad);
          if (wert !== undefined) setze(obj, k, wert);   // undefined = abgezweigte Bild-Sammlung
          await vielleichtPause();
        }
      }
      if (c === '[') {
        i++;
        const arr = [];
        for (;;) {
          const d = await ws();
          if (d === null) throw new Error('Datei unvollstaendig in "' + pfad + '"');
          if (d === ']') { i++; return arr; }
          if (d === ',') { i++; continue; }
          arr.push(await leseWert(pfad + '[' + arr.length + ']'));
          await vielleichtPause();
        }
      }
      return JSON.parse(await leseRohwert());   // String / Zahl / true / false / null
    }
    const ergebnis = await leseWert('');
    return ergebnis;
  } finally {
    try { await leser.cancel(); } catch (e) {}
  }
}

/* Waehlt den Weg: kleine Dateien direkt (schnell), grosse ueber den Stream.
   Scheitert JSON.parse doch an der Stringlaenge, wird umgeschaltet. */
async function _backupDateiLesen(file, aufFortschritt, bilder) {
  const GRENZE = 100 * 1024 * 1024;
  if (file.size > GRENZE) return _backupDateiParsen(file, aufFortschritt, bilder);
  let d;
  try {
    d = JSON.parse(await file.text());
  } catch (err) {
    if (!(err instanceof RangeError)) throw err;
    console.warn('[Import] Datei zu gross für JSON.parse – lese stückweise');
    return _backupDateiParsen(file, aufFortschritt, bilder);
  }
  if (bilder) await _bilderAbzweigen(d, bilder);
  return d;
}

/* ── Bilder beim Einlesen direkt uebernehmen ────────────────────────────
   Bild-Sammlungen machen fast die ganze Groesse eines Backups aus (1 GB+).
   Frueher wurde jede Datei komplett in den Speicher gelesen – bei mehreren
   GB-Dateien stuerzte der Tab still ab, bevor die Rueckfrage kam. Jetzt
   wandert jedes Bild sofort in seine Map und wird stueckweise in die IDB
   geschrieben. Es wird nur ERGAENZT: ein vorhandenes Bild wird nie ersetzt. */
const _BILD_SAMMLUNGEN = { lscgScreenshots: 'lscg', profileScreenshots: 'profile', mbsWheelShots: 'wheel' };
function _bildSammlungVonPfad(pfad) {
  const m = /^(?:(?:daten|geaendert)\.)?(lscgScreenshots|profileScreenshots|mbsWheelShots)$/.exec(pfad || '');
  return m ? m[1] : null;
}
// (_bildMap steht oben bei den Bild-Helfern – die zweite, gleichlautende Definition hier wurde entfernt)
function _bildEinspieler() {
  const neu = { lscg: 0, profile: 0, wheel: 0 };
  let offen = 0;
  let frisch = [];   // [art, schlüssel] seit dem letzten Speichern
  // Gespeicherte Bilder wieder aus dem Arbeitsspeicher nehmen (aus Map UND Schatten, sonst löschte das nächste Speichern sie aus
  // der Datenbank). Nur solange niemand das ganze Archiv im Speicher braucht.
  function freigeben() {
    for (const [kind, k] of frisch) {
      const ks = _bildKeys[kind], m = _bildMap(kind), schatten = _screenshotShadow[kind];
      if (!ks || _bildVoll[kind] || _bildFest[kind] || _bildFertig[kind] || !_hat(m, k) || schatten.get(k) !== m[k]) continue;
      delete m[k]; schatten.delete(k); ks.add(k);
    }
    frisch = [];
  }
  async function flush() {
    offen = 0;
    for (const kind of ['lscg', 'profile', 'wheel']) {
      const ok = await _screenshotFlush(kind, _bildMap(kind));
      if (!ok) throw new Error('Bilder konnten nicht gespeichert werden (Browser-Speicher voll?) – Import abgebrochen, bisher Eingelesenes bleibt erhalten');
    }
    freigeben();
  }
  return {
    neu,
    flush,
    async add(sammlung, key, wert) {
      const kind = _BILD_SAMMLUNGEN[sammlung];
      if (!kind || typeof wert !== 'string' || !wert) return;
      const map = _bildMap(kind);
      // nie ueberschreiben – auch ein Bild nicht, das nur noch nicht im Speicher liegt (steht in den Schluesseln)
      if (Object.prototype.hasOwnProperty.call(map, key) || _hatBild(kind, key)) return;
      map[key] = wert;
      _bildGeloescht[kind].delete(key);   // wieder da: ein späteres Laden darf es nicht auslassen
      frisch.push([kind, key]);
      neu[kind]++;
      offen += wert.length;
      if (offen > 48 * 1024 * 1024) await flush();                   // alle ~48 MB wegschreiben
    },
  };
}
// Schneller Pfad (kleine Datei, schon komplett geparst): Bild-Sammlungen
// herausloesen und durch denselben Einspieler schicken.
async function _bilderAbzweigen(d, bilder) {
  if (!d || typeof d !== 'object') return;
  for (const behaelter of [d, d.daten, d.geaendert]) {
    if (!behaelter || typeof behaelter !== 'object') continue;
    for (const sammlung of Object.keys(_BILD_SAMMLUNGEN)) {
      const quelle = behaelter[sammlung];
      if (!quelle || typeof quelle !== 'object') continue;
      delete behaelter[sammlung];
      for (const [k, v] of Object.entries(quelle)) await bilder.add(sammlung, k, v);
    }
  }
}

/* Automatische Backups (bc-autobackup.js) haben ein anderes Format als der
   manuelle Export – der Restore las sie bisher als "leer" und meldete trotzdem
   Erfolg:
     BC_Voll_*.json   { _meta:{art:'voll'}, daten:{ lscgDB, profiles, … } }
     BC_Inkr_*.json   { _meta:{art:'inkrement'}, geaendert:{…}, geloescht:{…}, komplett:{…} }
     Export/Rekonstr. { _meta:{…}, lscgDB, profiles, … }   (flach)
   Hier wird eine beliebige Auswahl davon (chronologisch nach _meta.exportedAt)
   zu EINEM flachen Datensatz zusammengefuehrt. Loeschungen aus Inkrementen
   ('geloescht') werden bewusst NICHT angewandt: der Restore fuehrt nur
   zusammen und darf nie etwas entfernen – gerade wenn ein Inkrement nach
   einem Datenverlust geschrieben wurde, wuerde es den Verlust sonst
   "wiederherstellen". LSCG-Outfits und das Wheel werden versionsweise
   gemerged, damit keine Version einer frueheren Datei verloren geht. */
function _backupZuExport(teile) {
  const gueltig = (teile || []).filter(d => d && typeof d === 'object' && d._meta);
  if (!gueltig.length) return null;
  gueltig.sort((a, b) => String(a._meta.exportedAt ?? '').localeCompare(String(b._meta.exportedAt ?? '')));
  const sammler = _backupSammler();
  for (const d of gueltig) sammler.add(d);
  return sammler.ergebnis();
}

/* Fuehrt Backup-Dateien EINZELN nacheinander zusammen – nach add() kann die
   gelesene Datei verworfen werden. (Vorher lagen alle Dateien gleichzeitig im
   Speicher.) Reihenfolge = Aufrufreihenfolge (aelteste zuerst). */
function _backupSammler() {
  const ziel = {};
  const arten = [];
  let letzte = null;
  const mischen = (quelle) => {
    if (!quelle || typeof quelle !== 'object') return;
    for (const [k, v] of Object.entries(quelle)) {
      if (k === '_meta' || v == null) continue;
      if (k === 'lscgDB') { ziel.lscgDB = ziel.lscgDB || {}; _lscgMerge(ziel.lscgDB, v); }
      else if (k === 'mbsWheel' && Array.isArray(v)) { ziel.mbsWheel = ziel.mbsWheel || []; _mbsMerge(ziel.mbsWheel, v); }
      else if (Array.isArray(v) && Array.isArray(ziel[k]) && /Fav|favourites/i.test(k)) {
        ziel[k] = [...new Set([...ziel[k], ...v])];
      }
      else if (k === 'extras' && v && typeof v === 'object') {
        // alle übrigen Schlüssel: Vereinigung der Dateien, bei gleichem Schlüssel gewinnt die neuere
        const z = ziel.extras || (ziel.extras = { idb: {}, ls: {} });
        z.idb = Object.assign(z.idb || {}, v.idb || {});
        z.ls  = Object.assign(z.ls  || {}, v.ls  || {});
      }
      else if (v && typeof v === 'object' && !Array.isArray(v) && ziel[k] && typeof ziel[k] === 'object' && !Array.isArray(ziel[k])
               && ['profiles','curseDatabase','lscgTable','lscgCache','curseComments','curseOutfitFlags','lscgSlots','lscgScreenshots','profileScreenshots','mbsWheelShots','spielScans'].includes(k)) {
        Object.assign(ziel[k], v);
      }
      else ziel[k] = v;   // Einzelwerte/kleine Bestaende: neuere Datei gewinnt
    }
  };
  return {
    add(d) {
      if (!d || typeof d !== 'object' || !d._meta) return false;
      const art = d._meta.art;
      if (art === 'voll') mischen(d.daten);
      else if (art === 'inkrement') { mischen(d.geaendert); mischen(d.komplett); }
      else mischen(d);
      arten.push(art || 'export');
      if (!letzte || String(d._meta.exportedAt ?? '') >= String(letzte.exportedAt ?? '')) letzte = d._meta;
      return true;
    },
    ergebnis() {
      if (!arten.length) return null;
      ziel._meta = Object.assign({}, letzte, { dateien: arten.length, arten: arten.slice() });
      return ziel;
    },
  };
}

/* ══ Nur LSCG-Outfits aus Backups zurueckholen ═══════════════════════════
   Fuer den Fall "LSCG-Outfits weg, alles andere da": liest beliebig viele und
   grosse Backup-Dateien (auch 15 × 1 GB), behaelt dabei aber NUR lscgDB. Alles
   andere – Screenshots, Curse-DB, Profile, Caches – wird beim Lesen
   uebersprungen, ohne es in den Speicher zu laden (behalten-Filter im
   Stream-Parser). Der volle Restore scheiterte bei 2,7 GB Auswahl ohne
   Meldung, vermutlich am Speicher.
   Es wird nur ergaenzt (_lscgMerge), nichts geloescht oder ueberschrieben. */
function _nurLscgPfad(p) {
  return p === '_meta' || p.startsWith('_meta.') || p === 'daten' || p === 'geaendert'
    || /^(?:(?:daten|geaendert)\.)?lscgDB(?:\.|$)/.test(p);
}
function _lscgAusBackup(d) {
  if (!d || !d._meta) return null;
  if (d._meta.art === 'voll') return d.daten?.lscgDB ?? null;
  if (d._meta.art === 'inkrement') return d.geaendert?.lscgDB ?? null;
  return d.lscgDB ?? null;
}
function importLscgOutfits() {
  const inp = document.createElement('input');
  inp.type = 'file'; inp.accept = '.json'; inp.multiple = true;
  inp.onchange = async e => {
    const files = Array.from(e.target.files || [])
      .sort((a, b) => (a.lastModified - b.lastModified) || a.name.localeCompare(b.name));
    if (!files.length) return;
    try {
      if (!_lscgLoaded) { alert('LSCG-Bestand wird noch geladen – bitte ein paar Sekunden warten und erneut versuchen.'); return; }
      const ziel = {};
      let mitDaten = 0, ohneMeta = 0;
      for (let n = 0; n < files.length; n++) {
        const f = files[n];
        const pre = '(' + (n + 1) + '/' + files.length + ') ';
        showStatus('⏳ LSCG-Outfits suchen… ' + pre + f.name, 'info');
        let d = null;
        if (f.size <= 100 * 1024 * 1024) {
          try { d = JSON.parse(await f.text()); }
          catch (err) { if (!(err instanceof RangeError)) throw err; }
        }
        if (!d) d = await _backupDateiParsen(f, (fertig, gesamt) => {
          if (gesamt) showStatus('⏳ LSCG-Outfits suchen… ' + pre + Math.floor(fertig / gesamt * 100) + '%', 'info');
        }, null, _nurLscgPfad);
        if (!d || !d._meta) { ohneMeta++; continue; }
        const q = _lscgAusBackup(d);
        if (q && Object.keys(q).length) { _lscgMerge(ziel, q); mitDaten++; }
        console.info('[LSCG-Restore]', f.name, '→', q ? Object.keys(q).length : 0, 'Spieler');
        d = null;
      }
      let versionen = 0, neu = 0, ohneBild = 0;
      for (const [mk, e] of Object.entries(ziel)) {
        const bekannt = new Set((LSCG_DB[mk]?.versions || []).map(v => v.fingerprint || v.code));
        for (const v of (e?.versions || [])) {
          versionen++;
          if (!bekannt.has(v.fingerprint || v.code)) neu++;
          if (v.fingerprint && !_hatBild('lscg', mk + '|' + v.fingerprint)) ohneBild++;
        }
      }
      if (!versionen) {
        alert('In den ' + files.length + ' gewählten Datei(en) stehen keine LSCG-Outfits.'
          + (ohneMeta ? '\n(' + ohneMeta + ' Datei(en) ohne Backup-Kennung übersprungen)' : ''));
        return;
      }
      if (!confirm('LSCG-Outfits aus ' + mitDaten + ' von ' + files.length + ' Datei(en) gefunden:\n'
        + Object.keys(ziel).length + ' Spieler, ' + versionen + ' Versionen\n'
        + 'Davon noch nicht vorhanden: ' + neu + ' Versionen\n'
        + (ohneBild ? 'Ohne Screenshot: ' + ohneBild + ' (lassen sich über den normalen Restore oder neu aufnehmen)\n' : '')
        + (ohneMeta ? '⚠ ' + ohneMeta + ' Datei(en) ohne Backup-Kennung übersprungen\n' : '')
        + '\nEinspielen? Es wird nur ergänzt, nichts gelöscht oder überschrieben.')) return;
      const hinzu = _lscgMerge(LSCG_DB, ziel);
      if (!(await idbSet(LSCG_IDB_KEY, LSCG_DB))) {
        alert('❌ LSCG-Outfits konnten nicht gespeichert werden (Browser-Speicher voll?). Sie sind bis zum Neuladen im Tool sichtbar – bitte sofort „⬇️ Alles“ exportieren.');
      }
      if (_activeTab === 'outfit-scan') renderOutfitScanTab();
      showStatus('✅ LSCG-Outfits wiederhergestellt: ' + hinzu + ' Versionen ergänzt, jetzt ' + Object.keys(LSCG_DB).length + ' Spieler', 'success');
    } catch (err) {
      console.error('[importLscgOutfits]', err);
      alert('❌ LSCG-Outfits konnten nicht eingelesen werden.\n\n' + (err && err.message ? err.message : err)
        + '\n\nEs wurde nichts verändert.');
    }
  };
  inp.click();
}

function importAllData() {
  const inp = document.createElement('input');
  inp.type = 'file'; inp.accept = '.json'; inp.multiple = true;
  inp.onchange = async e => {
    // Aelteste zuerst (Dateidatum = Sicherungszeitpunkt), damit bei Einzelwerten
    // die neueste Datei gewinnt
    const files = Array.from(e.target.files || [])
      .sort((a, b) => (a.lastModified - b.lastModified) || a.name.localeCompare(b.name));
    if (!files.length) return;
    const gesamtMB = files.reduce((n, f) => n + f.size, 0) / 1048576;
    // Grosse Auswahl: Bilder werden schon beim Lesen ergaenzt – vorher sagen
    if (gesamtMB > 50 && !confirm(
      files.length + ' Datei(en), ' + Math.round(gesamtMB) + ' MB einlesen?\n\n'
      + 'Screenshots werden schon beim Lesen ergänzt (vorhandene Bilder werden nie ersetzt).\n'
      + 'Danach kommt eine Übersicht mit Rückfrage für alle übrigen Daten (LSCG-Outfits, Profile, Curse …).\n\n'
      + 'Das kann bei großen Dateien einige Minuten dauern – Fenster bitte offen lassen.'
    )) return;
    try {
        showStatus('⏳ Backup wird gelesen…', 'info');
        const bilder = _bildEinspieler();
        const sammler = _backupSammler();
        let ohneMeta = 0;
        for (let i = 0; i < files.length; i++) {
          const pre = files.length > 1 ? '(' + (i + 1) + '/' + files.length + ') ' : '';
          const teil = await _backupDateiLesen(files[i], (fertig, gesamt) => {
            if (gesamt) showStatus('⏳ Backup wird gelesen… ' + pre + Math.floor(fertig / gesamt * 100) + '%', 'info');
          }, bilder);
          if (!sammler.add(teil)) ohneMeta++;
          // teil wird hier verworfen – nur der zusammengefuehrte Rest bleibt
        }
        await bilder.flush();
        const bilderNeu = bilder.neu.lscg + bilder.neu.profile + bilder.neu.wheel;
        const d = sammler.ergebnis();
        if (!d) {
          showStatus('❌ Keine gültige Backup-Datei' + (bilderNeu ? ' (' + bilderNeu + ' Bilder wurden ergänzt)' : ''), 'error');
          return;
        }
        const lscgSpieler = Object.keys(d.lscgDB ?? {}).length;
        const lscgVersionen = Object.values(d.lscgDB ?? {}).reduce((n, x) => n + (x?.versions?.length ?? 0), 0);
        const nurInkr = d._meta.arten.every(a => a === 'inkrement');
        if (!confirm(
          (files.length > 1 ? files.length + ' Backup-Dateien' : 'Komplett-Backup')
          + ' (Stand ' + d._meta.exportedAt?.slice(0, 10) + ') einspielen?\n'
          + 'Profile: ' + Object.keys(d.profiles ?? {}).length + '\n'
          + 'Curse-Einträge: ' + Object.keys(d.curseDatabase ?? {}).length + '\n'
          + 'LSCG-Outfits: ' + lscgSpieler + ' Spieler, ' + lscgVersionen + ' Versionen\n'
          + (d.spielScans ? 'Spiel-Scans: ' + Object.keys(d.spielScans).length + '\n' : '')
          + (d.extras ? 'Weitere Einstellungen und Daten: ' + (Object.keys(d.extras.idb ?? {}).length + Object.keys(d.extras.ls ?? {}).length) + ' Einträge\n' : '')
          + (bilderNeu ? 'Bereits ergänzte Bilder: ' + bilder.neu.lscg + ' LSCG, ' + bilder.neu.profile + ' Profile, ' + bilder.neu.wheel + ' Wheel\n' : '')
          + (ohneMeta ? '⚠ ' + ohneMeta + ' Datei(en) ohne Backup-Kennung übersprungen\n' : '')
          + (nurInkr ? '⚠ Nur Inkremente gewählt – sie enthalten nur Änderungen. Für den vollen Bestand die passende BC_Voll_…-Datei mit auswählen.\n' : '')
          + '\nBestehende Daten werden zusammengeführt, nichts wird gelöscht.'
        )) return;

        // Profile zusammenführen
        if (d.profiles) {
          for (const [name, profile] of Object.entries(d.profiles)) {
            if (!PROFILES[name]) PROFILES[name] = profile;
          }
          _saveProfiles();
        }

        // Curse-DB zusammenführen
        if (d.curseDatabase) { Object.assign(CURSE_DB, d.curseDatabase); }
        if (d.lscgTable)     { Object.assign(CURSE_LSCG, d.lscgTable); }
        if (d.lscgCache)     { Object.assign(CURSE_CACHE_LSCG, d.lscgCache); }
        if (d.curseComments) { Object.assign(CURSE_COMMENTS, d.curseComments); _saveCurseComments(); }
        if (d.curseOutfitFlags) { Object.assign(CURSE_OUTFIT_FLAGS, d.curseOutfitFlags); _saveCurseOutfitFlags(); }
        if (d.curseFavourites)  { d.curseFavourites.forEach(k => CURSE_FAVOURITES.add(k)); _saveCurseFavourites(); }

        if (d.curseDatabase) _saveCurseDB();

        // v2-Felder: LSCG-DB, Wheel-DB, Screenshots, Favoriten, Standard-Outfit
        let lscgNeu = 0;
        if (d.lscgDB) { lscgNeu = _lscgMerge(LSCG_DB, d.lscgDB); _saveLscgDB(); }
        if (d.lscgSlots)          { Object.assign(_lscgSlots, d.lscgSlots); _saveLscgSlots(); }
        // Screenshots (lscg/profile/wheel) wurden schon beim Lesen ergaenzt – _bildEinspieler
        if (Array.isArray(d.lscgFavs)) { d.lscgFavs.forEach(k => _osFavs.add(k)); idbSet(LSCG_FAV_KEY, [..._osFavs]); }
        if (d.profileFavs)        { d.profileFavs.forEach(k => PROFILE_FAVS.add(k)); _kleinSpeichern('BC_PROFILE_FAVS_v1', PROFILE_FAVS); }
        if (Array.isArray(d.mbsWheel)) {
          _mbsMerge(_mbsWheelData, d.mbsWheel);
          _saveMbsWheelData();
          _updateWheelTabBadge();
        }
        if (d.mbsWheelFavs)       { d.mbsWheelFavs.forEach(k => _mbsWheelFavs.add(_mbsNum(k))); _saveMbsWheelFavs(); }
        if (d.mbsWheelOutfitFavs) { d.mbsWheelOutfitFavs.forEach(k => _mbsWheelOutfitFavs.add(k)); _saveMbsWheelOutfitFavs(); }
        if (Array.isArray(d.lscgOutfitFavs)) { d.lscgOutfitFavs.forEach(k => _osOutfitFavs.add(k)); idbSet(LSCG_OUTFIT_FAV_KEY, [..._osOutfitFavs]); }
        if (d.defaultOutfit?.code && !CURSE_DEFAULT_OUTFIT_CODE) {
          CURSE_DEFAULT_OUTFIT_CODE = d.defaultOutfit.code;
          CURSE_DEFAULT_OUTFIT_DATE = d.defaultOutfit.date || null;
          _saveCurseDefaultOutfit();
          _updateCurseDefaultOutfitBtn();
        }

        // v3: Bot, Shop, Rang, Money. Aeltere Backups haben diese Felder nicht –
        // dann passiert hier schlicht nichts.
        const neben = _backupNebenDatenImport(d);

        // v4: Spiel-Scans und alle übrigen Schlüssel (nur ergänzen; ältere Backups haben das nicht)
        const scansNeu  = await _backupScansImport(d.spielScans);
        const extrasNeu = await _backupExtrasImport(d.extras);
        _mbsFavMigrieren();   // alte Wheel-Favoriten ("Spieler|Name") auf die eindeutigen Schlüssel

        if (_activeTab === 'outfit') renderProfileList();
        if (_activeTab === 'curse') renderCurseTab();
        if (_activeTab === 'outfit-scan') renderOutfitScanTab();
        if (_activeTab === 'lscg-wheel') _renderMbsWheelTab();
        // Die Nebendaten-Tabs zeichnen sich nicht von selbst neu
        if (neben.bots || neben.botGroups) { try { renderBotTab(); } catch (e) {} }
        if (neben.shopItems)               { try { renderShopTab(); } catch (e) {} }
        if (neben.raenge)                  { try { renderRankTab(); } catch (e) {} }
        if (neben.konten)                  { try { renderMoneyTab(); } catch (e) {} }
        if (neben.logs)                    { try { renderLogTab(); } catch (e) {} }

        const nebenText = [
          neben.bots      ? neben.bots + ' Bots'             : '',
          neben.shopItems ? neben.shopItems + ' Shop-Artikel': '',
          neben.raenge    ? neben.raenge + ' Ränge'          : '',
          neben.konten    ? neben.konten + ' Konten'         : '',
        ].filter(Boolean).join(', ');
        showStatus('✅ Backup eingespielt: '
          + Object.keys(PROFILES).length + ' Profile, '
          + Object.keys(CURSE_DB).length + ' Curse-Einträge, '
          + Object.keys(LSCG_DB).length + ' LSCG-Spieler (' + lscgNeu + ' Versionen neu)'
          + (bilderNeu ? ', ' + bilderNeu + ' Bilder ergänzt' : '')
          + (scansNeu ? ', ' + scansNeu + ' Spiel-Scans' : '')
          + (extrasNeu ? ', ' + extrasNeu + ' Einstellungen ergänzt' : '')
          + (nebenText ? ', neu: ' + nebenText : ''), 'success');
        // Einstellungen anderer Module werden beim Start gelesen – nach dem Neuladen greift alles
        if (extrasNeu) {
          await new Promise(r => setTimeout(r, _backupNachWartezeitMs));   // laufende Schreibvorgänge abschließen lassen
          if (confirm(extrasNeu + ' Einstellungen wurden ergänzt.\n\nDas Tool muss neu geladen werden, damit sie wirken '
              + '(bis dahin können Änderungen sie wieder überschreiben).\n\nJetzt neu laden?')) {
            try { location.reload(); } catch (e) {}
          }
        }
      } catch(err) {
        console.error('[importAllData]', err);
        showStatus('❌ Import fehlgeschlagen: ' + err.message, 'error');
        // Ein Toast verschwindet nach 4 s und ging zwischen anderen Meldungen unter –
        // ein gescheiterter Restore muss unuebersehbar sein.
        alert('❌ Backup konnte nicht eingespielt werden.\n\n' + (err && err.message ? err.message : err)
          + '\n\nBereits ergänzte Bilder bleiben erhalten, sonst wurde nichts verändert.');
    }
  };
  inp.click();
}

// ══════════════════════════════════════════════════════════════
//  LSCG OUTFIT TAB
//  DB[memberNumber] = { name, nickname, versions: [{code, fingerprint, ts}] }
//  Fingerprint = gefiltert (ignorierte Gruppen ausgeschlossen)
// ══════════════════════════════════════════════════════════════
// ══════════════════════════════════════════════════════
//  LSCG Screenshots – pro Member gespeicherte Canvas-Bilder
// ══════════════════════════════════════════════════════
let   LSCG_SCREENSHOTS     = {};   // mk (string) → dataUrl (jpeg)

// Hinweistext für confirm()-Dialoge, die LSCG-Bilder löschen (STAB-09/STAB-10)
const _LSCG_PROFIL_KOPIEN_HINWEIS = 'Synchronisierte Kopien in Profil-Bildern werden mit entfernt.';

/* Sofort schreiben - fuer den Sammelspeicher und alles, was nicht warten darf.
   Differenz-Flush, ein Datensatz je Bild (SPLIT-05). */
async function _saveLscgScreenshotsJetzt() {
  await _screenshotFlush('lscg', LSCG_SCREENSHOTS);
}
/* Regelfall: buendeln. Beim Aufnehmen vieler Bilder hintereinander wird die
   Sammlung sonst pro Bild komplett neu geschrieben. */
function _saveLscgScreenshots() {
  _sammelSpeicher.plane('lscgScreenshots', _saveLscgScreenshotsJetzt);
}

// Welche Kandidaten von _getLscgScreenshot(mk, fp) liegen noch in der Datenbank (bekannt, aber nicht im Speicher)? [[art, schlüssel], …]
// Ohne sie zu holen, fände _getLscgScreenshot ein schlechteres Bild (Profil-Kopie) oder gar keins, obwohl das richtige existiert.
function _lscgBildAusstehend(mk, fp) {
  const aus = [];
  const pruefe = (art, k) => { const ks = _bildKeys[art]; if (ks && ks.has(k) && !_hat(_bildMap(art), k)) aus.push([art, k]); };
  if (fp) pruefe('lscg', mk + '|' + fp);
  pruefe('lscg', mk);
  if (fp) for (const k of (_lscgFpMap[fp] ?? [])) pruefe('profile', k);
  return aus;
}
// Holt diese Kandidaten und ruft danach fn() auf – sofort, wenn nichts aussteht. Ein Lesefehler ruft fn() trotzdem auf (mit dem, was da ist).
function _lscgBildDann(mk, fp, fn) {
  const aus = _lscgBildAusstehend(mk, fp);
  if (!aus.length) { fn(); return; }
  const je = {};
  for (const [art, k] of aus) (je[art] = je[art] || []).push(k);
  Promise.all(Object.keys(je).map(art => _bildHolen(art, je[art]))).then(fn, fn);
}

// Gibt das beste verfügbare Bild für mk zurück:
// 1. Direkt gespeichert  2. Vom passenden Profil (gleicher Fingerprint)
// Screenshot für eine bestimmte Version holen (Schlüssel: mk|fp)
// Fallback: älteres mk-Only Bild oder Profil-Screenshot mit gleichem Fingerprint
function _getLscgScreenshot(mk, fp) {
  const vKey = fp ? (mk + '|' + fp) : null;
  // 1. Versions-spezifisch
  if (vKey && LSCG_SCREENSHOTS[vKey]) return LSCG_SCREENSHOTS[vKey];
  // 2. Legacy: per-mk (altes Format)
  if (LSCG_SCREENSHOTS[mk]) return LSCG_SCREENSHOTS[mk];
  // 3. Fallback: Profil mit gleichem Fingerprint
  if (fp) {
    const keys = _lscgFpMap[fp] ?? [];
    for (const k of keys) {
      if (PROFILE_SCREENSHOTS[k]) return PROFILE_SCREENSHOTS[k];
    }
  }
  return null;
}

// Gibt das beste verfügbare Bild für irgendeinen Member-Fingerprint zurück (für Header/Lightbox)
function _getAnyLscgScreenshot(mk) {
  if (LSCG_SCREENSHOTS[mk]) return LSCG_SCREENSHOTS[mk];
  const entry = LSCG_DB[mk];
  if (!entry?.versions) return null;
  for (const v of entry.versions) {
    const fp = v.fingerprint;
    const vKey = fp ? (mk + '|' + fp) : null;
    if (vKey && LSCG_SCREENSHOTS[vKey]) return LSCG_SCREENSHOTS[vKey];
    if (fp) {
      const keys = _lscgFpMap[fp] ?? [];
      for (const k of keys) {
        if (PROFILE_SCREENSHOTS[k]) return PROFILE_SCREENSHOTS[k];
      }
    }
  }
  return null;
}

// Screenshot zu allen Profilen mit gleichem Fingerprint kopieren
function _syncLscgScreenshotToProfiles(mk, fp) {
  const key = fp ? (mk + '|' + fp) : mk;
  const img = LSCG_SCREENSHOTS[key];
  if (!img) return;
  const entry = LSCG_DB[mk];
  if (!entry?.versions) return;
  let changed = false;
  for (const v of entry.versions) {
    const fp = v.fingerprint;
    if (!fp) continue;
    const keys = _lscgFpMap[fp] ?? [];
    for (const k of keys) {
      // Nur Profile OHNE Bild bekommen die Kopie – ein Bild, das nur noch nicht geladen ist, zählt als vorhanden und bleibt
      if (!_hatBild('profile', k)) {
        PROFILE_SCREENSHOTS[k] = img;
        changed = true;
      }
    }
  }
  if (changed) _saveProfileScreenshots();
}

// Spiegelbild von _syncLscgScreenshotToProfiles: entfernt statt zu kopieren;
// nur byte-identische Kopien, manuelle Profil-Bilder bleiben erhalten.
function _removeLscgScreenshotFromProfiles(fp, img) {
  if (!fp || !img) return 0;
  const keys = _lscgFpMap[fp] ?? [];
  let n = 0;
  for (const k of keys) {
    if (PROFILE_SCREENSHOTS[k] === img) {
      delete PROFILE_SCREENSHOTS[k];
      _bildKeyWeg('profile', k);
      n++;
    }
  }
  if (n) _saveProfileScreenshots();
  return n;
}

// Vor dem Löschen eines LSCG-Bildes: das Bild selbst und die Profil-Bilder mit gleichem Fingerprint müssen im Speicher liegen, damit die
// byte-gleichen Kopien erkannt werden. Was davon noch in der Datenbank liegt: { lscg: [...], profile: [...] }.
function _lscgKopienAusstehend(key) {
  const sep = key.indexOf('|');
  const mk = sep === -1 ? key : key.slice(0, sep);
  const fps = new Set();
  if (sep !== -1) fps.add(key.slice(sep + 1));
  for (const v of LSCG_DB[mk]?.versions ?? []) if (v.fingerprint) fps.add(v.fingerprint);
  const je = { lscg: [], profile: [] };
  const lk = _bildKeys.lscg, pk = _bildKeys.profile;
  if (lk && lk.has(key) && !_hat(LSCG_SCREENSHOTS, key)) je.lscg.push(key);
  if (pk) for (const fp of fps) for (const k of (_lscgFpMap[fp] ?? [])) if (pk.has(k) && !_hat(PROFILE_SCREENSHOTS, k)) je.profile.push(k);
  return je;
}
async function _lscgKopienLaden(key) {
  const je = _lscgKopienAusstehend(key);
  const jobs = [];
  if (je.lscg.length) jobs.push(_bildHolen('lscg', je.lscg));
  if (je.profile.length) jobs.push(_bildHolen('profile', je.profile));
  try { await Promise.all(jobs); } catch (e) {}   // ein Lesefehler: mit dem weitermachen, was da ist (Kopien bleiben dann stehen)
}
function _lscgKopienOffen(key) { const je = _lscgKopienAusstehend(key); return je.lscg.length + je.profile.length > 0; }

// MUSS vor dem Löschen aus LSCG_SCREENSHOTS laufen (braucht das Bild).
function _removeLscgScreenshotKeyFromProfiles(key) {
  const img = LSCG_SCREENSHOTS[key];
  if (!img) return 0;
  const sepIdx = key.indexOf('|');
  const mk = sepIdx === -1 ? key : key.slice(0, sepIdx);
  const fps = new Set();
  if (sepIdx !== -1) fps.add(key.slice(sepIdx + 1));
  for (const v of LSCG_DB[mk]?.versions ?? []) {
    if (v.fingerprint) fps.add(v.fingerprint);
  }
  let n = 0;
  for (const fp of fps) n += _removeLscgScreenshotFromProfiles(fp, img);
  return n;
}

// ── Einzelnen Screenshot aufnehmen ───────────────────
const _pendingOsCapture      = {};  // reqId → { mk, fp }
const _pendingProfileCapture = {};  // reqId → profileName
let   _osCaptureQueue   = [];
let   _osCaptureRunning = false;
let   _osCaptureNeedSync = false;  // true wenn Player-Appearance temporär geändert wurde
let   _osCapturePaused  = false;  // true = wegen DC angehalten, Queue wartet
const _osBrokenCodes    = {};  // vKey → error-message (kaputte Outfit-Codes)

function captureOsScreenshot(mk, vIdx) {
  if (!_connected) { showStatus('❌ Nicht verbunden mit BC', 'error'); return; }
  const memberNum = parseInt(mk, 10);
  if (isNaN(memberNum)) return;
  const v = (vIdx !== undefined && vIdx !== null) ? (LSCG_DB[mk]?.versions?.[vIdx] ?? null) : null;
  const fp = v?.fingerprint ?? null;
  const outfitCode = v?.code ?? null;
  const reqId = 'os_' + Date.now() + '_' + mk;
  _pendingOsCapture[reqId] = { mk, fp, vIdx };
  if (outfitCode) _osCaptureNeedSync = true;

  // Werte sicher als JSON-Strings einbetten (kein Quoting-Problem)
  const J_reqId = JSON.stringify(reqId);

  // Apply-Kern: exakt gleicher Code wie Run-Button (_buildApplyCode)
  const applyPart = outfitCode
    ? 'try{'
      + _buildApplyCode(outfitCode, 'bild')
      + '}catch(applyErr){'
      + '  Player.Appearance.splice(0,Player.Appearance.length);'
      + '  origApp.forEach(function(i){Player.Appearance.push(i);});'
      + '  CharacterRefresh(Player,false,false);'
      + '  ' + _shotSperreAus('myGen')   // erst nach dem Wiederherstellen
      + '  window.__BCK_popupRef.postMessage({app:"BCKonfigurator",type:"CANVAS_PREVIEW_DATA",reqId:' + J_reqId + ',err:"APPLY_FAIL:"+applyErr.message},"' + TOOL_ORIGIN + '");'
      + '  return;'
      + '}'
    : 'try{CharacterRefresh(Player,false,false);}catch(_e){}';

  // Hilfsfunktion: Server über Appearance informieren (identisch zu Run-Button)
  const syncToServer = ''
    + 'if(typeof ServerPlayerAppearanceSync==="function")ServerPlayerAppearanceSync();'
    + 'else if(typeof ServerSend==="function")ServerSend("AccountUpdate",{Appearance:Player.Appearance});';

  const code = '(function(){'
    // Generation-Counter: jeder Screenshot erhöht ihn. Der 300ms-Verify-Timer
    // prüft ob er noch "der Eigentümer" ist – falls ein neuer Screenshot gestartet
    // hat (Counter erhöht), bricht er ab statt das Outfit zu überschreiben.
    + 'window.__BCU_captureGen=(window.__BCU_captureGen||0)+1;'
    + 'var myGen=window.__BCU_captureGen;'
    // Sync-Sperre VOR jeder Änderung am Aussehen; gelöst erst nach dem Wiederherstellen (_restoreAndSync)
    + _shotSperreAn('myGen', _SHOT_SPERRE_MS,
      'window.__BCK_popupRef.postMessage({app:"BCKonfigurator",type:"CANVAS_PREVIEW_DATA",reqId:' + J_reqId
      + ',err:"SPERRE_FAIL: Sync-Sperre nicht möglich"},"' + TOOL_ORIGIN + '");return;')
    // AFK-Uhr zurück, Pose auf stehend (siehe _SHOT_VORBEREITEN); die Pose von vorher kommt am Ende
    // der Serie zurück (_runNextOsCapture), nicht nach jedem Bild. Ohne Outfit-Code keine Pose-Änderung.
    + (outfitCode ? _SHOT_VORBEREITEN : '(function(){' + _SHOT_AFK + '})();')
    + 'var origApp=Player.Appearance.slice();'
    + _shotApplyUmhuellen(applyPart)

    // ── Stabilisierungs-Loop (wie Profil und Wheel) ─────────────
    // _canvasHash ist als Funktion unten hochgezogen. Erster Vergleichswert = das Bild direkt nach dem Anlegen
    // (das hat schon gezeichnet). Der Prüflauf zeichnet dann EINMAL neu; ist das Ergebnis gleich, ist das Bild
    // fertig. Früher: Vergleichswert null, darum immer mindestens zwei Prüfläufe mit je ~100–150 ms Wartezeit
    // und zweimal Neuzeichnen – LSCG-Bilder brauchten dadurch ein Mehrfaches der Wheel-Bilder.
    + 'var _prevHash=_canvasHash(Player.Canvas),_checksDone=0,_maxChecks=3;'

    // Hilfsfunktion: Original-Appearance wiederherstellen + Server-Sync
    + 'function _restoreAndSync(){'
    // Sofort wiederherstellen
    + '  Player.Appearance.splice(0,Player.Appearance.length);'
    + '  origApp.forEach(function(i){Player.Appearance.push(i);});'
    + '  CharacterRefresh(Player,false,false);'
    // Erst jetzt, wo das Aussehen wieder stimmt, die Sync-Sperre lösen (ggf. mit einem frischen Sync)
    + '  ' + _shotSperreAus('myGen')
    // 300ms warten, dann nur noch syncToServer – KEIN Restore mehr.
    // Verify-Check entfernt: er feuerte während des nächsten Screenshots
    // und überschrieb dessen Outfit mit dem Original (Race Condition).
    // Stattdessen: Generation prüfen – wenn ein neuer Screenshot läuft,
    // diesen Sync komplett überspringen (der neue Screenshot macht seinen eigenen).
    + '  setTimeout(function(){'
    + '    if(window.__BCU_captureGen!==myGen)return;'
    + '    ' + syncToServer
    + '  },300);'
    + '}'

    // Hash-Funktion: 200 gleichmäßig verteilte Pixel-Tripel zusammenfassen
    + 'function _canvasHash(canvas){'
    + '  try{'
    + '    var ctx=canvas.getContext("2d");'
    + '    var d=ctx.getImageData(0,0,canvas.width,canvas.height).data;'
    + '    var r=0,len=d.length/4,step=Math.max(1,Math.floor(len/200));'
    + '    for(var i=0;i<len;i+=step){var ix=i*4;r=((r*31)|0)+d[ix]+d[ix+1]+d[ix+2];}'
    + '    return r;'
    + '  }catch(_e){return -1;}'
    + '}'

    // Crop + Encode + postMessage, danach immer Wiederherstellung
    + 'function _sendCapture(){'
    + '  try{'
    + '    var src=Player.Canvas;'
    + '    if(!src||!src.width)throw new Error("Canvas leer");'
    + '    var oc=document.createElement("canvas");oc.width=src.width;oc.height=src.height;'
    + '    oc.getContext("2d").drawImage(src,0,0);'
    + '    var id=oc.getContext("2d").getImageData(0,0,oc.width,oc.height);'
    + '    var px=id.data,W=oc.width,H=oc.height;'
    + '    var x0=W,x1=0,y0=H,y1=0;'
    + '    for(var r=0;r<H;r++){for(var c=0;c<W;c++){'
    + '      var ii=(r*W+c)*4;'
    + '      if(px[ii]>5||px[ii+1]>5||px[ii+2]>5){'
    + '        if(c<x0)x0=c;if(c>x1)x1=c;if(r<y0)y0=r;if(r>y1)y1=r;'
    + '      }'
    + '    }}'
    + '    if(x1<x0){x0=0;y0=0;x1=W-1;y1=H-1;}'
    + '    var pad=20;'
    + '    x0=Math.max(0,x0-pad);y0=Math.max(0,y0-pad);'
    + '    x1=Math.min(W-1,x1+pad);y1=Math.min(H-1,y1+pad);'
    + '    var cw=x1-x0+1,ch=y1-y0+1;'
    + '    var cc=document.createElement("canvas");cc.width=cw;cc.height=ch;'
    + '    var ctx2=cc.getContext("2d");'
    + '    ctx2.fillStyle="#000";ctx2.fillRect(0,0,cw,ch);'
    + '    ctx2.drawImage(oc,x0,y0,cw,ch,0,0,cw,ch);'
    + '    var data=cc.toDataURL("image/jpeg",0.88);'
    + '    window.__BCK_popupRef.postMessage({app:"BCKonfigurator",type:"CANVAS_PREVIEW_DATA",reqId:' + J_reqId + ',data:data,width:cw,height:ch,diag:_diag()},"' + TOOL_ORIGIN + '");'
    + '  }catch(e){'
    + '    window.__BCK_popupRef.postMessage({app:"BCKonfigurator",type:"CANVAS_PREVIEW_DATA",reqId:' + J_reqId + ',err:e.message},"' + TOOL_ORIGIN + '");'
    + '  }finally{'
    // Immer wiederherstellen – egal ob Erfolg oder Fehler
    + '    _restoreAndSync();'
    + '  }'
    + '}'

    // Prüflauf: EINMAL neu zeichnen (CharacterRefresh ruft CharacterLoadCanvas selbst auf), Bild mit dem letzten
    // vergleichen. Gleich → fertig. Anders → es wurden noch Bilder nachgeladen, nochmal (höchstens _maxChecks).
    // Vorher und nachher: warten, solange BC noch Bilder lädt (siehe _SHOT_BILDER) – sonst fehlen Haare, Kleidung, Gesicht.
    + _SHOT_BILDER
    + _shotDiagCode(_bundleGruppen(outfitCode))
    + 'function _renderCheck(){'
    + '  if(_bilderWarten()){setTimeout(_renderCheck,50);return;}'
    + '  CharacterRefresh(Player,false,false);'
    + '  if(_bilderWarten()){setTimeout(_renderCheck,50);return;}'
    + '  var h=_canvasHash(Player.Canvas);'
    + '  if(h===_prevHash||_checksDone>=_maxChecks){'
    + '    _sendCapture();'
    + '  }else{'
    + '    _prevHash=h;_checksDone++;'
    + '    setTimeout(_renderCheck,60);'
    + '  }'
    + '}'

    // So früh wie möglich starten
    + 'setTimeout(_renderCheck,40);'
    + '})();';

  bcSend({ type: 'EXEC', code: _shotMitRuhe(code) }, true);
}

// ── Screenshot-Durchläufe: nichts zum Server, nichts im Bild, was nicht zum Outfit gehört ──────────
// Screenshot-Durchlaeufe duerfen den Server nicht anfassen. InventoryLock(..., true) refresht mit Push
// (CharacterRefresh(C, true, false) -> AccountUpdate) - pro gesperrtem Item einer. Fuer ein lokal
// aufgenommenes Bild, das danach zurueckgesetzt wird, ist weder der Push noch der Schloss-Timer noetig.
function _screenshotCodeOhnePush(code) {
  return String(code).replace(/(InventoryLock\([^\n;]*,\s*)true(\s*\))/g, '$1false$2');
}

// Vor JEDEM Bild (läuft im Spiel-Tab, vor dem Sichern der Ausgangslage):
//  - AFK: BC setzt nach 5 Minuten ohne Eingabe im BC-Tab das AFK-Symbol (AfkTimerSetIsAfk). Beim
//    Durchlauf arbeitest du im Tool, der BC-Tab bekommt keine Eingabe → "nach einer Zeit immer AFK".
//    AfkTimerReset() stellt die Uhr zurück (und nimmt ein schon gesetztes Symbol weg), wie jede Eingabe.
//  - Pose: Bleibt ein Outfit knieend zurück, sähe das nächste Bild ebenfalls so aus. Darum vor jedem
//    Bild lokal auf "stehend" (PoseSetActive ruft CharacterRefresh(C, false): kein Server-Push). Die
//    Ausgangspose wird einmal gemerkt (nicht überschreiben, sonst würde "stehend" zur Ausgangspose)
//    und am Ende des Durchlaufs wiederhergestellt (_SHOT_POSE_ZURUECK).
const _SHOT_AFK = 'try{if(typeof AfkTimerReset==="function")AfkTimerReset();}catch(_e){}';
const _SHOT_VORBEREITEN = '(function(){'
  + _SHOT_AFK
  + 'try{'
  +   'if(!window.__BCU_poseOrig){window.__BCU_poseOrig={'
  +     'm:Player.ActivePoseMapping?JSON.parse(JSON.stringify(Player.ActivePoseMapping)):null,'
  +     'a:(!Player.ActivePoseMapping&&Array.isArray(Player.ActivePose))?Player.ActivePose.slice():null};}'
  +   'if(typeof PoseSetActive==="function")PoseSetActive(Player,null,false,false);'
  +   'else if(Array.isArray(Player.ActivePose)){Player.ActivePose=[];if(typeof CharacterRefresh==="function")CharacterRefresh(Player,false,false);}'
  + '}catch(_e){}'
  + '})();';

// ── Sync-Sperre: solange ein Test-Outfit an dir hängt, geht dein Aussehen NIE zum Server ──────────────
// Beim Betreten eines Raums sendet BC (und manche Mods) dein Aussehen – passiert das genau dann, wenn für ein
// Bild gerade das Test-Outfit an dir hängt, würde der Server es speichern und der ganze Raum es sehen.
// BC berechnet das Aussehen beim Aufruf (ServerPlayerAppearanceSync) und sendet sofort; nicht erzwungene Updates
// anderer Mods warten bis zu 2 s im ServerAccountUpdate – mit dem Aussehen von damals.
//  - Während der Sperre fängt ein Hook auf ServerSend ab: AccountUpdate mit Aussehen (die übrigen Felder gehen
//    durch), ChatRoomCharacterUpdate und ChatRoomCharacterItemUpdate für dich sowie ChatRoomCharacterExpressionUpdate
//    (Gesichtsausdrücke des Test-Outfits – sonst flutet eine Bilderserie den Server und löst ErrorRateLimited aus).
//  - Gelöst wird sie erst NACH dem Wiederherstellen (_shotSperreAus). Wurde etwas abgefangen oder wartet bei BC
//    noch ein Aussehen in der Warteschlange, geht danach EIN frischer Sync mit deinem echten Aussehen raus.
//  - Eigentümer ist der jeweils neueste Lauf (Token); die Sperre verfällt nach ms von selbst, damit ein
//    abgestürzter Lauf dich nie dauerhaft blockiert.
//  - Ohne ModSDK (oder wenn der Hook dort scheitert) wird ServerSend direkt umhüllt. Gelingt beides nicht, wird
//    NICHTS angelegt (beiFehler).
// Die Hook-Funktionen heißen BCU_SperreHook/BCU_SperreWrap: der Sende-Monitor (loader.js) erkennt sie am Namen und lässt sie aus
// der Aufrufer-Kette weg. Sonst stünde dieser Code (eingespielt per EXEC → "eval@loader.js") bei JEDER Sendung im Stack und der
// Monitor würde alles dem Tool zuschreiben.
const _SHOT_SPERRE_MS = 30000;

// ── Ruhe vor dem Bild ────────────────────────────────────────────────────────────────────────────────────────────────
// Der BC-Server trennt (ErrorRateLimited), wenn zu viel gesendet wird. Besonders knapp wird es direkt nach einem Raumwechsel: dann melden sich alle
// Mods (KIKILINK, DOGS, LikoAEE, BCE, BCX, LSCG …) gleichzeitig mit versteckten Nachrichten. Läuft dabei eine Bilder-Serie, kommen ihre Sendungen
// obendrauf. Darum prüft jede Aufnahme VOR dem Start (im Spiel-Tab), ob gerade viel gesendet wird, und wartet dann kurz – sonst fotografiert sie sofort.
// Gemessen wird mit dem Sende-Monitor des Loaders (window.__BCK_SendeLast): alle ServerSend-Aufrufe der letzten 3 s (auch die der Mods) und die Zeit seit
// dem letzten Raumwechsel. Fehlt der Monitor (alter Loader), gibt es kein Warten.
const SHOT_RUHE_MAX_MS = 15000;       // so lange wartet eine Aufnahme höchstens (danach fotografiert sie trotzdem)
const SHOT_RUHE_FENSTER_MS = 3000;    // betrachteter Zeitraum
const SHOT_RUHE_MAX_SENDUNGEN = 12;   // ab so vielen Sendungen im Zeitraum gilt es als "zu laut"
const SHOT_RUHE_RAUMWECHSEL_MS = 3500; // nach einem Beitritt/Verlassen so lange Ruhe (die Beitrittswelle der Mods)

// ── Warten, bis BC die Bilder geladen hat ─────────────────────────────────────────────────────────────────────────
// BC lädt die Teile der Figur (Haare, Kleidung, Gesicht …) asynchron über DrawImageCache; ein Bild im Zustand "loading" fehlt
// beim Zeichnen einfach. Ein Vergleich "sieht gleich aus wie eben" reicht dafür nicht: ohne Antwort der Bilder sieht auch der
// nächste Neuaufbau gleich (leer) aus – die Aufnahme hatte dann Glatze, keine Kleidung oder kein Gesicht. Darum wartet der Prüflauf,
// bis kein Bild mehr lädt, und zeichnet erst danach neu und vergleicht. Wirft BC einen Fehler oder gibt es den Cache nicht
// (alte Version), zählt "nichts offen" – dann gilt weiter nur der Vergleich. Nach SHOT_BILDER_MAX_MS wird trotzdem fotografiert.
// Zwei Speicher: BC zeichnet die Figur über WebGL und lädt die Teile dort in einen EIGENEN Bildspeicher (GLDrawImageCache); der
// normale (DrawImageCache) hält nur Masken und den 2D-Weg. Wer nur den normalen prüft, sieht "nichts offen", obwohl die Teile noch laden.
const SHOT_BILDER_MAX_MS = 6000;
const _SHOT_BILDER = 'var _bildDl=Date.now()+' + SHOT_BILDER_MAX_MS + ';'
  + 'function _bilderOffenIn(k){try{var c=window[k];if(!c||typeof c.forEach!=="function")return 0;'
  +   'var n=0;c.forEach(function(im){if(im&&im.state==="loading")n++;});return n;}catch(_e){return 0;}}'
  + 'function _bilderOffen(){return _bilderOffenIn("DrawImageCache")+_bilderOffenIn("GLDrawImageCache");}'
  + 'function _bilderWarten(){return _bilderOffen()>0&&Date.now()<_bildDl;}';

// ── Diagnose beim Foto ────────────────────────────────────────────────────────────────────────────────────────────
// _diag() läuft im Spiel-Tab im Moment des Fotos (VOR dem Zurücksetzen) und kommt als "diag" mit dem Bild zurück. Sie klärt, ob Teile
// fehlen, weil sie nie angelegt wurden (fehlt), weil BC sie noch lädt (offen/abgelaufen) oder weil BC sie nicht zeichnet (verdeckt):
//   items      Gruppen mit Item an dir                    erwartet   Gruppen mit Item im Outfit; fehlt = davon nicht an dir
//   offen      Bilder im Zustand "loading"                abgelaufen Wartezeit (SHOT_BILDER_MAX_MS) vorbei, es lud noch
//   gewartet   ms vom Anlegen bis zum Foto                checks     Wiederholungsläufe des Prüflaufs
//   ohneTyp    erweiterte Items ohne TypeRecord (typabhängige Layer fehlen; bei Items ohne Archetyp normal)
//   verdeckt   Items, die BC laut Sichtbarkeitsprüfung nicht zeichnet (z. B. durch Hide anderer Items)
// "Unvollständig" heißt: fehlt ODER offen (ohneTyp/verdeckt sind nur Hinweise).
// Emoticons (AFK, Schlafen …) werden vor dem Foto absichtlich entfernt – sie gelten nie als "nicht angelegt".
const SHOT_ERWARTUNG_OHNE = ['Emoticon'];
// Gesicht und Grundkörper: ohne diese Gruppen zeichnet BC eine leere Figur (kein Gesicht). Beim Anlegen bleiben sie, wenn der Outfit-Code
// sie nicht enthält (_buildApplyCode); die Diagnose meldet, welche am Ende trotzdem fehlen (kernFehlt).
const SHOT_KERNGRUPPEN = ['BodyUpper', 'BodyLower', 'Head', 'Eyes', 'Eyes2', 'Eyebrows', 'Mouth'];
function _shotDiagCode(erwartet) {
  const erw = Array.isArray(erwartet) ? erwartet.filter(g => !SHOT_ERWARTUNG_OHNE.includes(g)) : null;
  return 'var _diagT0=Date.now(),_diagErw=' + JSON.stringify(erw) + ';'
    + 'function _diag(){var d={};try{'
    +   'var app=Player.Appearance||[],da={};'
    +   'app.forEach(function(i){var g=i&&i.Asset&&i.Asset.Group&&i.Asset.Group.Name;if(g&&i.Asset.Name)da[g]=i.Asset.Name;});'
    +   'd.items=Object.keys(da).length;'
    +   'd.kernFehlt=' + JSON.stringify(SHOT_KERNGRUPPEN) + '.filter(function(g){return !da[g];});'
    +   'if(_diagErw){d.erwartet=_diagErw.length;d.fehlt=_diagErw.filter(function(g){return !da[g];});}'
    +   'd.offen=_bilderOffen();d.offenGl=_bilderOffenIn("GLDrawImageCache");d.abgelaufen=d.offen>0&&Date.now()>=_bildDl;'
    +   'd.gewartet=Date.now()-_diagT0;d.checks=_checksDone;d.zeichnen=typeof GLVersion==="string"?GLVersion:"?";'
    +   'd.ohneTyp=app.filter(function(i){return i&&i.Asset&&i.Asset.Name&&i.Asset.Extended&&!(i.Property&&i.Property.TypeRecord);})'
    +     '.map(function(i){return i.Asset.Group.Name;});'
    +   'if(typeof CharacterAppearanceVisible==="function")d.verdeckt=app.filter(function(i){return i&&i.Asset&&i.Asset.Name'
    +     '&&CharacterAppearanceVisible(Player,i.Asset.Name,i.Asset.Group.Name)===false;}).map(function(i){return i.Asset.Group.Name;});'
    + '}catch(_e){d.fehler=String(_e&&_e.message||_e);}return d;}';
}
// Gruppen mit Item aus einem Outfit-Code (LZString-Bundle); null, wenn er sich nicht lesen lässt
function _bundleGruppen(code) {
  try {
    const b = JSON.parse(LZString.decompressFromBase64(code));
    return Array.isArray(b) ? [...new Set(b.filter(i => i && i.Group && i.Name).map(i => i.Group))] : null;
  } catch (e) { return null; }
}

// ── Auswertung im Tool: Wiederholen, Markieren, Protokoll ───────────────────────────────────────────────────────────
// Ein unvollständiges Bild wird bis zu SHOT_WIEDERHOLUNGEN Mal neu aufgenommen. Bleibt es unvollständig, wird es nur gespeichert, wenn
// noch kein Bild da ist (ein vorhandenes wird nie durch ein schlechteres ersetzt), und bei LSCG-Karten mit ⚠ markiert (in der Datenbank,
// damit es bleibt). Das Protokoll (nur im Speicher) steht in Einstellungen → Werkzeuge zum Kopieren.
const SHOT_WIEDERHOLUNGEN = 2;
const SHOT_PROTOKOLL_MAX = 100;
// v2: Build 788 markierte fälschlich fast jedes Outfit mit Emoticon als unvollständig (Emoticons werden absichtlich entfernt) und prüfte nur
// den normalen Bildspeicher. Die Markierungen unter _v1 sind unzuverlässig und werden nicht mehr gelesen (bleiben aber in der Datenbank).
const BILD_UNVOLL_KEY = 'BC_BILD_UNVOLLSTAENDIG_v2';
const _bildUnvoll = new Set();       // 'lscg:<mk|fp>': zuletzt unvollständig aufgenommen
_kleinLaden(BILD_UNVOLL_KEY, _bildUnvoll, function () { if (typeof _activeTab !== 'undefined' && _activeTab === 'outfit-scan') _debouncedRenderOutfitScanTab(); });
const _shotProtokoll = [];           // neueste zuerst
const _shotVersuche = {};            // Schlüssel → bisherige Aufnahmen in dieser Runde

function _shotDiagUrteil(diag) {
  // Keine Diagnose (älterer Code im Spiel-Tab) oder sie selbst fehlgeschlagen: wie bisher speichern
  if (!diag || typeof diag !== 'object') return { ok: true, grund: '' };
  if (diag.fehler) return { ok: true, grund: 'Diagnose fehlgeschlagen: ' + diag.fehler };
  const g = [];
  if (Array.isArray(diag.fehlt) && diag.fehlt.length) g.push('nicht angelegt: ' + diag.fehlt.join(', '));
  if (diag.offen > 0) {
    g.push(diag.offen + (diag.offen === 1 ? ' Bild ' : ' Bilder ')
      + (diag.abgelaufen ? 'nicht rechtzeitig geladen (' + Math.round((diag.gewartet || 0) / 1000) + ' s)' : 'laden noch'));
  }
  return { ok: !g.length, grund: g.join(' · ') };
}
// 'ok' | 'wiederholen' | 'unvollstaendig'. kannWiederholen=false (Einzelaufnahme ohne Serie): gleich endgültig.
function _shotEntscheiden(schluessel, urteil, kannWiederholen) {
  const n = _shotVersuche[schluessel] = (_shotVersuche[schluessel] || 0) + 1;
  if (urteil.ok) { delete _shotVersuche[schluessel]; return { art: 'ok', versuch: n }; }
  if (kannWiederholen && n <= SHOT_WIEDERHOLUNGEN) return { art: 'wiederholen', versuch: n };
  delete _shotVersuche[schluessel];
  return { art: 'unvollstaendig', versuch: n };
}
function _shotProtokollEintrag(art, name, diag, urteil, versuch, aktion) {
  _shotProtokoll.unshift({ ts: Date.now(), build: typeof BC_VERSION !== 'undefined' ? BC_VERSION.build : null,
    art, name, versuch, ok: urteil.ok, grund: urteil.grund, aktion, diag: diag || null });
  if (_shotProtokoll.length > SHOT_PROTOKOLL_MAX) _shotProtokoll.length = SHOT_PROTOKOLL_MAX;
  if (!urteil.ok) console.warn('[BCU] Aufnahme unvollständig:', art, name, 'Versuch', versuch, urteil.grund, diag);
  try { shotProtokollRender(); } catch (e) {}
}
function _shotProtokollText() {
  const z = (n) => String(n).padStart(2, '0');
  return _shotProtokoll.map((e) => {
    const d = new Date(e.ts);
    const di = e.diag ? ' | Items ' + e.diag.items + (e.diag.erwartet != null ? '/' + e.diag.erwartet : '') + ', offen ' + e.diag.offen
      + (e.diag.offenGl ? ' (WebGL ' + e.diag.offenGl + ')' : '') + (e.diag.abgelaufen ? ' (abgelaufen)' : '')
      + ', ' + e.diag.gewartet + ' ms, Läufe ' + e.diag.checks + (e.diag.zeichnen ? ', Zeichnen ' + e.diag.zeichnen : '')
      + (e.diag.kernFehlt && e.diag.kernFehlt.length ? ', KERN FEHLT: ' + e.diag.kernFehlt.join(',') : '')
      + (e.diag.ohneTyp && e.diag.ohneTyp.length ? ', ohne TypeRecord: ' + e.diag.ohneTyp.join(',') : '')
      + (e.diag.verdeckt && e.diag.verdeckt.length ? ', verdeckt: ' + e.diag.verdeckt.join(',') : '') : '';
    return z(d.getHours()) + ':' + z(d.getMinutes()) + ':' + z(d.getSeconds()) + ' · Build ' + e.build + ' · ' + e.art + ' · ' + e.name
      + ' · Versuch ' + e.versuch + ' · ' + (e.ok ? 'vollständig' : 'UNVOLLSTÄNDIG: ' + e.grund) + ' → ' + e.aktion + di;
  }).join('\n');
}
// Einstellungen → Werkzeuge → Aufnahme-Protokoll
function shotProtokollRender() {
  const el = document.getElementById('shotProtokollBody');
  if (!el) return;
  el.textContent = _shotProtokoll.length ? _shotProtokollText() : 'Noch keine Aufnahme in dieser Sitzung.';
}
function shotProtokollKopieren() {
  const text = _shotProtokoll.length ? _shotProtokollText() : '';
  if (!text) { showStatus('Das Aufnahme-Protokoll ist noch leer', 'info'); return; }
  try { navigator.clipboard.writeText(text); showStatus('📋 Aufnahme-Protokoll kopiert (' + _shotProtokoll.length + ' Zeilen)', 'success'); }
  catch (e) { showStatus('❌ Kopieren nicht möglich: ' + e.message, 'error'); }
}
function _shotMitRuhe(code) {
  return '(function(){'
    + 'var _run=function(){' + code + '};'
    + 'var _dl=Date.now()+' + SHOT_RUHE_MAX_MS + ';'
    + 'var _laut=function(){try{var s=window.__BCK_SendeLast&&window.__BCK_SendeLast(' + SHOT_RUHE_FENSTER_MS + ');'
    +   'return !!s&&(s.aufrufe>=' + SHOT_RUHE_MAX_SENDUNGEN + '||(s.raumwechsel!==null&&s.raumwechsel<' + SHOT_RUHE_RAUMWECHSEL_MS + '));}catch(e){return false;}};'
    + '(function _w(){if(!_laut()||Date.now()>_dl){_run();return;}setTimeout(_w,200);})();'
    + '})();';
}
const _SHOT_SPERRE_INSTALL = '(function(){'
  + 'if(window.__BCU_SPERRE_HOOK__)return;'
  + 'var pruefen=function(args){'
  +   'try{'
  +     'if(!(window.__BCU_sperreBis>Date.now()))return true;'
  +     'var t=args[0],d=args[1];'
  +     'if(t==="ChatRoomCharacterUpdate"){'
  +       'if(d&&d.ID!==undefined&&Player.OnlineID!==undefined&&d.ID!==Player.OnlineID)return true;'
  +       'window.__BCU_sperreRaum=true;return false;}'
  +     'if(t==="ChatRoomCharacterItemUpdate"){'
  +       'if(d&&d.Target!==undefined&&d.Target!==Player.MemberNumber)return true;'
  +       'window.__BCU_sperreRaum=true;return false;}'
  // Gesichtsausdrücke: das Anlegen/Wiederherstellen der Test-Outfits setzt Ausdrücke (Augen, Mund, Blush …) und BC bzw. Mods melden
  // jeden einzeln an den Raum – im Sende-Monitor waren das 72 von 80 Sendungen in den 10 s vor einer ErrorRateLimited-Trennung
  // (4 Stück pro Aufnahme). Sie gehören zum Test-Outfit, nicht zu dir; nach der Aufnahme stimmt der Server-Stand ohnehin noch.
  +     'if(t==="ChatRoomCharacterExpressionUpdate"){window.__BCU_sperreAusdr=(window.__BCU_sperreAusdr|0)+1;return false;}'
  +     'if(t==="AccountUpdate"&&d&&typeof d==="object"&&("Appearance" in d)){'
  +       'window.__BCU_sperreAcc=true;delete d.Appearance;delete d.AssetFamily;'
  +       'return Object.keys(d).length>0;}'
  +   '}catch(e){}'
  +   'return true;'
  + '};'
  + 'try{'
  +   'if(typeof bcModSdk!=="undefined"&&typeof bcModSdk.registerMod==="function"){'
  +     'var m=bcModSdk.registerMod({name:"BCU_SyncSperre",fullName:"BCU Sync-Sperre",version:"1.0.0"});'
  +     'm.hookFunction("ServerSend",100000,function BCU_SperreHook(args,next){if(!pruefen(args))return;return next(args);});'
  +     'window.__BCU_SPERRE_HOOK__=true;'
  +   '}'
  + '}catch(e){}'
  + 'if(!window.__BCU_SPERRE_HOOK__&&typeof window.ServerSend==="function"){'
  +   'var orig=window.ServerSend;'
  +   'window.ServerSend=function BCU_SperreWrap(){if(!pruefen(arguments))return;return orig.apply(this,arguments);};'
  +   'window.__BCU_SPERRE_HOOK__=true;'
  + '}'
  + '})();';

// Sperre setzen (token = JS-Ausdruck des Eigentümers, ms = Verfall). beiFehler: JS, das ausgeführt wird, wenn
// die Sperre nicht möglich ist – muss das Anlegen verhindern (return).
function _shotSperreAn(token, ms, beiFehler) {
  return _SHOT_SPERRE_INSTALL
    + 'if(!window.__BCU_SPERRE_HOOK__){' + beiFehler + '}'
    + 'window.__BCU_sperreGen=' + token + ';window.__BCU_sperreBis=Date.now()+' + ms + ';';
}

// Sperre lösen – erst aufrufen, NACHDEM das Aussehen wiederhergestellt ist. Danach ggf. der eine frische Sync.
function _shotSperreAus(token) {
  return '(function(){try{'
    + 'if(window.__BCU_sperreGen!==' + token + ')return;'          // ein neuerer Lauf hat die Sperre übernommen
    + 'window.__BCU_sperreBis=0;'
    + 'var acc=window.__BCU_sperreAcc,raum=window.__BCU_sperreRaum;'
    + 'window.__BCU_sperreAcc=false;window.__BCU_sperreRaum=false;'
    + 'try{if(typeof ServerAccountUpdate!=="undefined"&&ServerAccountUpdate.Queue&&typeof ServerAccountUpdate.Queue.has==="function"'
    +   '&&ServerAccountUpdate.Queue.has("Appearance"))acc=true;}catch(e){}'
    + 'if(acc&&typeof ServerPlayerAppearanceSync==="function")ServerPlayerAppearanceSync();'
    + 'if(raum&&typeof ChatRoomCharacterUpdate==="function"&&typeof ServerPlayerIsInChatRoom==="function"&&ServerPlayerIsInChatRoom())ChatRoomCharacterUpdate(Player);'
    + '}catch(e){}})();';
}

// Ende eines Durchlaufs: die Pose von vor dem Durchlauf zurück (lokal, ohne Server)
const _SHOT_POSE_ZURUECK = '(function(){try{'
  + 'var o=window.__BCU_poseOrig;if(!o)return;window.__BCU_poseOrig=null;'
  + 'if(o.m)Player.ActivePoseMapping=o.m;else if(o.a)Player.ActivePose=o.a;'
  + 'if(typeof CharacterRefresh==="function")CharacterRefresh(Player,false,false);'
  + '}catch(_e){}})();';

// Das Anlegen selbst: Items lösen beim Anlegen Gesichtsausdrücke aus (InventoryExpressionTriggerApply →
// der Ausdruck geht für den Spieler jedes Mal an den ganzen Raum) – das sind die "Emotes" während der
// Aufnahme. Für die Dauer des (synchronen) Anlegens abgeschaltet und im finally
// zurückgesetzt, auch bei Fehler oder return. Danach fliegt jedes Emoticon (AFK, Schlafen …) aus dem
// Bild, auch eines, das ein gescanntes Outfit mitbringt. Alles nur lokal; die Ausgangslage kommt per
// Restore zurück.
function _shotApplyUmhuellen(applyPart) {
  return 'var __bckIet=window.InventoryExpressionTriggerApply;'
    + 'try{if(__bckIet)window.InventoryExpressionTriggerApply=function(){};'
    + applyPart
    + '}finally{if(__bckIet)window.InventoryExpressionTriggerApply=__bckIet;}'
    + 'var __rm=0;for(var __e=Player.Appearance.length-1;__e>=0;__e--){var __i=Player.Appearance[__e];'
    + 'if(__i&&__i.Asset&&__i.Asset.Group&&__i.Asset.Group.Name==="Emoticon"){Player.Appearance.splice(__e,1);__rm++;}}'
    // nur wenn wirklich etwas entfernt wurde, einmal lokal neu zeichnen (sonst enthielte der erste
    // Vergleichswert des Prüflaufs das Emoticon und der Lauf bräuchte eine Runde mehr)
    + 'if(__rm){try{CharacterRefresh(Player,false,false);}catch(_e){}}';
}

// ── Profil-Screenshot via Player.Canvas ─────────────────────
// Ein einziger EXEC (wie captureOsScreenshot):
//   Restore → Server-Sync deaktivieren → Apply → Snapshot → Render-Loop → Verify → Capture → Restore
// Kein Zeitfenster für fremde EXECs, kein Server-Update während des Screenshots.
// outfitCode  = LZString-Bundle (LSCG-Profil) oder null
// rawApplyCode = roher JS-Code (normales Profil) oder null
// Genau einer der beiden kann gesetzt sein. Wenn beide null: nur Capture (kein Apply).
function captureProfileViaCanvas(name, outfitCode, rawApplyCode) {
  // Zwischen loadProfile und diesem Aufruf (20 ms) kann pausiert worden sein → Profil zurück in die Queue
  if (!_connected || _slideshowPaused) {
    if (_slideshowRunning && !_slideshowQueue.includes(name)) _slideshowQueue.unshift(name);
    return;
  }
  const reqId = 'ps_' + Date.now() + '_' + String(name).replace(/[^a-zA-Z0-9]/g, '').slice(0, 16);
  const J_reqId = JSON.stringify(reqId);

  console.log('[BCU] captureProfileViaCanvas:', name, 'hasCode:', !!outfitCode, 'hasRaw:', !!rawApplyCode, 'reqId:', reqId);

  // Popup-seitig: _buildApplyCode ausführen (wirft wenn outfitCode ungültig)
  let applyCode = '';
  if (outfitCode) {
    try {
      applyCode = _buildApplyCode(outfitCode, 'bild');
    } catch (buildErr) {
      console.error('[BCU] captureProfileViaCanvas _buildApplyCode Fehler:', buildErr.message);
      showStatus('❌ Profil-Code-Fehler: ' + buildErr.message, 'error');
      _runNextSlideshow();
      return;
    }
  }

  // Timeout-Fallback: pausieren + Profil wiederholen (nie überspringen)
  const timeoutId = setTimeout(function() {
    if (_pendingProfileCapture[reqId] !== undefined) {
      console.warn('[BCU] captureProfileViaCanvas timeout:', name, reqId);
      delete _pendingProfileCapture[reqId];
      if (!_slideshowRunning) return;
      // Profil immer zurück in Queue – wird wiederholt (nie überspringen)
      if (!_slideshowQueue.includes(name)) _slideshowQueue.unshift(name);
      // Pausieren; der Spiel-Server-Wächter setzt fort, sobald BC stabil erreichbar ist
      const why = _gameWaitReason(false);
      _dcPauseJob('slideshow', why || ('Timeout – "' + name + '" wird wiederholt'));
    }
  }, 12000 + SHOT_RUHE_MAX_MS);   // die Ruhe-Wartezeit vor dem Bild (_shotMitRuhe) zählt nicht zur Antwortzeit

  _pendingProfileCapture[reqId] = { name, timeoutId, t0: Date.now() };

  // rawApplyCode bereinigen: Sync-Aufrufe am Ende des generierten Codes entfernen.
  // Der generierte Code endet typischerweise mit:
  //   CharacterRefresh(TARGET,false,false);
  //   setTimeout(()=>{ ServerPlayerAppearanceSync(); ChatRoomCharacterUpdate(TARGET); ... },1200);
  // Diese Zeilen würden Server-Updates auslösen – für den Screenshot nicht erwünscht.
  if (rawApplyCode) {
    // Sync-Aufrufe + redundante CharacterRefresh/setTimeout-Blöcke entfernen.
    // CharacterRefresh rufen wir selbst nach der IIFE auf.
    rawApplyCode = rawApplyCode.split('\n').filter(function(line) {
      const t = line.trim();
      return !t.includes('ServerPlayerAppearanceSync') &&
             !t.includes('ChatRoomCharacterUpdate') &&
             !t.startsWith('CharacterRefresh(') &&
             !(t.startsWith('setTimeout(') && t.includes('1200'));
    }).join('\n');
    rawApplyCode = _screenshotCodeOhnePush(rawApplyCode);
  }

  // ── Identisch zu captureOsScreenshot – bewiesenermaßen funktionierend ──
  // applyPart: LZString-Bundle, raw JS-Code, oder nur Refresh
  const _restoreCode = ''
    + 'Player.Appearance.splice(0,Player.Appearance.length);'
    + 'origApp.forEach(function(i){Player.Appearance.push(i);});'
    + 'CharacterRefresh(Player,false,false);'
    + 'if(!window.__BCU_slideshowOrig){' + _SHOT_POSE_ZURUECK + '}'
    + _shotSperreAus('myGen');   // erst jetzt, wo das Aussehen wieder stimmt
  const _applyErrCode = _restoreCode
    + 'window.__BCK_popupRef.postMessage({app:"BCKonfigurator",type:"CANVAS_PREVIEW_DATA",reqId:' + J_reqId + ',err:"APPLY_FAIL:"+applyErr.message},"' + TOOL_ORIGIN + '");'
    + 'return;';

  let applyPart;
  if (outfitCode) {
    applyPart = 'try{' + applyCode + '}catch(applyErr){' + _applyErrCode + '}';
  } else if (rawApplyCode) {
    applyPart = 'try{'
      + '(function(){\n' + rawApplyCode + '\n})();'
      + 'CharacterRefresh(Player,false,false);'
      + '}catch(applyErr){' + _applyErrCode + '}';
  } else {
    applyPart = 'try{CharacterRefresh(Player,false,false);}catch(_e){}';
  }

  const code = '(function(){'
    + 'window.__BCU_captureGen=(window.__BCU_captureGen||0)+1;'
    + 'var myGen=window.__BCU_captureGen;'
    // Sync-Sperre VOR jeder Änderung am Aussehen; gelöst erst nach dem Wiederherstellen (_restore)
    + _shotSperreAn('myGen', _SHOT_SPERRE_MS,
      'window.__BCK_popupRef.postMessage({app:"BCKonfigurator",type:"CANVAS_PREVIEW_DATA",reqId:' + J_reqId
      + ',err:"SPERRE_FAIL: Sync-Sperre nicht möglich"},"' + TOOL_ORIGIN + '");return;')
    + 'var _t0=performance.now();'  // Zeitmessung: Anlegen / Zeichnen / Bild (geht mit der Antwort zurück)
    // AFK-Uhr zurück, Pose auf stehend (siehe _SHOT_VORBEREITEN). Ohne Outfit (nur das aktuelle
    // Aussehen aufnehmen) bleibt die Pose, wie sie ist.
    + ((outfitCode || rawApplyCode) ? _SHOT_VORBEREITEN : '(function(){' + _SHOT_AFK + '})();')
    // origApp IMMER aus __BCU_slideshowOrig – wird einmal bei Slideshow-Start gespeichert.
    // Nie aus Player.Appearance.slice() – sonst cascading-Fehler wenn ein Restore schiefläuft.
    + 'var origApp=(window.__BCU_slideshowOrig||Player.Appearance).slice();'
    + _shotApplyUmhuellen(applyPart)
    + 'var _tA=performance.now()-_t0;'
    // Erster Vergleichswert = das Bild direkt nach dem Anlegen (das hat schon gezeichnet). Der Prüflauf
    // zeichnet dann EINMAL neu; ist das Ergebnis gleich, ist das Bild fertig. Früher: Vergleichswert null,
    // darum immer mindestens zwei Prüfläufe mit je zwei Mal Neuzeichnen.
    + 'var _prevHash=_canvasHash(Player.Canvas),_checksDone=0,_maxChecks=3;'
    // _restore: NUR lokaler Restore, KEIN Server-Update.
    // Server-Sync passiert einmalig beim Slideshow-Stop (_stopProfileSlideshow).
    // Einzelaufnahme (kein Durchlauf): auch die Pose von vorher zurück; im Durchlauf erst am Ende.
    + 'function _restore(){'
    + '  Player.Appearance.splice(0,Player.Appearance.length);'
    + '  origApp.forEach(function(i){Player.Appearance.push(i);});'
    + '  CharacterRefresh(Player,false,false);'
    + '  if(!window.__BCU_slideshowOrig){' + _SHOT_POSE_ZURUECK + '}'
    + '  ' + _shotSperreAus('myGen')   // erst jetzt, wo das Aussehen wieder stimmt – ggf. mit einem frischen Sync
    + '}'
    + 'function _canvasHash(canvas){'
    + '  try{'
    + '    var ctx=canvas.getContext("2d");'
    + '    var d=ctx.getImageData(0,0,canvas.width,canvas.height).data;'
    + '    var r=0,len=d.length/4,step=Math.max(1,Math.floor(len/200));'
    + '    for(var i=0;i<len;i+=step){var ix=i*4;r=((r*31)|0)+d[ix]+d[ix+1]+d[ix+2];}'
    + '    return r;'
    + '  }catch(_e){return -1;}'
    + '}'
    + 'function _sendCapture(){'
    + '  var _tC0=performance.now();'
    + '  try{'
    + '    var src=Player.Canvas;'
    + '    if(!src||!src.width)throw new Error("Canvas leer");'
    + '    var oc=document.createElement("canvas");oc.width=src.width;oc.height=src.height;'
    + '    oc.getContext("2d").drawImage(src,0,0);'
    + '    var id=oc.getContext("2d").getImageData(0,0,oc.width,oc.height);'
    + '    var px=id.data,W=oc.width,H=oc.height;'
    + '    var x0=W,x1=0,y0=H,y1=0;'
    + '    for(var r=0;r<H;r++){for(var c=0;c<W;c++){'
    + '      var ii=(r*W+c)*4;'
    + '      if(px[ii]>5||px[ii+1]>5||px[ii+2]>5){if(c<x0)x0=c;if(c>x1)x1=c;if(r<y0)y0=r;if(r>y1)y1=r;}'
    + '    }}'
    + '    if(x1<x0){x0=0;y0=0;x1=W-1;y1=H-1;}'
    + '    var pad=20;'
    + '    x0=Math.max(0,x0-pad);y0=Math.max(0,y0-pad);'
    + '    x1=Math.min(W-1,x1+pad);y1=Math.min(H-1,y1+pad);'
    + '    var cw=x1-x0+1,ch=y1-y0+1;'
    + '    var cc=document.createElement("canvas");cc.width=cw;cc.height=ch;'
    + '    var ctx2=cc.getContext("2d");'
    + '    ctx2.fillStyle="#000";ctx2.fillRect(0,0,cw,ch);'
    + '    ctx2.drawImage(oc,x0,y0,cw,ch,0,0,cw,ch);'
    + '    var _dat=cc.toDataURL("image/jpeg",0.88);'
    + '    window.__BCK_popupRef.postMessage({app:"BCKonfigurator",type:"CANVAS_PREVIEW_DATA",reqId:' + J_reqId + ',data:_dat,'
    + 't:{a:Math.round(_tA),r:Math.round(_tC0-_t0-_tA),c:Math.round(performance.now()-_tC0)},diag:_diag()},"' + TOOL_ORIGIN + '");'
    + '  }catch(e){'
    + '    window.__BCK_popupRef.postMessage({app:"BCKonfigurator",type:"CANVAS_PREVIEW_DATA",reqId:' + J_reqId + ',err:e.message},"' + TOOL_ORIGIN + '");'
    + '  }finally{'
    + '    _restore();'
    + '  }'
    + '}'
    // Prüflauf: EINMAL neu zeichnen (CharacterRefresh ruft CharacterLoadCanvas selbst auf – der frühere
    // zweite Aufruf direkt dahinter zeichnete jedes Mal doppelt), Bild mit dem letzten vergleichen.
    // Gleich → fertig. Anders → es wurden noch Bilder nachgeladen, nochmal (höchstens _maxChecks).
    // Vorher und nachher: warten, solange BC noch Bilder lädt (siehe _SHOT_BILDER).
    + _SHOT_BILDER
    + _shotDiagCode(_bundleGruppen(outfitCode))
    + 'function _renderCheck(){'
    + '  if(_bilderWarten()){setTimeout(_renderCheck,50);return;}'
    + '  CharacterRefresh(Player,false,false);'
    + '  if(_bilderWarten()){setTimeout(_renderCheck,50);return;}'
    + '  var h=_canvasHash(Player.Canvas);'
    + '  if(h===_prevHash||_checksDone>=_maxChecks){'
    + '    _sendCapture();'
    + '  }else{'
    + '    _prevHash=h;_checksDone++;'
    + '    setTimeout(_renderCheck,60);'
    + '  }'
    + '}'
    + 'setTimeout(_renderCheck,40);'
    + '})();';

  console.log('[BCU] captureProfileViaCanvas: EXEC len:', code.length);
  bcSend({ type: 'EXEC', code: _shotMitRuhe(code) }, true);
}

// ── Screenshot-Debug: Aufruf aus Popup-Konsole ────────
// Verwendung: debugOsScreenshot('102866', 0)
//   mk    = Member-Nummer als String
//   vIdx  = Versions-Index (0 = älteste, length-1 = neueste)
// Sicherer Debug: kein Apply, kein Game-Eingriff – nur Code analysieren
// Aufruf aus Popup-Konsole: debugOsOutfit('102866', 0)
window.debugOsOutfit = function(mk, vIdx) {
  mk = String(mk);
  vIdx = vIdx ?? 0;
  const v = LSCG_DB[mk]?.versions?.[vIdx];
  if (!v?.code) { console.error('[BCU] Kein Code für', mk, 'v', vIdx); return; }
  const outfitCode = v.code;
  const reqId = 'dbg_' + Date.now();
  console.log('[BCU] Analyse für #' + mk + ' v' + (vIdx+1) + ' – kein Spiel-Eingriff');

  // Handler für Analyse-Ergebnis
  const handler = function(ev) {
    // app/Typ/Absender prüft die Bridge-Shell (bridge.js); hier nur die reqId-Korrelation
    if (!ev.data || ev.data.reqId !== reqId) return;
    offBridgeMessage('OUTFIT_DEBUG_RESULT', handler);

    const r = ev.data;
    console.group('%c[BCU] Outfit-Analyse #' + mk + ' v' + (vIdx+1), 'color:#6ee7b7;font-weight:bold');
    console.log('📦 Bundle: ' + r.total + ' Items  |  AssetFamily: ' + r.assetFamily);
    if (r.missing.length) {
      console.warn('❌ FEHLENDE Assets (' + r.missing.length + ') – werden nicht gerendert:');
      r.missing.forEach(function(x) { console.warn('   [' + x.group + '] "' + x.name + '"'); });
    } else {
      console.log('✅ Alle Assets vorhanden');
    }
    if (r.naked.length) {
      console.log('⚠️  Nackt-Gruppen im Bundle: ' + r.naked.join(', '));
    }
    if (r.missingNaked.length) {
      console.log('ℹ️  Nackt-Gruppen fehlen im Bundle (werden ergänzt): ' + r.missingNaked.join(', '));
    }
    console.log('👤 Player AssetFamily: ' + r.assetFamily);
    console.groupEnd();
  };
  onBridgeMessage('OUTFIT_DEBUG_RESULT', handler);

  // Reines Analyse-EXEC – ändert NICHTS am Spielstand
  const code = '(function(){'
    + 'try{'
    + '  var decoded=JSON.parse(LZString.decompressFromBase64(' + JSON.stringify(outfitCode) + '));'
    + '  var missing=[],naked=[];'
    + '  decoded.forEach(function(item){'
    + '    if(!item.Name||item.Name===""){naked.push(item.Group);return;}'
    + '    var a=AssetGet(Player.AssetFamily,item.Group,item.Name);'
    + '    if(!a)missing.push({group:item.Group,name:item.Name});'
    + '  });'
    + '  var bundleGroups=new Set(decoded.map(function(i){return i.Group;}));'
    + '  var missingNaked=Player.Appearance'
    + '    .filter(function(i){return !i.Asset.Name||i.Asset.Name==="";} )'
    + '    .map(function(i){return i.Asset.Group.Name;})'
    + '    .filter(function(g){return !bundleGroups.has(g);});'
    + '  window.__BCK_popupRef.postMessage({'
    + '    app:"BCKonfigurator",type:"OUTFIT_DEBUG_RESULT",reqId:' + JSON.stringify(reqId) + ','
    + '    total:decoded.length,missing:missing,naked:naked,'
    + '    missingNaked:missingNaked,assetFamily:Player.AssetFamily'
    + '  },"' + TOOL_ORIGIN + '");'
    + '}catch(e){'
    + '  window.__BCK_popupRef.postMessage({app:"BCKonfigurator",type:"OUTFIT_DEBUG_RESULT",'
    + '    reqId:' + JSON.stringify(reqId) + ',error:e.message},"' + TOOL_ORIGIN + '");'
    + '}'
    + '})();';

  bcSend({ type: 'EXEC', code }, true);
};

// ── Outfit-Code reparieren ────────────────────────────
// Öffnet ein Eingabefenster um den kaputten Code zu ersetzen (aus UI-Button)
function openRepairOsCode(mk, vIdx) {
  mk = String(mk);
  const v = LSCG_DB[mk]?.versions?.[vIdx];
  if (!v) { showStatus('❌ Version nicht gefunden', 'error'); return; }
  const name = LSCG_DB[mk]?.name ?? mk;
  const newCode = prompt(
    '🔧 Repair: #' + mk + ' – ' + name + ' (v' + (vIdx + 1) + ')\n\n'
    + 'Den korrekten Outfit-Code (LZString) hier einfügen:\n'
    + '(z.B. aus BC Garderobe nach Ausführen kopiert)',
    ''
  );
  if (!newCode || !newCode.trim()) return;
  repairOsOutfitCode(mk, vIdx, newCode.trim());
}

// Konsolen-Shortcut: repairOsOutfitCode('102866', 0, 'Nob...')
window.repairOsOutfitCode = function(mk, vIdx, newCode) {
  mk = String(mk);
  const entry = LSCG_DB[mk];
  if (!entry?.versions?.[vIdx]) { console.error('[BCU] Version nicht gefunden:', mk, vIdx); return; }
  if (!newCode) { console.error('[BCU] Kein Code angegeben'); return; }

  // Code ersetzen
  entry.versions[vIdx].code = newCode;
  _saveLscgDB();

  // Broken-Flag löschen
  const fp   = entry.versions[vIdx].fingerprint ?? null;
  const vKey = fp ? (mk + '|' + fp) : mk;
  delete _osBrokenCodes[vKey];

  // Altes Screenshot löschen damit er neu aufgenommen wird
  if (LSCG_SCREENSHOTS[vKey]) {
    delete LSCG_SCREENSHOTS[vKey];
    _bildKeyWeg('lscg', vKey);
    _saveLscgScreenshots();
  } else if (_hatBild('lscg', vKey)) {   // Bild war noch nicht im Speicher
    _bildKeyWeg('lscg', vKey);
    idbScreenshotDelete('lscg', vKey);
  }

  showStatus('✅ Code ersetzt – Screenshot wird aufgenommen…', 'success');
  console.log('[BCU] Code für #' + mk + ' v' + (vIdx + 1) + ' ersetzt. Screenshot wird neu aufgenommen.');

  // Screenshot direkt neu aufnehmen
  if (_connected) {
    _osCaptureQueue.unshift({ mk, vIdx });
    if (!_osCaptureRunning) _runNextOsCapture();
  }
  if (_activeTab === 'outfit-scan') renderOutfitScanTab();
};

// ── Outfit anlegen ohne Zurückwechseln (Test) ─────────
// Verwendung: testOsOutfit('102866', 0)
//   Legt das Outfit auf Player an und lässt es offen – kein Restore.
//   Danach kann man im Spiel prüfen ob Arme/Hände etc. korrekt sind.
//   Zum Zurücksetzen: normales Outfit in BC-Garderobe wählen.
window.testOsOutfit = function(mk, vIdx) {
  mk = String(mk);
  vIdx = vIdx ?? 0;
  const v = LSCG_DB[mk]?.versions?.[vIdx];
  if (!v?.code) { console.error('[BCU] Kein Code für', mk, 'v', vIdx); return; }
  const outfitCode = v.code;
  console.log('[BCU] TEST-Apply #' + mk + ' v' + (vIdx + 1) + ' – Outfit bleibt angelegt!');

  const code = '(function(){'
    + 'try{'
    + '  var decoded=JSON.parse(LZString.decompressFromBase64(' + JSON.stringify(outfitCode) + '));'
    + '  if(!Array.isArray(decoded)||!decoded.length){console.warn("[BCU] Leeres Bundle");return;}'
    // Schloss-Regeln wie beim normalen Anlegen – still (nur lokaler Test, nie bei DOGS registrieren)
    + '  ' + _lockFilterPrelude(false)
    + '  decoded.forEach(function(it){if(it&&it.Property)it.Property=__bcuLockFix(it.Group,it.Name||"",it.Property);});'
    // Nackt-Gruppen sichern (ArmsLeft, HandsLeft etc.)
    + '  var nakedItems=Player.Appearance.filter(function(i){return !i.Asset.Name||i.Asset.Name==="";});'
    + '  var bundleGroups=new Set(decoded.map(function(i){return i.Group;}));'
    // splice statt = [] → modifiziert das Array IN-PLACE, BC-interne Referenzen sehen die Änderung
    + '  Player.Appearance.splice(0,Player.Appearance.length);'
    + '  if(typeof CharacterAppearanceSetFromBundle==="function"){'
    + '    CharacterAppearanceSetFromBundle(Player,decoded,0,Player.AssetFamily);'
    + '  }else{'
    + '    decoded.forEach(function(item){'
    + '      if(!item||!item.Group)return;'
    + '      try{var _iw=InventoryWear(Player,item.Name||"",item.Group,item.Color,0,null,null,false);if(_iw&&item.Craft)_iw.Craft=JSON.parse(JSON.stringify(item.Craft));}catch(_e){}'
    + '    });'
    + '  }'
    // Property-Fix: Craft/Text (z.B. "DOLL") explizit setzen
    + '  decoded.forEach(function(bundleItem){'
    + '    if(!bundleItem||!bundleItem.Group||!bundleItem.Property)return;'
    + '    var worn=Player.Appearance.find(function(a){return a.Asset&&a.Asset.Group&&a.Asset.Group.Name===bundleItem.Group;});'
    + '    if(worn)worn.Property=JSON.parse(JSON.stringify(bundleItem.Property));'
    + '  });'
    // Nackt-Gruppen (Arme etc.) zurück einfügen falls nach Apply nicht vorhanden
    + '  var _afterGrps=new Set(Player.Appearance.map(function(a){return a.Asset&&a.Asset.Group?a.Asset.Group.Name:"";}));'
    + '  nakedItems.forEach(function(item){if(!_afterGrps.has(item.Asset.Group.Name))Player.Appearance.push(item);});'
    + '  CharacterRefresh(Player,false,false);'
    + '  CharacterLoadCanvas(Player);'
    + '  console.log("[BCU] TEST-Apply fertig. Items:",Player.Appearance.length);'
    + '  var withCraft=decoded.filter(function(i){return i.Property&&i.Property.Craft;});'
    + '  if(withCraft.length)console.log("[BCU] Craft-Items:",withCraft.map(function(i){return i.Group+"="+i.Property.Craft.Name;}));'
    + '}catch(e){'
    + '  console.error("[BCU] TEST-Apply Fehler:",e.message);'
    + '}'
    + '})();';

  bcSend({ type: 'EXEC', code }, true);
};

// ── Auto-Screenshot beim Scannen (Schieberegler im Tab „LSCG Outfits“) ─────
// Aus: „▶ Scannen“ erfasst die Outfits wie immer, legt sie aber nicht an und fotografiert sie nicht. Was du selbst anstößt
// (📸 Fehlende Bilder, 📸/🔄 an der Karte, Großansicht, Code reparieren), nimmt weiterhin auf.
const LSCG_AUTOBILD_KEY = 'BC_LscgAutoBild_v1';   // localStorage: '0' = aus, sonst an
function lscgAutoBildAn() { try { return localStorage.getItem(LSCG_AUTOBILD_KEY) !== '0'; } catch (e) { return true; } }
function lscgAutoBildUmschalten() {
  const an = !lscgAutoBildAn();
  try { localStorage.setItem(LSCG_AUTOBILD_KEY, an ? '1' : '0'); }
  catch (e) { showStatus('⚠️ Auto-Screenshot-Einstellung konnte nicht gespeichert werden: ' + e.message, 'error'); return; }
  _lscgAutoBildZeigen();
  showStatus(an ? '📸 Auto-Screenshot an: Beim Scannen werden neue Outfits fotografiert'
    : '⏹ Auto-Screenshot aus: Beim Scannen werden Outfits nur erfasst'
      + (_osCaptureRunning ? ' – die laufende Bilderserie beendest du mit „⏹ Stop“' : ''), 'info');
}
function _lscgAutoBildZeigen() {
  const schalter = document.getElementById('lscgAutoBildSchalter');
  if (!schalter) return;
  const an = lscgAutoBildAn();
  schalter.setAttribute('aria-checked', an ? 'true' : 'false');
  schalter.title = an ? 'An: Beim Scannen werden neue Outfits angelegt und fotografiert. Klicken → nur noch erfassen'
                      : 'Aus: Beim Scannen werden Outfits nur erfasst. Klicken → neue Outfits auch fotografieren';
}
try {
  if (document.readyState !== 'loading') setTimeout(_lscgAutoBildZeigen, 0); else document.addEventListener('DOMContentLoaded', _lscgAutoBildZeigen);
} catch (e) {}

// ── Gestaffeltes Aufnehmen aller fehlenden Bilder ─────
function captureAllMissingOsScreenshots() {
  if (_osCaptureRunning) { osCaptureStop(); return; }   // während einer Serie ist der Knopf der Stopp-Knopf
  if (!_connected) { showStatus('❌ Nicht verbunden mit BC', 'error'); return; }
  if (!_bildExistenzSicher('lscg')) { showStatus('⏳ Die Bilder werden noch geladen – gleich nochmal versuchen', 'info'); return; }
  // Build a queue of {mk, vIdx} pairs that have no screenshot yet
  const queue = [];
  Object.keys(LSCG_DB).forEach(function(mk) {
    const versions = LSCG_DB[mk]?.versions;
    if (!Array.isArray(versions)) return;
    versions.forEach(function(v, vIdx) {
      const fp  = v?.fingerprint ?? null;
      const key = fp ? (mk + '|' + fp) : mk;
      if (!_hatBild('lscg', key)) {
        queue.push({ mk, vIdx });
      }
    });
  });
  if (!queue.length) { showStatus('✅ Alle Versionen haben bereits ein Bild', 'success'); return; }
  _osCaptureQueue = queue;
  showStatus('📸 ' + queue.length + ' Bilder werden aufgenommen…', 'info');
  if (!_osCaptureRunning) _runNextOsCapture();
}

// Stopp der Serie: die Warteschlange wird geleert, eine gerade laufende Aufnahme wird ignoriert (ihr Ergebnis wird nicht gespeichert, das
// Spiel stellt dein Aussehen von selbst zurück), und der Ablauf-Abschluss schickt Pose und Aussehen zurück. Gespeicherte Bilder bleiben.
function osCaptureStop() {
  if (!_osCaptureRunning && !_osCaptureQueue.length) return;
  const rest = _osCaptureQueue.length;
  _osCaptureQueue = [];
  for (const k of Object.keys(_pendingOsCapture)) delete _pendingOsCapture[k];
  for (const k of Object.keys(_shotVersuche)) if (k.startsWith('lscg:')) delete _shotVersuche[k];
  _osCapturePaused = false;
  _runNextOsCapture();            // leere Warteschlange: beendet den Lauf (und synchronisiert, falls nötig)
  _osCaptureRunning = false;
  _updateOsCaptureBtn();
  showStatus('⏹ Bilderserie gestoppt' + (rest ? ' – ' + rest + ' Bilder nicht aufgenommen' : ''), 'info');
}

// Der Knopf "Fehlende Bilder" zeigt während der Serie Stop und die Zahl der noch offenen Bilder
function _updateOsCaptureBtn() {
  const btn = document.getElementById('osCaptureAllBtn');
  if (btn) btn.textContent = _osCaptureRunning ? '⏹ Stop (' + _osCaptureQueue.length + ' übrig)' : '📸 Fehlende Bilder';
}

function _runNextOsCapture() {
  // Pausiert (DC): Queue bleibt stehen, _osCaptureRunning bleibt true → neue
  // Einträge landen nur in der Queue; der Wächter stößt die Serie wieder an.
  if (_osCapturePaused) return;
  _updateOsCaptureBtn();
  if (!_osCaptureQueue.length) {
    _osCaptureRunning = false;
    _updateOsCaptureBtn();
    if (_osCaptureNeedSync) {
      _osCaptureNeedSync = false;
      // Alle Captures fertig → Player-Canvas neu laden + Server-Sync
      bcSend({
        type: 'EXEC',
        // Pose von vor der Serie zurück (die Bilder wurden alle stehend aufgenommen)
        code: _SHOT_POSE_ZURUECK + '(function(){'
          + 'try{'
          + '  CharacterLoadCanvas(Player);'
          + '  if(typeof ServerPlayerAppearanceSync==="function"){ServerPlayerAppearanceSync();}'
          + '  else if(typeof ServerSend==="function"){ServerSend("AccountUpdate",{Appearance:Player.Appearance});}'
          + '}catch(e){console.warn("[BCU] Appearance-Sync fehlgeschlagen:",e.message);}'
          + '})();'
      }, true);
      showStatus('✅ Alle Bilder fertig · Outfit synchronisiert', 'success');
    }
    return;
  }
  if (!_osCaptureRunning) _dcJobStart('osCapture');
  _osCaptureRunning = true;
  if (_dcHalt('osCapture')) return;
  const item = _osCaptureQueue.shift();
  _updateOsCaptureBtn();
  setTimeout(function() {
    if (_osCapturePaused) { _osCaptureQueue.unshift(item); return; }
    captureOsScreenshot(item.mk, item.vIdx);
  }, 50);
}

// DC-Pause: laufende Aufnahme verwerfen (spätes Ergebnis wird ignoriert) und
// wieder vorne einreihen – das Bild wird nach der Rückkehr neu aufgenommen.
function _osCapturePause() {
  _osCapturePaused = true;
  Object.keys(_pendingOsCapture).forEach(k => {
    const e = _pendingOsCapture[k];
    delete _pendingOsCapture[k];
    if (e && typeof e.vIdx === 'number'
        && !_osCaptureQueue.some(i => i.mk === e.mk && i.vIdx === e.vIdx)) {
      _osCaptureQueue.unshift({ mk: e.mk, vIdx: e.vIdx });
    }
  });
}

function _osCaptureResume() {
  _osCapturePaused = false;
  _runNextOsCapture();
}

_dcRegisterJob('osCapture', {
  label: 'LSCG-Bilderserie',
  active: () => _osCaptureRunning,
  pause: _osCapturePause,
  resume: _osCaptureResume,
});

// ── Styled Tab für LSCG-Eintrag öffnen ───────────────
function openOsCanvasTab(mk) {
  const img = _getLscgScreenshot(mk);
  const entry = LSCG_DB[mk];
  const name = entry ? (entry.nickname ? (entry.name + ' „' + entry.nickname + '"') : entry.name) : mk;
  if (!img) {
    // Kein Bild vorhanden → erst aufnehmen, dann Tab öffnen über Queue-Ergebnis
    // Wir merken uns dass nach Capture ein Tab geöffnet werden soll
    _pendingOsTab = mk;
    captureOsScreenshot(mk);
    showStatus('📸 Kein Bild vorhanden – wird aufgenommen…', 'info');
    return;
  }
  _openOsTab(mk, img, name, entry);
}

let _pendingOsTab = null;

function _openOsTab(mk, img, name, entry) {
  const itemCount = entry?.versions?.[entry.versions.length - 1] ? '–' : '–';
  const tab = window.open('', '_blank');
  if (!tab) { showStatus('❌ Popup blockiert', 'error'); return; }
  tab.document.write(`<!DOCTYPE html>
<html lang="de"><head><meta charset="UTF-8"><title>#${mk} – ${escHtml(name)}</title>
<link href="https://fonts.googleapis.com/css2?family=Inter+Tight:wght@400;600;700;800&family=JetBrains+Mono:wght@400;500&display=swap" rel="stylesheet">
<style>
:root{--bg:#0d0d0f;--bg2:#141418;--bg3:#1a1a20;--border2:rgba(255,255,255,0.12);
--accent:oklch(72% 0.13 58);--accent-text:oklch(82% 0.1 62);
--accent-soft:oklch(72% 0.13 58 / 0.14);--accent-line:oklch(72% 0.13 58 / 0.35);
--text:#f4f2ee;--text3:#6d6b66;--green:#34d399;--gd:rgba(6,78,59,0.6);
--shadow-lg:0 16px 48px rgba(0,0,0,0.5),0 4px 12px rgba(0,0,0,0.35);--r-xl:22px;
--font-ui:'Inter Tight',system-ui,sans-serif;--font-mono:'JetBrains Mono',monospace;}
*,*::before,*::after{box-sizing:border-box;margin:0;padding:0}
html,body{min-height:100vh;background:var(--bg);color:var(--text);font-family:var(--font-ui);font-size:13.5px}
body{display:flex;align-items:flex-start;justify-content:center;padding:32px 16px}
.card{background:var(--bg2);border:1px solid var(--border2);border-radius:var(--r-xl);box-shadow:var(--shadow-lg);overflow:hidden;width:340px}
.card-header{padding:16px 18px 12px;border-bottom:1px solid rgba(255,255,255,0.06);display:flex;align-items:center;gap:10px}
.dot{width:8px;height:8px;border-radius:50%;background:var(--green);box-shadow:0 0 6px var(--green);flex-shrink:0}
.card-title{font-size:1rem;font-weight:800;color:var(--accent-text)}
.card-sub{font-size:.75rem;color:var(--text3);font-family:var(--font-mono);margin-top:1px}
.img-wrap{background:var(--bg3);border-bottom:1px solid rgba(255,255,255,0.06);overflow:hidden}
.img-wrap img{width:100%;display:block}
.card-footer{padding:12px 18px;display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}
.badge{display:inline-flex;align-items:center;gap:5px;padding:3px 9px;border-radius:9999px;font-size:.75rem;font-weight:600;font-family:var(--font-mono);background:var(--accent-soft);color:var(--accent-text);border:1px solid var(--accent-line)}
.badge-green{background:var(--gd);color:var(--green);border-color:rgba(52,211,153,0.25)}
.meta{font-size:.75rem;color:var(--text3);font-family:var(--font-mono)}
</style></head><body>
<div class="card">
  <div class="card-header"><div class="dot"></div>
    <div><div class="card-title">${escHtml(entry?.name ?? mk)}</div>
    <div class="card-sub">#${mk}${entry?.nickname ? ' · ' + escHtml(entry.nickname) : ''}</div></div>
  </div>
  <div class="img-wrap"><img src="${img}" alt="${escHtml(name)}"></div>
  <div class="card-footer">
    <span class="badge badge-green">✅ LSCG Outfit</span>
    <span class="badge">${(entry?.versions?.length ?? 0)} Versionen</span>
  </div>
</div></body></html>`);
  tab.document.close();
}

const LSCG_IDB_KEY      = 'BC_LSCG_OUTFITS_v3';
const LSCG_LS_KEY       = 'BC_LSCG_OUTFITS_LS_v3';   // localStorage-Backup (Fallback wenn IDB geleert wird)
const LSCG_IGNORE_KEY   = 'BC_LSCG_IGNORE_v1';
const LSCG_FAV_KEY      = 'BC_LSCG_FAVS_v1';
const LSCG_OUTFIT_FAV_KEY = 'BC_LSCG_OUTFIT_FAVS_v1'; // einzelne Outfits (Versionen) als Favorit, Schlüssel siehe _osOutfitFavKey
const LSCG_SLOTS_KEY   = 'BC_LSCG_SLOTS_v1';         // Persistierte LSCG-Outfit-Slots (key → code)
// Angehoben von 30: nach der Wiederherstellung aus den Screenshot-Schluesseln
// haben einzelne Spieler weit mehr Versionen. Mit 30 haette der naechste Scan
// eines solchen Spielers alles ausser den letzten 30 verworfen.
const LSCG_MAX_VERSIONS = 1500;
let LSCG_DB = {};
// Lade-Sperre: Bis der gespeicherte Bestand aus IDB gelesen und in LSCG_DB
// zusammengefuehrt ist, darf _saveLscgDB() NICHT schreiben. Sonst ueberschreibt
// z. B. der Auto-Scan beim Verbinden (_handleOutfitScanData → _saveLscgDB) den
// gespeicherten Bestand mit dem fast leeren RAM-Stand – und das Laden liest
// danach genau diesen Stand. So gingen alle LSCG-Outfits verloren.
let _lscgLoaded = false;
let _lscgSavePending = false;
// Synchrones localStorage-Preload entfernt: JSON.parse eines großen LSCG_DB blockiert den UI-Thread.
// IDB lädt async in der IIFE unten (<50ms) – kein spürbarer Unterschied für den Nutzer.
const _osOpenSet  = new Set();
let _osFavs       = new Set();   // member keys die favorisiert sind (ganze Zeile eines Spielers)
let _osOutfitFavs = new Set();   // einzelne Outfits (Version) als Favorit: mk|fingerprint
let _osFavFilter  = false;       // true = nur einzeln favorisierte Outfits zeigen
let _osSearchQuery = '';          // aktueller Suchbegriff
let _lscgFpMap   = {};            // fingerprint → [slotName,...] – RAM-only, wird aus _lscgSlots rebuilt
let _lscgSlots   = {};            // slotName → code – PERSISTIERT in IDB

// Ignorierte Gruppen: Prefixe + exakte Namen
let _ignorePrefix = [];
let _ignoreExact  = new Set(['Blush','Emoticon','Fluids','Mouth','Eyes','Eyes2','Eyebrows','Eyebrows2','Pronouns']);

function _shouldIgnoreGroup(g) {
  if (_ignoreExact.has(g)) return true;
  return _ignorePrefix.some(function(p){ return g.startsWith(p); });
}

function _computeFilteredFp(code) {
  if (!code) return '';
  try {
    const items = JSON.parse(LZString.decompressFromBase64(code));
    return items
      .filter(function(i){ return i.Group && !_shouldIgnoreGroup(i.Group); })
      .sort(function(a,b){ return a.Group.localeCompare(b.Group); })
      .map(function(i){ return i.Group + '\x1f' + i.Name + '\x1f' + JSON.stringify(i.Color ?? ''); })
      .join('\x1e');
  } catch(e) { return ''; }
}

async function _loadIgnoreSettings() {
  const saved = await idbGet(LSCG_IGNORE_KEY);
  if (saved) {
    _ignorePrefix = saved.prefix ?? ['Item'];
    _ignoreExact  = new Set(saved.exact ?? ['Emoticon', 'Fluids']);
  }
}

async function _saveIgnoreSettings() {
  await idbSet(LSCG_IGNORE_KEY, { prefix: _ignorePrefix, exact: [..._ignoreExact] });
}

function getIgnoreText() {
  return [..._ignoreExact, ..._ignorePrefix.map(function(p){ return p + '*'; })].join(', ');
}

function setIgnoreText(text) {
  const parts = text.split(/[\n,]+/).map(function(s){ return s.trim(); }).filter(Boolean);
  _ignorePrefix = parts.filter(function(s){ return s.endsWith('*'); }).map(function(s){ return s.slice(0,-1); });
  _ignoreExact  = new Set(parts.filter(function(s){ return !s.endsWith('*'); }));
  _saveIgnoreSettings();
  // Fingerprints in DB neu berechnen
  for (const mk of Object.keys(LSCG_DB)) {
    for (const v of (LSCG_DB[mk].versions ?? [])) {
      if (v.code) v.fingerprint = _computeFilteredFp(v.code);
    }
    // Duplikate innerhalb eines Chars entfernen (gleichem Fingerprint behalten nur neueste)
    _dedupeVersions(LSCG_DB[mk]);
  }
  _saveLscgDB();
  if (_activeTab === 'outfit-scan') renderOutfitScanTab();
  showStatus('✅ Gruppen-Filter gespeichert & DB aktualisiert', 'success');
}

function _dedupeVersions(entry) {
  const seen = new Set();
  entry.versions = entry.versions.filter(function(v) {
    // v.fingerprint='' (leerer String) wird von ?? nicht abgefangen → separat prüfen
    const fp = (v.fingerprint != null && v.fingerprint !== '')
      ? v.fingerprint
      : ('__no_fp_' + (v.ts ?? Math.random()));
    if (seen.has(fp)) return false;
    seen.add(fp);
    return true;
  });
}

function toggleIgnorePanel() {
  const panel = document.getElementById('osIgnorePanel');
  if (!panel) return;
  const open = panel.style.display === 'flex';
  panel.style.display = open ? 'none' : 'flex';
  if (!open) document.getElementById('osIgnoreInput').value = getIgnoreText();
}

// ── Favoriten ────────────────────────────────────────────────
// Stern in der Spielerzeile: ganze Zeile eines Spielers (rutscht nach oben). Der Stern auf einer Karte
// (toggleOsOutfitFav) betrifft nur dieses eine Outfit.
function toggleOsFav(mk) {
  if (_osFavs.has(mk)) _osFavs.delete(mk); else _osFavs.add(mk);
  idbSet(LSCG_FAV_KEY, [..._osFavs]);
  renderOutfitScanTab();
}

// Schlüssel einer einzelnen Version: Fingerabdruck (bleibt stabil, auch wenn davor Versionen gelöscht werden)
function _osOutfitFavKey(mk, v, idx) {
  if (v && v.fingerprint) return mk + '|' + v.fingerprint;
  if (v && v.ts) return mk + '|ts' + v.ts;
  return mk + '#' + idx;
}

// Nur dieses eine Outfit als Favorit setzen/entfernen. Nur diese Karte ändert sich (kein Neuzeichnen aller
// Bilder); im Favoriten-Filter verschwindet sie beim Entfernen.
function toggleOsOutfitFav(mk, idx) {
  const v = LSCG_DB[mk]?.versions?.[idx];
  if (!v) return;
  const key = _osOutfitFavKey(mk, v, idx);
  if (_osOutfitFavs.has(key)) _osOutfitFavs.delete(key); else _osOutfitFavs.add(key);
  idbSet(LSCG_OUTFIT_FAV_KEY, [..._osOutfitFavs]);
  if (!_osFavKarteAktualisieren(mk, idx, _osOutfitFavs.has(key))) renderOutfitScanTab();
}

function _osFavKarteAktualisieren(mk, idx, isFav) {
  const body = document.getElementById('outfitScanBody');
  const block = document.getElementById('osm_' + mk);
  if (!body || !block) return false;
  const karte = block.querySelector('.os-card[data-vidx="' + idx + '"]');
  if (!karte) return false;
  if (_osFavFilter && !isFav) {
    karte.remove();
    if (!block.querySelector('.os-card')) block.remove();
    else { const z = block.querySelector('.os-member-vcnt'); if (z) z.textContent = _osVcntText(mk); }
    return !!body.querySelector('.os-member-block');   // letzter Spieler weg → Leermeldung per Komplett-Rendern (leere Lazy-Streifen haben noch keine Karten, zählen aber)
  }
  const stern = karte.querySelector('.os-card-fav');
  if (stern) { stern.classList.toggle('on', isFav); stern.textContent = isFav ? '⭐' : '☆'; }
  const knopf = karte.querySelector('.os-card-favbtn');
  if (knopf) { knopf.classList.toggle('fav-on', isFav); knopf.textContent = isFav ? '⭐' : '☆'; }
  return true;
}

// Die gemeinsamen Filter (wie in Outfit & Profile und MBS Wheel): genau einer ist aktiv.
// 'fav' nutzt _osFavFilter, 'new' | 'withshot' | 'noshot' nutzen _osBildFilter, 'all' ist keins von beiden.
let _osBildFilter = '';
function _osFilterWert() { return _osFavFilter ? 'fav' : (_osBildFilter || 'all'); }
function _osFilterKnoepfeSync() {
  const aktiv = _osFilterWert();
  for (const f of ['all', 'fav', 'new', 'withshot', 'noshot']) document.getElementById('osFilter_' + f)?.classList.toggle('on', aktiv === f);
}
// Nur den Zustand setzen (Start-Filter), ohne zu zeichnen
function _osFilterSetzen(f) {
  _osFavFilter = f === 'fav';
  _osBildFilter = (f === 'new' || f === 'withshot' || f === 'noshot') ? f : '';
  _osFilterKnoepfeSync();
}
function osSetFilter(f) {
  _osFilterSetzen(f);
  renderOutfitScanTab();
}
function osToggleFavFilter() { osSetFilter(_osFavFilter ? 'all' : 'fav'); }

// Sortierung der Spielerliste: 'name' oder 'ts' (Spieler mit dem neuesten Outfit zuerst); Spieler-Sterne stehen immer oben
let _osSort = 'name';
try { if (localStorage.getItem('BC_LSCG_SORT_v1') === 'ts') _osSort = 'ts'; } catch (e) {}
function osToggleSort() {
  _osSort = _osSort === 'name' ? 'ts' : 'name';
  try { localStorage.setItem('BC_LSCG_SORT_v1', _osSort); } catch (e) {}
  renderOutfitScanTab();
}
function _osNeuesterTs(mk) { return (LSCG_DB[mk]?.versions || []).reduce((m, v) => Math.max(m, (v && v.ts) || 0), 0); }

// Anzahl-Anzeige der Spielerzeile: mit Filter "Treffer/alle"
function _osVcntText(mk) {
  const versions = LSCG_DB[mk]?.versions || [];
  return _osVersionenGefiltert()
    ? versions.filter(function(v, i) { return _osVersionPasst(v, mk, i); }).length + '/' + versions.length + 'x'
    : versions.length + 'x';
}

// ── Suche ────────────────────────────────────────────────────
let _osSearchTimer = null;
function osSearch(q) {
  _osSearchQuery = q.trim().toLowerCase();
  // PERF: wie mbsWheelSearch – nicht bei jedem Tastendruck die ganze Liste neu zeichnen
  clearTimeout(_osSearchTimer);
  _osSearchTimer = setTimeout(function() { if (_activeTab === 'outfit-scan') renderOutfitScanTab(); }, 200);   // Tab inzwischen verlassen: nicht im Hintergrund neu aufbauen
}

// ── Schlösser aus kopierten Outfits ──────────────────────────────────────────
// Ein LSCG-/MBS-/Import-Outfit ist LZString-komprimiertes JSON: eine Liste von
// Items {Group, Name, Color, Property}. Ein Schloss steckt in der Property:
// LockedBy = Schloss-Art ("LoversPadlock" …), LockMemberNumber = wer es gesetzt hat, je
// nach Typ RemoveTimer, Password, MemberNumberListKeys … Mod-Schlösser tarnen sich
// als BC-Schloss mit Kennung: DOGS = ExclusivePadlock + Name:"DeviousPadlock",
// AFC = HighSecurityPadlock + Name:"Heart Padlock" + HeartLockId.
// Kopiert man ein Outfit, kommen die Schlösser des ursprünglichen Trägers mit.
// Beim Anlegen (nie in den gespeicherten Daten) gilt je Schloss-Art eine Regel:
//   'weg'       Schloss entfernen, Item bleibt an
//   'behalten'  1:1 übernehmen (optional: Timer ab jetzt neu setzen)
//   'setzer'    Schloss-Art bleibt, nur der Setzer wird ersetzt (Owner/Lover/AFC)
//   'meins'     High-Security-Schloss mit dir als Schlüsselhalterin (DOGS/AFC: bleibt Mod-Schloss, du Besitzerin)
//   'umwandeln' in ein Schloss deiner Wahl, mit Timer/Passwort/Kombination aus den Einstellungen
// BC-Fakten (R132: Dialog.js, Validation.js, Female3DCG.js, Lock-Skripte), auf denen das beruht:
//   • Owner-/Lover-/Family-Schlösser öffnen nur Owner/Lover/Familie der TRÄGERIN; BC löscht sie
//     beim Laden, wenn der Setzer keine gültige Beziehung ist (ValidationSanitizeLock).
//   • Exklusiv öffnet nie die Trägerin; High Security jeder aus MemberNumberListKeys;
//     Intricate der Setzer; Safeword zeigt der Trägerin ihr Passwort.
//   • Timer gibt es nur bei Timer-Schlössern (sonst löscht BC RemoveTimer), begrenzt auf MaxTimer.
//   • Passwort: 1–8 Großbuchstaben, Kombination: 4 Ziffern.
//   • An sich selbst öffnen geht nur mit freien Händen (Player.CanInteract).
// Immer unangetastet bleiben Schlösser der eigenen Owner/Lover und Schlösser,
// die man an genau diesem Item schon trägt (Ursprung/Standard-Outfit).
// Mod-Schlösser haben je Art eine eigene Regel ('mod:<id>'); ohne eigene Regel
// gilt 'mod' ("alle anderen"). Unbekannte Mod-Schlösser meldet der Spiel-Tab
// per LOCK_SEEN, sie bekommen dann eine eigene Zeile.
const LOCK_RULES_KEY     = 'BC_LOCK_RULES_v1';
const LOCK_FILTER_KEY    = 'BC_LOCK_FILTER_v1';     // alter Ein/Aus-Schalter, nur noch zur Übernahme
const LOCK_MODS_SEEN_KEY = 'BC_LOCK_MODS_SEEN_v1';  // entdeckte, unbekannte Mod-Schlösser
const LOCK_SETZER_KEY    = 'BC_LOCK_SETZER_v1';     // {modus, nummer, name}
const LOCK_SETZER_ZEILE_KEY = 'BC_LOCK_SETZER_ZEILE_v1';  // je Art mit "Neuer Setzer": eigener Setzer 'ich' | 'lover' (fehlt = Setzer von oben)
const LOCK_ZIEL_KEY      = 'BC_LOCK_ZIEL_v1';       // je Art: Umwandeln-Ziel {typ, minuten, itemWeg}
const LOCK_ZEIT_KEY      = 'BC_LOCK_ZEIT_v1';       // je Art: Timer neu (Minuten, 0 = unverändert)
const LOCK_CODE_KEY      = 'BC_LOCK_CODE_v1';       // {passwort, hinweis, kombination}

// original = wer das kopierte Schloss an dir öffnen könnte; timer = Art enthält Timer-Schlösser
const LOCK_KATEGORIEN = [
  { id: 'owner',      label: '👑 Owner',          hint: 'Owner, Owner-Timer', timer: true,
    original: 'Öffnen nur deine Owner. Hast du keine, kann es niemand öffnen – BC löscht es beim nächsten Laden.' },
  { id: 'lover',      label: '💕 Lover & Family', hint: 'Lover, Lover-Timer, Family', timer: true,
    original: 'Öffnen nur deine Lover (Family: deine D/s-Familie). Hast du keine, kann es niemand öffnen – BC löscht es beim nächsten Laden.' },
  { id: 'exklusiv',   label: '🔐 Exklusiv',       hint: 'Exclusive Padlock',
    original: 'Öffnen nur, wer es gesetzt hat – bei kopierten Outfits eine fremde Person. Die Trägerin nie.' },
  { id: 'schluessel', label: '🔑 Schlüssel',      hint: 'Metall, Intricate, High Security, Mistress, Pandora, Portal',
    original: 'Metall: jede/r mit Schlüssel · Intricate: nur der Setzer · High Security: die Schlüsselhalter (fremde Leute) · Mistress/Pandora: Club-Rollen.' },
  { id: 'timer',      label: '⏱️ Timer',          hint: 'Timer (5 Min), Mistress-Timer, Timer + Passwort', timer: true,
    original: 'Geht nach Ablauf von selbst auf. Die Zeit stammt aus dem Original-Outfit – oft längst abgelaufen (fällt sofort ab) oder sehr lang.' },
  { id: 'code',       label: '🔢 Code',           hint: 'Passwort, Kombination, Safeword',
    original: 'Öffnen nur mit Passwort/Kombination der fremden Person. Safeword: zeigt der Trägerin das Passwort.' },
  { id: 'mod',        label: '🧩 Alle anderen Mod-Schlösser', hint: 'gilt für jedes Mod-Schloss ohne eigene Regel',
    original: 'Wer öffnen darf, bestimmt der jeweilige Mod.' },
];
// Bekannte Mod-Schlösser – mehrere Namen = dasselbe Schloss unter altem/neuem Namen
const MOD_LOCK_GRUPPEN = [
  // DOGS (Devious Obligate Great Stuff) registriert ein neues Devious-Schloss mit dem
  // Auslöser der nächsten Änderung als Besitzer und legt es danach immer wieder an.
  { id: 'DeviousPadlock',     label: '😈 DOGS Devious',       namen: ['DeviousPadlock'],
    original: 'DOGS trägt als Besitzer ein, wer als Nächstes etwas an dir ändert – auch Fremde – und legt es immer wieder an.',
    meins: 'Bleibt ein DOGS-Schloss mit dir als Besitzerin (braucht DOGS mit eingeschaltetem Devious-Schloss, sonst High Security).' },
  { id: 'LewdCrest',          label: '🌸 Lewd Crest / Luzi',  namen: ['LewdCrestPadlock', '淫纹锁LuziPadlock', 'LuziPadlock'] },
  { id: 'BestFriend',         label: '👫 Best Friend',        namen: ['Best Friend Padlock', 'Best Friend Timer Padlock'] },
  // AFC (Abundantia Florum Chromatica, Liko) registriert ein unbekanntes Herzschloss bei jedem
  // CharacterRefresh mit dem SETZER (LockMemberNumber) als Besitzer und schützt es danach.
  { id: 'AFCHeart',           label: '💞 AFC Heart Padlock',  namen: ['Heart Padlock', 'HeartPadlock'],
    original: 'AFC trägt den Setzer (die fremde Person) als Besitzerin ein und legt das Schloss immer wieder an.',
    meins: 'Bleibt ein AFC-Herzschloss mit dir als Besitzerin – ACHTUNG: AFC lässt die Besitzerin alles entfernen, auch per Total Release. Soll es geschützt bleiben: „Neuer Setzer“ mit Lover oder fester Nummer.' },
  { id: 'FiveMinutesPadlock', label: '⏱️ 5 Minuten (alt)',    namen: ['FiveMinutesPadlock'] },
];
const _MOD_LOCK_MAP = {};
MOD_LOCK_GRUPPEN.forEach(g => g.namen.forEach(n => { _MOD_LOCK_MAP[n] = g.id; }));

const LOCK_REGELN = { weg: 'Entfernen', behalten: 'Übernehmen', setzer: 'Neuer Setzer', meins: 'Mir gehört', umwandeln: 'Umwandeln …' };
const LOCK_REGEL_INFO = {
  weg:       'Das Schloss fällt weg, das Item bleibt an.',
  behalten:  'Das Schloss bleibt genau wie im Outfit – mit fremdem Setzer bzw. fremden Schlüsselhaltern.',
  setzer:    'Die Schloss-Art bleibt, nur der Setzer wird die Person aus „Setzer“ oben (je Zeile überschreibbar). BC lässt bei Owner/Lover nur dich, deine Lover bzw. Owner zu – sonst nimmt das Tool einen gültigen, notfalls High Security. High Security: auch die Schlüsselhalter werden ersetzt. Exklusiv mit dir als Setzer geht nicht (du könntest es nie öffnen) → High Security. Passwort-/Code-Schlösser behalten ihren Code aus dem Outfit: die ID schützt dort nichts, wer den Code kennt, kann öffnen.',
  meins:     'Wird ein High-Security-Schloss mit dir als einziger Schlüsselhalterin – öffnen kannst du es mit freien Händen.',
  umwandeln: 'Wird ein Schloss deiner Wahl, mit Timer, Passwort oder Kombination aus den Einstellungen oben.',
};
// "Neuer Setzer": gleiche Schloss-Art, nur die ID im Schloss wird getauscht.
// Owner/Lover prüft BC gegen die Beziehungen der Trägerin; AFC-Besitzer = Setzer.
const LOCK_SETZER_KATEGORIEN = ['owner', 'lover', 'exklusiv', 'schluessel', 'timer', 'code', 'mod', 'mod:AFCHeart'];
// Konsolentest (BC R132/133, ValidationSanitizeProperties): den Setzer prüft BC nur bei Owner-/Lover-Schlössern. Bei allen anderen Arten
// und bei den Mod-Schlössern bleibt das Schloss mit jeder ID. Ausnahme DOGS Devious: DOGS trägt den Besitzer selbst ein und legt das
// Schloss immer wieder an – dort gibt es kein "Neuer Setzer" (wer dem Rückfall "alle anderen" folgt, bekommt "Mir gehört").
function _lockSetzerErlaubt(k) {
  return LOCK_SETZER_KATEGORIEN.includes(k) || (typeof k === 'string' && k.startsWith('mod:') && k !== 'mod:DeviousPadlock');
}
const _LOCK_SETZER_NAME_MAX = 40;
// Die 18 Schlösser, die BC R132 selbst mitbringt (Female3DCG.js, IsLock) – alles andere zählt als Mod-Schloss
const _BC_LOCKS = ['CombinationPadlock','ExclusivePadlock','FamilyPadlock','HighSecurityPadlock','IntricatePadlock',
  'LoversPadlock','LoversTimerPadlock','MetalPadlock','MistressPadlock','MistressTimerPadlock','OwnerPadlock',
  'OwnerTimerPadlock','PandoraPadlock','PasswordPadlock','PortalLinkPadlock','SafewordPadlock','TimerPadlock',
  'TimerPasswordPadlock'];
// Timer-Schlösser und ihre Höchstdauer in Sekunden (MaxTimer, R132); TimerPadlock ist fest 5 Min
const _LOCK_TIMER_MAX = { TimerPadlock: 300, TimerPasswordPadlock: 14400, MistressTimerPadlock: 14400,
  LoversTimerPadlock: 604800, OwnerTimerPadlock: 3024000 };
const _LOCK_PROP_KEYS = ['LockedBy','LockMemberNumber','LockMemberName','Password','CombinationNumber','Hint',
  'LockSet','RemoveTimer','TimerReal','ShowTimer','SelfUnlock','MemberNumberList','MemberNumberListKeys',
  'RemoveItem','LockPickSeed','EnableRandomInput','HeartLockId'];
const _LOCK_MOD_NAME_MAX = 80;   // fremde Daten: Länge und Anzahl begrenzen
const _LOCK_MODS_SEEN_MAX = 40;

// Ziele für "Umwandeln" – info: wer es an DIR öffnen kann
const LOCK_ZIELE = [
  { id: 'HighSecurityPadlock',  label: '🛡️ High Security',
    info: 'Öffnen: die Schlüsselhalterin = der Setzer (bei „ich“ du, mit freien Händen). Weitere Halter trägst du im Schloss-Menü ein.' },
  { id: 'SafewordPadlock',      label: '⚡ Safeword', code: 'passwort',
    info: 'BC zeigt dir das Passwort selbst an – du kannst es jederzeit öffnen (freie Hände). Passwort aus „Codes“.' },
  { id: 'IntricatePadlock',     label: '🔒 Intricate',
    info: 'Öffnen: nur der Setzer (bei „ich“ du, mit freien Händen). Lässt sich knacken.' },
  { id: 'MetalPadlock',         label: '🔩 Metall',
    info: 'Öffnen: jede/r mit Metall-Schlüssel – auch du (freie Hände). Lässt sich knacken.' },
  { id: 'PasswordPadlock',      label: '🔑 Passwort', code: 'passwort',
    info: 'Öffnen: wer das Passwort kennt (aus „Codes“).' },
  { id: 'CombinationPadlock',   label: '🔢 Kombination', code: 'kombination',
    info: 'Öffnen: wer die 4-stellige Kombination kennt (aus „Codes“).' },
  { id: 'TimerPadlock',         label: '⏱️ Timer (5 Min)',
    info: 'Geht nach 5 Minuten von selbst auf – BC erlaubt bei diesem Schloss keine andere Zeit.' },
  { id: 'TimerPasswordPadlock', label: '⏱️🔑 Timer + Passwort', code: 'passwort',
    info: 'Geht nach Ablauf von selbst auf (max. 4 Std.), vorher mit dem Passwort.' },
  { id: 'MistressTimerPadlock', label: '🎭⏱️ Mistress-Timer',
    info: 'Geht nach Ablauf von selbst auf (max. 4 Std.); Club-Mistresses können Zeit ändern.' },
  { id: 'LoversTimerPadlock',   label: '💕⏱️ Lover-Timer',
    info: 'Geht nach Ablauf von selbst auf (max. 7 Tage); deine Lover jederzeit. Ohne Lover wird es High Security.' },
  { id: 'OwnerTimerPadlock',    label: '👑⏱️ Owner-Timer',
    info: 'Geht nach Ablauf von selbst auf (max. 35 Tage); deine Owner jederzeit. Ohne Owner wird es High Security.' },
  { id: 'LoversPadlock',        label: '💕 Lover',
    info: 'Öffnen: deine Lover. Ohne Lover wird es High Security.' },
  { id: 'OwnerPadlock',         label: '👑 Owner',
    info: 'Öffnen: deine Owner. Ohne Owner wird es High Security.' },
  { id: 'ExclusivePadlock',     label: '🔐 Exklusiv',
    info: 'Öffnen: nur der Setzer, nie du selbst – Setzer muss jemand anderes sein (Lover oder feste Nummer), sonst High Security.' },
  { id: 'AFCHeart',             label: '💞 AFC-Herzschloss',
    info: 'AFC trägt den Setzer als Besitzerin ein (darf immer öffnen). Geschützt (auch gegen Total Release) ist es nur, wenn der Setzer jemand anderes ist als du. Ohne AFC ein High-Security-Schloss mit Herz-Kennung.' },
  { id: 'DOGS',                 label: '😈 DOGS Devious',
    info: 'Besitzerin: du. Braucht DOGS mit eingeschaltetem Devious-Schloss, sonst High Security.' },
];
const _LOCK_ZIEL_STANDARD = { typ: 'HighSecurityPadlock', minuten: 30, itemWeg: false };

function _lockRulesAlle(wert) {
  const r = {};
  LOCK_KATEGORIEN.forEach(k => { r[k.id] = wert; });
  return r;
}

// Regel w für Schlüssel k erlaubt? ("Neuer Setzer" nur bei Owner/Lover/AFC)
function _lockRegelErlaubt(k, w) {
  return !!LOCK_REGELN[w] && (w !== 'setzer' || _lockSetzerErlaubt(k));
}

// Wer bei "Neuer Setzer"/"Umwandeln" eingetragen wird: 'ich' | 'lover' (erste Lover-Beziehung aus BC) | 'nummer'
function _lockSetzerNormal(s) {
  const modus = ['ich', 'lover', 'nummer'].includes(s?.modus) ? s.modus : 'ich';
  const nr = parseInt(s?.nummer, 10);
  const nummer = (nr > 0 && nr < 1e9) ? nr : null;
  const name = String(s?.name ?? '').trim().slice(0, _LOCK_SETZER_NAME_MAX);
  return { modus: (modus === 'nummer' && !nummer) ? 'ich' : modus, nummer, name };
}

// Passwort 1–8 Großbuchstaben (sonst BC-Standard "UNLOCK"), Hinweis ≤ 140, Kombination 4 Ziffern
function _lockCodeNormal(c) {
  const pw = String(c?.passwort ?? '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 8);
  const kombi = String(c?.kombination ?? '').replace(/\D/g, '');
  return {
    passwort: pw || 'UNLOCK',
    hinweis: String(c?.hinweis ?? '').slice(0, 140),
    kombination: /^\d{4}$/.test(kombi) ? kombi : '0000',
  };
}

function _lockZielNormal(z) {
  const typ = LOCK_ZIELE.some(x => x.id === z?.typ) ? z.typ : _LOCK_ZIEL_STANDARD.typ;
  const min = Math.round(Number(z?.minuten));
  return { typ, minuten: (min >= 1 && min <= 50400) ? min : _LOCK_ZIEL_STANDARD.minuten, itemWeg: !!z?.itemWeg };
}

let _lockRules = _lockRulesAlle('weg');
let _lockSetzer = _lockSetzerNormal(null);
const _LOCK_SETZER_ZEILE_MODI = ['ich', 'lover'];
let _lockSetzerZeile = {};    // Art → 'ich' | 'lover': überschreibt für diese Art den Setzer von oben (z. B. AFC → Lover, Rest → ich)
let _lockCode = _lockCodeNormal(null);
let _lockZiel = {};           // Art → {typ, minuten, itemWeg} für "Umwandeln"
let _lockZeit = {};           // Art → Minuten: Timer bei "Übernehmen"/"Neuer Setzer" ab jetzt neu setzen
let _lockModsSeen = [];       // Rohnamen unbekannter Mod-Schlösser
let _lockModCounts = {};      // 'mod:<id>' → in wie vielen gespeicherten Outfits (nach Suche)
const _lockKeyFormGueltig = k => LOCK_KATEGORIEN.some(x => x.id === k) || (typeof k === 'string' && k.startsWith('mod:') && k.length <= _LOCK_MOD_NAME_MAX + 4);
try {
  _lockSetzer = _lockSetzerNormal(JSON.parse(localStorage.getItem(LOCK_SETZER_KEY) || 'null'));
  const szZeile = JSON.parse(localStorage.getItem(LOCK_SETZER_ZEILE_KEY) || 'null');
  if (szZeile && typeof szZeile === 'object') Object.keys(szZeile).forEach(k => {
    if (_lockKeyFormGueltig(k) && _lockSetzerErlaubt(k) && _LOCK_SETZER_ZEILE_MODI.includes(szZeile[k])) _lockSetzerZeile[k] = szZeile[k];
  });
  _lockCode = _lockCodeNormal(JSON.parse(localStorage.getItem(LOCK_CODE_KEY) || 'null'));
  const ziele = JSON.parse(localStorage.getItem(LOCK_ZIEL_KEY) || 'null');
  if (ziele && typeof ziele === 'object') Object.keys(ziele).forEach(k => { if (_lockKeyFormGueltig(k)) _lockZiel[k] = _lockZielNormal(ziele[k]); });
  const zeit = JSON.parse(localStorage.getItem(LOCK_ZEIT_KEY) || 'null');
  if (zeit && typeof zeit === 'object') Object.keys(zeit).forEach(k => {
    const m = Math.round(Number(zeit[k]));
    if (LOCK_KATEGORIEN.some(x => x.id === k && x.timer) && m >= 1 && m <= 50400) _lockZeit[k] = m;
  });
  const gespeichert = JSON.parse(localStorage.getItem(LOCK_RULES_KEY) || 'null');
  if (gespeichert && typeof gespeichert === 'object') {
    Object.keys(gespeichert).forEach(k => {
      if (_lockKeyFormGueltig(k) && _lockRegelErlaubt(k, gespeichert[k])) _lockRules[k] = gespeichert[k];
    });
    // Übernahme: "Zeit & Code" (früher eine Art) gilt jetzt für Timer und Code getrennt
    if (gespeichert.timer === undefined && _lockRegelErlaubt('timer', gespeichert.code)) _lockRules.timer = gespeichert.code;
  } else if (localStorage.getItem(LOCK_FILTER_KEY) === '0') {
    _lockRules = _lockRulesAlle('behalten');   // alter Schalter stand auf "Übernehmen"
  }
  const seen = JSON.parse(localStorage.getItem(LOCK_MODS_SEEN_KEY) || '[]');
  if (Array.isArray(seen)) seen.forEach(n => _lockModSeenAdd(n, true));
  // Übernahme: "Heart Padlock" war früher eine entdeckte Zeile bzw. "Heart" (HeartPadlock) –
  // beides ist das AFC-Herzschloss. Die Regel der entdeckten Zeile hat Vorrang.
  if (!_lockRules['mod:AFCHeart']) {
    const alt = _lockRules['mod:Heart Padlock'] || _lockRules['mod:HeartPadlock'];
    if (alt && _lockRegelErlaubt('mod:AFCHeart', alt)) _lockRules['mod:AFCHeart'] = alt;
  }
  delete _lockRules['mod:Heart Padlock'];
  delete _lockRules['mod:HeartPadlock'];
} catch (e) {}

// Mod-Schloss → Regel-Schlüssel 'mod:<id>' (bekannte Gruppe) bzw. 'mod:<Rohname>'; null = BC-eigenes Schloss
function _lockModKey(p) {
  if (!p || !p.LockedBy) return null;
  const lb = String(p.LockedBy);
  const nm = _lockAnzeigeName(p);
  if (nm === lb && _BC_LOCKS.includes(lb)) return null;
  return 'mod:' + (_MOD_LOCK_MAP[nm] || nm);
}

// Angezeigter Schloss-Name: Mod-Kennung (DOGS: Property.Name) statt getarntem Unterbau;
// AFC-Herzschloss auch dann, wenn nur noch die HeartLockId übrig ist
function _lockAnzeigeName(p) {
  const lb = String(p.LockedBy);
  if (p.Name && /Padlock$/.test(String(p.Name)) && String(p.Name) !== lb) return String(p.Name);
  if (p.HeartLockId && lb === 'HighSecurityPadlock') return 'Heart Padlock';
  return lb;
}

// Schloss-Art wie im Spiel-Tab (kat() in _lockSpielLogik): owner/lover/exklusiv/schluessel/timer/code/'mod:<id>'
function _lockKatTool(p) {
  if (!p || !p.LockedBy) return null;
  const mod = _lockModKey(p);
  if (mod) return mod;
  const lb = String(p.LockedBy);
  if (lb.startsWith('Owner')) return 'owner';
  if (lb.startsWith('Lovers') || lb === 'FamilyPadlock') return 'lover';
  if (lb === 'ExclusivePadlock') return 'exklusiv';
  if (/Timer/.test(lb)) return 'timer';
  if (/Password|Combination|Safeword/.test(lb)) return 'code';
  return 'schluessel';
}

function _lockModLabel(key) {
  const id = key.slice(4);
  const g = MOD_LOCK_GRUPPEN.find(x => x.id === id);
  return g ? g.label : '🧩 ' + id;
}

// Unbekanntes Mod-Schloss merken; true = neu
function _lockModSeenAdd(name, ohneSpeichern) {
  if (typeof name !== 'string') return false;
  name = name.trim();
  if (!name || name.length > _LOCK_MOD_NAME_MAX) return false;
  if (_BC_LOCKS.includes(name) || _MOD_LOCK_MAP[name] || MOD_LOCK_GRUPPEN.some(g => g.id === name)) return false;
  if (_lockModsSeen.includes(name) || _lockModsSeen.length >= _LOCK_MODS_SEEN_MAX) return false;
  _lockModsSeen.push(name);
  if (!ohneSpeichern) {
    try { localStorage.setItem(LOCK_MODS_SEEN_KEY, JSON.stringify(_lockModsSeen)); } catch (e) {}
  }
  return true;
}

// ── Spiel-Logik (läuft im BC-Tab) ────────────────────────────────────────────
// Wird per toString() eingeschleust und mit cfg (reines JSON) aufgerufen – darf darum
// nichts aus dem Tool-Fenster benutzen. Liefert __bcuLockFix(gruppe, assetName, property):
// die Property unverändert oder als bearbeitete Kopie (Eingabe = gespeicherte Daten, nie ändern).
function _lockSpielLogik(cfg) {
  var R = cfg.R, U = cfg.U, Z = cfg.Z, C = cfg.C, S = cfg.S, SZ = cfg.SZ || {}, BC = cfg.BC, K = cfg.K, M = cfg.M, T = cfg.T;
  var ECHT = cfg.ECHT, dogsGeplant = false;

  function post(msg) {
    try { msg.app = 'BCKonfigurator'; window.__BCK_popupRef.postMessage(msg, cfg.ORIGIN); } catch (e) {}
  }
  function kopie(p) { return JSON.parse(JSON.stringify(p)); }
  function modName(p) {
    var lb = String(p.LockedBy);
    if (p.Name && /Padlock$/.test(String(p.Name)) && String(p.Name) !== lb) return String(p.Name);
    if (p.HeartLockId && lb === 'HighSecurityPadlock') return 'Heart Padlock';
    return lb;
  }
  function neueId() {
    try { if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID(); } catch (e) {}
    return Math.random().toString(36).slice(2) + Date.now().toString(36);
  }
  function jetzt() { return (typeof CurrentTime === 'number' && CurrentTime > 0) ? CurrentTime : Date.now(); }
  function kat(p) {
    var lb = String(p.LockedBy), mn = modName(p);
    if (mn !== lb || BC.indexOf(lb) < 0) return 'mod:' + (M[mn] || mn);
    if (lb.indexOf('Owner') === 0) return 'owner';
    if (lb.indexOf('Lovers') === 0 || lb === 'FamilyPadlock') return 'lover';
    if (lb === 'ExclusivePadlock') return 'exklusiv';
    if (/Timer/.test(lb)) return 'timer';
    if (/Password|Combination|Safeword/.test(lb)) return 'code';
    return 'schluessel';
  }
  function regelFuer(k) { if (R[k]) return R[k]; return k.indexOf('mod:') === 0 ? (R.mod || 'weg') : 'weg'; }
  function zielFuer(k) { return U[k] || (k.indexOf('mod:') === 0 ? U.mod : null) || { typ: 'HighSecurityPadlock', minuten: 30, itemWeg: false }; }
  // Unbekannte Mod-Schlösser einmal je Sitzung melden (auch bei Screenshots)
  function entdeckt(p) {
    var mn = modName(p), lb = String(p.LockedBy);
    if (M[mn] || (mn === lb && BC.indexOf(lb) >= 0)) return;
    var s = window.__BCU_lockSeen = window.__BCU_lockSeen || {};
    if (s[mn]) return;
    s[mn] = 1;
    post({ type: 'LOCK_SEEN', lock: mn });
  }
  function melde(g, p, regel, info) {
    if (!cfg.MELDEN) return;
    post({ type: 'LOCK_STRIPPED', group: String(g), lock: modName(p),
      by: (p.LockMemberNumber == null ? null : p.LockMemberNumber), aktion: regel, info: (info || null) });
  }
  function ersteLover() {
    var l = (Player.Lovership || []).find(function (x) { return x && x.MemberNumber > 0; });
    return l ? l.MemberNumber : null;
  }
  // k = Art des Schlosses: hat sie einen eigenen Setzer (SZ), gilt der; sonst der Setzer aus den Einstellungen
  function setzerNummer(k) {
    var z = k ? SZ[k] : null;
    // Mod-Schloss ohne eigene Regel folgt "alle anderen" – dann gilt auch deren Zeilen-Setzer
    if (!z && k && k.indexOf('mod:') === 0 && !R[k]) z = SZ.mod;
    if (z === 'ich') return Player.MemberNumber;
    if (z === 'lover') return ersteLover() || Player.MemberNumber;
    if (S.modus === 'nummer' && S.nummer > 0) return S.nummer;
    if (S.modus === 'lover') {
      var l = ersteLover();
      if (l) return l;
    }
    return Player.MemberNumber;
  }
  // BC-Gültigkeit wie ValidationSanitizeLock (R132)
  function lq(a, b) { try { return typeof LogQuery === 'function' && !!LogQuery(a, b); } catch (e) { return false; } }
  function setzerGueltig(lb, nr) {
    var me = Player.MemberNumber, own = Player.Ownership && Player.Ownership.MemberNumber;
    var owned = (typeof Player.IsOwned === 'function' && !!Player.IsOwned()) || typeof own === 'number';
    var lovers = (Player.Lovership || []).map(function (l) { return l && l.MemberNumber; }).filter(function (x) { return x > 0; });
    var hatLover = (Player.Lovership || []).length > 0;
    if (/^Owner/.test(lb)) return owned && ((nr === me && !lq('BlockOwnerLockSelf', 'OwnerRule')) || (typeof own === 'number' && nr === own));
    if (/^Lovers/.test(lb)) return hatLover && ((nr === me && !lq('BlockLoverLockSelf', 'LoverRule')) || lovers.indexOf(nr) >= 0
      || (typeof own === 'number' && nr === own && !lq('BlockLoverLockOwner', 'LoverRule')));
    if (lb === 'FamilyPadlock') return !(nr === me && lq('BlockOwnerLockSelf', 'OwnerRule'));
    return true;
  }
  // Gewählter Setzer, sonst Owner (Owner-Schloss) bzw. erste Lover (Lover-Schloss), sonst du; null = keiner gültig
  function gueltigerSetzer(lb, k) {
    var kand = [setzerNummer(k)], own = Player.Ownership && Player.Ownership.MemberNumber;
    if (/^Owner/.test(lb) && typeof own === 'number') kand.push(own);
    if (/^Lovers/.test(lb)) {
      var l = (Player.Lovership || []).find(function (x) { return x && x.MemberNumber > 0; });
      if (l) kand.push(l.MemberNumber);
    }
    kand.push(Player.MemberNumber);
    for (var i = 0; i < kand.length; i++) if (setzerGueltig(lb, kand[i])) return kand[i];
    return null;
  }
  function nameFuer(nr) {
    if (nr === Player.MemberNumber) return Player.Name;
    var l = (Player.Lovership || []).find(function (x) { return x && x.MemberNumber === nr; });
    if (l && l.Name) return l.Name;
    if (Player.Ownership && Player.Ownership.MemberNumber === nr && Player.Ownership.Name) return Player.Ownership.Name;
    try {
      if (Player.FriendNames && typeof Player.FriendNames.get === 'function') { var f = Player.FriendNames.get(nr); if (f) return String(f); }
    } catch (e) {}
    var c = ((typeof ChatRoomCharacter !== 'undefined' && ChatRoomCharacter) || []).find(function (x) { return x && x.MemberNumber === nr; });
    if (c && c.Name) return c.Name;
    return (S.modus === 'nummer' && S.name) ? S.name : ('#' + nr);
  }
  function wer(nr) { return nameFuer(nr) + ' (#' + nr + ')'; }
  // DOGS registriert ein neues Devious-Schloss mit dem Auslöser der nächsten Änderung als
  // Besitzer – nur wenn DOGS läuft und das Devious-Schloss an ist, bleibt es ein DOGS-Schloss.
  function dogsAktiv() {
    try {
      if (typeof bcModSdk === 'undefined' || !bcModSdk.getModsInfo().some(function (m) { return m && m.name === 'DOGS'; })) return false;
      var d = Player.ExtensionSettings && Player.ExtensionSettings.DOGS;
      if (!d || typeof LZString === 'undefined') return false;
      var s = JSON.parse(LZString.decompressFromBase64(d));
      return !!(s && s.deviousPadlock && s.deviousPadlock.state);
    } catch (e) { return false; }
  }
  // DOGS-Prüfung mit dir als Auslöser anstoßen (DOGS hängt an ChatRoomCharacterItemUpdate)
  function dogsRegistrieren(g) {
    if (dogsGeplant) return;
    dogsGeplant = true;
    setTimeout(function () { try { if (typeof ChatRoomCharacterItemUpdate === 'function') ChatRoomCharacterItemUpdate(Player, g); } catch (e) {} }, 600);
  }
  function erlaubtAm(g, n, typ) {
    var a = (typeof AssetGet === 'function') ? AssetGet(Player.AssetFamily, g, n) : null;
    return !(a && Array.isArray(a.AllowLockType) && a.AllowLockType.indexOf(typ) < 0);
  }
  // Alle Schloss-Felder (auch Mod-Kennungen) raus – Item-Eigenschaften bleiben
  function ohneSchloss(p) {
    var q = kopie(p);
    try { if (typeof ValidationDeleteLock === 'function') ValidationDeleteLock(q, false); } catch (e) {}
    K.forEach(function (k) { delete q[k]; });
    if (q.Name && /Padlock$/.test(String(q.Name))) delete q.Name;
    return q;
  }
  function mitLockEffekt(q) {
    var e = Array.isArray(q.Effect) ? q.Effect.filter(function (x) { return x !== 'Lock'; }) : [];
    e.push('Lock');
    q.Effect = e;
    return q;
  }
  function timerSek(typ, minuten) {
    if (!T[typ]) return 0;
    if (typ === 'TimerPadlock') return 300;
    return Math.max(60, Math.min(T[typ], Math.round((minuten || 30) * 60)));
  }
  // "Timer neu" bei Übernehmen/Neuer Setzer: nur für Timer-Schlösser, ab jetzt
  function zeitNeu(q, k) {
    var m = Z[k], typ = String(q.LockedBy);
    if (!(m > 0) || !T[typ]) return 0;
    var sek = timerSek(typ, m);
    q.RemoveTimer = jetzt() + sek * 1000;
    return sek;
  }
  function hochsicher(p, nr) {
    var q = mitLockEffekt(ohneSchloss(p));
    q.LockedBy = 'HighSecurityPadlock';
    q.LockMemberNumber = nr; q.LockMemberName = nameFuer(nr);
    q.MemberNumberListKeys = String(nr);
    return q;
  }
  function afcHerz(p, nr) {
    var h = mitLockEffekt(ohneSchloss(p));
    h.LockedBy = 'HighSecurityPadlock'; h.Name = 'Heart Padlock'; h.HeartLockId = neueId();
    h.LockMemberNumber = nr; h.LockMemberName = nameFuer(nr); h.MemberNumberListKeys = String(nr);
    return h;
  }
  function dogsSchloss(p, g) {
    var d = mitLockEffekt(ohneSchloss(p));
    d.Name = 'DeviousPadlock'; d.LockedBy = 'ExclusivePadlock';
    d.LockMemberNumber = Player.MemberNumber; d.LockMemberName = Player.Name;
    dogsRegistrieren(g);
    return d;
  }
  // "Umwandeln": Ziel aus den Einstellungen, mit BC-Ersatz, wenn das Ziel an dir nicht geht
  function wandle(g, n, p, z) {
    var typ = z.typ, grund = null, nr = setzerNummer();
    if (typ === 'DOGS') {
      if (ECHT && dogsAktiv()) return { q: dogsSchloss(p, g), info: 'DOGS Devious, Besitzerin ' + wer(Player.MemberNumber) };
      typ = 'HighSecurityPadlock'; nr = Player.MemberNumber; grund = ECHT ? 'DOGS nicht aktiv' : null;
    }
    if (typ === 'AFCHeart') {
      if (ECHT && erlaubtAm(g, n, 'HighSecurityPadlock')) return { q: afcHerz(p, nr), info: 'AFC-Herzschloss, Besitzer ' + wer(nr) };
      typ = 'HighSecurityPadlock';
    }
    if (/^(Lovers|Owner)/.test(typ)) {
      var s = gueltigerSetzer(typ);
      if (s == null) { grund = /^Owner/.test(typ) ? 'BC: Owner-Schloss geht nur mit Owner' : 'BC: Lover-Schloss geht nur mit Lover'; typ = 'HighSecurityPadlock'; nr = Player.MemberNumber; }
      else nr = s;
    }
    if (typ === 'ExclusivePadlock' && nr === Player.MemberNumber) { grund = 'Exklusiv könntest du nie selbst öffnen'; typ = 'HighSecurityPadlock'; }
    if (!erlaubtAm(g, n, typ)) {
      if (typ !== 'HighSecurityPadlock' && erlaubtAm(g, n, 'HighSecurityPadlock')) { grund = 'Item erlaubt kein ' + typ; typ = 'HighSecurityPadlock'; }
      else return null;
    }
    var q = mitLockEffekt(ohneSchloss(p));
    q.LockedBy = typ; q.LockMemberNumber = nr; q.LockMemberName = nameFuer(nr);
    if (typ === 'HighSecurityPadlock') q.MemberNumberListKeys = String(nr);
    if (typ === 'PasswordPadlock' || typ === 'SafewordPadlock' || typ === 'TimerPasswordPadlock') {
      q.Password = C.passwort; q.Hint = C.hinweis; q.LockSet = true;
    }
    if (typ === 'CombinationPadlock') q.CombinationNumber = C.kombination;
    var sek = timerSek(typ, z.minuten);
    if (sek) {
      q.RemoveTimer = jetzt() + sek * 1000;
      q.ShowTimer = true; q.EnableRandomInput = false; q.MemberNumberList = []; q.RemoveItem = !!z.itemWeg;
    }
    return { q: q, info: typ + (sek ? ', ' + Math.round(sek / 60) + ' Min' + (z.itemWeg ? ', Item fällt mit ab' : '') : '')
      + ', Setzer ' + wer(nr) + (grund ? ' – statt Wunschziel, weil ' + grund : '') };
  }

  return function (g, n, p) {
    if (!p || !p.LockedBy) return p;
    entdeckt(p);
    // Screenshots: nie ein Schloss anlegen (nur die Kopie fürs Bild – gespeicherter Code bleibt)
    if (cfg.BILD) {
      var b = ohneSchloss(p);
      if (Array.isArray(b.Effect)) b.Effect = b.Effect.filter(function (x) { return x !== 'Lock'; });
      return b;
    }
    var mn = p.LockMemberNumber;
    var own = Player.Ownership && Player.Ownership.MemberNumber;
    var lov = (Player.Lovership || []).map(function (l) { return l && l.MemberNumber; });
    // Schlösser der eigenen Owner/Lover und schon getragene bleiben immer
    if (mn != null && (mn === own || lov.indexOf(mn) >= 0)) return p;
    var cur = (typeof InventoryGet === 'function') ? InventoryGet(Player, g) : null;
    if (cur && cur.Asset && cur.Asset.Name === n && cur.Property && cur.Property.LockedBy === p.LockedBy
      && cur.Property.LockMemberNumber === mn) return p;
    var k = kat(p), regel = regelFuer(k);
    // Screenshots (nur lokal, danach zurückgesetzt): DOGS und AFC registrieren Schlösser selbst
    // (AFC schon bei jedem CharacterRefresh) und legen sie danach immer wieder an → nie mitnehmen
    if (!ECHT && (k === 'mod:DeviousPadlock' || k === 'mod:AFCHeart')) regel = 'weg';
    // DOGS trägt den Besitzer selbst ein und legt das Schloss immer wieder an: kein eigener Setzer, sondern "Mir gehört"
    // (so landet auch ein DOGS-Schloss, das dem Rückfall "alle anderen" = Neuer Setzer folgt, bei dir)
    if (regel === 'setzer' && k === 'mod:DeviousPadlock') regel = 'meins';
    if (regel === 'behalten') {
      var zk = kopie(p), zs = zeitNeu(zk, k);
      if (zs) { melde(g, p, 'zeit', Math.round(zs / 60) + ' Min ab jetzt'); return zk; }
      return p;
    }
    // AFC-Herzschloss: bleibt Herzschloss, Setzer = Besitzer, neue ID (sonst überspringt
    // AFC es, falls diese ID früher schon einmal entfernt wurde)
    if (k === 'mod:AFCHeart' && (regel === 'setzer' || regel === 'meins')) {
      var hn = (regel === 'meins') ? Player.MemberNumber : setzerNummer(k);
      melde(g, p, 'afc', wer(hn));
      return afcHerz(p, hn);
    }
    var grund = null;
    if (regel === 'setzer') {
      var nr = gueltigerSetzer(String(p.LockedBy), k);
      if (nr == null) {
        regel = 'meins';
        grund = /^Owner/.test(String(p.LockedBy)) ? 'BC: Owner-Schloss geht nur mit Owner' : 'BC: kein gültiger Setzer (keine Lover?)';
      } else if (String(p.LockedBy) === 'ExclusivePadlock' && nr === Player.MemberNumber) {
        // Exklusiv öffnet nur der Setzer – mit dir als Setzer könntest du es nie selbst öffnen
        regel = 'meins';
        grund = 'Exklusiv könntest du nie selbst öffnen';
      } else {
        var t = kopie(p);
        t.LockMemberNumber = nr; t.LockMemberName = nameFuer(nr);
        // Nur die neue Person soll öffnen können: Schlüsselhalter (High Security) bzw. Zeit-Berechtigte (Timer) ersetzen.
        // Owner/Lover-Schlösser bleiben wie bisher unangetastet (dort prüft BC die Beziehung).
        if (k !== 'owner' && k !== 'lover') {
          if (String(t.LockedBy) === 'HighSecurityPadlock') t.MemberNumberListKeys = String(nr);
          if (T[String(t.LockedBy)] && Array.isArray(t.MemberNumberList)) t.MemberNumberList = [];
        }
        var ts = zeitNeu(t, k);
        melde(g, p, 'setzer', wer(nr) + (ts ? ' · Timer ' + Math.round(ts / 60) + ' Min ab jetzt' : ''));
        return t;
      }
    }
    // DOGS "Mir gehört": bleibt DOGS-Schloss (Unterbau Exklusiv), du als Besitzerin
    if (regel === 'meins' && k === 'mod:DeviousPadlock' && ECHT && dogsAktiv()) {
      melde(g, p, 'dogs');
      return dogsSchloss(p, g);
    }
    if (regel === 'umwandeln') {
      var w = wandle(g, n, p, zielFuer(k));
      if (w) { melde(g, p, 'umwandeln', w.info); return w.q; }
      regel = 'weg';
    }
    // Lässt das Item kein High-Security-Schloss zu, bleibt nur Entfernen
    if (regel === 'meins' && !erlaubtAm(g, n, 'HighSecurityPadlock')) regel = 'weg';
    if (regel === 'meins') { melde(g, p, 'meins', grund); return hochsicher(p, Player.MemberNumber); }
    var q = ohneSchloss(p);
    if (Array.isArray(q.Effect)) q.Effect = q.Effect.filter(function (x) { return x !== 'Lock'; });
    melde(g, p, 'weg', grund);
    return q;
  };
}

// JS-Code für den Spiel-Tab: definiert __bcuLockFix(gruppe, assetName, property).
// melden = true bei echtem Anlegen: Änderungen per LOCK_STRIPPED ans Tool melden und DOGS/AFC
// registrieren lassen; false bei lokalen Screenshots (DOGS/AFC dann immer weglassen).
// melden = 'bild': Screenshot – jedes Schloss wird weggelassen, unabhängig von den Regeln.
function _lockFilterPrelude(melden) {
  const bild = melden === 'bild';
  if (bild) melden = false;
  const nurUebernehmen = !bild && Object.keys(_lockRules).every(k => _lockRules[k] === 'behalten')
    && !Object.keys(_lockZeit).some(k => _lockZeit[k] > 0);
  if (nurUebernehmen) return 'var __bcuLockFix=function(g,n,p){return p;};';
  const cfg = { R: _lockRules, U: _lockZiel, Z: _lockZeit, C: _lockCode, S: _lockSetzer, SZ: _lockSetzerZeile, BC: _BC_LOCKS,
    K: _LOCK_PROP_KEYS, M: _MOD_LOCK_MAP, T: _LOCK_TIMER_MAX, ECHT: !!melden, MELDEN: !!melden, BILD: bild, ORIGIN: TOOL_ORIGIN };
  return 'var __bcuLockFix=(' + _lockSpielLogik.toString() + ')(' + JSON.stringify(cfg) + ');';
}

// ── Einstellungen ändern ─────────────────────────────────────────────────────
function _lockRuleKeyGueltig(kat) {
  if (LOCK_KATEGORIEN.some(k => k.id === kat)) return true;
  if (typeof kat !== 'string' || !kat.startsWith('mod:')) return false;
  const id = kat.slice(4);
  return MOD_LOCK_GRUPPEN.some(g => g.id === id) || _lockModsSeen.includes(id);
}

function _lockRuleLabel(kat) {
  const k = LOCK_KATEGORIEN.find(x => x.id === kat);
  return k ? k.label : _lockModLabel(kat);
}

// wert '' bei einer Mod-Art = eigene Regel löschen ("wie alle anderen")
function lockRuleSet(kat, wert) {
  if (!_lockRuleKeyGueltig(kat)) return;
  if (wert === '' && kat.startsWith('mod:')) {
    delete _lockRules[kat];
    _lockRulesSpeichern();
    showStatus(_lockRuleLabel(kat) + ' → wie „alle anderen“', 'info');
    return;
  }
  if (!_lockRegelErlaubt(kat, wert)) return;
  _lockRules[kat] = wert;
  if (wert === 'umwandeln' && !_lockZiel[kat]) _lockZiel[kat] = _lockZielNormal(_lockZiel.mod && kat.startsWith('mod:') ? _lockZiel.mod : null);
  _lockRulesSpeichern();
  showStatus(_lockRuleLabel(kat) + ' → ' + LOCK_REGELN[wert]
    + (wert === 'setzer' ? ' (' + _lockSetzerText(kat) + ')' : '')
    + (wert === 'umwandeln' ? ' ' + _lockZielLabel(_lockZiel[kat].typ) : ''), 'info');
}

// Umwandeln-Ziel einer Art: feld 'typ' | 'minuten' | 'itemWeg'
function lockZielSet(kat, feld, wert) {
  if (!_lockRuleKeyGueltig(kat) || !['typ', 'minuten', 'itemWeg'].includes(feld)) return;
  const z = Object.assign({}, _lockZiel[kat] || _LOCK_ZIEL_STANDARD);
  z[feld] = feld === 'itemWeg' ? !!wert : wert;
  _lockZiel[kat] = _lockZielNormal(z);
  try { localStorage.setItem(LOCK_ZIEL_KEY, JSON.stringify(_lockZiel)); } catch (e) {}
  _lockRulesRender();
  if (feld === 'typ') showStatus(_lockRuleLabel(kat) + ' → umwandeln in ' + _lockZielLabel(_lockZiel[kat].typ), 'info');
}

// Timer bei "Übernehmen"/"Neuer Setzer" ab jetzt neu setzen (Minuten); 0 = unverändert
function lockZeitSet(kat, minuten) {
  if (!LOCK_KATEGORIEN.some(x => x.id === kat && x.timer)) return;
  const m = Math.round(Number(minuten));
  if (m >= 1 && m <= 50400) _lockZeit[kat] = m; else delete _lockZeit[kat];
  try { localStorage.setItem(LOCK_ZEIT_KEY, JSON.stringify(_lockZeit)); } catch (e) {}
  _lockRulesRender();
}

function lockCodeAus() {
  lockCodeSet(document.getElementById('lockCodePw')?.value, document.getElementById('lockCodeHint')?.value,
    document.getElementById('lockCodeKombi')?.value);
}

function lockCodeSet(passwort, hinweis, kombination) {
  const roh = { passwort, hinweis, kombination };
  _lockCode = _lockCodeNormal(roh);
  try { localStorage.setItem(LOCK_CODE_KEY, JSON.stringify(_lockCode)); } catch (e) {}
  _lockRulesRender();
  const angepasst = (String(passwort ?? '').toUpperCase() !== _lockCode.passwort && passwort !== undefined && passwort !== '')
    || (kombination !== undefined && kombination !== '' && String(kombination) !== _lockCode.kombination);
  showStatus('🔑 Codes gespeichert: Passwort ' + _lockCode.passwort + ', Kombination ' + _lockCode.kombination
    + (angepasst ? ' (an BC-Regeln angepasst: A–Z, max. 8 / 4 Ziffern)' : ''), angepasst ? 'error' : 'info');
}

// Setzer aus den Eingabefeldern übernehmen
function lockSetzerAus() {
  const modus = document.getElementById('lockSetzerModus')?.value;
  const nummer = document.getElementById('lockSetzerNr')?.value;
  const name = document.getElementById('lockSetzerName')?.value;
  if (modus === 'nummer' && !(parseInt(nummer, 10) > 0)) {
    // Eingabefelder anzeigen; gespeichert wird erst, wenn eine Nummer drinsteht
    // (bis dahin trägt das Spiel dich selbst ein)
    _lockSetzer = _lockSetzerNormal({ modus: 'ich', nummer: null, name });
    _lockSetzer.modus = 'nummer';
    _lockRulesRender();
    showStatus('👤 Member-Nummer der Person eintragen, die im Schloss stehen soll', 'info');
    return;
  }
  lockSetzerSet(modus, nummer, name);
}

function lockSetzerSet(modus, nummer, name) {
  _lockSetzer = _lockSetzerNormal({ modus, nummer, name });
  try { localStorage.setItem(LOCK_SETZER_KEY, JSON.stringify(_lockSetzer)); } catch (e) {}
  _lockRulesRender();
  showStatus('👤 Setzer: ' + _lockSetzerText(), 'info');
}

// Eigener Setzer einer Art (nur Arten mit "Neuer Setzer"): 'ich' | 'lover'; '' = der Setzer von oben gilt
function lockSetzerZeileSet(kat, modus) {
  if (!_lockRuleKeyGueltig(kat) || !_lockSetzerErlaubt(kat)) return;
  if (modus === '') delete _lockSetzerZeile[kat];
  else if (_LOCK_SETZER_ZEILE_MODI.includes(modus)) _lockSetzerZeile[kat] = modus;
  else return;
  try { localStorage.setItem(LOCK_SETZER_ZEILE_KEY, JSON.stringify(_lockSetzerZeile)); } catch (e) {}
  _lockRulesRender();
  showStatus('👤 ' + _lockRuleLabel(kat) + ' → Setzer: ' + _lockSetzerText(kat), 'info');
}

function _lockSetzerText(kat) {
  const z = kat && _lockSetzerZeile[kat];
  if (z === 'ich') return 'du selbst';
  if (z === 'lover') return 'deine Lover-Partnerin';
  if (_lockSetzer.modus === 'lover') return 'deine Lover-Partnerin';
  if (_lockSetzer.modus === 'nummer') return (_lockSetzer.name ? _lockSetzer.name + ' ' : '') + '#' + _lockSetzer.nummer;
  return 'du selbst';
}

function _lockZielLabel(typ) { return LOCK_ZIELE.find(z => z.id === typ)?.label || typ; }

// Alle Arten auf einen Wert; einzelne Mod-Regeln fallen dabei weg (folgen "alle anderen")
function lockRuleSetAll(wert) {
  if (!LOCK_REGELN[wert] || wert === 'setzer') return;
  _lockRules = _lockRulesAlle(wert);
  if (wert === 'umwandeln') LOCK_KATEGORIEN.forEach(k => { if (!_lockZiel[k.id]) _lockZiel[k.id] = _lockZielNormal(null); });
  _lockRulesSpeichern();
  showStatus('Alle Schloss-Arten → ' + LOCK_REGELN[wert], 'info');
}

function _lockRulesSpeichern() {
  try { localStorage.setItem(LOCK_RULES_KEY, JSON.stringify(_lockRules)); } catch (e) {}
  try { localStorage.setItem(LOCK_ZIEL_KEY, JSON.stringify(_lockZiel)); } catch (e) {}
  _lockRulesRender();
}

// ── Menü ─────────────────────────────────────────────────────────────────────
// Eine Zeile je Schloss-Art: Aktion, bei "Umwandeln" Ziel/Timer, bei Timer-Arten
// "Timer neu", dazu eine aufklappbare Erklärung (wer öffnet das Original, was tut jede Aktion).
function _lockRuleZeile(key, label, hint, original, eigen, wert, opt = {}) {
  const k = escJsAttr(key);
  const aktionen = Object.keys(LOCK_REGELN).filter(w => _lockRegelErlaubt(key, w));
  const modGruppe = key.startsWith('mod:') ? MOD_LOCK_GRUPPEN.find(g => 'mod:' + g.id === key) : null;
  const meinsInfo = modGruppe?.meins || LOCK_REGEL_INFO.meins;
  let html = '<div class="set-li lr-zeile"' + (opt.eingerueckt ? ' style="padding-left:18px"' : '') + '><div class="lr-text"><b>' + escHtml(label) + '</b>'
    + (hint ? '<div class="set-hint">' + escHtml(hint) + '</div>' : '')
    + '<details class="lr-info"><summary>ⓘ Erklärung</summary>'
    + '<div><b>Original an dir:</b> ' + escHtml(original || 'Wer öffnen darf, bestimmt der Mod.') + '</div><ul>'
    + aktionen.map(w => '<li><b>' + escHtml(LOCK_REGELN[w].replace(' …', '')) + ':</b> ' + escHtml(w === 'meins' ? meinsInfo : LOCK_REGEL_INFO[w]) + '</li>').join('')
    + '</ul></details></div>'
    + '<div class="set-r lr-ctrl">'
    + '<select class="os-filter-btn" title="Was beim Anlegen mit diesem Schloss passiert" onchange="lockRuleSet(\'' + k + '\',this.value)">'
    + (opt.folgt !== undefined ? '<option value=""' + (!eigen ? ' selected' : '') + '>wie „alle anderen“ (' + escHtml(LOCK_REGELN[opt.folgt] || '') + ')</option>' : '')
    + aktionen.map(w => '<option value="' + w + '"' + (eigen && wert === w ? ' selected' : '') + '>' + escHtml(LOCK_REGELN[w]) + '</option>').join('')
    + '</select>';
  // Neuer Setzer: für diese Art ein eigener Setzer (z. B. AFC → Lover, die übrigen → du selbst)
  if (eigen && wert === 'setzer') {
    const sz = _lockSetzerZeile[key] || '';
    html += '<select class="os-filter-btn" title="Wer in diesem Schloss als Setzer/Besitzer steht – nur für diese Art" onchange="lockSetzerZeileSet(\'' + k + '\',this.value)">'
      + '<option value=""' + (!sz ? ' selected' : '') + '>Setzer wie oben (' + escHtml(_lockSetzerText()) + ')</option>'
      + '<option value="ich"' + (sz === 'ich' ? ' selected' : '') + '>Setzer: ich selbst</option>'
      + '<option value="lover"' + (sz === 'lover' ? ' selected' : '') + '>Setzer: meine Lover-Partnerin</option>'
      + '</select>';
  }
  // Umwandeln: Ziel, ggf. Timer und "Item fällt mit ab"
  if (eigen && wert === 'umwandeln') {
    const z = _lockZiel[key] || (key.startsWith('mod:') && _lockZiel.mod) || _LOCK_ZIEL_STANDARD;
    const zDef = LOCK_ZIELE.find(x => x.id === z.typ) || LOCK_ZIELE[0];
    const max = _LOCK_TIMER_MAX[z.typ];
    html += '<select class="os-filter-btn" title="Zielschloss" onchange="lockZielSet(\'' + k + '\',\'typ\',this.value)">'
      + LOCK_ZIELE.map(x => '<option value="' + x.id + '"' + (x.id === z.typ ? ' selected' : '') + '>' + escHtml(x.label) + '</option>').join('')
      + '</select>';
    if (max && z.typ !== 'TimerPadlock') {
      html += '<input class="os-search lr-min" type="number" min="1" max="' + Math.floor(max / 60) + '" value="' + escHtml(String(Math.min(z.minuten, Math.floor(max / 60)))) + '"'
        + ' title="Minuten (max. ' + escHtml(_lockDauerText(max)) + ')" onchange="lockZielSet(\'' + k + '\',\'minuten\',this.value)"><span class="set-hint">Min</span>';
    }
    if (max) {
      html += '<label class="set-hint lr-chk" title="Wenn die Zeit abläuft, fällt auch das Item ab (BC: RemoveItem)"><input type="checkbox"' + (z.itemWeg ? ' checked' : '')
        + ' onchange="lockZielSet(\'' + k + '\',\'itemWeg\',this.checked)"> Item fällt mit ab</label>';
    }
    html += '<div class="set-hint lr-zielinfo">→ ' + escHtml(zDef.info) + (zDef.code === 'passwort' ? ' (Passwort: ' + escHtml(_lockCode.passwort) + ')'
      : zDef.code === 'kombination' ? ' (Kombination: ' + escHtml(_lockCode.kombination) + ')' : '') + '</div>';
  }
  // Timer neu ab jetzt – nur bei Arten mit Timer-Schlössern und Übernehmen/Neuer Setzer
  if (eigen && opt.timer && (wert === 'behalten' || wert === 'setzer')) {
    const m = _lockZeit[key] || 0;
    html += '<label class="set-hint lr-chk" title="Kopierte Timer haben die Ablaufzeit des Originals – hier ab dem Anlegen neu starten">Timer:'
      + ' <select class="os-filter-btn" onchange="lockZeitSet(\'' + k + '\',this.value===\'0\'?0:(' + (m || 30) + '))">'
      + '<option value="0"' + (!m ? ' selected' : '') + '>wie im Outfit</option><option value="neu"' + (m ? ' selected' : '') + '>neu ab jetzt</option></select></label>'
      + (m ? '<input class="os-search lr-min" type="number" min="1" value="' + m + '" title="Minuten – BC begrenzt je Schloss (Timer fest 5 Min, Mistress/Passwort 4 Std, Lover 7 Tage, Owner 35 Tage)" onchange="lockZeitSet(\'' + k + '\',this.value)"><span class="set-hint">Min</span>' : '');
  }
  return html + '</div></div>';
}

function _lockDauerText(sek) {
  if (sek >= 86400) return Math.round(sek / 86400) + ' Tage';
  if (sek >= 3600) return Math.round(sek / 3600) + ' Std.';
  return Math.round(sek / 60) + ' Min';
}

// Gemeinsame Einstellungen: Setzer (Neuer Setzer, Umwandeln) und Codes (Passwort/Kombination)
function _lockEinstellungenHtml() {
  const s = _lockSetzer, c = _lockCode;
  const opt = (v, t) => '<option value="' + v + '"' + (s.modus === v ? ' selected' : '') + '>' + t + '</option>';
  return '<div class="lr-gruppe">Einstellungen für „Neuer Setzer“ und „Umwandeln“</div>'
    + '<div class="set-li"><div class="lr-text"><b>👤 Setzer</b>'
    + '<div class="set-hint">Wer im Schloss als Setzer/Besitzer steht. „Mir gehört“ nimmt immer dich. Bei Owner-/Lover-Schlössern lässt BC nur dich, deine Lover bzw. deine Owner zu – passt es nicht, nimmt das Tool einen gültigen. Bei „Neuer Setzer“ lässt sich der Setzer je Zeile überschreiben (z. B. AFC → Lover, alles andere → du).</div></div>'
    + '<div class="set-r lr-ctrl">'
    + '<select id="lockSetzerModus" class="os-filter-btn" onchange="lockSetzerAus()">'
    + opt('ich', 'Ich selbst') + opt('lover', 'Meine Lover-Partnerin') + opt('nummer', 'Feste Nummer') + '</select>'
    + (s.modus === 'nummer'
      ? '<input id="lockSetzerNr" class="os-search" style="max-width:110px" type="number" min="1" placeholder="Member-Nr." value="' + escHtml(String(s.nummer ?? '')) + '" onchange="lockSetzerAus()">'
        + '<input id="lockSetzerName" class="os-search" style="max-width:140px" type="text" maxlength="' + _LOCK_SETZER_NAME_MAX + '" placeholder="Name (optional)" value="' + escHtml(s.name) + '" onchange="lockSetzerAus()">'
      : '')
    + '</div></div>'
    + '<div class="set-li"><div class="lr-text"><b>🔑 Codes</b>'
    + '<div class="set-hint">Für Umwandeln in Passwort-, Safeword-, Timer+Passwort- und Kombinations-Schlösser. BC: Passwort 1–8 Buchstaben A–Z, Kombination 4 Ziffern.</div></div>'
    + '<div class="set-r lr-ctrl">'
    + '<input id="lockCodePw" class="os-search" style="max-width:110px" type="text" maxlength="8" placeholder="Passwort" title="Passwort (A–Z, max. 8)" value="' + escHtml(c.passwort) + '" onchange="lockCodeAus()">'
    + '<input id="lockCodeHint" class="os-search" style="max-width:150px" type="text" maxlength="140" placeholder="Hinweis (optional)" title="Hinweis, den BC beim Passwort-Schloss anzeigt" value="' + escHtml(c.hinweis) + '" onchange="lockCodeAus()">'
    + '<input id="lockCodeKombi" class="os-search" style="max-width:80px" type="text" inputmode="numeric" maxlength="4" placeholder="0000" title="Kombination (4 Ziffern)" value="' + escHtml(c.kombination) + '" onchange="lockCodeAus()">'
    + '</div></div>';
}

function _lockRulesRender() {
  const box = document.getElementById('lockRulesBox');
  if (!box) return;
  const zaehler = (key) => (_lockModCounts[key] ? ' · in ' + _lockModCounts[key] + ' gespeicherten Outfits' : '');
  let html = _lockEinstellungenHtml();
  html += '<div class="lr-gruppe">BC-Schlösser</div>';
  html += LOCK_KATEGORIEN.filter(k => k.id !== 'mod')
    .map(k => _lockRuleZeile(k.id, k.label, k.hint, k.original, true, _lockRules[k.id], { timer: k.timer })).join('');
  // Mod-Schlösser: je Art eine Zeile, darunter der Rückfall "alle anderen"
  html += '<div class="lr-gruppe lr-gruppe-btn">Mod-Schlösser'
    + '<button class="tweaks-btn" onclick="lockModsScan()" title="Gespeicherte Outfits (LSCG, Profile, Import, MBS) nach Mod-Schlössern durchsuchen – nur lesen">🔍 In gespeicherten Outfits suchen</button></div>';
  const modKeys = MOD_LOCK_GRUPPEN.map(g => 'mod:' + g.id).concat(_lockModsSeen.map(n => 'mod:' + n));
  html += modKeys.map(key => {
    const eigen = !!_lockRules[key];
    const g = MOD_LOCK_GRUPPEN.find(x => 'mod:' + x.id === key);
    const hint = (g ? g.namen.join(', ') : 'entdeckt') + zaehler(key);
    return _lockRuleZeile(key, _lockModLabel(key), hint, g?.original, eigen, eigen ? _lockRules[key] : _lockRules.mod,
      { eingerueckt: true, folgt: _lockRules.mod });
  }).join('');
  const rest = LOCK_KATEGORIEN.find(k => k.id === 'mod');
  html += _lockRuleZeile('mod', rest.label, rest.hint, rest.original, true, _lockRules.mod, { eingerueckt: true });
  box.innerHTML = html;
}
try {
  if (document.readyState !== 'loading') _lockRulesRender();
  else document.addEventListener('DOMContentLoaded', _lockRulesRender);
} catch (e) {}

// Gespeicherte Outfits nur LESEN und zählen, welche Mod-Schlösser darin stecken.
// In Häppchen, damit die Oberfläche bei großen Sammlungen nicht einfriert.
function _lockDecodeOutfit(code) {
  try {
    const t = String(code).trim();
    // „-“ gibt es nur im URI-Alphabet; dort liefert der Base64-Decoder Datenmüll statt nichts
    let dec = t.includes('-') ? null : LZString.decompressFromBase64(t);
    if (!dec) dec = LZString.decompressFromEncodedURIComponent(t);
    const arr = dec ? JSON.parse(dec) : null;
    return Array.isArray(arr) ? arr : null;
  } catch (e) { return null; }
}

function lockModsScan(fertig) {
  const codes = [];
  Object.keys(LSCG_DB || {}).forEach(mk => (LSCG_DB[mk]?.versions || []).forEach(v => { if (v?.code) codes.push(v.code); }));
  Object.keys(PROFILES || {}).forEach(n => { if (PROFILES[n]?._outfitCode) codes.push(PROFILES[n]._outfitCode); });
  if (typeof OI_LIST !== 'undefined' && Array.isArray(OI_LIST)) OI_LIST.forEach(it => { if (it?.code) codes.push(it.code); });
  const zaehler = {};
  const zaehle = (props) => {
    const keys = new Set();
    props.forEach(p => { const k = _lockModKey(p); if (k) keys.add(k); });
    keys.forEach(k => { zaehler[k] = (zaehler[k] || 0) + 1; });
  };
  if (typeof _mbsWheelData !== 'undefined' && Array.isArray(_mbsWheelData)) {
    _mbsWheelData.forEach(r => (r?.outfits || []).forEach(o => zaehle((o?.items || []).map(it => it?.property))));
  }
  showStatus('🔍 Durchsuche ' + codes.length + ' gespeicherte Outfits nach Mod-Schlössern…', 'info');
  let i = 0;
  (function schritt() {
    const ende = Math.min(i + 40, codes.length);
    for (; i < ende; i++) {
      const arr = _lockDecodeOutfit(codes[i]);
      if (arr) zaehle(arr.map(it => it?.Property));
    }
    if (i < codes.length) { setTimeout(schritt, 0); return; }
    _lockModCounts = zaehler;
    Object.keys(zaehler).forEach(k => _lockModSeenAdd(k.slice(4)));
    _lockRulesRender();
    const liste = Object.entries(zaehler).sort((a, b) => b[1] - a[1]).map(([k, n]) => _lockModLabel(k) + ' ' + n + '×');
    showStatus(liste.length ? '🔍 Mod-Schlösser in gespeicherten Outfits: ' + liste.join(', ')
                            : '🔍 Keine Mod-Schlösser in gespeicherten Outfits gefunden', liste.length ? 'success' : 'info');
    if (typeof fertig === 'function') fertig(zaehler);
  })();
}

// ── Gemeinsamer Apply-Kern (wird von Run UND Screenshot verwendet) ───────────
// Gibt den reinen Apply-Code zurück (kein IIFE-Wrapper, kein Server-Sync).
// Kann direkt in einen try{}-Block eingebettet werden.
// melden = true bei echtem Anlegen (nicht bei lokalen Screenshots): entfernte
// fremde Schlösser erscheinen dann als Statusmeldung im Tool.
function _buildApplyCode(code, melden) {
  const esc = JSON.stringify(code);
  return ''
    + 'var decoded=JSON.parse(LZString.decompressFromBase64(' + esc + '));'
    + 'if(!Array.isArray(decoded)||!decoded.length){console.warn("[BCU] Leeres Bundle");return;}'
    // Fremde Schlösser raus – VOR dem Leeren der Appearance (Vergleich mit dem Getragenen)
    + _lockFilterPrelude(melden === 'bild' ? 'bild' : !!melden)
    + 'decoded.forEach(function(it){if(it&&it.Property)it.Property=__bcuLockFix(it.Group,it.Name||"",it.Property);});'
    // Nackte Body-Items sichern (leere Asset-Namen = interne BC-Pflicht-Items)
    + 'var nakedItems=Player.Appearance.filter(function(i){return i.Asset&&(!i.Asset.Name||i.Asset.Name==="");});'
    + 'var bundleGroups=new Set(decoded.map(function(i){return i.Group;}));'
    + 'var _vorher=Player.Appearance.slice();'
    + 'Player.Appearance.splice(0,Player.Appearance.length);'
    // Priorität 1: CharacterAppearanceSetFromBundle (native BC, beste Kompatibilität)
    + 'if(typeof CharacterAppearanceSetFromBundle==="function"){'
    + '  CharacterAppearanceSetFromBundle(Player,decoded,0,Player.AssetFamily);'
    + '}else if(typeof AssetGet==="function"){'
    // Priorität 2: AssetGet + direktes Einfügen – OHNE InventoryWear-Permission-Checks.
    // InventoryWear überspringt Items die Voraussetzungen nicht erfüllen, weshalb
    // Outfits unvollständig gerendert werden. Direktes Einfügen repliziert was
    // CharacterAppearanceSetFromBundle intern tut.
    + '  decoded.forEach(function(item){'
    + '    if(!item||!item.Group)return;'
    + '    var asset=AssetGet(Player.AssetFamily,item.Group,item.Name||"");'
    + '    if(!asset)return;'
    + '    Player.Appearance.push({'
    + '      Asset:asset,'
    + '      Color:item.Color,'
    + '      Difficulty:item.Difficulty||0,'
    + '      Property:item.Property?JSON.parse(JSON.stringify(item.Property)):{},'
    + '      Model:undefined'
    + '    });'
    + '  });'
    + '}else{'
    // Priorität 3: InventoryWear als letzter Fallback (kann Items überspringen)
    + '  decoded.forEach(function(item){'
    + '    if(!item||!item.Group)return;'
    + '    try{var _iw=InventoryWear(Player,item.Name||"",item.Group,item.Color,0,null,null,false);if(_iw&&item.Craft)_iw.Craft=JSON.parse(JSON.stringify(item.Craft));}catch(_e){}'
    + '  });'
    // Properties nachträglich setzen, da InventoryWear sie ggf. ignoriert
    + '  decoded.forEach(function(bundleItem){'
    + '    if(!bundleItem||!bundleItem.Group||!bundleItem.Property)return;'
    + '    var worn=Player.Appearance.find(function(a){return a.Asset&&a.Asset.Group&&a.Asset.Group.Name===bundleItem.Group;});'
    + '    if(worn)worn.Property=JSON.parse(JSON.stringify(bundleItem.Property));'
    + '  });'
    + '}'
    // Nackte Items (Arme etc.) zurück einfügen falls nach Apply nicht vorhanden
    + 'var _afterGrps=new Set(Player.Appearance.map(function(a){return a.Asset&&a.Asset.Group?a.Asset.Group.Name:"";}));'
    + 'nakedItems.forEach(function(item){if(!_afterGrps.has(item.Asset.Group.Name))Player.Appearance.push(item);});'
    // Gesicht und Grundkörper nie verlieren: viele Outfit-Codes enthalten keine Gesichtsgruppen. Das Aussehen wird oben komplett geleert,
    // also bliebe das Gesicht leer. Fehlt eine Kerngruppe im Code, bleibt die bisherige (wie beim Run-Knopf, der Pflichtgruppen behält).
    + 'var _kern=' + JSON.stringify(SHOT_KERNGRUPPEN) + ',_hatK={};'
    + 'Player.Appearance.forEach(function(a){var g=a&&a.Asset&&a.Asset.Group&&a.Asset.Group.Name;if(g&&a.Asset.Name)_hatK[g]=1;});'
    + '_vorher.forEach(function(a){var g=a&&a.Asset&&a.Asset.Group&&a.Asset.Group.Name;'
    +   'if(g&&a.Asset.Name&&_kern.indexOf(g)>=0&&!_hatK[g]){Player.Appearance.push(a);_hatK[g]=1;}});'
    // BC zeichnet type-abhängige Layer nur mit Property.TypeRecord (sonst fehlen Teile der Figur).
    // Direkt eingefügte Items haben keins – ExtendedItemInit setzt den Standardtyp, wie beim Laden durch BC/BCX.
    + 'if(typeof ExtendedItemInit==="function")Player.Appearance.forEach(function(_xi){'
    + '  try{if(_xi&&_xi.Asset&&_xi.Asset.Extended)ExtendedItemInit(Player,_xi,false,false);}catch(_xe){}'
    + '});'
    + 'CharacterRefresh(Player,false,false);';
}

// ── Outfit anwenden (Run-Button) ─────────────────────────────
// _oiBuildExecCode steht in outfit-import.js. Hier lag frueher eine zweite,
// gleichnamige Fassung – da index.html outfit-import.js NACH items.js laedt,
// hat sie diese hier immer ueberschrieben und war toter Code. Die Fassungen
// waren nicht gleichwertig (outfit-import.js dekomprimiert LZString und stellt
// die Koerper-Basis wieder her), also ist die tote entfernt statt der aktiven.

function osApplyOutfit(mk, vIdx) {
  if (!_connected) { showStatus('❌ Nicht verbunden', 'error'); return; }
  const v = LSCG_DB[mk]?.versions?.[vIdx];
  if (!v?.code) { showStatus('❌ Kein Code', 'error'); return; }
  bcSend({ type: 'EXEC', code: _oiBuildExecCode(v.code) });
  showStatus('▶ Outfit von ' + (LSCG_DB[mk]?.name ?? mk) + ' wird angewendet…', 'info');
}

// ── Outfit-Code in Zwischenablage kopieren ───────────────────
function osCopyCode(mk, vIdx) {
  const v = LSCG_DB[mk]?.versions?.[vIdx];
  if (!v?.code) { showStatus('❌ Kein Code', 'error'); return; }
  navigator.clipboard.writeText(v.code)
    .then(function() { showStatus('📋 Code kopiert!', 'success'); })
    .catch(function() { showStatus('❌ Kopieren fehlgeschlagen', 'error'); });
}

// ── Als Profil speichern ─────────────────────────────────────
function osSaveOutfitAsProfile(mk, vIdx) {
  const v    = LSCG_DB[mk]?.versions?.[vIdx];
  if (!v?.code) { showStatus('❌ Kein Code', 'error'); return; }
  const entry = LSCG_DB[mk];
  const d     = new Date(v.ts);
  const vNum  = vIdx + 1;
  const def   = (entry?.name ?? mk) + ' v' + vNum;
  const name  = prompt('Profilname:', def);
  if (!name?.trim()) return;
  const trimmed = name.trim();
  if (PROFILES[trimmed] && !confirm('Profil "' + trimmed + '" existiert bereits. Überschreiben?')) return;
  PROFILES[trimmed] = { name: trimmed, date: d.toLocaleDateString('de-DE'), _outfitCode: v.code, items: [] };
  _saveProfiles();
  // Screenshot vom LSCG-Eintrag ins Profil übernehmen (falls vorhanden und Profil noch keins hat). Das LSCG-Bild liegt evtl. noch in
  // der Datenbank → erst holen; ein Profil-Bild, das nur noch nicht geladen ist, zählt als vorhanden und bleibt.
  _lscgBildDann(mk, null, () => {
    const lscgImg = _getLscgScreenshot(mk);
    if (lscgImg && !_hatBild('profile', trimmed)) {
      PROFILE_SCREENSHOTS[trimmed] = lscgImg;
      _saveProfileScreenshots();
      showStatus('✅ Als Profil "' + trimmed + '" gespeichert (inkl. Bild)', 'success');
    } else {
      showStatus('✅ Als Profil "' + trimmed + '" gespeichert', 'success');
    }
  });
}

function toggleOsChar(mk, hdrEl) {
  const el = hdrEl
    ? (typeof hdrEl.closest === 'function' ? hdrEl.closest('.os-char') : hdrEl.parentElement)
    : document.querySelector('[data-mk="' + mk + '"]');
  if (!el) return;
  const nowOpen = el.classList.toggle('open');
  const versDiv = el.querySelector('.os-versions');
  if (versDiv) versDiv.style.display = nowOpen ? 'flex' : 'none';
  if (nowOpen) {
    _osOpenSet.add(String(mk));
    setTimeout(function() { el.scrollIntoView({ behavior:'smooth', block:'nearest' }); }, 50);
  } else {
    _osOpenSet.delete(String(mk));
  }
}

(async () => {
  // LSCG-Bestand ZUERST laden (vor Screenshots/Slots, die bei grossem Bestand
  // Sekunden dauern) – das haelt das Fenster der Lade-Sperre kurz.
  try {
    // FIX: streng lesen – idbGet verschluckt Lesefehler (liefert null), die Sperre im catch unten griff dadurch nie.
    const saved = await (typeof idbGetStreng === 'function' ? idbGetStreng : idbGet)(LSCG_IDB_KEY);
    if (saved && typeof saved === 'object' && Object.keys(saved).length) {
      // Versionsweise zusammenfuehren. Ein  LSCG_DB = saved  haette Outfits
      // verworfen, die waehrend des Ladens vom Scanner hereinkamen.
      const _neu = _lscgMerge(LSCG_DB, saved);
      console.log('[BCU] LSCG-DB geladen:', Object.keys(LSCG_DB).length, 'Spieler,', _neu, 'Versionen ergaenzt');
    }
    _lscgLoaded = true;
    _ladeMarke('LSCG-DB geladen');
    if (_lscgSavePending) { _lscgSavePending = false; _saveLscgDB(); }
  } catch (e) {
    // Sperre bleibt aktiv: lieber neue Scans nicht speichern als den Bestand ueberschreiben
    console.error('[LSCG] Laden fehlgeschlagen – Speichern bleibt gesperrt:', e);
    if (typeof showStatus === 'function') showStatus('❌ LSCG-Outfits konnten nicht geladen werden – Speichern gesperrt, bitte Tool neu laden', 'error');
  }
  await _loadIgnoreSettings();
  const favSaved = await idbGet(LSCG_FAV_KEY);
  if (Array.isArray(favSaved)) _osFavs = new Set(favSaved);
  const ofavSaved = await idbGet(LSCG_OUTFIT_FAV_KEY);
  if (Array.isArray(ofavSaved)) ofavSaved.forEach(k => _osOutfitFavs.add(k)); // add statt ersetzen: ein Klick während des Ladens geht nicht verloren
  // Die LSCG-Bilder laden jetzt unabhängig (siehe _bilderLaden unten) – dieser Ablauf wartet nicht mehr auf über 700 MB
  // Gespeicherte LSCG-Outfit-Slots laden (persistierte Slot-Namen + Codes)
  const slotsSaved = await idbGet(LSCG_SLOTS_KEY);
  if (slotsSaved && typeof slotsSaved === 'object') {
    _lscgSlots = Object.assign({}, slotsSaved, _lscgSlots);
    _rebuildFpMapFromSlots();
    console.log('[BCU] LSCG Slots geladen:', Object.keys(_lscgSlots).length);
  }
  if (Object.keys(LSCG_DB).length) {
    // Fingerprints werden NICHT mehr synchron neu berechnet (blockiert UI bei großer DB).
    // Stattdessen: nur Einträge ohne Fingerprint asynchron füllen.
    const needsFp = [];
    for (const mk of Object.keys(LSCG_DB)) {
      const entry = LSCG_DB[mk];
      if (!entry?.versions) continue;
      for (const v of entry.versions) {
        if (v.code && (v.fingerprint == null || v.fingerprint === '')) needsFp.push(v);
      }
    }
    if (needsFp.length) {
      // Fingerprints in Chunks berechnen (je 5 pro setTimeout-Tick) um UI nicht zu blockieren
      const CHUNK = 5;
      function processChunk(i) {
        const end = Math.min(i + CHUNK, needsFp.length);
        for (let j = i; j < end; j++) {
          needsFp[j].fingerprint = _computeFilteredFp(needsFp[j].code);
        }
        if (end < needsFp.length) {
          setTimeout(() => processChunk(end), 0);
        } else {
          // Dedup + save nach allen Chunks
          for (const mk of Object.keys(LSCG_DB)) {
            if (LSCG_DB[mk]?.versions) _dedupeVersions(LSCG_DB[mk]);
          }
          _saveLscgDB();
          if (_activeTab === 'outfit-scan') renderOutfitScanTab();
        }
      }
      setTimeout(() => processChunk(0), 0);
    }
    console.log('[BCU] LSCG Outfits geladen:', Object.keys(LSCG_DB).length, 'Chars');
  }
  if (_activeTab === 'outfit-scan') renderOutfitScanTab();
})();
// LSCG-Bilder: beim Start nur die Schlüssel; die Bilder einzeln auf Abruf oder gesammelt, wenn das ganze Archiv gebraucht wird
// (bilderVollLaden / bilderAusleihen). Neu aufgenommene Bilder behalten Vorrang (nur auffüllen).
_bildStart('lscg', null, function (ok) {
  if (ok) { console.log('[BCU] LSCG Screenshots geladen:', Object.keys(LSCG_SCREENSHOTS).length); _ladeMarke('LSCG-Bilder geladen'); }
});

async function _saveLscgDB() {
  // Vor dem Laden nur vormerken – siehe _lscgLoaded
  if (!_lscgLoaded) { _lscgSavePending = true; return; }
  await idbSet(LSCG_IDB_KEY, LSCG_DB);
  // localStorage-Backup absichtlich entfernt: JSON.stringify/parse eines großen LSCG_DB
  // blockiert den UI-Thread. IDB ist zuverlässig genug als primäre Quelle.
}

async function _saveLscgSlots() {
  await idbSet(LSCG_SLOTS_KEY, _lscgSlots);
}

function _rebuildFpMapFromSlots() {
  _lscgFpMap = {};
  for (const [slotName, code] of Object.entries(_lscgSlots)) {
    if (!code) continue;
    const fp = _computeFilteredFp(code);
    if (!fp) continue;
    if (!_lscgFpMap[fp]) _lscgFpMap[fp] = [];
    _lscgFpMap[fp].push(slotName);
  }
}

// ── Export / Import je Bereich (nur LSCG-Outfits bzw. nur MBS Wheel) ─────────
// Eigene Datei nur mit diesem Bereich samt Bildern, aufgebaut wie das Gesamt-Backup (nur dessen Felder): so liest sie auch
// "Gesamt-Backup einspielen", und große Dateien werden stückweise gelesen. Dieselben Funktionen nutzen der jeweilige Tab
// und Einstellungen → Einzelne Bereiche. Beim Import wird nur ergänzt.
const _BEREICH_FELDER = {
  lscg:  ['lscgDB', 'lscgFavs', 'lscgOutfitFavs', 'lscgScreenshots'],
  wheel: ['mbsWheel', 'mbsWheelFavs', 'mbsWheelOutfitFavs', 'mbsWheelShots'],
};
function _bereichGeladen(art) { return art === 'lscg' ? _lscgLoaded : _mbsWheelLoaded; }

// Schreibt die Bereichsdatei. daten() und meldung() laufen, während die Bilder geliehen sind.
async function _bereichSpeichern(art, titel, dateiname, daten, meldung) {
  if (!_bereichGeladen(art)) { showStatus('⏳ ' + titel + ' werden noch geladen – bitte gleich noch einmal versuchen', 'info'); return; }
  // Die Datei enthält alle Bilder des Bereichs → das Archiv für die Dauer des Exports leihen (danach wieder frei)
  if (!_bildFertig[art]) showStatus('⏳ Die Bilder werden geladen – der Export wartet darauf…', 'info');
  const leihe = await bilderAusleihen([art]);
  try {
    if (!leihe.ok && !confirm('Nicht alle Bilder konnten gelesen werden – der Export wäre unvollständig.\n\nTrotzdem exportieren?')) return;
    const payload = Object.assign({ _meta: { exportedAt: new Date().toISOString(), version: 4, tool: 'BC Konfigurator – ' + titel, bereich: art } }, daten());
    // Stückweise statt ein Riesen-String (V8-Grenze ~512 MB, die Bilder allein liegen darüber)
    const blob = new Blob(_jsonParts(payload), { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = dateiname + new Date().toISOString().slice(0, 10) + '.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    showStatus(meldung(), 'success');
  } catch (e) { showStatus('❌ Export fehlgeschlagen: ' + e.message, 'error'); }
  finally { leihe.zurueck(); }
}

// Beim Lesen großer Dateien behalten: nur die Felder des Bereichs (auch unter daten/geaendert/komplett) und die früheren Tab-Formate
function _bereichPfad(art) {
  const felder = _BEREICH_FELDER[art].concat('_meta', art === 'wheel' ? ['type', 'data', 'favs', 'outfitFavs', 'shots'] : []);
  return p => {
    const rest = p.replace(/^(?:daten|geaendert|komplett)(?:\.|$)/, '');
    if (!rest) return true;
    const kopf = rest.split(/[.[]/)[0];
    return felder.includes(kopf) || (art === 'lscg' && /^\d+$/.test(kopf));
  };
}

// Liest eine Datei für einen Bereich: Bereichsdatei, Gesamt-/Auto-Backup oder das frühere Format des Tabs.
// Bilder gehen an den Einspieler (nur ergänzen). null = nicht lesbar für diesen Bereich.
async function _bereichLesen(file, art, bilder) {
  let d = null;
  if (!(file.size > 100 * 1024 * 1024)) {
    try { d = JSON.parse(await file.text()); }
    catch (e) { if (!(e instanceof RangeError)) throw e; }
  }
  if (!d) d = await _backupDateiParsen(file, (fertig, gesamt) => {
    if (gesamt) showStatus('⏳ Datei wird gelesen… ' + Math.floor(fertig / gesamt * 100) + '%', 'info');
  }, bilder, _bereichPfad(art));
  if (!d || typeof d !== 'object' || Array.isArray(d)) return null;
  if (d._meta) {
    const sammler = _backupSammler();
    sammler.add(d);
    d = sammler.ergebnis();
  } else if (art === 'wheel') {
    if (d.type === 'BCU_WHEEL_OUTFIT') return d;
    if (d.type !== 'BCU_WHEEL_DB' || !Array.isArray(d.data)) return null;
    d = { mbsWheel: d.data, mbsWheelFavs: d.favs, mbsWheelOutfitFavs: d.outfitFavs, mbsWheelShots: d.shots };
  } else {
    d = { lscgDB: d };
  }
  const teil = {};
  for (const k of _BEREICH_FELDER[art]) if (d[k]) teil[k] = d[k];
  await _bilderAbzweigen(teil, bilder);
  await bilder.flush();
  return teil;
}

function _bereichDateiWaehlen(art, titel, einspielen) {
  const input  = document.createElement('input');
  input.type   = 'file';
  input.accept = '.json,application/json';
  input.onchange = async function(e) {
    const file = e.target.files[0];
    if (!file) return;
    try {
      // Erst wenn Bestand und Bild-Schlüssel bekannt sind, lässt sich sicher "nur ergänzen"
      if (!_bereichGeladen(art) || !_bildExistenzSicher(art)) {
        showStatus('⏳ ' + titel + ' werden noch geladen – bitte gleich noch einmal versuchen', 'info');
        return;
      }
      const bilder = _bildEinspieler();
      const teil = await _bereichLesen(file, art, bilder);
      await einspielen(teil, bilder.neu[art]);
    } catch (err) {
      showStatus('❌ Import fehlgeschlagen: ' + err.message, 'error');
    }
  };
  input.click();
}

function exportLscgDB() {
  const chars = Object.keys(LSCG_DB).length;
  if (!chars && _lscgLoaded) { showStatus('⚠️ Keine LSCG Outfits zum Exportieren', 'info'); return; }
  return _bereichSpeichern('lscg', 'LSCG-Outfits', 'lscg_outfits_',
    () => ({ lscgDB: LSCG_DB, lscgFavs: [..._osFavs], lscgOutfitFavs: [..._osOutfitFavs], lscgScreenshots: LSCG_SCREENSHOTS }),
    () => {
      const versionen = Object.values(LSCG_DB).reduce((n, e) => n + (e.versions?.length ?? 0), 0);
      return '✅ Export: ' + chars + ' Chars, ' + versionen + ' Versionen, ' + Object.keys(LSCG_SCREENSHOTS).length + ' Bilder';
    });
}

function importLscgDB() {
  _bereichDateiWaehlen('lscg', 'LSCG-Outfits', async function(teil, bilderNeu) {
    const quelle = Object.fromEntries(Object.entries(teil?.lscgDB || {}).filter(([, e]) => e && Array.isArray(e.versions)));
    if (!Object.keys(quelle).length && !bilderNeu) { showStatus('❌ Keine LSCG-Outfits in der Datei', 'error'); return; }
    for (const [mk, e] of Object.entries(quelle)) if (!e.name) e.name = mk;
    const neueChars = Object.keys(quelle).filter(mk => !LSCG_DB[mk]).length;
    const neu = _lscgMerge(LSCG_DB, quelle);   // nur ergänzen: nichts Vorhandenes wird ersetzt oder entfernt
    if (teil.lscgFavs?.length) { teil.lscgFavs.forEach(k => _osFavs.add(k)); idbSet(LSCG_FAV_KEY, [..._osFavs]); }
    if (teil.lscgOutfitFavs?.length) { teil.lscgOutfitFavs.forEach(k => _osOutfitFavs.add(k)); idbSet(LSCG_OUTFIT_FAV_KEY, [..._osOutfitFavs]); }
    if (await idbSet(LSCG_IDB_KEY, LSCG_DB) === false) return;   // der Speicherfehler wird von der Speicher-Funktion gemeldet
    if (_activeTab === 'outfit-scan') renderOutfitScanTab();
    showStatus('✅ Import: +' + neueChars + ' neue Chars, +' + neu + ' Versionen' + (bilderNeu ? ', +' + bilderNeu + ' Bilder' : ''), 'success');
  });
}

// ══════════════════════════════════════════════════════
//  TIMER & LOCK DASHBOARD
// ══════════════════════════════════════════════════════

let _locksData        = null;   // latest scan results array
let _locksInterval    = null;   // setInterval id for countdown ticks
let _locksEditOpen    = null;   // 'mk:group' of currently open edit-existing panel
let _locksApplyOpen   = null;   // 'mk:group' of currently open apply-new-lock panel
let _locksShowLockable = new Set();  // mk keys where "lockable items" section is expanded

// Lock type metadata ──────────────────────────────────
// hasHint: lock stores a hint text (shown alongside password input)
const _LOCK_META = {
  'MetalPadlock':             { icon:'🔒',   label:'Metall',             hasTimer:false, hasPw:false, hasCombo:false, hasHint:false },
  'ExclusivePadlock':         { icon:'🔐',   label:'Exklusiv',           hasTimer:false, hasPw:false, hasCombo:false, hasHint:false },
  'IntricatePadlock':         { icon:'🔒✨', label:'Intricate',          hasTimer:false, hasPw:false, hasCombo:false, hasHint:false },
  'HighSecurityPadlock':      { icon:'🛡️',   label:'High Security',      hasTimer:false, hasPw:true,  hasCombo:false, hasHint:false },
  'PandoraPadlock':           { icon:'📦',   label:'Pandora',            hasTimer:false, hasPw:false, hasCombo:false, hasHint:false },
  'MistressPadlock':          { icon:'🎭',   label:'Mistress',           hasTimer:false, hasPw:false, hasCombo:false, hasHint:false },
  'LoversPadlock':            { icon:'💕',   label:'Lover',              hasTimer:false, hasPw:false, hasCombo:false, hasHint:false },
  'OwnerPadlock':             { icon:'👑',   label:'Owner',              hasTimer:false, hasPw:false, hasCombo:false, hasHint:false },
  'FiveMinutesPadlock':       { icon:'⏱️5m', label:'5 Minuten (alt)',    hasTimer:true,  hasPw:false, hasCombo:false, hasHint:false },
  'CombinationPadlock':       { icon:'🔢',   label:'Kombination',        hasTimer:false, hasPw:false, hasCombo:true,  hasHint:false },
  'SafewordPadlock':          { icon:'⚡',   label:'Safeword',           hasTimer:false, hasPw:true,  hasCombo:false, hasHint:false },
  'PasswordPadlock':          { icon:'🔑',   label:'Passwort',           hasTimer:false, hasPw:true,  hasCombo:false, hasHint:true  },
  'MistressTimerPadlock':     { icon:'🎭⏱️', label:'Mistress Timer',     hasTimer:true,  hasPw:false, hasCombo:false, hasHint:false },
  'LoversTimerPadlock':       { icon:'💕⏱️', label:'Lover Timer',        hasTimer:true,  hasPw:false, hasCombo:false, hasHint:false },
  'OwnerTimerPadlock':        { icon:'👑⏱️', label:'Owner Timer',        hasTimer:true,  hasPw:false, hasCombo:false, hasHint:false },
  'TimerPasswordPadlock':     { icon:'⏱️🔑', label:'Timer + PW',         hasTimer:true,  hasPw:true,  hasCombo:false, hasHint:true  },
  'Best Friend Padlock':      { icon:'👫',   label:'Best Friend',        hasTimer:false, hasPw:false, hasCombo:false, hasHint:false },
  'Best Friend Timer Padlock':{ icon:'👫⏱️', label:'BF Timer',           hasTimer:true,  hasPw:false, hasCombo:false, hasHint:false },
  'FamilyPadlock':            { icon:'👨‍👩‍👧', label:'Family',             hasTimer:false, hasPw:false, hasCombo:false, hasHint:false },
  '淫纹锁LuziPadlock':         { icon:'🌸',   label:'Lewd Crest',         hasTimer:false, hasPw:false, hasCombo:false, hasHint:false },
  'LewdCrestPadlock':         { icon:'🌸',   label:'Lewd Crest (alt)',   hasTimer:false, hasPw:false, hasCombo:false, hasHint:false },
  'DeviousPadlock':           { icon:'😈',   label:'Devious (DOGS)',     hasTimer:true,  hasPw:false, hasCombo:false, hasHint:false, hasKeyHolder:true },
  'HeartPadlock':             { icon:'❤️',   label:'Heart',              hasTimer:false, hasPw:false, hasCombo:false, hasHint:false },
  // Legacy / BC standalone timer
  'TimerPadlock':             { icon:'⏱️',   label:'Timer',              hasTimer:true,  hasPw:false, hasCombo:false, hasHint:false },
};
function _lockMeta(type) {
  return _LOCK_META[type] || { icon:'🔒', label: type || 'Lock', hasTimer:false, hasPw:false, hasCombo:false, hasHint:false };
}

// Countdown helpers ───────────────────────────────────
function _pad2(n) { return n < 10 ? '0' + n : String(n); }
function _formatLockCountdown(ms) {
  if (ms == null) return '—';
  if (ms <= 0) return '⌛ Abgelaufen';
  const s   = Math.floor(ms / 1000);
  const d   = Math.floor(s / 86400);
  const h   = Math.floor((s % 86400) / 3600);
  const m   = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (d > 0) return d + 'd ' + _pad2(h) + ':' + _pad2(m) + ':' + _pad2(sec);
  return _pad2(h) + ':' + _pad2(m) + ':' + _pad2(sec);
}

// Compute remaining ms from lock data ─────────────────
// BC stores RemoveTimer as epoch-ms (Date.now() + duration)
// TimerReal is also epoch-ms (set by the padlock item itself)
function _locksRemainingMs(lock) {
  const now = Date.now();
  // TimerReal: epoch ms
  if (lock.timerReal != null) {
    const rem = lock.timerReal - now;
    if (rem > -86400000 && rem < 8 * 86400000) return rem;
  }
  // RemoveTimer: try as epoch ms first
  if (lock.removeTimer != null) {
    const remMs = lock.removeTimer - now;
    if (remMs > -86400000 && remMs < 8 * 86400000) return remMs;
    // Fallback: try as epoch seconds
    const remS = lock.removeTimer * 1000 - now;
    if (remS > -86400000 && remS < 8 * 86400000) return remS;
  }
  return null;
}

// Countdown interval ──────────────────────────────────
function _startLocksTimer() {
  if (_locksInterval) return;
  _locksInterval = setInterval(function() {
    if (_activeTab !== 'locks') { _stopLocksTimer(); return; }
    document.querySelectorAll('.lk-countdown[data-expires]').forEach(function(el) {
      const exp = parseInt(el.dataset.expires);
      const rem = exp - Date.now();
      el.textContent = _formatLockCountdown(rem);
      el.className = 'lk-countdown' +
        (rem <= 0 ? ' lk-expired' : rem < 3600000 ? ' lk-warn' : rem < 14400000 ? ' lk-soon' : '');
    });
  }, 1000);
}
function _stopLocksTimer() {
  if (_locksInterval) { clearInterval(_locksInterval); _locksInterval = null; }
}

// Scan ────────────────────────────────────────────────
function scanLocks() {
  if (!_connected) { showStatus('❌ Nicht verbunden mit BC', 'error'); return; }
  bcSend({ type: 'GET_LOCKS' });
  showStatus('⏳ Scanne Locks…', 'info');
}

function _handleLocksData(data) {
  if (data.err) { showStatus('❌ Lock-Scan: ' + data.err, 'error'); return; }
  _locksData  = data.results ?? [];
  const total = _locksData.reduce(function(n, c) { return n + c.locks.length; }, 0);
  const chars = _locksData.filter(function(c) { return c.locks.length > 0; }).length;
  showStatus('🔒 ' + total + ' Lock(s) bei ' + chars + ' Char(s)', 'success');
  if (_activeTab === 'locks') { renderLocksTab(); _startLocksTimer(); }
}

// Render ──────────────────────────────────────────────
function renderLocksTab() {
  const body = document.getElementById('locksBody');
  if (!body) return;
  if (!_locksData) {
    body.innerHTML = '<div class="lk-empty">▶ Scannen um alle aktiven Locks anzuzeigen</div>';
    return;
  }
  // Show chars that have at least one lock OR at least one lockable item
  const visible = _locksData.filter(function(c) {
    return c.locks.length > 0 || (c.lockable ?? []).length > 0;
  });
  if (!visible.length) {
    body.innerHTML = '<div class="lk-empty">🔓 Keine aktiven Locks und keine lockbaren Items im Raum</div>';
    return;
  }
  body.innerHTML = visible.map(_buildLocksCharHtml).join('');
}

function _buildLocksCharHtml(char) {
  const mk           = String(char.memberNumber);
  const showLockable = _locksShowLockable.has(mk);
  const lockableCnt  = (char.lockable ?? []).length;
  const nameHtml = escHtml(char.name)
    + (char.nickname ? ' <span class="lk-nick">„' + escHtml(char.nickname) + '"</span>' : '')
    + (char.isPlayer ? ' <span class="lk-self-badge">ICH</span>' : '');
  const cards = char.locks.map(function(lock) { return _buildLockCardHtml(mk, lock, char.isPlayer); }).join('');
  const lockableSection = lockableCnt
    ? ('<div class="lk-lockable-wrap' + (showLockable ? ' open' : '') + '">'
       + '<button class="lk-lockable-toggle" onclick="toggleLockableSection(\'' + mk + '\')">'
       + '🔓 ' + lockableCnt + ' lockbar ' + (showLockable ? '▲' : '▼')
       + '</button>'
       + (showLockable ? _buildLockableSectionHtml(mk, char.lockable) : '')
       + '</div>')
    : '';
  return '<div class="lk-char-block">'
    + '<div class="lk-char-hdr">'
    + '<span class="lk-char-name">' + nameHtml + '</span>'
    + '<span class="lk-char-num">#' + mk + '</span>'
    + (char.locks.length ? '<span class="lk-char-cnt">' + char.locks.length + ' Lock(s)</span>' : '')
    + '</div>'
    + (cards ? '<div class="lk-grid">' + cards + '</div>' : '')
    + lockableSection
    + '</div>';
}

function _buildLockCardHtml(mk, lock, isPlayer) {
  const meta      = _lockMeta(lock.lockType);
  const remMs     = meta.hasTimer ? _locksRemainingMs(lock) : null;
  const expiresTs = (remMs != null) ? (Date.now() + remMs) : null;
  const editKey   = mk + ':' + lock.group;
  const isEditing = _locksEditOpen === editKey;
  const slotLabel = escHtml(lock.assetDesc || lock.asset);
  const craftLabel = lock.craftName ? ' <span class="lk-craft">(' + escHtml(lock.craftName) + ')</span>' : '';
  const lockerStr = lock.lockerName
    ? escHtml(lock.lockerName) + (lock.lockerNum != null ? ' <span class="lk-lnum">#' + lock.lockerNum + '</span>' : '')
    : '—';

  let timerHtml = '';
  if (meta.hasTimer) {
    if (expiresTs != null) {
      const initText = _formatLockCountdown(remMs);
      const colorCls = remMs <= 0 ? 'lk-expired' : remMs < 3600000 ? 'lk-warn' : remMs < 14400000 ? 'lk-soon' : '';
      timerHtml = '<div class="lk-row"><span class="lk-row-lbl">⏱ Timer</span>'
        + '<span class="lk-countdown ' + colorCls + '" data-expires="' + expiresTs + '">' + initText + '</span>'
        + '</div>';
    } else {
      timerHtml = '<div class="lk-row"><span class="lk-row-lbl">⏱ Timer</span><span class="lk-val lk-dim">—</span></div>';
    }
  }

  let pwHtml = '';
  if (meta.hasPw) {
    pwHtml = '<div class="lk-row"><span class="lk-row-lbl">🔑 PW</span>'
      + '<span class="lk-pw-val">' + (lock.password ? escHtml(lock.password) : '<span class="lk-dim">—</span>') + '</span>'
      + '</div>'
      + (lock.hint ? '<div class="lk-row"><span class="lk-row-lbl">💬</span><span class="lk-val lk-dim">' + escHtml(lock.hint) + '</span></div>' : '');
  }
  if (meta.hasCombo) {
    pwHtml = '<div class="lk-row"><span class="lk-row-lbl">🔢 Kombi</span>'
      + '<span class="lk-pw-val">' + (lock.combination ? escHtml(lock.combination) : '<span class="lk-dim">—</span>') + '</span>'
      + '</div>';
  }

  const editPanel = isEditing ? _buildLockEditHtml(mk, lock, meta, isPlayer) : '';

  return '<div class="lk-card' + (isEditing ? ' lk-card-editing' : '') + '" id="lkcard-' + escHtml(editKey.replace(':','_')) + '">'
    + '<div class="lk-card-hdr">'
    + '<span class="lk-badge">' + meta.icon + '</span>'
    + '<span class="lk-lock-label">' + escHtml(meta.label) + '</span>'
    + '<button class="lk-edit-btn" onclick="toggleLockEdit(\'' + mk + '\',\'' + escJsAttr(lock.group) + '\')" title="Bearbeiten">✏️</button>'
    + '</div>'
    + '<div class="lk-slot">' + slotLabel + craftLabel + '</div>'
    + '<div class="lk-row"><span class="lk-row-lbl">👤 Von</span><span class="lk-val">' + lockerStr + '</span></div>'
    + timerHtml
    + pwHtml
    + (lock.memberList?.length ? '<div class="lk-row"><span class="lk-row-lbl">👥</span><span class="lk-val lk-dim">' + lock.memberList.join(', ') + '</span></div>' : '')
    + editPanel
    + '</div>';
}

function _buildLockEditHtml(mk, lock, meta, isPlayer) {
  const remMs   = meta.hasTimer ? _locksRemainingMs(lock) : null;
  const curH    = remMs != null ? Math.floor(Math.max(0, remMs) / 3600000) : 0;
  const curM    = remMs != null ? Math.floor((Math.max(0, remMs) % 3600000) / 60000) : 0;

  let fields = '';

  if (meta.hasTimer) {
    fields += '<div class="lk-edit-row">'
      + '<span class="lk-edit-lbl">⏱ Neue Zeit</span>'
      + '<div class="lk-edit-inputs">'
      + '<input type="number" class="lk-input lk-edit-h" min="0" max="720" value="' + curH + '" placeholder="0"> <span class="lk-edit-unit">h</span>'
      + '<input type="number" class="lk-input lk-edit-m" min="0" max="59" value="' + curM + '" placeholder="0"> <span class="lk-edit-unit">min</span>'
      + '</div>'
      + '</div>';
  }
  if (meta.hasPw) {
    fields += '<div class="lk-edit-row">'
      + '<span class="lk-edit-lbl">🔑 Passwort</span>'
      + '<input type="text" class="lk-input lk-edit-pw" maxlength="8" value="' + escHtml((lock.password || '').toUpperCase()) + '" placeholder="A–Z max 8" oninput="this.value=this.value.toUpperCase()" style="text-transform:uppercase">'
      + '</div>';
  }
  if (meta.hasHint) {
    fields += '<div class="lk-edit-row">'
      + '<span class="lk-edit-lbl">💬 Hinweis</span>'
      + '<input type="text" class="lk-input lk-edit-hint" maxlength="64" value="' + escHtml(lock.hint || '') + '" placeholder="Hinweis (optional)">'
      + '</div>';
  }
  if (meta.hasCombo) {
    fields += '<div class="lk-edit-row">'
      + '<span class="lk-edit-lbl">🔢 Kombi</span>'
      + '<input type="text" class="lk-input lk-edit-combo" maxlength="4" value="' + escHtml(lock.combination || '') + '" placeholder="0000">'
      + '</div>';
  }
  if (meta.hasKeyHolder) {
    fields += '<div class="lk-edit-row"><span class="lk-edit-lbl">🗝️ Key Holder #</span>'
      + '<input type="number" class="lk-input lk-edit-keyholder" min="0" value="' + (lock.memberListKeys || lock.lockerNum || '') + '" placeholder="MemberNumber">'
      + '</div>';
  }

  if (!fields) {
    fields = '<div class="lk-edit-info">Dieser Lock-Typ hat keine editierbaren Werte.</div>';
  }

  return '<div class="lk-edit-panel" id="lockEdit-' + mk + '-' + escHtml(lock.group) + '">'
    + fields
    + '<div class="lk-edit-actions">'
    + '<button class="btn btn-primary lk-edit-btn-sm" onclick="applyLockEdit(\'' + mk + '\',\'' + escJsAttr(lock.group) + '\')">✅ Anwenden</button>'
    + '<button class="btn lk-edit-btn-sm" onclick="toggleLockEdit(\'' + mk + '\',\'' + escJsAttr(lock.group) + '\')">✕</button>'
    + '</div>'
    + '</div>';
}

// Lockable section ───────────────────────────────────
function toggleLockableSection(mk) {
  const key = String(mk);
  if (_locksShowLockable.has(key)) _locksShowLockable.delete(key);
  else _locksShowLockable.add(key);
  renderLocksTab();
  _startLocksTimer();
}

function _buildLockableSectionHtml(mk, lockableItems) {
  const items = lockableItems.map(function(li) {
    return _buildLockableItemHtml(mk, li);
  }).join('');
  return '<div class="lk-lockable-grid">' + items + '</div>';
}

function _buildLockableItemHtml(mk, li) {
  const editKey  = mk + ':' + li.group;
  const isApply  = _locksApplyOpen === editKey;
  const label    = escHtml(li.assetDesc || li.asset);
  const craft    = li.craftName ? ' <span class="lk-craft">(' + escHtml(li.craftName) + ')</span>' : '';
  const applyPanel = isApply ? _buildLockApplyPanelHtml(mk, li) : '';
  return '<div class="lk-lockable-item' + (isApply ? ' lk-lockable-applying' : '') + '">'
    + '<div class="lk-lockable-top">'
    + '<span class="lk-lockable-name">🔓 ' + label + craft + '</span>'
    + '<span class="lk-lockable-grp">' + escHtml(li.group) + '</span>'
    + '<button class="lk-apply-btn" onclick="toggleApplyLock(\'' + mk + '\',\'' + escJsAttr(li.group) + '\')">'
    + (isApply ? '✕' : '+ Schloss') + '</button>'
    + '</div>'
    + applyPanel
    + '</div>';
}

// List of selectable lock types
const _APPLY_LOCK_TYPES = [
  // ── Immer verfügbar ──────────────────────────────────────────
  { v:'MetalPadlock',              l:'🔒 Metall'                              },
  { v:'ExclusivePadlock',          l:'🔐 Exklusiv'                            },
  { v:'IntricatePadlock',          l:'🔒✨ Intricate'                         },
  { v:'HighSecurityPadlock',       l:'🛡️ High Security'                       },
  { v:'PandoraPadlock',            l:'📦 Pandora'                             },
  { v:'MistressPadlock',           l:'🎭 Mistress'                            },
  { v:'TimerPadlock',              l:'⏱️ Timer (max 5min)'                    },
  { v:'CombinationPadlock',        l:'🔢 Kombination'                         },
  { v:'SafewordPadlock',           l:'⚡ Safeword'                            },
  { v:'PasswordPadlock',           l:'🔑 Passwort'                            },
  { v:'MistressTimerPadlock',      l:'🎭⏱️ Mistress Timer'                    },
  { v:'TimerPasswordPadlock',      l:'⏱️🔑 Timer + Passwort'                  },
  { v:'淫纹锁LuziPadlock',          l:'🌸 Lewd Crest (Mod)'                   },
  { v:'DeviousPadlock',            l:'😈 Devious (DOGS Mod)'                  },
  // ── Nur mit Beziehung / eingeschränkt ────────────────────────
  { v:'LoversPadlock',             l:'💕 Lover  ⚠ nur mit Lover'              },
  { v:'LoversTimerPadlock',        l:'💕⏱️ Lover Timer  ⚠ nur mit Lover'      },
  { v:'OwnerPadlock',              l:'👑 Owner  ⚠ nur wenn Owner'             },
  { v:'OwnerTimerPadlock',         l:'👑⏱️ Owner Timer  ⚠ nur wenn Owner'     },
  { v:'FamilyPadlock',             l:'👨‍👩‍👧 Family  ⚠ nur mit Familie'         },
  { v:'Best Friend Padlock',       l:'👫 Best Friend  ⚠ Mod + Freundschaft'   },
  { v:'Best Friend Timer Padlock', l:'👫⏱️ BF Timer  ⚠ Mod + Freundschaft'    },
  { v:'HeartPadlock',              l:'❤️ Heart  ⚠ Mod erforderlich'            },
];

function _buildLockApplyPanelHtml(mk, li) {
  const defType = 'MetalPadlock';
  const defMeta = _lockMeta(defType);
  const opts = _APPLY_LOCK_TYPES.map(function(o) {
    return '<option value="' + o.v + '"' + (o.v === defType ? ' selected' : '') + '>' + o.l + '</option>';
  }).join('');
  return '<div class="lk-apply-panel" id="lockApply-' + mk + '-' + escHtml(li.group) + '">'
    + '<div class="lk-edit-row">'
    + '<span class="lk-edit-lbl">🔒 Typ</span>'
    + '<select class="lk-apply-type" onchange="_onLockTypeChange(\'' + mk + '\',\'' + escJsAttr(li.group) + '\')">'
    + opts + '</select>'
    + '</div>'
    + '<div class="lk-edit-row lk-apply-timer-row" style="display:' + (defMeta.hasTimer ? '' : 'none') + '">'
    + '<span class="lk-edit-lbl">⏱ Zeit</span>'
    + '<div class="lk-edit-inputs">'
    + '<input type="number" class="lk-input lk-edit-h" min="0" max="720" value="0" placeholder="0"> <span class="lk-edit-unit">h</span>'
    + '<input type="number" class="lk-input lk-edit-m" min="0" max="59"  value="0" placeholder="0"> <span class="lk-edit-unit">min</span>'
    + '</div></div>'
    + '<div class="lk-edit-row lk-apply-pw-row" style="display:' + (defMeta.hasPw ? '' : 'none') + '">'
    + '<span class="lk-edit-lbl">🔑 PW</span>'
    + '<input type="text" class="lk-input lk-apply-pw" maxlength="8" placeholder="A–Z max 8" oninput="this.value=this.value.toUpperCase()" style="text-transform:uppercase">'
    + '</div>'
    + '<div class="lk-edit-row lk-apply-hint-row" style="display:' + (defMeta.hasHint ? '' : 'none') + '">'
    + '<span class="lk-edit-lbl">💬 Hinweis</span>'
    + '<input type="text" class="lk-input lk-apply-hint" maxlength="64" placeholder="Hinweis (optional)">'
    + '</div>'
    + '<div class="lk-edit-row lk-apply-combo-row" style="display:' + (defMeta.hasCombo ? '' : 'none') + '">'
    + '<span class="lk-edit-lbl">🔢 Kombi</span>'
    + '<input type="text" class="lk-input lk-apply-combo" maxlength="4" placeholder="0000">'
    + '</div>'
    + '<div class="lk-edit-actions">'
    + '<button class="btn btn-primary lk-edit-btn-sm" onclick="applyNewLock(\'' + mk + '\',\'' + escJsAttr(li.group) + '\')">🔒 Sperren</button>'
    + '<button class="btn lk-edit-btn-sm" onclick="toggleApplyLock(\'' + mk + '\',\'' + escJsAttr(li.group) + '\')">✕</button>'
    + '</div>'
    + '</div>';
}

// Called when lock-type dropdown changes — show/hide relevant input rows without re-render
function _onLockTypeChange(mk, group) {
  const panel = document.getElementById('lockApply-' + mk + '-' + group);
  if (!panel) return;
  const lockType = panel.querySelector('.lk-apply-type')?.value;
  if (!lockType) return;
  const meta = _lockMeta(lockType);
  panel.querySelectorAll('.lk-apply-timer-row').forEach(function(el){ el.style.display = meta.hasTimer ? '' : 'none'; });
  const pwRow    = panel.querySelector('.lk-apply-pw-row');
  const hintRow  = panel.querySelector('.lk-apply-hint-row');
  const comboRow = panel.querySelector('.lk-apply-combo-row');
  if (pwRow)    pwRow.style.display    = meta.hasPw    ? '' : 'none';
  if (hintRow)  hintRow.style.display  = meta.hasHint  ? '' : 'none';
  if (comboRow) comboRow.style.display = meta.hasCombo ? '' : 'none';

  // TimerPadlock: Standard auf 0h 5min setzen
  if (meta.hasTimer) {
    const hEl = panel.querySelector('.lk-edit-h');
    const mEl = panel.querySelector('.lk-edit-m');
    if (hEl && mEl && parseInt(hEl.value) === 0 && parseInt(mEl.value) === 0) {
      if (lockType === 'TimerPadlock') { hEl.value = '0'; mEl.value = '5'; }
      else                             { hEl.value = '1'; mEl.value = '0'; }
    }
  }
}

function toggleApplyLock(mk, group) {
  const key = mk + ':' + group;
  _locksApplyOpen = (_locksApplyOpen === key) ? null : key;
  renderLocksTab();
  _startLocksTimer();
}

function applyNewLock(mk, group) {
  if (!_connected) { showStatus('❌ Nicht verbunden', 'error'); return; }
  const panel = document.getElementById('lockApply-' + mk + '-' + group);
  if (!panel) return;

  const lockType = panel.querySelector('.lk-apply-type')?.value;
  if (!lockType) { showStatus('⚠️ Kein Lock-Typ ausgewählt', 'info'); return; }

  const meta    = _lockMeta(lockType);
  const hEl     = panel.querySelector('.lk-edit-h');
  const mEl     = panel.querySelector('.lk-edit-m');
  const pwEl    = panel.querySelector('.lk-apply-pw');
  const hintEl  = panel.querySelector('.lk-apply-hint');
  const comboEl = panel.querySelector('.lk-apply-combo');

  let timerSec = (meta.hasTimer && hEl && mEl) ? (parseInt(hEl.value || 0) * 3600 + parseInt(mEl.value || 0) * 60) : 0;
  const password = (meta.hasPw    && pwEl)    ? (pwEl.value    || '') : null;
  const hint     = (meta.hasHint  && hintEl)  ? (hintEl.value  || '') : null;
  const combo    = (meta.hasCombo && comboEl) ? (comboEl.value || '') : null;

  // TimerPadlock: max 5 Minuten
  if (lockType === 'TimerPadlock' && timerSec > 300) {
    timerSec = 300;
    showStatus('⚠️ TimerPadlock max 5 Min – auf 5 Min gesetzt', 'info');
  }

  // Passwort-Validierung: 8 Großbuchstaben A-Z
  if (meta.hasPw && password !== null && password !== '') {
    const pwUpper = password.toUpperCase();
    if (!/^[A-Z]{1,8}$/.test(pwUpper)) {
      showStatus('❌ Passwort: max 8 Großbuchstaben (A-Z), keine Zahlen/Sonderzeichen', 'error'); return;
    }
    if (pwEl) pwEl.value = pwUpper; // auto-uppercase
  }

  // Kombination: 4 Ziffern
  if (meta.hasCombo && combo !== null && combo !== '') {
    if (!/^\d{4}$/.test(combo)) {
      showStatus('❌ Kombination: exakt 4 Ziffern (0000–9999)', 'error'); return;
    }
  }

  const mkNum = parseInt(mk);
  const expMs = timerSec > 0 ? (Date.now() + timerSec * 1000) : 0;
  const hasExtras = timerSec > 0 || password !== null || hint !== null || combo !== null;

  // ── Phase 1: Strip + Re-equip + Lock (wie Outfit-System) ────────────────
  // BC Anti-Cheat blockt "Lock erscheint plötzlich auf vorhandenem Item" als Diff.
  // Lösung: Item entfernen, neu anlegen (mit Farben/Craft erhalten), dann Lock drauf.
  // BC sieht "neues Item mit Lock" → valide Operator-Aktion → kein Anti-Cheat Block.
  let code = '(function(){\ntry{\n';
  code += 'var C=(ChatRoomCharacter||[]).find(function(c){return c.MemberNumber===' + mkNum + ';});\n';
  code += 'if(!C&&Player.MemberNumber===' + mkNum + ')C=Player;\n';
  code += 'if(!C){throw new Error("Char #' + mkNum + ' nicht gefunden");}\n';
  code += 'var _item=InventoryGet(C,' + JSON.stringify(group) + ');\n';
  code += 'if(!_item){throw new Error("Item nicht gefunden: ' + group + '");}\n';
  // Snapshot: asset name, colors, craft, typeRecord, props (ohne Lock-Properties)
  code += 'var _assetName=_item.Asset.Name;\n';
  code += 'var _color=_item.Color;\n';
  code += 'var _craft=_item.Craft??null;\n';
  code += 'var _tr=_item.Property?.TypeRecord??null;\n';
  code += 'var _type=_item.Property?.Type??null;\n';
  code += 'var _props={};\n';
  code += 'if(_item.Property){\n';
  code += '  var _skipKeys=["LockedBy","LockMemberNumber","Password","CombinationNumber","Hint","LockSet","RemoveTimer","TimerReal","ShowTimer","SelfUnlock","MemberNumberList","RemoveItem"];\n';
  code += '  Object.keys(_item.Property).forEach(function(k){if(!_skipKeys.includes(k))_props[k]=_item.Property[k];});\n';
  code += '}\n';
  // Strip + re-equip
  code += 'InventoryRemove(C,' + JSON.stringify(group) + ',false);\n';
  code += 'InventoryWear(C,_assetName,' + JSON.stringify(group) + ',_color,0,Player.MemberNumber,_craft);\n';
  code += 'var _newItem=InventoryGet(C,' + JSON.stringify(group) + ');\n';
  code += 'if(!_newItem){throw new Error("Re-equip fehlgeschlagen");}\n';
  code += '_newItem.Property=Object.assign({},_props);\n';
  code += 'if(_tr){_newItem.Property.TypeRecord=_tr;_newItem.Property.Type=_type??"";};\n';
  // Lock drauf
  code += 'if(!Player.Inventory.some(function(i){return i.Asset&&i.Asset.Name===' + JSON.stringify(lockType) + ';})){\n';
  code += '  Player.Inventory.push({Asset:{Name:' + JSON.stringify(lockType) + ',Group:{Name:"ItemMisc"}}});\n';
  code += '}\n';
  code += 'var _lockAsset=Asset.find(function(a){return a.Name===' + JSON.stringify(lockType) + '&&a.Group&&a.Group.Name==="ItemMisc";});\n';
  code += 'if(_lockAsset){InventoryLock(C,_newItem,{Asset:_lockAsset},Player.MemberNumber,true);}\n';
  code += 'else{InventoryLock(C,_newItem,' + JSON.stringify(lockType) + ',Player.MemberNumber);}\n';
  code += 'CharacterRefresh(C);\n';
  code += 'ChatRoomCharacterUpdate(C);\n';
  code += 'console.log("✅ Lock vergeben: ' + lockType + ' → ' + group + '");\n';
  code += '}catch(e){console.error("❌ applyNewLock:",e.message);}\n})();';

  bcSend({ type: 'EXEC', code });
  showStatus('🔒 ' + meta.icon + ' ' + meta.label + ' → ' + group, 'success');
  _locksApplyOpen = null;
  _locksShowLockable.add(String(mk));

  // ── Phase 2 (1.5s later): set timer/pw/hint/combo on the now-valid lock ──
  // The lock is now established and BCX-validated. Modifying its parameters
  // (timer/password/hint) goes through the lenient "edit existing lock" path
  // which doesn't require a pending-change registration.
  if (hasExtras) {
    setTimeout(function() {
      let code2 = '(function(){\ntry{\n';
      code2 += 'var C=(ChatRoomCharacter||[]).find(function(c){return c.MemberNumber===' + mkNum + ';});\n';
      code2 += 'if(!C&&Player.MemberNumber===' + mkNum + ')C=Player;\n';
      code2 += 'if(!C)throw new Error("Char nicht gefunden");\n';
      code2 += 'var _item=InventoryGet(C,' + JSON.stringify(group) + ');\n';
      code2 += 'if(!_item||!_item.Property)throw new Error("Item/Lock nicht gefunden");\n';
      if (timerSec > 0) {
        code2 += '_item.Property.TimerReal=' + expMs + ';\n';
        code2 += '_item.Property.RemoveTimer=' + expMs + ';\n';
        code2 += '_item.Property.ShowTimer=true;\n';
      }
      if (password !== null) {
        code2 += '_item.Property.Password=' + JSON.stringify(password.toUpperCase()) + ';\n';
        code2 += '_item.Property.LockSet=true;\n';
      }
      if (hint  !== null) code2 += '_item.Property.Hint='              + JSON.stringify(hint)  + ';\n';
      if (combo !== null) code2 += '_item.Property.CombinationNumber=' + JSON.stringify(combo) + ';\n';
      code2 += 'setTimeout(function(){\n';
      code2 += '  if(C.MemberNumber===Player.MemberNumber){\n';
      code2 += '    ServerPlayerAppearanceSync();\n';
      code2 += '    ChatRoomCharacterUpdate(C);\n';
      code2 += '  } else {\n';
      // For other chars: send appearance update via ServerSend so server + all clients see it
      code2 += '    ServerSend("ChatRoomCharacterItemUpdate",{MemberNumber:C.MemberNumber,Appearance:C.Appearance.map(function(a){return{Group:a.Asset.Group.Name,Name:a.Asset.Name,Color:a.Color,Property:a.Property};})});\n';
      code2 += '    ChatRoomCharacterUpdate(C);\n';
      code2 += '  }\n';
      code2 += '},300);\n';
      code2 += 'console.log("✅ Lock-Extras gesetzt: ' + group + '");\n';
      code2 += '}catch(e){console.error("❌ Lock-Extras:",e.message);}\n})();';
      bcSend({ type: 'EXEC', code: code2 });
    }, 1500);
  }

  setTimeout(scanLocks, hasExtras ? 3000 : 1600);
}

// FuSam-Mod /lock command — fallback for timer/PW locks that server-validation strips on EXEC
// Format: /lock "MEMBER_NUMBER" LOCK_INDEX  (index = 1-based position in _APPLY_LOCK_TYPES)
function applyFusamLock(mk, group) {
  if (!_connected) { showStatus('❌ Nicht verbunden', 'error'); return; }
  const panel = document.getElementById('lockApply-' + mk + '-' + group);
  if (!panel) return;
  const lockType = panel.querySelector('.lk-apply-type')?.value;
  if (!lockType) { showStatus('⚠️ Kein Lock-Typ ausgewählt', 'info'); return; }
  const lockIdx = _APPLY_LOCK_TYPES.findIndex(function(o){ return o.v === lockType; }) + 1;
  if (!lockIdx) { showStatus('❌ Lock-Typ nicht gefunden', 'error'); return; }
  const mkNum = parseInt(mk);
  const cmd = '/lock "' + mkNum + '" ' + lockIdx;
  const code = '(function(){'
    + 'try{'
    + 'var _cmd=' + JSON.stringify(cmd) + ';'
    + 'if(typeof ChatRoomSendChat==="function"){ChatRoomSendChat(_cmd);}'
    + 'else{ServerSend("ChatRoomChat",{Type:"Chat",Content:_cmd});}'
    + 'console.log("FuSam /lock gesendet:",_cmd);'
    + '}catch(e){console.error("FuSam error:",e.message);}'
    + '})();';
  bcSend({ type: 'EXEC', code });
  showStatus('📩 FuSam: ' + cmd, 'info');
  _locksApplyOpen = null;
  setTimeout(scanLocks, 2000);
}

// Edit actions ────────────────────────────────────────
function toggleLockEdit(mk, group) {
  const key = mk + ':' + group;
  _locksEditOpen = (_locksEditOpen === key) ? null : key;
  renderLocksTab();
  _startLocksTimer();
}

function applyLockEdit(mk, group) {
  if (!_connected) { showStatus('❌ Nicht verbunden', 'error'); return; }
  const panel = document.getElementById('lockEdit-' + mk + '-' + group);
  if (!panel) return;

  const hEl        = panel.querySelector('.lk-edit-h');
  const mEl        = panel.querySelector('.lk-edit-m');
  const pwEl       = panel.querySelector('.lk-edit-pw');
  const hintEl     = panel.querySelector('.lk-edit-hint');
  const comboEl    = panel.querySelector('.lk-edit-combo');
  const keyHolderEl   = panel.querySelector('.lk-edit-keyholder');

  const timerSec   = (hEl && mEl) ? (parseInt(hEl.value || 0) * 3600 + parseInt(mEl.value || 0) * 60) : null;
  const newPw      = pwEl        ? pwEl.value                          : null;
  const newHint    = hintEl      ? hintEl.value                        : null;
  const newCombo   = comboEl     ? comboEl.value                       : null;
  const newKH         = keyHolderEl ? parseInt(keyHolderEl.value || 0) : null;

  // Only set timer if > 0 — 0:0 would expire immediately
  const wantsTimer = (timerSec != null && timerSec > 0);
  const hasPw      = newPw    != null;
  const hasHint    = newHint  != null;
  const hasCombo   = newCombo != null;

  const wantsKH      = (newKH != null && newKH > 0);
  if (!wantsTimer && !hasPw && !hasHint && !hasCombo && !wantsKH) {
    showStatus('⚠️ Nichts zu ändern (Timer muss > 0 sein)', 'info'); return;
  }

  const mkNum  = parseInt(mk);
  const expMs  = wantsTimer ? (Date.now() + timerSec * 1000) : 0;

  // KEY: No CharacterRefresh here — the lock type isn't changing, only its parameters.
  // CharacterRefresh calls the lock's ExtendedItem Init which specifically resets
  // Property.Password (and potentially other fields) back to defaults.  Skipping it
  // avoids the reset.  The sync functions below handle server + room visibility.
  let code = '(function(){\ntry{\n';
  code += 'var C=(ChatRoomCharacter||[]).find(function(c){return c.MemberNumber===' + mkNum + ';});\n';
  code += 'if(!C&&Player.MemberNumber===' + mkNum + ')C=Player;\n';
  code += 'if(!C){throw new Error("Char #' + mkNum + ' nicht gefunden");}\n';
  code += 'var _item=InventoryGet(C,' + JSON.stringify(group) + ');\n';
  code += 'if(!_item||!_item.Property){throw new Error("Item/' + group + ' nicht gefunden");}\n';
  // Set desired properties directly — no CharacterRefresh to avoid property reset
  if (wantsTimer) {
    // RemoveTimer = epoch ms (NOT seconds!) — same as TimerReal
    code += '_item.Property.TimerReal=' + expMs + ';\n';
    code += '_item.Property.RemoveTimer=' + expMs + ';\n';
    code += '_item.Property.ShowTimer=true;\n';
  }
  if (hasPw    && newPw    !== null) code += '_item.Property.Password=' + JSON.stringify(newPw) + ';\n';
  if (hasHint  && newHint  !== null) code += '_item.Property.Hint=' + JSON.stringify(newHint) + ';\n';
  if (hasCombo && newCombo !== null) code += '_item.Property.CombinationNumber=' + JSON.stringify(newCombo) + ';\n';
  if (newKH && newKH > 0) {
    code += '_item.Property.LockMemberNumber=' + newKH + ';\n';
    code += '_item.Property.MemberNumberListKeys=' + JSON.stringify(String(newKH)) + ';\n';
  }
  // Sync with delay — Self: split AccountUpdate + room broadcast to avoid rate-limit
  code += 'setTimeout(function(){\n';
  code += '  if(C.MemberNumber===Player.MemberNumber){ServerPlayerAppearanceSync();setTimeout(function(){ChatRoomCharacterUpdate(C);},600);}';
  code += '  else{ChatRoomCharacterUpdate(C);}\n';
  code += '},600);\n';
  code += 'console.log("✅ Lock aktualisiert: ' + group + '");\n';
  code += '}catch(e){console.error("❌ Lock-Edit Fehler:",e.message);}\n})();';

  bcSend({ type: 'EXEC', code });
  showStatus('✅ Lock aktualisiert', 'success');
  _locksEditOpen = null;
  setTimeout(scanLocks, 1600);
}

function scanOutfits() {
  if (!_connected) { showStatus('❌ Nicht verbunden mit BC', 'error'); return; }
  bcSend({ type: 'GET_OUTFIT_SCAN' });
  bcSend({ type: 'GET_LSCG_OUTFITS' });
  showStatus('⏳ Scanne LSCG Outfits…', 'info');
}

function _handleLscgOutfitsData(data) {
  if (data.err) { console.warn('[BCU] LSCG Outfits:', data.err); return; }
  // Slot-Codes persistieren (damit Badges nach Neustart ohne BC-Verbindung erhalten bleiben)
  let slotsChanged = false;
  for (const [key, info] of Object.entries(data.outfits ?? {})) {
    if (info.code && _lscgSlots[key] !== info.code) {
      _lscgSlots[key] = info.code;
      slotsChanged = true;
    }
  }
  if (slotsChanged) _saveLscgSlots();
  // Fingerprint-Map aus gespeicherten Slots neu aufbauen (non-blocking, da Slots schon gecacht)
  _rebuildFpMapFromSlots();
  if (_activeTab === 'outfit-scan') renderOutfitScanTab();
}

// ── MBS Wheel of Fortune ─────────────────────────────────────────────────────
const _MBS_WHEEL_IDB_KEY  = 'BC_MBS_WHEEL_v1';
const _MBS_WHEEL_FAVS_KEY = 'BC_MBS_WHEEL_FAVS_v1';

let _mbsWheelData    = [];
let _mbsWheelPending = false;
let _mbsWheelSearch  = '';
let _mbsWheelFavs    = new Set();

// IDB laden beim Start
let _mbsWheelLoaded = false;   // erst nach dem IDB-Load darf gespeichert werden
idbGet(_MBS_WHEEL_IDB_KEY).then(function(d) {
  try {
    if (Array.isArray(d) && d.length) {
      // Zusammenfuehren statt ersetzen: kam waehrend des Ladens schon ein
      // Wheel-Scan herein, wuerde  _mbsWheelData = ...  ihn wegwerfen – und
      // gespeichert war er wegen _mbsWheelLoaded auch noch nicht.
      _mbsMerge(_mbsWheelData, _mbsNormRecords(d));
      _mbsWheelLoaded = true;
      // Rueckwirkend aufraeumen: Outfits, die schon unter einem echten
      // Spieler stehen, muessen nicht zusaetzlich im Platzhalter liegen.
      // Betrifft alles, was vor dem Einbau der Selbstheilung gescannt wurde.
      const geheilt = _mbsHealRecovered();
      if (geheilt) {
        _saveMbsWheelData();
        console.info('[Wheel] ' + geheilt + ' doppelte Outfits aus "Wiederhergestellt" entfernt');
      }
      _updateWheelTabBadge();
      if (_activeTab === 'lscg-wheel') _renderMbsWheelTab();
    }
    _mbsWheelLoaded = true;
    _ladeMarke('Wheel-Daten geladen');
  } catch (err) {
    // Nicht als "geladen" markieren: sonst wuerde ein Scan die noch in IDB
    // liegenden Outfits mit einer leeren Liste ueberschreiben.
    console.error('[Wheel] Laden fehlgeschlagen – Speichern gesperrt:', err);
  }
}).catch(function(err) {
  console.error('[Wheel] Laden fehlgeschlagen – Speichern gesperrt:', err);
});
// Favs liegen wie die übrigen Nutzerdaten in IDB. Der localStorage-Stand wird
// einmalig übernommen (die Wheel-Favs waren bei der IDB-Migration übersehen
// worden – als einziger Teil des Wheel-Tabs lagen sie noch im localStorage,
// während Daten und Bilder längst in IDB liegen).
idbGet(_MBS_WHEEL_FAVS_KEY).then(function(d) {
  if (Array.isArray(d)) d.forEach(k => _mbsWheelFavs.add(_mbsNum(k)));
  let ls = null;
  try { ls = JSON.parse(localStorage.getItem(_MBS_WHEEL_FAVS_KEY) || 'null'); } catch {}
  if (Array.isArray(ls)) {
    ls.forEach(k => _mbsWheelFavs.add(_mbsNum(k)));
    _saveMbsWheelFavs();
    try { localStorage.removeItem(_MBS_WHEEL_FAVS_KEY); } catch {}
  }
  if (_mbsWheelFavs.size && _activeTab === 'lscg-wheel') _renderMbsWheelTab();
});

/** memberNumber kommt je nach Quelle als Zahl oder String – vereinheitlichen,
    sonst greift Set.has() nicht und der Stern wirkt „verloren". */
function _mbsNum(v) {
  const n = Number(v);
  return Number.isFinite(n) ? n : v;
}

/** memberNumber in einer Datensatzliste vereinheitlichen. */
function _mbsNormRecords(arr) {
  if (!Array.isArray(arr)) return [];
  for (const r of arr) { if (r) r.memberNumber = _mbsNum(r.memberNumber); }
  return arr;
}

function _saveMbsWheelData() {
  if (!_mbsWheelLoaded) {
    console.warn('[Wheel] Speichern übersprungen: Daten noch nicht geladen.');
    return;
  }
  idbSet(_MBS_WHEEL_IDB_KEY, _mbsWheelData);
}
function _saveMbsWheelFavs() {
  idbSet(_MBS_WHEEL_FAVS_KEY, [..._mbsWheelFavs]);
}

function scanWheelOutfits() {
  if (!_connected) { showStatus('❌ Nicht verbunden', 'error'); return; }
  if (_mbsWheelPending) return;
  _mbsWheelPending = true;
  const st = document.getElementById('wheelScanStatus');
  if (st) st.textContent = '⏳ Scanne…';
  bcSend({ type: 'GET_MBS_WHEEL', _auto: false }, true);
}

function _handleMbsWheelData(data) {
  _mbsWheelPending = false;
  if (data.err) {
    const st = document.getElementById('wheelScanStatus');
    if (st) st.textContent = '❌ ' + data.err;
    return;
  }
  // Merge: neue/aktualisierte Spieler einfügen, bekannte überschreiben, niemand wird gelöscht
  const _room = data.room || null;
  const _ts   = data.ts   || Date.now();
  for (const r of (data.results ?? [])) {
    r.room = _room;
    r.ts   = _ts;
    r.memberNumber = _mbsNum(r.memberNumber);
    const idx = _mbsWheelData.findIndex(x => x.memberNumber === r.memberNumber);
    if (idx >= 0) {
      // firstSeen pro Outfit übernehmen: bekannte behalten ihr Datum, neue = jetzt
      const old = _mbsWheelData[idx];
      for (const o of r.outfits) {
        const prev = old.outfits.find(x => x.name === o.name);
        o.firstSeen = prev?.firstSeen ?? _ts;
      }
      _mbsWheelData[idx] = r;
    } else {
      r.outfits.forEach(o => { o.firstSeen = _ts; });
      _mbsWheelData.push(r);
    }
  }
  const geheilt = _mbsHealRecovered();
  _saveMbsWheelData();
  _updateWheelTabBadge();
  if (_activeTab === 'lscg-wheel') _renderMbsWheelTab();
  if (geheilt) {
    showStatus('✅ ' + geheilt + ' wiederhergestellte Outfit(s) durch echte Daten ersetzt', 'success');
  }
}

/* ── Selbstheilung des Rettungs-Bestands ──────────────────────────────────
   Nach dem Verlust der Wheel-Datenbank wurden die Outfits ohne Spielername,
   ID und Original-Outfitnamen als Platzhalter-Eintrag „Wiederhergestellt"
   zurueckgeschrieben. Taucht ein solches Outfit bei einem Scan mit echten
   Daten wieder auf – erkennbar am identischen Fingerprint – ist die
   namenlose Kopie ueberfluessig und wird entfernt. So loest sich der
   Platzhalter mit der Zeit von selbst auf.                               */
const _MBS_RECOVERY_MN = 0;

function _mbsHealRecovered() {
  const idx = _mbsWheelData.findIndex(x => _mbsNum(x.memberNumber) === _MBS_RECOVERY_MN);
  if (idx < 0) return 0;

  const echte = new Set();
  for (const r of _mbsWheelData) {
    if (_mbsNum(r.memberNumber) === _MBS_RECOVERY_MN) continue;
    for (const o of (r.outfits || [])) echte.add(_mbsOutfitFp(o));
  }
  if (!echte.size) return 0;

  const rec = _mbsWheelData[idx];
  const vorher = (rec.outfits || []).length;
  rec.outfits = (rec.outfits || []).filter(o => !echte.has(_mbsOutfitFp(o)));
  const entfernt = vorher - rec.outfits.length;

  // Platzhalter ganz entfernen, sobald nichts mehr uebrig ist
  if (!rec.outfits.length) _mbsWheelData.splice(idx, 1);
  return entfernt;
}

let _mbsWheelSearchTimer = null;
function mbsWheelSearch(val) {
  clearTimeout(_mbsWheelSearchTimer);
  _mbsWheelSearchTimer = setTimeout(function() {
    _mbsWheelSearch = (val || '').toLowerCase().trim();
    if (_activeTab === 'lscg-wheel') _renderMbsWheelTab();   // Tab inzwischen verlassen: nur den Suchbegriff merken, nicht im Hintergrund neu aufbauen
  }, 200);
}

// Sortierung: 'name' (alphabetisch) oder 'ts' (zuletzt gescannt zuerst)
let _mbsWheelSort = localStorage.getItem('BC_MBS_WHEEL_SORT_v1') || 'name';
function mbsWheelToggleSort() {
  _mbsWheelSort = _mbsWheelSort === 'name' ? 'ts' : 'name';
  try { localStorage.setItem('BC_MBS_WHEEL_SORT_v1', _mbsWheelSort); } catch {}
  _renderMbsWheelTab();
}

// Fingerprint eines Outfits: sortierte group:asset-Liste → erkennt identische Sets
function _mbsOutfitFp(o) {
  return (o.items || []).map(i => i.group + ':' + i.asset).sort().join('|');
}

// Screenshots pro Outfit-Fingerprint (identische Outfits teilen sich das Bild)
let _mbsWheelShots = {};   // fp → dataUrl
const _pendingWheelShot = {}; // reqId → fp
_bildStart('wheel', null, function (ok) {
  if (ok) _ladeMarke('Wheel-Bilder geladen');
  // Karten zeigen die Bilder schon beim Laden (Schlüssel + Einzelabruf); der Abschluss zeichnet nur die "niedrige Auflösung"-Hinweise nach
  if (ok && _activeTab === 'lscg-wheel') _renderMbsWheelTab();
});
function _saveMbsWheelShotsJetzt() { return _screenshotFlush('wheel', _mbsWheelShots); }
/* Wie bei LSCG buendeln - die Stapel-Erzeugung weiter unten laeuft sonst
   pro Bild einmal ueber die ganze Sammlung. */
function _saveMbsWheelShots() {
  _sammelSpeicher.plane('wheelShots', _saveMbsWheelShotsJetzt);
}

function mbsWheelToggleFav(mn) {
  mn = _mbsNum(mn);
  if (_mbsWheelFavs.has(mn)) _mbsWheelFavs.delete(mn);
  else _mbsWheelFavs.add(mn);
  _saveMbsWheelFavs();
  _renderMbsWheelTab();
}

// ── Einzelne Outfits als Favorit ─────────────────────────────────────────────
// Wheel-Outfits haben einen eigenen Namen, und mehrere dürfen GLEICH heißen. Der Schlüssel enthält darum zusätzlich die
// Items (Fingerabdruck): "o2|Spieler|Name|Fingerabdruck". Früher "Spieler|Name" – dann teilten sich gleichnamige Outfits
// einen Stern. Alte Schlüssel werden beim Zeichnen umgesetzt (_mbsFavMigrieren), ohne etwas zu verlieren.
const _MBS_WHEEL_OFAVS_KEY = 'BC_MBS_WHEEL_OFAVS_v1';
let _mbsWheelOutfitFavs = new Set();
function _mbsOutfitFavKey(mn, o) { return 'o2|' + _mbsNum(mn) + '|' + (o.name ?? '') + '|' + _mbsOutfitFp(o); }
function _mbsFavGehoertZu(k, mn) { return String(k).startsWith('o2|' + mn + '|') || String(k).startsWith(mn + '|'); }

// Alte "Spieler|Name"-Favoriten: jedes Outfit dieses Spielers mit diesem Namen bekommt den neuen Schlüssel (so war es
// vorher auch markiert). Passt kein Outfit (Spieler/Outfit nicht geladen), bleibt der alte Schlüssel stehen.
function _mbsFavMigrieren() {
  let geaendert = false;
  for (const k of [..._mbsWheelOutfitFavs]) {
    if (String(k).startsWith('o2|')) continue;
    const i = String(k).indexOf('|');
    if (i < 0) continue;
    const mn = _mbsNum(String(k).slice(0, i)), name = String(k).slice(i + 1);
    const r = _mbsWheelData.find(x => _mbsNum(x.memberNumber) === mn);
    const treffer = (r?.outfits || []).filter(o => o.name === name);
    if (!treffer.length) continue;
    treffer.forEach(o => _mbsWheelOutfitFavs.add(_mbsOutfitFavKey(mn, o)));
    _mbsWheelOutfitFavs.delete(k);
    geaendert = true;
  }
  if (geaendert) _saveMbsWheelOutfitFavs();
}
idbGet(_MBS_WHEEL_OFAVS_KEY).then(function(d) {
  if (Array.isArray(d)) d.forEach(k => _mbsWheelOutfitFavs.add(k));
  let ls = null;
  try { ls = JSON.parse(localStorage.getItem(_MBS_WHEEL_OFAVS_KEY) || 'null'); } catch {}
  if (Array.isArray(ls)) {
    ls.forEach(k => _mbsWheelOutfitFavs.add(k));
    _saveMbsWheelOutfitFavs();
    try { localStorage.removeItem(_MBS_WHEEL_OFAVS_KEY); } catch {}
  }
  if (_mbsWheelOutfitFavs.size && _activeTab === 'lscg-wheel') _renderMbsWheelTab();
});
function _saveMbsWheelOutfitFavs() {
  idbSet(_MBS_WHEEL_OFAVS_KEY, [..._mbsWheelOutfitFavs]);
}
function mbsWheelToggleOutfitFav(mn, oi) {
  mn = _mbsNum(mn);
  const r = _mbsWheelData.find(x => _mbsNum(x.memberNumber) === mn);
  const o = r?.outfits[oi];
  if (!o) return;
  const key = _mbsOutfitFavKey(mn, o);
  if (_mbsWheelOutfitFavs.has(key)) _mbsWheelOutfitFavs.delete(key);
  else _mbsWheelOutfitFavs.add(key);
  _saveMbsWheelOutfitFavs();
  if (!_wheelFavKarteAktualisieren(mn, oi, _mbsWheelOutfitFavs.has(key))) _renderMbsWheelTab();
}

// Nur der Stern dieser Karte ändert sich (kein Neuzeichnen des ganzen Tabs mit allen Bildern); ein neuer Favorit rutscht
// nach vorn in die Reihe seines Spielers. Im Filter "Favoriten" verschwindet die Karte beim Entfernen → dort komplett
// neu zeichnen (Zähler, leere Zeilen). true = erledigt.
function _wheelFavKarteAktualisieren(mn, oi, istFav) {
  if (_mbsWheelFilter === 'fav' && !istFav) return false;
  const body = document.getElementById('wheelOutfitBody');
  if (!body) return false;
  const karte = Array.from(body.querySelectorAll('.os-card[data-mn]')).find(c => c.dataset.mn === String(mn) && c.dataset.oi === String(oi));
  if (!karte) return false;
  const stern = karte.querySelector('.os-card-fav');
  if (stern) { stern.classList.toggle('on', istFav); stern.textContent = istFav ? '⭐' : '☆'; }
  const knopf = karte.querySelector('.os-card-favbtn');
  if (knopf) { knopf.classList.toggle('fav-on', istFav); knopf.textContent = istFav ? '⭐' : '☆'; }
  const reihe = karte.parentElement;
  if (istFav && reihe && reihe.firstChild !== karte) reihe.insertBefore(karte, reihe.firstChild);
  return true;
}

// ── Filter: 'all' | 'fav' (Outfit- oder Spieler-Favoriten) | 'new' (< 48h) ───
const _MBS_WHEEL_NEW_MS = NEU_MS;   // gemeinsame Definition von "Neu" (48 Stunden)
let _mbsWheelFilter = 'all';
function mbsWheelSetFilter(f) {
  _mbsWheelFilter = f;
  _renderMbsWheelTab();
}
function _mbsOutfitIsNew(o) {
  return !!o.firstSeen && (Date.now() - o.firstSeen) < _MBS_WHEEL_NEW_MS;
}

function mbsWheelDeletePlayer(mn) {
  mn = _mbsNum(mn);
  // Wheel-Outfits lassen sich nicht nachscannen – sie entstehen nur, solange
  // der Spieler mit dir im Raum ist. Darum vor dem Loeschen nachfragen.
  const _rec = _mbsWheelData.find(x => _mbsNum(x.memberNumber) === mn);
  if (_rec) {
    const _anz = (_rec.outfits || []).length;
    if (!confirm('⚠️ ' + (_rec.name || ('#' + mn)) + ' mit ' + _anz + ' Outfit'
        + (_anz === 1 ? '' : 's') + ' löschen?\n\nDiese Outfits lassen sich nicht'
        + ' erneut scannen – das geht nur, solange der Spieler mit dir im Raum ist.')) return;
  }
  _mbsWheelData = _mbsWheelData.filter(x => _mbsNum(x.memberNumber) !== mn);
  _mbsWheelFavs.delete(mn);
  for (const k of [..._mbsWheelOutfitFavs]) {
    if (_mbsFavGehoertZu(k, mn)) _mbsWheelOutfitFavs.delete(k);
  }
  _saveMbsWheelData();
  _saveMbsWheelFavs();
  _saveMbsWheelOutfitFavs();
  _renderMbsWheelTab();
}

function _renderMbsWheelTab() {
  const st   = document.getElementById('wheelScanStatus');
  const body = document.getElementById('wheelOutfitBody');
  if (!body) return;

  // Suchfeld nicht überschreiben wenn Nutzer gerade tippt
  const searchEl = document.getElementById('wheelSearchInput');
  if (searchEl && document.activeElement !== searchEl) searchEl.value = _mbsWheelSearch;

  if (!_mbsWheelData.length) {
    if (st) st.textContent = 'Noch keine MBS Wheel-Outfits gesehen.';
    _wheelBeobachterLoesen(body);
    body.innerHTML = '<span style="font-size:.75rem;color:var(--text3);font-style:italic">Noch keine MBS Wheel-Outfits gesehen. Automatischer Scan beim Raum-Beitritt.</span>';
    _updateWheelTabBadge();
    return;
  }

  _mbsFavMigrieren();   // alte "Spieler|Name"-Favoriten auf die eindeutigen Schlüssel umsetzen

  // Suche (auch nach Datum: "02.07" oder "02.07.2026" findet Scans/neue Outfits von dem Tag)
  let visible = _mbsWheelData;
  if (_mbsWheelSearch) {
    const such = _sucheZerlegen(_mbsWheelSearch);
    visible = _mbsWheelData.filter(function(r) {
      const zeiten = [r.ts, ...r.outfits.map(o => o.firstSeen)].filter(Boolean);
      // Die ausgeschriebenen Daten bleiben im Suchtext: auch Teile wie "07.2026" oder "02.0" finden (wie bisher)
      const dates = zeiten
        .map(t => new Date(t).toLocaleDateString('de-DE', {day:'2-digit',month:'2-digit',year:'numeric'}))
        .join(' ');
      const haystack = (r.name + ' ' + r.memberNumber + ' ' + r.outfits.map(o=>o.name).join(' ') + ' ' + dates).toLowerCase();
      return _sucheTrifft(such, haystack, zeiten);
    });
  }

  // Filter (Fav/Neu) auf Outfit-Ebene: pro Spieler Paare [Outfit, Original-Index]
  // — der Original-Index muss erhalten bleiben, weil alle onclick-Handler ihn nutzen
  const entries = visible.map(function(r) {
    let pairs = r.outfits.map((o, oi) => [o, oi]);
    if (_mbsWheelFilter === 'fav') {
      // Nur die einzeln markierten Outfits (der Stern in der Spielerzeile schiebt den Spieler nur nach oben)
      pairs = pairs.filter(([o]) => _mbsWheelOutfitFavs.has(_mbsOutfitFavKey(r.memberNumber, o)));
    } else if (_mbsWheelFilter === 'new') {
      pairs = pairs.filter(([o]) => _mbsOutfitIsNew(o));
    } else if (_mbsWheelFilter === 'withshot') {
      pairs = pairs.filter(([o]) => _hatBild('wheel', _mbsOutfitFp(o)));
    } else if (_mbsWheelFilter === 'noshot') {
      pairs = pairs.filter(([o]) => !_hatBild('wheel', _mbsOutfitFp(o)));
    }
    // Favorisierte Outfits innerhalb des Spielers nach oben
    pairs.sort(function(a, b) {
      const fa = _mbsWheelOutfitFavs.has(_mbsOutfitFavKey(r.memberNumber, a[0]));
      const fb = _mbsWheelOutfitFavs.has(_mbsOutfitFavKey(r.memberNumber, b[0]));
      if (fa !== fb) return fa ? -1 : 1;
      return 0;
    });
    return { r, pairs };
  }).filter(e => e.pairs.length > 0);

  // Sortieren: Spieler-Favoriten zuerst, dann nach gewähltem Modus
  entries.sort(function(a, b) {
    const fa = _mbsWheelFavs.has(_mbsNum(a.r.memberNumber)), fb = _mbsWheelFavs.has(_mbsNum(b.r.memberNumber));
    if (fa !== fb) return fa ? -1 : 1;
    if (_mbsWheelSort === 'ts') return (b.r.ts || 0) - (a.r.ts || 0);
    return (a.r.name || '').localeCompare(b.r.name || '');
  });

  const totalOutfits   = _mbsWheelData.reduce((s,r)=>s+r.outfits.length,0);
  const visibleOutfits = entries.reduce((s,e)=>s+e.pairs.length,0);
  const filtered = _mbsWheelSearch || _mbsWheelFilter !== 'all';
  if (st) st.textContent = _mbsWheelData.length + ' Spieler · ' + totalOutfits + ' Outfits' + (filtered ? ' (Filter: ' + visibleOutfits + ')' : '');
  _updateWheelTabBadge();

  const sortBtn = document.getElementById('wheelSortBtn');
  if (sortBtn) sortBtn.textContent = _mbsWheelSort === 'name' ? '🔤 Name' : '🕐 Zuletzt';

  // Filter-Chips markieren
  [['wheelFilterAll','all'],['wheelFilterFav','fav'],['wheelFilterNew','new'],['wheelFilterWithshot','withshot'],['wheelFilterNoshot','noshot']].forEach(function([id, f]) {
    const el = document.getElementById(id);
    if (!el) return;
    const on = _mbsWheelFilter === f;
    el.style.background  = on ? 'var(--accent, var(--yellow))' : '';
    el.style.color       = on ? '#000' : '';
    el.style.fontWeight  = on ? '700' : '';
  });

  if (!entries.length) {
    const why = _mbsWheelFilter === 'fav' ? 'Keine Favoriten' : _mbsWheelFilter === 'new' ? 'Nichts Neues (48h)'
      : _mbsWheelFilter === 'withshot' ? 'Keine Outfits mit Bild' : _mbsWheelFilter === 'noshot' ? 'Alle Outfits haben ein Bild'
      : 'Keine Ergebnisse für „' + escHtml(_mbsWheelSearch) + '"';
    _wheelBeobachterLoesen(body);
    body.innerHTML = '<span style="font-size:.75rem;color:var(--text3);font-style:italic">' + why + '</span>';
    return;
  }

  // Duplikat-Map über ALLE Daten: fp → [{mn, name}]
  const fpMap = {};
  for (const r of _mbsWheelData) {
    r.outfits.forEach(function(o) {
      const fp = _mbsOutfitFp(o);
      (fpMap[fp] = fpMap[fp] || []).push({ mn: _mbsNum(r.memberNumber), name: r.name });
    });
  }

  // Eine Karte als HTML. Eigene Funktion, damit ein neues Bild nur die Karten austauscht, die es zeigen
  // (_wheelBildAktualisieren), statt den ganzen Tab neu zu bauen.
  function _wheelKarteHtml(mn, o, oi) {
    const fp     = _mbsOutfitFp(o);
    const shot   = _hatBild('wheel', fp) ? true : null;
    const oFav   = _mbsWheelOutfitFavs.has(_mbsOutfitFavKey(mn, o));
    const isNew  = _mbsOutfitIsNew(o);
    const others = (fpMap[fp] || []).filter(x => x.mn !== mn);
    const letter = escHtml((o.name[0] || '?').toUpperCase());
    const seenStr = o.firstSeen
      ? new Date(o.firstSeen).toLocaleDateString('de-DE', {day:'2-digit',month:'2-digit',year:'2-digit'})
      : '–';

    const tagHtml = isNew
      ? '<span class="os-card-tag saved" style="background:var(--green,#4ade80);color:#000">NEU</span>'
      : (others.length ? '<span class="os-card-tag" title="Identisches Outfit auch bei: ' + escHtml(others.map(x => x.name + ' #' + x.mn).join(', ')) + '">⧉ ' + others.length + '</span>' : '');
    const thumbContent = shot
      ? _lazyImg('mw', fp)
      : '<div class="os-card-placeholder">' + letter + '</div>';
    const hintIcon = shot ? '<span class="os-card-hint">🔍</span>' : '<span class="os-card-hint">📸</span>';
    const thumbClick = shot
      ? 'mbsWheelOpenShot(0,' + mn + ',' + oi + ')'
      : 'mbsWheelCaptureShot(' + mn + ',' + oi + ')';
    const delBtn = shot
      ? '<button class="os-card-redo" onclick="event.stopPropagation();mbsWheelCaptureShot(' + mn + ',' + oi + ')" title="Bild neu aufnehmen">🔄</button>'
        + '<button class="os-card-del" onclick="event.stopPropagation();mbsWheelDeleteShot(' + mn + ',' + oi + ')" title="Bild löschen">🗑</button>'
      : '';

    return '<div class="os-card" data-fp="' + escHtml(fp) + '" data-mn="' + mn + '" data-oi="' + oi + '">'
      + '<div class="os-card-thumb" onclick="' + thumbClick + '">'
      + thumbContent + tagHtml
      + '<button class="os-card-fav' + (oFav ? ' on' : '') + '" onclick="event.stopPropagation();mbsWheelToggleOutfitFav(' + mn + ',' + oi + ')">' + (oFav ? '⭐' : '☆') + '</button>'
      + delBtn + hintIcon
      + '</div>'
      + '<div class="os-card-name" title="' + escHtml(o.name) + '">' + escHtml(o.name) + '</div>'
      + '<div class="os-card-meta">' + o.items.length + ' Items · ' + seenStr + '</div>'
      + '<div class="os-card-actions">'
      + '<button class="os-card-btn primary" onclick="mbsWheelApply(' + mn + ',' + oi + ')" title="Auf mich anwenden">▶ Run</button>'
      + '<button class="os-card-btn os-card-favbtn' + (oFav ? ' fav-on' : '') + '" title="Nur dieses Outfit als Favorit" onclick="mbsWheelToggleOutfitFav(' + mn + ',' + oi + ')">' + (oFav ? '⭐' : '☆') + '</button>'
      + '<button class="os-card-btn" onclick="mbsWheelSaveProfile(' + mn + ',' + oi + ')" title="Als Profil speichern">💾</button>'
      + '<button class="os-card-btn" onclick="mbsWheelExport(' + mn + ',' + oi + ')" title="Als JSON kopieren">📤</button>'
      + '</div>'
      + '</div>';
  }
  _wheelKartenBauer = _wheelKarteHtml;

  // Kartenlayout wie LSCG Outfits (os-member-block / os-strip / os-card)
  function _buildWheelMemberHtml(e) {
    const r     = e.r;
    const mn    = _mbsNum(r.memberNumber);
    const isFav = _mbsWheelFavs.has(mn);

    const cards = e.pairs.map(function([o, oi]) { return _wheelKarteHtml(mn, o, oi); }).join('');

    const metaStr = (r.room ? '📍 ' + escHtml(r.room) + ' · ' : '')
      + (r.ts ? '🕐 ' + new Date(r.ts).toLocaleString('de-DE', {day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'}) : '');

    return '<div class="os-member-block open' + (isFav ? ' os-fav' : '') + '" id="wm_' + mn + '">'
      + '<div class="os-member-hdr" onclick="mbsWheelToggleMember(' + mn + ')">'
      + '<span class="os-member-name">🎡 ' + escHtml(r.name)
      + (metaStr ? ' <span class="os-member-nick">' + metaStr + '</span>' : '')
      + '</span>'
      + '<span class="os-member-num">#' + mn + '</span>'
      + '<span class="os-member-vcnt">' + e.pairs.length + 'x</span>'
      + '<button class="os-member-fav' + (isFav ? ' on' : '') + '" onclick="event.stopPropagation();mbsWheelToggleFav(' + mn + ')">' + (isFav ? '⭐' : '☆') + '</button>'
      + '<button class="os-member-fav" style="font-size:.75rem" onclick="event.stopPropagation();mbsWheelDeletePlayer(' + mn + ')" title="Spieler entfernen">🗑</button>'
      + '<span class="os-member-chevron">▶</span>'
      + '</div>'
      + '<div class="os-member-rows"><div class="os-strip">' + cards + '</div></div>'
      + '</div>';
  }

  // Spieler-Blöcke portionsweise (siehe "Lange Listen portionsweise zeichnen"): zuerst die ersten, der Rest beim Scrollen. Früher
  // entstanden ALLE Blöcke (erst 30, der Rest im Leerlauf): bei ~6.000 Outfits rund 150.000–170.000 DOM-Knoten (je Karte 25–28) – und bei
  // jedem Scan wieder von vorn. Gewicht eines Spielers = Kopf + seine Karten; ein Block wird nie zerteilt (die Karten-Suche je Spieler
  // und das Blättern in der Lightbox arbeiten innerhalb eines Blocks). Suche, Filter, Sortierung, Favoriten und alle Zähler oben
  // arbeiten weiter auf ALLEN Daten – nur das Gezeichnete ist ein Ausschnitt. Der Auf-/Zu-Zustand steht nur im DOM: jeder Block wird
  // wie bisher bei jedem Zeichnen aufgeklappt gezeichnet, beim Freigeben geht darum nichts verloren, was nicht ohnehin zurückgesetzt würde.
  const gewicht = i => 1 + entries[i].pairs.length;
  // Zeichnen ohne neue Ansicht (Scan, Bild gelöscht, Spieler-Stern …): so viele Spieler wie eben, damit die Liste nicht auf den Anfang
  // zusammenfällt. Bei neuer Suche/Filter/Sortierung (und nach dem Freigeben) beginnt sie wieder oben. Gedeckelt (WHEEL_TIEFE_GEWICHT),
  // damit ein Zeichnen nach langem Scrollen nicht alles auf einmal baut; "Alle anzeigen" bleibt Sache des Nutzers.
  const sig = _mbsWheelSearch + '\u0001' + _mbsWheelFilter + '\u0001' + _mbsWheelSort;
  const bleibt = sig === _wheelListeSig ? _plGezeigt(body) : 0;
  _wheelListeSig = sig;
  let mind = 0, tiefe = 0;
  while (mind < bleibt && mind < entries.length && tiefe < WHEEL_TIEFE_GEWICHT) { tiefe += gewicht(mind); mind++; }
  _wheelBeobachterLoesen(body);   // alter Platzhalter und alter Bild-Beobachter weg, bevor der Inhalt ersetzt wird
  _plStart(body, {
    anzahl: entries.length,
    name: 'Spielern',
    gewicht,
    mindestens: mind,
    bauen: (von, bis) => entries.slice(von, bis).map(_buildWheelMemberHtml).join(''),
    nachher: c => _lazyImgBeobachten(c),
  }, true);
}

function mbsWheelToggleMember(mn) {
  document.getElementById('wm_' + mn)?.classList.toggle('open');
}

let _wheelKartenBauer = null; // (mn, outfit, oi) → Karten-HTML; wird von _renderMbsWheelTab gesetzt (bleibt beim Freigeben stehen: klein, und ohne ihn zeichnete ein neues Bild den Tab komplett neu)
let _wheelListeSig = '';      // Suche|Filter|Sortierung der letzten Zeichnung (gleich → die Liste behält ihre Tiefe)
const WHEEL_TIEFE_GEWICHT = 1500;   // so viel Gewicht (≈ Karten) behält ein Zeichnen ohne neue Ansicht höchstens vorab bei

// Beobachter der Wheel-Liste trennen (Platzhalter am Listenende + Lazy-Bilder). Der Inhalt bleibt, die Daten ohnehin.
function _wheelBeobachterLoesen(body) {
  if (!body) return;
  _plAbbauen(body);
  const io = _lazyImgIOs.get(body);
  if (io) { try { io.disconnect(); } catch (e) {} _lazyImgIOs.delete(body); }
}

// MBS Wheel: DOM beim Verlassen des Tabs freigeben (bis ~170.000 Knoten bei ~6.000 Outfits). Die DATEN (_mbsWheelData, Favoriten, Bilder,
// Datenbank) bleiben unberührt; zurück im Tab zeichnet switchTab die Liste neu – wie bei jedem Zeichnen sind alle Blöcke dann
// aufgeklappt, es steht also kein Zustand nur im DOM. Die Leer-Meldung ("noch keine Outfits", "keine Treffer") bleibt stehen.
// Aufgerufen von switchTab.
function _mbsDomFreigeben() {
  const body = document.getElementById('wheelOutfitBody');
  if (!body) return;
  _wheelBeobachterLoesen(body);
  if (body.querySelector('.os-member-block')) body.innerHTML = '';
}

// Nach einem neuen Bild nur die Karten austauschen, die dieses Bild zeigen (gleicher Fingerabdruck = gleiches
// Bild, auch bei anderen Spielern). _renderMbsWheelTab() baut ALLE Karten neu: jedes Bild wird neu angelegt und
// dekodiert – bei einer Serie nach jedem einzelnen Foto. true = erledigt; false = komplett neu zeichnen.
function _wheelBildAktualisieren(fp) {
  const body = document.getElementById('wheelOutfitBody');
  if (!body || !_wheelKartenBauer) return false;
  const karten = Array.from(body.querySelectorAll('.os-card[data-fp]')).filter(c => c.dataset.fp === fp);
  for (const karte of karten) {
    const mn = _mbsNum(karte.dataset.mn);
    const r = _mbsWheelData.find(x => _mbsNum(x.memberNumber) === mn);
    const o = r?.outfits[Number(karte.dataset.oi)];
    if (!o || _mbsOutfitFp(o) !== fp) return false;            // Daten haben sich verschoben → sicher komplett neu
    karte.outerHTML = _wheelKartenBauer(mn, o, Number(karte.dataset.oi));
  }
  if (karten.length) _lazyImgBeobachten(body);
  return true;                                                  // keine Karte zeigt dieses Bild (Filter/noch nicht gezeichnet): nichts zu tun
}

function mbsWheelDeleteShot(mn, oi) {
  mn = _mbsNum(mn);
  const r = _mbsWheelData.find(x => _mbsNum(x.memberNumber) === mn);
  const o = r?.outfits[oi];
  if (!o) return;
  const fp = _mbsOutfitFp(o);
  if (!_hatBild('wheel', fp)) return;
  if (!confirm('Wheel-Bild von "' + (o.name || '?') + '" löschen?')) return;
  if (_mbsWheelShots[fp]) delete _mbsWheelShots[fp]; else idbScreenshotDelete('wheel', fp);   // ggf. noch nicht im Speicher
  _bildKeyWeg('wheel', fp);
  if (_wheelHoch.delete(fp)) _kleinSpeichern(WHEEL_HOCH_KEY, _wheelHoch);
  _saveMbsWheelShots();
  _renderMbsWheelTab();
}

// ── Batch-Generierung: alle fehlenden Outfit-Bilder auf Knopfdruck ────────────
// Zieht jedes Outfit NUR LOKAL an (kein Server-Sync), fotografiert es, nächstes.
// Am Ende wird das ursprüngliche Aussehen wiederhergestellt (ein einziger Sync).
let _wheelGenQueue   = [];
let _wheelGenTotal   = 0;
let _wheelGenRunning = false;
// DC-Pause: _wheelGenTok macht die Timer-Kette des laufenden Outfits ungültig,
// _wheelGenJob kommt zurück in die Queue, ein noch ausstehendes Foto wird verworfen.
let _wheelGenPaused  = false;
let _wheelGenTok     = 0;
let _wheelGenJob     = null;
let _wheelGenShotReq = null;
let _wheelGenTimeout = null;   // Antwort-Wächter des laufenden Fotos
let _wheelGenT0      = 0;      // Start des laufenden Fotos (Zeitmessung)
let _wheelGenStat    = { n: 0, ms: 0 };

let _wheelGenLadeLauf = false;   // das Laden vor dem Start läuft (zweiter Klick startet nicht noch einmal)
async function mbsWheelGenerateAll() {
  if (_wheelGenRunning) { mbsWheelGenerateStop(); return; }
  if (_wheelGenLadeLauf) return;
  if (!_connected) { showStatus('❌ Nicht verbunden', 'error'); return; }
  if (!_gameOk(false)) { showStatus('❌ ' + _gameWaitReason(false) + ' – Bilderserie nicht gestartet', 'error'); return; }
  // Die Serie vergleicht jedes Outfit mit seinem vorhandenen Bild (Auflösung) und ersetzt nur zu niedrige. Dafür muss NICHT das ganze Archiv im
  // Speicher liegen: Ein Bild, das schon einmal als "in Ordnung" bestätigt wurde (_wheelHoch, bleibt in der Datenbank und im Backup), braucht keine
  // Prüfung und kein Laden mehr. Nur Bilder ohne diesen Vermerk werden – einmalig, einzeln – geholt und geprüft; danach sind auch sie vermerkt.
  if (!_bildExistenzSicher('wheel')) { showStatus('⏳ Die Bilder-Liste wird noch geladen – gleich nochmal versuchen', 'info'); return; }
  if (!_kleinStatus[WHEEL_HOCH_KEY]?.geladen) { showStatus('⏳ Die Auflösungs-Markierungen werden noch geladen – gleich nochmal versuchen', 'info'); return; }
  const alleFp = new Set();
  for (const r of _mbsWheelData) for (const o of r.outfits) alleFp.add(_mbsOutfitFp(o));
  // Hat ein Bild, liegt aber nicht im Speicher und ist noch nicht bestätigt → genau diese holen (nicht das ganze Archiv)
  const nachladen = [...alleFp].filter(fp => !_wheelHoch.has(fp) && !_hat(_mbsWheelShots, fp) && _hatBild('wheel', fp));
  if (nachladen.length) {
    _wheelGenLadeLauf = true;
    showStatus('⏳ Die Auflösung von ' + nachladen.length + ' Wheel-Bildern wird einmalig geprüft…', 'info');
    try { await _bildHolen('wheel', nachladen); }
    catch (e) { showStatus('❌ Die Bilder konnten nicht gelesen werden – es wurde nichts verändert', 'error'); return; }
    finally { _wheelGenLadeLauf = false; }
    if (_wheelGenRunning) return;
    if (!_connected) { showStatus('❌ Nicht verbunden', 'error'); return; }
    if (!_gameOk(false)) { showStatus('❌ ' + _gameWaitReason(false) + ' – Bilderserie nicht gestartet', 'error'); return; }
  }

  // Queue: alle Outfits ohne Bild UND alle mit einem Bild in niedriger Auflösung (die werden neu gemacht), per
  // Fingerprint dedupliziert. Ein vorhandenes Bild wird erst ersetzt, wenn das neue fertig ist.
  const seen = new Set();
  let fehlend = 0, niedrig = 0, neuBestaetigt = false;
  _wheelGenQueue = [];
  for (const r of _mbsWheelData) {
    r.outfits.forEach(function(o, oi) {
      const fp = _mbsOutfitFp(o);
      const vorh = _mbsWheelShots[fp];
      // Vorhanden, aber nicht lesbar/geladen: nie neu machen – das würde ein womöglich gutes Bild ersetzen
      if (!vorh && _hatBild('wheel', fp)) return;
      if (vorh && !_wheelBildNiedrig(vorh, fp)) {
        // Geprüft und in Ordnung: vermerken, damit dieses Bild nie wieder geprüft (und dafür geladen) werden muss
        if (!_wheelHoch.has(fp)) { _wheelHoch.add(fp); neuBestaetigt = true; }
        return;
      }
      if (seen.has(fp)) return;
      seen.add(fp);
      if (vorh) niedrig++; else fehlend++;
      _wheelGenQueue.push({ mn: r.memberNumber, oi });
    });
  }
  if (neuBestaetigt) _kleinSpeichern(WHEEL_HOCH_KEY, _wheelHoch);
  if (!_wheelGenQueue.length) { showStatus('✅ Alle Outfits haben bereits Bilder in guter Auflösung', 'info'); return; }
  if (!confirm(_wheelGenQueue.length + ' Outfit-Bilder werden erstellt ('
    + [fehlend ? fehlend + ' fehlende' : '', niedrig ? niedrig + ' in niedriger Auflösung, die durch neue ersetzt werden' : ''].filter(Boolean).join(', ') + ').\n\n'
    + 'Jedes Outfit wird kurz LOKAL angezogen (stehend, ohne Schlösser) und fotografiert – andere Spieler sehen davon nichts. '
    + 'Nach jedem Bild ist dein Aussehen wieder da.\n'
    + (CURSE_DEFAULT_OUTFIT_CODE
        ? 'Vor jedem Outfit wird das Standard-Outfit als Basis angelegt.\n'
        : '⚠️ Kein Standard-Outfit gesetzt (Craft & Curse) – Items können sich zwischen Outfits stapeln!\n')
    + '\nDauer: ca. ' + Math.max(1, Math.ceil(_wheelGenQueue.length * 1.2 / 60)) + ' Min. Starten?')) { _wheelGenQueue = []; return; }

  _wheelGenTotal   = _wheelGenQueue.length;
  _wheelGenRunning = true;
  _wheelGenPaused  = false;
  _wheelGenStat    = { n: 0, ms: 0 };
  _dcJobStart('wheelGen');
  // Ausgangslage merken (nach jedem Bild kommt sie zurück). AFK-Symbol vorher weg, sonst steckt es in der gemerkten Lage.
  bcSend({ type: 'EXEC', code: '(function(){' + _SHOT_AFK + 'try{window.__BCU_wheelOrig=Player.Appearance.slice();}catch(_e){}})();' }, true);
  _updateWheelGenBtn();
  setTimeout(_wheelGenStep, 300);
}

function _wheelGenStep() {
  if (!_wheelGenRunning || _wheelGenPaused) return;
  _wheelGenJob = null;
  if (!_wheelGenQueue.length) { _wheelGenFinish(); return; }
  if (_dcHalt('wheelGen')) return;

  const job = _wheelGenQueue.shift();
  const r = _mbsWheelData.find(x => x.memberNumber === job.mn);
  const o = r?.outfits[job.oi];
  if (!o) { _wheelGenStep(); return; }
  const fp = _mbsOutfitFp(o);
  if (_mbsWheelShots[fp] && !_wheelBildNiedrig(_mbsWheelShots[fp], fp)) { _wheelGenStep(); return; } // inzwischen in guter Auflösung vorhanden

  _wheelGenJob = job;
  const tok = _wheelGenTok;

  const done = _wheelGenTotal - _wheelGenQueue.length;
  const st = document.getElementById('wheelScanStatus');
  if (st) st.textContent = '🖼 Erstelle ' + done + '/' + _wheelGenTotal + ': ' + o.name + _wheelGenZeitText();

  // EIN EXEC pro Outfit: Standard-Outfit als Basis, Wheel-Outfit drüber, Bild, Aussehen zurück – alles lokal
  // (kein Server-Sync, keine Schlösser, stehend, AFK-Uhr zurück). Die Antwort löst das nächste Outfit aus
  // (_wheelGenWeiter), es gibt keine festen Wartezeiten mehr.
  const reqId = 'wss_' + Date.now();
  _pendingWheelShot[reqId] = fp;
  _wheelGenShotReq = reqId;
  _wheelGenT0 = Date.now();
  clearTimeout(_wheelGenTimeout);
  _wheelGenTimeout = setTimeout(function() {
    if (_wheelGenShotReq !== reqId || tok !== _wheelGenTok) return;   // inzwischen beantwortet, pausiert oder beendet
    // Keine Antwort: das Outfit bleibt in der Queue, der Wächter setzt fort, sobald BC stabil erreichbar ist
    _dcPauseJob('wheelGen', _gameWaitReason(false) || ('Timeout – "' + o.name + '" wird wiederholt'));
  }, 12000 + SHOT_RUHE_MAX_MS);   // die Ruhe-Wartezeit vor dem Bild (_shotMitRuhe) zählt nicht zur Antwortzeit
  bcSend({ type: 'EXEC', code: _wheelShotCode(reqId, o.items, true) }, true);
}

// Die Antwort auf das Foto des laufenden Outfits ist da → nächstes Outfit. Auch nach einem Fehler: ein einzelnes
// kaputtes Outfit hält die Serie nicht auf. Verspätete oder fremde Antworten ändern nichts.
function _wheelGenWeiter(reqId) {
  if (!_wheelGenRunning || _wheelGenPaused || reqId !== _wheelGenShotReq) return;
  clearTimeout(_wheelGenTimeout);
  if (_wheelGenT0) { _wheelGenStat.n++; _wheelGenStat.ms += Date.now() - _wheelGenT0; }
  _wheelGenShotReq = null;
  _wheelGenJob = null;
  setTimeout(_wheelGenStep, SLIDESHOW_GAP_MS);
}

// Ausgangslage zurück (Aussehen + Pose von vor der Serie) und EIN Sync – das Ende der Serie. Ist BC gerade
// getrennt, lädt der Relog das Original ohnehin vom Server.
function _wheelOrigZurueck() {
  if (!_gameOnline()) return;
  bcSend({ type: 'EXEC', code: _SHOT_POSE_ZURUECK + '(function(){'
    + 'if(!window.__BCU_wheelOrig)return;'
    + 'Player.Appearance.splice(0,Player.Appearance.length);'
    + 'window.__BCU_wheelOrig.forEach(function(i){Player.Appearance.push(i);});'
    + 'CharacterRefresh(Player,false,false);'
    + 'if(typeof ServerPlayerAppearanceSync==="function")ServerPlayerAppearanceSync();'
    + 'else if(typeof ServerSend==="function")ServerSend("AccountUpdate",{Appearance:Player.Appearance});'
    + 'window.__BCU_wheelOrig=null;'
    + '})();' }, true);
}

function _wheelGenPause() {
  _wheelGenPaused = true;
  _wheelGenTok++;
  clearTimeout(_wheelGenTimeout);
  if (_wheelGenJob) { _wheelGenQueue.unshift(_wheelGenJob); _wheelGenJob = null; }
  // Foto evtl. mitten im Relog entstanden → verwerfen, wird neu aufgenommen
  if (_wheelGenShotReq) { delete _pendingWheelShot[_wheelGenShotReq]; _wheelGenShotReq = null; }
  const st = document.getElementById('wheelScanStatus');
  if (st) st.textContent = '⏸ Pausiert – wartet auf BC (' + _wheelGenQueue.length + ' offen)';
  _updateWheelGenBtn();
}

function _wheelGenResume() {
  _wheelGenPaused = false;
  // Die Ausgangslage fehlt nur, wenn der BC-Tab neu geladen wurde – dann ist das aktuelle Aussehen das vom
  // Server, also das Original. Nach einem Relog bleibt sie gültig (der Durchlauf synchronisiert nie).
  bcSend({ type: 'EXEC', code: '(function(){try{'
    + 'if(!window.__BCU_wheelOrig)window.__BCU_wheelOrig=Player.Appearance.slice();'
    + '}catch(e){console.warn("[BCU-Wheel]",e.message);}})();' }, true);
  _updateWheelGenBtn();
  setTimeout(_wheelGenStep, 500);
}

_dcRegisterJob('wheelGen', {
  label: 'Wheel-Bilderserie',
  active: () => _wheelGenRunning,
  pause: _wheelGenPause,
  resume: _wheelGenResume,
});

// " · Ø 0,9 s/Outfit" – woran man sieht, ob es schnell läuft
function _wheelGenZeitText() {
  if (_wheelGenStat.n < 1) return '';
  return ' · Ø ' + (_wheelGenStat.ms / _wheelGenStat.n / 1000 + SLIDESHOW_GAP_MS / 1000).toFixed(1).replace('.', ',') + ' s/Outfit';
}

function _wheelGenFinish() {
  const was = _wheelGenTotal - _wheelGenQueue.length;
  const zeit = _wheelGenZeitText();
  _wheelGenRunning = false;
  _wheelGenPaused  = false;
  _wheelGenTok++;
  clearTimeout(_wheelGenTimeout);
  _wheelGenJob     = null;
  _wheelGenShotReq = null;
  _wheelGenQueue   = [];
  _updateWheelGenBtn();
  // Ausgangslage + Pose zurück (einziger Server-Sync des Durchlaufs)
  _wheelOrigZurueck();
  showStatus('🖼 Fertig: ' + was + ' Outfit-Bilder erstellt' + zeit, 'success');
  if (_activeTab === 'lscg-wheel') _renderMbsWheelTab();   // der Durchlauf läuft auch weiter, wenn man den Tab verlässt
}

function mbsWheelGenerateStop() {
  if (!_wheelGenRunning) return;
  _wheelGenFinish();
  showStatus('⏹ Bild-Erstellung gestoppt', 'info');
}

function _updateWheelGenBtn() {
  const btn = document.getElementById('wheelGenBtn');
  if (btn) btn.textContent = _wheelGenRunning ? (_wheelGenPaused ? '⏸ Pausiert – Stop' : '⏹ Stop') : '🖼 Alle erstellen';
}

// ── Komplette Wheel-DB als Datei exportieren / importieren (gemeinsame Bereichs-Helfer, siehe LSCG) ─────────
function mbsWheelExportDB() {
  if (!_mbsWheelData.length && _mbsWheelLoaded) { showStatus('❌ Nichts zum Exportieren', 'error'); return; }
  return _bereichSpeichern('wheel', 'MBS Wheel', 'MBS_Wheel_',
    () => ({ mbsWheel: _mbsWheelData, mbsWheelFavs: [..._mbsWheelFavs], mbsWheelOutfitFavs: [..._mbsWheelOutfitFavs], mbsWheelShots: _mbsWheelShots }),
    () => {
      const outfits = _mbsWheelData.reduce((s, r) => s + r.outfits.length, 0);
      return '📤 Export: ' + _mbsWheelData.length + ' Spieler, ' + outfits + ' Outfits, ' + Object.keys(_mbsWheelShots).length + ' Bilder';
    });
}

function mbsWheelImportDB() {
  _bereichDateiWaehlen('wheel', 'Wheel-Outfits', async function(teil, bilderNeu) {
    if (teil?.type === 'BCU_WHEEL_OUTFIT') { _mbsImportOutfitObj(teil); return; }
    const daten = Array.isArray(teil?.mbsWheel) ? teil.mbsWheel : (bilderNeu ? [] : null);
    if (!daten) { showStatus('❌ Keine gültige Wheel-Export-Datei', 'error'); return; }
    // Nur ergänzen: unbekannte Spieler kommen dazu, bei bekannten nur die Outfits, die noch fehlen. Nichts
    // Vorhandenes wird ersetzt (Wheel-Outfits lassen sich nicht neu scannen).
    const bekannte = new Set(_mbsWheelData.map(x => _mbsNum(x.memberNumber)));
    const added = new Set(daten.filter(r => r && !bekannte.has(_mbsNum(r.memberNumber))).map(r => _mbsNum(r.memberNumber))).size;
    const updated = _mbsMerge(_mbsWheelData, daten);   // = neue Outfits
    if (teil.mbsWheelFavs)       teil.mbsWheelFavs.forEach(k => _mbsWheelFavs.add(_mbsNum(k)));
    if (teil.mbsWheelOutfitFavs) teil.mbsWheelOutfitFavs.forEach(k => _mbsWheelOutfitFavs.add(k));
    _saveMbsWheelData();
    _saveMbsWheelFavs();
    _saveMbsWheelOutfitFavs();
    _updateWheelTabBadge();
    if (_activeTab === 'lscg-wheel') _renderMbsWheelTab();
    showStatus('📥 Import: ' + added + ' neue Spieler, ' + updated + ' neue Outfits ergänzt (vorhandenes bleibt unverändert)', 'success');
  });
}

function _updateWheelTabBadge() {
  const btn = document.getElementById('tab-lscg-wheel-btn');
  if (!btn) return;
  const n = _mbsWheelData.reduce((s,r)=>s+r.outfits.length,0);
  btn.textContent = '🎡 MBS Wheel' + (n ? ' (' + n + ')' : '');
}

// Anzahl im Tab-Namen – wie beim Wheel jetzt auch bei Outfit & Profile, LSCG Outfits, Craft & Curse und Outfit Import.
// (Die Seitenleiste liest die Zahl aus dem Namen.) Läuft im Takt, weil die Bestände an vielen Stellen wachsen
// (Scans, Importe, Löschen); es wird nur geschrieben, wenn sich die Zahl geändert hat.
const _TAB_ZAEHLER = [
  { id: 'outfit',        name: '👗 Outfit & Profile', anzahl: () => Object.keys(PROFILES).length },
  { id: 'outfit-scan',   name: '🧬 LSCG Outfits',     anzahl: () => Object.values(LSCG_DB).reduce((s, e) => s + (e?.versions?.length || 0), 0) },
  { id: 'curse',         name: '🔮 Craft & Curse',    anzahl: () => _curseAnzahlGedrosselt() },
  { id: 'outfit-import', name: '📥 Outfit Import',    anzahl: () => (typeof OI_LIST !== 'undefined' && Array.isArray(OI_LIST)) ? OI_LIST.length : 0 },
];
const _tabZaehlerStand = {};
function _tabZaehlerAktualisieren() {
  for (const z of _TAB_ZAEHLER) {
    let n = 0;
    try { n = z.anzahl(); } catch (e) { continue; }
    if (_tabZaehlerStand[z.id] === n) continue;
    const btn = document.getElementById('tab-' + z.id + '-btn');
    if (!btn) continue;
    _tabZaehlerStand[z.id] = n;
    btn.textContent = z.name + (n ? ' (' + n + ')' : '');
  }
  _updateWheelTabBadge();
}
try { setInterval(_tabZaehlerAktualisieren, 3000); setTimeout(_tabZaehlerAktualisieren, 1500); } catch (e) {}

// Item-Liste eines Outfits ein-/ausklappen (lazy befüllt)
function mbsWheelToggleItems(mn, oi) {
  const el = document.getElementById('wheelItems_' + mn + '_' + oi);
  if (!el) return;
  if (el.style.display !== 'none') { el.style.display = 'none'; return; }
  const r = _mbsWheelData.find(x => x.memberNumber === mn);
  const o = r?.outfits[oi];
  if (!o) return;
  el.innerHTML = o.items.map(function(i) {
    const craftName = i.craft?.Name ? ' <span style="color:var(--yellow);opacity:.8">„' + escHtml(i.craft.Name) + '"</span>' : '';
    return '<span style="color:var(--text2)">' + escHtml(i.group) + '</span> · ' + escHtml(i.asset) + craftName;
  }).join('<br>');
  el.style.display = '';
}

// ── Export / Import ──────────────────────────────────────────────────────────
function mbsWheelExport(mn, oi) {
  const r = _mbsWheelData.find(x => x.memberNumber === mn);
  const o = r?.outfits[oi];
  if (!o) return;
  const payload = JSON.stringify({
    type: 'BCU_WHEEL_OUTFIT', v: 1,
    player: r.name, memberNumber: r.memberNumber,
    outfit: { name: o.name, weight: o.weight ?? 1, items: o.items },
  });
  navigator.clipboard.writeText(payload).then(
    () => showStatus('📤 Outfit "' + o.name + '" als JSON kopiert', 'success'),
    () => { prompt('Kopieren mit Strg+C:', payload); }
  );
}

function _mbsImportOutfitObj(d) {
  if (d.type !== 'BCU_WHEEL_OUTFIT' || !d.outfit?.name || !Array.isArray(d.outfit.items)) {
    showStatus('❌ Kein gültiges Wheel-Outfit-JSON', 'error');
    return;
  }
  const mn   = d.memberNumber ?? -1;
  const name = d.player ?? '📥 Importiert';
  let entry = _mbsWheelData.find(x => x.memberNumber === mn);
  if (!entry) {
    entry = { memberNumber: mn, name: name, outfits: [], room: '📥 Import', ts: Date.now() };
    _mbsWheelData.push(entry);
  }
  // Nur ergänzen: dasselbe Outfit (gleiche Items) ist schon da → nichts ändern; sonst anhängen. Gleiche Namen sind
  // erlaubt (Wheel-Outfits dürfen gleich heißen), ein vorhandenes Outfit wird nie ersetzt.
  d.outfit.firstSeen = d.outfit.firstSeen ?? Date.now();
  const fp = _mbsOutfitFp(d.outfit);
  if (entry.outfits.some(o => _mbsOutfitFp(o) === fp)) {
    showStatus('ℹ️ Outfit "' + d.outfit.name + '" ist bei ' + name + ' schon vorhanden – nichts geändert', 'info');
    return;
  }
  entry.outfits.push(d.outfit);
  _saveMbsWheelData();
  _updateWheelTabBadge();
  _renderMbsWheelTab();
  showStatus('📥 Outfit "' + d.outfit.name + '" ergänzt (' + name + ')', 'success');
}

function mbsWheelImport() {
  const raw = prompt('Wheel-Outfit JSON einfügen:');
  if (!raw?.trim()) return;
  try {
    _mbsImportOutfitObj(JSON.parse(raw.trim()));
  } catch(e) {
    showStatus('❌ Import fehlgeschlagen: ' + e.message, 'error');
  }
}

// ── Screenshots ──────────────────────────────────────────────────────────────
// Zieht das Outfit lokal an und fotografiert es (fp-basiert: identische Outfits bei anderen Spielern teilen
// sich das Bild automatisch). Wie in der Serie: stehend, ohne Schlösser, AFK-Uhr zurück, danach ist dein
// Aussehen wieder da – es geht nie etwas an den Server.
function mbsWheelCaptureShot(mn, oi) {
  if (!_connected) { showStatus('❌ Nicht verbunden', 'error'); return; }
  if (_wheelGenRunning) { showStatus('⏳ Die Bilderserie läuft – danach einzeln aufnehmen', 'info'); return; }
  mn = _mbsNum(mn);
  const r = _mbsWheelData.find(x => _mbsNum(x.memberNumber) === mn);
  const o = r?.outfits[oi];
  if (!o) return;
  const fp = _mbsOutfitFp(o);
  const reqId = 'wss_' + Date.now();
  _pendingWheelShot[reqId] = fp;
  bcSend({ type: 'EXEC', code: _wheelShotCode(reqId, o.items, false) }, true);
  showStatus('📸 Screenshot wird aufgenommen…', 'info');
}

// Wheel-Bild: EIN EXEC (wie der Profil-Screenshot), keine festen Wartezeiten.
//   Sync-Sperre → AFK-Uhr zurück + stehend → Standard-Outfit als Basis → Wheel-Outfit drüber → neu zeichnen, bis das
//   Bild sich nicht mehr ändert → Bild → Aussehen zurück → Sperre lösen. Beides ohne Schlösser ('bild') und ohne
//   Server-Sync. serie=true: die Ausgangslage kommt aus window.__BCU_wheelOrig und Pose und Sync folgen am Ende der
//   Serie (_wheelOrigZurueck); sonst aus dem aktuellen Aussehen, und die Pose kommt gleich zurück.
// Antwort: SCREENSHOT_DATA mit reqId 'wss_…' (→ _handleWheelShotData)
function _wheelShotCode(reqId, items, serie) {
  const antwort = function(felder) {
    return 'window.__BCK_popupRef.postMessage({app:"BCKonfigurator",type:"SCREENSHOT_DATA",reqId:' + JSON.stringify(reqId)
      + ',' + felder + '},"' + TOOL_ORIGIN + '");';
  };
  // Die Basis ohne ihr abschließendes Neuzeichnen: gezeichnet wird einmal, nach dem Wheel-Outfit
  const ENDE = 'CharacterRefresh(Player,false,false);';
  let basis = '';
  if (CURSE_DEFAULT_OUTFIT_CODE) {
    let kern = _buildApplyCode(CURSE_DEFAULT_OUTFIT_CODE, 'bild');
    if (kern.endsWith(ENDE)) kern = kern.slice(0, -ENDE.length);
    basis = '(function(){' + kern + '})();';
  }
  const poseZurueck = serie ? '' : _SHOT_POSE_ZURUECK;
  const zurueck = 'Player.Appearance.splice(0,Player.Appearance.length);'
    + 'origApp.forEach(function(i){Player.Appearance.push(i);});'
    + 'CharacterRefresh(Player,false,false);'
    + poseZurueck
    + _shotSperreAus('myGen');   // erst jetzt, wo das Aussehen wieder stimmt – ggf. mit einem frischen Sync
  const applyPart = 'try{' + basis + '(function(){' + _mbsApplyKern(items, 'bild') + '})();}catch(applyErr){'
    + zurueck + antwort('err:"APPLY_FAIL:"+applyErr.message') + 'return;}';

  return _shotMitRuhe('(function(){'
    + 'window.__BCU_captureGen=(window.__BCU_captureGen||0)+1;'
    + 'var myGen=window.__BCU_captureGen;'
    // Sync-Sperre VOR jeder Änderung am Aussehen; gelöst erst nach dem Zurücksetzen (_restore)
    + _shotSperreAn('myGen', _SHOT_SPERRE_MS, antwort('err:"SPERRE_FAIL: Sync-Sperre nicht möglich"') + 'return;')
    + 'var _t0=performance.now();'
    + _SHOT_VORBEREITEN
    + 'var origApp=' + (serie ? '(window.__BCU_wheelOrig||Player.Appearance)' : 'Player.Appearance') + '.slice();'
    + _shotApplyUmhuellen(applyPart)
    + 'var _tA=performance.now()-_t0;'
    // Erster Vergleichswert = das Bild direkt nach dem Anlegen; der Prüflauf zeichnet EINMAL neu, gleich → fertig
    + 'var _prevHash=_canvasHash(Player.Canvas),_checksDone=0,_maxChecks=3;'
    + 'function _restore(){' + zurueck + '}'
    + 'function _canvasHash(canvas){'
    + '  try{'
    + '    var d=canvas.getContext("2d").getImageData(0,0,canvas.width,canvas.height).data;'
    + '    var r=0,len=d.length/4,step=Math.max(1,Math.floor(len/200));'
    + '    for(var i=0;i<len;i+=step){var ix=i*4;r=((r*31)|0)+d[ix]+d[ix+1]+d[ix+2];}'
    + '    return r;'
    + '  }catch(_e){return -1;}'
    + '}'
    + 'function _sendCapture(){'
    + '  var _tC0=performance.now();'
    + '  try{'
    + '    var src=Player.Canvas;'
    + '    if(!src||!src.width)throw new Error("Canvas leer");'
    + '    var oc=document.createElement("canvas");oc.width=src.width;oc.height=src.height;'
    + '    oc.getContext("2d").drawImage(src,0,0);'
    + '    var px=oc.getContext("2d").getImageData(0,0,oc.width,oc.height).data,W=oc.width,H=oc.height;'
    + '    var x0=W,x1=0,y0=H,y1=0;'
    + '    for(var r=0;r<H;r++){for(var c=0;c<W;c++){'
    + '      var ii=(r*W+c)*4;'
    + '      if(px[ii]>5||px[ii+1]>5||px[ii+2]>5){if(c<x0)x0=c;if(c>x1)x1=c;if(r<y0)y0=r;if(r>y1)y1=r;}'
    + '    }}'
    + '    if(x1<x0){x0=0;y0=0;x1=W-1;y1=H-1;}'
    + '    var pad=20;'
    + '    x0=Math.max(0,x0-pad);y0=Math.max(0,y0-pad);'
    + '    x1=Math.min(W-1,x1+pad);y1=Math.min(H-1,y1+pad);'
    + '    var cw=x1-x0+1,ch=y1-y0+1;'
    + '    var cc=document.createElement("canvas");cc.width=cw;cc.height=ch;'
    + '    var ctx2=cc.getContext("2d");'
    + '    ctx2.fillStyle="#000";ctx2.fillRect(0,0,cw,ch);'
    + '    ctx2.drawImage(oc,x0,y0,cw,ch,0,0,cw,ch);'
    + '    var _dat=cc.toDataURL("image/jpeg",0.88);'
    + '    ' + antwort('data:_dat,t:{a:Math.round(_tA),r:Math.round(_tC0-_t0-_tA),c:Math.round(performance.now()-_tC0)},diag:_diag()')
    + '  }catch(e){'
    + '    ' + antwort('err:e.message')
    + '  }finally{'
    + '    _restore();'
    + '  }'
    + '}'
    + _SHOT_BILDER
    // Erwartet: die Gruppen des Wheel-Outfits plus die des Standard-Outfits (die Basis, auf der es angelegt wird)
    + _shotDiagCode([...new Set((items || []).filter(i => i && i.group && i.asset).map(i => i.group)
      .concat(CURSE_DEFAULT_OUTFIT_CODE ? (_bundleGruppen(CURSE_DEFAULT_OUTFIT_CODE) || []) : []))])
    + 'function _renderCheck(){'
    + '  if(_bilderWarten()){setTimeout(_renderCheck,50);return;}'
    + '  CharacterRefresh(Player,false,false);'
    + '  if(_bilderWarten()){setTimeout(_renderCheck,50);return;}'
    + '  var h=_canvasHash(Player.Canvas);'
    + '  if(h===_prevHash||_checksDone>=_maxChecks){_sendCapture();}'
    + '  else{_prevHash=h;_checksDone++;setTimeout(_renderCheck,60);}'
    + '}'
    + 'setTimeout(_renderCheck,40);'
    + '})();');
}

// Größe der Wheel-Bilder (wie Profil und LSCG). Die alten Bilder waren höchstens 260×520.
const WHEEL_BILD_MAX_W = 520, WHEEL_BILD_MAX_H = 1040;
// Alte Bilder wurden auf 260×520 verkleinert: ein Bild in diesen Grenzen, das die Grenze auch erreicht, war größer und
// ist zu klein geraten. (Früher galt jedes Bild unter 560 Pixeln Höhe als "niedrig" – neue Bilder kurzer Posen, z. B.
// kniend, blieben darunter und kamen bei JEDEM Klick auf "Alle erstellen" wieder dran.)
const WHEEL_ALT_W = 260, WHEEL_ALT_H = 520;

// Outfits, deren Bild mit der aktuellen Größe aufgenommen wurde: die gelten nie wieder als "niedrig aufgelöst",
// egal wie klein das Bild ausfiel. In der Datenbank (und damit im Gesamt-Backup), damit es nach einem Neustart bleibt.
const WHEEL_HOCH_KEY = 'BC_WHEEL_HOCH_v1';
const _wheelHoch = new Set();
_kleinLaden(WHEEL_HOCH_KEY, _wheelHoch, function () { if (_activeTab === 'lscg-wheel') _debouncedRenderMbsWheelTab(); });

// Breite × Höhe eines JPEG-Data-URLs aus dem Kopf (Marker SOF0/1/2); null, wenn nicht lesbar
function _jpegGroesse(url) {
  try {
    const m = /^data:image\/jpe?g;base64,/i.exec(url || '');
    if (!m) return null;
    let b64 = String(url).slice(m[0].length, m[0].length + 12000);
    b64 = b64.slice(0, b64.length - (b64.length % 4));
    const bin = atob(b64);
    const c = (i) => bin.charCodeAt(i);
    let i = 2;
    while (i + 9 < bin.length) {
      if (c(i) !== 0xFF) { i++; continue; }
      const marker = c(i + 1);
      if (marker === 0xC0 || marker === 0xC1 || marker === 0xC2) return { w: (c(i + 7) << 8) | c(i + 8), h: (c(i + 5) << 8) | c(i + 6) };
      if (marker === 0xD8 || marker === 0x01 || (marker >= 0xD0 && marker <= 0xD7)) { i += 2; continue; }
      i += 2 + ((c(i + 2) << 8) | c(i + 3));
    }
  } catch (e) {}
  return null;
}
// true = das Bild ist bekannt niedrig aufgelöst (altes, auf 260×520 verkleinertes Bild); unlesbare Bilder und
// Outfits, die schon in der aktuellen Größe aufgenommen wurden (fp), gelten als in Ordnung
function _wheelBildNiedrig(url, fp) {
  if (fp !== undefined && _wheelHoch.has(fp)) return false;
  const g = _jpegGroesse(url);
  if (!g || g.w <= 0 || g.h <= 0) return false;
  return g.w <= WHEEL_ALT_W + 1 && g.h <= WHEEL_ALT_H + 1 && (g.w >= WHEEL_ALT_W - 1 || g.h >= WHEEL_ALT_H - 1);
}

function _handleWheelShotData(data) {
  const fp = _pendingWheelShot[data.reqId];
  delete _pendingWheelShot[data.reqId];
  if (fp === undefined) return;
  if (data.err || !data.data) {
    showStatus('❌ Screenshot: ' + (data.err || 'Keine Daten'), 'error');
    // Ohne Sync-Sperre wird nichts angelegt – dann die Serie beenden statt lauter falscher Bilder zu sammeln
    if (String(data.err || '').startsWith('SPERRE_FAIL') && _wheelGenRunning) mbsWheelGenerateStop();
    _wheelGenWeiter(data.reqId);
    return;
  }
  // Vollständig? Sonst (in der Serie) bis zu SHOT_WIEDERHOLUNGEN Mal neu aufnehmen; bleibt es unvollständig, ersetzt es nie ein vorhandenes Bild
  const job = _wheelGenJob;   // _wheelGenWeiter setzt ihn zurück
  const serie = _wheelGenRunning && !!job && data.reqId === _wheelGenShotReq;
  const wo = job && _mbsWheelData.find(x => x.memberNumber === job.mn)?.outfits[job.oi];
  const wer = 'Wheel: ' + (wo?.name || String(fp).slice(0, 8));
  const urteil = _shotDiagUrteil(data.diag);
  const ent = _shotEntscheiden('wheel:' + fp, urteil, serie);
  const unvoll = ent.art === 'unvollstaendig';
  if (ent.art === 'wiederholen') {
    _shotProtokollEintrag('Wheel', wer, data.diag, urteil, ent.versuch, 'wiederholt');
    showStatus('⚠️ ' + wer + ': Bild unvollständig (' + urteil.grund + ') – Wiederholung ' + ent.versuch + '/' + SHOT_WIEDERHOLUNGEN, 'error');
    _wheelGenQueue.unshift(job);
    _wheelGenWeiter(data.reqId);
    return;
  }
  if (unvoll && _hat(_mbsWheelShots, fp)) {
    _shotProtokollEintrag('Wheel', wer, data.diag, urteil, ent.versuch, 'nicht gespeichert – das vorhandene Bild bleibt');
    showStatus('⚠️ ' + wer + ': unvollständig (' + urteil.grund + ') – das vorhandene Bild bleibt', 'error');
    _wheelGenWeiter(data.reqId);
    return;
  }
  _shotProtokollEintrag('Wheel', wer, data.diag, urteil, ent.versuch, unvoll ? 'gespeichert (unvollständig)' : 'gespeichert');
  // Das nächste Outfit startet gleich; das Verkleinern und Speichern dieses Bildes läuft nebenher
  _wheelGenWeiter(data.reqId);
  const imgEl = new Image();
  imgEl.onload = () => {
    // Gleiche Größe wie bei Profil- und LSCG-Bildern (früher nur 260×520 – zu unscharf in der Großansicht)
    const MAX_W = WHEEL_BILD_MAX_W, MAX_H = WHEEL_BILD_MAX_H;
    let w = imgEl.naturalWidth, h = imgEl.naturalHeight;
    const scale = Math.min(1, MAX_W / w, MAX_H / h);
    w = Math.round(w * scale); h = Math.round(h * scale);
    const canvas = document.createElement('canvas');
    canvas.width = w; canvas.height = h;
    canvas.getContext('2d').drawImage(imgEl, 0, 0, w, h);
    _mbsWheelShots[fp] = canvas.toDataURL('image/jpeg', 0.88);
    _saveMbsWheelShots();
    // In der aktuellen Größe aufgenommen → nie wieder als "niedrig aufgelöst" neu machen (auch wenn die Pose das Bild klein hält)
    if (!_wheelHoch.has(fp)) { _wheelHoch.add(fp); _kleinSpeichern(WHEEL_HOCH_KEY, _wheelHoch); }
    // Nur die Karten mit diesem Bild austauschen – nicht den ganzen Tab (jedes Bild neu) nach jedem Foto
    if (_activeTab === 'lscg-wheel' && !_wheelBildAktualisieren(fp)) _debouncedRenderMbsWheelTab();
    if (unvoll) showStatus('⚠️ ' + wer + ': gespeichert, aber unvollständig (' + urteil.grund + ')', 'error');
    else showStatus('✅ Wheel-Screenshot gespeichert', 'success');
  };
  imgEl.src = data.data;
}

// Lightbox (nutzt die LSCG-Lightbox-Elemente)
function mbsWheelOpenShot(_unused, mn, oi, geladen) {
  mn = _mbsNum(mn);
  const r = _mbsWheelData.find(x => _mbsNum(x.memberNumber) === mn);
  const o = r?.outfits[oi];
  if (!o) return;
  const fp  = _mbsOutfitFp(o);
  // Liegt das Bild noch in der Datenbank: erst holen, dann öffnen (einmal; "geladen" verhindert eine Schleife, falls die Zeile fehlt)
  if (!geladen && !_hat(_mbsWheelShots, fp) && _bildKeys.wheel && _bildKeys.wheel.has(fp)) {
    _bildHolen('wheel', [fp]).then(() => mbsWheelOpenShot(_unused, mn, oi, true), () => {});
    return;
  }
  const img = _mbsWheelShots[fp];
  if (!img) return;
  // Die Lightbox wird mit LSCG geteilt. Ohne eigene Herkunft fand
  // deleteOsScreenshotFromLb() weder mk noch key und loeschte nichts.
  _osLightboxMk     = null;
  _osLightboxKey    = null;
  _osLightboxWheelFp = fp;
  _osLightboxNeuSetzen(() => mbsWheelCaptureShot(mn, oi));
  _osLbNavSetzen('wm_' + mn, 'oi', (i) => () => mbsWheelOpenShot(0, mn, i), oi);
  document.getElementById('osLbImg').src = img;
  document.getElementById('osLbName').textContent = o.name;
  // wie bei LSCG: Spieler, Nummer und Datum (wann das Outfit zuerst gesehen wurde)
  document.getElementById('osLbSub').textContent  = '🎡 ' + (r.name || '') + ' #' + mn
    + (o.firstSeen ? ' · ' + new Date(o.firstSeen).toLocaleDateString('de-DE') : '');
  document.getElementById('osLightbox').classList.add('open');
}

// Der Anlegen-Kern für MBS-Items (gleiche Methode wie Profil-Ausführung). melden: true = echtes Anlegen
// (Schloss-Regeln, Meldungen), 'bild' = Screenshot, jedes Schloss wird weggelassen. Kein Wrapper, kein Sync.
function _mbsApplyKern(items, melden) {
  return 'var _items=' + JSON.stringify(items) + ';'
    + _lockFilterPrelude(melden)
    + '_items.forEach(function(it){'
    + '  try{'
    + '    var _a=AssetGet(Player.AssetFamily,it.group,it.asset);'
    + '    if(!_a)return;'
    + '    var _c=it.craft&&it.craft.Name?it.craft:null;'
    + '    var _p=__bcuLockFix(it.group,it.asset,it.property??null);'
    // Der 7. Parameter von InventoryWear ist "Craft", NICHT die Property. Früher landete die
    // Property (samt Schloss) dort: BC wertete sie als Crafting-Rezept aus, das Schloss kam nie
    // ans Item (AFC/DOGS-Schutz griff nicht), und die Crafting-Infos waren verfälscht.
    // Jetzt wie beim LSCG-Weg: ohne Craft anziehen, dann Craft und Property direkt setzen
    // (kein erneutes Crafting-Vorkonfigurieren, das z. B. ein Crafting-Schloss anlegen würde).
    + '    var _w=InventoryWear(Player,it.asset,it.group,it.colors,0,Player.MemberNumber,null,false)'
    + '      ||Player.Appearance.find(function(a){return a.Asset&&a.Asset.Group&&a.Asset.Group.Name===it.group;});'
    + '    if(!_w)return;'
    + '    if(_c)_w.Craft=JSON.parse(JSON.stringify(_c));'
    + '    _w.Property=Object.assign(_w.Property||{},_p?JSON.parse(JSON.stringify(_p)):{});'
    + '    if(it.tr&&Object.keys(it.tr).length)_w.Property.TypeRecord=it.tr;'
    + '  }catch(_e){console.warn("[BCU-MBS]",it.asset,_e.message);}'
    + '});'
    + 'CharacterRefresh(Player,false,false);';
}

// Baut InventoryWear-Code aus MBS-Items (Run-Button): legt an und synchronisiert danach.
// Die Bilder (Serie und Einzelaufnahme) laufen über _wheelShotCode und syncen nie.
function _mbsBuildApplyCode(items) {
  return '(function(){'
    + 'try{'
    + _mbsApplyKern(items, true)
    + 'setTimeout(function(){'
    + '  if(typeof ServerPlayerAppearanceSync==="function")ServerPlayerAppearanceSync();'
    + '  else ServerSend("AccountUpdate",{Appearance:Player.Appearance});'
    + '},300);'
    + '}catch(e){console.error("[BCU-MBS]",e);}})();';
}

// ── Undo: Appearance-Snapshot im BC-Tab (max 5 Schritte) ─────────────────────
function _bcuSnapshotCode() {
  return '(function(){try{'
    + 'window.__BCU_UNDO=window.__BCU_UNDO||[];'
    + 'window.__BCU_UNDO.push(CharacterAppearanceBundle(Player));'
    + 'if(window.__BCU_UNDO.length>5)window.__BCU_UNDO.shift();'
    + '}catch(e){console.warn("[BCU-Undo]",e.message);}})();';
}

function bcuUndoAppearance() {
  if (!_connected) { showStatus('❌ Nicht verbunden', 'error'); return; }
  bcSend({ type: 'EXEC', code: '(function(){try{'
    + 'var s=window.__BCU_UNDO;'
    + 'if(!s||!s.length){console.warn("[BCU-Undo] Stack leer");return;}'
    + 'var b=s.pop();'
    + 'ServerAppearanceLoadFromBundle(Player,Player.AssetFamily,b);'
    + 'CharacterRefresh(Player,false,false);'
    + 'setTimeout(function(){'
    + '  if(typeof ServerPlayerAppearanceSync==="function")ServerPlayerAppearanceSync();'
    + '  else ServerSend("AccountUpdate",{Appearance:Player.Appearance});'
    + '},300);'
    + '}catch(e){console.error("[BCU-Undo]",e);}})();' });
  showStatus('↩ Vorheriges Aussehen wird wiederhergestellt…', 'info');
}

function mbsWheelApply(mn, oi) {
  if (!_connected) { showStatus('❌ Nicht verbunden', 'error'); return; }
  const r = _mbsWheelData.find(x => x.memberNumber === mn);
  const o = r?.outfits[oi];
  if (!o) return;

  // Aktuelles Aussehen für Undo sichern
  bcSend({ type: 'EXEC', code: _bcuSnapshotCode() }, true);

  if (CURSE_DEFAULT_OUTFIT_CODE) {
    bcSend({ type: 'EXEC', code: _applyBundleWithSync(CURSE_DEFAULT_OUTFIT_CODE) });
    setTimeout(function() {
      if (!_connected) return;
      bcSend({ type: 'EXEC', code: _mbsBuildApplyCode(o.items) });
    }, 600);
    showStatus('🏠→▶ Standard-Outfit + "' + o.name + '" wird angewendet…', 'info');
  } else {
    bcSend({ type: 'EXEC', code: _mbsBuildApplyCode(o.items) });
    showStatus('▶ MBS Outfit "' + o.name + '" wird angewendet…', 'info');
  }

}

function mbsWheelSaveProfile(mn, oi) {
  const r = _mbsWheelData.find(x => x.memberNumber === mn);
  const o = r?.outfits[oi];
  if (!o) return;
  const defaultName = escHtml(r.name) + ' – ' + o.name;
  const name = prompt('Profil-Name:', defaultName);
  if (!name?.trim()) return;
  const trimmed = name.trim();
  if (PROFILES[trimmed] && !confirm('Profil "' + trimmed + '" existiert bereits. Überschreiben?')) return;
  PROFILES[trimmed] = {
    name: trimmed,
    date: new Date().toLocaleDateString('de-DE'),
    items: o.items,
  };
  _saveProfiles();
  // Das Wheel-Bild dieses Outfits geht mit ins Profil (ein überschriebenes Profil bekommt das passende Bild). Liegt es noch in der
  // Datenbank, wird es erst geholt.
  const fp = _mbsOutfitFp(o);
  const weiter = () => {
    const bild = _mbsWheelShots[fp];
    if (bild) {
      PROFILE_SCREENSHOTS[trimmed] = bild;
      _saveProfileScreenshots();
    }
    showStatus('✅ Profil "' + trimmed + '" gespeichert (' + o.items.length + ' Items' + (bild ? ', inkl. Bild' : '') + ')', 'success');
  };
  if (!_hat(_mbsWheelShots, fp) && _bildKeys.wheel && _bildKeys.wheel.has(fp)) _bildHolen('wheel', [fp]).then(weiter, weiter);
  else weiter();
}

function _handleOutfitScanData(data) {
  if (data.err) { showStatus('❌ Outfit-Scan: ' + data.err, 'error'); return; }
  const results = data.results ?? [];
  if (!results.length) { if (_activeTab === 'outfit-scan') renderOutfitScanTab(); return; }

  // Phase 1 (synchron, schnell): Einträge anlegen OHNE Fingerprint-Berechnung.
  // So wird die UI nicht blockiert – _computeFilteredFp macht LZString.decompress + JSON.parse
  // für jeden Charakter, was bei 20+ Leuten mehrere Sekunden dauern würde.
  const ts = Date.now();
  const newVersions = []; // { mk, vIdx } – für spätere Fingerprint-Berechnung
  for (const r of results) {
    const mk = String(r.memberNumber);
    if (!LSCG_DB[mk]) LSCG_DB[mk] = { name: r.name, nickname: r.nickname ?? null, versions: [] };
    else { LSCG_DB[mk].name = r.name; LSCG_DB[mk].nickname = r.nickname ?? null; }
    const entry = LSCG_DB[mk];
    if (r.code) {
      // Prüfen ob ein noch-fingerprint-loser Eintrag mit diesem Code schon existiert
      const dup = entry.versions.find(function(v){ return v.code === r.code; });
      if (!dup) {
        entry.versions.push({ code: r.code, fingerprint: null, ts });
        if (entry.versions.length > LSCG_MAX_VERSIONS)
          entry.versions = entry.versions.slice(-LSCG_MAX_VERSIONS);
        newVersions.push({ mk, vIdx: entry.versions.length - 1 });
      }
    }
  }

  // Sofort speichern (mit null-Fingerprints) damit Daten nicht verloren gehen
  _saveLscgDB();
  if (_activeTab === 'outfit-scan') renderOutfitScanTab();

  // Phase 2 (asynchron, je 3 Chars pro Tick): Fingerprints berechnen + Dedup
  // Blockiert die UI nicht mehr – der Nutzer sieht sofort die neuen Karten
  if (newVersions.length) {
    const CHUNK = 3;
    function _fpChunk(i) {
      const end = Math.min(i + CHUNK, newVersions.length);
      for (let j = i; j < end; j++) {
        const {mk, vIdx} = newVersions[j];
        const entry = LSCG_DB[mk];
        if (!entry?.versions?.[vIdx]) continue;
        const v = entry.versions[vIdx];
        if (!v.code) continue;
        v.fingerprint = _computeFilteredFp(v.code);
        // Dedup nur für diesen Eintrag nach Fingerprint-Berechnung
        _dedupeVersions(entry);
      }
      if (end < newVersions.length) {
        setTimeout(function(){ _fpChunk(end); }, 0);
      } else {
        _saveLscgDB();
        if (_activeTab === 'outfit-scan') renderOutfitScanTab();
        // Auto-Capture für neue Versionen (Fingerprints sind jetzt bekannt)
        if (_connected && !data._auto && lscgAutoBildAn()) {
          const existingKeys = new Set(_osCaptureQueue.map(function(i) { return i.mk + '|' + i.vIdx; }));
          const toCapture = [];
          newVersions.forEach(function(nv) {
            const versions = LSCG_DB[nv.mk]?.versions;
            if (!Array.isArray(versions)) return;
            const v = versions[nv.vIdx];
            if (!v) return;
            const fp  = v.fingerprint ?? null;
            const key = fp ? (nv.mk + '|' + fp) : nv.mk;
            if (!_hatBild('lscg', key) && _bildExistenzSicher('lscg') && !existingKeys.has(nv.mk + '|' + nv.vIdx)) {
              toCapture.push(nv);
            }
          });
          if (toCapture.length) {
            for (let i = toCapture.length - 1; i >= 0; i--) _osCaptureQueue.unshift(toCapture[i]);
            if (!_osCaptureRunning) _runNextOsCapture();
          }
        }
      }
    }
    setTimeout(function(){ _fpChunk(0); }, 0);
  }

  // Auto-Capture: nur bei MANUELLEM Scan, nach Fingerprint-Berechnung (Phase 2)
  // Wird am Ende von _fpChunk ausgelöst wenn Fingerprints bekannt sind. Abschaltbar (lscgAutoBildAn).
  if (_connected && !data._auto && newVersions.length === 0 && lscgAutoBildAn()) {
    // Keine neuen Versionen → direkt Screenshots prüfen
    const existingKeys = new Set(_osCaptureQueue.map(function(i) { return i.mk + '|' + i.vIdx; }));
    const toCapture = [];
    results.forEach(function(r) {
      const mk = String(r.memberNumber);
      const versions = LSCG_DB[mk]?.versions;
      if (!Array.isArray(versions)) return;
      versions.forEach(function(v, vIdx) {
        const fp  = v?.fingerprint ?? null;
        const key = fp ? (mk + '|' + fp) : mk;
        if (!_hatBild('lscg', key) && _bildExistenzSicher('lscg') && !existingKeys.has(mk + '|' + vIdx)) {
          toCapture.push({ mk, vIdx });
        }
      });
    });
    if (toCapture.length) {
      for (let i = toCapture.length - 1; i >= 0; i--) _osCaptureQueue.unshift(toCapture[i]);
      if (!_osCaptureRunning) _runNextOsCapture();
    }
  }

  showStatus('✅ ' + (data.room ?? '') + ': ' + results.length + ' Chars gescannt', data._auto ? 'info' : 'success');
}

// Item-Anzahl und Schlösser einer Version aus dem LZString-Code – einmal entpacken,
// beides merken (Karten brauchen die Anzahl, Filter und Abzeichen die Schlösser).
// Der Schlüssel enthält Länge und Ende des Codes, damit ein reparierter Code neu gelesen wird.
const _osInfoCache = {};   // Schlüssel → { n: Anzahl Items, locks: [{ g, lb, by, kat }] }
function _osInfoKey(code, cacheKey) {
  return (cacheKey || '') + '|' + code.length + '|' + code.slice(-16);
}
function _osDecodeInfo(code, cacheKey) {
  if (!code) return { n: 0, locks: [] };
  const k = _osInfoKey(code, cacheKey);
  if (_osInfoCache[k]) return _osInfoCache[k];
  const info = { n: 0, locks: [] };
  try {
    const arr = JSON.parse(LZString.decompressFromBase64(code));
    if (Array.isArray(arr)) {
      info.n = arr.length;
      arr.forEach(function(it) {
        const p = it && it.Property;
        const kat = _lockKatTool(p);
        if (kat) info.locks.push({ g: String(it.Group || '?'), lb: _lockAnzeigeName(p), by: p.LockMemberNumber ?? null, kat: kat });
      });
    }
  } catch(e) {}
  _osInfoCache[k] = info;
  return info;
}
function _osItemCount(code, cacheKey) {
  return _osDecodeInfo(code, cacheKey).n;
}

// ── Schloss-Filter im LSCG-Tab ───────────────────────────────────────────────
// Zeigt nur Versionen mit bestimmten Schlössern – zum gezielten Testen der
// Schloss-Regeln (Einstellungen → Werkzeuge → Fremde Schlösser).
// AFC-Schloss = Herzschloss (HighSecurityPadlock + Name "Heart Padlock"/HeartLockId),
// nicht das normale BC-Lover-Schloss.
const OS_LOCK_FILTER = {
  schloss: function(l) { return true; },
  dogs:    function(l) { return l.kat === 'mod:DeviousPadlock'; },
  afc:     function(l) { return l.kat === 'mod:AFCHeart'; },
  timer:   function(l) { return !l.kat.startsWith('mod:') && /Timer/.test(l.lb); },
  code:    function(l) { return l.kat === 'code'; },
  lover:   function(l) { return !l.kat.startsWith('mod:') && /^Lovers/.test(l.lb); },
  owner:   function(l) { return !l.kat.startsWith('mod:') && /^Owner/.test(l.lb); },
  mod:     function(l) { return l.kat.startsWith('mod:') && l.kat !== 'mod:DeviousPadlock' && l.kat !== 'mod:AFCHeart'; },
};
let _osLockFilter = '';
let _osLockScanToken = 0;

// Der Suchtext zerlegt (Textbegriffe + Datumsbegriffe), nur neu berechnet, wenn sich der Suchtext ändert
let _osSucheCache = { q: null, such: null };
function _osSuche() {
  if (_osSucheCache.q !== _osSearchQuery) _osSucheCache = { q: _osSearchQuery, such: _sucheZerlegen(_osSearchQuery) };
  return _osSucheCache.such;
}
// true, sobald nicht mehr jede Version eines Spielers gezeigt wird (Schloss-, Favoriten- oder Datumsfilter)
function _osVersionenGefiltert() {
  return !!(_osLockFilter || _osFavFilter || _osBildFilter || _osSuche().datum.length);
}

function _osVersionPasst(v, mk, idx) {
  if (_osFavFilter && !_osOutfitFavs.has(_osOutfitFavKey(mk, v, idx))) return false;
  if (_osBildFilter === 'new') { if (!(v && v.ts && Date.now() - v.ts < NEU_MS)) return false; }
  else if (_osBildFilter) {
    const hatBild = _hatBild('lscg', v && v.fingerprint ? mk + '|' + v.fingerprint : mk);   // wie die Karte (Versions-Schlüssel)
    if (hatBild !== (_osBildFilter === 'withshot')) return false;
  }
  // Datum in der Suche: nur die Outfits (Versionen) von diesem Tag
  const datum = _osSuche().datum;
  if (datum.length && !datum.some(d => _datumPasst(d, v && v.ts))) return false;
  if (!_osLockFilter) return true;
  const pred = OS_LOCK_FILTER[_osLockFilter];
  if (!pred || !v || !v.code) return false;
  return _osDecodeInfo(v.code, v.fingerprint || (mk + '_' + idx)).locks.some(pred);
}

function _osLockIcon(l) {
  if (l.kat === 'mod:DeviousPadlock') return '😈';
  if (l.kat === 'mod:AFCHeart') return '💞';
  if (l.kat.startsWith('mod:')) return '🧩';
  if (/^Lovers/.test(l.lb)) return '💕';
  if (/^Owner/.test(l.lb)) return '👑';
  if (/Timer/.test(l.lb)) return '⏱️';
  if (l.kat === 'code') return '🔢';
  return '🔒';
}

// Erst alle noch nicht gelesenen Codes in Häppchen entpacken (große Sammlungen
// frieren sonst die Oberfläche ein), dann gefiltert neu zeichnen.
function osSetLockFilter(val) {
  _osLockFilter = OS_LOCK_FILTER[val] ? val : '';
  const sel = document.getElementById('osLockFilter');
  if (sel && sel.value !== _osLockFilter) sel.value = _osLockFilter;
  const token = ++_osLockScanToken;
  if (!_osLockFilter) { renderOutfitScanTab(); return; }
  const offen = [];
  Object.keys(LSCG_DB).forEach(function(mk) {
    (LSCG_DB[mk]?.versions || []).forEach(function(v, i) {
      if (v?.code && !_osInfoCache[_osInfoKey(v.code, v.fingerprint || (mk + '_' + i))]) offen.push([mk, i]);
    });
  });
  let i = 0;
  (function schritt() {
    if (token !== _osLockScanToken) return;   // Filter inzwischen gewechselt
    const ende = Math.min(i + 60, offen.length);
    for (; i < ende; i++) {
      const v = LSCG_DB[offen[i][0]]?.versions?.[offen[i][1]];
      if (v?.code) _osDecodeInfo(v.code, v.fingerprint || (offen[i][0] + '_' + offen[i][1]));
    }
    if (i < offen.length) {
      // Tab inzwischen verlassen: das Entpacken läuft zu Ende (füllt nur den Zwischenspeicher), aber es wird nichts mehr in den leeren Tab gezeichnet
      const body = _activeTab === 'outfit-scan' ? document.getElementById('outfitScanBody') : null;
      if (body) body.innerHTML = '<div class="os-empty">🔍 Durchsuche Outfits nach Schlössern… ' + i + ' / ' + offen.length + '</div>';
      setTimeout(schritt, 0);
      return;
    }
    if (_activeTab === 'outfit-scan') renderOutfitScanTab();
  })();
}

// LSCG Outfits zeichnet portionsweise (_plStart): Spieler-Blöcke (Hüllen) entstehen beim Scrollen, ihre Karten-Streifen füllt
// _osStripIO, sobald ein Block in die Nähe kommt (800px), und _osFreiIO leert sie wieder, wenn er weit weg ist (ab 3000px; der
// Abstand dazwischen verhindert Flackern). Früher füllte ein Hintergrund-Füller im Leerlauf ALLE 17.000 Karten (~500.000 Knoten,
// fast volle CPU) – der ist ersatzlos weg. An den DATEN ändert sich nichts, nur daran, was gerade im DOM steht.
let _osStripIO = null;   // Füll-Beobachter (renderOutfitScanTab)
let _osFreiIO = null;    // Freigabe-Beobachter (renderOutfitScanTab)
let _osGezeichnet = null; // Set: alle Spieler der aktuellen Zeichnung (im DOM oder noch in einer späteren Portion)
function _osBeobachterTrennen() {
  if (_osStripIO) { try { _osStripIO.disconnect(); } catch (e) {} _osStripIO = null; }
  if (_osFreiIO) { try { _osFreiIO.disconnect(); } catch (e) {} _osFreiIO = null; }
}
// Scroll-Wurzel für die Beobachter: der Body selbst, wenn er scrollt (overflow-y auto/scroll), sonst null (Fenster)
function _osScrollWurzel(body) {
  try {
    const o = getComputedStyle(body).overflowY;
    if (o === 'auto' || o === 'scroll') return body;
  } catch (e) {}
  return null;
}
// Leeren Streifen mit den Karten seines Spielers füllen. true = gefüllt (danach Lazy-Bilder beobachten).
function _osStreifenFuellen(strip) {
  if (!strip || !strip.hasAttribute('data-os-lazy') || !_osKartenBauer) return false;
  const mk = strip.getAttribute('data-os-lazy');
  strip.removeAttribute('data-os-lazy');
  strip.innerHTML = _osKartenBauer(mk);
  return true;
}
// Darf der Streifen dieses Spielers geleert werden? Nicht, solange die Lightbox ihn zeigt (Blättern liest die Karten) oder
// gerade ein Bild von ihm aufgenommen wird. (Die Warteschlange zählt nicht: in einer Serie stünde sonst fast jeder drin.)
function _osDarfLeeren(mk) {
  mk = String(mk);
  if (_osLightboxMk != null && String(_osLightboxMk) === mk) return false;
  for (const k in _pendingOsCapture) { const e = _pendingOsCapture[k]; if (e && String(e.mk) === mk) return false; }
  return true;
}
// Gefüllten Streifen eines weit entfernten Blocks wieder leeren; die Platzhalterhöhe (--os-strip-h) hält die Stelle.
// Nie einen noch leeren Streifen (data-os-lazy). Verloren geht nur die waagerechte Scrollposition des Streifens.
function _osStreifenLeeren(block, body) {
  const strip = block && block.querySelector ? block.querySelector('.os-strip') : null;
  if (!strip || strip.hasAttribute('data-os-lazy')) return false;
  const mk = String(block.id || '').slice(4);   // id = 'osm_' + mk
  if (!mk || !_osDarfLeeren(mk)) return false;
  const io = _lazyImgIOs.get(body);
  if (io) strip.querySelectorAll('img').forEach(function(i) { try { io.unobserve(i); } catch (e) {} });
  strip.innerHTML = '';
  strip.setAttribute('data-os-lazy', mk);
  return true;
}
// LSCG Outfits: DOM beim Verlassen des Tabs freigeben (Aufruf durch switchTab). Die DATEN bleiben unberührt; beim Zurückkommen
// zeichnet switchTab neu. Verloren geht nur, was allein im DOM stand: zugeklappte Spieler und die Scrollposition.
function _osDomFreigeben() {
  _osBeobachterTrennen();
  _osGezeichnet = null;
  const body = document.getElementById('outfitScanBody');
  if (!body) return;
  _plAbbauen(body);
  const io = _lazyImgIOs.get(body);
  if (io) { try { io.disconnect(); } catch (e) {} _lazyImgIOs.delete(body); }
  body.innerHTML = '';
}
// Nächster freier Moment des Browsers (Leerlauf); ohne requestIdleCallback ein kurzer Timer
function _naechsterLeerlauf(fn) {
  try {
    if (typeof requestIdleCallback === 'function') { requestIdleCallback(fn, { timeout: 400 }); return; }
  } catch (e) {}
  setTimeout(fn, 16);
}
let _osKartenBauer = null; // (mk, nurIdx) → Karten-HTML; wird von renderOutfitScanTab gesetzt, siehe _osBildAktualisieren

// Nach einem neuen Bild nur die Karten austauschen, die dieses Bild zeigen. renderOutfitScanTab() baut
// ALLE Karten aller Spieler neu – jedes Bild wird neu angelegt und dekodiert, nach jedem Screenshot.
// Mehrere Versionen mit gleichem Fingerabdruck teilen sich ein Bild (Schlüssel mk|fp) und werden alle
// ersetzt. true = erledigt; false = der Aufrufer muss komplett neu zeichnen.
function _osBildAktualisieren(storeKey) {
  const body = document.getElementById('outfitScanBody');
  if (!body || !_osKartenBauer) return false;
  const sep = String(storeKey).indexOf('|');
  const mk = sep === -1 ? String(storeKey) : String(storeKey).slice(0, sep);
  const versions = LSCG_DB[mk]?.versions;
  if (!Array.isArray(versions)) return false;
  const block = document.getElementById('osm_' + mk);
  // Kein Block: gehört der Spieler zur Liste, steht er nur noch nicht im DOM (spätere Portion) und entsteht dann gleich mit dem
  // Bild → nichts zu tun (sonst zeichnete jedes Bild einer Serie alles neu). Gehört er nicht dazu → komplett neu (wie bisher).
  if (!block) return !!(_osGezeichnet && _osGezeichnet.has(mk));
  if (block.querySelector('.os-strip[data-os-lazy]')) return true; // Streifen noch leer: Karten entstehen später mit dem Bild
  const karten = Array.from(block.querySelectorAll('.os-card[data-vidx]'));
  for (let idx = 0; idx < versions.length; idx++) {
    const fp = versions[idx]?.fingerprint;
    if ((fp ? mk + '|' + fp : mk) !== storeKey) continue;
    const html = _osKartenBauer(mk, idx);
    const alt = karten.find(c => c.dataset.vidx === String(idx));
    if (!html) { if (alt) return false; continue; }           // durch den Schloss-Filter nicht sichtbar
    if (!alt) return false;                                   // sollte da sein, ist es aber nicht
    alt.outerHTML = html;
  }
  _lazyImgBeobachten(body);
  return true;
}

function renderOutfitScanTab() {
  const body = document.getElementById('outfitScanBody');
  if (!body) return;
  // Vorige Zeichnung abbauen. Wie viele Spieler sie schon zeigte, wird gemerkt: ein Neuzeichnen (Scan, Bild, Filter) zeigt
  // mindestens wieder so viele, damit die Liste nicht schrumpft und die Scrollposition nicht springt.
  const vorherGezeigt = _plGezeigt(body);
  _osBeobachterTrennen();
  _plAbbauen(body);
  _osGezeichnet = null;

  const searchEl = document.getElementById('osSearchInput');
  if (searchEl && document.activeElement !== searchEl) searchEl.value = _osSearchQuery;

  // Nur Einträge mit gültigem versions-Array
  let members = Object.keys(LSCG_DB).filter(function(mk) {
    return LSCG_DB[mk] && Array.isArray(LSCG_DB[mk].versions) && LSCG_DB[mk].versions.length > 0;
  });

  if (!members.length) {
    body.innerHTML = '<div class="os-empty">Noch keine Outfits gespeichert.<br>Automatischer Scan beim Raum-Beitritt, oder „▶ Scannen“.</div>';
    return;
  }

  if (_osSearchQuery) {
    // Textbegriffe suchen im Spielernamen; Datumsbegriffe (5.10. · 05.10.2026 · 10.2026) filtern die Outfits (_osVersionPasst)
    const such = _osSuche();
    members = members.filter(function(mk) {
      const e = LSCG_DB[mk];
      const h = ((e.name ?? '') + ' ' + (e.nickname ?? '') + ' ' + mk).toLowerCase();
      return such.text.every(t => h.includes(t));
    });
    if (!members.length) {
      body.innerHTML = '<div class="os-empty">Keine Ergebnisse f\xfcr „' + escHtml(_osSearchQuery) + '“</div>';
      return;
    }
  }

  // Schloss- und Favoriten-Filter: nur Spieler mit mindestens einer passenden Version
  if (_osVersionenGefiltert()) {
    members = members.filter(function(mk) {
      return LSCG_DB[mk].versions.some(function(v, i) { return _osVersionPasst(v, mk, i); });
    });
    if (!members.length) {
      body.innerHTML = '<div class="os-empty">' + (_osFavFilter
        ? 'Keine einzeln favorisierten Outfits' + (_osLockFilter ? ' mit diesem Schloss' : '') + '.<br>Der Stern auf einer Karte merkt nur dieses eine Outfit.'
        : _osBildFilter === 'new' ? 'Keine neuen Outfits (letzte 48 Stunden).'
        : _osBildFilter === 'withshot' ? 'Keine Outfits mit Bild.'
        : _osBildFilter === 'noshot' ? 'Alle Outfits haben ein Bild.'
        : _osLockFilter ? 'Keine Outfits mit diesem Schloss gefunden.'
        : 'Keine Outfits zu diesem Datum gefunden.') + '</div>';
      return;
    }
  }

  members.sort(function(a, b) {
    const fa = _osFavs.has(a), fb = _osFavs.has(b);
    if (fa !== fb) return fa ? -1 : 1;
    if (_osSort === 'ts') { const d = _osNeuesterTs(b) - _osNeuesterTs(a); if (d) return d; }
    return (LSCG_DB[a].name ?? '').localeCompare(LSCG_DB[b].name ?? '');
  });
  const sortKnopf = document.getElementById('osSortBtn');
  if (sortKnopf) sortKnopf.textContent = _osSort === 'ts' ? '🕐 Zuletzt' : '🔤 Name';
  _osFilterKnoepfeSync();

  // Karten eines Spielers als HTML (wird erst gebaut, wenn der Block in die
  // Naehe des Sichtbereichs kommt – siehe _osStripIO unten)
  // nurIdx: nur diese eine Version (für _osBildAktualisieren)
  function _buildCardsHtml(mk, nurIdx) {
    const entry = LSCG_DB[mk];
    if (!entry || !Array.isArray(entry.versions)) return '';
    const letter = escHtml(((entry.name ?? mk)[0] ?? '?').toUpperCase());
    return [...entry.versions].reverse().map(function(v, i) {
      const realIdx  = entry.versions.length - 1 - i;
      if (nurIdx != null && realIdx !== nurIdx) return '';
      if (!_osVersionPasst(v, mk, realIdx)) return '';
      const isFav    = _osOutfitFavs.has(_osOutfitFavKey(mk, v, realIdx)); // nur DIESES Outfit
      const vNum     = entry.versions.length - i;
      const d        = new Date(v.ts);
      const ts       = d.toLocaleDateString('de-DE', { day:'2-digit', month:'2-digit', year:'2-digit' });
      const fp       = v.fingerprint;
      const info     = _osDecodeInfo(v.code, fp || (mk + '_' + realIdx));
      const itemCnt  = info.n;
      // Schloss-Abzeichen; Tooltip: Item-Gruppe, Schloss, wer es gesetzt hat (fremde Daten → escHtml)
      const lockHtml = info.locks.length
        ? ' <span class="os-card-locks" title="' + escHtml(info.locks.map(function(l) {
            return l.g + ': ' + l.lb + (l.by != null ? ' (#' + l.by + ')' : '');
          }).join('\n')) + '">' + [...new Set(info.locks.map(_osLockIcon))].join('') + '</span>'
        : '';
      const saved    = (fp && _lscgFpMap[fp]) ? _lscgFpMap[fp] : [];
      const hasCode  = !!v.code;
      // Strict lookup: only version-specific key, never the legacy mk fallback
      const vKey     = fp ? (mk + '|' + fp) : mk;
      const vThumb   = _hatBild('lscg', vKey) ? true : null;
      const isBroken = !!_osBrokenCodes[vKey];
      const tagHtml  = saved.length
        ? '<span class="os-card-tag saved" title="' + saved.map(function(k){return escHtml(k);}).join(', ') + '">✅ PROFIL</span>'
        : '<span class="os-card-tag">v' + vNum + '</span>';
      const thumbContent = vThumb
        ? _lazyImg('os', vKey)
        : (isBroken
            ? '<div class="os-card-placeholder broken">⚠️</div>'
            : '<div class="os-card-placeholder">' + letter + '</div>');
      const delBtn = vThumb
        ? '<button class="os-card-redo" onclick="event.stopPropagation();captureOsScreenshot(\'' + mk + '\',' + realIdx + ');showStatus(\'📸 Bild wird neu aufgenommen…\',\'info\')" title="Bild neu aufnehmen">🔄</button>'
          + '<button class="os-card-del" onclick="event.stopPropagation();deleteOsScreenshotKey(\'' + vKey + '\')" title="Bild löschen">🗑</button>'
        : '';
      const hintIcon = vThumb
        ? '<span class="os-card-hint">🔍</span>'
        : (isBroken ? '<span class="os-card-hint">🔧</span>' : '<span class="os-card-hint">📸</span>');
      const thumbClick = vThumb
        ? 'openOsLightboxVersion(\'' + mk + '\',' + realIdx + ')'
        : (isBroken
            ? 'openRepairOsCode(\'' + mk + '\',' + realIdx + ')'
            : 'captureOsScreenshot(\'' + mk + '\',' + realIdx + ');showStatus(\'📸 Bild wird aufgenommen…\',\'info\')');
      const unvollBild = vThumb && _bildUnvoll.has('lscg:' + vKey);
      const metaLabel = isBroken
        ? '<span style="color:#f87171">⚠️ Decode-Fehler</span>'
        : (hasCode ? itemCnt + ' Items' : '⚠ kein Code')
          + (unvollBild ? ' <span class="os-card-unvoll" style="color:#fbbf24" title="Beim Aufnehmen fehlten Teile (Details: Einstellungen → Werkzeuge → Aufnahme-Protokoll). Mit „Bild neu aufnehmen“ wiederholen.">⚠ unvollständig</span>' : '');
      const repairBtn = (isBroken && hasCode)
        ? '<button class="os-card-btn warn" onclick="openRepairOsCode(\'' + mk + '\',' + realIdx + ')" title="Korrekten Code einfügen">🔧 Repair</button>'
        : '';

      return '<div class="os-card' + (isBroken ? ' os-card-broken' : '') + '" data-mk="' + escHtml(mk) + '" data-vidx="' + realIdx + '">'
        + '<div class="os-card-thumb" onclick="' + thumbClick + '">'
        + thumbContent + tagHtml
        + '<button class="os-card-fav' + (isFav ? ' on' : '') + '" title="Nur dieses Outfit als Favorit" onclick="event.stopPropagation();toggleOsOutfitFav(\'' + mk + '\',' + realIdx + ')">' + (isFav ? '⭐' : '☆') + '</button>'
        + delBtn + hintIcon
        + '</div>'
        + '<div class="os-card-name">v' + vNum + (i === 0 ? ' <span style="font-size:.6875rem;color:var(--green)">neu</span>' : '') + '</div>'
        + '<div class="os-card-meta">' + metaLabel + lockHtml + ' · ' + ts + '</div>'
        + '<div class="os-card-actions">'
        + repairBtn
        + (!isBroken && hasCode ? '<button class="os-card-btn primary" onclick="osApplyOutfit(\'' + mk + '\',' + realIdx + ')">▶ Run</button>' : '')
        + (!isBroken && hasCode ? '<button class="os-card-btn" onclick="osCopyCode(\'' + mk + '\',' + realIdx + ')" title="Code in Zwischenablage">📋</button>' : '')
        + '<button class="os-card-btn os-card-favbtn' + (isFav ? ' fav-on' : '') + '" title="Nur dieses Outfit als Favorit" onclick="toggleOsOutfitFav(\'' + mk + '\',' + realIdx + ')">' + (isFav ? '⭐' : '☆') + '</button>'
        + (!isBroken && hasCode ? '<button class="os-card-btn" onclick="osSaveOutfitAsProfile(\'' + mk + '\',' + realIdx + ')" title="Als Profil speichern">💾</button>' : '')
        + '<button class="os-card-btn danger" onclick="deleteLscgVersion(\'' + mk + '\',' + realIdx + ')" title="Version löschen">🗑</button>'
        + '</div>'
        + '</div>';
    }).join('');
  }
  _osKartenBauer = _buildCardsHtml;

  // Hilfsfunktion: einen Member-Block als HTML-String bauen.
  // lazy=true → leerer Streifen mit Platzhalterhoehe, Karten folgen bei Sichtkontakt.
  function _buildMemberHtml(mk, lazy) {
    const entry = LSCG_DB[mk];
    const isFav = _osFavs.has(mk);
    const cards = lazy ? '' : _buildCardsHtml(mk);

    const nameHtml = escHtml(entry.name ?? mk)
      + (entry.nickname ? ' <span class="os-member-nick">„' + escHtml(entry.nickname) + '“</span>' : '');
    // Mit Schloss-/Favoriten-Filter: Treffer / alle Versionen
    const vcnt = _osVcntText(mk);

    return '<div class="os-member-block open' + (isFav ? ' os-fav' : '') + '" id="osm_' + escHtml(mk) + '">'
      + '<div class="os-member-hdr" onclick="toggleOsMember(\'' + mk + '\')">'
      + '<span class="os-member-name">' + nameHtml + '</span>'
      + '<span class="os-member-num">#' + escHtml(mk) + '</span>'
      + '<span class="os-member-vcnt">' + vcnt + '</span>'
      + '<button class="os-member-fav' + (isFav ? ' on' : '') + '" title="Spieler oben anheften (alle Outfits)" onclick="event.stopPropagation();toggleOsFav(\'' + mk + '\')">' + (isFav ? '⭐' : '☆') + '</button>'
      + '<span class="os-member-chevron">▶</span>'
      + '</div>'
      + '<div class="os-member-rows"><div class="os-strip"'+ (lazy ? ' data-os-lazy="' + escHtml(mk) + '"' : '') + '>' + cards + '</div></div>'
      + '</div>';
  }

  // Spieler-Blöcke portionsweise (_plStart): Karten nur für die ersten SOFORT Spieler, die übrigen Streifen bleiben leer
  // (Platzhalterhöhe) und füllen sich erst, wenn ihr Block in die Nähe des Sichtbereichs kommt (_osStripIO); weit weg geleert
  // werden sie wieder (_osFreiIO). Filter, Suche, Sortierung und Zähler oben arbeiten weiter auf ALLEN Spielern.
  const SOFORT = 8;
  try {
    _osGezeichnet = new Set(members);
    let fuellIO = null, freiIO = null;
    if (typeof IntersectionObserver !== 'undefined') {
      // #outfitScanBody scrollt selbst (.os-body: overflow-y auto). Ohne root wirkte rootMargin nur am Fenster, der Body schnitte
      // vorher ab – beide Abstände wären ~0 (Flackern). Scrollt dagegen die Seite, bleibt root null.
      const wurzel = _osScrollWurzel(body);
      // Nach dem Füllen NICHT unobserve: beim Zurückscrollen füllt sich ein geleerter Streifen wieder
      fuellIO = _osStripIO = new IntersectionObserver(function(entries) {
        let neu = false;
        for (const e of entries) {
          if (e.isIntersecting && _osStreifenFuellen(e.target.querySelector('.os-strip[data-os-lazy]'))) neu = true;
        }
        if (neu) _lazyImgBeobachten(body);
      }, { root: wurzel, rootMargin: '800px 0px' });
      freiIO = _osFreiIO = new IntersectionObserver(function(entries) {
        for (const e of entries) if (!e.isIntersecting) _osStreifenLeeren(e.target, body);
      }, { root: wurzel, rootMargin: '3000px 0px' });
    }
    let neueMks = [];        // Spieler der zuletzt eingefügten Portion (für nachher)
    let ersteRunde = true;
    _plStart(body, {
      anzahl: members.length,
      name: 'Spielern',
      mindestens: Math.min(vorherGezeigt, OS_MAX_VORAB),
      bauen: function(von, bis) {
        neueMks = members.slice(von, bis);
        return neueMks.map(function(mk, j) { return _buildMemberHtml(mk, von + j >= SOFORT); }).join('');
      },
      nachher: function() {
        const mks = neueMks; neueMks = [];
        if (fuellIO) {
          // Alle neuen Blöcke beobachten – auch die sofort gefüllten: auch sie werden weit weg geleert und wieder gefüllt
          for (const mk of mks) {
            const b = document.getElementById('osm_' + mk);
            if (b) { fuellIO.observe(b); freiIO.observe(b); }
          }
        } else {
          // Ohne IntersectionObserver (alte Umgebungen, Tests) wie früher alles sofort füllen
          body.querySelectorAll('.os-strip[data-os-lazy]').forEach(_osStreifenFuellen);
        }
        _lazyImgBeobachten(body, ersteRunde);   // erste Runde: alten Bild-Beobachter trennen (hält sonst abgehängte Bilder fest)
        ersteRunde = false;
      },
    }, true);
    // Platzhalterhoehe = echte Streifenhoehe, damit beim Befuellen nichts springt
    const echt = body.querySelector('.os-strip:not([data-os-lazy])');
    if (echt && echt.offsetHeight) body.style.setProperty('--os-strip-h', echt.offsetHeight + 'px');
  } catch(err) {
    console.error('[BCU] renderOutfitScanTab error:', err);
    body.innerHTML = '<div class="os-empty" style="color:#fb7185">⚠ Render-Fehler: ' + err.message + '</div>';
  }
}

function toggleOsMember(mk) {
  const el = document.getElementById('osm_' + mk);
  if (el) el.classList.toggle('open');
}

// Thumbnail-Klick: Lightbox wenn Bild vorhanden, sonst Capture starten
function osThumbClick(mk) {
  if (_getLscgScreenshot(mk)) {
    openOsLightbox(mk);
  } else {
    captureOsScreenshot(mk);
    showStatus('📸 Bild wird aufgenommen…', 'info');
  }
}

// Lightbox (Gro\xdfansicht im Tool)
let _osLightboxMk  = null;
let _osLightboxKey = null;  // version-specific key (mk|fp) or null
let _osLightboxWheelFp = null;  // MBS-Wheel: Outfit-Fingerprint (kann '' sein)
let _osLightboxNeu = null;       // Funktion, die das gezeigte Bild neu aufnimmt (null = nicht möglich)
function _osLightboxNeuSetzen(fn) {
  _osLightboxNeu = fn || null;
  const b = document.getElementById('osLbNeuBtn');
  if (b) b.style.display = _osLightboxNeu ? '' : 'none';
}
// Lightbox schließen und das gezeigte Outfit neu fotografieren (das alte Bild bleibt, bis das neue da ist)
function osLightboxNeuAufnehmen() {
  const fn = _osLightboxNeu;
  closeOsLightbox();
  if (fn) fn();
}

// ◀ ▶ und Tastatur (← → Esc): durch die Bilder desselben Spielers blättern – in der Reihenfolge, wie die Karten gezeigt
// werden (also mit dem aktiven Filter). Es zählen nur Karten mit Bild. LSCG und Wheel sind Bestandsaufnahmen: hier wird
// nur geschaut, bearbeitet wird in den Profilen.
let _osLbNav = { liste: [], pos: -1 };
function _osLbNavSetzen(blockId, attr, oeffner, aktuell) {
  let idxs = [];
  try {
    const block = document.getElementById(blockId);
    if (block) idxs = Array.from(block.querySelectorAll('.os-card[data-' + attr + ']'))
      .filter(c => c.querySelector('.os-card-del')).map(c => Number(c.dataset[attr]));
  } catch (e) {}
  const pos = idxs.indexOf(Number(aktuell));
  _osLbNav = pos < 0 ? { liste: [], pos: -1 } : { liste: idxs.map(oeffner), pos };
  _osLbNavKnoepfe();
}
function _osLbNavKnoepfe() {
  const zeige = (id, an) => { const b = document.getElementById(id); if (b) b.style.display = an ? '' : 'none'; };
  zeige('osLbPrev', _osLbNav.pos > 0);
  zeige('osLbNext', _osLbNav.pos >= 0 && _osLbNav.pos < _osLbNav.liste.length - 1);
}
function osLightboxBlaettern(richtung) {
  const n = _osLbNav.pos + richtung;
  if (n < 0 || n >= _osLbNav.liste.length) return;
  _osLbNav.liste[n]();   // öffnet die Nachbarkarte und berechnet die Liste neu
}
document.addEventListener('keydown', (e) => {
  const lb = document.getElementById('osLightbox');
  if (!lb || !lb.classList || !lb.classList.contains('open')) return;
  if (e.key === 'Escape') closeOsLightbox();
  else if (e.key === 'ArrowLeft') osLightboxBlaettern(-1);
  else if (e.key === 'ArrowRight') osLightboxBlaettern(1);
});

function openOsLightbox(mk, geladen) {
  // Liegt das Bild noch in der Datenbank: erst holen, dann öffnen (einmal; "geladen" verhindert eine Schleife, falls die Zeile fehlt)
  if (!geladen && _lscgBildAusstehend(mk, null).length) { _lscgBildDann(mk, null, () => openOsLightbox(mk, true)); return; }
  const img = _getLscgScreenshot(mk);
  if (!img) return;
  const entry = LSCG_DB[mk];
  _osLightboxMk  = mk;
  _osLightboxKey = null;
  _osLightboxWheelFp = null;
  _osLightboxNeuSetzen(null);
  _osLbNavSetzen('', 'vidx', () => null, -1);   // ältere Ansicht pro Spieler: kein Blättern
  document.getElementById('osLbImg').src   = img;
  document.getElementById('osLbName').textContent = entry ? (entry.name ?? mk) : mk;
  document.getElementById('osLbSub').textContent  = '#' + mk + (entry?.nickname ? ' · „' + entry.nickname + '”' : '');
  document.getElementById('osLightbox').classList.add('open');
}

function openOsLightboxVersion(mk, vIdx, geladen) {
  const v   = LSCG_DB[mk]?.versions?.[vIdx];
  const fp  = v?.fingerprint ?? null;
  const key = fp ? (mk + '|' + fp) : mk;
  if (!geladen && _lscgBildAusstehend(mk, fp).length) { _lscgBildDann(mk, fp, () => openOsLightboxVersion(mk, vIdx, true)); return; }
  const img = LSCG_SCREENSHOTS[key] || _getLscgScreenshot(mk, fp);
  if (!img) return;
  const entry = LSCG_DB[mk];
  const d   = v?.ts ? new Date(v.ts) : null;
  const dateStr = d ? d.toLocaleDateString('de-DE') : '';
  _osLightboxMk  = mk;
  _osLightboxKey = key;
  _osLightboxWheelFp = null;
  _osLightboxNeuSetzen(() => { captureOsScreenshot(mk, vIdx); showStatus('📸 Bild wird neu aufgenommen…', 'info'); });
  _osLbNavSetzen('osm_' + mk, 'vidx', (i) => () => openOsLightboxVersion(mk, i), vIdx);
  document.getElementById('osLbImg').src   = img;
  document.getElementById('osLbName').textContent = entry ? (entry.name ?? mk) : mk;
  document.getElementById('osLbSub').textContent  = '#' + mk
    + (entry?.nickname ? ' · „' + entry.nickname + '”' : '')
    + (dateStr ? ' · v' + (vIdx + 1) + ' · ' + dateStr : '');
  document.getElementById('osLightbox').classList.add('open');
}

function closeOsLightbox() {
  document.getElementById('osLightbox').classList.remove('open');
  document.getElementById('osLbImg').src = '';
  _osLightboxMk  = null;
  _osLightboxKey = null;
  _osLightboxWheelFp = null;
  _osLightboxNeu = null;
  _osLbNav = { liste: [], pos: -1 };
}

function deleteOsScreenshotFromLb() {
  // Wheel zuerst: der Fingerprint darf '' sein, daher explizit auf null pruefen
  if (_osLightboxWheelFp !== null) {
    if (!confirm('Wheel-Bild löschen?')) return;
    if (_mbsWheelShots[_osLightboxWheelFp]) delete _mbsWheelShots[_osLightboxWheelFp]; else if (_hatBild('wheel', _osLightboxWheelFp)) idbScreenshotDelete('wheel', _osLightboxWheelFp);
    _bildKeyWeg('wheel', _osLightboxWheelFp);
    _saveMbsWheelShots();
    if (_activeTab === 'lscg-wheel') _renderMbsWheelTab();
  } else if (_osLightboxKey) {
    deleteOsScreenshotKey(_osLightboxKey);
  } else if (_osLightboxMk) {
    deleteOsScreenshot(_osLightboxMk);
  }
  closeOsLightbox();
}

// Screenshot löschen (legacy per-member)
async function deleteOsScreenshot(mk) {
  if (!_hatBild('lscg', mk)) return;
  if (!confirm('Bild für #' + mk + ' löschen?\n\n' + _LSCG_PROFIL_KOPIEN_HINWEIS)) return;
  if (_lscgKopienOffen(mk)) await _lscgKopienLaden(mk);
  const n = _removeLscgScreenshotKeyFromProfiles(mk);
  if (LSCG_SCREENSHOTS[mk]) delete LSCG_SCREENSHOTS[mk]; else idbScreenshotDelete('lscg', mk);   // ggf. noch nicht im Speicher
  _bildKeyWeg('lscg', mk);
  _saveLscgScreenshots();
  if (_activeTab === 'outfit-scan') renderOutfitScanTab();
  showStatus('🗑️ Bild für #' + mk + ' gelöscht' + (n ? ' (+' + n + ' Profil-Kopien)' : ''), 'info');
}

// Screenshot löschen (version-specific key)
async function deleteOsScreenshotKey(key) {
  if (!_hatBild('lscg', key)) return;
  if (!confirm('Dieses Bild löschen?\n\n' + _LSCG_PROFIL_KOPIEN_HINWEIS)) return;
  if (_lscgKopienOffen(key)) await _lscgKopienLaden(key);
  const n = _removeLscgScreenshotKeyFromProfiles(key);
  if (LSCG_SCREENSHOTS[key]) delete LSCG_SCREENSHOTS[key]; else idbScreenshotDelete('lscg', key);   // ggf. noch nicht im Speicher
  _bildKeyWeg('lscg', key);
  _saveLscgScreenshots();
  if (_activeTab === 'outfit-scan') renderOutfitScanTab();
  showStatus('🗑️ Bild gelöscht' + (n ? ' (+' + n + ' Profil-Kopien)' : ''), 'info');
}

function saveOutfitToLscg(mk, vIdx) {
  const v = LSCG_DB[mk]?.versions?.[vIdx];
  if (!v?.code) { showStatus('❌ Kein Code vorhanden', 'error'); return; }
  const d = new Date(v.ts);
  const mmdd = String(d.getMonth() + 1).padStart(2, '0') + String(d.getDate()).padStart(2, '0');
  const safeName = (LSCG_DB[mk]?.name ?? mk).replace(/[^a-zA-Z0-9_\-]/g, '_').substring(0, 20);
  const key = safeName + '_' + mmdd;
  bcSend({
    type: 'EXEC',
    code: '(function(){try{'
      + 'if(typeof LSCG_OUTFITS==="undefined"){alert("LSCG nicht geladen!");return;}'
      + 'var _r=LSCG_OUTFITS.SetOutfitCode(' + JSON.stringify(key) + ',' + JSON.stringify(v.code) + ');'
      + 'console.log("[BCU] LSCG Save:", ' + JSON.stringify(key) + ', _r===0?"✅":"❌ "+_r);'
      + '}catch(e){console.error("[BCU]",e.message);}})();'
  }, true);
  showStatus('💾 "' + key + '" gespeichert → /lscg wear-outfit ' + key, 'success');
}

function copyLscgOutfitCode(mk, vIdx) {
  const v = LSCG_DB[mk]?.versions?.[vIdx];
  if (!v?.code) { showStatus('❌ Kein Code vorhanden', 'error'); return; }
  navigator.clipboard.writeText(v.code).then(function() { showStatus('📋 Code kopiert!', 'success'); });
}

// Einzelne Version löschen (Code + Screenshot)
async function deleteLscgVersion(mk, vIdx) {
  const entry = LSCG_DB[mk];
  if (!entry?.versions?.[vIdx]) return;
  const vNum = entry.versions.length - vIdx;
  const name = entry.name ?? ('#' + mk);
  if (!confirm('Version v' + vNum + ' von ' + name + ' löschen?\n\nDiese Aktion kann nicht rückgängig gemacht werden.\n' + _LSCG_PROFIL_KOPIEN_HINWEIS)) return;
  // Screenshot für diese Version löschen
  const fp  = entry.versions[vIdx]?.fingerprint ?? null;
  const key = fp ? (mk + '|' + fp) : null;
  if (key && _hatBild('lscg', key)) {
    if (_lscgKopienOffen(key)) {
      const version = entry.versions[vIdx];
      await _lscgKopienLaden(key);
      if (LSCG_DB[mk] !== entry || entry.versions[vIdx] !== version) return;   // währenddessen geändert: nichts mehr anfassen, die Version bleibt
    }
    _removeLscgScreenshotKeyFromProfiles(key);
    if (LSCG_SCREENSHOTS[key]) delete LSCG_SCREENSHOTS[key]; else idbScreenshotDelete('lscg', key);   // ggf. noch nicht im Speicher
    _bildKeyWeg('lscg', key);
    _saveLscgScreenshots();
  }
  // Fingerprint-Map bereinigen
  if (fp && _lscgFpMap[fp]) {
    _lscgFpMap[fp] = _lscgFpMap[fp].filter(function(k) { return k !== mk; });
    if (!_lscgFpMap[fp].length) delete _lscgFpMap[fp];
  }
  // Version aus DB entfernen
  entry.versions.splice(vIdx, 1);
  if (!entry.versions.length) {
    // Letzter Eintrag → ganzen Member löschen
    delete LSCG_DB[mk];
  }
  _saveLscgDB();
  renderOutfitScanTab();
  showStatus('🗑️ Version v' + vNum + ' gelöscht', 'info');
}

// ════════════════════════════════════════════════════════════════
//  FEATURE BLOCK: Tags · Quick-Switch · Stats · Color Tools
// ════════════════════════════════════════════════════════════════

// ── Feature 4: Profil-Tags ────────────────────────────────────

// (PROFILE_TAGS und _profileTagFilter stehen oben bei PROFILE_FAVS – renderProfileList braucht sie)

(async () => {
  const saved = await idbGet('BC_PROFILE_TAGS_v1');
  if (saved && typeof saved === 'object') {
    PROFILE_TAGS = saved;
    _renderProfileTagFilterRow();
  }
})();

function _saveProfileTags() {
  idbSet('BC_PROFILE_TAGS_v1', PROFILE_TAGS);
}

function profileGetTags(name) {
  return Array.isArray(PROFILE_TAGS[name]) ? PROFILE_TAGS[name] : [];
}

function profileAddTag(name, tag) {
  tag = tag.trim().toLowerCase().replace(/\s+/g, '-');
  if (!tag || tag.length > 30) return;
  if (!PROFILE_TAGS[name]) PROFILE_TAGS[name] = [];
  if (PROFILE_TAGS[name].includes(tag)) return;
  PROFILE_TAGS[name].push(tag);
  _saveProfileTags();
  _renderProfileTagFilterRow();
  _renderPmodTags(name);
}

function profileRemoveTag(name, tag) {
  if (!PROFILE_TAGS[name]) return;
  PROFILE_TAGS[name] = PROFILE_TAGS[name].filter(t => t !== tag);
  if (!PROFILE_TAGS[name].length) delete PROFILE_TAGS[name];
  _saveProfileTags();
  _renderProfileTagFilterRow();
  _renderPmodTags(name);
}

function profileAddTagFromModal() {
  const inp = document.getElementById('pmodTagInput');
  if (!inp || !_profileModalName) return;
  profileAddTag(_profileModalName, inp.value);
  inp.value = '';
}

function _renderPmodTags(name) {
  const row = document.getElementById('pmodTagsRow');
  if (!row) return;
  const tags = profileGetTags(name);
  row.innerHTML = tags.length
    ? tags.map(t => `<span class="profile-tag">${escHtml(t)} <span class="tag-del" onclick="profileRemoveTag('${escJsAttr(name)}','${escJsAttr(t)}')" title="Entfernen">✕</span></span>`).join('')
    : '<span style="color:var(--text3);font-size:.75rem">Keine Tags</span>';
}

function _allUsedTags() {
  const all = new Set();
  Object.values(PROFILE_TAGS).forEach(tags => tags.forEach(t => all.add(t)));
  return [...all].sort();
}

function setProfileTagFilter(tag) {
  _profileTagFilter = (_profileTagFilter === tag) ? null : tag;
  _renderProfileTagFilterRow();
  renderProfileList();
}

function _renderProfileTagFilterRow() {
  const row = document.getElementById('profileTagFilterRow');
  if (!row) return;
  const tags = _allUsedTags();
  if (!tags.length) { row.innerHTML = ''; return; }
  row.innerHTML = tags.map(t =>
    `<span class="tag-filter-chip${_profileTagFilter === t ? ' on' : ''}" onclick="setProfileTagFilter('${escJsAttr(t)}')">#${escHtml(t)}</span>`
  ).join('');
}

// Extend _renderProfileModal to also render tags
const _origRenderProfileModal = _renderProfileModal;
_renderProfileModal = function(name) {
  _origRenderProfileModal(name);
  _renderPmodTags(name);
};

// ── Feature 6 + 7: Statistiken ───────────────────────────────

let _statsCurrentTab = 'items';

function openStatsModal() {
  document.getElementById('statsModal')?.classList.add('open');
  statsShowTab('items', document.querySelector('.stats-tab-btn'));
}

function closeStatsModal() {
  document.getElementById('statsModal')?.classList.remove('open');
}

function statsShowTab(tab, btn) {
  _statsCurrentTab = tab;
  document.querySelectorAll('.stats-tab-btn').forEach(b => b.classList.toggle('active', b === btn));
  _renderStatsContent(tab);
}

function _renderStatsContent(tab) {
  const el = document.getElementById('statsContent');
  if (!el) return;
  if (tab === 'items')  { el.innerHTML = _buildItemStats(); return; }
  if (tab === 'groups') { el.innerHTML = _buildGroupStats(); return; }
  if (tab === 'colors') { el.innerHTML = _buildColorStats(); return; }
}

function _buildItemStats() {
  const counts = {};
  Object.values(PROFILES).forEach(p => {
    (p.items || []).forEach(it => {
      const key = it.asset || it.group || '?';
      counts[key] = (counts[key] || 0) + 1;
    });
  });
  const sorted = Object.entries(counts).sort((a,b) => b[1]-a[1]).slice(0, 40);
  if (!sorted.length) return '<p style="color:var(--text3)">Keine Profil-Daten vorhanden.</p>';
  const max = sorted[0][1];
  return '<div style="display:flex;flex-direction:column;gap:3px">'
    + sorted.map(([name, cnt], i) => `
      <div class="stats-row">
        <span class="stats-rank">#${i+1}</span>
        <span class="stats-label">${escHtml(name)}</span>
        <div class="stats-bar-wrap"><div class="stats-bar" style="width:${Math.round(cnt/max*100)}%"></div></div>
        <span class="stats-count">${cnt}×</span>
      </div>`).join('')
    + '</div>';
}

function _buildGroupStats() {
  const counts = {};
  Object.values(PROFILES).forEach(p => {
    (p.items || []).forEach(it => {
      const key = it.group || '?';
      counts[key] = (counts[key] || 0) + 1;
    });
  });
  const sorted = Object.entries(counts).sort((a,b) => b[1]-a[1]).slice(0, 30);
  if (!sorted.length) return '<p style="color:var(--text3)">Keine Profil-Daten vorhanden.</p>';
  const max = sorted[0][1];
  return '<div style="display:flex;flex-direction:column;gap:3px">'
    + sorted.map(([grp, cnt], i) => `
      <div class="stats-row">
        <span class="stats-rank">#${i+1}</span>
        <span class="stats-label">${escHtml(grp)}</span>
        <div class="stats-bar-wrap"><div class="stats-bar" style="width:${Math.round(cnt/max*100)}%;background:var(--blue)"></div></div>
        <span class="stats-count">${cnt}×</span>
      </div>`).join('')
    + '</div>';
}

function _buildColorStats() {
  const counts = {};
  Object.values(PROFILES).forEach(p => {
    (p.items || []).forEach(it => {
      const colors = Array.isArray(it.colors) ? it.colors : (it.colors ? [it.colors] : []);
      colors.forEach(c => {
        if (!c || c === 'Default') return;
        const hex = c.toLowerCase();
        counts[hex] = (counts[hex] || 0) + 1;
      });
    });
  });
  const sorted = Object.entries(counts).sort((a,b) => b[1]-a[1]).slice(0, 50);
  if (!sorted.length) return '<p style="color:var(--text3)">Keine Farbdaten vorhanden.</p>';
  const max = sorted[0][1];
  return '<div style="display:flex;flex-direction:column;gap:3px">'
    + sorted.map(([hex, cnt], i) => `
      <div class="stats-row">
        <span class="stats-rank">#${i+1}</span>
        <span class="stats-color-swatch" style="background:${escHtml(hex)}" title="${escHtml(hex)}"></span>
        <span class="stats-label" style="font-family:var(--font-mono);font-size:.75rem">${escHtml(hex)}</span>
        <div class="stats-bar-wrap"><div class="stats-bar" style="width:${Math.round(cnt/max*100)}%;background:${escHtml(hex)}"></div></div>
        <span class="stats-count">${cnt}×</span>
      </div>`).join('')
    + '</div>';
}

// ── Feature 1: Benutzerdefinierte Farbpaletten ────────────────

let USER_COLOR_THEMES = [];
try {
  USER_COLOR_THEMES = JSON.parse(localStorage.getItem('BC_USER_COLOR_THEMES_v1') || '[]');
  if (!Array.isArray(USER_COLOR_THEMES)) USER_COLOR_THEMES = [];
} catch { USER_COLOR_THEMES = []; }

function _saveUserColorThemes() {
  try { localStorage.setItem('BC_USER_COLOR_THEMES_v1', JSON.stringify(USER_COLOR_THEMES)); } catch {}
}

function _cfreqSaveAsUserTheme() {
  const name = prompt('Name für diese Farbpalette:', 'Meine Farben');
  if (!name?.trim()) return;
  const colors = Object.values(_cfreqChanges);
  if (!colors.length) {
    // collect current colors from global rows
    const hexInputs = document.querySelectorAll('#cfreq-content .cfreq-hex-inp');
    hexInputs.forEach(inp => { if (inp.value && inp.value !== inp.dataset.orig) colors.push(inp.value); });
    // fallback: collect all current hex values
    if (!colors.length) document.querySelectorAll('#cfreq-content .cfreq-hex-inp').forEach(inp => colors.push(inp.value));
  }
  const unique = [...new Set(colors.filter(c => /^#[0-9a-f]{6}$/i.test(c)))].slice(0, 8);
  if (!unique.length) { showStatus('⚠️ Keine Farben zum Speichern', 'error'); return; }
  const id = 'user_' + Date.now();
  USER_COLOR_THEMES.push({ id, icon: '🎨', name: name.trim(), colors: unique, user: true });
  _saveUserColorThemes();
  showStatus('✅ Farbpalette "' + name.trim() + '" gespeichert', 'success');
  // Re-render theme grid
  const grid = document.querySelector('.cfreq-theme-grid');
  if (grid) grid.innerHTML = _buildThemeGridHtml();
}

function _cfreqDeleteUserTheme(id) {
  if (!confirm('Farbpalette löschen?')) return;
  USER_COLOR_THEMES = USER_COLOR_THEMES.filter(t => t.id !== id);
  _saveUserColorThemes();
  const grid = document.querySelector('.cfreq-theme-grid');
  if (grid) grid.innerHTML = _buildThemeGridHtml();
}

function _buildThemeGridHtml() {
  const all = [...CFREQ_THEMES, ...USER_COLOR_THEMES];
  return all.map(th => {
    const swatches = th.colors.map(c => '<span class="cfreq-tswatch" style="background:' + c + '"></span>').join('');
    const delBtn = th.user
      ? '<button class="user-theme-del" onclick="event.stopPropagation();_cfreqDeleteUserTheme(\'' + th.id + '\')" title="Löschen">🗑</button>'
      : '';
    return '<div class="cfreq-theme-card" id="cfreq-tcard-' + th.id + '" onclick="_cfreqSelectTheme(\'' + th.id + '\')" title="' + escHtml(th.name) + '">'
      + '<div class="cfreq-tswatches">' + swatches + '</div>'
      + '<div class="cfreq-tname">' + escHtml(th.icon + ' ' + th.name) + '</div>'
      + delBtn
      + '</div>';
  }).join('');
}

// Extend _cfreqSelectTheme to also look in USER_COLOR_THEMES
const _origCfreqSelectTheme = _cfreqSelectTheme;
_cfreqSelectTheme = function(themeId) {
  const userTh = USER_COLOR_THEMES.find(t => t.id === themeId);
  if (!userTh) { _origCfreqSelectTheme(themeId); return; }
  if (_cfreqActiveTheme && _cfreqActiveTheme.id === themeId) {
    _cfreqActiveTheme = null;
    document.querySelectorAll('.cfreq-theme-card').forEach(c => c.classList.remove('active'));
    _cfreqRenderThemeEditor();
    return;
  }
  _cfreqActiveTheme = { id: themeId, name: userTh.name, icon: userTh.icon,
    colors: [...userTh.colors], selected: userTh.colors.map(() => true) };
  document.querySelectorAll('.cfreq-theme-card').forEach(c => c.classList.remove('active'));
  document.getElementById('cfreq-tcard-' + themeId)?.classList.add('active');
  _cfreqRenderThemeEditor();
};

// Inject extra color tool buttons + panels into a rendered color freq panel container
function _cfreqInjectToolButtons(containerId) {
  const container = document.getElementById(containerId);
  if (!container) return;
  // Rebuild theme grid to include user themes
  const grid = container.querySelector('.cfreq-theme-grid');
  if (grid) grid.innerHTML = _buildThemeGridHtml();
  // Don't inject twice
  if (container.querySelector('#cfreq-gradient-panel')) return;
  const actions = container.querySelector('.cfreq-actions');
  if (!actions) return;
  const extraRow = document.createElement('div');
  extraRow.className = 'cfreq-act-row';
  extraRow.style.marginTop = '4px';
  extraRow.innerHTML =
    '<button class="btn cfreq-act-btn" onclick="_cfreqSaveAsUserTheme()" title="Aktuelle Farben als eigene Palette speichern">💾 Palette speichern</button>' +
    '<button class="btn cfreq-act-btn" onclick="_cfreqToggleGradientPanel()" title="Farbverlauf generieren">🌈 Verlauf</button>' +
    '<button class="btn cfreq-act-btn" onclick="_cfreqToggleHarmonyPanel()" title="Harmonische Farben vorschlagen">🔮 Harmonien</button>';
  actions.appendChild(extraRow);

  const gradPanel = document.createElement('div');
  gradPanel.id = 'cfreq-gradient-panel';
  gradPanel.className = 'ctool-panel';
  gradPanel.style.display = 'none';
  gradPanel.innerHTML =
    '<div class="ctool-label">🌈 Farbverlauf-Generator</div>' +
    '<div class="ctool-row">' +
      'Von: <input type="color" id="cfreqGradFrom" value="#ff0000" oninput="_cfreqRenderGradient()" style="width:34px;height:26px;padding:1px;border:1px solid var(--border);border-radius:4px;cursor:pointer">' +
      '<input class="ctool-small-inp" id="cfreqGradFromHex" value="#ff0000" maxlength="7" oninput="document.getElementById(\'cfreqGradFrom\').value=this.value;_cfreqRenderGradient()">' +
      'Bis: <input type="color" id="cfreqGradTo" value="#0000ff" oninput="_cfreqRenderGradient()" style="width:34px;height:26px;padding:1px;border:1px solid var(--border);border-radius:4px;cursor:pointer">' +
      '<input class="ctool-small-inp" id="cfreqGradToHex" value="#0000ff" maxlength="7" oninput="document.getElementById(\'cfreqGradTo\').value=this.value;_cfreqRenderGradient()">' +
      'N: <input class="ctool-n-inp" type="number" id="cfreqGradN" value="5" min="2" max="16" oninput="_cfreqRenderGradient()">' +
    '</div>' +
    '<div id="cfreqGradSwatches" class="ctool-swatch-row"></div>' +
    '<div style="display:flex;gap:6px;margin-top:5px">' +
      '<button class="btn cfreq-act-btn" onclick="_cfreqAutoFillGradient()" title="Dunkelste + hellste Outfit-Farbe automatisch erkennen">🎯 Aus Outfit</button>' +
      '<button class="btn btn-primary cfreq-act-btn" onclick="_cfreqApplyGradient()" title="Verlauf auf alle Outfit-Farben proportional mappen">✅ Übernehmen</button>' +
      '<span style="font-size:.6875rem;color:var(--text3);align-self:center">Klick auf Farbe → Zwischenablage</span>' +
    '</div>';
  actions.after(gradPanel);

  const harmPanel = document.createElement('div');
  harmPanel.id = 'cfreq-harmony-panel';
  harmPanel.className = 'ctool-panel';
  harmPanel.style.display = 'none';
  harmPanel.innerHTML =
    '<div class="ctool-label">🔮 Komplementär-Vorschläge</div>' +
    '<div class="ctool-row">' +
      'Basisfarbe: <input type="color" id="cfreqHarmBase" value="#3b82f6" oninput="_cfreqRenderHarmony()" style="width:34px;height:26px;padding:1px;border:1px solid var(--border);border-radius:4px;cursor:pointer">' +
      '<input class="ctool-small-inp" id="cfreqHarmBaseHex" value="#3b82f6" maxlength="7" oninput="document.getElementById(\'cfreqHarmBase\').value=this.value;_cfreqRenderHarmony()">' +
    '</div>' +
    '<div id="cfreqHarmSwatches" style="display:flex;gap:12px;flex-wrap:wrap;margin-top:4px"></div>';
  gradPanel.after(harmPanel);
}

// Patch toggleOutfitColorFreq to inject tools after render
const _origToggleOutfitColorFreq = toggleOutfitColorFreq;
toggleOutfitColorFreq = function() {
  _origToggleOutfitColorFreq();
  if (document.getElementById('outfitColorFreqPanel')?.style.display !== 'none') {
    _cfreqInjectToolButtons('outfitColorFreqPanel');
  }
};

// Patch refreshOutfitColorFreq similarly
const _origRefreshOutfitColorFreq = refreshOutfitColorFreq;
refreshOutfitColorFreq = function() {
  _origRefreshOutfitColorFreq();
  _cfreqInjectToolButtons('outfitColorFreqPanel');
};

// Patch _refreshPmodColorFreq to inject tools after render
const _origRefreshPmodColorFreq = _refreshPmodColorFreq;
_refreshPmodColorFreq = function() {
  _origRefreshPmodColorFreq();
  if (document.getElementById('pmodColorFreqPanel')?.style.display !== 'none') {
    _cfreqInjectToolButtons('pmodColorFreqPanel');
  }
};

// ── Feature 2: Farbverlauf-Generator ─────────────────────────

let _cfreqGradPanelOpen = false;
let _cfreqHarmPanelOpen = false;
let _cfreqGradColors = [];

function _cfreqToggleGradientPanel() {
  _cfreqGradPanelOpen = !_cfreqGradPanelOpen;
  const p = document.getElementById('cfreq-gradient-panel');
  if (p) p.style.display = _cfreqGradPanelOpen ? '' : 'none';
  if (_cfreqGradPanelOpen) _cfreqRenderGradient();
}

function _cfreqToggleHarmonyPanel() {
  _cfreqHarmPanelOpen = !_cfreqHarmPanelOpen;
  const p = document.getElementById('cfreq-harmony-panel');
  if (p) p.style.display = _cfreqHarmPanelOpen ? '' : 'none';
  if (_cfreqHarmPanelOpen) _cfreqRenderHarmony();
}

function _lerp(a, b, t) { return Math.round(a + (b - a) * t); }

function _hexToRgb(hex) {
  const r = parseInt(hex.slice(1,3),16), g = parseInt(hex.slice(3,5),16), b = parseInt(hex.slice(5,7),16);
  return [r, g, b];
}

function _rgbToHex(r, g, b) {
  return '#' + [r,g,b].map(v => Math.max(0,Math.min(255,v)).toString(16).padStart(2,'0')).join('');
}

function _cfreqRenderGradient() {
  const fromHex = (document.getElementById('cfreqGradFrom')?.value || '#ff0000').toLowerCase();
  const toHex   = (document.getElementById('cfreqGradTo')?.value   || '#0000ff').toLowerCase();
  const n       = Math.max(2, Math.min(16, parseInt(document.getElementById('cfreqGradN')?.value) || 5));
  const fromRgb = _hexToRgb(fromHex), toRgb = _hexToRgb(toHex);
  _cfreqGradColors = Array.from({length: n}, (_, i) => {
    const t = n === 1 ? 0 : i / (n - 1);
    return _rgbToHex(_lerp(fromRgb[0], toRgb[0], t), _lerp(fromRgb[1], toRgb[1], t), _lerp(fromRgb[2], toRgb[2], t));
  });
  const sw = document.getElementById('cfreqGradSwatches');
  if (sw) sw.innerHTML = _cfreqGradColors.map(c =>
    `<span class="ctool-swatch" style="background:${c}" title="${c}" onclick="navigator.clipboard.writeText('${c}');showStatus('📋 ${c} kopiert','success')"></span>`
  ).join('');
  // sync hex inputs
  const fh = document.getElementById('cfreqGradFromHex');
  const th = document.getElementById('cfreqGradToHex');
  if (fh) fh.value = fromHex;
  if (th) th.value = toHex;
}

// Alle unique Outfit-Farben nach Helligkeit sortiert zurückgeben
function _cfreqOutfitColorsSorted() {
  const colSet = new Set();
  (_cfreqSrcItems || []).forEach(item => {
    const cols = Array.isArray(item.colors) ? item.colors : (item.colors ? [item.colors] : []);
    cols.forEach(c => { if (c && c !== 'Default' && /^#[0-9a-fA-F]{6}$/i.test(c)) colSet.add(c.toLowerCase()); });
  });
  return [...colSet].sort((a, b) => _hexToHsl(a).l - _hexToHsl(b).l);
}

// "🎯 Aus Outfit" — dunkelste + hellste Farbe als Von/Bis, N = Anzahl unique Farben
function _cfreqAutoFillGradient() {
  const cols = _cfreqOutfitColorsSorted();
  if (!cols.length) { showStatus('⚠️ Keine Farben im Outfit/Profil', 'info'); return; }
  const from = cols[0];                       // dunkelste
  const to   = cols[cols.length - 1];         // hellste
  const n    = Math.min(16, cols.length);

  const pFrom = document.getElementById('cfreqGradFrom');
  const pTo   = document.getElementById('cfreqGradTo');
  const hFrom = document.getElementById('cfreqGradFromHex');
  const hTo   = document.getElementById('cfreqGradToHex');
  const nInp  = document.getElementById('cfreqGradN');

  if (pFrom) pFrom.value = from;
  if (pTo)   pTo.value   = to;
  if (hFrom) hFrom.value = from;
  if (hTo)   hTo.value   = to;
  if (nInp)  nInp.value  = n;

  _cfreqRenderGradient();
  showStatus('🎯 ' + n + ' Farben erkannt · dunkelste → hellste vorausgefüllt', 'success');
}

// Verlauf auf Outfit-Farben anwenden (nach Helligkeit sortiert → Verlauf proportional gemappt)
function _cfreqApplyGradient() {
  if (!_cfreqGradColors.length) { _cfreqRenderGradient(); }

  const outfitCols = _cfreqOutfitColorsSorted();

  if (outfitCols.length) {
    // Smart-Modus: Outfit-Farben nach Helligkeit sortiert → jeder Farbe eine Verlaufsfarbe zuweisen
    const grad = _cfreqGradColors;
    _cfreqChanges = {}; _cfreqItemChanges = {};
    _cfreqLinked = new Set(); _cfreqLinkedShift = new Set();
    _cfreqLinkedItems = new Set(); _cfreqLinkedItemsShift = new Set();
    outfitCols.forEach((hex, i) => {
      // Position im Verlauf proportional zur Position in der sortierten Liste
      const t = outfitCols.length === 1 ? 0 : i / (outfitCols.length - 1);
      const gradIdx = Math.round(t * (grad.length - 1));
      _cfreqChanges[hex] = grad[gradIdx];
    });
    // UI neu rendern damit die Änderungen sichtbar sind
    const content = document.getElementById('cfreq-content');
    if (content) {
      content.innerHTML = (_cfreqViewMode === 'global')
        ? _renderGlobalRows(_getColorFreq(_cfreqSrcItems || []))
        : _renderItemRows(_cfreqSrcItems || []);
    }
    showStatus('🌈 Verlauf auf ' + outfitCols.length + ' Outfit-Farbe' + (outfitCols.length !== 1 ? 'n' : '') + ' gemappt', 'success');
  } else {
    // Fallback: einfach die ersten N globalen Hex-Zeilen patchen
    const hexInps = document.querySelectorAll('#cfreq-content .cfreq-hex-inp');
    _cfreqGradColors.forEach((color, i) => {
      const inp = hexInps[i];
      if (!inp) return;
      inp.value = color;
      _cfreqHexCommit(inp);
    });
    showStatus('🌈 Verlauf übernommen (' + _cfreqGradColors.length + ' Farben)', 'success');
  }
}

// ── Feature 3: Komplementär-Vorschlag ────────────────────────

function _cfreqRenderHarmony() {
  const baseHex = (document.getElementById('cfreqHarmBase')?.value || '#3b82f6').toLowerCase();
  const bh = document.getElementById('cfreqHarmBaseHex');
  if (bh) bh.value = baseHex;

  const hsl = _hexToHsl(baseHex);
  const harmonies = [
    { label: 'Komplementär', colors: [baseHex, _hslToHex((hsl.h+180)%360, hsl.s, hsl.l)] },
    { label: 'Triadisch', colors: [baseHex, _hslToHex((hsl.h+120)%360, hsl.s, hsl.l), _hslToHex((hsl.h+240)%360, hsl.s, hsl.l)] },
    { label: 'Analog', colors: [_hslToHex((hsl.h-30+360)%360, hsl.s, hsl.l), baseHex, _hslToHex((hsl.h+30)%360, hsl.s, hsl.l)] },
    { label: 'Split-Kompl.', colors: [baseHex, _hslToHex((hsl.h+150)%360, hsl.s, hsl.l), _hslToHex((hsl.h+210)%360, hsl.s, hsl.l)] },
    { label: 'Heller', colors: [baseHex, _hslToHex(hsl.h, hsl.s, Math.min(0.95, hsl.l+0.2)), _hslToHex(hsl.h, hsl.s, Math.min(0.99, hsl.l+0.4))] },
    { label: 'Dunkler', colors: [_hslToHex(hsl.h, hsl.s, Math.max(0.05, hsl.l-0.3)), _hslToHex(hsl.h, hsl.s, Math.max(0.05, hsl.l-0.15)), baseHex] },
  ];

  const container = document.getElementById('cfreqHarmSwatches');
  if (!container) return;
  container.innerHTML = harmonies.map(h => `
    <div style="display:flex;flex-direction:column;gap:5px">
      <span style="font-size:.6875rem;color:var(--text3);font-weight:700">${escHtml(h.label)}</span>
      <div style="display:flex;gap:4px">
        ${h.colors.map(c => `<span class="ctool-swatch" style="background:${c};width:30px;height:30px" title="${c}" onclick="navigator.clipboard.writeText('${c}');showStatus('📋 ${c} kopiert','success')"></span>`).join('')}
      </div>
    </div>`).join('');
}

// ════════════════════════════════════════════════════════════════
//  CURSE-TEST — alle gecurseden Items (ohne Outfit-Tag) der Reihe nach anlegen
// ════════════════════════════════════════════════════════════════

let _ctQueue     = [];
let _ctIdx       = -1;
let _ctTimer     = null;
let _ctInterval  = 10;
let _ctPaused    = false;
let _ctCountdown = 0;
let _ctCountdownTimer = null;
let _ctDragging  = false;
let _ctDragOffX  = 0, _ctDragOffY = 0;
let _ctRunId     = 0;
let _ctRunning   = false;  // true = Test läuft (auch während Curse/Save-Kette)
let _ctCurseGraceUntil = 0;     // Timer darf erst ab diesem Zeitpunkt weiterschalten
const _ctCurseGraceMs  = 4000;  // Wartezeit nach wearCurse, damit der Curse sich ankündigen kann

// Sammelt alle cursed Items ohne Outfit-Flag, sortiert nach Owner → ItemName
function _ctBuildQueue() {
  const entries = Object.entries(CURSE_DB)
    .filter(([k, e]) => e.IstCursed && !CURSE_OUTFIT_FLAGS[k])
    .map(([k, e]) => ({ dbKey: k, entry: e }));
  // Sortierung: Owner-Name → Craft-Name
  entries.sort((a, b) => {
    const oa = (a.entry.Besitzer?.Name || '').toLowerCase();
    const ob = (b.entry.Besitzer?.Name || '').toLowerCase();
    if (oa !== ob) return oa.localeCompare(ob);
    return (a.entry.CraftName || '').localeCompare(b.entry.CraftName || '');
  });
  return entries;
}

// ── Start / Stop ──────────────────────────────────────────────
function curseTestToggle() {
  // Test läuft wenn Timer aktiv, pausiert, ODER Curse gerade aktiv
  if (_ctTimer !== null || _ctPaused || _ctCurseActive) {
    _ctStop();
  } else {
    _ctStart();
  }
}

function _ctStart() {
  if (!_connected) { showStatus('❌ Nicht verbunden mit BC', 'error'); return; }
  // Curses melden sich über den Raum-Chat → ohne Raum kann der Test nichts erkennen
  if (!_gameOk(true)) { showStatus('❌ Curse-Test: ' + _gameWaitReason(true), 'error'); return; }
  _ctQueue = _ctBuildQueue();
  if (!_ctQueue.length) {
    showStatus('⚠️ Keine gecurseden Items ohne Outfit-Tag gefunden', 'info'); return;
  }
  // Startposition aus Input lesen (1-basiert → 0-basiert)
  const startPos = parseInt(document.getElementById('curseTestStartPos')?.value || '1');
  _ctIdx    = Math.max(0, Math.min(_ctQueue.length - 1, (startPos - 1))) - 1;
  _ctDotsPage = 0;
  _ctPaused = false;
  _ctCurseActive = false;
  _ctRunId++;   // neue Session-ID
  _dcJobStart('curseTest');
  document.getElementById('curseTestPanel').style.display = '';
  document.getElementById('curseTestBtn').textContent = '⏹ Test stoppen';
  document.getElementById('curseTestBtn').classList.replace('btn-yellow', 'btn-red');
  _ctRenderDots();
  _ctNext();   // erstes Item — kein Check-Eintrag
  _ctStartTimer();

  // Drag-Support
  const bar = document.getElementById('curseTestDragBar');
  const panel = document.getElementById('curseTestPanel');
  if (bar && panel && !bar._ctDragBound) {
    bar._ctDragBound = true;
    bar.addEventListener('mousedown', e => {
      if (e.target.tagName === 'BUTTON') return;
      _ctDragging = true;
      const r = panel.getBoundingClientRect();
      _ctDragOffX = e.clientX - r.left;
      _ctDragOffY = e.clientY - r.top;
      e.preventDefault();
    });
    document.addEventListener('mousemove', e => {
      if (!_ctDragging) return;
      panel.style.left   = Math.max(0, e.clientX - _ctDragOffX) + 'px';
      panel.style.bottom = 'auto';
      panel.style.top    = Math.max(0, e.clientY - _ctDragOffY) + 'px';
    });
    document.addEventListener('mouseup', () => { _ctDragging = false; });
  }
}

function _ctStop() {
  _ctRunId++;                          // invalidiert alle laufenden setTimeout-Ketten
  clearInterval(_ctTimer);
  clearInterval(_ctCountdownTimer);
  _ctTimer = null;
  _ctCountdownTimer = null;
  _ctPaused        = false;
  _ctCurseActive   = false;
  _ctCurseItemIdx  = -1;
  _ctReadyForCurse = false;
  _ctCurseGraceUntil = 0;
  clearTimeout(_ctCurseDebounce);
  _ctCurseDebounce = null;
  _ctIdx = -1;
  // Loader-State zurücksetzen
  bcSend({ type: 'EXEC', code: '(function(){if(window.__BCK_ctCurseWasActive!==undefined)window.__BCK_ctCurseWasActive=false;})();' }, true);
  document.getElementById('curseTestPanel').style.display = 'none';
  const stateEl = document.getElementById('curseTestCurseState');
  if (stateEl) stateEl.style.display = 'none';
  const btn = document.getElementById('curseTestBtn');
  if (btn) { btn.textContent = '🎭 Curse-Test'; btn.classList.replace('btn-red', 'btn-yellow'); }
  showStatus('⏹ Curse-Test beendet', 'info');
}

function _ctStartTimer() {
  clearInterval(_ctTimer);
  clearInterval(_ctCountdownTimer);
  _ctCountdown = _ctInterval;
  _ctTimer = setInterval(() => {
    // Nicht weiterschalten während ein Curse läuft ODER das Grace-Fenster noch offen
    // ist (Curse hatte noch keine Chance sich anzukündigen).
    if (!_ctPaused && !_ctCurseActive && Date.now() >= _ctCurseGraceUntil) _ctNext();
  }, _ctInterval * 1000);
  _ctCountdownTimer = setInterval(() => {
    if (!_ctPaused && !_ctCurseActive) {
      _ctCountdown = Math.max(0, _ctCountdown - 1);
      _ctUpdateCountdown();
      if (_ctCountdown <= 0) _ctCountdown = _ctInterval;
    }
  }, 1000);
}

// ── Navigation ────────────────────────────────────────────────
function _ctNext() {
  if (!_ctQueue.length) return;
  const prevEntry = _ctIdx >= 0 ? _ctQueue[_ctIdx]?.entry : null;
  _ctIdx = (_ctIdx + 1) % _ctQueue.length;
  _ctCurseItemIdx = -1;  // altes cease-Event für diesen Index nicht mehr gültig
  _ctApplyCurrent(prevEntry);
  _ctUpdateUI();
  _ctResetCountdown();
}

// Nach Standard-Outfit: vorheriges Item wurde schon ersetzt → kein InventoryRemove
function _ctNextSkipRemove() {
  if (!_ctQueue.length) return;
  _ctIdx = (_ctIdx + 1) % _ctQueue.length;
  _ctCurseItemIdx = -1;  // altes cease-Event für diesen Index nicht mehr gültig
  _ctApplyCurrent(null);
  _ctUpdateUI();
  _ctResetCountdown();
}

function curseTestNext() {
  clearInterval(_ctTimer);
  clearInterval(_ctCountdownTimer);
  _ctNext(); // manuelle Navigation — kein Check-Eintrag
  _ctStartTimer();
}

function curseTestPrev() {
  if (!_ctQueue.length) return;
  clearInterval(_ctTimer);
  clearInterval(_ctCountdownTimer);
  const prevEntry = _ctIdx >= 0 ? _ctQueue[_ctIdx]?.entry : null;
  _ctIdx = (_ctIdx - 1 + _ctQueue.length) % _ctQueue.length;
  _ctApplyCurrent(prevEntry);
  _ctUpdateUI();
  _ctResetCountdown();
  _ctStartTimer();
}

function curseTestPauseToggle() {
  // Wegen DC angehalten: "Weiter" würde ins Leere laufen – der Wächter setzt selbst fort
  if (_ctPaused && _dcIsPaused('curseTest')) {
    showStatus('⏸ Curse-Test wartet auf BC – läuft automatisch weiter, sobald du wieder im Raum bist', 'info');
    return;
  }
  _ctPaused = !_ctPaused;
  const btn = document.getElementById('curseTestPauseBtn');
  if (btn) btn.textContent = _ctPaused ? '▶ Weiter' : '⏸ Pause';
  document.getElementById('curseTestStatus').textContent = _ctPaused ? '⏸ Pausiert' : '';
}

function curseTestSetInterval(val) {
  _ctInterval = Math.max(3, Math.min(120, val || 10));
  if (_ctTimer !== null) {
    clearInterval(_ctTimer);
    clearInterval(_ctCountdownTimer);
    _ctStartTimer();
  }
}

// ── Item anlegen / ablegen ────────────────────────────────────
function _ctApplyCurrent(prevEntry) {
  if (!_connected) return;
  if (_dcHalt('curseTest')) return;
  const cur = _ctQueue[_ctIdx];
  if (!cur) return;

  const shouldRemove = document.getElementById('curseTestRemove')?.checked !== false;

  // WICHTIG: Curse-Events sperren BEVOR abgelegt wird. Das InventoryRemove erzeugt
  // selbst ein "curses cease" (cursed-item state → active:false). Ohne diese Sperre
  // würde dieses eigene cease als "Curse fertig" gewertet und das Outfit zu früh
  // angewendet — obwohl der Curse des neuen Items noch gar nicht durchgelaufen ist.
  _ctReadyForCurse = false;  // Erst nach wearCurse Curse-Events akzeptieren
  _ctCurseActive   = false;
  _ctCurseItemIdx  = -1;

  // Vorheriges Item ablegen (per Gruppe)
  if (shouldRemove && prevEntry) {
    const prevGruppe = CURSE_GRUPPE_OVERRIDES[_ctQueue[(_ctIdx - 1 + _ctQueue.length) % _ctQueue.length]?.dbKey]
      || prevEntry.Gruppe;
    if (prevGruppe) {
      bcSend({ type: 'EXEC', code:
        '(function(){try{InventoryRemove(Player,' + JSON.stringify(prevGruppe) + ');'
        + 'CharacterRefresh(Player,false,false);}catch(e){}})();'
      }, true);
    }
  }

  // Neues Item anlegen (mit kleinem Delay damit das Ablegen zuerst verarbeitet wird)
  const runId = _ctRunId;
  setTimeout(() => {
    if (runId !== _ctRunId) return;  // inzwischen gestoppt oder wegen DC pausiert
    wearCurse(cur.dbKey, null);
    _ctReadyForCurse = true;  // Item gesendet — ab jetzt Curses vom aktuellen Item erwartet
    // Grace-Fenster: dem Curse Zeit geben sich anzukündigen ("washes over"), bevor der
    // Timer weiterschalten und das Item wieder ablegen darf.
    _ctCurseGraceUntil = Date.now() + _ctCurseGraceMs;
    // Aktuelle Zeile im Curse-Tab highlighten falls sichtbar
    const rowId = 'crow_' + cur.dbKey.replace(/[^a-zA-Z0-9]/g, '_');
    document.querySelectorAll('.cg-row.ct-active').forEach(r => r.classList.remove('ct-active'));
    document.getElementById(rowId)?.classList.add('ct-active');
    document.getElementById(rowId)?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, 400);
}

// ── UI-Updates ────────────────────────────────────────────────
function _ctUpdateUI() {
  const total = _ctQueue.length;
  const cur   = _ctQueue[_ctIdx];
  const prev  = _ctIdx > 0 ? _ctQueue[_ctIdx - 1] : _ctQueue[total - 1];
  const next  = _ctQueue[(_ctIdx + 1) % total];

  document.getElementById('curseTestProgress').textContent = (_ctIdx + 1) + ' / ' + total;
  const posInp = document.getElementById('curseTestStartPos');
  if (posInp) posInp.value = _ctIdx + 1;
  document.getElementById('curseTestBar').style.width = ((_ctIdx + 1) / total * 100) + '%';

  const _setCard = (idName, idGroup, idOwner, entry) => {
    const el = document.getElementById(idName);
    if (el) el.textContent = entry ? (entry.CraftName || entry.ItemName || '–') : '–';
    const eg = document.getElementById(idGroup);
    if (eg) eg.textContent = entry ? (_getEffectiveGruppe(entry, '') || '–') : '–';
    if (idOwner) {
      const eo = document.getElementById(idOwner);
      if (eo) eo.textContent = entry ? (entry.Besitzer?.Name || '–') : '–';
    }
  };
  _setCard('ctPrevName', 'ctPrevGroup', null, prev);
  _setCard('ctCurName',  'ctCurGroup',  'ctCurOwner', cur?.entry);
  _setCard('ctNextName', 'ctNextGroup', null, next?.entry);

  document.getElementById('curseTestStatus').textContent =
    (cur?.entry?.Besitzer?.Name ? '👤 ' + cur.entry.Besitzer.Name : '');

  _ctUpdateDots();
}

function _ctUpdateCountdown() {
  const el = document.getElementById('curseTestCountdown');
  if (el) el.textContent = _ctPaused ? '⏸' : '⏱ ' + _ctCountdown + 's';
}

function _ctResetCountdown() {
  _ctCountdown = _ctInterval;
  _ctUpdateCountdown();
}

const CT_DOTS_PER_PAGE = 60;
let _ctDotsPage = 0;

function _ctDotsPageOf(idx) {
  return Math.floor(idx / CT_DOTS_PER_PAGE);
}

function _ctRenderDots() {
  const el = document.getElementById('curseTestDots');
  if (!el || !_ctQueue.length) return;
  const total     = _ctQueue.length;
  const totalPages = Math.ceil(total / CT_DOTS_PER_PAGE);
  // Seite so setzen dass aktiver Dot sichtbar ist
  if (_ctIdx >= 0) _ctDotsPage = _ctDotsPageOf(_ctIdx);
  const start = _ctDotsPage * CT_DOTS_PER_PAGE;
  const end   = Math.min(start + CT_DOTS_PER_PAGE, total);

  const dots = [];
  for (let i = start; i < end; i++) {
    const active = i === _ctIdx;
    dots.push(
      '<span id="ctdot_' + i + '" style="width:8px;height:8px;border-radius:50%;flex-shrink:0;display:inline-block;'
      + 'background:' + (active ? 'var(--yellow)' : 'var(--bg4)') + ';'
      + 'border:1px solid ' + (active ? 'var(--yellow)' : 'var(--border)') + ';'
      + 'cursor:pointer;transition:background .15s" title="#' + (i+1) + ' ' + escHtml(_ctQueue[i].entry?.CraftName || '') + '"'
      + ' onclick="curseTestJump(' + i + ')"></span>'
    );
  }

  // Pagination Buttons
  const prevPageBtn = '<button onclick="_ctDotsGoPage(' + (_ctDotsPage-1) + ')" '
    + ((_ctDotsPage > 0) ? '' : 'disabled ')
    + 'style="background:none;border:1px solid var(--border);border-radius:4px;color:var(--text3);cursor:pointer;font-size:.6875rem;padding:1px 5px;flex-shrink:0">◀</button>';
  const nextPageBtn = '<button onclick="_ctDotsGoPage(' + (_ctDotsPage+1) + ')" '
    + ((_ctDotsPage < totalPages-1) ? '' : 'disabled ')
    + 'style="background:none;border:1px solid var(--border);border-radius:4px;color:var(--text3);cursor:pointer;font-size:.6875rem;padding:1px 5px;flex-shrink:0">▶</button>';
  const pageLabel = '<span style="font-size:.6875rem;color:var(--text3);flex-shrink:0">'
    + (start+1) + '–' + end + ' / ' + total + '</span>';

  el.innerHTML = '<div style="display:flex;align-items:center;gap:4px;flex-wrap:nowrap;margin-bottom:3px">'
    + prevPageBtn + pageLabel + nextPageBtn + '</div>'
    + '<div style="display:flex;gap:3px;flex-wrap:wrap">' + dots.join('') + '</div>';
}

function _ctDotsGoPage(page) {
  const totalPages = Math.ceil(_ctQueue.length / CT_DOTS_PER_PAGE);
  _ctDotsPage = Math.max(0, Math.min(totalPages - 1, page));
  _ctRenderDots();
}

function _ctUpdateDots() {
  // Prüfen ob aktiver Dot auf aktueller Seite liegt
  if (_ctIdx >= 0 && _ctDotsPageOf(_ctIdx) !== _ctDotsPage) {
    _ctRenderDots();  // Seite wechseln
    return;
  }
  // Nur aktive Dots aktualisieren (kein komplettes Re-Render)
  document.querySelectorAll('[id^="ctdot_"]').forEach(dot => {
    const i = parseInt(dot.id.replace('ctdot_', ''));
    const active = i === _ctIdx;
    dot.style.background  = active ? 'var(--yellow)' : 'var(--bg4)';
    dot.style.borderColor = active ? 'var(--yellow)' : 'var(--border)';
  });
}

function curseTestGoTo() {
  const inp = document.getElementById('curseTestStartPos');
  const pos = parseInt(inp?.value || '1');
  const idx = Math.max(0, Math.min(_ctQueue.length - 1, pos - 1));
  // Falls Test läuft: direkt springen
  if (_ctTimer !== null || _ctPaused) {
    curseTestJump(idx);
  } else {
    // Test noch nicht gestartet: nur Startposition setzen
    if (inp) inp.value = pos;
    showStatus('📍 Start bei Position ' + pos + ' gesetzt', 'info');
  }
}

function curseTestJump(idx) {
  if (idx < 0 || idx >= _ctQueue.length) return;
  clearInterval(_ctTimer);
  clearInterval(_ctCountdownTimer);
  const prevEntry = _ctIdx >= 0 ? _ctQueue[_ctIdx]?.entry : null;
  _ctIdx = idx;
  _ctApplyCurrent(prevEntry);
  _ctUpdateUI();
  _ctResetCountdown();
  _ctStartTimer();
}

// ── Curse-Test Check-Liste (kein Unterschied zum Standard-Outfit) ─────────────
let _ctCheckList = [];

function _ctCheckAdd(dbKey, craftName, ownerName) {
  _ctCheckList.push({
    ts:        new Date().toLocaleTimeString('de-DE', {hour:'2-digit', minute:'2-digit', second:'2-digit'}),
    craftName,
    ownerName,
    dbKey,
  });
  _ctRenderCheckList();
}

function _ctRenderCheckList() {
  const el = document.getElementById('curseTestCheckList');
  if (!el) return;
  if (!_ctCheckList.length) {
    el.innerHTML = '<span style="font-size:.6875rem;color:var(--text3);font-style:italic">Keine</span>';
    return;
  }
  el.innerHTML = _ctCheckList.slice().reverse().map((e, i) =>
    '<div style="display:flex;align-items:center;gap:5px;padding:3px 5px;border-radius:4px;'
    + (i === 0
      ? 'background:rgba(251,191,36,.08);border:1px solid rgba(251,191,36,.25)'
      : 'background:var(--bg3);border:1px solid var(--border)') + '">'
    + '<span style="font-size:.6875rem;color:var(--text3);font-family:var(--font-mono);flex-shrink:0">' + escHtml(e.ts) + '</span>'
    + '<span style="font-size:.75rem;font-weight:700;color:var(--yellow);flex:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis" title="' + escHtml(e.craftName + ' - ' + e.ownerName) + '">' + escHtml(e.craftName) + '</span>'
    + '<span style="font-size:.6875rem;color:var(--text3);white-space:nowrap;flex-shrink:0">' + escHtml(e.ownerName) + '</span>'
    + '</div>'
  ).join('');
}

function _ctClearCheckList() {
  _ctCheckList = [];
  _ctRenderCheckList();
}

// ── Curse-Test Verlaufs-Log ───────────────────────────────────
let _ctLog = [];

function _ctLogAdd(dbKey) {
  const entry = CURSE_DB[dbKey];
  if (!entry) return;
  const craftName = entry.CraftName || entry.ItemName || '?';
  const owner     = entry.Besitzer?.Name || (entry.Besitzer?.Nummer ? '#' + entry.Besitzer.Nummer : '?');
  _ctLog.push({
    ts: new Date().toLocaleTimeString('de-DE', {hour:'2-digit', minute:'2-digit', second:'2-digit'}),
    craftName,
    owner,
    profileName: craftName + ' - ' + owner,
  });
  _ctRenderLog();
}

function _ctRenderLog() {
  const el = document.getElementById('curseTestLog');
  if (!el) return;
  if (!_ctLog.length) {
    el.innerHTML = '<span style="font-size:.6875rem;color:var(--text3);font-style:italic">Noch keine Curses gespeichert</span>';
    return;
  }
  el.innerHTML = _ctLog.slice().reverse().map((e, i) =>
    '<div style="display:flex;align-items:center;gap:5px;padding:3px 5px;border-radius:4px;'
    + (i === 0
      ? 'background:rgba(52,211,153,.08);border:1px solid rgba(52,211,153,.2)'
      : 'background:var(--bg3);border:1px solid var(--border)') + '">'
    + '<span style="font-size:.6875rem;color:var(--text3);font-family:var(--font-mono);flex-shrink:0">' + escHtml(e.ts) + '</span>'
    + '<span style="font-size:.75rem;font-weight:700;color:var(--text);flex:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis" title="' + escHtml(e.profileName) + '">' + escHtml(e.craftName) + '</span>'
    + '<span style="font-size:.6875rem;color:var(--text3);white-space:nowrap;flex-shrink:0">' + escHtml(e.owner) + '</span>'
    + '</div>'
  ).join('');
}

function _ctClearLog() {
  _ctLog = [];
  _ctRenderLog();
}

// ── Profil-Select im Panel befüllen ──────────────────────────
function _ctRefreshProfileSelect() {
  const sel = document.getElementById('curseTestResetProfile');
  if (!sel) return;
  const prev = sel.value;
  const keys = Object.keys(PROFILES).sort((a, b) => a.localeCompare(b));
  sel.innerHTML = '<option value="">– Kein Profil –</option>'
    + keys.map(k => '<option value="' + escHtml(k) + '"' + (k === prev ? ' selected' : '') + '>'
      + escHtml(k) + '</option>').join('');
}

// ── Chat-Nachricht auswerten ──────────────────────────────────
// Ein Item kann mehrere aufeinanderfolgende Curses auslösen (curse_start → cease → curse_start → cease…).
// Erst nach dem LETZTEN cease (2s kein neuer curse_start) wird das Profil gespeichert.
let _ctCurseActive    = false;
let _ctCurseItemIdx   = -1;    // _ctIdx bei erstem curse_start — verhindert veraltete Events
let _ctCurseDebounce  = null;  // Debounce-Timer: feuert erst nach dem letzten cease
let _ctReadyForCurse  = false; // true erst nachdem wearCurse gesendet wurde

function _ctHandleChatMsg(event, content) {
  const panel = document.getElementById('curseTestPanel');
  if (!panel || panel.style.display === 'none') return;

  // Im Pause-Modus keine Curse-Events verarbeiten. Sonst würde ein manuell
  // gestarteter Curse abgefangen und sein Ergebnis fälschlich unter dem aktuellen
  // Queue-Item gespeichert.
  if (_ctPaused) {
    console.log('[CURSE-TEST] Event ignoriert — Test pausiert (manueller Curse)');
    return;
  }

  console.log('%c[CURSE-TEST] ' + (event === 'curse_end' ? '✅ CEASE' : '🔮 CURSE START') + ' → ' + (content||'').slice(0,80),
    'background:' + (event === 'curse_end' ? '#064e3b' : '#78350f') + ';color:#fff;font-weight:700;padding:2px 6px;border-radius:3px');

  if (event === 'curse_start') {
    // Verspätetes Event vom vorherigen Item — wearCurse für aktuelles Item noch nicht gesendet
    if (!_ctReadyForCurse && !_ctCurseActive) {
      console.log('[CURSE-TEST] curse_start ignoriert — Item noch nicht aktiv (Vorcurse?)');
      return;
    }

    // Laufenden Debounce abbrechen — noch nicht alle Curses beendet
    clearTimeout(_ctCurseDebounce);
    _ctCurseDebounce = null;

    if (_ctCurseActive) {
      // Weiterer Curse auf dasselbe Item — Timer bleibt gestoppt, warten
      showStatus('🔮 Weiterer Curse läuft…', 'info');
      return;
    }

    // Erster curse_start für dieses Item
    _ctCurseActive  = true;
    _ctCurseItemIdx = _ctIdx;

    // Timer stoppen — warten bis alle Curses von selbst enden
    clearInterval(_ctTimer);
    clearInterval(_ctCountdownTimer);
    _ctTimer = null;
    _ctCountdownTimer = null;

    const se = document.getElementById('curseTestCurseState');
    if (se) se.style.display = '';
    const st = document.getElementById('curseTestStatus');
    if (st) st.textContent = '🔮 Curse läuft…';
    const cd = document.getElementById('curseTestCountdown');
    if (cd) cd.textContent = '⏳';
    showStatus('🔮 Curse erkannt — warte bis alle Curses fertig sind', 'info');

  } else if (event === 'curse_end') {
    // Selbst ausgelöstes cease: das Item ist noch nicht "scharf" (z.B. cease durch
    // das InventoryRemove beim Weiterschalten, bevor das neue Item per wearCurse läuft).
    // Solche ceases dürfen das Outfit NICHT auslösen.
    if (!_ctReadyForCurse) {
      console.log('[CURSE-TEST] cease ignoriert — Item noch nicht scharf (Eigen-Remove?)');
      _ctCurseActive = false;
      return;
    }
    // Veraltetes Event: falsches Item oder kein Curse-Kontext
    if (_ctCurseItemIdx < 0 || _ctIdx !== _ctCurseItemIdx) {
      console.log('[CURSE-TEST] cease ignoriert — falsches Item (idx ' + _ctIdx + ' vs ' + _ctCurseItemIdx + ')');
      _ctCurseActive = false;
      return;
    }

    // Curse beendet — aber evtl. folgt gleich der nächste für dasselbe Item
    _ctCurseActive = false;

    const se = document.getElementById('curseTestCurseState');
    if (se) se.style.display = 'none';
    const st = document.getElementById('curseTestStatus');
    const cd = document.getElementById('curseTestCountdown');
    if (cd) cd.textContent = '⏳';
    if (st) st.textContent = '⏳ Warte auf weitere Curses…';
    showStatus('✅ Cease — prüfe ob noch weitere Curses folgen…', 'info');

    // Snapshot für diese Kette
    const capturedIdx   = _ctIdx;
    const capturedDbKey = _ctQueue[_ctIdx]?.dbKey;
    const capturedRunId = _ctRunId;
    const _valid = () => _ctRunId === capturedRunId;

    // Schritt 3 — weiter machen
    const _doNext = () => {
      if (!_valid()) return;
      if (st) st.textContent = '';
      if (cd) cd.textContent = '';
      showStatus('▶ Curse-Test wird fortgesetzt', 'info');
      _ctNextSkipRemove();
      _ctStartTimer();
    };

    // Schritt 2b — Standard-Outfit anlegen + 5s warten
    const _runDefaultOutfit = (next) => {
      if (!_valid()) return;
      if (CURSE_DEFAULT_OUTFIT_CODE) {
        if (st) st.textContent = '🏠 Standard-Outfit…';
        showStatus('🏠 Standard-Outfit wird wiederhergestellt…', 'info');
        const code = '(function(){' + _buildApplyCode(CURSE_DEFAULT_OUTFIT_CODE, true) + '})();';
        bcSend({ type: 'EXEC', code });
        setTimeout(() => { if (_valid()) next(); }, 5000);
      } else {
        next();
      }
    };

    // Schritt 2a — Dropdown-Profil (optional)
    const _runExtraProfile = (next) => {
      if (!_valid()) return;
      const ep = document.getElementById('curseTestResetProfile')?.value || '';
      if (ep && PROFILES[ep]) {
        if (st) st.textContent = '⚡ Profil…';
        showStatus('⚡ Profil "' + ep + '" wird ausgeführt…', 'info');
        loadProfile(ep);
        setTimeout(() => {
          if (!_valid()) return;
          const code = document.getElementById('outfitCode')?.value?.trim();
          if (code) bcSend({ type: 'EXEC', code: '(function(){\n' + code + '\n})();' });
          setTimeout(() => { if (_valid()) next(); }, 3500);
        }, 60);
      } else {
        next();
      }
    };

    // Debounce 2s: falls curse_start erneut kommt → clearTimeout → warten auf nächsten cease
    // Erst wenn 2s kein neuer Curse kommt: Outfit ist final → Profil speichern
    clearTimeout(_ctCurseDebounce);
    _ctCurseDebounce = setTimeout(() => {
      _ctCurseDebounce = null;
      if (!_valid() || _ctIdx !== capturedIdx) return;  // Stop oder Item gewechselt
      if (_ctCurseActive) return;  // Neuer Curse läuft bereits

      if (st) st.textContent = '💾 Speichere…';
      showStatus('💾 Alle Curses beendet — Profil wird gespeichert…', 'info');

      if (capturedDbKey && CURSE_DB[capturedDbKey]) {
        _ctLogAdd(capturedDbKey);
        _curseSaveAsProfileSilent(capturedDbKey, () => {
          if (_valid()) _runExtraProfile(() => _runDefaultOutfit(_doNext));
        });
      } else {
        _runExtraProfile(() => _runDefaultOutfit(_doNext));
      }
    }, 2000);
  }
}

// Profile-Select beim Öffnen des Panels befüllen
const _origCtStart = _ctStart;
// eslint-disable-next-line no-func-assign
_ctStart = function() {
  _origCtStart();
  _ctRefreshProfileSelect();
  _ctCurseActive   = false;
  _ctCurseItemIdx  = -1;
  _ctReadyForCurse = false;
  clearTimeout(_ctCurseDebounce);
  _ctCurseDebounce = null;
  const stateEl = document.getElementById('curseTestCurseState');
  if (stateEl) stateEl.style.display = 'none';
};

// ── DC-Pause für den Curse-Test ──────────────────────────────
// Ein Curse, der während des DCs lief, meldet nie sein Ende. Darum werden alle
// laufenden Ketten (Curse-Warten, Speichern, Standard-Outfit) verworfen; nach
// der Rückkehr wird das aktuelle Item sauber neu angelegt (vorher Standard-Outfit).
let _ctDcUserPaused = false;  // war der Test schon vom Nutzer pausiert?

function _ctDcPause() {
  _ctDcUserPaused = _ctPaused;
  _ctRunId++;
  clearInterval(_ctTimer);
  clearInterval(_ctCountdownTimer);
  _ctTimer = null;
  _ctCountdownTimer = null;
  clearTimeout(_ctCurseDebounce);
  _ctCurseDebounce  = null;
  _ctCurseActive    = false;
  _ctCurseItemIdx   = -1;
  _ctReadyForCurse  = false;
  _ctCurseGraceUntil = 0;
  _ctPaused = true;
  const btn = document.getElementById('curseTestPauseBtn');
  if (btn) btn.textContent = '▶ Weiter';
  const st = document.getElementById('curseTestStatus');
  if (st) st.textContent = '⏸ Wartet auf BC-Server/Raum';
  const cd = document.getElementById('curseTestCountdown');
  if (cd) cd.textContent = '⏸';
  const se = document.getElementById('curseTestCurseState');
  if (se) se.style.display = 'none';
}

function _ctDcResume() {
  // Vom Nutzer pausiert: Timer wiederherstellen, sonst nichts anfassen
  if (_ctDcUserPaused) {
    _ctDcUserPaused = false;
    const st = document.getElementById('curseTestStatus');
    if (st) st.textContent = '⏸ Pausiert';
    _ctStartTimer();
    return;
  }
  _ctPaused = false;
  const btn = document.getElementById('curseTestPauseBtn');
  if (btn) btn.textContent = '⏸ Pause';
  const st = document.getElementById('curseTestStatus');
  if (st) st.textContent = '';
  const runId = _ctRunId;
  const again = () => {
    if (runId !== _ctRunId || _ctPaused) return;
    _ctApplyCurrent(null);   // aktuelles Item erneut anlegen (ersetzt es in seiner Gruppe)
    _ctUpdateUI();
    _ctResetCountdown();
    _ctStartTimer();
  };
  let resetCode = null;
  if (CURSE_DEFAULT_OUTFIT_CODE) {
    try { resetCode = '(function(){' + _buildApplyCode(CURSE_DEFAULT_OUTFIT_CODE, true) + '})();'; }
    catch (e) { console.warn('[CURSE-TEST] Standard-Outfit nicht anwendbar:', e.message); }
  }
  if (resetCode) {
    if (st) st.textContent = '🏠 Standard-Outfit…';
    bcSend({ type: 'EXEC', code: resetCode });
    setTimeout(again, 5000);
  } else {
    again();
  }
}

_dcRegisterJob('curseTest', {
  label: 'Curse-Test',
  alwaysRoom: true,
  active: () => _ctIdx >= 0,
  pause: _ctDcPause,
  resume: _ctDcResume,
});

_ladeMarke('items.js fertig');
