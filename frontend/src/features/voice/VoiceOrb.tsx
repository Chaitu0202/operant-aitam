import React, { useEffect, useRef } from 'react';
import type { CallSignal } from './useAgentCall';

/** Green while the agent speaks, blue while it listens, a slow swirl while it thinks. */
export const VoiceOrb: React.FC<{ signal: CallSignal; size: number }> = ({ signal, size }) => {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current!;
    const ctx = canvas.getContext('2d')!;
    const dpr = Math.min(2, window.devicePixelRatio);
    canvas.width = canvas.height = size * dpr;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const styles = getComputedStyle(document.documentElement);
    let frame = 0;
    let level = 0;
    let blue = 0;

    const draw = (now: number) => {
      frame = requestAnimationFrame(draw);
      const t = still ? 0 : now / 1000;
      const { phase } = signal;
      const target = phase === 'speaking' ? signal.agent : phase === 'listening' ? signal.mic : 0;
      level += (target - level) * 0.22;
      blue += ((phase === 'listening' ? 1 : 0) - blue) * 0.1;
      const faint = phase === 'ended' ? 0.35 : 1;
      const R = (size * dpr) / 2;
      ctx.clearRect(0, 0, R * 2, R * 2);
      ctx.save();
      ctx.translate(R, R);
      const colors = [styles.getPropertyValue('--accent').trim(), styles.getPropertyValue('--info').trim()];

      // Three soft layers that swell with the voice.
      for (let layer = 2; layer >= 0; layer--) {
        const base = R * (0.52 + layer * 0.1 + level * (0.08 + layer * 0.07));
        const wobble = R * (0.012 + level * 0.07) * (layer + 1) * 0.6;
        ctx.beginPath();
        for (let i = 0; i <= 72; i++) {
          const a = (i / 72) * Math.PI * 2;
          const r = Math.min(R * 0.98, base
            + Math.sin(a * 3 + t * 2.1 + layer) * wobble
            + Math.sin(a * 5 - t * 1.6 + layer * 2) * wobble * 0.6);
          ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
        }
        for (const [i, color] of colors.entries()) {
          ctx.globalAlpha = faint * [0.95, 0.28, 0.14][layer] * (i ? blue : 1 - blue);
          ctx.fillStyle = color;
          ctx.fill();
        }
      }

      ctx.globalAlpha = faint * 0.5;
      const shine = ctx.createRadialGradient(-R * 0.18, -R * 0.22, 0, -R * 0.18, -R * 0.22, R * 0.6);
      shine.addColorStop(0, 'rgba(255,255,255,.85)');
      shine.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = shine;
      ctx.beginPath();
      ctx.arc(0, 0, R * 0.5, 0, Math.PI * 2);
      ctx.fill();

      if (phase === 'thinking' || phase === 'connecting') {
        ctx.globalAlpha = 0.9;
        ctx.strokeStyle = colors[0];
        ctx.lineWidth = R * 0.05;
        ctx.lineCap = 'round';
        for (let i = 0; i < 3; i++) {
          const a = t * 2.4 + (i / 3) * Math.PI * 2;
          ctx.beginPath();
          ctx.arc(0, 0, R * 0.86, a, a + 1);
          ctx.stroke();
        }
      }
      ctx.restore();
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [signal, size]);

  return <canvas ref={ref} aria-hidden="true" className="shrink-0" style={{ width: size, height: size }} />;
};
