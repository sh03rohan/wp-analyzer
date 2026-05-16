"""
WP Analyzer — Google Trends Intelligence Service
Fetches comprehensive Google Trends data for WordPress template keywords.
Includes regional data, related queries, seasonal analysis, and predictions.
"""
import json
import time
from datetime import datetime

KEYWORDS = [
    "WordPress template", "WordPress theme", "SaaS website template",
    "AI startup website", "restaurant website template",
    "booking website template", "ecommerce template",
    "education website template", "LMS template", "agency website template",
    "medical website template", "real estate website template",
    "business website template", "portfolio template",
    "blog template", "Elementor template", "Gutenberg template",
    "dashboard UI template"
]

NICHE_MAP = {
    'wordpress': 'WordPress', 'saas': 'SaaS', 'ai startup': 'AI Startup',
    'restaurant': 'Restaurant', 'booking': 'Booking', 'ecommerce': 'E-commerce',
    'education': 'Education', 'lms': 'LMS/Education', 'agency': 'Agency',
    'medical': 'Medical', 'real estate': 'Real Estate', 'business': 'Business',
    'portfolio': 'Portfolio', 'blog': 'Blog', 'elementor': 'Elementor',
    'gutenberg': 'Gutenberg', 'dashboard': 'Dashboard'
}

def collect_trends(db):
    """Collect Google Trends data for all tracked keywords."""
    try:
        from pytrends.request import TrendReq
        pytrends = TrendReq(hl='en-US', tz=360, timeout=(10, 25))
        results = {'interest': [], 'rising': [], 'top': [], 'regional': []}
        start = time.time()
        records = 0

        for i in range(0, len(KEYWORDS), 5):
            batch = KEYWORDS[i:i+5]
            try:
                pytrends.build_payload(batch, cat=0, timeframe='today 3-m')

                # Interest over time
                interest = pytrends.interest_over_time()
                if not interest.empty:
                    for kw in batch:
                        if kw in interest.columns:
                            for date, row in interest.iterrows():
                                date_str = date.strftime('%Y-%m-%d')
                                val = int(row[kw])
                                partial = int(row.get('isPartial', False))
                                db.execute(
                                    'INSERT OR REPLACE INTO google_trends (keyword, date, value, is_partial) VALUES (?,?,?,?)',
                                    (kw, date_str, val, partial))
                                records += 1
                                results['interest'].append({'keyword': kw, 'date': date_str, 'value': val})

                # Related queries
                try:
                    related = pytrends.related_queries()
                    for kw in batch:
                        if kw in related and related[kw]:
                            for qtype in ['rising', 'top']:
                                qdata = related[kw].get(qtype)
                                if qdata is not None and not qdata.empty:
                                    for _, row in qdata.head(5).iterrows():
                                        q = str(row.get('query', ''))
                                        v = str(row.get('value', ''))
                                        db.execute(
                                            'INSERT INTO google_rising (keyword, related_query, rise_value, query_type) VALUES (?,?,?,?)',
                                            (kw, q, v, qtype))
                                        results[qtype if qtype == 'rising' else 'top'].append({'keyword': kw, 'query': q, 'value': v})
                                        records += 1
                except Exception:
                    pass

                # Regional interest
                try:
                    regional = pytrends.interest_by_region(resolution='COUNTRY', inc_low_vol=False, inc_geo_code=True)
                    if not regional.empty:
                        for kw in batch:
                            if kw in regional.columns:
                                top_regions = regional[kw].sort_values(ascending=False).head(10)
                                for geo, val in top_regions.items():
                                    if val > 0:
                                        results['regional'].append({'keyword': kw, 'country': geo, 'value': int(val)})
                except Exception:
                    pass

                time.sleep(2)
            except Exception as e:
                print(f"  ⚠️ Trends batch error: {e}")
                time.sleep(5)

        db.commit()
        duration = int((time.time() - start) * 1000)
        db.execute('INSERT INTO collection_log (source, status, records_count, duration_ms) VALUES (?,?,?,?)',
            ('google_trends', 'success', records, duration))
        db.commit()
        print(f"  ✅ Google Trends: {records} records in {duration}ms")
        return results

    except ImportError:
        print("  ⚠️ pytrends not installed, using fallback")
        return collect_trends_fallback(db)
    except Exception as e:
        print(f"  ❌ Google Trends error: {e}")
        db.execute('INSERT INTO collection_log (source, status, error_msg) VALUES (?,?,?)',
            ('google_trends', 'error', str(e)))
        db.commit()
        return collect_trends_fallback(db)

def collect_trends_fallback(db):
    """Fallback when pytrends rate-limited."""
    import urllib.request
    results = {'interest': [], 'rising': []}
    records = 0
    start = time.time()
    for kw in KEYWORDS[:8]:
        try:
            url = f"https://trends.google.com/trends/api/autocomplete/{kw.replace(' ', '%20')}?hl=en-US"
            req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'})
            with urllib.request.urlopen(req, timeout=10) as resp:
                raw = resp.read().decode('utf-8')
                if raw.startswith(')]}\','):
                    raw = raw[5:]
                data = json.loads(raw)
                for t in data.get('default', {}).get('topics', [])[:3]:
                    results['rising'].append({'keyword': kw, 'query': t.get('title', ''), 'value': t.get('mid', '')})
                    records += 1
            time.sleep(1)
        except Exception:
            pass
    duration = int((time.time() - start) * 1000)
    db.execute('INSERT INTO collection_log (source, status, records_count, duration_ms) VALUES (?,?,?,?)',
        ('google_trends_fallback', 'success', records, duration))
    db.commit()
    print(f"  ✅ Google Trends (fallback): {records} records in {duration}ms")
    return results

def get_trend_data(db):
    """Get processed trend data from database."""
    rows = db.execute('''
        SELECT keyword, date, value FROM google_trends
        WHERE collected_at >= datetime('now', '-7 days')
        ORDER BY keyword, date
    ''').fetchall()

    trends = {}
    for r in rows:
        kw = r['keyword']
        if kw not in trends:
            trends[kw] = {'keyword': kw, 'dates': [], 'values': [], 'growth': 0}
        trends[kw]['dates'].append(r['date'])
        trends[kw]['values'].append(r['value'])

    for kw, data in trends.items():
        vals = data['values']
        if len(vals) >= 2:
            recent = sum(vals[-3:]) / min(3, len(vals[-3:]))
            older = sum(vals[:3]) / min(3, len(vals[:3]))
            data['growth'] = round(((recent - older) / max(older, 1)) * 100, 1) if older > 0 else 0
            data['current'] = vals[-1]
            data['avg'] = round(sum(vals) / len(vals), 1)

    rising = db.execute('''
        SELECT keyword, related_query, rise_value, query_type FROM google_rising
        WHERE collected_at >= datetime('now', '-7 days')
        ORDER BY collected_at DESC LIMIT 60
    ''').fetchall()

    return {
        'trends': list(trends.values()),
        'rising': [dict(r) for r in rising if r['query_type'] == 'rising'],
        'top_queries': [dict(r) for r in rising if r['query_type'] == 'top'],
        'keywords_tracked': len(trends),
        'total_datapoints': len(rows)
    }

def get_full_trends_analysis(db):
    """Get comprehensive trends analysis for the dedicated Google Trends page."""
    base = get_trend_data(db)
    trends_list = base.get('trends', [])

    # 1. Monthly demand overview — sort by current value
    monthly_demand = sorted(
        [t for t in trends_list if t.get('avg', 0) > 0],
        key=lambda x: x.get('avg', 0), reverse=True
    )

    # 2. Category rankings with growth
    rankings = []
    for t in sorted(trends_list, key=lambda x: x.get('avg', 0), reverse=True):
        kw = t['keyword']
        niche_label = kw
        for key, label in NICHE_MAP.items():
            if key in kw.lower():
                niche_label = label
                break
        rankings.append({
            'keyword': kw,
            'label': niche_label,
            'avg_interest': t.get('avg', 0),
            'current': t.get('current', 0),
            'growth': t.get('growth', 0),
            'datapoints': len(t.get('values', []))
        })

    # 3. Search intent clusters
    rising = base.get('rising', [])
    top_queries = base.get('top_queries', [])
    intent_clusters = {}
    for r in rising + top_queries:
        parent = r.get('keyword', '')
        for key, label in NICHE_MAP.items():
            if key in parent.lower():
                if label not in intent_clusters:
                    intent_clusters[label] = []
                intent_clusters[label].append({
                    'query': r.get('related_query', ''),
                    'value': r.get('rise_value', ''),
                    'type': r.get('query_type', 'rising')
                })
                break

    # 4. Predictions — based on growth trajectory
    predictions = []
    for r in rankings:
        growth = r['growth']
        avg = r['avg_interest']
        if growth > 15:
            predictions.append({
                'niche': r['label'], 'growth': growth, 'avg': avg,
                'confidence': min(90, 50 + int(growth * 0.5)),
                'prediction': f"🔥 {r['label']} templates are surging with {growth}% growth. Expect continued high demand over the next 60 days.",
                'level': 'high', 'direction': 'up'
            })
        elif growth > 5:
            predictions.append({
                'niche': r['label'], 'growth': growth, 'avg': avg,
                'confidence': min(75, 40 + int(growth * 0.8)),
                'prediction': f"📈 {r['label']} is showing steady upward momentum ({growth}% growth). Good time to invest in this category.",
                'level': 'medium', 'direction': 'up'
            })
        elif growth < -10:
            predictions.append({
                'niche': r['label'], 'growth': growth, 'avg': avg,
                'confidence': min(80, 45 + abs(int(growth * 0.5))),
                'prediction': f"⚠️ {r['label']} demand is declining ({growth}%). Consider deprioritizing or finding a unique angle.",
                'level': 'declining', 'direction': 'down'
            })
        elif avg > 50:
            predictions.append({
                'niche': r['label'], 'growth': growth, 'avg': avg,
                'confidence': 60,
                'prediction': f"💡 {r['label']} maintains strong baseline interest (avg: {avg}). Stable demand with consistent opportunity.",
                'level': 'stable', 'direction': 'stable'
            })
    predictions.sort(key=lambda x: x['confidence'], reverse=True)

    # 5. Seasonal patterns
    all_data = db.execute('''
        SELECT keyword, date, value FROM google_trends ORDER BY keyword, date
    ''').fetchall()
    seasonal = {}
    for r in all_data:
        month = r['date'][5:7]
        kw = r['keyword']
        if kw not in seasonal:
            seasonal[kw] = {}
        if month not in seasonal[kw]:
            seasonal[kw][month] = []
        seasonal[kw][month].append(r['value'])

    seasonal_insights = []
    month_names = ['','Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']
    for kw, months in seasonal.items():
        label = kw
        for key, lbl in NICHE_MAP.items():
            if key in kw.lower():
                label = lbl
                break
        month_avgs = {}
        for m, vals in months.items():
            month_avgs[m] = round(sum(vals) / len(vals), 1)
        if month_avgs:
            peak_month = max(month_avgs, key=month_avgs.get)
            low_month = min(month_avgs, key=month_avgs.get)
            seasonal_insights.append({
                'keyword': label,
                'peak_month': month_names[int(peak_month)] if peak_month.isdigit() else peak_month,
                'peak_value': month_avgs[peak_month],
                'low_month': month_names[int(low_month)] if low_month.isdigit() else low_month,
                'low_value': month_avgs[low_month],
                'monthly_data': month_avgs
            })

    # 6. AI insights
    ai_insights = []
    if rankings:
        top = rankings[0]
        ai_insights.append({
            'icon': '🔥', 'type': 'demand',
            'title': f"Highest Search Demand: {top['label']}",
            'content': f"{top['label']} templates have the highest Google search interest with an average score of {top['avg_interest']}. This category leads in user demand.",
        })
    growing = [r for r in rankings if r['growth'] > 10]
    if growing:
        names = ', '.join([g['label'] for g in growing[:3]])
        ai_insights.append({
            'icon': '📈', 'type': 'growth',
            'title': 'Fastest Growing Categories',
            'content': f"{names} are showing the strongest growth momentum. Templatly should prioritize building premium templates in these categories.",
        })
    declining = [r for r in rankings if r['growth'] < -5]
    if declining:
        names = ', '.join([d['label'] for d in declining[:3]])
        ai_insights.append({
            'icon': '⚠️', 'type': 'warning',
            'title': 'Declining Interest Detected',
            'content': f"{names} are showing declining search interest. Consider reducing investment in these categories or finding differentiation strategies.",
        })
    stable_high = [r for r in rankings if r['avg_interest'] > 40 and abs(r['growth']) < 5]
    if stable_high:
        names = ', '.join([s['label'] for s in stable_high[:3]])
        ai_insights.append({
            'icon': '💡', 'type': 'recommendation',
            'title': 'Stable High-Demand Niches',
            'content': f"{names} maintain consistently high search interest. These are safe categories for premium template development with reliable demand.",
        })

    return {
        'overview': {
            'keywords_tracked': base['keywords_tracked'],
            'total_datapoints': base['total_datapoints'],
            'rising_count': len(base['rising']),
            'growing_count': len([r for r in rankings if r['growth'] > 5]),
            'declining_count': len([r for r in rankings if r['growth'] < -5])
        },
        'monthly_demand': monthly_demand,
        'rankings': rankings,
        'rising_searches': base['rising'][:20],
        'top_queries': base.get('top_queries', [])[:20],
        'intent_clusters': intent_clusters,
        'predictions': predictions[:10],
        'seasonal': seasonal_insights,
        'ai_insights': ai_insights,
        'raw_trends': trends_list
    }
