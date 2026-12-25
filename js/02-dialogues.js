    // ==================== DIALOGUES (SINGLE SOURCE + ROTATION ENGINE) ====================
    const DIALOGUES = (typeof window.LOBIS_BUILD_DIALOGUES === 'function') ? window.LOBIS_BUILD_DIALOGUES() : {};
    const INTERACTIVE_CHATS = window.LOBIS_INTERACTIVE_CHATS || {};

    const _dlgCycleState = {};
    const _npcBubbleLock = {};

    function getDlgLine(key, field, fallback = '', cycleNext = false) {
      const entry = DIALOGUES[key];
      const v = entry && entry[field];
      if (Array.isArray(v) && v.length) {
        if (!cycleNext || v.length === 1) return v[0];
        const stKey = `${key}:${field}`;
        const nextIdx = (_dlgCycleState[stKey] === undefined) ? 0 : ((_dlgCycleState[stKey] + 1) % v.length);
        _dlgCycleState[stKey] = nextIdx;
        return v[nextIdx];
      }
      if (typeof v === 'string' && v) return v;
      return fallback;
    }

    function lockNpcBubble(key, text, durationSec = 4.6) {
      if (!key || !text) return;
      _npcBubbleLock[key] = { text, until: clock.elapsedTime + durationSec };
    }
    function clearNpcBubbleLocks() {
      for (const k in _npcBubbleLock) delete _npcBubbleLock[k];
    }

    function getRotatingDlgLine(key, field, fallback = '', intervalSec = 5.5, nowSec = 0) {
      const lock = _npcBubbleLock[key];
      if (lock && nowSec < lock.until) return lock.text;
      const entry = DIALOGUES[key];
      const v = entry && entry[field];
      if (Array.isArray(v) && v.length) {
        if (v.length === 1) return v[0];
        // Deterministic per-character phase offset so all NPCs don't switch in unison
        let seed = 0;
        for (let i = 0; i < key.length; i++) seed = (seed * 31 + key.charCodeAt(i)) % 997;
        const idx = Math.floor((nowSec + (seed % 11) * 0.7) / intervalSec) % v.length;
        return v[idx];
      }
      if (typeof v === 'string' && v) return v;
      return fallback;
    }

