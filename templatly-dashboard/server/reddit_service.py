"""
Templatly — Reddit Service
Collects real community insights from design/dev subreddits using public JSON API.
"""
import json
import urllib.request
import time
import re
from datetime import datetime

SUBREDDITS = [
    'webdesign', 'web_design', 'webflow', 'wordpress',
    'saas', 'startups', 'sideproject', 'nextjs',
    'reactjs', 'tailwindcss', 'framer'
]

NICHE_KEYWORDS = {
    'saas': ['saas', 'software as a service', 'subscription', 'micro-saas'],
    'agency': ['agency', 'digital agency', 'web agency', 'marketing agency'],
    'portfolio': ['portfolio', 'personal site', 'resume site', 'cv website'],
    'ecommerce': ['ecommerce', 'e-commerce', 'online store', 'shop', 'shopify'],
    'restaurant': ['restaurant', 'food', 'cafe', 'menu', 'booking'],
    'dashboard': ['dashboard', 'admin panel', 'analytics', 'crm'],
    'landing': ['landing page', 'landing', 'conversion', 'squeeze page'],
    'ai': ['ai', 'artificial intelligence', 'machine learning', 'chatbot', 'gpt'],
    'startup': ['startup', 'mvp', 'launch', 'bootstrapped'],
    'education': ['education', 'lms', 'course', 'learning', 'school'],
    'medical': ['medical', 'health', 'clinic', 'doctor', 'hospital'],
    'realestate': ['real estate', 'property', 'listing', 'rental'],
    'blog': ['blog', 'magazine', 'news', 'content'],
    'nft': ['nft', 'crypto', 'blockchain', 'web3']
}

def detect_niche(text):
    """Detect which niche a post belongs to."""
    text_lower = text.lower()
    scores = {}
    for niche, keywords in NICHE_KEYWORDS.items():
        score = sum(1 for kw in keywords if kw in text_lower)
        if score > 0:
            scores[niche] = score
    if scores:
        return max(scores, key=scores.get)
    return None

def simple_sentiment(text):
    """Basic sentiment analysis without external libs."""
    positive = ['love', 'great', 'awesome', 'amazing', 'best', 'excellent', 'beautiful',
                'perfect', 'recommend', 'good', 'helpful', 'useful', 'clean', 'modern',
                'growing', 'trending', 'opportunity', 'demand']
    negative = ['hate', 'terrible', 'worst', 'ugly', 'bad', 'awful', 'broken',
                'slow', 'expensive', 'overpriced', 'saturated', 'dead', 'dying', 'spam']
    text_lower = text.lower()
    pos = sum(1 for w in positive if w in text_lower)
    neg = sum(1 for w in negative if w in text_lower)
    total = pos + neg
    if total == 0:
        return 'neutral'
    ratio = pos / total
    return 'positive' if ratio > 0.6 else 'negative' if ratio < 0.4 else 'neutral'

def collect_reddit(db):
    """Collect posts from tracked subreddits."""
    start = time.time()
    records = 0
    all_posts = []

    for sub in SUBREDDITS:
        try:
            url = f"https://www.reddit.com/r/{sub}/hot.json?limit=25"
            req = urllib.request.Request(url, headers={
                'User-Agent': 'TemplatlyBot/2.0 (Market Intelligence Research)'
            })
            with urllib.request.urlopen(req, timeout=15) as resp:
                data = json.loads(resp.read().decode('utf-8'))
                posts = data.get('data', {}).get('children', [])

                for post in posts:
                    p = post.get('data', {})
                    if p.get('stickied'):
                        continue
                    post_id = p.get('id', '')
                    title = p.get('title', '')
                    selftext = (p.get('selftext', '') or '')[:2000]
                    full_text = f"{title} {selftext}"
                    niche = detect_niche(full_text)
                    sentiment = simple_sentiment(full_text)

                    db.execute('''INSERT OR REPLACE INTO reddit_posts
                        (id, subreddit, title, selftext, score, num_comments, author,
                         created_utc, url, permalink, detected_niche, sentiment)
                        VALUES (?,?,?,?,?,?,?,?,?,?,?,?)''',
                        (post_id, sub, title, selftext[:500],
                         p.get('score', 0), p.get('num_comments', 0),
                         p.get('author', ''), p.get('created_utc', 0),
                         p.get('url', ''), p.get('permalink', ''),
                         niche, sentiment))
                    records += 1
                    all_posts.append({
                        'subreddit': sub, 'title': title,
                        'score': p.get('score', 0),
                        'comments': p.get('num_comments', 0),
                        'niche': niche, 'sentiment': sentiment
                    })

            time.sleep(1)  # Rate limit
        except Exception as e:
            print(f"  ⚠️ Reddit r/{sub} error: {e}")
            time.sleep(2)

    # Generate trend summaries
    niche_counts = {}
    niche_scores = {}
    niche_sentiment = {}
    for p in all_posts:
        n = p.get('niche')
        if n:
            niche_counts[n] = niche_counts.get(n, 0) + 1
            niche_scores[n] = niche_scores.get(n, [])
            niche_scores[n].append(p['score'])
            niche_sentiment[n] = niche_sentiment.get(n, [])
            niche_sentiment[n].append(1 if p['sentiment'] == 'positive' else -1 if p['sentiment'] == 'negative' else 0)

    period = datetime.now().strftime('%Y-%W')
    for niche, count in niche_counts.items():
        avg_score = sum(niche_scores[niche]) / len(niche_scores[niche])
        sentiment_avg = sum(niche_sentiment[niche]) / len(niche_sentiment[niche])
        db.execute('''INSERT INTO reddit_trends
            (subreddit, topic, mention_count, avg_score, sentiment_score, period)
            VALUES (?,?,?,?,?,?)''',
            ('all', niche, count, round(avg_score, 1), round(sentiment_avg, 2), period))

    db.commit()
    duration = int((time.time() - start) * 1000)
    db.execute(
        'INSERT INTO collection_log (source, status, records_count, duration_ms) VALUES (?,?,?,?)',
        ('reddit', 'success', records, duration)
    )
    db.commit()
    print(f"  ✅ Reddit: {records} posts from {len(SUBREDDITS)} subreddits in {duration}ms")
    return {'posts': len(all_posts), 'niches_detected': len(niche_counts)}

def get_reddit_data(db):
    """Get processed Reddit insights from database."""
    # Top discussed niches
    trends = db.execute('''
        SELECT topic, SUM(mention_count) as mentions, AVG(avg_score) as avg_score,
               AVG(sentiment_score) as sentiment
        FROM reddit_trends
        WHERE collected_at >= datetime('now', '-7 days')
        GROUP BY topic ORDER BY mentions DESC LIMIT 15
    ''').fetchall()

    # Recent hot posts with niche relevance
    hot_posts = db.execute('''
        SELECT subreddit, title, score, num_comments, detected_niche, sentiment
        FROM reddit_posts
        WHERE detected_niche IS NOT NULL
        AND collected_at >= datetime('now', '-3 days')
        ORDER BY score DESC LIMIT 20
    ''').fetchall()

    # Sentiment breakdown
    sentiments = db.execute('''
        SELECT detected_niche, sentiment, COUNT(*) as cnt
        FROM reddit_posts
        WHERE detected_niche IS NOT NULL
        AND collected_at >= datetime('now', '-7 days')
        GROUP BY detected_niche, sentiment
    ''').fetchall()

    return {
        'trends': [dict(r) for r in trends],
        'hot_posts': [dict(r) for r in hot_posts],
        'sentiments': [dict(r) for r in sentiments],
        'subreddits_tracked': len(SUBREDDITS)
    }
