/* ===== LEARNING MODE RENDERERS — CODING INTERVIEW PREP ===== */
const Modes = (() => {

  function esc(str) {
    if (!str) return '';
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }

  // ===== JAVA SYNTAX HIGHLIGHTER =====
  function highlightJava(code) {
    if (!code) return '';
    let html = esc(code);

    // Comments first (so they don't get re-highlighted)
    html = html.replace(/(\/\/.*)/g, '<span class="hl-comment">$1</span>');

    // Strings
    html = html.replace(/(&quot;.*?&quot;)/g, '<span class="hl-string">$1</span>');

    // Annotations
    html = html.replace(/@(\w+)/g, '<span class="hl-annotation">@$1</span>');

    // Keywords
    const kws = ['abstract','assert','boolean','break','byte','case','catch','char','class','continue',
      'default','do','double','else','enum','extends','final','finally','float','for',
      'if','implements','import','instanceof','int','interface','long','native','new',
      'package','private','protected','public','return','short','static','super','switch',
      'synchronized','this','throw','throws','transient','try','void','volatile','while',
      'true','false','null'];
    kws.forEach(kw => {
      html = html.replace(new RegExp('\\b(' + kw + ')\\b', 'g'), '<span class="hl-keyword">$1</span>');
    });

    // Common types
    const types = ['String','Map','HashMap','Set','HashSet','List','ArrayList','LinkedList',
      'Queue','Stack','Deque','ArrayDeque','PriorityQueue','Node','TreeNode','ListNode',
      'Solution','UnionFind','Integer','Boolean','Character','Object','Collections',
      'Arrays','Math','Comparator','Pair'];
    types.forEach(t => {
      html = html.replace(new RegExp('\\b(' + t + ')\\b', 'g'), '<span class="hl-type">$1</span>');
    });

    // Numbers
    html = html.replace(/\b(\d+)\b/g, '<span class="hl-number">$1</span>');

    return html;
  }

  // ===== 1. PATTERN MODE =====
  function renderPattern(topic, container, options) {
    const p = topic.pattern;
    if (!p) { container.innerHTML = '<div class="mode-card"><p>No pattern data.</p></div>'; return; }

    container.innerHTML = `
      <div class="mode-card">
        <h3>Pattern Recognition</h3>
        <div class="pattern-name">${esc(p.name)}</div>
        <div class="pattern-section">
          <div class="pattern-section-label">When you see these signals:</div>
          <div class="signal-tags">
            ${(p.signals || []).map(s => `<span class="signal-tag">${esc(s)}</span>`).join('')}
          </div>
        </div>
        <div class="pattern-section">
          <div class="pattern-section-label">Think:</div>
          <div class="pattern-desc">${esc(p.description).replace(/\n/g, '<br>')}</div>
        </div>
      </div>
    `;
  }

  // ===== 2. APPROACH MODE =====
  function renderApproach(topic, container, options) {
    const steps = topic.approach;
    if (!steps || !steps.length) { container.innerHTML = '<div class="mode-card"><p>No approach data.</p></div>'; return; }

    container.innerHTML = `
      <div class="mode-card">
        <h3>Approach</h3>
        <div class="approach-subtitle">Think through this before writing any code:</div>
        <div class="approach-steps">
          ${steps.map((step, i) => `
            <div class="approach-step">
              <div class="step-num">${i + 1}</div>
              <div class="step-text">${esc(step)}</div>
            </div>
          `).join('')}
        </div>
      </div>
    `;
  }

  // ===== 3. SOLUTION MODE =====
  function renderSolution(topic, container, options) {
    const s = topic.solution;
    if (!s) { container.innerHTML = '<div class="mode-card"><p>No solution data.</p></div>'; return; }

    container.innerHTML = `
      <div class="mode-card solution-card">
        <h3>Solution</h3>
        <pre class="code-block"><code>${highlightJava(s.code)}</code></pre>
        ${s.notes && s.notes.length ? `
          <div class="solution-notes">
            ${s.notes.map(n => `<div class="solution-note">${esc(n)}</div>`).join('')}
          </div>
        ` : ''}
        <div class="complexity-box">
          <div class="complexity-row">
            <span class="cx-label">Time</span>
            <span class="cx-value">${esc(s.time)}</span>
            <span class="cx-why">${esc(s.time_why)}</span>
          </div>
          <div class="complexity-row">
            <span class="cx-label">Space</span>
            <span class="cx-value">${esc(s.space)}</span>
            <span class="cx-why">${esc(s.space_why)}</span>
          </div>
        </div>
      </div>
    `;
  }

  // ===== 4. TRACE / DRY RUN MODE =====
  function renderTrace(topic, container, options) {
    const t = topic.trace;
    if (!t || !t.steps || !t.steps.length) {
      container.innerHTML = '<div class="mode-card"><p>No trace data.</p></div>';
      return;
    }

    const isPreview = options && options.preview;
    let currentStep = -1; // -1 means showing input only

    function render() {
      const showingInput = currentStep === -1;
      const atEnd = currentStep === t.steps.length - 1;
      const step = showingInput ? null : t.steps[currentStep];

      container.innerHTML = `
        <div class="mode-card">
          <h3>Dry Run</h3>
          <div class="trace-input-box">
            <div class="trace-label">Input</div>
            <pre class="trace-data">${esc(t.input)}</pre>
          </div>

          ${!showingInput ? `
            <div class="trace-progress">
              <div class="trace-progress-bar">
                <div class="trace-progress-fill" style="width: ${((currentStep + 1) / t.steps.length) * 100}%"></div>
              </div>
              <div class="trace-step-count">Step ${currentStep + 1} / ${t.steps.length}</div>
            </div>
            <div class="trace-step-card">
              <div class="trace-action">${esc(step.action)}</div>
              ${step.state ? `<div class="trace-state"><span class="trace-state-label">State:</span> ${esc(step.state)}</div>` : ''}
              ${step.detail ? `<div class="trace-detail">${esc(step.detail)}</div>` : ''}
            </div>
          ` : `
            <div class="trace-start-msg">Tap "Next Step" to begin the walkthrough.</div>
          `}

          <div class="trace-controls">
            <button class="btn btn-outline btn-sm" id="trace-prev" ${showingInput ? 'disabled' : ''}>Back</button>
            <button class="btn btn-primary btn-sm" id="trace-next" ${atEnd ? 'disabled' : ''}>Next Step</button>
          </div>

          ${atEnd ? `
            <div class="trace-output-box">
              <div class="trace-label">Output</div>
              <pre class="trace-data">${esc(t.output)}</pre>
            </div>
          ` : ''}
        </div>
      `;

      container.querySelector('#trace-prev').addEventListener('click', () => {
        if (currentStep >= 0) { currentStep--; render(); }
      });
      container.querySelector('#trace-next').addEventListener('click', () => {
        if (currentStep < t.steps.length - 1) { currentStep++; render(); }
      });
    }

    render();
  }

  // ===== 5. FLASHCARDS MODE =====
  function renderFlashcards(topic, container, options) {
    const isPreview = options && options.preview;
    const cards = topic.flashcards || [];
    if (cards.length === 0) {
      container.innerHTML = '<div class="mode-card"><p>No flashcards available.</p></div>';
      return;
    }

    let idx = 0;
    let flipped = false;
    let score = { correct: 0, incorrect: 0 };

    function renderCard() {
      const card = cards[idx];
      container.innerHTML = `
        <div class="mode-card">
          <h3>Flashcards</h3>
          <div class="flashcard-counter">${idx + 1} of ${cards.length}</div>
          <div class="flashcard-container">
            <div class="flashcard ${flipped ? 'flipped' : ''}" id="fc-tap">
              <p>${flipped ? esc(card.a) : esc(card.q)}</p>
            </div>
          </div>
          <div style="text-align:center; margin: 8px 0;">
            <span style="font-size:0.8rem; color: var(--text-muted);">${flipped ? 'Answer' : 'Tap to reveal'}</span>
          </div>
          ${flipped ? `
            <div class="flashcard-controls">
              <button class="btn btn-danger btn-sm" id="fc-wrong">Wrong</button>
              <button class="btn btn-success btn-sm" id="fc-right">Got it</button>
            </div>
          ` : ''}
          ${(score.correct + score.incorrect) > 0 ? `
            <div class="flashcard-score">${score.correct} correct, ${score.incorrect} wrong</div>
          ` : ''}
        </div>
      `;

      document.getElementById('fc-tap').addEventListener('click', () => {
        if (!flipped) {
          flipped = true;
          if (!isPreview) Logger.flashcardFlipped(topic.id);
          renderCard();
        }
      });

      if (flipped) {
        document.getElementById('fc-wrong').addEventListener('click', () => {
          score.incorrect++;
          if (!isPreview) Logger.flashcardResult(topic.id, false);
          advance();
        });
        document.getElementById('fc-right').addEventListener('click', () => {
          score.correct++;
          if (!isPreview) Logger.flashcardResult(topic.id, true);
          advance();
        });
      }
    }

    function advance() {
      flipped = false;
      if (idx < cards.length - 1) {
        idx++;
        renderCard();
      } else {
        container.innerHTML = `
          <div class="mode-card">
            <h3>Flashcards — Done</h3>
            <p style="text-align:center; font-size:1.1rem; margin: 20px 0;">
              <strong>${score.correct}</strong> / <strong>${cards.length}</strong> correct
            </p>
            <div style="text-align:center;">
              <button class="btn btn-primary btn-sm" id="fc-restart">Restart</button>
            </div>
          </div>
        `;
        document.getElementById('fc-restart').addEventListener('click', () => {
          idx = 0; flipped = false; score = { correct: 0, incorrect: 0 };
          renderCard();
        });
      }
    }

    renderCard();
  }

  // ===== 6. INTERVIEW MODE =====
  function renderInterview(topic, container, options) {
    const isPreview = options && options.preview;
    const iv = topic.interview;
    if (!iv) { container.innerHTML = '<div class="mode-card"><p>No interview data.</p></div>'; return; }

    let phase = 'prompt'; // prompt → tips → followups

    function render() {
      if (phase === 'prompt') {
        container.innerHTML = `
          <div class="mode-card">
            <h3>Mock Interview</h3>
            <p class="interview-prompt">${esc(iv.prompt)}</p>
            <textarea class="text-response" id="iv-response" placeholder="Practice explaining your solution out loud or type it here..."></textarea>
            <div style="margin-top: 12px;">
              <button class="btn btn-primary btn-sm" id="iv-done">I've explained it</button>
            </div>
          </div>
        `;
        document.getElementById('iv-done').addEventListener('click', () => {
          if (!isPreview) Logger.modeSelected(topic.id, 'interview');
          phase = 'tips';
          render();
        });
      } else if (phase === 'tips') {
        container.innerHTML = `
          <div class="mode-card">
            <h3>Key Points to Hit</h3>
            <p style="font-size: 0.85rem; color: var(--text-muted); margin-bottom: 12px;">Did you mention all of these?</p>
            <div class="interview-tips">
              ${iv.tips.map(t => `
                <div class="interview-tip">
                  <span class="tip-check">&#9744;</span>
                  <span>${esc(t)}</span>
                </div>
              `).join('')}
            </div>
            <div style="margin-top: 16px;">
              <button class="btn btn-primary btn-sm" id="iv-followup">See Follow-up Questions</button>
            </div>
          </div>
        `;
        // Toggle checkboxes
        container.querySelectorAll('.interview-tip').forEach(tip => {
          tip.addEventListener('click', () => {
            const check = tip.querySelector('.tip-check');
            check.textContent = check.textContent === '\u2610' ? '\u2611' : '\u2610';
          });
        });
        document.getElementById('iv-followup').addEventListener('click', () => {
          phase = 'followups';
          render();
        });
      } else {
        container.innerHTML = `
          <div class="mode-card">
            <h3>Follow-up Questions</h3>
            <p style="font-size: 0.85rem; color: var(--text-muted); margin-bottom: 12px;">Interviewers commonly ask these. Tap to reveal answers.</p>
            <div class="followup-list">
              ${iv.follow_ups.map((f, i) => `
                <div class="followup-item" data-idx="${i}">
                  <div class="followup-q">${esc(f.q)}</div>
                  <div class="followup-a" id="fua-${i}" style="display: none;">${esc(f.a)}</div>
                  <button class="btn btn-outline btn-sm followup-toggle" data-idx="${i}">Show Answer</button>
                </div>
              `).join('')}
            </div>
          </div>
        `;
        container.querySelectorAll('.followup-toggle').forEach(btn => {
          btn.addEventListener('click', () => {
            const i = btn.getAttribute('data-idx');
            const aDiv = document.getElementById('fua-' + i);
            const showing = aDiv.style.display !== 'none';
            aDiv.style.display = showing ? 'none' : 'block';
            btn.textContent = showing ? 'Show Answer' : 'Hide Answer';
          });
        });
      }
    }

    render();
  }

  // ===== PUBLIC API =====
  const renderers = {
    pattern: renderPattern,
    approach: renderApproach,
    solution: renderSolution,
    trace: renderTrace,
    flashcards: renderFlashcards,
    interview: renderInterview
  };

  const modeLabels = {
    pattern:    { label: 'Pattern',   icon: '\uD83D\uDD0D' },
    approach:   { label: 'Approach',  icon: '\uD83E\uDDE9' },
    solution:   { label: 'Solution',  icon: '\uD83D\uDCBB' },
    trace:      { label: 'Dry Run',   icon: '\u25B6\uFE0F' },
    flashcards: { label: 'Cards',     icon: '\uD83C\uDCCF' },
    interview:  { label: 'Interview', icon: '\uD83C\uDFA4' }
  };

  const modeKeys = ['pattern', 'approach', 'solution', 'trace', 'flashcards', 'interview'];

  function renderMode(modeKey, topic, container, options) {
    const renderer = renderers[modeKey];
    if (renderer) {
      renderer(topic, container, options);
    } else {
      container.innerHTML = '<div class="mode-card"><p>Unknown mode.</p></div>';
    }
  }

  return { renderMode, renderers, modeLabels, modeKeys, highlightJava };
})();
