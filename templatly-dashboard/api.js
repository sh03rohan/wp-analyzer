// ===== ENVATO API LAYER =====
const API_TOKEN = 'DHs6wEAukK6swxOTPYkMOsnNqb128144';
const API_BASE = 'https://api.envato.com/v1';
const SEARCH_BASE = 'https://api.envato.com/v1/discovery/search/search/item';

const NICHES = [
  { key:'saas', term:'saas', label:'SaaS' },
  { key:'restaurant', term:'restaurant', label:'Restaurant' },
  { key:'ai', term:'ai startup artificial intelligence', label:'AI Startup' },
  { key:'portfolio', term:'portfolio', label:'Portfolio' },
  { key:'agency', term:'agency', label:'Agency' },
  { key:'ecommerce', term:'ecommerce shop store', label:'E-commerce' },
  { key:'education', term:'education lms course', label:'Education' },
  { key:'realestate', term:'real estate property listing', label:'Real Estate' },
  { key:'nft', term:'nft crypto blockchain', label:'NFT' },
  { key:'finance', term:'finance fintech banking', label:'Finance' },
  { key:'medical', term:'medical health clinic doctor', label:'Medical' },
  { key:'dashboard', term:'dashboard admin panel', label:'Dashboard' },
  { key:'landing', term:'landing page startup', label:'Landing Page' },
  { key:'blog', term:'blog magazine news', label:'Blog/Magazine' }
];

const headers = { 'Authorization': 'Bearer ' + API_TOKEN };

async function apiGet(url) {
  try {
    const resp = await fetch(url, { headers });
    if (!resp.ok) throw new Error(`API ${resp.status}: ${resp.statusText}`);
    return await resp.json();
  } catch (err) {
    console.error('API Error:', url, err);
    return null;
  }
}

// Fetch popular items from ThemeForest
async function fetchPopular() {
  const data = await apiGet(`${API_BASE}/market/popular:themeforest.json`);
  if (!data) return [];
  return (data.popular?.items_last_week || []).map(item => ({
    id: item.id,
    name: item.item,
    url: item.url,
    author: item.user,
    thumbnail: item.thumbnail,
    weeklySales: parseInt(item.sales) || 0,
    rating: parseFloat(item.rating_decimal) || 0,
    price: parseFloat(item.cost) || 0,
    category: item.category,
    tags: item.tags,
    preview: item.live_preview_url
  }));
}

// Fetch category file counts
async function fetchCategoryCounts() {
  const data = await apiGet(`${API_BASE}/market/number-of-files:themeforest.json`);
  if (!data) return [];
  return (data['number-of-files'] || []).map(c => ({
    name: c.category,
    count: parseInt(c.number_of_files) || 0,
    url: c.url
  })).filter(c => c.count > 0);
}

// Fetch total items across Envato
async function fetchTotalItems() {
  const data = await apiGet(`${API_BASE}/market/total-items.json`);
  return data ? parseInt(data['total-items']?.total_items || 0) : 0;
}

// Search templates by niche term
async function searchNiche(term, pageSize = 30, sortBy = 'sales') {
  const url = `${SEARCH_BASE}?site=themeforest.net&term=${encodeURIComponent(term)}&sort_by=${sortBy}&page_size=${pageSize}`;
  const data = await apiGet(url);
  if (!data) return { total: 0, items: [] };
  return {
    total: data.total_hits || 0,
    items: (data.matches || []).map(m => ({
      id: m.id,
      name: m.name,
      price: (m.price_cents || 0) / 100,
      sales: m.number_of_sales || 0,
      rating: m.rating?.rating || 0,
      ratingCount: m.rating?.count || 0,
      author: m.author_username,
      category: m.classification,
      trending: m.trending || false,
      url: m.url,
      thumbnail: m.previews?.icon_with_landscape_preview?.icon_url || '',
      tags: (m.tags || []),
      publishedAt: m.published_at,
      updatedAt: m.updated_at
    }))
  };
}

// Analyze all niches - the main data gathering function
async function analyzeAllNiches() {
  const results = {};
  // Run niche searches in parallel batches of 4 to respect rate limits
  for (let i = 0; i < NICHES.length; i += 4) {
    const batch = NICHES.slice(i, i + 4);
    const batchResults = await Promise.all(
      batch.map(niche => searchNiche(niche.term, 20))
    );
    batch.forEach((niche, idx) => {
      const res = batchResults[idx];
      const items = res.items;
      const avgPrice = items.length ? items.reduce((s, i) => s + i.price, 0) / items.length : 0;
      const avgRating = items.length ? items.reduce((s, i) => s + i.rating, 0) / items.length : 0;
      const totalSales = items.reduce((s, i) => s + i.sales, 0);
      const trendingCount = items.filter(i => i.trending).length;
      const avgSales = items.length ? totalSales / items.length : 0;

      // Competition score: based on total results + avg sales of top items
      let competition;
      if (res.total > 5000) competition = 'Very High';
      else if (res.total > 2000) competition = 'High';
      else if (res.total > 500) competition = 'Medium';
      else if (res.total > 100) competition = 'Low';
      else competition = 'Very Low';

      // Demand score: 20-95, using log scaling for better differentiation
      const salesScore = Math.min(30, Math.log10(Math.max(1, avgSales)) * 8);
      const trendScore = (trendingCount / Math.max(1, items.length)) * 30;
      const volumeScore = Math.min(25, Math.log10(Math.max(1, res.total)) * 7);
      const priceScore = Math.min(10, avgPrice / 15);
      const demandRaw = salesScore + trendScore + volumeScore + priceScore + 5;
      const demandScore = Math.min(95, Math.max(15, Math.round(demandRaw)));

      results[niche.key] = {
        key: niche.key,
        label: niche.label,
        totalResults: res.total,
        topItems: items.slice(0, 5),
        avgPrice: Math.round(avgPrice * 100) / 100,
        avgRating: Math.round(avgRating * 100) / 100,
        totalSales,
        avgSales: Math.round(avgSales),
        trendingCount,
        trendingPct: items.length ? Math.round((trendingCount / items.length) * 100) : 0,
        competition,
        demandScore
      };
    });
    // Small delay between batches
    if (i + 4 < NICHES.length) await new Promise(r => setTimeout(r, 500));
  }
  return results;
}

// ===== LOCAL STORAGE SNAPSHOT SYSTEM =====
const STORAGE_KEY = 'templatly_snapshots';
const STORAGE_NICHES_KEY = 'templatly_niche_data';

function saveSnapshot(nicheData, popular, categoryCounts, totalItems) {
  const snapshots = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
  const snapshot = {
    timestamp: new Date().toISOString(),
    date: new Date().toLocaleDateString(),
    totalItems,
    categoryCountsSum: categoryCounts.reduce((s, c) => s + c.count, 0),
    niches: {}
  };
  for (const [key, val] of Object.entries(nicheData)) {
    snapshot.niches[key] = {
      label: val.label,
      totalResults: val.totalResults,
      avgPrice: val.avgPrice,
      avgSales: val.avgSales,
      totalSales: val.totalSales,
      trendingPct: val.trendingPct,
      demandScore: val.demandScore,
      competition: val.competition
    };
  }

  // Keep max 30 snapshots (roughly 1 month of daily use)
  snapshots.push(snapshot);
  if (snapshots.length > 30) snapshots.splice(0, snapshots.length - 30);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshots));

  // Also save full niche data for current session
  localStorage.setItem(STORAGE_NICHES_KEY, JSON.stringify({
    timestamp: snapshot.timestamp,
    nicheData,
    popular,
    categoryCounts,
    totalItems
  }));
}

function getSnapshots() {
  return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
}

function getLastFullData() {
  const raw = localStorage.getItem(STORAGE_NICHES_KEY);
  return raw ? JSON.parse(raw) : null;
}

// Calculate growth % between current and previous snapshot for a niche
function calcGrowth(nicheKey, field = 'demandScore') {
  const snaps = getSnapshots();
  if (snaps.length < 2) return null;
  const current = snaps[snaps.length - 1];
  const previous = snaps[snaps.length - 2];
  const curVal = current.niches?.[nicheKey]?.[field];
  const prevVal = previous.niches?.[nicheKey]?.[field];
  if (curVal == null || prevVal == null || prevVal === 0) return null;
  return Math.round(((curVal - prevVal) / prevVal) * 100);
}

// Check if we should refresh (more than 6 hours since last snapshot)
function shouldRefresh() {
  const snaps = getSnapshots();
  if (snaps.length === 0) return true;
  const last = new Date(snaps[snaps.length - 1].timestamp);
  const hoursAgo = (Date.now() - last.getTime()) / (1000 * 60 * 60);
  return hoursAgo > 6;
}
