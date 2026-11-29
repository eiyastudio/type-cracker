import { WordCategory, WordItem } from '../types/game';

export const CATEGORY_LABELS: Record<WordCategory, { name: string; desc: string }> = {
  general: { name: 'わくわく日常', desc: '打ちやすい定番ワード＆食べ物・動物' },
  speed: { name: '爆速・早口言葉', desc: '腕自慢向けの長文＆早口言葉！' },
  chaos: { name: '劇画・珍カオス', desc: '謎のセリフと漫画風叫び声' },
  english: { name: 'English', desc: '英単語＆プログラミング用語' },
};

export const WORDS: WordItem[] = [
  // General
  { id: 'g1', display: 'チョコレートクッキー', reading: 'ちょこれーとくっきー', category: 'general' },
  { id: 'g2', display: '爆速タイピング', reading: 'ばくそくたいぴんぐ', category: 'general' },
  { id: 'g3', display: 'オムライス大盛り', reading: 'おむらいすおおもり', category: 'general' },
  { id: 'g4', display: '空飛ぶペンギン', reading: 'そらとぶぺんぎん', category: 'general' },
  { id: 'g5', display: '最強のキーボード', reading: 'さいきょうのきーぼーど', category: 'general' },
  { id: 'g6', display: '焼きたてメロンパン', reading: 'やきたてめろんぱん', category: 'general' },
  { id: 'g7', display: '恐竜図鑑', reading: 'きょうりゅうずかん', category: 'general' },
  { id: 'g8', display: '夏の打ち上げ花火', reading: 'なつのうちあげはなび', category: 'general' },
  { id: 'g9', display: '宇宙ステーション', reading: 'うちゅうすてーしょん', category: 'general' },
  { id: 'g10', display: '秘密の宝箱', reading: 'ひみつのたからばこ', category: 'general' },
  { id: 'g11', display: '新幹線で出発進行', reading: 'しんかんせんでしゅっぱつしんこう', category: 'general' },
  { id: 'g12', display: '伝説の勇者', reading: 'でんせつのゆうしゃ', category: 'general' },
  { id: 'g13', display: 'お寿司食べ放題', reading: 'おすしたべほうだい', category: 'general' },
  { id: 'g14', display: 'カブトムシとクワガタ', reading: 'かぶとむしとくわがた', category: 'general' },
  { id: 'g15', display: 'レインボーアイスクリーム', reading: 'れいんぼーあいすくりーむ', category: 'general' },

  // Speed / Long / Tongue twisters
  { id: 's1', display: '東京特許許可局局長', reading: 'とうきょうとっきょきょかきょくきょくちょう', category: 'speed' },
  { id: 's2', display: '生麦生米生卵', reading: 'なまむぎなまごめなまたまご', category: 'speed' },
  { id: 's3', display: '隣の客はよく柿食う客だ', reading: 'となりのきゃくはよくかきくうきゃくだ', category: 'speed' },
  { id: 's4', display: 'すもももももももものうち', reading: 'すもももももももものうち', category: 'speed' },
  { id: 's5', display: '赤パジャマ青パジャマ黄パジャマ', reading: 'あかぱじゃまあおぱじゃまきぱじゃま', category: 'speed' },
  { id: 's6', display: '庭には二羽ニワトリがいる', reading: 'にわにはにわにわとりがいる', category: 'speed' },
  { id: 's7', display: '青巻紙赤巻紙黄巻紙', reading: 'あおまきがみあかまきがみきまきがみ', category: 'speed' },
  { id: 's8', display: '坊主が屏風に上手に坊主の絵を描いた', reading: 'ぼうずがびょうぶにじょうずにぼうずのえをかいた', category: 'speed' },
  { id: 's9', display: '魔術師魔術修行中', reading: 'まじゅつしまじゅつしゅぎょうちゅう', category: 'speed' },
  { id: 's10', display: '新春シャンソンショー', reading: 'しんしゅんしゃんそんしょー', category: 'speed' },
  { id: 's11', display: '電光石火のブラインドタッチ', reading: 'でんこうせっかのぶらいんどたっち', category: 'speed' },
  { id: 's12', display: '老若男女が全力でタイピングする', reading: 'ろうにゃくなんにょがぜんりょくでたいぴんぐする', category: 'speed' },

  // Chaos / Manga-style
  { id: 'c1', display: 'ババアが光速でクッキーを焼く', reading: 'ばばあがこうそくでくっきーをやく', category: 'chaos' },
  { id: 'c2', display: 'お前のキーボードはもう死んでいる', reading: 'おまえのきーぼーどはもうしんでいる', category: 'chaos' },
  { id: 'c3', display: 'ドゴォォォン！伝説のオナラ炸裂', reading: 'どごぉぉぉん！でんせつのおならさくれつ', category: 'chaos' },
  { id: 'c4', display: 'ウホッ！いいタイピング', reading: 'うほっ！いいたいぴんぐ', category: 'chaos' },
  { id: 'c5', display: 'ババアの入れ歯が宙を舞う', reading: 'ばばあのいればがちゅうをまう', category: 'chaos' },
  { id: 'c6', display: '脳汁ドバドバ天国モード突入', reading: 'のうじるどばどばてんごくもーどとつにゅう', category: 'chaos' },
  { id: 'c7', display: 'おにぎり三千個一気食い', reading: 'おにぎりさんぜんこいっきぐい', category: 'chaos' },
  { id: 'c8', display: '宇宙の果てまでカチャカチャ音', reading: 'うちゅうのはてまでかちゃかちゃおと', category: 'chaos' },
  { id: 'c9', display: '珍道場の師範が火を噴いた', reading: 'ちんどうじょうのしはんがひをふいた', category: 'chaos' },
  { id: 'c10', display: '気合だ！根性だ！エンターキー連打！', reading: 'きあいだ！こんじょうだ！えんたーきーれんだ！', category: 'chaos' },
  { id: 'c11', display: 'まさかのババア大増殖事件', reading: 'まさかのばばあだいぞうしょくじけん', category: 'chaos' },
  { id: 'c12', display: '全宇宙が涙した奇跡のタイプ音', reading: 'ぜんうちゅうがなみだしたきせきのたいぷおん', category: 'chaos' },

  // English
  { id: 'e1', display: 'cookie clicker', reading: 'cookie clicker', category: 'english', isEnglish: true },
  { id: 'e2', display: 'lightning speed', reading: 'lightning speed', category: 'english', isEnglish: true },
  { id: 'e3', display: 'legendary grandma', reading: 'legendary grandma', category: 'english', isEnglish: true },
  { id: 'e4', display: 'javascript function', reading: 'javascript function', category: 'english', isEnglish: true },
  { id: 'e5', display: 'keyboard warrior', reading: 'keyboard warrior', category: 'english', isEnglish: true },
  { id: 'e6', display: 'infinite universe', reading: 'infinite universe', category: 'english', isEnglish: true },
  { id: 'e7', display: 'golden fever time', reading: 'golden fever time', category: 'english', isEnglish: true },
  { id: 'e8', display: 'quantum computer', reading: 'quantum computer', category: 'english', isEnglish: true },
  { id: 'e9', display: 'dragon adventure', reading: 'dragon adventure', category: 'english', isEnglish: true },
  { id: 'e10', display: 'super ultra combo', reading: 'super ultra combo', category: 'english', isEnglish: true },
];
