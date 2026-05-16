"""
Templatly — AI Analysis Engine (WordPress Template Focus)
Generates market intelligence insights from Envato, Google Trends & Reddit data.
No GitHub/dev ecosystem — purely WordPress template business intelligence.
"""
import json
from datetime import datetime

def calculate_opportunity_scores(db):
    """Calculate opportunity scores for each WordPress template niche."""
    envato = db.execute('''
        SELECT niche_key, label, demand_score, competition, total_results,
               trending_pct, avg_price, avg_sales, total_sales
        FROM envato_niches
        WHERE collected_at >= datetime('now', '-1 day')
        GROUP BY niche_key HAVING collected_at = MAX(collected_at)
    ''').fetchall()

    # Reddit community buzz
    reddit_buzz = {}
    for r in db.execute('''
        SELECT topic, SUM(mention_count) as mentions, AVG(sentiment_score) as sentiment
        FROM reddit_trends WHERE collected_at >= datetime('now', '-7 days') GROUP BY topic
    ''').fetchall():
        reddit_buzz[r['topic']] = {'mentions': r['mentions'], 'sentiment': r['sentiment']}

    # Google Trends search interest
    trends_growth = {}
    for r in db.execute('''
        SELECT keyword, AVG(value) as avg_interest
        FROM google_trends WHERE collected_at >= datetime('now', '-7 days') GROUP BY keyword
    ''').fetchall():
        kw = r['keyword'].lower().replace(' template', '').replace(' website', '').strip()
        trends_growth[kw] = r['avg_interest']

    scores = []
    for niche in envato:
        key = niche['niche_key']
        label = niche['label']

        # 1. Search Demand (Google Trends + Envato)
        trend_val = 0
        for tkw, tval in trends_growth.items():
            if tkw in key or key in tkw or any(w in key for w in tkw.split()):
                trend_val = max(trend_val, tval)
        search_demand = min(100, niche['demand_score'] * 0.6 + trend_val * 0.4)

        # 2. Community Buzz (Reddit)
        buzz = reddit_buzz.get(key, {})
        community_score = min(100, buzz.get('mentions', 0) * 10 + (buzz.get('sentiment', 0) + 1) * 25)

        # 3. Competition Saturation
        total = niche['total_results']
        if total > 15000: opp_gap = 15
        elif total > 8000: opp_gap = 30
        elif total > 3000: opp_gap = 50
        elif total > 1000: opp_gap = 70
        elif total > 300: opp_gap = 85
        else: opp_gap = 95
        saturation = 100 - opp_gap

        # 4. Sales Performance
        sales_score = min(100, (niche['avg_sales'] or 0) / 10 + (niche['trending_pct'] or 0) * 2)

        # Overall (no dev ecosystem — replaced with price opportunity)
        price_opp = min(100, (niche['avg_price'] or 0) * 1.5)  # Higher price = more revenue opportunity
        overall = round(
            search_demand * 0.30 +
            community_score * 0.15 +
            opp_gap * 0.25 +
            sales_score * 0.15 +
            price_opp * 0.15
        )
        confidence = min(95, 45 + (15 if trend_val > 0 else 0) + (15 if buzz.get('mentions', 0) > 0 else 0) + 10)

        # WordPress-focused recommendations
        if overall >= 70:
            rec = f"🔥 BUILD NOW: {label} WordPress templates show strong demand ({niche['demand_score']}/100) with {niche['competition'].lower()} competition. Average price ${niche['avg_price']} with {niche['avg_sales']} avg sales per template."
        elif overall >= 55:
            rec = f"📈 GOOD OPPORTUNITY: {label} WordPress templates are selling well. Demand score {niche['demand_score']}/100. {total:,} competitors but room for differentiation at ${niche['avg_price']} average."
        elif overall >= 40:
            rec = f"💡 MODERATE: {label} is a stable WordPress niche with {total:,} templates. Competition is {niche['competition'].lower()}. Focus on unique design to stand out."
        else:
            rec = f"⚠️ SATURATED: {label} has {total:,} templates ({niche['competition']} competition). Only build if you have a truly unique concept and strong design advantage."

        db.execute('''INSERT INTO opportunity_scores
            (niche, search_demand, community_buzz, competitor_saturation,
             sales_trend, dev_ecosystem, overall_score, confidence, recommendation)
            VALUES (?,?,?,?,?,?,?,?,?)''',
            (key, round(search_demand), round(community_score), round(saturation),
             round(sales_score), round(price_opp), overall, confidence, rec))
        scores.append({
            'niche': key, 'label': label,
            'search_demand': round(search_demand),
            'community_buzz': round(community_score),
            'saturation': round(saturation),
            'sales_trend': round(sales_score),
            'price_opportunity': round(price_opp),
            'overall': overall, 'confidence': confidence,
            'recommendation': rec
        })

    db.commit()
    return sorted(scores, key=lambda x: x['overall'], reverse=True)

def generate_insights(db):
    """Generate WordPress template market insights."""
    insights = []

    # Top opportunity
    opps = db.execute('''
        SELECT * FROM opportunity_scores
        WHERE calculated_at >= datetime('now', '-1 day')
        GROUP BY niche HAVING calculated_at = MAX(calculated_at)
        ORDER BY overall_score DESC
    ''').fetchall()

    if opps and len(opps) > 0:
        top = opps[0]
        insights.append({
            'type': 'top_opportunity', 'icon': '🎯',
            'title': f"🔥 Top Niche: {top['niche'].replace('_',' ').title()} Templates",
            'content': top['recommendation'],
            'score': top['overall_score']
        })

    # Community insight
    hot = db.execute('''
        SELECT topic, SUM(mention_count) as total, AVG(sentiment_score) as sentiment
        FROM reddit_trends WHERE collected_at >= datetime('now', '-7 days')
        GROUP BY topic ORDER BY total DESC LIMIT 1
    ''').fetchone()
    if hot:
        sent = 'positive' if hot['sentiment'] > 0.2 else 'negative' if hot['sentiment'] < -0.2 else 'neutral'
        insights.append({
            'type': 'community', 'icon': '💬',
            'title': f"💬 Trending Discussion: {hot['topic'].title()} Templates",
            'content': f"{hot['topic'].title()} WordPress templates are being heavily discussed online with {hot['total']} mentions this week. Community sentiment is {sent} — indicating {'growing interest' if sent == 'positive' else 'mixed feelings' if sent == 'neutral' else 'challenges'}.",
            'score': min(100, hot['total'] * 10)
        })

    # Search demand insight
    kw = db.execute('''
        SELECT keyword, AVG(value) as avg_val FROM google_trends
        WHERE collected_at >= datetime('now', '-7 days')
        GROUP BY keyword ORDER BY avg_val DESC LIMIT 1
    ''').fetchone()
    if kw:
        insights.append({
            'type': 'search_demand', 'icon': '📈',
            'title': f"📈 Search Demand: {kw['keyword'].title()}",
            'content': f'"{kw["keyword"]}" has the highest Google search interest (score: {round(kw["avg_val"])}). People are actively searching for these templates — Templatly should prioritize this category.',
            'score': round(kw['avg_val'])
        })

    # Pricing insight
    niches = db.execute('''
        SELECT label, avg_price, avg_sales, competition FROM envato_niches
        WHERE collected_at >= datetime('now', '-1 day')
        GROUP BY niche_key HAVING collected_at = MAX(collected_at)
        ORDER BY avg_price DESC LIMIT 1
    ''').fetchone()
    if niches:
        insights.append({
            'type': 'pricing', 'icon': '💰',
            'title': f"💰 Revenue Opportunity: {niches['label']}",
            'content': f"{niches['label']} templates command the highest average price at ${niches['avg_price']} with {niches['avg_sales']} avg sales. Competition is {niches['competition'].lower()} — a strong revenue opportunity.",
            'score': min(100, int(niches['avg_price'] * 1.5))
        })

    for ins in insights:
        db.execute('INSERT INTO ai_insights (insight_type,title,content,data_json,score) VALUES (?,?,?,?,?)',
            (ins['type'], ins['title'], ins['content'], json.dumps(ins), ins['score']))
    db.commit()
    return insights

def get_ai_data(db):
    """Get AI analysis results."""
    opps = db.execute('''
        SELECT * FROM opportunity_scores
        WHERE calculated_at >= datetime('now', '-1 day')
        GROUP BY niche HAVING calculated_at = MAX(calculated_at)
        ORDER BY overall_score DESC
    ''').fetchall()

    insights = db.execute('''
        SELECT * FROM ai_insights
        WHERE generated_at >= datetime('now', '-1 day')
        ORDER BY score DESC LIMIT 10
    ''').fetchall()

    return {
        'opportunities': [dict(r) for r in opps],
        'insights': [dict(r) for r in insights]
    }
