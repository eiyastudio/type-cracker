export interface SenbeiEvolutionStage {
  id: string;
  level: number;
  name: string;
  title: string;
  minCookies: number;
  image: string;
  auraClass: string;
}

export const SENBEI_EVOLUTIONS: SenbeiEvolutionStage[] = [
  {
    id: 'shoyu',
    level: 1,
    name: '素朴なしょうゆ煎餅',
    title: 'Lv.1 焼きたてしょうゆ煎餅',
    minCookies: 0,
    image: '/assets/senbei-1.png',
    auraClass: 'stage-tired',
  },
  {
    id: 'nori',
    level: 2,
    name: '特選・黒海苔ごま煎餅',
    title: 'Lv.2 気合の海苔巻き煎餅',
    minCookies: 1000,
    image: '/assets/senbei-2.png',
    auraClass: 'stage-spirited',
  },
  {
    id: 'golden',
    level: 3,
    name: '黄金ざらめ煎餅',
    title: 'Lv.3 黄金に輝く伝説の煎餅',
    minCookies: 50000,
    image: '/assets/senbei-3.png',
    auraClass: 'stage-golden',
  },
  {
    id: 'diamond',
    level: 4,
    name: '雷神ダイヤモンド煎餅',
    title: 'Lv.4 限界突破・超硬質煎餅',
    minCookies: 1000000,
    image: '/assets/senbei-4.png',
    auraClass: 'stage-awakened',
  },
  {
    id: 'cosmic',
    level: 5,
    name: '宇宙ビッグバン神煎餅',
    title: 'Lv.5 銀河を創りし究極煎餅',
    minCookies: 100000000,
    image: '/assets/senbei-5.png',
    auraClass: 'stage-cosmic',
  },
];

export function getSenbeiEvolution(totalCookiesRun: number): {
  current: SenbeiEvolutionStage;
  next: SenbeiEvolutionStage | null;
  progressPercent: number;
} {
  let currentIndex = 0;
  for (let i = 0; i < SENBEI_EVOLUTIONS.length; i++) {
    if (totalCookiesRun >= SENBEI_EVOLUTIONS[i].minCookies) {
      currentIndex = i;
    }
  }
  const current = SENBEI_EVOLUTIONS[currentIndex];
  const next = SENBEI_EVOLUTIONS[currentIndex + 1] ?? null;

  if (!next) {
    return { current, next: null, progressPercent: 100 };
  }

  const span = next.minCookies - current.minCookies;
  const done = Math.max(0, totalCookiesRun - current.minCookies);
  const progressPercent = Math.min(100, (done / span) * 100);

  return { current, next, progressPercent };
}
