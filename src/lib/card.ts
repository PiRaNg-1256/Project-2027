// Renders the shareable player license as a 1080x1350 PNG (Instagram portrait).
import { APP_NAME } from './config';
import { STAT_KEYS, STATS } from './content';
import { jobName, State, streaks, today, totals } from './engine';
import { fmtDay } from './time';

export async function licensePng(s: State, accent: string): Promise<string> {
  await Promise.all([
    document.fonts.load('600 300px "IBM Plex Sans Condensed"'),
    document.fonts.load('500 40px "IBM Plex Sans"'),
    document.fonts.load('400 28px "IBM Plex Mono"'),
  ]);
  const W = 1080, H = 1350;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d')!;
  const t = totals(s);
  const day = today(s, Date.now());
  const st = streaks(s, day);

  g.fillStyle = '#07080d';
  g.fillRect(0, 0, W, H);
  g.fillStyle = '#11141c';
  roundRect(g, 60, 60, W - 120, H - 120, 40);
  g.fill();
  g.strokeStyle = 'rgba(238,240,245,0.12)';
  g.lineWidth = 2;
  g.stroke();
  g.fillStyle = accent;
  g.fillRect(60, 60, (W - 120) * (t.into / t.need), 6);

  const mono = (size: number) => `400 ${size}px "IBM Plex Mono", monospace`;
  g.fillStyle = '#7a8296';
  g.font = mono(28);
  g.fillText(`Player license · issued ${fmtDay(day, { year: 'numeric', month: 'short', day: 'numeric' })}`, 120, 160);

  g.fillStyle = '#eef0f5';
  g.font = '500 76px "IBM Plex Sans", sans-serif';
  g.fillText(s.player.name, 120, 270, 600);
  g.fillStyle = '#a3a9b8';
  g.font = '400 38px "IBM Plex Sans", sans-serif';
  g.fillText(s.player.title, 120, 330, 600);

  g.fillStyle = accent;
  g.font = '600 340px "IBM Plex Sans Condensed", sans-serif';
  g.textAlign = 'right';
  g.fillText(s.rank, W - 110, 400);
  g.textAlign = 'left';

  const facts: [string, string][] = [
    ['Level', String(t.level)], ['Job', jobName(s)], ['Streak', `${st.current} days`], ['Best', `${st.best} days`],
  ];
  facts.forEach(([k, v], i) => {
    const x = 120 + (i % 2) * 420, y = 480 + Math.floor(i / 2) * 120;
    g.fillStyle = '#7a8296';
    g.font = mono(28);
    g.fillText(k, x, y);
    g.fillStyle = '#eef0f5';
    g.font = '500 52px "IBM Plex Sans", sans-serif';
    g.fillText(v, x, y + 60, 380);
  });

  const max = Math.max(30, ...Object.values(t.stats));
  STAT_KEYS.forEach((k, i) => {
    const y = 790 + i * 70;
    g.fillStyle = '#a3a9b8';
    g.font = mono(30);
    g.fillText(STATS[k].short, 120, y);
    g.fillStyle = 'rgba(238,240,245,0.08)';
    g.fillRect(230, y - 14, 600, 6);
    g.fillStyle = accent;
    g.fillRect(230, y - 14, 600 * (t.stats[k] / max), 6);
    g.fillStyle = '#eef0f5';
    g.textAlign = 'right';
    g.fillText(String(t.stats[k]), W - 120, y);
    g.textAlign = 'left';
  });

  g.fillStyle = '#7a8296';
  g.font = mono(26);
  g.fillText(`${APP_NAME} · the daily quest system`, 120, H - 110);
  return c.toDataURL('image/png').split(',')[1];
}

function roundRect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}
