export interface CommandWallStats {
  activeEmployees: number;
  totalEmployees: number;
  critical: number;
  high: number;
  medium: number;
  pendingRemediations: number;
  repositoryName: string;
  business?: {company:string;goal:string;channel:string;completed:number;rows:string[][]};
}

export function drawCommandWall(canvas: HTMLCanvasElement, stats: CommandWallStats): void {
  const ctx = canvas.getContext('2d')!;
  const W = canvas.width;
  const H = canvas.height;

  ctx.fillStyle = '#0F0E13';
  ctx.fillRect(0, 0, W, H);

  if(stats.business){
    const b=stats.business
    ctx.fillStyle='#0c2e25'
    ctx.fillRect(0,0,W,H)
    const text=(v:string,x:number,y:number,size:number,max:number,color='#fffaf0')=>{
      ctx.fillStyle=color
      ctx.font='550 '+Math.round(H*size)+'px system-ui'
      ctx.fillText(v,W*x,H*y,W*max)
    }
    text(b.company,.05,.125,.076,.56)
    text('OPERANT   /   30 DAYS',.68,.115,.035,.27,'#afd6bc')
    text(b.goal+'   ·   '+b.channel,.05,.245,.052,.74)
    text(b.completed+' / '+b.rows.length,.84,.245,.05,.12)
    ctx.fillStyle='#396557';ctx.fillRect(.05*W,.30*H,.90*W,.014*H)
    ctx.fillStyle='#7cdda7';ctx.fillRect(.05*W,.30*H,.90*W*b.completed/b.rows.length,.014*H)
    b.rows.forEach(([title,name,status],i)=>{
      const y=.45+.145*i
      text(title,.05,y,.047,.42)
      text(name,.52,y,.047,.2)
      text(status,.765,y,.04,.19,status==='Complete'?'#7cdda7':'#e7cf9b')
    })
    return
  }
  ctx.strokeStyle = 'rgba(196,168,118,0.06)';
  ctx.lineWidth = 1;
  for (let x = 0; x < W; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, H);
    ctx.stroke();
  }
  for (let y = 0; y < H; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }

  ctx.fillStyle = '#3B9E6B';
  ctx.fillRect(48, 36, 10, 26);
  ctx.fillStyle = '#F3F1ED';
  ctx.font = '600 28px Manrope, system-ui, sans-serif';
  ctx.textBaseline = 'top';
  ctx.fillText('Operant   Business operations', 74, 34);

  ctx.fillStyle = '#9B96A3';
  ctx.font = '500 18px "IBM Plex Mono", monospace';
  ctx.fillText(stats.repositoryName, W - 360, 40);

  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(48, 84, W - 96, 1);

  const metrics = [
    { label: 'ACTIVE WORKFORCE', value: `${stats.activeEmployees}/${stats.totalEmployees}`, color: '#3B9E6B' },
    { label: 'CLIENTS', value: '38', color: '#E05B4E' },
    { label: 'DEPARTMENTS', value: '6', color: '#E5A24C' },
    { label: 'TARGET', value: '100', color: '#B8A5D1' },
  ];
  metrics.forEach((m, idx) => {
    const x = 48 + idx * 298;
    ctx.fillStyle = '#16151D';
    ctx.fillRect(x, 108, 276, 108);
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.fillRect(x, 108, 276, 1);
    ctx.fillStyle = '#8F899B';
    ctx.font = '500 14px "IBM Plex Mono", monospace';
    ctx.fillText(m.label, x + 22, 128);
    ctx.fillStyle = m.color;
    ctx.font = '600 46px Manrope, system-ui, sans-serif';
    ctx.fillText(m.value, x + 22, 152);
  });

  ctx.fillStyle = '#16151D';
  ctx.fillRect(48, 240, 740, 232);
  ctx.fillStyle = '#F3F1ED';
  ctx.font = '600 20px Manrope, system-ui, sans-serif';
  ctx.fillText('Client acquisition', 72, 260);

  const pts = [72, 68, 75, 62, 58, 64, 52, 48, 55, 44, 39, 41, 32, 28];
  const chartX = 76;
  const chartY = 308;
  const chartW = 684;
  const chartH = 132;
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  for (let i = 0; i <= 3; i++) {
    const gy = chartY + (i * chartH) / 3;
    ctx.beginPath();
    ctx.moveTo(chartX, gy);
    ctx.lineTo(chartX + chartW, gy);
    ctx.stroke();
  }
  const areaGrad = ctx.createLinearGradient(0, chartY, 0, chartY + chartH);
  areaGrad.addColorStop(0, 'rgba(196,240,61,0.22)');
  areaGrad.addColorStop(1, 'rgba(196,240,61,0)');
  ctx.beginPath();
  pts.forEach((v, i) => {
    const px = chartX + (i / (pts.length - 1)) * chartW;
    const py = chartY + chartH - (v / 85) * chartH;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.lineTo(chartX + chartW, chartY + chartH);
  ctx.lineTo(chartX, chartY + chartH);
  ctx.closePath();
  ctx.fillStyle = areaGrad;
  ctx.fill();

  ctx.strokeStyle = '#3B9E6B';
  ctx.lineWidth = 3;
  ctx.beginPath();
  pts.forEach((v, i) => {
    const px = chartX + (i / (pts.length - 1)) * chartW;
    const py = chartY + chartH - (v / 85) * chartH;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.stroke();

  ctx.fillStyle = '#16151D';
  ctx.fillRect(816, 240, 416, 232);
  ctx.fillStyle = '#F3F1ED';
  ctx.font = '600 20px Manrope, system-ui, sans-serif';
  ctx.fillText('Team size', 840, 260);

  const bars = [
    { label: 'Sales', val: 3, max: Math.max(6, stats.high + 2), color: '#E05B4E' },
    { label: 'Marketing', val: 3, max: Math.max(6, stats.high + 2), color: '#E5A24C' },
    { label: 'Growth', val: 3, max: Math.max(6, stats.high + 2), color: '#A38EC0' },
  ];
  bars.forEach((b, i) => {
    const by = 310 + i * 48;
    ctx.fillStyle = '#B8B2C2';
    ctx.font = '500 16px "DM Sans", sans-serif';
    ctx.fillText(b.label, 840, by);
    ctx.fillStyle = '#25222E';
    ctx.fillRect(928, by + 4, 240, 14);
    ctx.fillStyle = b.color;
    const w = Math.max(8, Math.round((b.val / b.max) * 240));
    ctx.fillRect(928, by + 4, w, 14);
    ctx.fillStyle = '#F3F1ED';
    ctx.font = '600 16px "IBM Plex Mono", monospace';
    ctx.fillText(String(b.val), 1184, by);
  });
}


