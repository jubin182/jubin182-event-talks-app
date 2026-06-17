import os
import requests
import feedparser
from bs4 import BeautifulSoup
from flask import Flask, jsonify, render_template, request
from datetime import datetime

app = Flask(__name__)

# Simple in-memory cache to avoid spamming the feed URL
cache = {
    "data": None,
    "last_fetched": None
}

CACHE_TIMEOUT_SECONDS = 300  # 5 minutes cache

def parse_release_notes(xml_content):
    """
    Parses the BigQuery release notes XML feed and extracts individual updates
    from entries that contain multiple h3 elements.
    """
    feed = feedparser.parse(xml_content)
    parsed_updates = []
    
    # We assign a unique ID to each update for easy referencing on the frontend
    update_counter = 1
    
    for entry in feed.entries:
        date_str = entry.get('title', 'Unknown Date')
        updated_iso = entry.get('updated', '')
        link = entry.get('link', 'https://cloud.google.com/bigquery/docs/release-notes')
        
        # Extract HTML content
        content_html = ""
        if 'content' in entry and len(entry.content) > 0:
            content_html = entry.content[0].value
        elif 'summary' in entry:
            content_html = entry.summary
            
        if not content_html:
            continue
            
        soup = BeautifulSoup(content_html, 'html.parser')
        headers = soup.find_all('h3')
        
        if not headers:
            # Fallback if no h3 categories are present
            text_content = soup.get_text().strip()
            parsed_updates.append({
                'id': f"update_{update_counter}",
                'date': date_str,
                'date_iso': updated_iso,
                'category': 'Update',
                'content': str(soup),
                'text_content': text_content,
                'link': link
            })
            update_counter += 1
        else:
            # Extract content associated with each h3 header
            for header in headers:
                category = header.get_text().strip()
                
                # Gather siblings until the next h3 tag
                sibling_html = []
                sibling = header.next_sibling
                while sibling and sibling.name != 'h3':
                    if sibling.name:
                        # Ensure internal links are absolute or open in new tab
                        for a in sibling.find_all('a'):
                            if a.get('href') and a['href'].startswith('/'):
                                a['href'] = 'https://cloud.google.com' + a['href']
                            a['target'] = '_blank'
                            a['rel'] = 'noopener noreferrer'
                        sibling_html.append(str(sibling))
                    elif isinstance(sibling, str) and sibling.strip():
                        # Preserve non-empty text nodes
                        sibling_html.append(sibling)
                    sibling = sibling.next_sibling
                
                html_body = "".join(sibling_html).strip()
                # Use a fresh parser to extract text representation
                text_body = BeautifulSoup(html_body, 'html.parser').get_text().strip()
                
                # Construct a deep link to this specific section if possible
                header_id = header.get('id') or category.lower()
                deep_link = f"{link}#{header_id}" if '#' not in link else link
                
                parsed_updates.append({
                    'id': f"update_{update_counter}",
                    'date': date_str,
                    'date_iso': updated_iso,
                    'category': category,
                    'content': html_body,
                    'text_content': text_body,
                    'link': link # Use standard link as deep links are sometimes unreliable
                })
                update_counter += 1
                
    return parsed_updates

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/releases')
def get_releases():
    force_refresh = request.args.get('refresh', 'false').lower() == 'true'
    now = datetime.now()
    
    # Check cache
    if not force_refresh and cache["data"] and cache["last_fetched"]:
        elapsed = (now - cache["last_fetched"]).total_seconds()
        if elapsed < CACHE_TIMEOUT_SECONDS:
            return jsonify({
                "status": "success",
                "source": "cache",
                "last_fetched": cache["last_fetched"].isoformat(),
                "data": cache["data"]
            })
            
    # Fetch from source
    feed_url = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"
    try:
        headers = {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
        }
        response = requests.get(feed_url, headers=headers, timeout=15)
        response.raise_for_status()
        
        updates = parse_release_notes(response.content)
        
        # Update cache
        cache["data"] = updates
        cache["last_fetched"] = now
        
        return jsonify({
            "status": "success",
            "source": "network",
            "last_fetched": now.isoformat(),
            "data": updates
        })
        
    except requests.exceptions.RequestException as e:
        # Fallback to cache if available on failure
        if cache["data"]:
            return jsonify({
                "status": "warning",
                "message": f"Failed to fetch live feed: {str(e)}. Returning cached data.",
                "source": "cache_fallback",
                "last_fetched": cache["last_fetched"].isoformat() if cache["last_fetched"] else None,
                "data": cache["data"]
            })
        return jsonify({
            "status": "error",
            "message": f"Failed to retrieve release notes: {str(e)}"
        }), 500

if __name__ == '__main__':
    app.run(debug=True, host='127.0.0.1', port=5000)
