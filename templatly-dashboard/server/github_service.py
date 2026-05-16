"""
Templatly — GitHub Service
Tracks trending repos, frameworks, and tech stacks from GitHub public API.
"""
import json
import urllib.request
import time
from datetime import datetime, timedelta

SEARCH_QUERIES = [
    'template website stars:>50',
    'saas boilerplate stars:>100',
    'dashboard template stars:>50',
    'landing page template stars:>30',
    'nextjs starter stars:>100',
    'tailwindcss template stars:>50',
    'react admin dashboard stars:>100',
    'portfolio website stars:>30',
    'ai starter kit stars:>50',
    'framer template stars:>20'
]

TECH_CATEGORIES = {
    'nextjs': ['next.js', 'nextjs', 'next-js', 'vercel'],
    'tailwind': ['tailwind', 'tailwindcss', 'tailwind-css'],
    'react': ['react', 'reactjs', 'react-js'],
    'vue': ['vue', 'vuejs', 'nuxt'],
    'svelte': ['svelte', 'sveltekit'],
    'astro': ['astro', 'astrojs'],
    'typescript': ['typescript', 'tsx'],
    'ai_ml': ['openai', 'gpt', 'langchain', 'ai', 'machine-learning', 'llm'],
    'saas': ['saas', 'subscription', 'stripe', 'billing'],
    'dashboard': ['dashboard', 'admin', 'analytics', 'crm']
}

def detect_tech_category(repo):
    """Detect technology category from repo data."""
    text = f"{repo.get('full_name', '')} {repo.get('description', '')} {' '.join(repo.get('topics', []))}".lower()
    lang = (repo.get('language') or '').lower()
    scores = {}
    for cat, keywords in TECH_CATEGORIES.items():
        score = sum(1 for kw in keywords if kw in text)
        if score > 0:
            scores[cat] = score
    if scores:
        return max(scores, key=scores.get)
    if lang in ['typescript', 'javascript']:
        return 'react'
    return 'other'

def collect_github(db):
    """Collect trending repos from GitHub."""
    start = time.time()
    records = 0
    all_repos = []

    for query in SEARCH_QUERIES:
        try:
            encoded = urllib.request.quote(query)
            url = f"https://api.github.com/search/repositories?q={encoded}&sort=updated&order=desc&per_page=15"
            req = urllib.request.Request(url, headers={
                'User-Agent': 'TemplatlyBot/2.0',
                'Accept': 'application/vnd.github.v3+json'
            })
            with urllib.request.urlopen(req, timeout=15) as resp:
                data = json.loads(resp.read().decode('utf-8'))
                items = data.get('items', [])

                for repo in items:
                    topics = repo.get('topics', [])
                    category = detect_tech_category(repo)
                    # Growth score = stars + forks*2 + watchers
                    growth = repo.get('stargazers_count', 0) + repo.get('forks_count', 0) * 2

                    db.execute('''INSERT OR REPLACE INTO github_repos
                        (id, full_name, description, language, stars, forks, watchers,
                         open_issues, created_at, updated_at, topics, detected_category, growth_score)
                        VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)''',
                        (repo['id'], repo['full_name'],
                         (repo.get('description') or '')[:500],
                         repo.get('language', ''),
                         repo.get('stargazers_count', 0),
                         repo.get('forks_count', 0),
                         repo.get('watchers_count', 0),
                         repo.get('open_issues_count', 0),
                         repo.get('created_at', ''),
                         repo.get('updated_at', ''),
                         json.dumps(topics),
                         category, growth))
                    records += 1
                    all_repos.append({
                        'name': repo['full_name'],
                        'stars': repo.get('stargazers_count', 0),
                        'category': category,
                        'language': repo.get('language', '')
                    })

            time.sleep(3)  # GitHub rate limit: 10 req/min unauthenticated
        except Exception as e:
            print(f"  ⚠️ GitHub search error: {e}")
            time.sleep(5)

    # Generate tech trend summaries
    tech_counts = {}
    tech_stars = {}
    for r in all_repos:
        cat = r['category']
        tech_counts[cat] = tech_counts.get(cat, 0) + 1
        tech_stars[cat] = tech_stars.get(cat, 0) + r['stars']

    period = datetime.now().strftime('%Y-%W')
    for tech, count in tech_counts.items():
        db.execute('''INSERT INTO github_trends
            (technology, repo_count, total_stars, avg_growth, period)
            VALUES (?,?,?,?,?)''',
            (tech, count, tech_stars[tech],
             round(tech_stars[tech] / max(count, 1), 1), period))

    db.commit()
    duration = int((time.time() - start) * 1000)
    db.execute(
        'INSERT INTO collection_log (source, status, records_count, duration_ms) VALUES (?,?,?,?)',
        ('github', 'success', records, duration)
    )
    db.commit()
    print(f"  ✅ GitHub: {records} repos, {len(tech_counts)} tech categories in {duration}ms")
    return {'repos': records, 'categories': len(tech_counts)}

def get_github_data(db):
    """Get processed GitHub insights from database."""
    # Tech trend summary
    tech_trends = db.execute('''
        SELECT technology, SUM(repo_count) as repos, SUM(total_stars) as stars,
               AVG(avg_growth) as avg_growth
        FROM github_trends
        WHERE collected_at >= datetime('now', '-7 days')
        GROUP BY technology ORDER BY stars DESC
    ''').fetchall()

    # Top repos
    top_repos = db.execute('''
        SELECT full_name, description, language, stars, forks, detected_category, topics
        FROM github_repos
        WHERE collected_at >= datetime('now', '-7 days')
        ORDER BY stars DESC LIMIT 20
    ''').fetchall()

    # Recently updated (active development)
    active = db.execute('''
        SELECT full_name, stars, forks, detected_category, updated_at
        FROM github_repos
        WHERE collected_at >= datetime('now', '-7 days')
        ORDER BY updated_at DESC LIMIT 15
    ''').fetchall()

    return {
        'tech_trends': [dict(r) for r in tech_trends],
        'top_repos': [dict(r) for r in top_repos],
        'active_repos': [dict(r) for r in active],
        'total_tracked': len(top_repos)
    }
