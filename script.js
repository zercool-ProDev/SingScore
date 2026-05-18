/* ============================================================
   SINGSCORE — script.js
   Scoring engine + UI logic
   ============================================================ */

'use strict';

/* ══════════════════════════════════════════════════════════
   1. MUSIC THEORY DATA
   ══════════════════════════════════════════════════════════ */

const KEY_SCORES = {
  'G':  96, 'A': 91, 'D': 87, 'C': 85, 'E': 80,
  'B':  73, 'F': 70, 'Bb': 69, 'F#': 65, 'Eb': 62,
  'Ab': 57, 'Db': 55,
};

const KEY_NOTES = {
  'G':  'The most popular worship key. Guitar-friendly open chords, ideal congregation range.',
  'A':  'Excellent guitar key with resonant open strings. Slightly higher vocal range than G.',
  'D':  'Bright, open guitar key. Can push congregation range on peak notes.',
  'C':  'Piano-friendly and voice-neutral. Strong congregational key.',
  'E':  'Great guitar resonance with open strings. Watch for peak notes.',
  'B':  'Less common in worship. Decent guitar key with familiar chord shapes.',
  'F':  'Comfortable vocal range but requires barre chords. Band may struggle.',
  'Bb': 'Good vocal range, popular for piano-led worship. Less guitar-friendly.',
  'F#': 'Uncommon. Consider using a capo or transposing to G instead.',
  'Eb': 'Comfortable voice range but hard chord shapes for volunteer guitarists.',
  'Ab': 'Voice-friendly but the least guitar-natural key. Limits open resonance.',
  'Db': 'The hardest key for most volunteer bands. Transpose up to D or down to C.',
};

// Highest note → score mapping
const NOTE_SCORES = {
  'C3': 100, 'D3': 100, 'E3': 100, 'F3': 100,
  'G3': 100, 'A3': 100, 'B3': 99,
  'C4': 97, 'D4': 93, 'E4': 86, 'F4': 74,
  'G4': 57, 'Ab4': 46, 'A4': 38,
  'Bb4': 27, 'B4': 17, 'C5': 10, 'D5': 5
};

// Closest lower note for transposition suggestions
const NOTE_HALF_STEPS = {
  'C3':0,'D3':2,'E3':4,'F3':5,'G3':7,'A3':9,'B3':11,
  'C4':12,'D4':14,'E4':16,'F4':17,'G4':19,'Ab4':20,'A4':21,
  'Bb4':22,'B4':23,'C5':24,'D5':26
};

// Key root semitone values (for transposition calculation)
const KEY_SEMITONES = {
  'C':0,'Db':1,'D':2,'Eb':3,'E':4,'F':5,
  'F#':6,'G':7,'Ab':8,'A':9,'Bb':10,'B':11
};

const ALL_KEYS = ['C','Db','D','Eb','E','F','F#','G','Ab','A','Bb','B'];

/* ══════════════════════════════════════════════════════════
   2. SCORING ALGORITHM
   ══════════════════════════════════════════════════════════ */

// Count syllables in a word (simple heuristic, accurate enough)
function syllablesInWord(word) {
  word = word.toLowerCase().replace(/[^a-z]/g, '');
  if (!word) return 0;
  if (word.length <= 3) return 1;
  word = word.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, '');
  word = word.replace(/^y/, '');
  const matches = word.match(/[aeiouy]{1,2}/g);
  return Math.max(1, matches ? matches.length : 1);
}

function countSyllables(text) {
  if (!text || !text.trim()) return { total: 0, words: 0 };
  const words = text.replace(/[^a-zA-Z\s]/g, ' ')
    .split(/\s+/).filter(w => w.length > 0);
  const total = words.reduce((sum, w) => sum + syllablesInWord(w), 0);
  return { total, words: words.length };
}

function syllabicScore(lyrics) {
  if (!lyrics || !lyrics.trim()) return { score: 75, note: 'No lyrics entered — using neutral score.' };
  const { total, words } = countSyllables(lyrics);
  if (words === 0) return { score: 75, note: 'No readable words found.' };
  const syllablesPerWord = total / words;
  if (syllablesPerWord < 1.35) return {
    score: 94,
    note: `Very spacious — avg ${syllablesPerWord.toFixed(1)} syllables/word. Congregation has plenty of breath room.`
  };
  if (syllablesPerWord < 1.65) return {
    score: 84,
    note: `Comfortable density — avg ${syllablesPerWord.toFixed(1)} syllables/word. Phrases flow naturally.`
  };
  if (syllablesPerWord < 2.0) return {
    score: 68,
    note: `Moderate density — avg ${syllablesPerWord.toFixed(1)} syllables/word. Some phrases may feel rushed.`
  };
  if (syllablesPerWord < 2.5) return {
    score: 48,
    note: `Dense lyrics — avg ${syllablesPerWord.toFixed(1)} syllables/word. Congregation will struggle to keep up.`
  };
  return {
    score: 28,
    note: `Very dense — avg ${syllablesPerWord.toFixed(1)} syllables/word. Consider simplifying the arrangement delivery.`
  };
}

function rhythmScore(bpm, syncopation) {
  let base;
  const b = Number(bpm) || 80;
  if      (b >= 68 && b <= 94)  base = 93;
  else if (b >= 94 && b <= 112) base = 82;
  else if (b >= 55 && b <= 68)  base = 73;
  else if (b >= 112 && b <= 126) base = 65;
  else if (b >= 126 && b <= 145) base = 48;
  else if (b > 145)              base = 30;
  else if (b < 55)               base = 65;
  else                           base = 75;

  const penalty = { minimal: 0, moderate: -11, heavy: -27 };
  const score   = Math.max(10, base + (penalty[syncopation] ?? 0));

  let note;
  if      (score >= 85) note = 'Great tempo and feel for congregational participation.';
  else if (score >= 68) note = 'Accessible with some rhythmic attention from the congregation.';
  else if (syncopation === 'heavy') note = 'Heavy syncopation is a significant barrier for most congregations.';
  else    note = `At ${b} BPM, the pace may make it hard for the room to lock in together.`;

  return { score, note };
}

function melodyScore(leaps) {
  const map = {
    stepwise:   { score: 95, note: 'Stepwise motion is the most intuitive for untrained singers.' },
    occasional: { score: 78, note: 'Occasional leaps are manageable once the congregation knows the song.' },
    frequent:   { score: 50, note: 'Frequent large leaps make this melody hard to learn and follow in real-time.' },
  };
  return map[leaps] ?? { score: 70, note: '' };
}

function rangeScore(highestNote) {
  if (!highestNote) return { score: 65, note: 'No note selected — using neutral estimate.' };
  const score = NOTE_SCORES[highestNote] ?? 50;
  let note;
  if      (score >= 90) note = `${highestNote} is comfortably within reach for most congregants.`;
  else if (score >= 70) note = `${highestNote} is in the moderate zone — most will manage but some may drop out.`;
  else if (score >= 45) note = `${highestNote} is challenging. Expect a portion of your congregation to stop singing at the peak.`;
  else    note = `${highestNote} is beyond the comfortable range for most untrained singers. Seriously consider transposing down.`;
  return { score, note };
}

function keyScore(key) {
  if (!key) return { score: 70, note: 'No key selected.' };
  const score = KEY_SCORES[key] ?? 65;
  return { score, note: KEY_NOTES[key] ?? '' };
}

// Transpose highest note by semitones (rough approximation)
function transposeNote(noteStr, semis) {
  if (!noteStr || !NOTE_HALF_STEPS[noteStr]) return noteStr;
  const targetSemis = NOTE_HALF_STEPS[noteStr] + semis;
  // Find closest note
  let closest = noteStr;
  let minDiff = Infinity;
  Object.entries(NOTE_HALF_STEPS).forEach(([n, s]) => {
    const diff = Math.abs(s - targetSemis);
    if (diff < minDiff) { minDiff = diff; closest = n; }
  });
  return closest;
}

function computeScore(params) {
  const { key, highestNote, lyrics, bpm, syncopation, leapFrequency } = params;

  const range  = rangeScore(highestNote);
  const key_s  = keyScore(key);
  const rhythm = rhythmScore(bpm, syncopation);
  const syllab = syllabicScore(lyrics);
  const melody = melodyScore(leapFrequency);

  const total = Math.round(
    range.score  * 0.30 +
    key_s.score  * 0.22 +
    rhythm.score * 0.20 +
    syllab.score * 0.16 +
    melody.score * 0.12
  );

  return {
    total,
    subscores: { range: range.score, key: key_s.score, rhythm: rhythm.score, syllabic: syllab.score, melody: melody.score },
    notes:     { range: range.note,  key: key_s.note,  rhythm: rhythm.note,  syllabic: syllab.note, melody: melody.note  },
  };
}

function gradeFromScore(n) {
  if (n >= 85) return { grade: 'A', label: 'Excellent — Congregation will carry this',        cls: 'grade-A' };
  if (n >= 70) return { grade: 'B', label: 'Accessible — Most congregants can engage',         cls: 'grade-B' };
  if (n >= 55) return { grade: 'C', label: 'Moderate Challenge — Experienced congregations',   cls: 'grade-C' };
  if (n >= 40) return { grade: 'D', label: 'Difficult — Will need heavy band support',          cls: 'grade-D' };
  return             { grade: 'F', label: 'Very Difficult — Congregation may disengage',       cls: 'grade-F' };
}

function computeAllKeys(params) {
  return ALL_KEYS.map(k => {
    // Shift the highest note by the key change semitone difference
    const origSemis = KEY_SEMITONES[params.key] ?? 7;
    const newSemis  = KEY_SEMITONES[k] ?? 7;
    const delta     = newSemis - origSemis;
    const shiftedNote = transposeNote(params.highestNote, delta);
    const result = computeScore({ ...params, key: k, highestNote: shiftedNote });
    return { key: k, score: result.total, shiftedNote };
  });
}

function generateRecommendations(params, result, allKeys) {
  const { subscores, notes } = result;
  const recs = [];

  // Range
  if (subscores.range < 50) {
    const noteHS = NOTE_HALF_STEPS[params.highestNote] ?? 21;
    // Find a key 1-4 semitones lower with better score
    const betterKey = allKeys.filter(k => {
      const origSemis = KEY_SEMITONES[params.key] ?? 7;
      const newSemis  = KEY_SEMITONES[k.key] ?? 7;
      const delta = newSemis - origSemis;
      return delta < 0 && k.score > result.total + 8;
    }).sort((a,b) => b.score - a.score)[0];
    if (betterKey) {
      recs.push({ icon: '🎤', text: `<strong>Transpose the key.</strong> Moving to <strong>${betterKey.key} major</strong> would bring the highest note down and lift your singability score to approximately ${betterKey.score}/100.` });
    } else {
      recs.push({ icon: '🎤', text: `<strong>Vocal range is the critical issue.</strong> The peak note (${params.highestNote}) is above the comfortable range for most congregants. Consider arranging a lower lead melody or having the lead vocalist drop to a harmony part at the peak.` });
    }
  } else if (subscores.range < 70) {
    recs.push({ icon: '🎤', text: `<strong>Range is borderline.</strong> The melody peak at ${params.highestNote} is manageable but will cause some congregants to drop out. Test with a mixed group before committing.` });
  }

  // Key
  if (subscores.key < 65) {
    const bestKey = allKeys.filter(k => k.key !== params.key).sort((a,b) => b.score - a.score)[0];
    recs.push({ icon: '🎸', text: `<strong>${params.key} major is challenging for a volunteer band.</strong> ${KEY_NOTES[params.key]} Consider <strong>${bestKey?.key}</strong> for a more natural feel (estimated score: ${bestKey?.score}/100).` });
  }

  // Rhythm
  if (subscores.rhythm < 55) {
    const bpmVal = Number(params.bpm);
    if (bpmVal > 125) {
      recs.push({ icon: '🥁', text: `<strong>Tempo is too fast for group singing.</strong> At ${bpmVal} BPM, the congregation can't breathe together. Try pulling back to 88–100 BPM — it will feel more worshipful and far more singable.` });
    } else if (params.syncopation === 'heavy') {
      recs.push({ icon: '🥁', text: `<strong>Heavy syncopation requires prior familiarity.</strong> Introduce this song in a series context — play it 3–4 Sundays before expecting congregational engagement. On first introduction, let the band carry it.` });
    }
  }

  // Syllabic density
  if (subscores.syllabic < 55) {
    recs.push({ icon: '💬', text: `<strong>The chorus is lyrically dense.</strong> Phrases packed with syllables leave no breath room. Consider a slower delivery tempo, or arrangement breathing space (sustained notes, repeated simple hook) to help the congregation catch up.` });
  }

  // Melody leaps
  if (subscores.melody < 60) {
    recs.push({ icon: '〰️', text: `<strong>Frequent melodic leaps make first-time singing difficult.</strong> This song works best as a performance piece until your congregation has heard it 4–6 times. Use clear in-ear monitoring to help your vocalists model the leaps cleanly.` });
  }

  // Positive
  if (result.total >= 80) {
    recs.push({ icon: '✅', text: `<strong>This is a strong congregational song.</strong> The combination of key, range, and feel makes it accessible for most church contexts. Consider using it early in a service when congregational energy is naturally higher.` });
  } else if (result.total >= 65) {
    recs.push({ icon: '👍', text: `<strong>Generally accessible with intentional leadership.</strong> Give your congregation a few weeks to learn this song before stepping back vocally. Projection of lyrics with the melody line displayed helps significantly.` });
  }

  // If very few recs generated, add a general tip
  if (recs.length === 0) {
    recs.push({ icon: '📋', text: `<strong>Moderate singability overall.</strong> Pay special attention to the areas scoring below 70 — those are where your congregation is most likely to disengage.` });
  }

  return recs;
}

/* ══════════════════════════════════════════════════════════
   3. UI HELPERS
   ══════════════════════════════════════════════════════════ */

const CIRCUMFERENCE = 307.9; // 2 * π * 49

function colorForScore(s) {
  if (s >= 70) return 'var(--green-mid)';
  if (s >= 50) return 'var(--amber)';
  return 'var(--red)';
}

function barClass(s) {
  if (s >= 70) return 'bar-green';
  if (s >= 50) return 'bar-amber';
  return 'bar-red';
}

function valClass(s) {
  if (s >= 70) return 'val-green';
  if (s >= 50) return 'val-amber';
  return 'val-red';
}

function iconClass(s) {
  if (s >= 70) return 'icon-green';
  if (s >= 50) return 'icon-amber';
  return 'icon-red';
}

function animateCount(el, target, duration) {
  let start = 0;
  const step = target / (duration / 16);
  const interval = setInterval(() => {
    start = Math.min(start + step, target);
    el.textContent = Math.round(start);
    if (start >= target) clearInterval(interval);
  }, 16);
}

function setSubscore(id, score, delay) {
  setTimeout(() => {
    const bar  = document.getElementById('bar-' + id);
    const val  = document.getElementById('val-' + id);
    const icon = document.querySelector(`#sub-${id} .subscore-icon`);
    const wrap = document.querySelector(`#sub-${id} .subscore-bar-wrap`);
    if (!bar || !val) return;

    const barEl = bar;
    barEl.className = 'subscore-bar ' + barClass(score);
    barEl.style.width = score + '%';
    wrap.setAttribute('aria-valuenow', score);

    val.className = 'subscore-val ' + valClass(score);
    val.textContent = score + '/100';

    if (icon) icon.className = 'subscore-icon ' + iconClass(score);
  }, delay);
}

/* ══════════════════════════════════════════════════════════
   4. RENDER RESULTS
   ══════════════════════════════════════════════════════════ */

function renderResults(params, result, allKeys) {
  const panel   = document.getElementById('results-panel');
  const empty   = document.getElementById('results-empty');
  const content = document.getElementById('results-content');

  // Show content, hide empty
  empty.hidden   = true;
  content.hidden = false;
  panel.classList.add('visible');

  // ── Song name / artist ──────────────────────────────
  const nameEl   = document.getElementById('score-song-name');
  const artistEl = document.getElementById('score-song-artist');
  nameEl.textContent   = params.title   || 'Untitled Song';
  artistEl.textContent = params.artist  || 'Unknown Artist';

  // ── Score circle ────────────────────────────────────
  const arc     = document.getElementById('score-arc');
  const numEl   = document.getElementById('score-number');
  const offset  = CIRCUMFERENCE * (1 - result.total / 100);
  arc.style.stroke = colorForScore(result.total);
  arc.style.strokeDashoffset = offset;
  animateCount(numEl, result.total, 1200);

  // ── Grade badge ─────────────────────────────────────
  const { grade, label, cls } = gradeFromScore(result.total);
  const badge = document.getElementById('score-grade-badge');
  badge.textContent = label;
  badge.className   = 'score-grade-badge ' + cls;

  // ── Sub-scores (staggered) ──────────────────────────
  const names = ['range','key','rhythm','syllabic','melody'];
  names.forEach((n, i) => setSubscore(n, result.subscores[n], 350 + i * 130));

  // ── Key comparison grid ─────────────────────────────
  const pillsEl = document.getElementById('key-pills');
  pillsEl.innerHTML = '';
  allKeys.forEach(({ key, score }) => {
    const isCurrent = key === params.key;
    const diff      = score - result.total;
    const cls       = isCurrent ? 'current' : diff > 4 ? 'better' : diff < -4 ? 'worse' : '';
    const pill      = document.createElement('div');
    pill.className  = 'key-pill ' + cls;
    pill.setAttribute('role', 'listitem');
    pill.setAttribute('aria-label', `${key} major: score ${score}`);
    pill.setAttribute('title', isCurrent ? `Current key: ${key}` : `${key} major — estimated score: ${score}`);
    pill.innerHTML  = `<span class="kp-name">${key}</span><span class="kp-score">${score}</span>`;
    pillsEl.appendChild(pill);
  });

  // ── Recommendations ─────────────────────────────────
  const recs    = generateRecommendations(params, result, allKeys);
  const recList = document.getElementById('rec-list');
  recList.innerHTML = '';
  recs.forEach(r => {
    const item = document.createElement('div');
    item.className = 'rec-item';
    item.setAttribute('role', 'listitem');
    item.innerHTML = `<span class="rec-icon" aria-hidden="true">${r.icon}</span><span class="rec-text">${r.text}</span>`;
    recList.appendChild(item);
  });

  // ── AI Box (show loading, then fetch) ───────────────
  renderAIBox(params, result);

  // Scroll to results on mobile
  if (window.innerWidth < 1061) {
    setTimeout(() => {
      panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 150);
  }
}

/* ══════════════════════════════════════════════════════════
   5. AI INSIGHT
   ══════════════════════════════════════════════════════════ */

async function renderAIBox(params, result) {
  const box = document.getElementById('ai-box');

  // Show loading state
  box.innerHTML = `
    <div class="ai-loading" role="status" aria-live="polite">
      <div class="ai-spinner" aria-hidden="true"></div>
      Fetching AI analysis…
    </div>`;

  try {
    const resp = await fetch('/api/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: params.title,
        artist: params.artist,
        key: params.key,
        bpm: params.bpm,
        lyrics: params.lyrics,
        highestNote: params.highestNote,
        syncopation: params.syncopation,
        leapFrequency: params.leapFrequency,
        score: result.total,
      })
    });

    if (!resp.ok) throw new Error('api_unavailable');
    const data = await resp.json();
    if (data.error) throw new Error(data.error);

    box.innerHTML = `
      <div class="ai-insight-box" role="region" aria-label="AI analysis">
        <div class="ai-insight-head">
          <span class="ai-badge">
            <span class="ai-badge-dot" aria-hidden="true"></span>
            AI Analysis
          </span>
        </div>
        <p class="ai-text">${escapeHtml(data.insight)}</p>
      </div>`;

  } catch (err) {
    box.innerHTML = `
      <div class="ai-configure" role="region" aria-label="AI configuration required">
        <p>
          <strong>AI Song Intelligence is not configured.</strong><br>
          Add your <code>ANTHROPIC_API_KEY</code> as a Vercel environment variable
          to unlock song-specific AI insights — including known challenges,
          arrangement tips, and recognition of specific worship songs.<br><br>
          <a href="README.md#ai-setup" target="_blank" rel="noopener">See setup instructions →</a>
        </p>
      </div>`;
  }
}

function escapeHtml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/\n/g, '<br>');
}

/* ══════════════════════════════════════════════════════════
   6. MAIN ANALYZE HANDLER
   ══════════════════════════════════════════════════════════ */

function readInputs() {
  return {
    title:        document.getElementById('song-title').value.trim(),
    artist:       document.getElementById('song-artist').value.trim(),
    key:          document.getElementById('song-key').value,
    bpm:          document.getElementById('song-bpm').value,
    highestNote:  document.getElementById('highest-note').value,
    lyrics:       document.getElementById('song-lyrics').value.trim(),
    syncopation:  document.querySelector('input[name="syncopation"]:checked')?.value ?? 'minimal',
    leapFrequency: document.querySelector('input[name="leaps"]:checked')?.value ?? 'stepwise',
  };
}

function validate(params) {
  if (!params.key)         return 'Please select the song key.';
  if (!params.highestNote) return 'Please select the highest vocal note.';
  if (params.bpm && (Number(params.bpm) < 30 || Number(params.bpm) > 260)) {
    return 'BPM should be between 30 and 260.';
  }
  return null;
}

document.getElementById('analyze-btn').addEventListener('click', () => {
  const params = readInputs();
  const error  = validate(params);

  if (error) {
    alert(error);
    return;
  }

  const btn = document.getElementById('analyze-btn');
  btn.classList.add('loading');
  btn.disabled = true;

  // Small delay to let the UI breathe before heavy computation
  setTimeout(() => {
    const result  = computeScore(params);
    const allKeys = computeAllKeys(params);
    renderResults(params, result, allKeys);
    btn.classList.remove('loading');
    btn.disabled = false;
  }, 180);
});

/* ══════════════════════════════════════════════════════════
   7. NAV SCROLL + REVEAL OBSERVER
   ══════════════════════════════════════════════════════════ */

window.addEventListener('scroll', () => {
  document.getElementById('nav').classList.toggle('scrolled', window.scrollY > 10);
}, { passive: true });

const revealObs = new IntersectionObserver(entries => {
  entries.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add('visible'); revealObs.unobserve(e.target); }
  });
}, { threshold: 0.07, rootMargin: '0px 0px -30px 0px' });

document.querySelectorAll('.reveal').forEach(el => revealObs.observe(el));

/* ══════════════════════════════════════════════════════════
   8. SMOOTH SCROLL FOR ANCHOR LINKS
   ══════════════════════════════════════════════════════════ */

document.querySelectorAll('a[href^="#"]').forEach(a => {
  a.addEventListener('click', e => {
    const t = document.querySelector(a.getAttribute('href'));
    if (t) { e.preventDefault(); t.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
  });
});

/* ══════════════════════════════════════════════════════════
   9. ON DESKTOP: RESULTS PANEL ALWAYS VISIBLE
      On first load show empty state even on desktop
   ══════════════════════════════════════════════════════════ */
if (window.innerWidth >= 1061) {
  document.getElementById('results-panel').classList.add('visible');
}
