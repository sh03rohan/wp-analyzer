"""
Templatly Intelligence Platform — Database Layer
SQLite database for storing all collected market intelligence data.
"""
import sqlite3
import os
import json
from datetime import datetime

DB_PATH = os.path.join(os.path.dirname(__file__), '..', 'templatly.db')

def get_db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL")
    return conn

def init_db():
    conn = get_db()
    c = conn.cursor()

    # Google Trends data
    c.execute('''CREATE TABLE IF NOT EXISTS google_trends (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        keyword TEXT NOT NULL,
        date TEXT NOT NULL,
        value INTEGER DEFAULT 0,
        is_partial INTEGER DEFAULT 0,
        collected_at TEXT DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(keyword, date)
    )''')

    c.execute('''CREATE TABLE IF NOT EXISTS google_rising (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        keyword TEXT NOT NULL,
        related_query TEXT NOT NULL,
        rise_value TEXT,
        query_type TEXT DEFAULT 'rising',
        collected_at TEXT DEFAULT CURRENT_TIMESTAMP
    )''')

    # Reddit data
    c.execute('''CREATE TABLE IF NOT EXISTS reddit_posts (
        id TEXT PRIMARY KEY,
        subreddit TEXT NOT NULL,
        title TEXT NOT NULL,
        selftext TEXT,
        score INTEGER DEFAULT 0,
        num_comments INTEGER DEFAULT 0,
        author TEXT,
        created_utc REAL,
        url TEXT,
        permalink TEXT,
        detected_niche TEXT,
        sentiment TEXT,
        collected_at TEXT DEFAULT CURRENT_TIMESTAMP
    )''')

    c.execute('''CREATE TABLE IF NOT EXISTS reddit_trends (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        subreddit TEXT NOT NULL,
        topic TEXT NOT NULL,
        mention_count INTEGER DEFAULT 1,
        avg_score REAL DEFAULT 0,
        sentiment_score REAL DEFAULT 0,
        period TEXT,
        collected_at TEXT DEFAULT CURRENT_TIMESTAMP
    )''')

    # GitHub data
    c.execute('''CREATE TABLE IF NOT EXISTS github_repos (
        id INTEGER PRIMARY KEY,
        full_name TEXT NOT NULL,
        description TEXT,
        language TEXT,
        stars INTEGER DEFAULT 0,
        forks INTEGER DEFAULT 0,
        watchers INTEGER DEFAULT 0,
        open_issues INTEGER DEFAULT 0,
        created_at TEXT,
        updated_at TEXT,
        topics TEXT,
        detected_category TEXT,
        growth_score REAL DEFAULT 0,
        collected_at TEXT DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(full_name)
    )''')

    c.execute('''CREATE TABLE IF NOT EXISTS github_trends (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        technology TEXT NOT NULL,
        repo_count INTEGER DEFAULT 0,
        total_stars INTEGER DEFAULT 0,
        avg_growth REAL DEFAULT 0,
        period TEXT,
        collected_at TEXT DEFAULT CURRENT_TIMESTAMP
    )''')

    # Envato data
    c.execute('''CREATE TABLE IF NOT EXISTS envato_niches (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        niche_key TEXT NOT NULL,
        label TEXT NOT NULL,
        total_results INTEGER DEFAULT 0,
        trending_count INTEGER DEFAULT 0,
        trending_pct REAL DEFAULT 0,
        avg_price REAL DEFAULT 0,
        avg_sales INTEGER DEFAULT 0,
        avg_rating REAL DEFAULT 0,
        total_sales INTEGER DEFAULT 0,
        demand_score INTEGER DEFAULT 0,
        competition TEXT,
        collected_at TEXT DEFAULT CURRENT_TIMESTAMP
    )''')

    c.execute('''CREATE TABLE IF NOT EXISTS envato_templates (
        id INTEGER PRIMARY KEY,
        name TEXT NOT NULL,
        niche_key TEXT,
        price REAL,
        sales INTEGER DEFAULT 0,
        rating REAL DEFAULT 0,
        trending INTEGER DEFAULT 0,
        url TEXT,
        author TEXT,
        published_at TEXT,
        updated_at TEXT,
        tags TEXT,
        collected_at TEXT DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(id)
    )''')

    # AI Insights
    c.execute('''CREATE TABLE IF NOT EXISTS ai_insights (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        insight_type TEXT NOT NULL,
        title TEXT NOT NULL,
        content TEXT NOT NULL,
        data_json TEXT,
        score REAL DEFAULT 0,
        generated_at TEXT DEFAULT CURRENT_TIMESTAMP
    )''')

    # Opportunity Scores
    c.execute('''CREATE TABLE IF NOT EXISTS opportunity_scores (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        niche TEXT NOT NULL,
        search_demand REAL DEFAULT 0,
        community_buzz REAL DEFAULT 0,
        competitor_saturation REAL DEFAULT 0,
        sales_trend REAL DEFAULT 0,
        dev_ecosystem REAL DEFAULT 0,
        overall_score REAL DEFAULT 0,
        confidence REAL DEFAULT 0,
        recommendation TEXT,
        calculated_at TEXT DEFAULT CURRENT_TIMESTAMP
    )''')

    # Collection log
    c.execute('''CREATE TABLE IF NOT EXISTS collection_log (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        source TEXT NOT NULL,
        status TEXT DEFAULT 'success',
        records_count INTEGER DEFAULT 0,
        error_msg TEXT,
        duration_ms INTEGER DEFAULT 0,
        collected_at TEXT DEFAULT CURRENT_TIMESTAMP
    )''')

    conn.commit()
    conn.close()
    print("✅ Database initialized")

if __name__ == '__main__':
    init_db()
