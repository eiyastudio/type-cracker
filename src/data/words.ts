import { WordCategory, WordItem } from '../types/game';

export const CATEGORY_LABELS: Record<WordCategory, { name: string; desc: string }> = {
  general: { name: 'かんたん単語', desc: '短い日本語の単語' },
  speed: { name: 'かんたん単語', desc: '短い日本語の単語' },
  chaos: { name: 'かんたん単語', desc: '短い日本語の単語' },
  english: { name: 'かんたん単語', desc: '短い日本語の単語' },
};

export const WORDS: WordItem[] = [
  // たべもの (2〜5文字の短い単語)
  { id: 'w1', display: 'りんご', reading: 'りんご', category: 'general' },
  { id: 'w2', display: 'みかん', reading: 'みかん', category: 'general' },
  { id: 'w3', display: 'バナナ', reading: 'ばなな', category: 'general' },
  { id: 'w4', display: 'いちご', reading: 'いちご', category: 'general' },
  { id: 'w5', display: 'めろん', reading: 'めろん', category: 'general' },
  { id: 'w6', display: 'すいか', reading: 'すいか', category: 'general' },
  { id: 'w7', display: 'おにぎり', reading: 'おにぎり', category: 'general' },
  { id: 'w8', display: 'カレー', reading: 'かれー', category: 'general' },
  { id: 'w9', display: 'ラーメン', reading: 'らーめん', category: 'general' },
  { id: 'w10', display: 'うどん', reading: 'うどん', category: 'general' },
  { id: 'w11', display: 'おすし', reading: 'おすし', category: 'general' },
  { id: 'w12', display: 'たまご', reading: 'たまご', category: 'general' },
  { id: 'w13', display: 'プリン', reading: 'ぷりん', category: 'general' },
  { id: 'w14', display: 'ケーキ', reading: 'けーき', category: 'general' },
  { id: 'w15', display: 'せんべい', reading: 'せんべい', category: 'general' },
  { id: 'w16', display: 'クッキー', reading: 'くっきー', category: 'general' },
  { id: 'w17', display: 'アイス', reading: 'あいす', category: 'general' },
  { id: 'w18', display: 'ドーナツ', reading: 'どーなつ', category: 'general' },

  // どうぶつ
  { id: 'w19', display: 'ねこ', reading: 'ねこ', category: 'general' },
  { id: 'w20', display: 'いぬ', reading: 'いぬ', category: 'general' },
  { id: 'w21', display: 'うさぎ', reading: 'うさぎ', category: 'general' },
  { id: 'w22', display: 'パンダ', reading: 'ぱんだ', category: 'general' },
  { id: 'w23', display: 'きりん', reading: 'きりん', category: 'general' },
  { id: 'w24', display: 'ぞう', reading: 'ぞう', category: 'general' },
  { id: 'w25', display: 'ライオン', reading: 'らいおん', category: 'general' },
  { id: 'w26', display: 'ペンギン', reading: 'ぺんぎん', category: 'general' },
  { id: 'w27', display: 'イルカ', reading: 'いるか', category: 'general' },
  { id: 'w28', display: 'くじら', reading: 'くじら', category: 'general' },
  { id: 'w29', display: 'かめ', reading: 'かめ', category: 'general' },
  { id: 'w30', display: 'カエル', reading: 'かえる', category: 'general' },
  { id: 'w31', display: 'さる', reading: 'さる', category: 'general' },
  { id: 'w32', display: 'くま', reading: 'くま', category: 'general' },

  // みじかいことば・しぜん・のりもの
  { id: 'w33', display: 'そら', reading: 'そら', category: 'general' },
  { id: 'w34', display: 'うみ', reading: 'うみ', category: 'general' },
  { id: 'w35', display: 'やま', reading: 'やま', category: 'general' },
  { id: 'w36', display: 'ほし', reading: 'ほし', category: 'general' },
  { id: 'w37', display: 'つき', reading: 'つき', category: 'general' },
  { id: 'w38', display: 'にじ', reading: 'にじ', category: 'general' },
  { id: 'w39', display: 'はなび', reading: 'はなび', category: 'general' },
  { id: 'w40', display: 'でんしゃ', reading: 'でんしゃ', category: 'general' },
  { id: 'w41', display: 'くるま', reading: 'くるま', category: 'general' },
  { id: 'w42', display: 'ロケット', reading: 'ろけっと', category: 'general' },
  { id: 'w43', display: 'ひこうき', reading: 'ひこうき', category: 'general' },
  { id: 'w44', display: 'ゆうしゃ', reading: 'ゆうしゃ', category: 'general' },
  { id: 'w45', display: 'まほう', reading: 'まほう', category: 'general' },
  { id: 'w46', display: 'たから', reading: 'たから', category: 'general' },
  { id: 'w47', display: 'ゲーム', reading: 'げーむ', category: 'general' },
  { id: 'w48', display: 'メダル', reading: 'めだる', category: 'general' },
];
