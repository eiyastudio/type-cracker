// High-speed flexible Japanese Romaji + English typing engine

const ROMAJI_MAP: Record<string, string[]> = {
  // Basic vowels
  あ: ['a'], い: ['i', 'yi'], う: ['u', 'wu', 'whu'], え: ['e'], お: ['o'],
  // K
  か: ['ka', 'ca'], き: ['ki'], く: ['ku', 'cu', 'qu'], け: ['ke'], こ: ['ko', 'co'],
  // S
  さ: ['sa'], し: ['shi', 'si', 'ci'], す: ['su'], せ: ['se', 'ce'], そ: ['so'],
  // T
  た: ['ta'], ち: ['chi', 'ti'], つ: ['tsu', 'tu'], て: ['te'], と: ['to'],
  // N
  な: ['na'], に: ['ni'], ぬ: ['nu'], ね: ['ne'], の: ['no'],
  // H
  は: ['ha'], ひ: ['hi'], ふ: ['fu', 'hu'], へ: ['he'], ほ: ['ho'],
  // M
  ま: ['ma'], み: ['mi'], む: ['mu'], め: ['me'], も: ['mo'],
  // Y
  や: ['ya'], ゆ: ['yu'], よ: ['yo'],
  // R
  ら: ['ra'], り: ['ri'], る: ['ru'], れ: ['re'], ろ: ['ro'],
  // W
  わ: ['wa'], を: ['wo'],
  // G
  が: ['ga'], ぎ: ['gi'], ぐ: ['gu'], げ: ['ge'], ご: ['go'],
  // Z
  ざ: ['za'], じ: ['ji', 'zi'], ず: ['zu'], ぜ: ['ze'], ぞ: ['zo'],
  // D
  だ: ['da'], ぢ: ['di', 'ji', 'zi'], づ: ['du', 'zu'], で: ['de'], ど: ['do'],
  // B
  ば: ['ba'], び: ['bi'], ぶ: ['bu'], べ: ['be'], ぼ: ['bo'],
  // P
  ぱ: ['pa'], ぴ: ['pi'], ぷ: ['pu'], ぺ: ['pe'], ぽ: ['po'],
  // Small kana
  ぁ: ['la', 'xa'], ぃ: ['li', 'xi'], ぅ: ['lu', 'xu'], ぇ: ['le', 'xe'], ぉ: ['lo', 'xo'],
  ゃ: ['lya', 'xya'], ゅ: ['lyu', 'xyu'], ょ: ['lyo', 'xyo'],
  っ: ['ltu', 'xtu', 'ltsu'],
  // Digraphs (Youon)
  きゃ: ['kya'], きゅ: ['kyu'], きょ: ['kyo'],
  しゃ: ['sha', 'sya'], しゅ: ['shu', 'syu'], しぇ: ['she', 'sye'], しょ: ['sho', 'syo'],
  ちゃ: ['cha', 'tya', 'cya'], ちゅ: ['chu', 'tyu', 'cyu'], ちぇ: ['che', 'tye'], ちょ: ['cho', 'tyo', 'cyo'],
  にゃ: ['nya'], にゅ: ['nyu'], にょ: ['nyo'],
  ひゃ: ['hya'], ひゅ: ['hyu'], ひょ: ['hyo'],
  みゃ: ['mya'], みゅ: ['myu'], みょ: ['myo'],
  りゃ: ['rya'], りゅ: ['ryu'], りょ: ['ryo'],
  ぎゃ: ['gya'], ぎゅ: ['gyu'], ぎょ: ['gyo'],
  じゃ: ['ja', 'zya', 'jya'], じゅ: ['ju', 'zyu', 'jyu'], じぇ: ['je', 'zye', 'jye'], じょ: ['jo', 'zyo', 'jyo'],
  びゃ: ['bya'], びゅ: ['byu'], びょ: ['byo'],
  ぴゃ: ['pya'], ぴゅ: ['pyu'], ぴょ: ['pyo'],
  ふぁ: ['fa', 'fua'], ふぃ: ['fi', 'fui'], ふぇ: ['fe', 'fue'], ふぉ: ['fo', 'fuo'],
  てぃ: ['thi', 'texi'], でぃ: ['dhi', 'dexi'],
  うぃ: ['wi'], うぇ: ['we'], うぉ: ['who'],
  ゔぁ: ['va'], ゔぃ: ['vi'], ゔ: ['vu'], ゔぇ: ['ve'], ゔぉ: ['vo'],
  // Symbols
  ー: ['-'],
  '、': [','],
  '。': ['.'],
  '！': ['!'],
  '？': ['?'],
};

interface MoraNode {
  kana: string;
  options: string[];
}

function buildMoras(reading: string, isEnglish?: boolean): MoraNode[] {
  if (isEnglish) {
    return Array.from(reading).map((ch) => ({
      kana: ch,
      options: [ch.toLowerCase()],
    }));
  }

  const moras: MoraNode[] = [];
  let i = 0;

  while (i < reading.length) {
    const two = reading.slice(i, i + 2);
    const one = reading[i];

    if (one === 'っ') {
      // Look ahead for next mora consonant
      const nextTwo = reading.slice(i + 1, i + 3);
      const nextOne = reading[i + 1];
      const nextOptions = ROMAJI_MAP[nextTwo] ?? (nextOne ? ROMAJI_MAP[nextOne] : undefined);
      const doubled: string[] = [];

      if (nextOptions && nextOne !== 'ん' && nextOne !== 'あ' && nextOne !== 'い' && nextOne !== 'う' && nextOne !== 'え' && nextOne !== 'お') {
        for (const opt of nextOptions) {
          const first = opt[0];
          if (first && /[a-z]/.test(first) && !'aeiou'.includes(first)) {
            if (!doubled.includes(first)) doubled.push(first);
          }
        }
      }
      moras.push({
        kana: 'っ',
        options: [...doubled, 'ltu', 'xtu', 'ltsu'],
      });
      i += 1;
      continue;
    }

    if (one === 'ん') {
      const nextChar = reading[i + 1];
      const needsDoubleN =
        !nextChar ||
        'あいうえおなにぬねのやゆよん'.includes(nextChar);
      moras.push({
        kana: 'ん',
        options: needsDoubleN ? ['nn', 'n\'', 'xn'] : ['n', 'nn', 'xn'],
      });
      i += 1;
      continue;
    }

    if (two.length === 2 && ROMAJI_MAP[two]) {
      moras.push({ kana: two, options: ROMAJI_MAP[two] });
      i += 2;
      continue;
    }

    if (ROMAJI_MAP[one]) {
      moras.push({ kana: one, options: ROMAJI_MAP[one] });
      i += 1;
      continue;
    }

    // Fallback literal
    moras.push({ kana: one, options: [one.toLowerCase()] });
    i += 1;
  }

  return moras;
}

export class TypingSession {
  private moras: MoraNode[];
  private moraIndex = 0;
  private activeOptions: string[] = [];
  private currentBuffer = '';
  public typedRomaji = '';

  constructor(reading: string, isEnglish?: boolean) {
    this.moras = buildMoras(reading, isEnglish);
    if (this.moras.length > 0) {
      this.activeOptions = [...this.moras[0].options];
    }
  }

  public get isComplete(): boolean {
    return this.moraIndex >= this.moras.length;
  }

  public get remainingRomajiGuide(): string {
    if (this.isComplete) return '';
    const currentGuide = this.activeOptions[0]?.slice(this.currentBuffer.length) ?? '';
    const rest = this.moras
      .slice(this.moraIndex + 1)
      .map((m) => m.options[0])
      .join('');
    return currentGuide + rest;
  }

  public get nextExpectedChars(): string[] {
    if (this.isComplete) return [];
    const pos = this.currentBuffer.length;
    const set = new Set<string>();
    for (const opt of this.activeOptions) {
      if (opt[pos]) set.add(opt[pos]);
    }
    return Array.from(set);
  }

  /**
   * Process a single character input.
   * Returns: 'hit' | 'complete' | 'miss'
   */
  public inputChar(rawChar: string): 'hit' | 'complete' | 'miss' {
    if (this.isComplete) return 'complete';
    const ch = rawChar.toLowerCase();

    const nextBuf = this.currentBuffer + ch;
    const matched = this.activeOptions.filter((opt) => opt.startsWith(nextBuf));

    if (matched.length > 0) {
      this.currentBuffer = nextBuf;
      this.activeOptions = matched;
      this.typedRomaji += ch;

      // Exact completion of current mora?
      if (matched.includes(this.currentBuffer)) {
        // Special case for 'ん': if 'n' is typed and 'nn' is also an option,
        // advance immediately ONLY if 'n' is a valid standalone option (i.e. next char is safe)
        this.moraIndex += 1;
        this.currentBuffer = '';
        if (this.moraIndex < this.moras.length) {
          this.activeOptions = [...this.moras[this.moraIndex].options];
          return 'hit';
        }
        return 'complete';
      }
      return 'hit';
    }

    // Special convenience for fast typers:
    // If previous mora was 'ん' and user typed 'n' (already advanced) and now typed another 'n' before a safe consonant,
    // accept the second 'n' as completing the 'ん' (nn) without penalizing!
    if (
      this.moraIndex > 0 &&
      this.currentBuffer === '' &&
      this.moras[this.moraIndex - 1].kana === 'ん' &&
      this.typedRomaji.endsWith('n') &&
      !this.typedRomaji.endsWith('nn') &&
      ch === 'n'
    ) {
      this.typedRomaji += 'n';
      return 'hit';
    }

    return 'miss';
  }
}
