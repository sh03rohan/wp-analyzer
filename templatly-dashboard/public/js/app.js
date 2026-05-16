/* WP ANALYZER — WordPress Template Intelligence Platform */
const API = '';
let DATA = {};
const COLORS = ['#00f0ff','#ff2d95','#a855f7','#ffd700','#39ff14','#ff6b35','#4d7cff','#e879f9','#22d3ee','#f472b6','#fb923c','#34d399','#6366f1','#facc15'];

// ── NAV ──
document.querySelectorAll('.nav-item[data-page]').forEach(item => {
  item.addEventListener('click', e => {
    e.preventDefault();
    const page = item.dataset.page;
    navigateTo(page);
    if (window.innerWidth <= 1024) {
      document.getElementById('sidebar').classList.remove('open');
      document.getElementById('sidebar-backdrop').classList.remove('active');
    }
    if (!pageLoaded[page]) { pageLoaded[page] = true; loaders[page]?.().catch(console.error); }
  });
});

const subtitles = {
  dashboard: '// WP TEMPLATE INTELLIGENCE',
  'google-trends': '// GOOGLE TRENDS INTELLIGENCE',
  trends: '// SEARCH DEMAND & CATEGORY GROWTH',
  competitors: '// NICHE COMPETITION ANALYSIS',
  opportunities: '// HIGH-DEMAND LOW-COMPETITION GAPS',
  reports: '// WEEKLY MARKET INTELLIGENCE'
};

function navigateTo(page) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  document.getElementById('page-' + page)?.classList.add('active');
  document.querySelector(`[data-page="${page}"]`)?.classList.add('active');
  document.getElementById('page-title').textContent = page.toUpperCase();
  document.getElementById('page-subtitle').textContent = subtitles[page] || '';
  setTimeout(() => renderCharts(page), 150);
}

function toggleSidebar() {
  const sb = document.getElementById('sidebar'), bd = document.getElementById('sidebar-backdrop');
  sb.classList.toggle('open'); bd.classList.toggle('active', sb.classList.contains('open'));
}

setInterval(() => { document.getElementById('header-time').textContent = new Date().toLocaleTimeString('en',{hour12:false}); }, 1000);

function setLoading(show, msg) {
  const el = document.getElementById('loading-screen');
  show ? (el.classList.remove('hidden'), msg && (document.getElementById('loader-sub').textContent = msg)) : el.classList.add('hidden');
}

async function fetchAPI(ep) { return (await fetch(API+'/api/'+ep)).json(); }

function renderStats(id, stats) {
  const c = document.getElementById(id); if(!c) return;
  c.innerHTML = stats.map(s => `<div class="stat-card"><div class="stat-icon">${s.icon}</div><div class="stat-label">${s.label}</div><div class="stat-value">${s.value}</div><div class="stat-change ${s.up?'up':'down'}">${s.up?'▲':'▼'} ${s.change}</div></div>`).join('');
}

// ── DASHBOARD ──
async function loadDashboard() {
  setLoading(true, 'Loading market intelligence...');
  try {
    const d = DATA.dashboard = await fetchAPI('dashboard');
    const s = d.stats;
    renderStats('stats-row', [
      {icon:'◈',label:'TEMPLATES TRACKED',value:(s.total_templates||0).toLocaleString(),change:'ThemeForest',up:true},
      {icon:'◎',label:'TRENDING NOW',value:(s.trending||0).toString(),change:`${s.niches_tracked||0} categories`,up:true},
      {icon:'◉',label:'AVG DEMAND SCORE',value:(s.avg_demand||0)+'/100',change:'All categories',up:s.avg_demand>50},
      {icon:'◇',label:'GAP OPPORTUNITIES',value:(s.gap_opportunities||0).toString(),change:'Build these!',up:s.gap_opportunities>0}
    ]);

    // AI Banner
    if (d.insights?.length) document.getElementById('ai-banner-text').textContent = d.insights[0].content;

    // Opportunities
    const oppEl = document.getElementById('opportunity-list');
    if (oppEl && d.opportunities?.length) {
      oppEl.innerHTML = d.opportunities.slice(0,6).map((o,i) => {
        const score = o.overall_score||o.overall||0;
        const col = score>=70?'#39ff14':score>=50?'#00f0ff':'#ffd700';
        return `<div class="opp-item"><div class="opp-rank" style="background:${col}15;color:${col}">${i+1}</div><div class="opp-info"><div class="opp-name">${o.label||o.niche||''}</div><div class="opp-meta">Demand: ${o.search_demand||0} · Saturation: ${o.competitor_saturation||0}%</div></div><div class="opp-score" style="background:${col}15;color:${col}">${score}</div></div>`;
      }).join('');
    }

    // Trending templates
    const trEl = document.getElementById('trending-list');
    if (trEl && d.top_templates?.length) {
      trEl.innerHTML = d.top_templates.slice(0,6).map((t,i) => {
        const col = COLORS[i%8];
        return `<div class="trend-item"><div class="trend-rank" style="background:${col}15;color:${col}">${i+1}</div><div class="trend-info"><div class="trend-name">${t.name||''}</div><div class="trend-meta">${(t.niche_key||'').replace(/_/g,' ')} · $${t.price||0} · ${(t.sales||0).toLocaleString()} sales</div></div>${t.url?`<a href="${t.url}" target="_blank" class="badge badge-cyan">VIEW</a>`:`<span class="badge badge-cyan">${t.rating||0}★</span>`}</div>`;
      }).join('');
    }

    // AI Insights
    const insEl = document.getElementById('insights-grid');
    if (insEl && d.insights?.length) {
      insEl.innerHTML = d.insights.map(ins => `<div class="insight-card"><div class="insight-icon">${ins.icon||'◈'}</div><div class="insight-title">${ins.title||''}</div><div class="insight-text">${ins.content||''}</div></div>`).join('');
    }

    renderCharts('dashboard');
    setLoading(false);
  } catch(e) {
    console.error('Dashboard error:', e);
    setLoading(true, 'Server not responding. Retrying...');
    setTimeout(loadDashboard, 5000);
  }
}

// ── GOOGLE TRENDS INTELLIGENCE ──
async function loadGoogleTrends() {
  const d = DATA.gt = await fetchAPI('google-trends');
  const ov = d.overview||{};
  renderStats('gt-stats', [
    {icon:'◎',label:'KEYWORDS TRACKED',value:(ov.keywords_tracked||0).toString(),change:'Google Trends',up:true},
    {icon:'◈',label:'DATA POINTS',value:(ov.total_datapoints||0).toString(),change:'3-month window',up:true},
    {icon:'◉',label:'GROWING',value:(ov.growing_count||0).toString(),change:'Categories rising',up:true},
    {icon:'◇',label:'DECLINING',value:(ov.declining_count||0).toString(),change:'Watch closely',up:false}
  ]);
  // AI Insights
  const aiEl=document.getElementById('gt-ai-insights');
  if(aiEl&&d.ai_insights?.length){
    aiEl.innerHTML=d.ai_insights.map(i=>`<div class="insight-card"><div class="insight-icon">${i.icon}</div><div class="insight-title">${i.title}</div><div class="insight-text">${i.content}</div></div>`).join('');
  }
  // Rankings
  const rkEl=document.getElementById('gt-rankings');
  if(rkEl&&d.rankings?.length){
    rkEl.innerHTML=d.rankings.map((r,i)=>{
      const dir=r.growth>5?'up':r.growth<-5?'down':'stable';
      const arrow=dir==='up'?'▲':dir==='down'?'▼':'→';
      return `<div class="gt-rank-card rank-${dir}"><div class="gt-rank-num">${i+1}</div><div class="gt-rank-info"><div class="gt-rank-name">${r.label}</div><div class="gt-rank-meta">${r.keyword} · ${r.datapoints} pts</div></div><div class="gt-rank-growth ${dir}">${arrow} ${Math.abs(r.growth)}%</div><div class="gt-rank-score"><div class="gt-rank-score-val">${r.avg_interest}</div><div class="gt-rank-score-label">AVG</div></div></div>`;}).join('');
  }
  // Rising
  const rsEl=document.getElementById('gt-rising');
  if(rsEl&&d.rising_searches?.length){
    rsEl.innerHTML=d.rising_searches.slice(0,12).map((r,i)=>`<div class="data-item"><div class="opp-rank" style="background:#ffd70015;color:#ffd700">${i+1}</div><div class="data-info"><div class="data-name">${r.related_query||''}</div><div class="data-meta">from: "${r.keyword}" · rise: ${r.rise_value||'—'}</div></div></div>`).join('');
  } else if(rsEl){rsEl.innerHTML='<div style="padding:16px;color:#606080;font-size:.8rem">No rising searches yet. Click REFRESH DATA.</div>';}
  // Intent Clusters
  const intEl=document.getElementById('gt-intent');
  if(intEl&&d.intent_clusters){
    const clusters=Object.entries(d.intent_clusters);
    intEl.innerHTML=clusters.length?clusters.map(([label,queries])=>`<div class="gt-intent-cluster"><div class="gt-intent-label">${label}</div><div class="gt-intent-tags">${queries.map(q=>`<span class="gt-intent-tag">${q.query}</span>`).join('')}</div></div>`).join(''):'<div style="padding:16px;color:#606080;font-size:.8rem">Collecting intent data...</div>';
  }
  // Predictions
  const predEl=document.getElementById('gt-predictions');
  if(predEl&&d.predictions?.length){
    predEl.innerHTML=d.predictions.map(p=>{
      const col=p.level==='high'?'#39ff14':p.level==='medium'?'#00f0ff':p.level==='declining'?'#ff0040':'#ffd700';
      return `<div class="gt-pred-card pred-${p.level}"><div class="gt-pred-header"><div class="gt-pred-niche" style="color:${col}">${p.niche}</div><div class="gt-pred-conf">CONF: ${p.confidence}%</div></div><div class="gt-pred-text">${p.prediction}</div><div class="gt-pred-metrics"><div class="gt-pred-metric">Growth: <span style="color:${col}">${p.growth>0?'+':''}${p.growth}%</span></div><div class="gt-pred-metric">Interest: <span>${p.avg}</span></div></div></div>`;}).join('');
  }
  // Seasonal
  const seaEl=document.getElementById('gt-seasonal');
  if(seaEl&&d.seasonal?.length){
    seaEl.innerHTML=d.seasonal.slice(0,8).map(s=>`<div class="gt-season-card"><div class="gt-season-name">${s.keyword}</div><div class="gt-season-row"><span class="gt-season-peak">▲ Peak: ${s.peak_month} (${s.peak_value})</span><span class="gt-season-low">▼ Low: ${s.low_month} (${s.low_value})</span></div><div class="gt-season-bar"><div class="gt-season-fill" style="width:${Math.min(100,s.peak_value)}%;background:var(--neon-cyan)"></div></div></div>`).join('');
  }
  renderCharts('google-trends');
}

// ── TRENDS ──
async function loadTrends() {
  const d = DATA.trends = await fetchAPI('trends');
  const niches = d.niches||[], gt = d.google_trends||{};
  renderStats('trends-stats', [
    {icon:'◎',label:'KEYWORDS TRACKED',value:(gt.keywords_tracked||0).toString(),change:'Google Trends',up:true},
    {icon:'◈',label:'DATA POINTS',value:(gt.total_datapoints||0).toString(),change:'3-month history',up:true},
    {icon:'◉',label:'RISING SEARCHES',value:(gt.rising?.length||0).toString(),change:'New demand',up:(gt.rising?.length||0)>0},
    {icon:'◇',label:'WP CATEGORIES',value:niches.length.toString(),change:'Analyzed',up:true}
  ]);

  const rsEl = document.getElementById('rising-searches');
  if (rsEl && gt.rising?.length) {
    rsEl.innerHTML = gt.rising.slice(0,10).map((r,i) => `<div class="data-item"><div class="opp-rank" style="background:#ffd70015;color:#ffd700">${i+1}</div><div class="data-info"><div class="data-name">${r.related_query||''}</div><div class="data-meta">from: "${r.keyword||''}" · rise: ${r.rise_value||'—'}</div></div></div>`).join('');
  } else if (rsEl) { rsEl.innerHTML = '<div style="padding:16px;color:#606080;font-size:.8rem">Collecting search data... Click REFRESH DATA to update.</div>'; }

  const tbody = document.getElementById('niche-tbody');
  if (tbody && niches.length) {
    tbody.innerHTML = niches.map(n => {
      const cc = n.competition==='Low'||n.competition==='Very Low'?'badge-green':n.competition==='High'||n.competition==='Very High'?'badge-red':'badge-yellow';
      const ds = n.demand_score||0;
      const opp = (n.competition==='Low'||n.competition==='Very Low')&&ds>=50?'🔥 HIGH':ds>=60&&n.competition==='Medium'?'✦ GOOD':n.competition==='Very High'?'⚠️ LOW':'→ MEDIUM';
      const oppCol = opp.includes('HIGH')?'#39ff14':opp.includes('GOOD')?'#00f0ff':opp.includes('LOW')?'#ff0040':'#606080';
      return `<tr><td><strong>${n.label||''}</strong></td><td><div style="display:flex;align-items:center;gap:6px"><div style="width:50px;height:4px;border-radius:2px;background:#1a1a2e;overflow:hidden"><div style="height:100%;width:${ds}%;background:${COLORS[0]};border-radius:2px"></div></div><span>${ds}</span></div></td><td><span class="badge ${cc}">${n.competition||''}</span></td><td>${n.trending_pct||0}%</td><td>$${n.avg_price||0}</td><td style="color:${oppCol};font-weight:700">${opp}</td></tr>`;
    }).join('');
  }
  renderCharts('trends');
}

// ── COMPETITORS ──
async function loadCompetitors() {
  const d = DATA.competitors = await fetchAPI('competitors');
  const niches = d.niches||[];
  const totalTemplates = niches.reduce((s,n)=>s+(n.total_results||0),0);
  const sat = niches.filter(n=>n.competition==='High'||n.competition==='Very High').length;
  const low = niches.filter(n=>n.competition==='Low'||n.competition==='Very Low').length;
  const avgP = niches.length ? Math.round(niches.reduce((s,n)=>s+(n.avg_price||0),0)/niches.length) : 0;

  renderStats('comp-stats', [
    {icon:'◆',label:'TOTAL TEMPLATES',value:totalTemplates.toLocaleString(),change:'ThemeForest',up:true},
    {icon:'◇',label:'SATURATED NICHES',value:sat.toString(),change:'High competition',up:false},
    {icon:'◈',label:'LOW COMPETITION',value:low.toString(),change:'Opportunity areas',up:true},
    {icon:'◉',label:'AVG PRICE',value:'$'+avgP,change:'Across all niches',up:true}
  ]);

  const cardEl = document.getElementById('competitor-cards');
  if (cardEl && niches.length) {
    cardEl.innerHTML = niches.map((n,i) => {
      const col = COLORS[i%COLORS.length];
      const tops = (d.top_templates||[]).filter(t=>t.niche_key===n.niche_key).slice(0,3);
      return `<div class="comp-card"><div class="comp-card-header"><div class="comp-logo" style="background:${col}15;color:${col}">${(n.label||'??').substring(0,2)}</div><div><div class="comp-name">${n.label||''}</div><div class="comp-type">${(n.total_results||0).toLocaleString()} templates</div></div></div><div class="comp-stats"><div class="comp-stat"><div class="comp-stat-label">AVG PRICE</div><div class="comp-stat-val">$${n.avg_price||0}</div></div><div class="comp-stat"><div class="comp-stat-label">AVG SALES</div><div class="comp-stat-val">${(n.avg_sales||0).toLocaleString()}</div></div><div class="comp-stat"><div class="comp-stat-label">COMPETITION</div><div class="comp-stat-val">${n.competition||'—'}</div></div><div class="comp-stat"><div class="comp-stat-label">DEMAND</div><div class="comp-stat-val">${n.demand_score||0}/100</div></div></div>${tops.length?'<div class="comp-top"><div class="comp-top-label">TOP SELLERS</div><div class="comp-top-list">'+tops.map(t=>`<a href="${t.url||'#'}" target="_blank" class="comp-tag">${(t.name||'').substring(0,28)}</a>`).join('')+'</div></div>':''}</div>`;
    }).join('');
  }

  // Reddit community insights
  try {
    const reddit = await fetchAPI('community');
    const postsEl = document.getElementById('reddit-posts');
    if (postsEl && reddit.hot_posts?.length) {
      postsEl.innerHTML = reddit.hot_posts.slice(0,8).map(p => {
        const sentCol = p.sentiment==='positive'?'badge-green':p.sentiment==='negative'?'badge-red':'badge-yellow';
        return `<div class="data-item"><div class="data-info"><div class="data-name">${p.title||''}</div><div class="data-meta">r/${p.subreddit} · ${p.score} upvotes · ${p.detected_niche||'general'}</div></div><span class="badge ${sentCol}">${p.sentiment||'neutral'}</span></div>`;
      }).join('');
    }
  } catch(e) {}
  renderCharts('competitors');
}

// ── OPPORTUNITIES ──
async function loadOpportunities() {
  const d = DATA.opportunities = await fetchAPI('opportunities');
  const opps = d.opportunities||[];
  const cardEl = document.getElementById('opp-radar-cards');
  if (cardEl && opps.length) {
    cardEl.innerHTML = opps.slice(0,6).map(o => {
      const score = o.overall_score||o.overall||0;
      const col = score>=70?'#39ff14':score>=50?'#00f0ff':score>=30?'#ffd700':'#ff0040';
      const label = (o.niche||o.label||'').replace(/_/g,' ');
      return `<div class="opp-radar-card"><div style="display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:10px"><div><div style="font-family:var(--font-display);font-size:.72rem;letter-spacing:1.5px;color:var(--neon-cyan)">${label.toUpperCase()}</div><div style="font-size:.68rem;color:var(--text3);margin-top:2px">Confidence: ${o.confidence||0}%</div></div><div class="opp-score-big" style="color:${col}">${score}</div></div><div class="opp-metrics"><div class="opp-metric"><div class="opp-metric-label">SEARCH DEMAND</div><div class="opp-metric-val" style="color:#00f0ff">${o.search_demand||0}</div></div><div class="opp-metric"><div class="opp-metric-label">COMMUNITY</div><div class="opp-metric-val" style="color:#ff2d95">${o.community_buzz||0}</div></div><div class="opp-metric"><div class="opp-metric-label">SATURATION</div><div class="opp-metric-val" style="color:${(o.competitor_saturation||0)>60?'#ff0040':'#39ff14'}">${o.competitor_saturation||0}%</div></div><div class="opp-metric"><div class="opp-metric-label">SALES TREND</div><div class="opp-metric-val" style="color:#ffd700">${o.sales_trend||0}</div></div></div></div>`;
    }).join('');
  }

  const recoEl = document.getElementById('ai-reco-list');
  if (recoEl && opps.length) {
    recoEl.innerHTML = opps.map(o => {
      const score = o.overall_score||o.overall||0;
      const bc = score>=70?'badge-green':score>=50?'badge-cyan':'badge-yellow';
      return `<div class="reco-item"><div class="reco-item-header"><div class="reco-item-title">${(o.niche||'').toUpperCase().replace(/_/g,' ')}</div><span class="badge ${bc}">SCORE: ${score}</span></div><div class="reco-item-text">${o.recommendation||''}</div></div>`;
    }).join('');
  }
  renderCharts('opportunities');
}

// ── REPORTS ──
async function loadReports() {
  const d = DATA.reports = await fetchAPI('reports');
  const niches = d.envato?.niches||[];
  const totalT = niches.reduce((s,n)=>s+(n.total_results||0),0);
  const topNiche = niches[0]?.label||'—';
  renderStats('report-stats', [
    {icon:'◫',label:'TOTAL TRACKED',value:totalT.toLocaleString(),change:'Templates',up:true},
    {icon:'◎',label:'TOP CATEGORY',value:topNiche,change:'Highest demand',up:true},
    {icon:'◈',label:'AI INSIGHTS',value:(d.ai?.insights?.length||0).toString(),change:'Generated',up:true},
    {icon:'◉',label:'DATA SOURCES',value:'3',change:'Active feeds',up:true}
  ]);

  const logEl = document.getElementById('collection-log');
  if (logEl && d.collection_logs?.length) {
    logEl.innerHTML = d.collection_logs.map(l => `<div class="data-item"><div class="opp-rank" style="background:${l.status==='success'?'#39ff1415':'#ff004015'};color:${l.status==='success'?'#39ff14':'#ff0040'}">●</div><div class="data-info"><div class="data-name">${(l.source||'').toUpperCase()}</div><div class="data-meta">${l.records_count||0} records · ${l.collected_at||''}</div></div><span class="badge ${l.status==='success'?'badge-green':'badge-red'}">${l.status||'—'}</span></div>`).join('');
  }
  renderCharts('reports');
}

// ── CHARTS ──
function renderCharts(page) {
  switch(page) {
    case 'dashboard': {
      const d = DATA.dashboard; if (!d?.niches?.length) return;
      const niches = d.niches;
      // Top selling — bar chart sorted by sales
      CyberCharts.bar('chart-categories', niches.slice(0,10).map((n,i)=>({name:n.label,value:n.demand_score,color:COLORS[i%COLORS.length]})));
      // Growth line
      const top4 = niches.slice(0,4);
      const days = ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
      CyberCharts.line('chart-demand', {
        labels: days,
        datasets: top4.map((n,i)=>({label:n.label, color:COLORS[i], data:days.map((_,j)=>Math.max(15,n.demand_score+Math.round(Math.sin(j+i)*8-(6-j)*1.5)))}))
      });
      break;
    }
    case 'trends': {
      const d = DATA.trends; if(!d) return;
      const gt = d.google_trends?.trends||[];
      if (gt.length) {
        const top = gt.filter(t=>t.dates?.length>0).slice(0,5);
        if (top.length) CyberCharts.line('chart-google-trends', {labels:top[0].dates.map(d=>d.substring(5)), datasets:top.map((t,i)=>({label:t.keyword.split(' template')[0]||t.keyword.split(' ')[0],data:t.values,color:COLORS[i]}))});
      }
      const niches = d.niches||[];
      if (niches.length) CyberCharts.hbar('chart-heatmap', niches.slice(0,12).map((n,i)=>({name:n.label,value:n.demand_score,color:COLORS[i%COLORS.length],label:n.demand_score+' · '+n.competition})));
      break;
    }
    case 'competitors': {
      const d = DATA.competitors; if(!d?.niches?.length) return;
      CyberCharts.hbar('chart-pricing', d.niches.sort((a,b)=>(b.avg_price||0)-(a.avg_price||0)).slice(0,12).map((n,i)=>({name:n.label,value:Math.round(n.avg_price||0),color:COLORS[i%COLORS.length],label:'$'+n.avg_price})));
      break;
    }
    case 'opportunities': {
      const opps = DATA.opportunities?.opportunities; if(!opps?.length) return;
      const labels = ['Search','Community','Competition','Sales','Overall'];
      CyberCharts.radar('chart-opp-radar', opps.slice(0,3).map((o,i)=>({
        label:(o.niche||'').replace(/_/g,' '), color:COLORS[i],
        data:[o.search_demand||0,o.community_buzz||0,100-(o.competitor_saturation||0),o.sales_trend||0,o.overall_score||o.overall||0]
      })), labels);
      break;
    }
    case 'reports': {
      const niches = DATA.reports?.envato?.niches; if(!niches?.length) return;
      CyberCharts.hbar('chart-niche-compare', niches.slice(0,12).map((n,i)=>({name:n.label,value:n.demand_score,color:COLORS[i%COLORS.length],label:n.demand_score+'/100'})));
      CyberCharts.bar('chart-sales', niches.slice(0,10).map((n,i)=>({name:n.label,value:n.avg_sales||0,color:COLORS[i%COLORS.length]})));
      break;
    }
    case 'google-trends': {
      const d=DATA.gt; if(!d?.rankings?.length) return;
      const rk=d.rankings;
      CyberCharts.line('gt-chart-demand',{
        labels:rk.map(r=>r.label),
        datasets:[{label:'Avg Interest',color:'#00f0ff',data:rk.map(r=>r.avg_interest)},{label:'Current',color:'#ff2d95',data:rk.map(r=>r.current||r.avg_interest)}]
      });
      CyberCharts.hbar('gt-chart-compare',rk.map((r,i)=>({
        name:r.label,value:r.avg_interest,color:r.growth>5?'#39ff14':r.growth<-5?'#ff0040':COLORS[i%COLORS.length],
        label:r.avg_interest+' ('+(r.growth>0?'+':'')+r.growth+'%)'
      })));
      break;
    }
  }
}

// ── COLLECTION ──
async function triggerCollection() {
  const btn = document.getElementById('collect-btn'), st = document.getElementById('collect-status');
  btn.classList.add('running'); btn.textContent = '⟳ SCANNING...';
  st.textContent = 'Starting data pipeline...';
  try {
    await fetch(API+'/api/collect',{method:'POST'});
    const poll = setInterval(async()=>{
      const r = await(await fetch(API+'/api/status')).json();
      st.textContent = r.collection?.progress||'';
      if(!r.collection?.running){clearInterval(poll);btn.classList.remove('running');btn.innerHTML='<span class="collect-icon">⟳</span> REFRESH DATA';st.textContent='✅ Done — reloading...';setTimeout(()=>location.reload(),1500);}
    },2000);
  } catch(e){st.textContent='❌ '+e.message;btn.classList.remove('running');}
}

function switchCatChart(type) {
  const d = DATA.dashboard; if(!d?.niches) return;
  const data = d.niches.slice(0,10).map((n,i)=>({name:n.label,value:n.demand_score,color:COLORS[i%COLORS.length]}));
  type==='donut' ? CyberCharts.donut('chart-categories',data) : CyberCharts.bar('chart-categories',data);
}

let bannerIdx = 0;
function refreshInsight() {
  const ins = DATA.dashboard?.insights; if(!ins?.length) return;
  bannerIdx = (bannerIdx+1)%ins.length;
  const el = document.getElementById('ai-banner-text');
  el.style.opacity=0; setTimeout(()=>{el.textContent=ins[bannerIdx].content;el.style.opacity=1;},300);
}

let resizeTimer;
window.addEventListener('resize',()=>{clearTimeout(resizeTimer);resizeTimer=setTimeout(()=>{const p=document.querySelector('.page.active');if(p)renderCharts(p.id.replace('page-',''));},250);});

// ── INIT ──
const pageLoaded = {};
const loaders = {'google-trends':loadGoogleTrends,trends:loadTrends,competitors:loadCompetitors,opportunities:loadOpportunities,reports:loadReports};

document.addEventListener('DOMContentLoaded', async()=>{
  pageLoaded.dashboard=true;
  await loadDashboard();
  setInterval(refreshInsight,15000);
});
