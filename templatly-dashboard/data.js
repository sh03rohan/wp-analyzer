// ===== DATA BUILDER - Converts raw API data into dashboard-ready structures =====

const NICHE_COLORS = {
  saas:'#818cf8', restaurant:'#fbbf24', ai:'#34d399', portfolio:'#22d3ee',
  agency:'#a78bfa', ecommerce:'#f472b6', education:'#fb923c', realestate:'#38bdf8',
  nft:'#e879f9', finance:'#4ade80', medical:'#f87171', dashboard:'#6366f1',
  landing:'#facc15', 'blog':'#c084fc'
};

function buildDashStats(nicheData, popular, totalItems) {
  const niches = Object.values(nicheData);
  const totalTrending = niches.reduce((s,n) => s + n.trendingCount, 0);
  const avgDemand = niches.length ? Math.round(niches.reduce((s,n) => s + n.demandScore, 0) / niches.length) : 0;
  // Gap = low/very-low competition OR medium competition with demand > avg
  const gapNiches = niches.filter(n => {
    if (n.competition === 'Very Low') return true;
    if (n.competition === 'Low') return true;
    if (n.competition === 'Medium' && n.demandScore >= avgDemand) return true;
    return false;
  }).length;
  return [
    { label:'Total Templates Tracked', value:totalItems.toLocaleString(), change:'Across Envato', up:true, icon:'🎯', color:'var(--primary)' },
    { label:'Trending Templates Found', value:totalTrending.toString(), change:`${niches.length} niches analyzed`, up:true, icon:'🔥', color:'var(--green)' },
    { label:'Avg Demand Score', value:avgDemand + '/100', change:'Across all niches', up:avgDemand > 50, icon:'📈', color:'var(--yellow)' },
    { label:'Gap Opportunities', value:gapNiches.toString(), change:'Low comp + high demand', up:gapNiches > 0, icon:'💎', color:'var(--cyan)' }
  ];
}

function buildTrendStats(nicheData, categoryCounts) {
  const niches = Object.values(nicheData);
  const trending = niches.filter(n => n.trendingPct > 20);
  const topNiche = [...niches].sort((a,b) => b.demandScore - a.demandScore)[0];
  const totalCats = categoryCounts.length;
  const topCat = [...categoryCounts].sort((a,b) => b.count - a.count)[0];
  return [
    { label:'Niches with Trending Items', value:trending.length.toString(), change:`of ${niches.length} analyzed`, up:true, icon:'🔥', color:'var(--primary)' },
    { label:'Highest Demand Niche', value:topNiche?.label || '-', change:`Score: ${topNiche?.demandScore || 0}/100`, up:true, icon:'🏆', color:'var(--green)' },
    { label:'ThemeForest Categories', value:totalCats.toString(), change:'Active categories', up:true, icon:'📊', color:'var(--yellow)' },
    { label:'Largest Category', value:topCat?.name || '-', change:`${topCat?.count?.toLocaleString() || 0} templates`, up:true, icon:'📁', color:'var(--cyan)' }
  ];
}

function buildCompStats(nicheData) {
  const niches = Object.values(nicheData);
  const saturated = niches.filter(n => n.competition === 'Very High' || n.competition === 'High').length;
  const lowComp = niches.filter(n => n.competition === 'Low' || n.competition === 'Very Low').length;
  const avgPrice = niches.length ? Math.round(niches.reduce((s,n) => s + n.avgPrice, 0) / niches.length) : 0;
  const avgRating = niches.length ? (niches.reduce((s,n) => s + (n.topItems[0]?.rating || 0), 0) / niches.length).toFixed(1) : 0;
  return [
    { label:'Saturated Niches', value:saturated.toString(), change:'High/Very High competition', up:false, icon:'⚠️', color:'var(--red)' },
    { label:'Low Competition Niches', value:lowComp.toString(), change:'Opportunity areas', up:true, icon:'💡', color:'var(--green)' },
    { label:'Avg Template Price', value:'$' + avgPrice, change:'Across all niches', up:true, icon:'💰', color:'var(--yellow)' },
    { label:'Avg Top Rating', value:avgRating + '/5', change:'Top items per niche', up:parseFloat(avgRating) > 4, icon:'⭐', color:'var(--primary)' }
  ];
}

function buildCategoryData(nicheData) {
  return Object.values(nicheData)
    .sort((a,b) => b.demandScore - a.demandScore)
    .map(n => ({ name:n.label, value:n.demandScore, color:NICHE_COLORS[n.key] || '#818cf8' }));
}

function buildOpportunities(nicheData) {
  return Object.values(nicheData)
    .map(n => {
      const compMult = n.competition === 'Very Low' ? 1.5 : n.competition === 'Low' ? 1.3 : n.competition === 'Medium' ? 1.0 : n.competition === 'High' ? 0.7 : 0.5;
      const oppScore = Math.round(n.demandScore * compMult);
      return { name:n.label, category:n.key, score:Math.min(99, oppScore), competition:n.competition, avgPrice:'$'+n.avgPrice, color:NICHE_COLORS[n.key] || '#818cf8' };
    })
    .sort((a,b) => b.score - a.score)
    .slice(0, 6);
}

function buildTrending(popular) {
  return popular.slice(0, 8).map(p => ({
    name: p.name.length > 45 ? p.name.substring(0,42) + '...' : p.name,
    marketplace: 'ThemeForest',
    trend: p.weeklySales + ' sales/wk',
    sales: p.weeklySales.toLocaleString(),
    price: '$' + p.price,
    rating: p.rating,
    url: p.url
  }));
}

function buildInsights(nicheData, popular) {
  const niches = Object.values(nicheData);
  const insights = [];
  const topDemand = [...niches].sort((a,b) => b.demandScore - a.demandScore)[0];
  const topTrending = [...niches].sort((a,b) => b.trendingPct - a.trendingPct)[0];
  const lowComp = niches.filter(n => n.competition === 'Low' || n.competition === 'Very Low').sort((a,b) => b.demandScore - a.demandScore)[0];
  const saturated = niches.filter(n => n.competition === 'Very High' || n.competition === 'High').sort((a,b) => a.demandScore - b.demandScore)[0];
  const highPrice = [...niches].sort((a,b) => b.avgPrice - a.avgPrice)[0];
  const topSeller = popular[0];

  if (topDemand) insights.push({ icon:'📈', text:`${topDemand.label} templates have the highest demand score (${topDemand.demandScore}/100) with ${topDemand.totalResults.toLocaleString()} templates on ThemeForest. Average price: $${topDemand.avgPrice}.`, tag:'Top Demand', tagColor:'var(--green-bg)', tagText:'var(--green)' });
  if (topTrending) insights.push({ icon:'🔥', text:`${topTrending.label} has the highest trending ratio — ${topTrending.trendingPct}% of top templates are marked trending by Envato. ${topTrending.trendingCount} trending items found.`, tag:'Hot Trend', tagColor:'var(--red-bg)', tagText:'var(--red)' });
  if (lowComp) insights.push({ icon:'💡', text:`${lowComp.label} shows high demand (score ${lowComp.demandScore}) with ${lowComp.competition} competition (only ${lowComp.totalResults.toLocaleString()} results). This is a prime gap to fill.`, tag:'Opportunity', tagColor:'var(--primary-glow)', tagText:'var(--primary)' });
  if (saturated) insights.push({ icon:'⚠️', text:`${saturated.label} market is heavily saturated with ${saturated.totalResults.toLocaleString()} competing templates and ${saturated.competition} competition. Consider differentiating with premium quality.`, tag:'Warning', tagColor:'var(--yellow-bg)', tagText:'var(--yellow)' });
  if (highPrice) insights.push({ icon:'💰', text:`${highPrice.label} has the highest average price at $${highPrice.avgPrice}. Premium positioning in this niche could yield higher per-sale revenue.`, tag:'Pricing Insight', tagColor:'var(--green-bg)', tagText:'var(--green)' });
  if (topSeller) insights.push({ icon:'🏆', text:`"${topSeller.name}" is the #1 seller this week with ${topSeller.weeklySales} sales at $${topSeller.price} (rating ${topSeller.rating}/5). Study this template for design patterns.`, tag:'Top Seller', tagColor:'var(--primary-glow)', tagText:'var(--primary)' });
  return insights;
}

function buildBannerInsights(nicheData, popular) {
  const niches = Object.values(nicheData);
  const banners = [];
  const topDemand = [...niches].sort((a,b) => b.demandScore - a.demandScore)[0];
  const lowComp = niches.filter(n => n.competition === 'Low' || n.competition === 'Very Low').sort((a,b) => b.demandScore - a.demandScore)[0];
  const topTrending = [...niches].sort((a,b) => b.trendingPct - a.trendingPct)[0];

  if (topDemand) banners.push(`${topDemand.label} templates lead market demand with a score of ${topDemand.demandScore}/100 and ${topDemand.totalResults.toLocaleString()} listings on ThemeForest.`);
  if (lowComp) banners.push(`${lowComp.label} is a prime opportunity: demand score ${lowComp.demandScore} but only ${lowComp.competition} competition (${lowComp.totalResults.toLocaleString()} templates).`);
  if (topTrending) banners.push(`${topTrending.label} has the hottest trending ratio at ${topTrending.trendingPct}%. Consider prioritizing this niche for maximum visibility.`);
  if (popular[0]) banners.push(`Top seller this week: "${popular[0].name}" with ${popular[0].weeklySales} weekly sales at $${popular[0].price}. Analyze its design for inspiration.`);
  if (banners.length === 0) banners.push('Loading market intelligence data...');
  return banners;
}

function buildTrendTable(nicheData) {
  const avgDemand = Object.values(nicheData).reduce((s,n) => s + n.demandScore, 0) / Object.values(nicheData).length;
  return Object.values(nicheData).map(n => {
    const growth = calcGrowth(n.key, 'demandScore');
    const growthStr = growth !== null ? (growth >= 0 ? '+' + growth + '%' : growth + '%') : 'New';
    const trend = growth === null ? 'new' : growth > 0 ? 'up' : growth < 0 ? 'down' : 'flat';
    // Opportunity based on demand + competition, not just trend
    let opp;
    if ((n.competition === 'Low' || n.competition === 'Very Low') && n.demandScore >= avgDemand) opp = '🔥 High';
    else if (n.competition === 'Very High' || n.competition === 'High') opp = '⚠️ Low';
    else if (n.demandScore >= avgDemand) opp = '✦ Good';
    else opp = '→ Medium';
    return { cat:n.label, key:n.key, demand:n.demandScore, growth:growthStr, comp:n.competition, trend, opp, totalResults:n.totalResults, avgPrice:n.avgPrice, avgSales:n.avgSales };
  }).sort((a,b) => b.demand - a.demand);
}

// Build chart data with synthetic history for first-time users
function buildDemandChartData(nicheData) {
  const snapshots = getSnapshots();
  const topNiches = Object.values(nicheData).sort((a,b) => b.demandScore - a.demandScore).slice(0, 4);
  const uniqueDays = new Set(snapshots.map(s => new Date(s.timestamp).toDateString()));

  if (uniqueDays.size >= 2) {
    // Real multi-day data
    const dailySnaps = [];
    const seen = new Set();
    for (const s of snapshots) {
      const day = new Date(s.timestamp).toDateString();
      if (!seen.has(day)) { seen.add(day); dailySnaps.push(s); }
    }
    const labels = dailySnaps.slice(-8).map(s => new Date(s.timestamp).toLocaleDateString('en', { month:'short', day:'numeric' }));
    const datasets = topNiches.map(n => ({
      label: n.label,
      data: dailySnaps.slice(-8).map(s => s.niches?.[n.key]?.demandScore || 0),
      color: NICHE_COLORS[n.key] || '#818cf8'
    }));
    return { labels, datasets };
  }
  // First-time or same-day: generate synthetic 7-day history based on current scores
  const labels = [];
  const now = new Date();
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now); d.setDate(d.getDate() - i);
    labels.push(d.toLocaleDateString('en', { weekday:'short' }));
  }
  const datasets = topNiches.map(n => {
    const base = n.demandScore;
    // Create realistic fluctuation around current score
    const data = labels.map((_, i) => {
      if (i === labels.length - 1) return base; // today = actual score
      const variance = Math.sin(i * 1.2 + Object.keys(NICHE_COLORS).indexOf(n.key)) * 8;
      return Math.max(15, Math.min(95, Math.round(base + variance - (6 - i) * 1.5)));
    });
    return { label: n.label, data, color: NICHE_COLORS[n.key] || '#818cf8' };
  });
  return { labels, datasets };
}

function buildMarketplaceData(categoryCounts) {
  return [...categoryCounts].sort((a,b) => b.count - a.count).slice(0, 8).map((c, i) => {
    const colors = ['#4ade80','#818cf8','#f472b6','#22d3ee','#fbbf24','#a78bfa','#fb923c','#38bdf8'];
    return { name:c.name, value:c.count, color:colors[i % colors.length] };
  });
}

function buildRecommendations(nicheData) {
  const niches = Object.values(nicheData);
  const scored = niches.map(n => {
    const compMult = n.competition === 'Very Low' ? 1.5 : n.competition === 'Low' ? 1.3 : n.competition === 'Medium' ? 1.0 : n.competition === 'High' ? 0.7 : 0.5;
    const score = Math.min(99, Math.round(n.demandScore * compMult));
    const difficulty = n.avgPrice > 60 ? 'Hard' : n.avgPrice > 35 ? 'Medium' : 'Easy';
    const salesOpp = '$' + (Math.round(n.avgPrice * n.avgSales * 0.1 / 100) * 100).toLocaleString() + '/mo est.';
    const topTemplate = n.topItems[0];
    const gradients = ['linear-gradient(135deg,#818cf8,#6366f1)','linear-gradient(135deg,#34d399,#06b6d4)','linear-gradient(135deg,#f472b6,#818cf8)','linear-gradient(135deg,#fbbf24,#f97316)','linear-gradient(135deg,#22d3ee,#818cf8)'];
    return {
      title: n.label + ' Template', desc: topTemplate ? `Top performer: "${topTemplate.name}" ($${topTemplate.price}, ${topTemplate.sales.toLocaleString()} sales). Build a premium alternative.` : `Target the ${n.label} niche with ${n.totalResults.toLocaleString()} existing templates.`,
      category: n.label, platform: 'ThemeForest', demand: n.demandScore, competition: n.competition, difficulty, salesOpp, aiScore: score,
      gradient: gradients[Object.keys(NICHE_COLORS).indexOf(n.key) % gradients.length],
      reasoning: `${n.label} has ${n.totalResults.toLocaleString()} templates on ThemeForest. ${n.trendingCount} trending (${n.trendingPct}%). Competition: ${n.competition}. Avg price: $${n.avgPrice}. Top sellers avg ${n.avgSales.toLocaleString()} sales.`
    };
  }).sort((a,b) => b.aiScore - a.aiScore);
  return { top3: scored.slice(0, 3), all: scored };
}

function buildHeatmapData(nicheData) {
  const niches = Object.values(nicheData).slice(0, 8);
  return {
    rows: niches.map(n => n.label),
    cols: ['Demand', 'Competition', 'Trending %', 'Avg Price', 'Avg Sales', 'Opportunity'],
    values: niches.map(n => {
      const compScore = n.competition === 'Very Low' ? 90 : n.competition === 'Low' ? 70 : n.competition === 'Medium' ? 50 : n.competition === 'High' ? 30 : 15;
      const oppScore = Math.min(99, Math.round(n.demandScore * (compScore / 50)));
      return [n.demandScore, compScore, Math.min(99, n.trendingPct * 2), Math.min(99, Math.round(n.avgPrice)), Math.min(99, Math.round(n.avgSales / 100)), oppScore];
    })
  };
}

function buildReports(nicheData, popular) {
  const now = new Date();
  const weekNum = Math.ceil((now.getDate()) / 7);
  const monthNames = ['January','February','March','April','May','June','July','August','September','October','November','December'];
  const niches = Object.values(nicheData);
  const topDemand = [...niches].sort((a,b) => b.demandScore - a.demandScore)[0];
  const lowComp = niches.filter(n => n.competition === 'Low' || n.competition === 'Very Low')[0];
  const topSeller = popular[0];
  return [{
    title: `Week ${weekNum} — ${monthNames[now.getMonth()]} ${now.getFullYear()}`,
    date: now.toLocaleDateString('en', { year:'numeric', month:'long', day:'numeric' }),
    summary: `${topDemand?.label || 'N/A'} leads demand (score ${topDemand?.demandScore || 0}). ${lowComp?.label || 'N/A'} is top opportunity. ${popular.length} trending templates analyzed. Top seller: "${topSeller?.name || 'N/A'}" with ${topSeller?.weeklySales || 0} weekly sales.`,
    insights: niches.length, charts: 8
  }];
}

// Build niche comparison data for reports (replaces confusing forecast chart)
function buildNicheComparisonData(nicheData) {
  const niches = Object.values(nicheData).sort((a,b) => b.demandScore - a.demandScore).slice(0, 8);
  return niches.map(n => ({
    name: n.label,
    value: n.demandScore,
    color: NICHE_COLORS[n.key] || '#818cf8',
    label: `${n.demandScore} | ${n.competition}`
  }));
}
