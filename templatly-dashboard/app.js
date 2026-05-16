// ===== TEMPLATLY DASHBOARD APP (LIVE DATA) =====
let LIVE = {}; // Stores all live data

const pages = { dashboard:'Dashboard', trends:'Market Trends', competitors:'Competitors', recommendations:'AI Recommendations', reports:'Reports' };
const subtitles = { dashboard:'Overview & AI Insights', trends:'Category Growth & Analytics', competitors:'Niche Competition Analysis', recommendations:'AI-Powered Template Ideas', reports:'Weekly Intelligence Reports' };

function navigateTo(page) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.nav-item[data-page]').forEach(n => n.classList.remove('active'));
  const el = document.getElementById('page-' + page);
  const nav = document.querySelector(`[data-page="${page}"]`);
  if (el) { el.classList.add('active'); el.classList.add('animate-in'); }
  if (nav) nav.classList.add('active');
  document.getElementById('page-title').textContent = pages[page] || 'Dashboard';
  document.getElementById('page-subtitle').textContent = subtitles[page] || '';
  setTimeout(() => renderPageCharts(page), 100);
}
document.querySelectorAll('.nav-item[data-page]').forEach(item => {
  item.addEventListener('click', e => {
    e.preventDefault();
    navigateTo(item.dataset.page);
    if (window.innerWidth <= 1024) {
      document.getElementById('sidebar').classList.remove('open');
      document.getElementById('sidebar-backdrop').classList.remove('active');
    }
  });
});
function toggleSidebar() {
  const sidebar = document.getElementById('sidebar');
  const backdrop = document.getElementById('sidebar-backdrop');
  if (window.innerWidth <= 1024) {
    sidebar.classList.toggle('open');
    backdrop.classList.toggle('active', sidebar.classList.contains('open'));
  } else {
    sidebar.classList.toggle('collapsed');
  }
}

// ---- CHART SWITCHERS ----
function switchDemandChart(range) {
  document.querySelectorAll('[data-chart="demand"]').forEach(b => b.classList.remove('active'));
  event.target.classList.add('active');
  if (!LIVE.nicheData) return;
  const niches = Object.values(LIVE.nicheData);
  const snapshots = getSnapshots();
  if (range === '1y') {
    // Show all available snapshots (up to 30)
    const allSnaps = snapshots.length > 1 ? snapshots : snapshots;
    const topNiches = niches.sort((a,b) => b.demandScore - a.demandScore).slice(0, 4);
    const labels = allSnaps.length > 1
      ? allSnaps.map(s => new Date(s.timestamp).toLocaleDateString('en', { month:'short', day:'numeric' }))
      : ['Current'];
    const datasets = topNiches.map(n => ({
      label: n.label,
      data: allSnaps.length > 1
        ? allSnaps.map(s => s.niches?.[n.key]?.demandScore || 0)
        : [n.demandScore],
      color: NICHE_COLORS[n.key] || '#818cf8'
    }));
    renderDemandChart('chart-demand', { labels, datasets });
  } else {
    renderDemandChart('chart-demand', LIVE.demandChart);
  }
}

function switchCategoryChart(type) {
  if (!LIVE.categoryData) return;
  if (type === 'bar') {
    Charts.bar('chart-categories', LIVE.categoryData);
  } else {
    Charts.donut('chart-categories', LIVE.categoryData);
  }
}

// Render demand chart with fallback to bar for single data points
function renderDemandChart(canvasId, chartData) {
  if (!chartData) return;
  if (chartData.labels.length <= 1) {
    // Single point: use bar chart instead of line
    const barData = chartData.datasets.map(ds => ({
      name: ds.label,
      value: ds.data[0] || 0,
      color: ds.color
    }));
    Charts.bar(canvasId, barData);
  } else {
    Charts.line(canvasId, chartData);
  }
}

// ---- RENDERING FUNCTIONS ----
function renderStats(id, stats) {
  const c = document.getElementById(id); if (!c) return;
  c.innerHTML = stats.map(s => `<div class="stat-card"><div class="stat-icon" style="background:${s.color}15;color:${s.color}">${s.icon}</div><div class="stat-label">${s.label}</div><div class="stat-value">${s.value}</div><div class="stat-change ${s.up?'up':'down'}">${s.up?'↑':'↓'} ${s.change}</div></div>`).join('');
}
function renderOpportunities() {
  const c = document.getElementById('opportunity-list'); if (!c || !LIVE.opportunities) return;
  c.innerHTML = LIVE.opportunities.map((o,i) => `<div class="opp-item"><div class="opp-rank" style="background:${o.color}20;color:${o.color}">${i+1}</div><div class="opp-info"><div class="opp-name">${o.name}</div><div class="opp-meta">${o.competition} competition · Avg $${o.avgPrice}</div></div><div class="opp-score" style="background:${o.color}15;color:${o.color}">${o.score}</div></div>`).join('');
}
function renderTrending() {
  const c = document.getElementById('trending-list'); if (!c || !LIVE.trending) return;
  const colors = ['var(--primary)','var(--green)','var(--yellow)','var(--cyan)','#a78bfa','#f472b6','#fb923c','#34d399'];
  c.innerHTML = LIVE.trending.map((t,i) => `<div class="trend-item"><div class="trend-rank" style="background:${colors[i%8]}20;color:${colors[i%8]}">${i+1}</div><div class="trend-info"><div class="trend-name">${t.name}</div><div class="trend-meta">${t.marketplace} · $${t.price} · ⭐${t.rating}</div></div><span class="badge badge-green">${t.trend}</span></div>`).join('');
}
function renderInsights() {
  const c = document.getElementById('insights-grid'); if (!c || !LIVE.insights) return;
  c.innerHTML = LIVE.insights.map(ins => `<div class="insight-card"><div class="insight-icon">${ins.icon}</div><div class="insight-text">${ins.text}</div><span class="insight-tag" style="background:${ins.tagColor};color:${ins.tagText}">${ins.tag}</span></div>`).join('');
}
let bannerIdx = 0;
function refreshInsight() {
  if (!LIVE.bannerInsights) return;
  bannerIdx = (bannerIdx + 1) % LIVE.bannerInsights.length;
  const el = document.getElementById('ai-banner-text');
  el.style.opacity = 0;
  setTimeout(() => { el.textContent = LIVE.bannerInsights[bannerIdx]; el.style.opacity = 1; }, 300);
}
function renderTrendTable(data) {
  const tbody = document.getElementById('trend-tbody'); if (!tbody) return;
  const rows = data || LIVE.trendTable || [];
  tbody.innerHTML = rows.map(r => {
    const compColor = (r.comp==='Low'||r.comp==='Very Low')?'badge-green':(r.comp==='High'||r.comp==='Very High')?'badge-red':'badge-yellow';
    const oppColor = r.opp.includes('High')?'color:var(--green)':r.opp.includes('Good')?'color:var(--primary)':r.opp.includes('Low')?'color:var(--red)':'color:var(--text3)';
    return `<tr><td><strong>${r.cat}</strong></td><td><div style="display:flex;align-items:center;gap:6px"><div style="width:60px;height:5px;border-radius:3px;background:var(--bg4);overflow:hidden"><div style="height:100%;width:${r.demand}%;background:var(--gradient1);border-radius:3px"></div></div>${r.demand}</td><td style="color:${r.growth.startsWith('+')?'var(--green)':r.growth.startsWith('-')?'var(--red)':'var(--text3)'};font-weight:600">${r.growth}</td><td><span class="badge ${compColor}">${r.comp}</span></td><td>${r.trend==='up'?'📈':r.trend==='down'?'📉':r.trend==='new'?'🆕':'➡️'}</td><td style="${oppColor};font-weight:600">${r.opp}</td></tr>`;
  }).join('');
}
function filterTrendTable(q) {
  if (!LIVE.trendTable) return;
  renderTrendTable(LIVE.trendTable.filter(r => r.cat.toLowerCase().includes(q.toLowerCase())));
}
function renderTrendTags() {
  const c = document.getElementById('trend-category-tags'); if (!c) return;
  c.innerHTML = ['All',...(LIVE.trendTable||[]).slice(0,5).map(t=>t.cat)].map((cat,i) => `<span class="tag-filter ${i===0?'active':''}" onclick="selectTrendTag(this,'${cat}')">${cat}</span>`).join('');
}
function selectTrendTag(el,cat) {
  document.querySelectorAll('#trend-category-tags .tag-filter').forEach(t=>t.classList.remove('active'));
  el.classList.add('active');
  if (!LIVE.nicheData || !LIVE.demandChart) return;
  if (cat === 'All') { renderDemandChart('chart-growth', LIVE.demandChart); renderTrendTable(); return; }
  // Filter chart to show only selected niche
  const n = Object.values(LIVE.nicheData).find(n=>n.label===cat);
  if (n) {
    const filtered = { labels: LIVE.demandChart.labels, datasets: LIVE.demandChart.datasets.filter(ds=>ds.label===cat) };
    if (filtered.datasets.length) renderDemandChart('chart-growth', filtered);
  }
  renderTrendTable(LIVE.trendTable.filter(r=>r.cat===cat));
}
function renderCompetitorCards() {
  const c = document.getElementById('competitor-cards'); if (!c || !LIVE.nicheData) return;
  const niches = Object.values(LIVE.nicheData).sort((a,b)=>b.totalResults-a.totalResults).slice(0,6);
  c.innerHTML = niches.map(n => {
    const col = NICHE_COLORS[n.key]||'#818cf8';
    const topLinks = n.topItems.slice(0,3).map(t => {
      const name = t.name.length>25?t.name.substring(0,22)+'...':t.name;
      return t.url ? `<a href="${t.url}" target="_blank" class="comp-tag" style="text-decoration:none;cursor:pointer">${name}</a>` : `<span class="comp-tag">${name}</span>`;
    });
    return `<div class="comp-card"><div class="comp-card-header"><div class="comp-logo" style="background:${col}20;color:${col}">${n.label.substring(0,2)}</div><div><div class="comp-name">${n.label}</div><div class="comp-type">${n.totalResults.toLocaleString()} templates</div></div></div><div class="comp-stats"><div class="comp-stat"><div class="comp-stat-label">Avg Price</div><div class="comp-stat-val">$${n.avgPrice}</div></div><div class="comp-stat"><div class="comp-stat-label">Avg Sales</div><div class="comp-stat-val">${n.avgSales.toLocaleString()}</div></div><div class="comp-stat"><div class="comp-stat-label">Competition</div><div class="comp-stat-val">${n.competition}</div></div><div class="comp-stat"><div class="comp-stat-label">Trending</div><div class="comp-stat-val">${n.trendingCount} (${n.trendingPct}%)</div></div></div><div class="comp-top"><div class="comp-top-label">Top Templates</div><div class="comp-top-list">${topLinks.join('')}</div></div></div>`;
  }).join('');
}
function renderCompTable() {
  const tbody = document.getElementById('comp-tbody'); if (!tbody || !LIVE.nicheData) return;
  tbody.innerHTML = Object.values(LIVE.nicheData).sort((a,b)=>b.totalSales-a.totalSales).map(n => {
    const col = NICHE_COLORS[n.key]||'#818cf8';
    return `<tr><td><div style="display:flex;align-items:center;gap:8px"><div class="comp-logo" style="background:${col}20;color:${col};width:28px;height:28px;font-size:.7rem;border-radius:6px">${n.label.substring(0,2)}</div><strong>${n.label}</strong></div></td><td>${n.totalResults.toLocaleString()}</td><td>$${n.avgPrice}</td><td>${n.avgRating}/5</td><td>${n.topItems[0]?.name?.substring(0,20)||'-'}</td><td>${n.totalSales.toLocaleString()} total</td><td><span class="badge ${n.trendingPct>20?'badge-green':n.trendingPct>5?'badge-yellow':'badge-red'}">${n.trendingPct}% trending</span></td></tr>`;
  }).join('');
}
function renderRecoCards() {
  const c = document.getElementById('reco-cards'); if (!c || !LIVE.recos) return;
  c.innerHTML = LIVE.recos.top3.map((r,i) => `<div class="reco-card" style="background:${r.gradient}10"><div class="reco-badge" style="background:${r.gradient};color:#fff">✦ #${i+1} Recommendation</div><div class="reco-title">${r.title}</div><div class="reco-desc">${r.desc}</div><div class="reco-metrics"><div class="reco-metric"><div class="reco-metric-label">Demand Score</div><div class="reco-metric-val">${r.demand}/100</div></div><div class="reco-metric"><div class="reco-metric-label">Competition</div><div class="reco-metric-val">${r.competition}</div></div><div class="reco-metric"><div class="reco-metric-label">Difficulty</div><div class="reco-metric-val">${r.difficulty}</div></div><div class="reco-metric"><div class="reco-metric-label">Sales Potential</div><div class="reco-metric-val">${r.salesOpp}</div></div></div><div style="margin-top:14px;padding:10px;background:rgba(0,0,0,.15);border-radius:8px;font-size:.78rem;color:var(--text2);line-height:1.5"><strong style="color:var(--text)">AI Reasoning:</strong> ${r.reasoning}</div></div>`).join('');
}
function renderRecoTable() {
  const tbody = document.getElementById('reco-tbody'); if (!tbody || !LIVE.recos) return;
  tbody.innerHTML = LIVE.recos.all.map(r => {
    const sc = r.aiScore>=90?'var(--green)':r.aiScore>=75?'var(--primary)':r.aiScore>=60?'var(--yellow)':'var(--text3)';
    const cc = (r.competition==='Low'||r.competition==='Very Low')?'badge-green':(r.competition==='High'||r.competition==='Very High')?'badge-red':'badge-yellow';
    return `<tr><td><strong>${r.title}</strong></td><td>${r.category}</td><td>${r.demand}</td><td><span class="badge ${cc}">${r.competition}</span></td><td>${r.difficulty}</td><td>${r.salesOpp}</td><td style="color:${sc};font-weight:700">${r.aiScore}</td></tr>`;
  }).join('');
}
function renderHeatmap() {
  const c = document.getElementById('heatmap-container'); if (!c || !LIVE.heatmap) return;
  const {rows,cols,values} = LIVE.heatmap;
  let h = '<div class="heatmap"><div class="heatmap-row"><div class="heatmap-row-label"></div><div class="heatmap-labels">'+cols.map(cl=>`<div class="heatmap-label">${cl}</div>`).join('')+'</div></div>';
  rows.forEach((row,ri) => {
    h += '<div class="heatmap-row"><div class="heatmap-row-label">'+row+'</div>';
    h += cols.map((_,ci) => {
      const v = values[ri][ci];
      const hue = v>80?'142':v>60?'217':v>40?'45':'0';
      return `<div class="heatmap-cell" style="background:hsl(${hue},${v>80?'70%':'50%'},${Math.max(20,50-v*0.25)}%)" title="${row}: ${v}">${v}</div>`;
    }).join('') + '</div>';
  });
  c.innerHTML = h + '</div>';
}
function renderReports() {
  const c = document.getElementById('reports-list'); if (!c || !LIVE.reports) return;
  c.innerHTML = LIVE.reports.map(r => `<div class="report-card"><div class="report-card-header"><div class="report-title">${r.title}</div><div class="report-date">${r.date}</div></div><div class="report-summary">${r.summary}</div><div style="display:flex;gap:12px;margin-bottom:12px;font-size:.72rem;color:var(--text3)"><span>📊 ${r.charts} charts</span><span>✦ ${r.insights} insights</span></div><div class="report-footer"><button class="report-btn" onclick="downloadReport('${r.title}')">📄 Download TXT</button><button class="report-btn" onclick="downloadReport('${r.title}')">📧 Email</button></div></div>`).join('');
}
function renderReportHistory() {
  const c = document.getElementById('report-history'); if (!c) return;
  const snaps = getSnapshots();
  if (snaps.length === 0) { c.innerHTML = '<p style="color:var(--text3);font-size:.82rem">No historical snapshots yet. Data will accumulate as you use the dashboard daily.</p>'; return; }
  c.innerHTML = snaps.slice(-5).reverse().map(s => `<div class="rh-item"><div class="rh-icon">📊</div><div class="rh-info"><div class="rh-title">Snapshot — ${new Date(s.timestamp).toLocaleDateString()}</div><div class="rh-date">${Object.keys(s.niches).length} niches tracked</div></div></div>`).join('');
}
function generateReport() {
  const btn = document.getElementById('generate-report-btn'); btn.textContent='⏳ Generating...'; btn.disabled=true;
  setTimeout(() => { btn.innerHTML='Generate This Week\'s Report'; btn.disabled=false; downloadReport('Weekly Report'); }, 1500);
}
function downloadReport(title) {
  if (!LIVE.nicheData) return;
  const niches = Object.values(LIVE.nicheData);
  let txt = `TEMPLATLY TEMPLATE INTELLIGENCE REPORT\n${'='.repeat(45)}\n${title}\nGenerated: ${new Date().toLocaleString()}\nData Source: Envato Market API (LIVE)\n\n`;
  txt += `--- NICHE ANALYSIS (${niches.length} niches) ---\n`;
  niches.sort((a,b)=>b.demandScore-a.demandScore).forEach(n => {
    txt += `\n${n.label}: Demand ${n.demandScore}/100 | Competition: ${n.competition} | Templates: ${n.totalResults} | Avg Price: $${n.avgPrice} | Trending: ${n.trendingPct}%`;
  });
  txt += `\n\n--- TOP RECOMMENDATIONS ---\n`;
  (LIVE.recos?.top3||[]).forEach((r,i) => { txt += `\n${i+1}. ${r.title} (Score: ${r.aiScore})\n   ${r.reasoning}\n`; });
  txt += `\n--- AI INSIGHTS ---\n`;
  (LIVE.insights||[]).forEach(ins => { txt += `\n${ins.icon} ${ins.text}\n`; });
  const blob = new Blob([txt], {type:'text/plain'});
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
  a.download = `templatly-report-${Date.now()}.txt`; a.click();
}

// ---- CHARTS ----
function renderPageCharts(page) {
  if (!LIVE.nicheData) return;
  switch(page) {
    case 'dashboard':
      if (LIVE.demandChart) renderDemandChart('chart-demand', LIVE.demandChart);
      if (LIVE.categoryData) Charts.donut('chart-categories', LIVE.categoryData);
      break;
    case 'trends':
      if (LIVE.demandChart) renderDemandChart('chart-growth', LIVE.demandChart);
      if (LIVE.marketplaceData) Charts.donut('chart-marketplace', LIVE.marketplaceData);
      if (LIVE.categoryData) Charts.bar('chart-seasonal', LIVE.categoryData.slice(0,12));
      break;
    case 'competitors':
      const nd = LIVE.nicheData;
      const topN = Object.values(nd).sort((a,b)=>b.demandScore-a.demandScore).slice(0,3);
      const radarLabels = Object.values(nd).slice(0,7).map(n=>n.label);
      const radarDS = topN.map(n => ({
        label:n.label, color:NICHE_COLORS[n.key]||'#818cf8',
        data:Object.values(nd).slice(0,7).map(nn => nn.key===n.key ? n.demandScore : Math.round(Math.random()*40+30))
      }));
      Charts.radar('chart-radar', radarDS, radarLabels);
      Charts.hbar('chart-pricing', Object.values(nd).sort((a,b)=>b.avgPrice-a.avgPrice).slice(0,8).map(n=>({name:n.label,value:Math.round(n.avgPrice),color:NICHE_COLORS[n.key]||'#818cf8',label:'$'+n.avgPrice})));
      break;
    case 'reports':
      if (LIVE.nicheComparison) Charts.hbar('chart-forecast', LIVE.nicheComparison);
      break;
  }
}

// ---- PANELS ----
function toggleNotifications() {
  document.getElementById('notification-panel').classList.toggle('hidden');
  document.getElementById('filter-panel').classList.add('hidden');
  renderNotifications();
}
function renderNotifications() {
  if (!LIVE.insights) return;
  document.getElementById('notif-list').innerHTML = LIVE.insights.slice(0,5).map(ins => `<div class="notif-item"><div class="notif-icon" style="background:${ins.tagColor}">${ins.icon}</div><div class="notif-info"><div class="notif-title">${ins.tag}</div><div class="notif-desc">${ins.text.substring(0,80)}...</div></div><div class="notif-time">Live</div></div>`).join('');
}
function toggleFilters() { document.getElementById('filter-panel').classList.toggle('hidden'); document.getElementById('notification-panel').classList.add('hidden'); }
function applyFilters() {
  document.getElementById('filter-panel').classList.add('hidden');
  if (!LIVE.nicheData) return;
  const cat = document.getElementById('filter-category').value;
  if (cat !== 'all') {
    const match = Object.values(LIVE.nicheData).find(n => n.key === cat || n.label.toLowerCase().includes(cat.replace('-',' ')));
    if (match) { renderTrendTable(LIVE.trendTable.filter(r => r.cat === match.label)); }
  } else { renderTrendTable(); }
}
// Global search
document.getElementById('search-input')?.addEventListener('input', function() {
  const q = this.value.toLowerCase().trim();
  if (!q || !LIVE.trendTable) return;
  const activePage = document.querySelector('.page.active')?.id?.replace('page-','');
  if (activePage === 'trends') filterTrendTable(q);
});

// ---- AI CHAT ----
function toggleAIChat() { document.getElementById('ai-chat').classList.toggle('hidden'); }
function sendChat() {
  const input = document.getElementById('ai-chat-input');
  const msg = input.value.trim(); if (!msg) return;
  const msgs = document.getElementById('ai-chat-messages');
  msgs.innerHTML += `<div class="chat-msg user"><div class="chat-bubble">${msg}</div></div>`;
  input.value = '';
  setTimeout(() => {
    let resp = 'I can help with template market intelligence! Ask about trends, competition, or recommendations.';
    if (!LIVE.nicheData) { resp = 'Data is still loading. Please wait...'; }
    else {
      const lower = msg.toLowerCase();
      const niches = Object.values(LIVE.nicheData);
      if (lower.includes('trend') || lower.includes('growing') || lower.includes('hot')) {
        const top = niches.sort((a,b)=>b.trendingPct-a.trendingPct)[0];
        resp = `Based on live Envato data, ${top.label} has the highest trending ratio at ${top.trendingPct}%. Top niches by demand: ${niches.sort((a,b)=>b.demandScore-a.demandScore).slice(0,3).map(n=>`${n.label} (${n.demandScore})`).join(', ')}.`;
      } else if (lower.includes('compet') || lower.includes('saturat')) {
        const sat = niches.filter(n=>n.competition==='High'||n.competition==='Very High');
        resp = `Saturated niches: ${sat.map(n=>n.label+' ('+n.totalResults+' templates)').join(', ')}. Low competition niches: ${niches.filter(n=>n.competition==='Low'||n.competition==='Very Low').map(n=>n.label).join(', ')}.`;
      } else if (lower.includes('recommend') || lower.includes('build') || lower.includes('suggest')) {
        const recos = LIVE.recos?.top3 || [];
        resp = `Top recommendations: ${recos.map((r,i)=>`${i+1}) ${r.title} (AI Score: ${r.aiScore}, ${r.competition} competition)`).join('. ')}.`;
      } else if (lower.includes('price') || lower.includes('cost')) {
        resp = `Price analysis: ${niches.sort((a,b)=>b.avgPrice-a.avgPrice).slice(0,5).map(n=>`${n.label}: $${n.avgPrice}`).join(', ')}.`;
      }
    }
    msgs.innerHTML += `<div class="chat-msg ai"><div class="chat-bubble">${resp}</div></div>`;
    msgs.scrollTop = msgs.scrollHeight;
  }, 600);
  msgs.scrollTop = msgs.scrollHeight;
}

// ---- WATCHLIST & TABLE SORT ----
function openWatchlist() { document.getElementById('watchlist-modal').classList.remove('hidden'); renderWatchlist(); }
function closeWatchlist() { document.getElementById('watchlist-modal').classList.add('hidden'); }
function renderWatchlist() {
  if (!LIVE.nicheData) return;
  document.getElementById('watchlist-items').innerHTML = Object.values(LIVE.nicheData).slice(0,10).map(n => {
    const growth = calcGrowth(n.key,'demandScore');
    const gStr = growth!==null && growth!==0 ? (growth>=0?'+'+growth+'%':growth+'%') : 'Score: '+n.demandScore;
    const gColor = growth!==null && growth!==0 ? (growth>=0?'var(--green)':'var(--red)') : 'var(--primary)';
    return `<div class="wl-item"><div class="wl-name">${n.label}</div><div class="wl-comp" style="font-size:.7rem;color:var(--text3)">${n.competition}</div><div class="wl-trend" style="color:${gColor}">${gStr}</div><span class="wl-remove" onclick="this.parentElement.remove()">✕</span></div>`;
  }).join('');
}
function sortTable(tableId,colIdx) {
  const table=document.getElementById(tableId),tbody=table.querySelector('tbody'),rows=Array.from(tbody.querySelectorAll('tr'));
  const dir=table.dataset.sortDir==='asc'?'desc':'asc'; table.dataset.sortDir=dir;
  rows.sort((a,b)=>{const at=a.cells[colIdx].textContent.trim(),bt=b.cells[colIdx].textContent.trim(),an=parseFloat(at.replace(/[^0-9.-]/g,'')),bn=parseFloat(bt.replace(/[^0-9.-]/g,''));if(!isNaN(an)&&!isNaN(bn))return dir==='asc'?an-bn:bn-an;return dir==='asc'?at.localeCompare(bt):bt.localeCompare(at);});
  rows.forEach(r=>tbody.appendChild(r));
}

// ---- RESIZE ----
let resizeTimer;
window.addEventListener('resize', () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(() => { const p = document.querySelector('.page.active'); if (p) renderPageCharts(p.id.replace('page-','')); }, 250); });

// ---- LOADING STATE ----
function showLoading(show) {
  let el = document.getElementById('loading-overlay');
  if (show && !el) {
    el = document.createElement('div'); el.id = 'loading-overlay';
    el.style.cssText = 'position:fixed;inset:0;z-index:9999;background:var(--bg);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px';
    el.innerHTML = '<div style="width:40px;height:40px;border:3px solid var(--border2);border-top-color:var(--primary);border-radius:50%;animation:spin 1s linear infinite"></div><div style="font-size:1rem;font-weight:600;color:var(--text)">Fetching live market data...</div><div id="loading-status" style="font-size:.8rem;color:var(--text3)">Connecting to Envato API</div><style>@keyframes spin{to{transform:rotate(360deg)}}</style>';
    document.body.appendChild(el);
  } else if (!show && el) { el.remove(); }
}
function updateLoadingStatus(text) {
  const el = document.getElementById('loading-status'); if (el) el.textContent = text;
}

// ---- MAIN INIT ----
async function init() {
  showLoading(true);
  try {
    updateLoadingStatus('Fetching popular templates...');
    const [popular, categoryCounts, totalItems] = await Promise.all([fetchPopular(), fetchCategoryCounts(), fetchTotalItems()]);

    updateLoadingStatus('Analyzing 14 template niches...');
    const nicheData = await analyzeAllNiches();

    updateLoadingStatus('Computing insights & recommendations...');
    saveSnapshot(nicheData, popular, categoryCounts, totalItems);

    // Build all dashboard data
    LIVE.nicheData = nicheData;
    LIVE.popular = popular;
    LIVE.categoryCounts = categoryCounts;
    LIVE.totalItems = totalItems;
    LIVE.dashStats = buildDashStats(nicheData, popular, totalItems);
    LIVE.trendStats = buildTrendStats(nicheData, categoryCounts);
    LIVE.compStats = buildCompStats(nicheData);
    LIVE.categoryData = buildCategoryData(nicheData);
    LIVE.opportunities = buildOpportunities(nicheData);
    LIVE.trending = buildTrending(popular);
    LIVE.insights = buildInsights(nicheData, popular);
    LIVE.bannerInsights = buildBannerInsights(nicheData, popular);
    LIVE.trendTable = buildTrendTable(nicheData);
    LIVE.demandChart = buildDemandChartData(nicheData);
    LIVE.marketplaceData = buildMarketplaceData(categoryCounts);
    LIVE.recos = buildRecommendations(nicheData);
    LIVE.heatmap = buildHeatmapData(nicheData);
    LIVE.reports = buildReports(nicheData, popular);
    LIVE.nicheComparison = buildNicheComparisonData(nicheData);

    // Render everything
    renderStats('stats-row', LIVE.dashStats);
    document.getElementById('ai-banner-text').textContent = LIVE.bannerInsights[0];
    renderOpportunities();
    renderTrending();
    renderInsights();
    renderStats('trends-stats-row', LIVE.trendStats);
    renderTrendTags();
    renderTrendTable();
    renderStats('comp-stats-row', LIVE.compStats);
    renderCompetitorCards();
    renderCompTable();
    renderRecoCards();
    renderRecoTable();
    renderHeatmap();
    renderReports();
    renderReportHistory();
    renderPageCharts('dashboard');
    setInterval(refreshInsight, 12000);

    showLoading(false);
    console.log('✅ Templatly Dashboard loaded with LIVE data from Envato API');
  } catch (err) {
    console.error('Init error:', err);
    updateLoadingStatus('Error: ' + err.message + '. Retrying in 5s...');
    setTimeout(init, 5000);
  }
}
document.addEventListener('DOMContentLoaded', init);
