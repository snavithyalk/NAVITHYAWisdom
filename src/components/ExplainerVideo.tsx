import React, { useEffect, useRef, useState } from 'react';
import { Pause, Play, RotateCcw } from 'lucide-react';

interface VidScene {
  start: number;
  end: number;
  badge: string;
  title: string;
  sub: string;
  icon: string;
  color: string;
}

const VID_DURATION = 30;

const VID_SCENES: VidScene[] = [
  {
    start: 0,
    end: 6,
    badge: 'Step 1 / 5',
    title: '1. Register & Login වන්න',
    sub: '1 සිට 11 දක්වා ඔබේ නිවැරදි ශ්‍රේණිය තෝරා Student Form එක පුරවන්න.',
    icon: '📝',
    color: '#f9a026',
  },
  {
    start: 6,
    end: 12,
    badge: 'Step 2 / 5',
    title: '2. ඔබේ ශ්‍රේණියේම විෂය නිර්දේශ MCQ 10 (නොමිලේ)',
    sub: 'ඔබ තේරූ ශ්‍රේණියේ සිලබස් එකෙන් පමණක් නොමිලේ ප්‍රශ්න 10ක් ලැබේ.',
    icon: '🌍',
    color: '#38bdf8',
  },
  {
    start: 12,
    end: 18,
    badge: 'Step 3 / 5',
    title: '3. ගෙවීම් & 0719929453 WhatsApp',
    sub: 'මාසික ගාස්තුව ගෙවා Slip Upload කළ විට WhatsApp පණිවිඩය යැවේ.',
    icon: '💳',
    color: '#22c55e',
  },
  {
    start: 18,
    end: 24,
    badge: 'Step 4 / 5',
    title: '4. EduPub පාඩම, MCQ 40 & පාසල් පේපරය',
    sub: 'පාඩම කියවා එවෙලේම පිළිතුරු පෙන්වන MCQ 40 සහ පාසල් ප්‍රශ්න පත්‍රය සම්පූර්ණ කරන්න.',
    icon: '📖',
    color: '#a855f7',
  },
  {
    start: 24,
    end: 30,
    badge: 'Step 5 / 5',
    title: '5. 95% දක්ෂතාවයෙන් ඊළඟ ශ්‍රේණිය විවෘත වේ',
    sub: 'වත්මන් ශ්‍රේණියේ 95% ලබාගත් පසු පමණක් ඊළඟ වසරේ සිලබස් විවෘත වේ!',
    icon: '🏆',
    color: '#eab308',
  },
];

export const ExplainerVideo: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [playing, setPlaying] = useState(true);
  const [seekPct, setSeekPct] = useState(0);
  const [timeLbl, setTimeLbl] = useState('00:00 / 00:30');
  const [sceneBadge, setSceneBadge] = useState('Step 1 / 5');

  const vidTimeRef = useRef(0);
  const playingRef = useRef(true);
  const lastFrameRef = useRef(performance.now());

  useEffect(() => {
    playingRef.current = playing;
  }, [playing]);

  useEffect(() => {
    let rafId = 0;

    const renderFrame = (ts: number) => {
      const dt = (ts - lastFrameRef.current) / 1000;
      lastFrameRef.current = ts;

      if (playingRef.current) {
        vidTimeRef.current += dt;
        if (vidTimeRef.current >= VID_DURATION) {
          vidTimeRef.current = 0;
        }
      }

      const t = vidTimeRef.current;
      const scene = VID_SCENES.find((s) => t >= s.start && t < s.end) || VID_SCENES[0];
      const sceneProg = (t - scene.start) / (scene.end - scene.start);

      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const grad = ctx.createLinearGradient(0, 0, 800, 390);
          grad.addColorStop(0, '#0f172a');
          grad.addColorStop(1, '#1e1b4b');
          ctx.fillStyle = grad;
          ctx.fillRect(0, 0, 800, 390);

          ctx.strokeStyle = 'rgba(249, 160, 38, 0.16)';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(400, 175, 95 + Math.sin(t * 3) * 10, 0, Math.PI * 2);
          ctx.stroke();

          const slideY = Math.max(0, (1 - Math.min(1, sceneProg * 3)) * 24);
          ctx.fillStyle = 'rgba(255, 255, 255, 0.07)';
          ctx.strokeStyle = scene.color;
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.roundRect(90, 55 + slideY, 620, 240, 18);
          ctx.fill();
          ctx.stroke();

          ctx.font = '56px "Plus Jakarta Sans", sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(scene.icon, 400, 138 + slideY);

          ctx.fillStyle = '#fcd34d';
          ctx.font = 'bold 25px "Outfit", "Noto Sans Sinhala", sans-serif';
          ctx.fillText(scene.title, 400, 194 + slideY);

          ctx.fillStyle = '#e2e8f0';
          ctx.font = '16px "Plus Jakarta Sans", "Noto Sans Sinhala", sans-serif';
          ctx.fillText(scene.sub, 400, 234 + slideY);

          VID_SCENES.forEach((sc, idx) => {
            ctx.fillStyle = sc === scene ? scene.color : 'rgba(255,255,255,0.28)';
            ctx.beginPath();
            ctx.arc(340 + idx * 30, 335, sc === scene ? 7 : 5, 0, Math.PI * 2);
            ctx.fill();
          });
        }
      }

      setSceneBadge(scene.badge);
      setSeekPct(Math.round((t / VID_DURATION) * 100));
      setTimeLbl(`00:${String(Math.floor(t)).padStart(2, '0')} / 00:${VID_DURATION}`);

      rafId = requestAnimationFrame(renderFrame);
    };

    lastFrameRef.current = performance.now();
    rafId = requestAnimationFrame(renderFrame);
    return () => cancelAnimationFrame(rafId);
  }, []);

  const handleRestart = () => {
    vidTimeRef.current = 0;
    setPlaying(true);
  };

  const handleSeek = (pct: number) => {
    vidTimeRef.current = (pct / 100) * VID_DURATION;
    setSeekPct(pct);
  };

  return (
    <div className="max-w-4xl w-full z-10 mb-9 bg-slate-900/80 backdrop-blur-md border-2 border-amber-500/45 rounded-2xl p-4 shadow-2xl">
      <div className="flex items-center justify-between mb-2.5 px-1 text-sm font-semibold text-amber-300">
        <span>වෙබ් අඩවිය ක්‍රියා කරන ආකාරය (How It Works Video)</span>
        <span className="text-xs font-mono-num text-amber-200">{sceneBadge}</span>
      </div>

      <div className="relative w-full rounded-xl overflow-hidden bg-slate-950 border border-white/10">
        <canvas
          ref={canvasRef}
          width={800}
          height={390}
          onClick={() => setPlaying((p) => !p)}
          className="w-full h-auto block cursor-pointer"
        />
      </div>

      <div className="flex items-center gap-3 mt-3 px-1">
        <button
          type="button"
          onClick={() => setPlaying((p) => !p)}
          className="inline-flex items-center gap-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 px-3.5 py-1.5 rounded-lg font-bold text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
          {playing ? 'Pause' : 'Play'}
        </button>
        <button
          type="button"
          onClick={handleRestart}
          className="inline-flex items-center gap-1.5 bg-slate-700 hover:bg-slate-600 text-white px-3.5 py-1.5 rounded-lg font-semibold text-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Replay
        </button>
        <input
          type="range"
          min={0}
          max={100}
          value={seekPct}
          aria-label="Seek video timeline"
          onChange={(e) => handleSeek(Number(e.target.value))}
          className="flex-1 accent-amber-500 cursor-pointer"
        />
        <span className="font-mono-num text-xs text-slate-300 shrink-0">{timeLbl}</span>
      </div>
    </div>
  );
};
