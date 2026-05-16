"""
Templatly Intelligence Platform v2.0
Main Flask Server — serves API + Cyberpunk frontend
"""
import os
import sys
import json
import time
import threading
from datetime import datetime
from flask import Flask, jsonify, send_from_directory, request

# Add server dir to path
sys.path.insert(0, os.path.dirname(__file__))

from db import get_db, init_db
from trends_service import collect_trends, get_trend_data, get_full_trends_analysis
from reddit_service import collect_reddit, get_reddit_data
from github_service import collect_github, get_github_data
from envato_service import collect_envato, get_envato_data
from ai_engine import calculate_opportunity_scores, generate_insights, get_ai_data

app = Flask(__name__, static_folder='../public', static_url_path='')
BASE_DIR = os.path.dirname(os.path.dirname(__file__))
collection_status = {'running': False, 'last_run': None, 'progress': '', 'results': {}}

# ─── STATIC FILES ───
@app.route('/')
def index():
    return send_from_directory(os.path.join(BASE_DIR, 'public'), 'index.html')

@app.route('/<path:path>')
def static_files(path):
    return send_from_directory(os.path.join(BASE_DIR, 'public'), path)

# ─── DATA COLLECTION ───
def run_collection():
    """Run full data collection pipeline."""
    global collection_status
    collection_status = {'running': True, 'last_run': None, 'progress': 'Starting...', 'results': {}}
    db = get_db()
    start = time.time()

    try:
        collection_status['progress'] = 'Collecting Envato marketplace data...'
        print("\n📦 Collecting Envato data...")
        r1 = collect_envato(db)
        collection_status['results']['envato'] = r1

        collection_status['progress'] = 'Analyzing Reddit communities...'
        print("💬 Collecting Reddit data...")
        r2 = collect_reddit(db)
        collection_status['results']['reddit'] = r2

        collection_status['progress'] = 'Scanning GitHub ecosystem...'
        print("🐙 Collecting GitHub data...")
        r3 = collect_github(db)
        collection_status['results']['github'] = r3

        collection_status['progress'] = 'Fetching Google Trends...'
        print("📈 Collecting Google Trends...")
        r4 = collect_trends(db)
        collection_status['results']['google_trends'] = {'keywords': len(r4.get('trends', {}))}

        collection_status['progress'] = 'Running AI analysis...'
        print("🤖 Running AI analysis...")
        scores = calculate_opportunity_scores(db)
        insights = generate_insights(db)
        collection_status['results']['ai'] = {'opportunities': len(scores), 'insights': len(insights)}

        duration = round(time.time() - start, 1)
        collection_status['progress'] = f'Complete! ({duration}s)'
        collection_status['last_run'] = datetime.now().isoformat()
        print(f"\n✅ Full collection complete in {duration}s")

    except Exception as e:
        collection_status['progress'] = f'Error: {str(e)}'
        print(f"\n❌ Collection error: {e}")
    finally:
        collection_status['running'] = False
        db.close()

@app.route('/api/collect', methods=['POST'])
def trigger_collection():
    if collection_status['running']:
        return jsonify({'status': 'already_running', 'progress': collection_status['progress']})
    thread = threading.Thread(target=run_collection, daemon=True)
    thread.start()
    return jsonify({'status': 'started'})

@app.route('/api/status')
def get_status():
    db = get_db()
    logs = db.execute('''
        SELECT source, status, records_count, duration_ms, collected_at
        FROM collection_log ORDER BY collected_at DESC LIMIT 20
    ''').fetchall()
    db.close()
    return jsonify({
        'collection': collection_status,
        'logs': [dict(r) for r in logs]
    })

# ─── DATA ENDPOINTS ───
@app.route('/api/dashboard')
def api_dashboard():
    db = get_db()
    envato = get_envato_data(db)
    ai = get_ai_data(db)
    trends = get_trend_data(db)

    # Build stats
    niches = envato.get('niches', [])
    total_templates = sum(n.get('total_results', 0) for n in niches)
    trending_count = sum(n.get('trending_count', 0) for n in niches)
    avg_demand = round(sum(n.get('demand_score', 0) for n in niches) / max(len(niches), 1))
    gap_count = len([n for n in niches if n.get('competition') in ('Low', 'Very Low', 'Medium') and n.get('demand_score', 0) >= avg_demand])

    db.close()
    return jsonify({
        'stats': {
            'total_templates': total_templates,
            'trending': trending_count,
            'avg_demand': avg_demand,
            'gap_opportunities': gap_count,
            'niches_tracked': len(niches),
            'data_sources': 4
        },
        'niches': niches,
        'top_templates': envato.get('top_templates', [])[:10],
        'popular': envato.get('popular', [])[:8],
        'opportunities': ai.get('opportunities', [])[:8],
        'insights': ai.get('insights', [])[:6],
        'trend_keywords': trends.get('trends', [])[:8]
    })

@app.route('/api/trends')
def api_trends():
    db = get_db()
    trends = get_trend_data(db)
    envato = get_envato_data(db)
    db.close()
    return jsonify({
        'google_trends': trends,
        'niches': envato.get('niches', [])
    })

@app.route('/api/google-trends')
def api_google_trends():
    db = get_db()
    data = get_full_trends_analysis(db)
    db.close()
    return jsonify(data)

@app.route('/api/trends-detail')
def api_trends_detail():
    db = get_db()
    trends = get_trend_data(db)
    envato = get_envato_data(db)
    db.close()
    return jsonify({
        'niches': envato.get('niches', [])
    })

@app.route('/api/community')
def api_community():
    db = get_db()
    reddit = get_reddit_data(db)
    db.close()
    return jsonify(reddit)

@app.route('/api/github')
def api_github():
    db = get_db()
    github = get_github_data(db)
    db.close()
    return jsonify(github)

@app.route('/api/competitors')
def api_competitors():
    db = get_db()
    envato = get_envato_data(db)
    db.close()
    return jsonify(envato)

@app.route('/api/opportunities')
def api_opportunities():
    db = get_db()
    ai = get_ai_data(db)
    db.close()
    return jsonify(ai)

@app.route('/api/reports')
def api_reports():
    db = get_db()
    envato = get_envato_data(db)
    ai = get_ai_data(db)
    trends = get_trend_data(db)
    reddit = get_reddit_data(db)
    github = get_github_data(db)

    logs = db.execute('''
        SELECT source, status, records_count, collected_at
        FROM collection_log ORDER BY collected_at DESC LIMIT 20
    ''').fetchall()
    db.close()

    return jsonify({
        'envato': envato,
        'ai': ai,
        'trends': trends,
        'reddit': reddit,
        'github': github,
        'collection_logs': [dict(r) for r in logs]
    })

# ─── INIT ───
if __name__ == '__main__':
    print("\n🚀 Templatly Intelligence Platform v2.0")
    print("=" * 45)
    init_db()

    # Check if we have data, if not trigger first collection
    db = get_db()
    count = db.execute('SELECT COUNT(*) as c FROM envato_niches').fetchone()['c']
    db.close()

    if count == 0:
        print("\n📡 No data found. Starting initial data collection...")
        print("   This will take 1-2 minutes...\n")
        run_collection()
    else:
        print(f"   Found {count} niche records in database")
    port = int(os.environ.get('PORT', 8847))
    print(f"\n🌐 Server running at http://localhost:{port}")
    print("   Press Ctrl+C to stop\n")
    app.run(host='0.0.0.0', port=port, debug=False)
