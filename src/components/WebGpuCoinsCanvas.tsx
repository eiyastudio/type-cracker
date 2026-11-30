import React, { useEffect, useRef } from 'react';
import { CoinInstance3D, WebGpuCoinRenderer } from '../engine/webgpuCoins';
import { EggCoinParticle, SkyRainItem } from '../types/game';

interface WebGpuCoinsCanvasProps {
  eggCoins: EggCoinParticle[];
  skyRain: SkyRainItem[];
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
}

export const WebGpuCoinsCanvas: React.FC<WebGpuCoinsCanvasProps> = ({
  eggCoins,
  skyRain,
  eggCenterRef,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const simCoinsRef = useRef<SimCoin[]>([]);
  const seenEggIdsRef = useRef<Set<number>>(new Set());
  const seenSkyIdsRef = useRef<Set<number>>(new Set());

  // Enqueue newly spawned egg coins into 3D physics sim
  useEffect(() => {
    const rect = eggCenterRef.current?.getBoundingClientRect();
    const cx = rect ? rect.left + rect.width / 2 : window.innerWidth * 0.36;
    const cy = rect ? rect.top + rect.height / 2 : window.innerHeight * 0.44;

    for (const c of eggCoins) {
      if (seenEggIdsRef.current.has(c.id)) continue;
      seenEggIdsRef.current.add(c.id);

      const dir = c.dx >= 0 ? 1 : -1;
      simCoinsRef.current.push({
        id: c.id,
        x: cx + c.startX,
        y: cy + c.startY,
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
        scale: 21 * c.scale,
        gravity: 680,
        age: 0,
        life: 1.25,
      });
    }
    if (seenEggIdsRef.current.size > 200) {
      seenEggIdsRef.current = new Set(eggCoins.map((c) => c.id));
    }
  }, [eggCoins, eggCenterRef]);

  // Enqueue newly spawned sky rain coins into 3D physics sim
  useEffect(() => {
    const w = window.innerWidth;
    for (const item of skyRain) {
      if (item.kind !== 'coin') continue;
      if (seenSkyIdsRef.current.has(item.id)) continue;
      seenSkyIdsRef.current.add(item.id);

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
        scale: 19 * item.scale,
        gravity: 0,
        age: 0,
        life: item.duration,
      });
    }
    if (seenSkyIdsRef.current.size > 200) {
      seenSkyIdsRef.current = new Set(skyRain.map((s) => s.id));
    }
  }, [skyRain]);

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

      const list = simCoinsRef.current;
      const instances: CoinInstance3D[] = [];

      for (let i = list.length - 1; i >= 0; i--) {
        const p = list[i];
        p.age += dt;
        if (p.age >= p.life) {
          list.splice(i, 1);
          continue;
        }
        p.vy += p.gravity * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        p.rx += p.vrx * dt;
        p.ry += p.vry * dt;
        p.rz += p.vrz * dt;

        const fadeIn = Math.min(1, p.age / 0.08);
        const fadeOut = Math.min(1, (p.life - p.age) / 0.25);
        instances.push({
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

      renderer.render(instances, now / 1000);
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
