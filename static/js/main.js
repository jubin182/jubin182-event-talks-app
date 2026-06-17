/**
 * BigQuery Release Radar - Client Application Logic
 */

document.addEventListener('DOMContentLoaded', () => {
    // State Variables
    let allReleases = [];
    let filteredReleases = [];
    let activeFilter = 'All';
    let activeSearch = '';
    let activeSort = 'newest';
    let isFetching = false;
    let selectedRelease = null;

    // DOM Elements
    const refreshBtn = document.getElementById('refreshBtn');
    const retryBtn = document.getElementById('retryBtn');
    const resetFiltersBtn = document.getElementById('resetFiltersBtn');
    const exportCsvBtn = document.getElementById('exportCsvBtn');
    const backToTopBtn = document.getElementById('backToTopBtn');
    const resultsTally = document.getElementById('resultsTally');
    
    // Search & Filter elements
    const searchInput = document.getElementById('searchInput');
    const clearSearchBtn = document.getElementById('clearSearchBtn');
    const categoryTabs = document.getElementById('categoryTabs');
    const sortOrderSelect = document.getElementById('sortOrder');
    
    // Feed States
    const loadingState = document.getElementById('loadingState');
    const errorState = document.getElementById('errorState');
    const errorMessage = document.getElementById('errorMessage');
    const emptyState = document.getElementById('emptyState');
    const releasesList = document.getElementById('releasesList');
    
    // Stats Elements
    const statTotal = document.getElementById('statTotal');
    const statFeatures = document.getElementById('statFeatures');
    const statAnnouncements = document.getElementById('statAnnouncements');
    const statIssues = document.getElementById('statIssues');
    const statCards = document.querySelectorAll('.stat-card');
    
    // Cache Info
    const cacheInfo = document.getElementById('cacheInfo');

    // Theme Toggle
    const themeToggleBtn = document.getElementById('themeToggleBtn');

    // Tweet Modal Elements
    const tweetModal = document.getElementById('tweetModal');
    const closeModalBtn = document.getElementById('closeModalBtn');
    const tweetTextarea = document.getElementById('tweetTextarea');
    const charCounter = document.getElementById('charCounter');
    const progressRingCircle = document.getElementById('progressRingCircle');
    const copyTweetBtn = document.getElementById('copyTweetBtn');
    const postTweetBtn = document.getElementById('postTweetBtn');
    const charCountWarning = document.getElementById('charCountWarning');
    const autoTrimBtn = document.getElementById('autoTrimBtn');
    let previouslyFocusedElement = null;

    // Progress Ring settings (Radius: 10, Circumference: ~62.83)
    const ringRadius = 10;
    const ringCircumference = 2 * Math.PI * ringRadius;
    if (progressRingCircle) {
        progressRingCircle.style.strokeDasharray = `${ringCircumference} ${ringCircumference}`;
        progressRingCircle.style.strokeDashoffset = ringCircumference;
    }

    // Theme Switcher Initialization
    const currentTheme = localStorage.getItem('theme');
    if (currentTheme === 'light') {
        document.body.classList.add('light-theme');
    }

    // Initialize application
    fetchReleaseNotes(false);

    // ==========================================================================
    // Event Listeners
    // ==========================================================================
    
    // Refresh handlers
    refreshBtn.addEventListener('click', () => fetchReleaseNotes(true));
    retryBtn.addEventListener('click', () => fetchReleaseNotes(true));

    // Theme Switcher Handler
    if (themeToggleBtn) {
        themeToggleBtn.addEventListener('click', () => {
            document.body.classList.toggle('light-theme');
            let theme = 'dark';
            if (document.body.classList.contains('light-theme')) {
                theme = 'light';
            }
            localStorage.setItem('theme', theme);
        });
    }
    
    // Search input
    searchInput.addEventListener('input', (e) => {
        activeSearch = e.target.value;
        toggleClearSearchButton();
        applyFiltersAndSort();
    });
    
    clearSearchBtn.addEventListener('click', () => {
        searchInput.value = '';
        activeSearch = '';
        toggleClearSearchButton();
        applyFiltersAndSort();
        searchInput.focus();
    });

    // Category Tabs filtering
    categoryTabs.addEventListener('click', (e) => {
        const tab = e.target.closest('.tab-btn');
        if (!tab) return;
        
        // Remove active class from all tabs
        categoryTabs.querySelectorAll('.tab-btn').forEach(btn => {
            btn.classList.remove('active');
            btn.setAttribute('aria-selected', 'false');
        });
        
        // Add active class to clicked tab
        tab.classList.add('active');
        tab.setAttribute('aria-selected', 'true');
        
        activeFilter = tab.dataset.filter;
        applyFiltersAndSort();
    });

    // Stat cards click to filter
    statCards.forEach(card => {
        card.addEventListener('click', () => {
            const filter = card.dataset.category;
            const targetTab = categoryTabs.querySelector(`[data-filter="${filter}"]`);
            if (targetTab) {
                targetTab.click();
                targetTab.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
            }
        });
    });

    // Reset filters empty state button
    resetFiltersBtn.addEventListener('click', () => {
        searchInput.value = '';
        activeSearch = '';
        toggleClearSearchButton();
        
        const allTab = categoryTabs.querySelector('[data-filter="All"]');
        if (allTab) allTab.click();
    });

    // Sort order selection
    sortOrderSelect.addEventListener('change', (e) => {
        activeSort = e.target.value;
        applyFiltersAndSort();
    });

    if (exportCsvBtn) {
        exportCsvBtn.addEventListener('click', exportToCSV);
    }

    // Back to top scroll handler
    if (backToTopBtn) {
        window.addEventListener('scroll', () => {
            if (window.scrollY > 300) {
                backToTopBtn.classList.add('visible');
            } else {
                backToTopBtn.classList.remove('visible');
            }
        });

        backToTopBtn.addEventListener('click', () => {
            window.scrollTo({ top: 0, behavior: 'smooth' });
        });
    }

    // Auto-Trim handler
    if (autoTrimBtn) {
        autoTrimBtn.addEventListener('click', () => {
            if (!selectedRelease) return;
            
            const categoryLabel = selectedRelease.category.toUpperCase();
            const link = selectedRelease.link;
            const hashtags = "#BigQuery #GoogleCloud";
            
            const metaPrefix = `BigQuery ${categoryLabel} (${selectedRelease.date}): `;
            const metaSuffix = `\n\nRead more: ${link}\n${hashtags}`;
            
            const metaLength = metaPrefix.length + metaSuffix.length;
            const availableBodySpace = 280 - metaLength - 2; // -2 for quotes
            
            if (availableBodySpace > 0) {
                let bodyText = selectedRelease.text_content;
                bodyText = bodyText.substring(0, availableBodySpace - 3) + '...';
                tweetTextarea.value = `${metaPrefix}"${bodyText}"${metaSuffix}`;
                updateCharCounter();
            }
        });
    }

    // Focus trapping inside Tweet Modal
    tweetModal.addEventListener('keydown', (e) => {
        if (e.key !== 'Tab') return;
        
        const focusableElements = tweetModal.querySelectorAll(
            'a[href], area[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), button:not([disabled]), iframe, object, embed, [tabindex="0"], [contenteditable]'
        );
        const firstElement = focusableElements[0];
        const lastElement = focusableElements[focusableElements.length - 1];
        
        if (e.shiftKey) { // Shift + Tab
            if (document.activeElement === firstElement) {
                lastElement.focus();
                e.preventDefault();
            }
        } else { // Tab
            if (document.activeElement === lastElement) {
                firstElement.focus();
                e.preventDefault();
            }
        }
    });

    // Tweet modal close handlers
    closeModalBtn.addEventListener('click', closeTweetModal);
    tweetModal.addEventListener('click', (e) => {
        if (e.target === tweetModal) closeTweetModal();
    });
    
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && !tweetModal.classList.contains('hidden')) {
            closeTweetModal();
        }
    });

    // Tweet text area input counter
    tweetTextarea.addEventListener('input', updateCharCounter);

    // Copy tweet text to clipboard
    copyTweetBtn.addEventListener('click', copyTweetToClipboard);

    // Post to Twitter Intent
    postTweetBtn.addEventListener('click', postTweet);

    // ==========================================================================
    // Fetch and Process Release Notes
    // ==========================================================================
    
    async function fetchReleaseNotes(forceRefresh = false) {
        if (isFetching) return;
        
        isFetching = true;
        refreshBtn.classList.add('spinning');
        refreshBtn.disabled = true;
        
        // Show loading, hide others
        loadingState.classList.remove('hidden');
        errorState.classList.add('hidden');
        emptyState.classList.add('hidden');
        releasesList.classList.add('hidden');
        if (resultsTally) resultsTally.classList.add('hidden');

        try {
            const response = await fetch(`/api/releases?refresh=${forceRefresh}`);
            if (!response.ok) {
                throw new Error(`Server returned HTTP ${response.status}`);
            }
            
            const result = await response.json();
            
            if (result.status === 'success' || result.status === 'warning') {
                allReleases = result.data || [];
                
                // Show warn msg in console if any
                if (result.message) {
                    console.warn(result.message);
                }
                
                // Update Cache Time display
                if (result.last_fetched) {
                    const fetchDate = new Date(result.last_fetched);
                    const formattedTime = fetchDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
                    const formattedDate = fetchDate.toLocaleDateString();
                    cacheInfo.textContent = `Last synced: ${formattedDate} at ${formattedTime} (${result.source === 'cache' ? 'cached' : 'live feed'})`;
                } else {
                    cacheInfo.textContent = '';
                }
                
                // Update aggregate stats
                calculateStats();
                
                // Filter and Render
                applyFiltersAndSort();
            } else {
                throw new Error(result.message || 'Unknown backend error');
            }
        } catch (err) {
            console.error('Error fetching release notes:', err);
            errorMessage.textContent = err.message || 'A network error occurred. Please verify your connection.';
            errorState.classList.remove('hidden');
            loadingState.classList.add('hidden');
        } finally {
            isFetching = false;
            refreshBtn.classList.remove('spinning');
            refreshBtn.disabled = false;
        }
    }

    // Helper to calculate totals for each category
    function calculateStats() {
        const counts = {
            total: allReleases.length,
            features: 0,
            announcements: 0,
            issues: 0
        };

        allReleases.forEach(item => {
            const cat = item.category.toLowerCase();
            if (cat === 'feature') {
                counts.features++;
            } else if (cat === 'announcement') {
                counts.announcements++;
            } else if (cat === 'issue' || cat === 'fix' || cat === 'deprecated') {
                counts.issues++;
            }
        });

        // Update DOM elements
        statTotal.textContent = counts.total;
        statFeatures.textContent = counts.features;
        statAnnouncements.textContent = counts.announcements;
        statIssues.textContent = counts.issues;
    }

    // Toggle search clear button visibility
    function toggleClearSearchButton() {
        if (activeSearch.length > 0) {
            clearSearchBtn.style.display = 'block';
        } else {
            clearSearchBtn.style.display = 'none';
        }
    }

    // ==========================================================================
    // Filter and Sort Engine
    // ==========================================================================
    
    function applyFiltersAndSort() {
        // Filter by category
        filteredReleases = allReleases.filter(item => {
            // Category Filter
            let matchesCategory = false;
            if (activeFilter === 'All') {
                matchesCategory = true;
            } else if (activeFilter === 'Issue') {
                // Combine Issues and Fixes under same filter
                matchesCategory = (item.category.toLowerCase() === 'issue' || item.category.toLowerCase() === 'fix');
            } else {
                matchesCategory = item.category.toLowerCase() === activeFilter.toLowerCase();
            }

            // Search Query Filter
            let matchesSearch = true;
            if (activeSearch.trim() !== '') {
                const query = activeSearch.toLowerCase().trim();
                const inTitle = item.date.toLowerCase().includes(query);
                const inCategory = item.category.toLowerCase().includes(query);
                const inBody = item.text_content.toLowerCase().includes(query);
                matchesSearch = (inTitle || inCategory || inBody);
            }

            return matchesCategory && matchesSearch;
        });

        // Sort by Date
        filteredReleases.sort((a, b) => {
            const dateA = new Date(a.date_iso || a.date);
            const dateB = new Date(b.date_iso || b.date);
            
            if (activeSort === 'newest') {
                return dateB - dateA;
            } else {
                return dateA - dateB;
            }
        });

        renderReleases();

        // Update query results tally
        if (resultsTally) {
            if (activeSearch.trim() !== '' || activeFilter !== 'All') {
                resultsTally.classList.remove('hidden');
                const count = filteredReleases.length;
                const filterText = activeFilter === 'All' ? 'updates' : `${activeFilter.toLowerCase()} updates`;
                const searchQueryText = activeSearch.trim() !== '' ? ` matching "${activeSearch}"` : '';
                resultsTally.textContent = `Found ${count} ${filterText}${searchQueryText}`;
            } else {
                resultsTally.classList.add('hidden');
            }
        }
    }

    // ==========================================================================
    // Render HTML Cards
    // ==========================================================================
    
    function renderReleases() {
        loadingState.classList.add('hidden');
        
        if (filteredReleases.length === 0) {
            releasesList.classList.add('hidden');
            emptyState.classList.remove('hidden');
            if (resultsTally) resultsTally.classList.add('hidden');
            return;
        }

        emptyState.classList.add('hidden');
        releasesList.innerHTML = '';
        releasesList.classList.remove('hidden');

        filteredReleases.forEach((item, index) => {
            const card = document.createElement('article');
            card.className = 'release-card';
            card.style.animationDelay = `${index * 0.05}s`; // staggered slide-in

            // Determine badge category class
            let badgeClass = 'badge-fallback';
            const catLower = item.category.toLowerCase();
            if (catLower === 'feature') badgeClass = 'badge-feature';
            else if (catLower === 'issue' || catLower === 'fix') badgeClass = 'badge-issue';
            else if (catLower === 'announcement') badgeClass = 'badge-announcement';
            else if (catLower === 'changed') badgeClass = 'badge-changed';
            else if (catLower === 'deprecated') badgeClass = 'badge-deprecated';

            card.innerHTML = `
                <div class="card-header">
                    <div class="card-meta">
                        <span class="category-badge ${badgeClass}">${item.category}</span>
                        <span class="card-date">${item.date}</span>
                    </div>
                    <div class="card-actions">
                        <button class="btn-tweet-action" title="Compose Tweet for this Update" data-id="${item.id}">
                            <svg class="action-icon" fill="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2005/svg">
                                <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
                            </svg>
                            <span>Tweet</span>
                        </button>
                        <button class="btn-copy-card-action" title="Copy release note text" data-id="${item.id}">
                            <svg class="action-icon" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2005/svg">
                                <path d="M16 1H4c-1.1 0-2 .9-2 2v14h2V3h12V1zm3 4H8c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h11c1.1 0 2-.9 2-2V7c0-1.1-.9-2-2-2zm0 16H8V7h11v14z" fill="currentColor"/>
                            </svg>
                            <span>Copy</span>
                        </button>
                        <a href="${item.link}" target="_blank" rel="noopener noreferrer" class="btn-link-action" title="View official release notes">
                            <svg class="action-icon" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2005/svg">
                                <path d="M19 19H5V5h7V3H5c-1.11 0-2 .9-2 2v14c0 1.1.89 2 2 2h14c1.1 0 2-.9 2-2v-7h-2v7zM14 3v2h3.59l-9.83 9.83 1.41 1.41L19 6.41V10h2V3h-7z" fill="currentColor"/>
                            </svg>
                            <span>Open Docs</span>
                        </a>
                    </div>
                </div>
                <div class="card-body">
                    ${item.content}
                </div>
            `;

            // Highlight matches if search is active
            if (activeSearch.trim() !== '') {
                const bodyContainer = card.querySelector('.card-body');
                highlightText(bodyContainer, activeSearch);
            }

            // Set event listener for Tweeting
            const tweetBtn = card.querySelector('.btn-tweet-action');
            tweetBtn.addEventListener('click', () => openTweetModal(item));

            // Set event listener for Copying
            const copyBtn = card.querySelector('.btn-copy-card-action');
            copyBtn.addEventListener('click', async () => {
                try {
                    await navigator.clipboard.writeText(item.text_content);
                    const btnSpan = copyBtn.querySelector('span');
                    btnSpan.textContent = 'Copied!';
                    copyBtn.disabled = true;
                    setTimeout(() => {
                        btnSpan.textContent = 'Copy';
                        copyBtn.disabled = false;
                    }, 2000);
                } catch (err) {
                    console.error('Failed to copy: ', err);
                }
            });

            releasesList.appendChild(card);
        });
    }

    // Safe DOM text node highlight walker
    function highlightText(element, query) {
        if (!query || query.trim() === '') return;
        
        const escapedQuery = escapeRegExp(query.trim());
        const regex = new RegExp(`(${escapedQuery})`, 'gi');
        
        const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT, null, false);
        const textNodes = [];
        let node;
        
        while (node = walker.nextNode()) {
            // Check if parent element is NOT a script, style or code block to keep it cleaner
            const parentName = node.parentNode.nodeName.toLowerCase();
            if (parentName !== 'script' && parentName !== 'style' && parentName !== 'mark') {
                textNodes.push(node);
            }
        }
        
        textNodes.forEach(node => {
            const val = node.nodeValue;
            if (val.match(regex)) {
                const span = document.createElement('span');
                span.innerHTML = val.replace(regex, '<mark>$1</mark>');
                node.parentNode.replaceChild(span, node);
            }
        });
    }

    // Helper to escape regex special characters
    function escapeRegExp(string) {
        return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    }

    // ==========================================================================
    // Tweet Composer Modal Management
    // ==========================================================================
    
    function openTweetModal(item) {
        selectedRelease = item;
        
        // Format initial tweet body text
        const categoryLabel = item.category.toUpperCase();
        
        // Construct basic items
        const link = item.link;
        const hashtags = "#BigQuery #GoogleCloud";
        
        // We calculate max text length before truncation.
        // Total tweet max: 280
        // Structure: "BigQuery [CAT] ({date}): {body} {link} {hashtags}"
        const metaPrefix = `BigQuery ${categoryLabel} (${item.date}): `;
        const metaSuffix = `\n\nRead more: ${link}\n${hashtags}`;
        
        const metaLength = metaPrefix.length + metaSuffix.length;
        const availableBodySpace = 280 - metaLength;
        
        let bodyText = item.text_content;
        if (bodyText.length > availableBodySpace) {
            // Truncate text content with ellipsis
            bodyText = bodyText.substring(0, availableBodySpace - 3) + '...';
        }
        
        const fullTweet = `${metaPrefix}"${bodyText}"${metaSuffix}`;
        
        tweetTextarea.value = fullTweet;
        tweetModal.classList.remove('hidden');
        tweetModal.setAttribute('aria-hidden', 'false');
        
        updateCharCounter();
        
        // Save current focus for trapping / restoring
        previouslyFocusedElement = document.activeElement;
        
        // Focus textarea and set cursor at end
        tweetTextarea.focus();
        tweetTextarea.setSelectionRange(0, 0); // focus start or end
    }

    function closeTweetModal() {
        tweetModal.classList.add('hidden');
        tweetModal.setAttribute('aria-hidden', 'true');
        selectedRelease = null;
        
        // Restore copy button text
        copyTweetBtn.querySelector('span').textContent = 'Copy Text';
        copyTweetBtn.disabled = false;
        
        // Restore focus
        if (previouslyFocusedElement && previouslyFocusedElement.focus) {
            previouslyFocusedElement.focus();
        }
    }

    function updateCharCounter() {
        const text = tweetTextarea.value;
        const textLength = text.length;
        
        charCounter.textContent = `${textLength} / 280`;
        
        // Update circular indicator
        if (progressRingCircle) {
            const percentage = Math.min(textLength / 280, 1);
            const offset = ringCircumference - (percentage * ringCircumference);
            progressRingCircle.style.strokeDashoffset = offset;
            
            // Change color depending on length
            if (textLength > 280) {
                progressRingCircle.style.stroke = '#ef4444'; // Red
                charCounter.style.color = '#ef4444';
                charCountWarning.classList.remove('hidden');
                if (autoTrimBtn) autoTrimBtn.classList.remove('hidden');
                postTweetBtn.disabled = true;
            } else if (textLength > 250) {
                progressRingCircle.style.stroke = '#f59e0b'; // Amber
                charCounter.style.color = '#f59e0b';
                charCountWarning.classList.add('hidden');
                if (autoTrimBtn) autoTrimBtn.classList.add('hidden');
                postTweetBtn.disabled = false;
            } else {
                progressRingCircle.style.stroke = '#3b82f6'; // Blue
                charCounter.style.color = 'var(--text-secondary)';
                charCountWarning.classList.add('hidden');
                if (autoTrimBtn) autoTrimBtn.classList.add('hidden');
                postTweetBtn.disabled = false;
            }
        }
    }

    async function copyTweetToClipboard() {
        const text = tweetTextarea.value;
        try {
            await navigator.clipboard.writeText(text);
            const btnSpan = copyTweetBtn.querySelector('span');
            btnSpan.textContent = 'Copied!';
            copyTweetBtn.disabled = true;
            
            setTimeout(() => {
                btnSpan.textContent = 'Copy Text';
                copyTweetBtn.disabled = false;
            }, 2500);
        } catch (err) {
            console.error('Failed to copy text: ', err);
            alert('Failed to copy to clipboard. Please select the text and copy manually.');
        }
    }

    function postTweet() {
        const text = tweetTextarea.value;
        if (text.length > 280) {
            alert('Tweet exceeds the 280 character limit. Please shorten it first.');
            return;
        }
        
        const twitterIntentUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`;
        window.open(twitterIntentUrl, '_blank', 'noopener,noreferrer');
        closeTweetModal();
    }

    function exportToCSV() {
        if (filteredReleases.length === 0) {
            alert('No records available to export.');
            return;
        }

        // CSV feedback
        const btnSpan = exportCsvBtn.querySelector('span');
        const originalText = btnSpan.textContent;
        btnSpan.textContent = 'Exported!';
        exportCsvBtn.disabled = true;

        // Headers
        const headers = ['Date', 'Category', 'Update Content', 'Link'];
        
        // Rows
        const rows = filteredReleases.map(item => [
            item.date,
            item.category,
            item.text_content,
            item.link
        ]);

        // Construct CSV string
        const csvContent = [
            headers.join(','),
            ...rows.map(row => row.map(val => {
                // Escape double quotes and wrap in double quotes
                const escaped = String(val).replace(/"/g, '""');
                return `"${escaped}"`;
            }).join(','))
        ].join('\n');

        // Create blob and download
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        
        // Custom filename showing date/category if filtered
        let filename = 'bigquery_release_notes';
        if (activeFilter !== 'All') {
            filename += `_${activeFilter.toLowerCase()}`;
        }
        if (activeSearch.trim() !== '') {
            filename += '_filtered';
        }
        filename += '.csv';

        link.setAttribute('href', url);
        link.setAttribute('download', filename);
        link.style.visibility = 'hidden';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);

        setTimeout(() => {
            btnSpan.textContent = originalText;
            exportCsvBtn.disabled = false;
        }, 2000);
    }
});
