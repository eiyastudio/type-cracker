import React, { useEffect, useRef } from 'react';
import { CoinInstance3D, GemInstance3D, WebGpuCoinRenderer } from '../engine/webgpuCoins';
import { EggCoinParticle, SkyRainItem } from '../types/game';

export interface HatchedPrizeVisual {
  id: number;
  prizeType: 'coin' | 'gem' | 'key';
  gemColor?: string;
  originX?: number;
  originY?: number;
}

interface WebGpuCoinsCanvasProps {
  eggCoins: EggCoinParticle[];
  skyRain: SkyRainItem[];
  hatchedPrize: HatchedPrizeVisual | null;
  eggCenterRef: React.RefObject<HTMLButtonElement | null>;
}

interface SimCoin {
  id: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  rz: number;
  vrx: number;
  vry: number;
  vrz: number;
  scale: number;
  gravity: number;
  age: number;
  life: number;
  orbitCenterX?: number;
  orbitCenterY?: number;
  orbitRadius?: number;
  orbitAngle?: number;
  orbitSpeed?: number;
}

interface SimGem {
  id: number;
  x: number;
  y: number;
  z: number;
  vy: number;
  rx: number;
  ry: number;
  rz: number;
  vrx: number;
  vry: number;
  scale: number;
  age: number;
  life: number;
  r: number;
  g: number;
  b: number;
  floatCenterX?: number;
  floatCenterY?: number;
  floatAmp?: number;
}

function hexToRgb01(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return [0.3, 0.7, 1.0];
  const num = parseInt(clean, 16);
  return [
    ((num >> 16) & 255) / 255,
    ((num >> 8) & 255) / 255,
    (num & 255) / 255,
  ];
}

export const WebGpuCoinsCanvas: React.FC<WebGpuCoinsCanvasProps> = ({
  eggCoins,
  skyRain,
  hatchedPrize,
  eggCenterRef,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const simCoinsRef = useRef<SimCoin[]>([]);
  const simGemsRef = useRef<SimGem[]>([]);
  const seenEggIdsRef = useRef<Set<number>>(new Set());
  const seenSkyIdsRef = useRef<Set<number>>(new Set());
  const seenHatchedIdRef = useRef<number>(0);

  // Enqueue newly spawned egg coins into 3D physics sim
  useEffect(() => {
    const rect = eggCenterRef.current?.getBoundingClientRect();
    const cx = rect ? rect.left + rect.width / 2 : window.innerWidth * 0.36;
    const cy = rect ? rect.top + rect.height / 2 : window.innerHeight * 0.44;

    for (const c of eggCoins) {
      if (seenEggIdsRef.current.has(c.id)) continue;
      seenEggIdsRef.current.add(c.id);

      const dir = c.dx >= 0 ? 1 : -1;
      const ox = c.originX ?? cx;
      const oy = c.originY ?? cy;
      simCoinsRef.current.push({
        id: c.id,
        x: ox + c.startX,
        y: oy + c.startY,
        z: 0.2 + Math.random() * 0.3,
        vx: dir * (110 + Math.random() * 190),
        vy: -(190 + Math.random() * 190),
        vz: (Math.random() - 0.5) * 0.4,
        rx: Math.random() * Math.PI * 2,
        ry: Math.random() * Math.PI * 2,
        rz: Math.random() * Math.PI * 2,
        vrx: (Math.random() - 0.5) * 9,
        vry: (Math.random() - 0.5) * 14,
        vrz: (Math.random() - 0.5) * 5,
        scale: 11 * c.scale,
        gravity: 680,
        age: 0,
        life: 1.25,
      });
    }
    if (seenEggIdsRef.current.size > 200) {
      seenEggIdsRef.current = new Set(eggCoins.map((c) => c.id));
    }
  }, [eggCoins, eggCenterRef]);

  // Enqueue newly spawned sky rain coins & gems into 3D physics sim
  useEffect(() => {
    const w = window.innerWidth;
    for (const item of skyRain) {
      if (seenSkyIdsRef.current.has(item.id)) continue;
      seenSkyIdsRef.current.add(item.id);

      if (item.kind === 'coin') {
        simCoinsRef.current.push({
          id: item.id,
          x: (item.x / 100) * w,
          y: -24,
          z: -0.2 + Math.random() * 0.3,
          vx: (Math.random() - 0.5) * 20,
          vy: 150 + Math.random() * 90,
          vz: 0,
          rx: 0.35,
          ry: Math.random() * Math.PI * 2,
          rz: 0,
          vrx: 1.8,
          vry: 4.5,
          vrz: 0.8,
          scale: 10 * item.scale,
          gravity: 0,
          age: 0,
          life: item.duration,
        });
      } else if (item.kind === 'gem') {
        const [r, g, b] = hexToRgb01(item.color ?? '#3b82f6');
        simGemsRef.current.push({
          id: item.id,
          x: (item.x / 100) * w,
          y: -30,
          z: 0.1,
          vy: 145 + Math.random() * 60,
          rx: 0.25,
          ry: Math.random() * Math.PI * 2,
          rz: (Math.random() - 0.5) * 0.3,
          vrx: 0.7,
          vry: 2.6,
          scale: 24 * item.scale,
          age: 0,
          life: item.duration,
          r,
          g,
          b,
        });
      }
    }
    if (seenSkyIdsRef.current.size > 200) {
      seenSkyIdsRef.current = new Set(skyRain.map((s) => s.id));
    }
  }, [skyRain]);

  // Enqueue floating 3D Babaa Coin or 3D Gem around the hatched egg center
  useEffect(() => {
    if (!hatchedPrize || hatchedPrize.id === seenHatchedIdRef.current) return;
    seenHatchedIdRef.current = hatchedPrize.id;

    const rect = eggCenterRef.current?.getBoundingClientRect();
    const cx =
      hatchedPrize.originX ?? (rect ? rect.left + rect.width / 2 : window.innerWidth * 0.36);
    const cy =
      hatchedPrize.originY ?? (rect ? rect.top + rect.height / 2 : window.innerHeight * 0.44);

    if (hatchedPrize.prizeType === 'gem') {
      const [r, g, b] = hexToRgb01(hatchedPrize.gemColor ?? '#3b82f6');
      simGemsRef.current.push({
        id: hatchedPrize.id,
        x: cx,
        y: cy,
        z: 0.45,
        vy: 0,
        rx: 0.35,
        ry: 0,
        rz: 0.15,
        vrx: 0.5,
        vry: 2.2,
        scale: 58,
        age: 0,
        life: 2.15,
        r,
        g,
        b,
        floatCenterX: cx,
        floatCenterY: cy,
        floatAmp: 14,
      });
    }
  }, [hatchedPrize, eggCenterRef]);

  // 60fps WebGPU render loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const renderer = new WebGpuCoinRenderer(canvas);
    renderer.init();

    let rafId = 0;
    let lastTime = performance.now();

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const coinList = simCoinsRef.current;
      const coinInstances: CoinInstance3D[] = [];

      for (let i = coinList.length - 1; i >= 0; i--) {
        const p = coinList[i];
        p.age += dt;
        if (p.age >= p.life) {
          coinList.splice(i, 1);
          continue;
        }
        if (p.orbitCenterX !== undefined && p.orbitCenterY !== undefined) {
          p.orbitAngle = (p.orbitAngle ?? 0) + (p.orbitSpeed ?? 1.5) * dt;
          const r = p.orbitRadius ?? 40;
          p.x = p.orbitCenterX + Math.cos(p.orbitAngle) * r;
          p.y = p.orbitCenterY + Math.sin(p.orbitAngle * 1.3) * (r * 0.45) - Math.sin(p.age * 3) * 8;
        } else {
          p.vy += p.gravity * dt;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.z += p.vz * dt;
        }
        p.rx += p.vrx * dt;
        p.ry += p.vry * dt;
        p.rz += p.vrz * dt;

        const fadeIn = Math.min(1, p.age / 0.12);
        const fadeOut = Math.min(1, (p.life - p.age) / 0.3);
        coinInstances.push({
          x: p.x,
          y: p.y,
          z: p.z,
          rx: p.rx,
          ry: p.ry,
          rz: p.rz,
          scale: p.scale,
          alpha: Math.min(fadeIn, fadeOut),
        });
      }

      const gemList = simGemsRef.current;
      const gemInstances: GemInstance3D[] = [];

      for (let i = gemList.length - 1; i >= 0; i--) {
        const g = gemList[i];
        g.age += dt;
        if (g.age >= g.life) {
          gemList.splice(i, 1);
          continue;
        }
        if (g.floatCenterX !== undefined && g.floatCenterY !== undefined) {
          g.x = g.floatCenterX + Math.sin(g.age * 2.2) * 26;
          g.y = g.floatCenterY + Math.cos(g.age * 3.1) * (g.floatAmp ?? 12);
        } else {
          g.y += g.vy * dt;
        }
        g.rx += g.vrx * dt;
        g.ry += g.vry * dt;

        const fadeIn = Math.min(1, g.age / 0.15);
        const fadeOut = Math.min(1, (g.life - g.age) / 0.35);
        gemInstances.push({
          x: g.x,
          y: g.y,
          z: g.z,
          rx: g.rx,
          ry: g.ry,
          rz: g.rz,
          scale: g.scale,
          alpha: Math.min(fadeIn, fadeOut),
          r: g.r,
          g: g.g,
          b: g.b,
        });
      }

      renderer.render(coinInstances, gemInstances, now / 1000);
      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(rafId);
      renderer.destroy();
    };
  }, []);

  return <canvas ref={canvasRef} className="webgpu-coins-canvas" aria-hidden="true" />;
};
