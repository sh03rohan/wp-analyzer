"""
Templatly — Envato Service
Fetches real marketplace data from Envato Market API.
"""
import json
import urllib.request
import time
from datetime import datetime

ENVATO_TOKEN = 'DHs6wEAukK6swxOTPYkMOsnNqb128144'
BASE_URL = 'https://api.envato.com/v1'

NICHES = {
    'agency': {'term': 'agency', 'label': 'Agency'},
    'portfolio': {'term': 'portfolio', 'label': 'Portfolio'},
    'restaurant': {'term': 'restaurant', 'label': 'Restaurant'},
    'ecommerce': {'term': 'ecommerce', 'label': 'E-commerce'},
    'saas': {'term': 'saas', 'label': 'SaaS'},
    'dashboard': {'term': 'dashboard admin', 'label': 'Dashboard'},
    'landing': {'term': 'landing page', 'label': 'Landing Page'},
    'education': {'term': 'education lms', 'label': 'Education'},
    'realestate': {'term': 'real estate', 'label': 'Real Estate'},
    'blog': {'term': 'blog magazine', 'label': 'Blog/Magazine'},
    'medical': {'term': 'medical health', 'label': 'Medical'},
    'ai': {'term': 'ai startup', 'label': 'AI Startup'},
    'nft': {'term': 'nft crypto', 'label': 'NFT'},
    'finance': {'term': 'finance banking', 'label': 'Finance'}
}

def envato_fetch(endpoint):
    """Fetch from Envato API with auth."""
    url = f"{BASE_URL}/{endpoint}"
    req = urllib.request.Request(url, headers={
        'Authorization': f'Bearer {ENVATO_TOKEN}',
        'User-Agent': 'TemplatlyBot/2.0'
    })
    with urllib.request.urlopen(req, timeout=15) as resp:
        return json.loads(resp.read().decode('utf-8'))

def collect_envato(db):
    """Collect niche data from Envato."""
    start = time.time()
    records = 0

    for key, niche in NICHES.items():
        try:
            data = envato_fetch(f"discovery/search/search/item?site=themeforest.net&term={urllib.request.quote(niche['term'])}&sort_by=relevance&page_size=30")
            matches = data.get('matches', [])
            total = data.get('total_hits', 0)

            trending_count = 0
            prices = []
            sales_list = []
            ratings = []
            total_sales = 0

            for item in matches:
                price = float(item.get('price_cents', 0)) / 100
                num_sales = item.get('number_of_sales', 0)
                rating = item.get('rating', {}).get('rating', 0)
                is_trending = item.get('trending', False)

                prices.append(price)
                sales_list.append(num_sales)
                ratings.append(rating)
                total_sales += num_sales
                if is_trending:
                    trending_count += 1

                # Store individual template
                db.execute('''INSERT OR REPLACE INTO envato_templates
                    (id, name, niche_key, price, sales, rating, trending, url, author, tags)
                    VALUES (?,?,?,?,?,?,?,?,?,?)''',
                    (item.get('id', 0), item.get('name', ''), key, price, num_sales,
                     rating, int(is_trending),
                     item.get('url', ''), item.get('author_username', ''),
                     json.dumps(item.get('tags', []))))
                records += 1

            avg_price = round(sum(prices) / max(len(prices), 1), 2)
            avg_sales = round(sum(sales_list) / max(len(sales_list), 1))
            avg_rating = round(sum(ratings) / max(len(ratings), 1), 2)
            trending_pct = round((trending_count / max(len(matches), 1)) * 100)

            # Demand score calculation
            search_vol = min(total / 200, 1)
            trend_ratio = trending_pct / 100
            price_factor = min(avg_price / 80, 1)
            demand = 20 + round(75 * (0.4 * search_vol + 0.3 * trend_ratio + 0.3 * price_factor))
            demand = max(20, min(95, demand))

            # Competition level
            if total > 10000:
                competition = 'Very High'
            elif total > 3000:
                competition = 'High'
            elif total > 800:
                competition = 'Medium'
            elif total > 200:
                competition = 'Low'
            else:
                competition = 'Very Low'

            db.execute('''INSERT INTO envato_niches
                (niche_key, label, total_results, trending_count, trending_pct,
                 avg_price, avg_sales, avg_rating, total_sales, demand_score, competition)
                VALUES (?,?,?,?,?,?,?,?,?,?,?)''',
                (key, niche['label'], total, trending_count, trending_pct,
                 avg_price, avg_sales, avg_rating, total_sales, demand, competition))
            records += 1

            time.sleep(0.5)
        except Exception as e:
            print(f"  ⚠️ Envato {key} error: {e}")
            time.sleep(2)

    db.commit()
    duration = int((time.time() - start) * 1000)
    db.execute(
        'INSERT INTO collection_log (source, status, records_count, duration_ms) VALUES (?,?,?,?)',
        ('envato', 'success', records, duration)
    )
    db.commit()
    print(f"  ✅ Envato: {records} records in {duration}ms")
    return {'niches': len(NICHES), 'templates': records}

def get_envato_data(db):
    """Get latest Envato data from database."""
    niches = db.execute('''
        SELECT * FROM envato_niches
        WHERE collected_at >= datetime('now', '-1 day')
        GROUP BY niche_key
        HAVING collected_at = MAX(collected_at)
        ORDER BY demand_score DESC
    ''').fetchall()

    top_templates = db.execute('''
        SELECT name, niche_key, price, sales, rating, trending, url, author
        FROM envato_templates
        WHERE collected_at >= datetime('now', '-1 day')
        ORDER BY sales DESC LIMIT 30
    ''').fetchall()

    popular = db.execute('''
        SELECT name, niche_key, price, sales, rating, url
        FROM envato_templates
        WHERE trending = 1
        AND collected_at >= datetime('now', '-1 day')
        ORDER BY sales DESC LIMIT 10
    ''').fetchall()

    return {
        'niches': [dict(r) for r in niches],
        'top_templates': [dict(r) for r in top_templates],
        'popular': [dict(r) for r in popular]
    }
