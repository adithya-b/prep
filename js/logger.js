/* ===== BEHAVIOR LOGGER ===== */
const Logger = (() => {
  const STORAGE_KEY = 'learning_log';

  function getLog() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  }

  function saveLog(log) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(log));
  }

  function log(topicId, event, mode, data) {
    const entry = {
      ts: Date.now(),
      topic_id: topicId || null,
      event: event,
      mode: mode || null,
      data: data || {}
    };
    const logArr = getLog();
    logArr.push(entry);
    saveLog(logArr);
    return entry;
  }

  function sessionStart() {
    return log(null, 'session_start');
  }

  function sessionEnd() {
    return log(null, 'session_end');
  }

  function topicOpened(topicId) {
    return log(topicId, 'topic_opened');
  }

  function modeSelected(topicId, mode) {
    return log(topicId, 'mode_selected', mode);
  }

  function modeSkipped(topicId, mode) {
    return log(topicId, 'mode_skipped', mode);
  }

  function flashcardFlipped(topicId) {
    return log(topicId, 'flashcard_flipped', 'flashcards');
  }

  function flashcardResult(topicId, correct) {
    return log(topicId, 'flashcard_result', 'flashcards', { correct });
  }

  function challengeAnswered(topicId, chosen, correct) {
    return log(topicId, 'challenge_answered', 'challenge', { chosen, correct });
  }

  function teachBackSelfAssessed(topicId, feltGood) {
    return log(topicId, 'teach_back_self_assessed', 'teach_back', { felt_good: feltGood });
  }

  function socraticResponded(topicId) {
    return log(topicId, 'socratic_responded', 'socratic');
  }

  function topicCompleted(topicId) {
    return log(topicId, 'topic_completed');
  }

  function exportLog() {
    const logData = getLog();
    const blob = new Blob([JSON.stringify(logData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'log.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  // Track which modes a user has visited per topic
  function getVisitedModes(topicId) {
    const logArr = getLog();
    const visited = new Set();
    logArr.forEach(entry => {
      if (entry.topic_id === topicId && entry.event === 'mode_selected' && entry.mode) {
        visited.add(entry.mode);
      }
    });
    return visited;
  }

  function getCompletionPercent(topicId) {
    const visited = getVisitedModes(topicId);
    return Math.round((visited.size / 6) * 100);
  }

  function isTopicComplete(topicId) {
    return getVisitedModes(topicId).size >= 6;
  }

  return {
    log,
    sessionStart,
    sessionEnd,
    topicOpened,
    modeSelected,
    modeSkipped,
    flashcardFlipped,
    flashcardResult,
    challengeAnswered,
    teachBackSelfAssessed,
    socraticResponded,
    topicCompleted,
    exportLog,
    getVisitedModes,
    getCompletionPercent,
    isTopicComplete,
    getLog
  };
})();
