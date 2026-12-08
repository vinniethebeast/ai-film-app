"use client";

import { useEffect, useRef } from "react";

// Laadanimatie: een held ontwijkt lasers en komt steeds dichter bij het vijandelijke schip.
// progress (0-1) = afstand. Als done = true springt hij, het schip ontploft, lichtflits, dan onFinished().
type Laser = { x: number; low: boolean };
type Spark = { x: number; y: number; vx: number; vy: number; life: number; color: string };

export default function LoadingGame({ progress, done, onFinished }: { progress: number; done: boolean; onFinished?: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const live = useRef({ progress, done, onFinished });
  useEffect(() => {
    live.current = { progress, done, onFinished };
  }, [progress, done, onFinished]);

  useEffect(() => {
    const c = canvas.current!;
    const ctx = c.getContext("2d")!;
    const W = (c.width = 720);
    const H = (c.height = 300);
    const GROUND = H - 40;
    const SHIP_X = W - 110;

    const stars = Array.from({ length: 90 }, () => ({ x: Math.random() * W, y: Math.random() * (GROUND - 10), s: Math.random() * 1.6 + 0.3 }));
    let lasers: Laser[] = [];
    let sparks: Spark[] = [];
    let heroX = 40;
    let heroY = 0; // hoogte boven de grond
    let vy = 0;
    let t = 0;
    let fire = 60;
    let phase: "run" | "leap" | "boom" | "end" = "run";
    let flash = 0;
    let boomT = 0;
    let shipAlive = true;
    let raf = 0;

    const explode = (x: number, y: number) => {
      const colors = ["#fff", "#fde047", "#fb923c", "#f43f5e"];
      for (let i = 0; i < 140; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = Math.random() * 7 + 1;
        sparks.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 60 + Math.random() * 40, color: colors[i % 4] });
      }
    };

    const drawShip = (x: number, y: number) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.fillStyle = "#3f3f46";
      ctx.beginPath();
      ctx.moveTo(-70, 0);
      ctx.lineTo(-20, -28);
      ctx.lineTo(60, -18);
      ctx.lineTo(80, 0);
      ctx.lineTo(60, 18);
      ctx.lineTo(-20, 28);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#18181b";
      ctx.fillRect(-10, -8, 50, 16);
      ctx.fillStyle = t % 20 < 10 ? "#f43f5e" : "#9f1239";
      ctx.beginPath();
      ctx.arc(-52, 0, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#38bdf8";
      ctx.fillRect(78, -6, 10 + Math.random() * 8, 12);
      ctx.restore();
    };

    const drawHero = (x: number, y: number) => {
      const leg = phase === "run" && y === 0 ? Math.sin(t * 0.4) * 8 : 4;
      ctx.save();
      ctx.translate(x, GROUND - y);
      ctx.strokeStyle = "#e5e5e5";
      ctx.lineWidth = 3;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(0, -18);
      ctx.lineTo(0, -38); // lijf
      ctx.moveTo(0, -18);
      ctx.lineTo(leg, 0); // benen
      ctx.moveTo(0, -18);
      ctx.lineTo(-leg, 0);
      ctx.moveTo(0, -32);
      ctx.lineTo(10, -26 - leg / 2); // armen
      ctx.moveTo(0, -32);
      ctx.lineTo(-8, -26 + leg / 2);
      ctx.stroke();
      ctx.fillStyle = "#e5e5e5";
      ctx.beginPath();
      ctx.arc(0, -44, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#38bdf8";
      ctx.fillRect(1, -47, 6, 3); // vizier
      ctx.restore();
    };

    const loop = () => {
      t++;
      const { progress: p, done: d } = live.current;
      ctx.fillStyle = "#05050a";
      ctx.fillRect(0, 0, W, H);

      for (const s of stars) {
        s.x -= s.s * 1.5;
        if (s.x < 0) s.x = W;
        ctx.fillStyle = `rgba(255,255,255,${0.3 + s.s / 2})`;
        ctx.fillRect(s.x, s.y, s.s, s.s);
      }
      ctx.fillStyle = "#27272a";
      ctx.fillRect(0, GROUND, W, H - GROUND);
      ctx.fillStyle = "#3f3f46";
      for (let gx = -((t * 3) % 40); gx < W; gx += 40) ctx.fillRect(gx, GROUND + 6, 20, 2);

      const shipY = GROUND - 120 + Math.sin(t * 0.05) * 10;
      const target = 40 + Math.min(1, p) * (SHIP_X - 230);

      if (phase === "run") {
        heroX += (target - heroX) * 0.03;
        fire--;
        if (fire <= 0 && shipAlive) {
          lasers.push({ x: SHIP_X - 70, low: Math.random() < 0.65 });
          fire = 45 + Math.random() * 50;
        }
        // automatisch springen of bukken voor lasers
        const threat = lasers.find((l) => l.low && l.x - heroX < 70 && l.x - heroX > 0);
        if (threat && heroY === 0) vy = 7.5;
        if (d) {
          phase = "leap";
          vy = 9;
          lasers = [];
        }
      }

      if (phase === "leap") {
        heroX += (SHIP_X - 40 - heroX) * 0.06;
        if (heroX > SHIP_X - 70) {
          phase = "boom";
          shipAlive = false;
          explode(SHIP_X, shipY);
          flash = 1;
        }
      }

      if (phase !== "boom" && phase !== "end") {
        heroY += vy;
        vy -= 0.4;
        if (heroY <= 0) {
          heroY = 0;
          vy = 0;
        }
        if (phase === "leap") heroY = Math.max(heroY, (GROUND - shipY) * Math.min(1, (heroX - 40) / (SHIP_X - 120)));
      }

      for (const l of lasers) {
        l.x -= 7;
        const y = l.low ? GROUND - 12 : GROUND - 70;
        ctx.strokeStyle = "#f43f5e";
        ctx.shadowColor = "#f43f5e";
        ctx.shadowBlur = 12;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(l.x, y);
        ctx.lineTo(l.x + 36, y);
        ctx.stroke();
        ctx.shadowBlur = 0;
      }
      lasers = lasers.filter((l) => l.x > -40);

      if (shipAlive) drawShip(SHIP_X, shipY);
      if (phase !== "boom" || boomT < 10) drawHero(heroX, heroY);

      for (const s of sparks) {
        s.x += s.vx;
        s.y += s.vy;
        s.vy += 0.05;
        s.life--;
        ctx.fillStyle = s.color;
        ctx.globalAlpha = Math.max(0, s.life / 100);
        ctx.fillRect(s.x, s.y, 3, 3);
      }
      ctx.globalAlpha = 1;
      sparks = sparks.filter((s) => s.life > 0);

      if (phase === "boom") {
        boomT++;
        if (boomT > 70 && phase === "boom") {
          phase = "end";
          live.current.onFinished?.();
        }
      }
      if (flash > 0) {
        ctx.fillStyle = `rgba(255,255,255,${flash})`;
        ctx.fillRect(0, 0, W, H);
        flash -= 0.025;
      }

      // voortgangsbalk
      ctx.fillStyle = "#27272a";
      ctx.fillRect(20, 16, W - 40, 6);
      ctx.fillStyle = "#f43f5e";
      ctx.fillRect(20, 16, (W - 40) * (d ? 1 : Math.min(0.97, p)), 6);

      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  return <canvas ref={canvas} className="aspect-[12/5] w-full rounded-lg bg-black" />;
}
