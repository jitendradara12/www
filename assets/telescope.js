(function() {
  var backdrop = document.getElementById('telescope-backdrop');
  if (!backdrop) return;
  var input = document.getElementById('ts-input');
  var resultsEl = document.getElementById('ts-results');
  var previewEl = document.getElementById('ts-preview');
  var previewTitleEl = document.getElementById('ts-preview-title');
  var counterEl = document.getElementById('ts-counter');
  var modeEl = document.getElementById('ts-mode');
  var statusMsgEl = document.getElementById('ts-status-msg');
  var promptCharEl = document.getElementById('ts-prompt-char');
  var triggerBtn = document.getElementById('cmd-trigger');
  var closeBtn = document.getElementById('ts-close');
  var chordEl = document.getElementById('vim-chord');
  var modalEl = backdrop.querySelector('.ts-modal');

  var wtTotal = backdrop.getAttribute('data-wt-total') || '46 hrs 9 mins';
  var wtAvg = backdrop.getAttribute('data-wt-avg') || '2 hrs 59 mins';
  var ghCommit = backdrop.getAttribute('data-gh-commit') || 'clean';
  var ssrGhDate = backdrop.getAttribute('data-gh-date') || '';

  var indexData = null;
  var indexPromise = window.__tsIndexPromise || null;
  var filtered = [];
  var selectedIdx = 0;
  var userNavigated = false;
  var isOpen = false;
  var previousFocus = null;

  var builtinCommands = [
    {
      title: ':fastfetch',
      path: ':fastfetch',
      url: '#fastfetch',
      section: 'cmd',
      date: 'exec',
      meta: 'system telemetry',
      isCmd: 'fastfetch',
      preview: [
        '  ▗▄   ▗▄ ▄▖    jitendra@0x43',
        ' ▄▄▄█▄▄▄▄█▛ ▃   -------------',
        '   ▟▛    ▜▃▟▛   os: nixos',
        '▀▀▜█      █▛▀▀  kern: linux 7.xx',
        ' ▗▛▀▙    ▟▛     wm: hyprland',
        ' ▀ ▟█▀▀▀▀█▀▀▀   sh: zsh',
        '  ▝▀ ▀▘   ▀▘    term: kitty',
        '                ed: neovim',
        '',
        '7d code : ' + wtTotal,
        'avg/day : ' + wtAvg,
        'commit  : ' + ghCommit
      ].join('\n')
    },
    {
      title: ':theme',
      path: ':theme',
      url: '#theme',
      section: 'cmd',
      date: 'exec',
      meta: 'toggle dark / light mode',
      isCmd: 'theme',
      preview: 'toggle flashbang.'
    },
    {
      title: ':keymaps',
      path: ':keymaps',
      url: '#keymaps',
      section: 'cmd',
      date: 'help',
      meta: 'normal mode bindings',
      isCmd: 'noop',
      preview: [
        '/ or : or ^k   open telescope',
        'j / k          scroll down / up',
        'gg / G         top / bottom',
        'gh             ~/home',
        'gp             ~/me',
        'gw             ~/writings',
        'gn             ~/now',
        'gc             ~/me/contact',
        'gf             ~/photography'
      ].join('\n')
    },
    {
      title: ':q!',
      path: ':q!',
      url: '#quit',
      section: 'cmd',
      date: 'exit',
      meta: 'quit',
      isCmd: 'quit',
      preview: 'close telescope.'
    }
  ];

  function showToast(msg, duration) {
    if (!chordEl) return;
    chordEl.textContent = msg;
    chordEl.hidden = false;
    clearTimeout(chordEl._timer);
    if (duration !== 0) {
      chordEl._timer = setTimeout(function() { chordEl.hidden = true; }, duration || 2200);
    }
  }

  function setBackgroundInert(state) {
    document.querySelectorAll('body > nav, body > main, body > footer').forEach(function(el) {
      el.inert = state;
    });
  }

  function loadIndex() {
    if (indexData) return Promise.resolve(indexData);
    if (!indexPromise) {
      indexPromise = fetch('/index.json').then(function(r) {
        if (!r.ok) throw new Error(r.status);
        return r.json();
      });
    }
    return indexPromise.then(function(data) {
      indexData = data.concat(builtinCommands);
      return indexData;
    }).catch(function() {
      indexPromise = null;
      return builtinCommands;
    });
  }

  function fuzzyScore(query, text) {
    if (!query) return { score: 1, indices: [] };
    var q = query.toLowerCase();
    var t = text.toLowerCase();
    var qi = 0, score = 0, consecutive = 0, indices = [];
    for (var ti = 0; ti < t.length && qi < q.length; ti++) {
      if (t[ti] === q[qi]) {
        indices.push(ti);
        consecutive++;
        score += 10 + consecutive * 5;
        if (ti === 0 || t[ti - 1] === '/' || t[ti - 1] === '-' || t[ti - 1] === ' ') score += 15;
        qi++;
      } else {
        consecutive = 0;
        score -= 1;
      }
    }
    if (qi < q.length) return null;
    return { score: score, indices: indices };
  }

  function escapeHtml(s) {
    return String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  function highlightText(text, indices) {
    if (!indices || !indices.length) return escapeHtml(text);
    var set = {};
    for (var i = 0; i < indices.length; i++) set[indices[i]] = true;
    var out = '';
    for (var j = 0; j < text.length; j++) {
      var ch = escapeHtml(text[j]);
      out += set[j] ? '<mark class="ts-match">' + ch + '</mark>' : ch;
    }
    return out;
  }

  function getPreviewText(item) {
    var raw = String(item.preview || item.summary || '');
    if (item.isCmd !== 'fastfetch') return raw;
    try {
      var rawCache = localStorage.getItem('gh_commit_swr_v3');
      if (rawCache) {
        var c = JSON.parse(rawCache);
        var d = c && c.data;
        if (d && d.repo_name && d.short_sha) {
          var ssrMs = ssrGhDate ? Date.parse(ssrGhDate) : 0;
          var cMs = d.date ? Date.parse(d.date) : 0;
          if (!ssrMs || (cMs && cMs >= ssrMs)) {
            return raw.replace(/^commit  : .*$/m, 'commit  : ' + d.repo_name + '@' + d.short_sha);
          }
        }
      }
    } catch (e) {}
    return raw;
  }

  function renderPreview(item) {
    if (!item) {
      previewTitleEl.textContent = 'Preview';
      previewEl.innerHTML = '<div class="ts-empty">No matching buffer</div>';
      return;
    }
    previewTitleEl.textContent = item.path || item.url;
    var lines = [];
    if (item.section !== 'cmd') {
      lines.push('<span class="bat-delim">+++</span>');
      lines.push('<span class="bat-key">title</span>   = <span class="bat-str">"' + escapeHtml(item.title) + '"</span>');
      lines.push('<span class="bat-key">section</span> = <span class="bat-str">"' + escapeHtml(item.section) + '"</span>');
      if (item.meta) lines.push('<span class="bat-comment"># ' + escapeHtml(item.meta) + '</span>');
      if (item.github) lines.push('<span class="bat-key">github</span>  = <span class="bat-str">"' + escapeHtml(item.github) + '"</span>');
      if (item.live) lines.push('<span class="bat-key">live</span>    = <span class="bat-str">"' + escapeHtml(item.live) + '"</span>');
      lines.push('<span class="bat-delim">+++</span>');
      lines.push('');
    }
    var bodyLines = getPreviewText(item).split('\n');
    for (var i = 0; i < bodyLines.length; i++) lines.push(escapeHtml(bodyLines[i]));

    var isCmdClass = item.section === 'cmd' ? ' is-cmd' : '';
    var html = '<div class="bat-code' + isCmdClass + '">';
    for (var l = 0; l < lines.length; l++) {
      html += '<div class="bat-line"><span class="bat-ln">' + (l + 1) + '</span><span class="bat-txt">' + (lines[l] || ' ') + '</span></div>';
    }
    html += '</div>';
    if (item.cover) {
      html += '<div class="ts-preview-img-wrap"><img src="' + escapeHtml(item.cover) + '" alt="' + escapeHtml(item.title) + '" class="ts-preview-img" loading="lazy" /></div>';
    }
    previewEl.innerHTML = html;
  }

  function selectIndex(nextIdx, shouldScroll) {
    if (!filtered.length) return;
    userNavigated = true;
    var prev = selectedIdx;
    selectedIdx = (nextIdx + filtered.length) % filtered.length;
    if (prev === selectedIdx) return;
    var prevEl = resultsEl.children[prev];
    if (prevEl) {
      prevEl.classList.remove('is-selected');
      prevEl.setAttribute('aria-selected', 'false');
    }
    var nextEl = resultsEl.children[selectedIdx];
    if (nextEl) {
      nextEl.classList.add('is-selected');
      nextEl.setAttribute('aria-selected', 'true');
      if (shouldScroll) nextEl.scrollIntoView({ block: 'nearest' });
    }
    input.setAttribute('aria-activedescendant', 'ts-opt-' + selectedIdx);
    counterEl.textContent = (selectedIdx + 1) + '/' + filtered.length;
    renderPreview(filtered[selectedIdx].item);
  }

  function itemKey(item) {
    return item ? (item.url || item.path || item.title) : null;
  }

  function renderResults(preserveKey) {
    var rawQ = input.value.trim();
    var isCommandMode = rawQ.indexOf(':') === 0;
    promptCharEl.textContent = isCommandMode ? ':' : '❯';
    modeEl.textContent = isCommandMode ? 'COMMAND' : 'INSERT';

    var q = isCommandMode ? rawQ.slice(1).trim() : rawQ;
    var list = indexData || builtinCommands;

    if (!rawQ) {
      filtered = list.map(function(item) {
        return { item: item, titleIndices: [], pathIndices: [] };
      });
    } else {
      var scored = [];
      for (var i = 0; i < list.length; i++) {
        var it = list[i];
        var mTitle = fuzzyScore(q, it.title);
        var mPath = fuzzyScore(q, it.path || '');
        var mMeta = fuzzyScore(q, (it.meta || '') + ' ' + (it.preview || ''));
        var best = null, tIdx = [], pIdx = [];
        if (mTitle) { best = mTitle.score + 25; tIdx = mTitle.indices; }
        if (mPath && (best === null || mPath.score + 15 > best)) { best = mPath.score + 15; pIdx = mPath.indices; }
        if (mMeta && best === null) best = mMeta.score;
        if (best !== null) {
          if (isCommandMode && it.section === 'cmd') best += 50;
          scored.push({ item: it, score: best, titleIndices: tIdx, pathIndices: pIdx });
        }
      }
      scored.sort(function(a, b) { return b.score - a.score; });
      filtered = scored;
    }

    if (preserveKey) {
      var matchedIdx = -1;
      for (var k = 0; k < filtered.length; k++) {
        if (itemKey(filtered[k].item) === preserveKey) { matchedIdx = k; break; }
      }
      selectedIdx = matchedIdx !== -1 ? matchedIdx : 0;
    }
    if (selectedIdx >= filtered.length) selectedIdx = 0;
    if (selectedIdx < 0) selectedIdx = Math.max(0, filtered.length - 1);

    counterEl.textContent = (filtered.length ? (selectedIdx + 1) : 0) + '/' + filtered.length;

    var html = '';
    for (var r = 0; r < filtered.length; r++) {
      var entry = filtered[r];
      var item = entry.item;
      var activeClass = r === selectedIdx ? ' is-selected' : '';
      var badge = item.section || 'page';
      html += '<li id="ts-opt-' + r + '" class="ts-item' + activeClass + '" data-idx="' + r + '" role="option" aria-selected="' + (r === selectedIdx) + '">' +
        '<span class="ts-item-badge ts-badge-' + escapeHtml(badge) + '">' + escapeHtml(badge) + '</span>' +
        '<span class="ts-item-title">' + highlightText(item.title, entry.titleIndices) + '</span>' +
        '<span class="ts-item-path">' + highlightText(item.path || '', entry.pathIndices) + '</span>' +
      '</li>';
    }
    resultsEl.innerHTML = html || '<li class="ts-empty-item" role="option" aria-disabled="true">No matches found</li>';

    if (filtered.length) input.setAttribute('aria-activedescendant', 'ts-opt-' + selectedIdx);
    else input.removeAttribute('aria-activedescendant');

    var activeEl = resultsEl.children[selectedIdx];
    if (activeEl && activeEl.classList.contains('is-selected')) activeEl.scrollIntoView({ block: 'nearest' });

    renderPreview(filtered[selectedIdx] ? filtered[selectedIdx].item : null);
  }

  function checkSpecialQuit(raw) {
    if (raw === ':q') {
      statusMsgEl.textContent = 'E37: No write since last change (add ! to override)';
      statusMsgEl.classList.add('ts-error');
      return true;
    }
    if (raw === ':q!' || raw === ':wq' || raw === ':x') {
      closeTelescope();
      return true;
    }
    return false;
  }

  function executeItem(item) {
    if (!item || checkSpecialQuit(input.value.trim())) return;
    if (item.isCmd === 'theme') {
      var toggle = document.getElementById('theme-toggle');
      if (toggle) toggle.click();
      closeTelescope();
      showToast('colorscheme toggled', 1600);
      return;
    }
    if (item.isCmd === 'quit') { closeTelescope(); return; }
    if (item.isCmd === 'fastfetch' || item.isCmd === 'noop') {
      statusMsgEl.classList.remove('ts-error');
      statusMsgEl.textContent = item.isCmd === 'fastfetch' ? '-- FASTFETCH --' : '-- KEYMAPS --';
      if (window.innerWidth <= 700 && previewEl) {
        var rm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        previewEl.scrollIntoView({ block: 'nearest', behavior: rm ? 'auto' : 'smooth' });
      }
      return;
    }
    closeTelescope();
    window.location.href = item.url;
  }

  function openTelescope(initialVal, prevFocus) {
    if (!isOpen) previousFocus = prevFocus !== undefined ? prevFocus : document.activeElement;
    isOpen = true;
    backdrop.hidden = false;
    backdrop.setAttribute('aria-hidden', 'false');
    setBackgroundInert(true);
    if (initialVal !== undefined) input.value = initialVal;
    input.setAttribute('aria-expanded', 'true');
    selectedIdx = 0;
    userNavigated = false;
    statusMsgEl.classList.remove('ts-error');
    statusMsgEl.textContent = '';
    renderResults();
    input.focus();
    loadIndex().then(function() {
      if (isOpen) {
        var activeKey = (userNavigated && filtered[selectedIdx]) ? itemKey(filtered[selectedIdx].item) : null;
        renderResults(activeKey);
      }
    });
  }

  function closeTelescope() {
    isOpen = false;
    backdrop.hidden = true;
    backdrop.setAttribute('aria-hidden', 'true');
    input.setAttribute('aria-expanded', 'false');
    input.removeAttribute('aria-activedescendant');
    setBackgroundInert(false);
    var target = (previousFocus && previousFocus !== document.body && typeof previousFocus.focus === 'function' && previousFocus.isConnected) ? previousFocus : triggerBtn;
    previousFocus = null;
    if (target) target.focus();
  }

  if (closeBtn) closeBtn.addEventListener('click', closeTelescope);

  var backdropDown = false;
  backdrop.addEventListener('pointerdown', function(e) { backdropDown = (e.target === backdrop); });
  backdrop.addEventListener('pointerup', function(e) {
    if (backdropDown && e.target === backdrop) closeTelescope();
    backdropDown = false;
  });

  input.addEventListener('input', function() {
    selectedIdx = 0;
    userNavigated = false;
    statusMsgEl.classList.remove('ts-error');
    statusMsgEl.textContent = '';
    renderResults();
  });

  var lastMouseX = -1, lastMouseY = -1;
  resultsEl.addEventListener('mousemove', function(e) {
    if (e.clientX === lastMouseX && e.clientY === lastMouseY) return;
    lastMouseX = e.clientX;
    lastMouseY = e.clientY;
    var li = e.target.closest('.ts-item');
    if (!li) return;
    var idx = Number(li.getAttribute('data-idx'));
    if (!isNaN(idx) && idx !== selectedIdx) selectIndex(idx, false);
  });

  resultsEl.addEventListener('click', function(e) {
    var li = e.target.closest('.ts-item');
    if (!li) return;
    var idx = Number(li.getAttribute('data-idx'));
    if (filtered[idx]) executeItem(filtered[idx].item);
  });

  document.addEventListener('keydown', function(e) {
    if (!isOpen) return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      closeTelescope();
      return;
    }
    if (e.key === 'Tab') {
      var focusables = Array.prototype.slice.call(
        modalEl.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')
      ).filter(function(el) {
        return el.offsetParent !== null || el === document.activeElement;
      });
      if (!focusables.length) { e.preventDefault(); return; }
      var first = focusables[0], last = focusables[focusables.length - 1];
      if (e.shiftKey && (document.activeElement === first || !modalEl.contains(document.activeElement))) {
        e.preventDefault(); last.focus();
      } else if (!e.shiftKey && (document.activeElement === last || !modalEl.contains(document.activeElement))) {
        e.preventDefault(); first.focus();
      }
      return;
    }
    if (e.key === 'Escape' || (e.ctrlKey && e.key === '[')) { e.preventDefault(); closeTelescope(); return; }
    if (e.key === 'ArrowDown' || (e.ctrlKey && (e.key === 'n' || e.key === 'j'))) {
      e.preventDefault(); selectIndex(selectedIdx + 1, true); return;
    }
    if (e.key === 'ArrowUp' || (e.ctrlKey && (e.key === 'p' || e.key === 'k'))) {
      e.preventDefault(); selectIndex(selectedIdx - 1, true); return;
    }
    if (e.key === 'Enter') {
      e.preventDefault();
      if (checkSpecialQuit(input.value.trim())) return;
      if (filtered[selectedIdx]) executeItem(filtered[selectedIdx].item);
    }
  });

  window.__ts = {
    open: function(val, prevFocus) { openTelescope(val, prevFocus); },
    close: closeTelescope,
    isOpen: function() { return isOpen; }
  };

  if (!backdrop.hidden) {
    openTelescope(undefined, window.__tsPrevFocus);
  }
})();
