// ===== CANVAS CHART ENGINE =====
const Charts = {
  _anim: {},

  // Utility: draw rounded rect
  roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  },

  // Setup canvas for high DPI
  setup(canvas, w, h) {
    const dpr = window.devicePixelRatio || 1;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    canvas.style.width = w + 'px';
    canvas.style.height = h + 'px';
    const ctx = canvas.getContext('2d');
    ctx.scale(dpr, dpr);
    return ctx;
  },

  // LINE CHART
  line(canvasId, data, options = {}) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;
    const parent = canvas.parentElement;
    const w = parent.offsetWidth;
    const h = options.height || 280;
    const ctx = this.setup(canvas, w, h);
    const pad = { top: 30, right: 20, bottom: 40, left: 50 };
    const cw = w - pad.left - pad.right;
    const ch = h - pad.top - pad.bottom;

    const allVals = data.datasets.flatMap(d => d.data);
    const maxVal = Math.max(...allVals) * 1.1;
    const minVal = 0;

    // Animation
    const id = canvasId;
    if (this._anim[id]) cancelAnimationFrame(this._anim[id]);
    let progress = 0;
    const animate = () => {
      progress = Math.min(progress + 0.03, 1);
      const ease = 1 - Math.pow(1 - progress, 3);
      ctx.clearRect(0, 0, w, h);

      // Grid
      ctx.strokeStyle = 'rgba(255,255,255,0.06)';
      ctx.lineWidth = 1;
      for (let i = 0; i <= 5; i++) {
        const y = pad.top + (ch / 5) * i;
        ctx.beginPath(); ctx.moveTo(pad.left, y); ctx.lineTo(w - pad.right, y); ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.3)';
        ctx.font = '11px Inter';
        ctx.textAlign = 'right';
        ctx.fillText(Math.round(maxVal - (maxVal / 5) * i), pad.left - 8, y + 4);
      }

      // Labels
      ctx.fillStyle = 'rgba(255,255,255,0.3)';
      ctx.font = '11px Inter';
      ctx.textAlign = 'center';
      data.labels.forEach((l, i) => {
        const x = pad.left + (cw / (data.labels.length - 1)) * i;
        ctx.fillText(l, x, h - pad.bottom + 20);
      });

      // Lines
      data.datasets.forEach((ds) => {
        ctx.beginPath();
        ctx.strokeStyle = ds.color;
        ctx.lineWidth = 2.5;
        ctx.lineJoin = 'round';
        const pts = [];
        ds.data.forEach((v, i) => {
          const x = pad.left + (cw / (ds.data.length - 1)) * i;
          const animV = v * ease;
          const y = pad.top + ch - (animV / maxVal) * ch;
          pts.push({ x, y });
          if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        });
        ctx.stroke();

        // Gradient fill
        const grad = ctx.createLinearGradient(0, pad.top, 0, h - pad.bottom);
        grad.addColorStop(0, ds.color + '20');
        grad.addColorStop(1, ds.color + '00');
        ctx.lineTo(pts[pts.length - 1].x, h - pad.bottom);
        ctx.lineTo(pts[0].x, h - pad.bottom);
        ctx.closePath();
        ctx.fillStyle = grad;
        ctx.fill();

        // Dots
        if (progress > 0.8) {
          pts.forEach(p => {
            ctx.beginPath();
            ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
            ctx.fillStyle = ds.color;
            ctx.fill();
            ctx.beginPath();
            ctx.arc(p.x, p.y, 5, 0, Math.PI * 2);
            ctx.strokeStyle = ds.color + '40';
            ctx.lineWidth = 2;
            ctx.stroke();
          });
        }
      });

      // Legend
      ctx.font = '11px Inter';
      let lx = pad.left;
      data.datasets.forEach(ds => {
        ctx.fillStyle = ds.color;
        ctx.fillRect(lx, 8, 12, 3);
        ctx.fillStyle = 'rgba(255,255,255,0.5)';
        ctx.textAlign = 'left';
        ctx.fillText(ds.label, lx + 16, 13);
        lx += ctx.measureText(ds.label).width + 32;
      });

      if (progress < 1) this._anim[id] = requestAnimationFrame(animate);
    };
    animate();
  },

  // DONUT CHART
  donut(canvasId, data, options = {}) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;
    const parent = canvas.parentElement;
    const w = parent.offsetWidth;
    const h = options.height || 280;
    const ctx = this.setup(canvas, w, h);

    const total = data.reduce((s, d) => s + d.value, 0);
    const cx = w * 0.35, cy = h / 2;
    const r = Math.min(cx, cy) - 20;
    const innerR = r * 0.6;

    const id = canvasId + '_donut';
    if (this._anim[id]) cancelAnimationFrame(this._anim[id]);
    let progress = 0;
    const animate = () => {
      progress = Math.min(progress + 0.025, 1);
      const ease = 1 - Math.pow(1 - progress, 3);
      ctx.clearRect(0, 0, w, h);

      let angle = -Math.PI / 2;
      data.forEach((d) => {
        const slice = (d.value / total) * Math.PI * 2 * ease;
        ctx.beginPath();
        ctx.arc(cx, cy, r, angle, angle + slice);
        ctx.arc(cx, cy, innerR, angle + slice, angle, true);
        ctx.closePath();
        ctx.fillStyle = d.color;
        ctx.fill();
        angle += slice;
      });

      // Center text
      ctx.fillStyle = '#fff';
      ctx.font = '700 20px Inter';
      ctx.textAlign = 'center';
      ctx.fillText(total + '%', cx, cy + 2);
      ctx.font = '11px Inter';
      ctx.fillStyle = 'rgba(255,255,255,0.4)';
      ctx.fillText('Market Share', cx, cy + 18);

      // Legend
      const lx = w * 0.65;
      let ly = 20;
      ctx.textAlign = 'left';
      data.slice(0, 7).forEach(d => {
        ctx.fillStyle = d.color;
        this.roundRect(ctx, lx, ly, 10, 10, 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.6)';
        ctx.font = '11px Inter';
        ctx.fillText(d.name, lx + 16, ly + 9);
        ctx.fillStyle = 'rgba(255,255,255,0.3)';
        ctx.fillText(d.value + '%', lx + 100, ly + 9);
        ly += 22;
      });

      if (progress < 1) this._anim[id] = requestAnimationFrame(animate);
    };
    animate();
  },

  // BAR CHART
  bar(canvasId, data, options = {}) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;
    const parent = canvas.parentElement;
    const w = parent.offsetWidth;
    const h = options.height || 280;
    const ctx = this.setup(canvas, w, h);
    const pad = { top: 20, right: 20, bottom: 40, left: 50 };
    const cw = w - pad.left - pad.right;
    const ch = h - pad.top - pad.bottom;

    const maxVal = Math.max(...data.map(d => d.value)) * 1.15;
    const barW = Math.min(32, (cw / data.length) * 0.6);
    const gap = cw / data.length;

    const id = canvasId + '_bar';
    if (this._anim[id]) cancelAnimationFrame(this._anim[id]);
    let progress = 0;
    const animate = () => {
      progress = Math.min(progress + 0.03, 1);
      const ease = 1 - Math.pow(1 - progress, 3);
      ctx.clearRect(0, 0, w, h);

      // Grid
      for (let i = 0; i <= 4; i++) {
        const y = pad.top + (ch / 4) * i;
        ctx.strokeStyle = 'rgba(255,255,255,0.06)';
        ctx.beginPath(); ctx.moveTo(pad.left, y); ctx.lineTo(w - pad.right, y); ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.3)';
        ctx.font = '11px Inter';
        ctx.textAlign = 'right';
        ctx.fillText(Math.round(maxVal - (maxVal / 4) * i), pad.left - 8, y + 4);
      }

      data.forEach((d, i) => {
        const x = pad.left + gap * i + (gap - barW) / 2;
        const barH = (d.value / maxVal) * ch * ease;
        const y = pad.top + ch - barH;

        const grad = ctx.createLinearGradient(0, y, 0, pad.top + ch);
        grad.addColorStop(0, d.color);
        grad.addColorStop(1, d.color + '40');

        this.roundRect(ctx, x, y, barW, barH, 4);
        ctx.fillStyle = grad;
        ctx.fill();

        ctx.fillStyle = 'rgba(255,255,255,0.3)';
        ctx.font = '10px Inter';
        ctx.textAlign = 'center';
        const label = d.name.length > 8 ? d.name.substring(0, 7) + '..' : d.name;
        ctx.fillText(label, x + barW / 2, h - pad.bottom + 16);
      });

      if (progress < 1) this._anim[id] = requestAnimationFrame(animate);
    };
    animate();
  },

  // RADAR CHART
  radar(canvasId, datasets, labels, options = {}) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;
    const parent = canvas.parentElement;
    const w = parent.offsetWidth;
    const h = options.height || 320;
    const ctx = this.setup(canvas, w, h);
    const cx = w / 2, cy = h / 2;
    const r = Math.min(cx, cy) - 40;
    const n = labels.length;

    const id = canvasId + '_radar';
    if (this._anim[id]) cancelAnimationFrame(this._anim[id]);
    let progress = 0;
    const animate = () => {
      progress = Math.min(progress + 0.025, 1);
      const ease = 1 - Math.pow(1 - progress, 3);
      ctx.clearRect(0, 0, w, h);

      // Grid rings
      for (let ring = 1; ring <= 5; ring++) {
        const rr = (r / 5) * ring;
        ctx.beginPath();
        for (let i = 0; i <= n; i++) {
          const angle = (Math.PI * 2 / n) * i - Math.PI / 2;
          const x = cx + Math.cos(angle) * rr;
          const y = cy + Math.sin(angle) * rr;
          if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = 'rgba(255,255,255,0.08)';
        ctx.lineWidth = 1;
        ctx.stroke();
      }

      // Labels
      ctx.fillStyle = 'rgba(255,255,255,0.4)';
      ctx.font = '11px Inter';
      ctx.textAlign = 'center';
      labels.forEach((l, i) => {
        const angle = (Math.PI * 2 / n) * i - Math.PI / 2;
        const x = cx + Math.cos(angle) * (r + 20);
        const y = cy + Math.sin(angle) * (r + 20);
        ctx.fillText(l, x, y + 4);
      });

      // Data
      datasets.forEach(ds => {
        ctx.beginPath();
        ds.data.forEach((v, i) => {
          const angle = (Math.PI * 2 / n) * i - Math.PI / 2;
          const val = (v / 100) * r * ease;
          const x = cx + Math.cos(angle) * val;
          const y = cy + Math.sin(angle) * val;
          if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        });
        ctx.closePath();
        ctx.fillStyle = ds.color + '20';
        ctx.fill();
        ctx.strokeStyle = ds.color;
        ctx.lineWidth = 2;
        ctx.stroke();
      });

      // Legend
      let lx = 10, ly = h - 16;
      ctx.font = '11px Inter';
      datasets.forEach(ds => {
        ctx.fillStyle = ds.color;
        ctx.fillRect(lx, ly - 8, 10, 3);
        ctx.fillStyle = 'rgba(255,255,255,0.5)';
        ctx.fillText(ds.label, lx + 14, ly - 3);
        lx += ctx.measureText(ds.label).width + 28;
      });

      if (progress < 1) this._anim[id] = requestAnimationFrame(animate);
    };
    animate();
  },

  // HORIZONTAL BAR (for pricing)
  hbar(canvasId, data, options = {}) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;
    const parent = canvas.parentElement;
    const w = parent.offsetWidth;
    const h = options.height || 320;
    const ctx = this.setup(canvas, w, h);
    const pad = { top: 10, right: 30, bottom: 10, left: 110 };
    const cw = w - pad.left - pad.right;
    const ch = h - pad.top - pad.bottom;

    const maxVal = Math.max(...data.map(d => d.value)) * 1.1;
    const barH = Math.min(28, (ch / data.length) * 0.65);
    const gap = ch / data.length;

    const id = canvasId + '_hbar';
    if (this._anim[id]) cancelAnimationFrame(this._anim[id]);
    let progress = 0;
    const animate = () => {
      progress = Math.min(progress + 0.03, 1);
      const ease = 1 - Math.pow(1 - progress, 3);
      ctx.clearRect(0, 0, w, h);

      data.forEach((d, i) => {
        const y = pad.top + gap * i + (gap - barH) / 2;
        const barW = (d.value / maxVal) * cw * ease;

        const grad = ctx.createLinearGradient(pad.left, 0, pad.left + barW, 0);
        grad.addColorStop(0, d.color);
        grad.addColorStop(1, d.color + '60');
        this.roundRect(ctx, pad.left, y, barW, barH, 4);
        ctx.fillStyle = grad;
        ctx.fill();

        ctx.fillStyle = 'rgba(255,255,255,0.6)';
        ctx.font = '12px Inter';
        ctx.textAlign = 'right';
        ctx.fillText(d.name, pad.left - 10, y + barH / 2 + 4);

        ctx.fillStyle = '#fff';
        ctx.font = '600 11px Inter';
        ctx.textAlign = 'left';
        ctx.fillText(d.label || ('$' + d.value), pad.left + barW + 8, y + barH / 2 + 4);
      });

      if (progress < 1) this._anim[id] = requestAnimationFrame(animate);
    };
    animate();
  },

  // AREA CHART (for forecast)
  area(canvasId, data, options = {}) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;
    const parent = canvas.parentElement;
    const w = parent.offsetWidth;
    const h = options.height || 280;
    const ctx = this.setup(canvas, w, h);
    const pad = { top: 30, right: 20, bottom: 40, left: 50 };
    const cw = w - pad.left - pad.right;
    const ch = h - pad.top - pad.bottom;

    const allVals = [...data.optimistic, ...data.conservative].filter(v => v !== null);
    const maxVal = Math.max(...allVals) * 1.15;

    const id = canvasId + '_area';
    if (this._anim[id]) cancelAnimationFrame(this._anim[id]);
    let progress = 0;
    const animate = () => {
      progress = Math.min(progress + 0.025, 1);
      const ease = 1 - Math.pow(1 - progress, 3);
      ctx.clearRect(0, 0, w, h);

      // Grid
      for (let i = 0; i <= 4; i++) {
        const y = pad.top + (ch / 4) * i;
        ctx.strokeStyle = 'rgba(255,255,255,0.06)';
        ctx.beginPath(); ctx.moveTo(pad.left, y); ctx.lineTo(w - pad.right, y); ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.3)';
        ctx.font = '11px Inter';
        ctx.textAlign = 'right';
        ctx.fillText('$' + Math.round(maxVal - (maxVal / 4) * i) + 'K', pad.left - 8, y + 4);
      }

      // Labels
      ctx.textAlign = 'center';
      data.labels.forEach((l, i) => {
        const x = pad.left + (cw / (data.labels.length - 1)) * i;
        ctx.fillText(l, x, h - pad.bottom + 20);
      });

      // Confidence band
      const drawLine = (vals, color, dashed) => {
        ctx.beginPath();
        ctx.strokeStyle = color;
        ctx.lineWidth = dashed ? 1.5 : 2.5;
        if (dashed) ctx.setLineDash([5, 5]); else ctx.setLineDash([]);
        vals.forEach((v, i) => {
          if (v === null) return;
          const x = pad.left + (cw / (vals.length - 1)) * i;
          const y = pad.top + ch - ((v * ease) / maxVal) * ch;
          if (i === 0 || vals[i - 1] === null) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
        ctx.stroke();
        ctx.setLineDash([]);
      };

      drawLine(data.optimistic, '#34d399', true);
      drawLine(data.conservative, '#fbbf24', true);
      drawLine(data.predicted, '#818cf8', false);

      // Actual dots
      data.actual.forEach((v, i) => {
        if (v === null) return;
        const x = pad.left + (cw / (data.actual.length - 1)) * i;
        const y = pad.top + ch - ((v * ease) / maxVal) * ch;
        ctx.beginPath();
        ctx.arc(x, y, 5, 0, Math.PI * 2);
        ctx.fillStyle = '#818cf8';
        ctx.fill();
        ctx.beginPath();
        ctx.arc(x, y, 8, 0, Math.PI * 2);
        ctx.strokeStyle = '#818cf840';
        ctx.lineWidth = 2;
        ctx.stroke();
      });

      // Legend
      const legends = [
        { label: 'Predicted', color: '#818cf8', dash: false },
        { label: 'Optimistic', color: '#34d399', dash: true },
        { label: 'Conservative', color: '#fbbf24', dash: true }
      ];
      let lx = pad.left;
      legends.forEach(l => {
        ctx.strokeStyle = l.color;
        ctx.lineWidth = 2;
        if (l.dash) ctx.setLineDash([4, 4]); else ctx.setLineDash([]);
        ctx.beginPath(); ctx.moveTo(lx, 12); ctx.lineTo(lx + 16, 12); ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = 'rgba(255,255,255,0.5)';
        ctx.font = '11px Inter';
        ctx.textAlign = 'left';
        ctx.fillText(l.label, lx + 20, 16);
        lx += ctx.measureText(l.label).width + 36;
      });

      if (progress < 1) this._anim[id] = requestAnimationFrame(animate);
    };
    animate();
  }
};
