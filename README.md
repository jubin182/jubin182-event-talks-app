# BigQuery Release Radar 🔍📡

BigQuery Release Radar is a responsive web application built with a Python Flask backend and a plain vanilla HTML, CSS, and JavaScript frontend. It aggregates, parses, filters, and shares official Google Cloud BigQuery release updates.

---

## ✨ Features

- **Granular Update Decomposition**: Breaks down daily release entries into individual, clean update cards grouped by category (`Feature`, `Issue`, `Announcement`, etc.).
- **Live Metrics Dashboard**: Aggregates totals and category breakdowns in real-time. Click any stat card to filter the feed.
- **Advanced Filtering & Full-Text Search**: Filter notes by tags, sort by dates, and perform case-insensitive keyword searches with a safe DOM walker that highlights matching terms.
- **X/Twitter Composer Modal**: A custom pre-formatted Tweet preview modal with a live SVG progress ring showing character limits, with copy-to-clipboard and open-in-tab actions.
- **In-Memory Cache**: Built-in 5-minute cache with a force-refresh capability to keep network calls optimized.

---

## 🛠️ Tech Stack

- **Backend**: Python 3, Flask, `requests`, `feedparser`, `beautifulsoup4`
- **Frontend**: Vanilla HTML5, Vanilla CSS3 (Custom Design System, variables, transitions), Vanilla ES6 JavaScript (DOM APIs, TreeWalker API)

---

## 📁 Repository Structure

```text
bq-release-notes/
├── app.py                  # Flask Web Server & Feed Parser
├── templates/
│   └── index.html          # Web Dashboard Interface Layout
├── static/
│   ├── css/
│   │   └── style.css       # Visual Design System (Dark Theme, Transitions)
│   └── js/
│       └── main.js         # Client Application Logic (APIs, Walkers, Composer)
├── requirements.txt        # Python Packages Setup
├── .gitignore              # Version Control Ignore Rules
└── README.md               # Project Documentation
```

---

## 🚀 Getting Started

Follow these steps to run the application locally on your machine:

### 1. Clone & Navigate
Navigate into your project folder:
```powershell
cd C:\Users\taman\agy-cli-projects\bq-release-notes
```

### 2. Install Dependencies
Install the required packages using pip:
```powershell
pip install -r requirements.txt
```

### 3. Run the Flask Server
Boot up the development server:
```powershell
python app.py
```

### 4. Open the App
Open your browser and navigate to:
👉 **[http://127.0.0.1:5000](http://127.0.0.1:5000)**

---

## 🔍 Code Overview

- **Backend ([app.py](file:///C:/Users/taman/agy-cli-projects/bq-release-notes/app.py))**: Handles routes, fetches the XML feed from Google, segments composite entries using `BeautifulSoup`, and maintains a short-term memory cache.
- **Frontend Logic ([main.js](file:///C:/Users/taman/agy-cli-projects/bq-release-notes/static/js/main.js))**: Dispatches AJAX calls, updates stat numbers, performs deep-text searching with `TreeWalker`, and manages the Twitter Web Intent generator.
- **Styles ([style.css](file:///C:/Users/taman/agy-cli-projects/bq-release-notes/static/css/style.css))**: Implements HSL color tokens, responsive breakpoints, animations (spinners, slide-ups), and card styles.
