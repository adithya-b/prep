/* ===== CONTENT AUTHORING PAGE ===== */
const Author = (() => {
  const API_KEY_STORAGE = 'anthropic_key';
  const TOPICS_STORAGE_KEY = 'topics_data';

  const SYSTEM_PROMPT = `You are a content structuring assistant for a coding interview prep app. Transform the raw content into a structured JSON object for learning a coding problem. Output ONLY valid JSON with no explanation, no markdown fences, no preamble. Use exactly this schema: { id: kebab-case slug, title: problem name with LC number if applicable, why_learn: 1-2 sentences on interview relevance, core_idea: 3-5 sentence explanation of the approach (no code here), difficulty: integer 1 to 5, tags: array of category strings, prereqs: array of topic id strings this builds on (can be empty), pattern: { name: the algorithmic pattern name, signals: array of 3-5 recognition signals that tell you this pattern applies, description: 2-3 sentences on when and why to apply this pattern }, approach: array of 4-6 step strings describing the thinking process before coding, solution: { code: complete Java solution as a string with newlines, notes: array of 2-3 key insights about the code, time: time complexity string like O(M×N), time_why: brief explanation, space: space complexity string, space_why: brief explanation }, trace: { input: visual representation of example input, steps: array of objects each with action string state string and detail string showing variable state at each step of execution, output: final result string }, flashcards: array of at least 6 objects each with q and a focused on complexity edge cases and debugging, interview: { prompt: a mock interview prompt asking the learner to explain their solution, tips: array of 4-6 key points an interviewer expects to hear, follow_ups: array of 3-4 objects each with q and a representing common follow-up questions } }`;

  let structuredJson = null;
  let activeTab = 'json';
  let isStreaming = false;

  function getApiKey() {
    return localStorage.getItem(API_KEY_STORAGE) || '';
  }

  function saveApiKey(key) {
    localStorage.setItem(API_KEY_STORAGE, key);
  }

  function maskKey(key) {
    if (!key || key.length < 8) return '****';
    return '****' + key.slice(-4);
  }

  function render(app) {
    const hasKey = !!getApiKey();

    app.innerHTML = `
      <div class="author-page">
        <button class="back-btn" id="author-back">Home</button>
        <h1>Content Authoring</h1>

        <!-- API Key Row -->
        <div class="api-key-row" id="api-key-section">
          <label>Anthropic API Key:</label>
          ${hasKey ? `
            <span class="api-key-saved">${maskKey(getApiKey())}</span>
            <button class="btn btn-outline btn-sm" id="change-key-btn">Change</button>
          ` : `
            <input type="password" id="api-key-input" placeholder="sk-ant-..." value="">
            <button class="btn btn-primary btn-sm" id="save-key-btn">Save</button>
          `}
        </div>

        <!-- Two-panel layout -->
        <div class="author-panels">
          <!-- Left Panel: Raw content -->
          <div class="author-panel">
            <h2>Raw Content</h2>
            <textarea id="raw-content" placeholder="Paste your raw content here — notes, articles, anything."></textarea>
            <div class="author-actions">
              <button class="btn btn-primary" id="structure-btn" ${!hasKey ? 'disabled' : ''}>
                Structure with Claude
              </button>
            </div>
          </div>

          <!-- Right Panel: Output -->
          <div class="author-panel">
            <div class="tab-bar">
              <button class="tab-btn ${activeTab === 'json' ? 'active' : ''}" data-tab="json">JSON</button>
              <button class="tab-btn ${activeTab === 'preview' ? 'active' : ''}" data-tab="preview">Preview</button>
            </div>
            <div class="tab-content">
              <div id="tab-json" style="display: ${activeTab === 'json' ? 'block' : 'none'};">
                <textarea id="json-editor" placeholder="Structured JSON will appear here...">${structuredJson ? JSON.stringify(structuredJson, null, 2) : ''}</textarea>
                <div id="streaming-status"></div>
              </div>
              <div id="tab-preview" style="display: ${activeTab === 'preview' ? 'block' : 'none'};">
                <div class="preview-container" id="preview-content">
                  <p style="color: var(--text-muted); font-size: 0.9rem;">Structure content first, then preview here.</p>
                </div>
              </div>
            </div>
            <div class="author-actions">
              <button class="btn btn-success" id="add-to-app-btn" ${!structuredJson ? 'disabled' : ''}>
                Add to App
              </button>
            </div>
            <div id="add-status"></div>
          </div>
        </div>
      </div>
    `;

    bindEvents();
  }

  function bindEvents() {
    // Back
    document.getElementById('author-back').addEventListener('click', () => {
      App.navigate('#/');
    });

    // API key save
    const saveBtn = document.getElementById('save-key-btn');
    if (saveBtn) {
      saveBtn.addEventListener('click', () => {
        const input = document.getElementById('api-key-input');
        const key = input.value.trim();
        if (key) {
          saveApiKey(key);
          render(document.getElementById('app'));
        }
      });
    }

    // API key change
    const changeBtn = document.getElementById('change-key-btn');
    if (changeBtn) {
      changeBtn.addEventListener('click', () => {
        localStorage.removeItem(API_KEY_STORAGE);
        render(document.getElementById('app'));
      });
    }

    // Tab switching
    document.querySelectorAll('.tab-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        activeTab = btn.getAttribute('data-tab');
        document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        document.getElementById('tab-json').style.display = activeTab === 'json' ? 'block' : 'none';
        document.getElementById('tab-preview').style.display = activeTab === 'preview' ? 'block' : 'none';

        if (activeTab === 'preview') {
          renderPreview();
        }
      });
    });

    // Structure with Claude
    document.getElementById('structure-btn').addEventListener('click', handleStructure);

    // Add to App
    document.getElementById('add-to-app-btn').addEventListener('click', handleAddToApp);

    // JSON editor manual edits
    const jsonEditor = document.getElementById('json-editor');
    if (jsonEditor) {
      jsonEditor.addEventListener('input', () => {
        try {
          structuredJson = JSON.parse(jsonEditor.value);
          document.getElementById('add-to-app-btn').disabled = false;
        } catch {
          structuredJson = null;
          document.getElementById('add-to-app-btn').disabled = true;
        }
      });
    }
  }

  async function handleStructure() {
    const rawContent = document.getElementById('raw-content').value.trim();
    if (!rawContent) return;

    const apiKey = getApiKey();
    if (!apiKey) return;

    const btn = document.getElementById('structure-btn');
    btn.disabled = true;
    btn.textContent = 'Processing...';
    isStreaming = true;

    const statusEl = document.getElementById('streaming-status');
    statusEl.innerHTML = '<div class="streaming-indicator"><div class="dot"></div> Streaming response from Claude...</div>';

    const jsonEditor = document.getElementById('json-editor');
    jsonEditor.value = '';

    // Switch to JSON tab
    activeTab = 'json';
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
    document.querySelector('[data-tab="json"]').classList.add('active');
    document.getElementById('tab-json').style.display = 'block';
    document.getElementById('tab-preview').style.display = 'none';

    try {
      const response = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': apiKey,
          'anthropic-version': '2023-06-01',
          'anthropic-dangerous-direct-browser-access': 'true'
        },
        body: JSON.stringify({
          model: 'claude-sonnet-4-6',
          max_tokens: 4096,
          system: SYSTEM_PROMPT,
          messages: [
            { role: 'user', content: rawContent }
          ],
          stream: true
        })
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`API error ${response.status}: ${errorText}`);
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let fullText = '';
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            const data = line.slice(6).trim();
            if (data === '[DONE]') continue;
            try {
              const event = JSON.parse(data);
              if (event.type === 'content_block_delta' && event.delta && event.delta.text) {
                fullText += event.delta.text;
                jsonEditor.value = fullText;
                jsonEditor.scrollTop = jsonEditor.scrollHeight;
              }
            } catch { /* skip malformed events */ }
          }
        }
      }

      // Try to parse
      try {
        // Clean up if there are markdown fences
        let cleaned = fullText.trim();
        if (cleaned.startsWith('```')) {
          cleaned = cleaned.replace(/^```(?:json)?\n?/, '').replace(/\n?```$/, '');
        }
        structuredJson = JSON.parse(cleaned);
        jsonEditor.value = JSON.stringify(structuredJson, null, 2);
        statusEl.innerHTML = '<div class="status-msg success">JSON parsed successfully.</div>';
        document.getElementById('add-to-app-btn').disabled = false;
      } catch (parseErr) {
        statusEl.innerHTML = '<div class="status-msg error">Could not parse response as JSON. Please edit manually.</div>';
        structuredJson = null;
        document.getElementById('add-to-app-btn').disabled = true;
      }

    } catch (err) {
      statusEl.innerHTML = `<div class="status-msg error">Error: ${err.message}</div>`;
    }

    btn.disabled = false;
    btn.textContent = 'Structure with Claude';
    isStreaming = false;
  }

  function renderPreview() {
    const container = document.getElementById('preview-content');
    if (!structuredJson) {
      container.innerHTML = '<p style="color: var(--text-muted); font-size: 0.9rem;">No valid JSON to preview. Structure or paste content first.</p>';
      return;
    }

    // Render all 6 modes using the same renderers
    container.innerHTML = '';

    const topic = structuredJson;

    // Why learn banner
    const banner = document.createElement('div');
    banner.className = 'why-learn-banner';
    banner.innerHTML = `
      <div class="label">Why learn this?</div>
      <p>${escHtml(topic.why_learn || '')}</p>
    `;
    container.appendChild(banner);

    // Title
    const title = document.createElement('h2');
    title.style.cssText = 'font-size: 1.1rem; margin-bottom: 16px;';
    title.textContent = topic.title || 'Untitled';
    container.appendChild(title);

    // Core idea
    const coreSection = document.createElement('div');
    coreSection.className = 'mode-card';
    coreSection.innerHTML = `<h3>Core Idea</h3><p>${escHtml(topic.core_idea || '')}</p>`;
    container.appendChild(coreSection);

    // Each mode
    Modes.modeKeys.forEach(key => {
      const section = document.createElement('div');
      section.style.marginTop = '12px';
      container.appendChild(section);
      Modes.renderMode(key, topic, section, { preview: true });
    });
  }

  function escHtml(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }

  function handleAddToApp() {
    if (!structuredJson) return;

    // Also try re-parsing from editor in case of manual edits
    const editorVal = document.getElementById('json-editor').value;
    try {
      structuredJson = JSON.parse(editorVal);
    } catch {
      document.getElementById('add-status').innerHTML =
        '<div class="status-msg error">Invalid JSON in editor. Fix it and try again.</div>';
      return;
    }

    // Load current topics from localStorage
    let currentTopics = [];
    const stored = localStorage.getItem(TOPICS_STORAGE_KEY);
    if (stored) {
      try {
        currentTopics = JSON.parse(stored);
      } catch { currentTopics = []; }
    }

    // Check for duplicate ID
    const existingIndex = currentTopics.findIndex(t => t.id === structuredJson.id);
    if (existingIndex >= 0) {
      currentTopics[existingIndex] = structuredJson;
    } else {
      currentTopics.push(structuredJson);
    }

    // Save back
    localStorage.setItem(TOPICS_STORAGE_KEY, JSON.stringify(currentTopics));

    // Download full updated topics.json
    const blob = new Blob([JSON.stringify(currentTopics, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'topics.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    document.getElementById('add-status').innerHTML =
      '<div class="status-msg success">Downloaded updated topics.json — replace the file in your /content/ folder to make this permanent.</div>';
  }

  return { render };
})();
