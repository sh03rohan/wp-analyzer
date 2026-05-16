/* Cyberpunk Canvas Chart Engine */
const CyberCharts = {
  colors: ['#00f0ff','#ff2d95','#a855f7','#ffd700','#39ff14','#ff6b35','#4d7cff','#e879f9',
           '#22d3ee','#f472b6','#fb923c','#34d399','#6366f1','#facc15'],

  _ctx(id) {
    const c = document.getElementById(id);
    if (!c) return null;
    c.width = c.parentElement.offsetWidth;
    c.height = parseInt(c.getAttribute('height')) || 300;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, c.width, c.height);
    return { ctx, w: c.width, h: c.height };
  },

  line(id, data) {
    const r = this._ctx(id); if (!r || !data.labels?.length) return;
    const { ctx, w, h } = r;
    const pad = { t: 30, r: 20, b: 40, l: 45 };
    const cw = w - pad.l - pad.r, ch = h - pad.t - pad.b;
    let allVals = data.datasets.flatMap(d => d.data);
    let max = Math.max(...allVals, 1), min = Math.min(...allVals, 0);
    let range = max - min || 1;
    max += range * 0.1; min -= range * 0.05;
    range = max - min;

    // Grid
    ctx.strokeStyle = 'rgba(0,240,255,.06)'; ctx.lineWidth = 1;
    for (let i = 0; i <= 5; i++) {
      const y = pad.t + (i / 5) * ch;
      ctx.beginPath(); ctx.moveTo(pad.l, y); ctx.lineTo(w - pad.r, y); ctx.stroke();
      ctx.fillStyle = '#606080'; ctx.font = '10px "Share Tech Mono"';
      ctx.textAlign = 'right';
      ctx.fillText(Math.round(max - (i / 5) * range), pad.l - 6, y + 3);
    }

    // X labels
    ctx.fillStyle = '#606080'; ctx.font = '10px "Share Tech Mono"'; ctx.textAlign = 'center';
    const step = Math.max(1, Math.floor(data.labels.length / 7));
    data.labels.forEach((l, i) => {
      if (i % step === 0 || i === data.labels.length - 1) {
        const x = pad.l + (i / Math.max(data.labels.length - 1, 1)) * cw;
        ctx.fillText(l, x, h - pad.b + 18);
      }
    });

    // Lines
    data.datasets.forEach((ds, di) => {
      const col = ds.color || this.colors[di];
      ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.lineJoin = 'round';
      ctx.shadowColor = col; ctx.shadowBlur = 8;
      ctx.beginPath();
      ds.data.forEach((v, i) => {
        const x = pad.l + (i / Math.max(ds.data.length - 1, 1)) * cw;
        const y = pad.t + ((max - v) / range) * ch;
        i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      });
      ctx.stroke();
      ctx.shadowBlur = 0;

      // Area fill
      const lastX = pad.l + cw;
      ctx.lineTo(lastX, pad.t + ch); ctx.lineTo(pad.l, pad.t + ch); ctx.closePath();
      const grad = ctx.createLinearGradient(0, pad.t, 0, pad.t + ch);
      grad.addColorStop(0, col + '20'); grad.addColorStop(1, col + '02');
      ctx.fillStyle = grad; ctx.fill();

      // Dots
      ds.data.forEach((v, i) => {
        const x = pad.l + (i / Math.max(ds.data.length - 1, 1)) * cw;
        const y = pad.t + ((max - v) / range) * ch;
        ctx.beginPath(); ctx.arc(x, y, 3, 0, Math.PI * 2);
        ctx.fillStyle = col; ctx.fill();
        ctx.shadowColor = col; ctx.shadowBlur = 6;
        ctx.fill(); ctx.shadowBlur = 0;
      });
    });

    // Legend
    let lx = pad.l;
    ctx.font = '10px "Share Tech Mono"'; ctx.textAlign = 'left';
    data.datasets.forEach((ds, di) => {
      const col = ds.color || this.colors[di];
      ctx.fillStyle = col;
      ctx.fillRect(lx, 8, 14, 3);
      ctx.fillStyle = '#a0a0b8';
      ctx.fillText(ds.label, lx + 18, 13);
      lx += ctx.measureText(ds.label).width + 32;
    });
  },

  bar(id, data) {
    const r = this._ctx(id); if (!r || !data.length) return;
    const { ctx, w, h } = r;
    const pad = { t: 20, r: 20, b: 50, l: 45 };
    const cw = w - pad.l - pad.r, ch = h - pad.t - pad.b;
    const max = Math.max(...data.map(d => d.value), 1) * 1.1;
    const bw = Math.min(40, (cw / data.length) * 0.6);
    const gap = cw / data.length;

    data.forEach((d, i) => {
      const x = pad.l + i * gap + (gap - bw) / 2;
      const bh = (d.value / max) * ch;
      const y = pad.t + ch - bh;
      const col = d.color || this.colors[i % this.colors.length];

      const grad = ctx.createLinearGradient(x, y, x, pad.t + ch);
      grad.addColorStop(0, col); grad.addColorStop(1, col + '40');
      ctx.fillStyle = grad;
      ctx.shadowColor = col; ctx.shadowBlur = 10;
      ctx.fillRect(x, y, bw, bh);
      ctx.shadowBlur = 0;

      // Value
      ctx.fillStyle = col; ctx.font = 'bold 10px "Share Tech Mono"'; ctx.textAlign = 'center';
      ctx.fillText(d.value, x + bw / 2, y - 6);
      // Label
      ctx.fillStyle = '#606080'; ctx.font = '9px "Share Tech Mono"';
      ctx.save(); ctx.translate(x + bw / 2, h - pad.b + 10);
      ctx.rotate(-0.4); ctx.fillText(d.name || '', 0, 0); ctx.restore();
    });
  },

  hbar(id, data) {
    const r = this._ctx(id); if (!r || !data.length) return;
    const { ctx, w, h } = r;
    const pad = { t: 10, r: 60, b: 10, l: 90 };
    const cw = w - pad.l - pad.r;
    const bh = Math.min(24, (h - pad.t - pad.b) / data.length - 4);
    const max = Math.max(...data.map(d => d.value), 1) * 1.1;

    data.forEach((d, i) => {
      const y = pad.t + i * (bh + 6);
      const bw = (d.value / max) * cw;
      const col = d.color || this.colors[i % this.colors.length];

      ctx.fillStyle = '#606080'; ctx.font = '10px "Share Tech Mono"'; ctx.textAlign = 'right';
      ctx.fillText(d.name, pad.l - 8, y + bh / 2 + 3);

      const grad = ctx.createLinearGradient(pad.l, y, pad.l + bw, y);
      grad.addColorStop(0, col + '80'); grad.addColorStop(1, col);
      ctx.fillStyle = grad;
      ctx.shadowColor = col; ctx.shadowBlur = 6;
      ctx.fillRect(pad.l, y, bw, bh);
      ctx.shadowBlur = 0;

      ctx.fillStyle = '#a0a0b8'; ctx.font = '10px "Share Tech Mono"'; ctx.textAlign = 'left';
      ctx.fillText(d.label || d.value, pad.l + bw + 8, y + bh / 2 + 3);
    });
  },

  donut(id, data) {
    const r = this._ctx(id); if (!r || !data.length) return;
    const { ctx, w, h } = r;
    const cx = Math.min(w * 0.35, h * 0.45);
    const cy = h / 2;
    const outerR = Math.min(cx, cy) - 20;
    const innerR = outerR * 0.6;
    const total = data.reduce((s, d) => s + d.value, 0);

    let angle = -Math.PI / 2;
    data.forEach((d, i) => {
      const sliceAngle = (d.value / total) * Math.PI * 2;
      const col = d.color || this.colors[i % this.colors.length];
      ctx.beginPath(); ctx.moveTo(cx + Math.cos(angle) * innerR, cy + Math.sin(angle) * innerR);
      ctx.arc(cx, cy, outerR, angle, angle + sliceAngle);
      ctx.arc(cx, cy, innerR, angle + sliceAngle, angle, true);
      ctx.closePath();
      ctx.fillStyle = col; ctx.shadowColor = col; ctx.shadowBlur = 8;
      ctx.fill(); ctx.shadowBlur = 0;
      angle += sliceAngle;
    });

    // Center text
    ctx.fillStyle = '#00f0ff'; ctx.font = 'bold 22px "Orbitron"'; ctx.textAlign = 'center';
    ctx.fillText(total, cx, cy + 4);
    ctx.fillStyle = '#606080'; ctx.font = '10px "Share Tech Mono"';
    ctx.fillText('TOTAL SCORE', cx, cy + 18);

    // Legend
    const lx = w * 0.6;
    data.slice(0, 8).forEach((d, i) => {
      const ly = 24 + i * 22;
      const col = d.color || this.colors[i % this.colors.length];
      ctx.fillStyle = col; ctx.fillRect(lx, ly, 10, 10);
      ctx.fillStyle = '#a0a0b8'; ctx.font = '11px "Rajdhani"'; ctx.textAlign = 'left';
      ctx.fillText(d.name, lx + 16, ly + 9);
      ctx.fillStyle = '#606080'; ctx.font = '10px "Share Tech Mono"';
      ctx.fillText(d.value, w - 30, ly + 9);
    });
  },

  radar(id, datasets, labels) {
    const r = this._ctx(id); if (!r || !labels?.length) return;
    const { ctx, w, h } = r;
    const cx = w / 2, cy = h / 2;
    const radius = Math.min(cx, cy) - 40;
    const n = labels.length;
    const angleStep = (Math.PI * 2) / n;

    // Grid rings
    for (let ring = 1; ring <= 5; ring++) {
      const rr = (ring / 5) * radius;
      ctx.beginPath();
      for (let i = 0; i <= n; i++) {
        const a = -Math.PI / 2 + i * angleStep;
        const x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr;
        i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      }
      ctx.strokeStyle = 'rgba(0,240,255,.08)'; ctx.lineWidth = 1; ctx.stroke();
    }

    // Axis lines + labels
    labels.forEach((l, i) => {
      const a = -Math.PI / 2 + i * angleStep;
      const x = cx + Math.cos(a) * radius, y = cy + Math.sin(a) * radius;
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(x, y);
      ctx.strokeStyle = 'rgba(0,240,255,.06)'; ctx.stroke();
      ctx.fillStyle = '#606080'; ctx.font = '9px "Share Tech Mono"'; ctx.textAlign = 'center';
      const lx = cx + Math.cos(a) * (radius + 16), ly = cy + Math.sin(a) * (radius + 16);
      ctx.fillText(l, lx, ly + 3);
    });

    // Data
    datasets.forEach((ds, di) => {
      const col = ds.color || this.colors[di];
      ctx.beginPath();
      ds.data.forEach((v, i) => {
        const a = -Math.PI / 2 + i * angleStep;
        const r2 = (v / 100) * radius;
        const x = cx + Math.cos(a) * r2, y = cy + Math.sin(a) * r2;
        i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      });
      ctx.closePath();
      ctx.strokeStyle = col; ctx.lineWidth = 2;
      ctx.shadowColor = col; ctx.shadowBlur = 8;
      ctx.stroke(); ctx.shadowBlur = 0;
      ctx.fillStyle = col + '15'; ctx.fill();
    });
  }
};
