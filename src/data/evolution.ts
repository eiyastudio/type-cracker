export interface EvolutionStage {
  id: string;
  level: number;
  name: string;
  title: string;
  minCookies: number;
  image: string;
  auraClass: string;
}

export const SENBEI_EVOLUTIONS: EvolutionStage[] = [
  {
    id: 'egg_intact',
    level: 1,
    name: '普通の卵',
    title: 'Lv.1 どこにでもある普通の卵',
    minCookies: 0,
    image: '/assets/egg-1.png',
    auraClass: 'stage-tired',
  },
  {
    id: 'egg_crack_1',
    level: 2,
    name: 'ヒビ割れ始めた卵',
    title: 'Lv.2 ピキッ…何かが目覚める！',
    minCookies: 1000,
    image: '/assets/egg-1.png',
    auraClass: 'stage-spirited',
  },
  {
    id: 'egg_crack_2',
    level: 3,
    name: '臨界・光漏れの卵',
    title: 'Lv.3 まばゆい光が漏れ出す！！',
    minCookies: 50000,
    image: '/assets/egg-1.png',
    auraClass: 'stage-golden',
  },
  {
    id: 'egg_hatched_babaa',
    level: 4,
    name: '聖卵孵化！降臨ババア',
    title: 'Lv.4 卵が割れてババア降臨！！',
    minCookies: 1000000,
    image: '/assets/egg-4.png',
    auraClass: 'stage-awakened',
  },
  {
    id: 'egg_deity_babaa',
    level: 5,
    name: '大天使・宇宙神ババア',
    title: 'Lv.5 万物を統べる究極ババア',
    minCookies: 100000000,
    image: '/assets/egg-5.png',
    auraClass: 'stage-cosmic',
  },
];

export function getSenbeiEvolution(totalCookiesRun: number): {
  current: EvolutionStage;
  next: EvolutionStage | null;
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
