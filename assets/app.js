(function() {
  var toggle = document.getElementById('theme-toggle');
  var metaTheme = document.querySelector('meta[name="theme-color"]');
  function applyTheme(isLight) {
    var html = document.documentElement;
    if (isLight) html.setAttribute('data-theme', 'light');
    else html.removeAttribute('data-theme');
    if (metaTheme) metaTheme.content = isLight ? '#f7f6f3' : '#060814';
    if (toggle) toggle.setAttribute('aria-pressed', String(isLight));
  }
  applyTheme(document.documentElement.getAttribute('data-theme') === 'light');
  if (!toggle) return;
  var flashTimer, flashAudioCtx;
  function flashbang() {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    clearTimeout(flashTimer);
    document.querySelectorAll('.flashbang').forEach(function(el) { el.remove(); });
    if (flashAudioCtx) {
      try { flashAudioCtx.close(); } catch (e) {}
      flashAudioCtx = null;
    }
    var f = document.createElement('div');
    f.className = 'flashbang';
    f.innerHTML = '<span>FLASHBANG!</span>';
    document.body.appendChild(f);
    document.body.classList.remove('stunned');
    void f.offsetWidth;
    document.body.classList.add('stunned');
    flashTimer = setTimeout(function() { document.body.classList.remove('stunned'); }, 2600);
    f.addEventListener('animationend', function() { f.remove(); });
    try {
      var ac = new (window.AudioContext || window.webkitAudioContext)();
      flashAudioCtx = ac;
      var o = ac.createOscillator(), g = ac.createGain();
      o.frequency.value = 4200;
      g.gain.setValueAtTime(0.04, ac.currentTime);
      g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + 3);
      o.connect(g).connect(ac.destination);
      o.start();
      o.stop(ac.currentTime + 3);
      o.onended = function() {
        if (flashAudioCtx === ac) flashAudioCtx = null;
        ac.close();
      };
    } catch (e) {}
  }
  toggle.addEventListener('click', function() {
    var nextLight = document.documentElement.getAttribute('data-theme') !== 'light';
    applyTheme(nextLight);
    try { localStorage.setItem('theme', nextLight ? 'light' : 'dark'); } catch (e) {}
    if (nextLight) flashbang();
  });
  window.addEventListener('storage', function(e) {
    if (e.key === 'theme') applyTheme(e.newValue === 'light');
  });
})();

(function() {
  var el = document.getElementById('hex-logo');
  if (!el) return;
  var forms = ['0x43', '67', 'C', '0b1000011', '0x43'];
  var glyphs = '0123456789abcdefx', running = false;
  var reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  function scramble(to, done) {
    var n = 0;
    var t = setInterval(function() {
      n++;
      el.textContent = to.split('').map(function(c, i) {
        return i < n / 2 ? c : glyphs[Math.floor(Math.random() * glyphs.length)];
      }).join('');
      if (n / 2 >= to.length) { clearInterval(t); el.textContent = to; done(); }
    }, 30);
  }
  function run() {
    if (running || reducedMotion.matches) return;
    running = true;
    var i = 1;
    (function next() {
      if (i >= forms.length) { running = false; return; }
      scramble(forms[i++], function() { setTimeout(next, 450); });
    })();
  }
  el.parentElement.addEventListener('mouseenter', run);
  el.parentElement.addEventListener('focus', run);
})();

(function() {
  var taglineEl = document.querySelector('.home-tagline');
  if (!taglineEl) return;
  var taglines = [
    'sand is now smarter than me.',
    'still deciding what belongs here',
    'calculating p(doom)',
    'attention is all you need',
    "not loops. we're doing graphs now",
    'rebuilding NixOS and low on RAM',
    'need infinite tokens immediately'
  ];
  var reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  var i = Math.floor(Math.random() * taglines.length), typing;
  taglineEl.textContent = taglines[i];
  taglineEl.title = 'click me';
  taglineEl.addEventListener('click', function() {
    clearInterval(typing);
    i = (i + 1 + Math.floor(Math.random() * (taglines.length - 1))) % taglines.length;
    var next = taglines[i];
    if (reducedMotion.matches) {
      taglineEl.classList.remove('is-typing');
      taglineEl.textContent = next;
      return;
    }
    var n = 0;
    taglineEl.classList.add('is-typing');
    typing = setInterval(function() {
      taglineEl.textContent = next.slice(0, ++n);
      if (n >= next.length) { clearInterval(typing); taglineEl.classList.remove('is-typing'); }
    }, 28);
  });
})();

(function() {
  if (!navigator.clipboard) return;
  document.querySelectorAll('main pre').forEach(function(pre) {
    var host = pre.closest('.highlight');
    if (!host) {
      host = document.createElement('div');
      host.className = 'highlight';
      pre.parentNode.insertBefore(host, pre);
      host.appendChild(pre);
    }
    var btn = document.createElement('button');
    btn.className = 'yank';
    btn.type = 'button';
    btn.textContent = 'copy';
    var resetTimer;
    function setLabel(text, done) {
      clearTimeout(resetTimer);
      btn.textContent = text;
      btn.classList.toggle('is-done', done);
      resetTimer = setTimeout(function() { btn.textContent = 'copy'; btn.classList.remove('is-done'); }, 1500);
    }
    btn.addEventListener('click', function() {
      var text = (pre.querySelector('code') || pre).innerText.replace(/\n$/, '');
      navigator.clipboard.writeText(text).then(
        function() { setLabel('yanked!', true); },
        function() { setLabel('failed', false); }
      );
    });
    host.classList.add('has-yank');
    host.appendChild(btn);
  });
})();

(function() {
  if (!window.matchMedia('(hover: hover)').matches || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var bgGrid = document.querySelector('.bg-grid');
  var cards = Array.prototype.slice.call(document.querySelectorAll('.project-card, .now-card, .now-manual, nav:not(.breadcrumb):not(.post-back)'));
  var active = cards.map(function() { return false; });
  var rafId = 0, lastX = 0, lastY = 0;
  document.addEventListener('mousemove', function(e) {
    lastX = e.clientX;
    lastY = e.clientY;
    if (rafId) return;
    rafId = requestAnimationFrame(function() {
      rafId = 0;
      var rects = new Array(cards.length);
      for (var i = 0; i < cards.length; i++) rects[i] = cards[i].getBoundingClientRect();
      if (bgGrid) {
        bgGrid.style.setProperty('--mouse-x', lastX + 'px');
        bgGrid.style.setProperty('--mouse-y', lastY + 'px');
      }
      for (var j = 0; j < cards.length; j++) {
        var r = rects[j];
        var near = lastX >= r.left - 240 && lastX <= r.right + 240 && lastY >= r.top - 240 && lastY <= r.bottom + 240;
        if (near) {
          cards[j].style.setProperty('--card-x', (lastX - r.left) + 'px');
          cards[j].style.setProperty('--card-y', (lastY - r.top) + 'px');
          active[j] = true;
        } else if (active[j]) {
          cards[j].style.removeProperty('--card-x');
          cards[j].style.removeProperty('--card-y');
          active[j] = false;
        }
      }
    });
  }, { passive: true });
})();

(function() {
  if (!('IntersectionObserver' in window) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var observer = new IntersectionObserver(function(entries) {
    entries.forEach(function(entry) {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-visible');
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.1, rootMargin: '0px 0px -30px 0px' });

  document.querySelectorAll('.project-card, .now-section').forEach(function(el) {
    var rect = el.getBoundingClientRect();
    if (rect.top < window.innerHeight) return;
    el.classList.add('scroll-reveal');
    observer.observe(el);
  });
})();

(function() {
  var rm = window.matchMedia('(prefers-reduced-motion: reduce)');
  function syncReduced(matches) {
    if (!matches) return;
    document.querySelectorAll('video[autoplay], video[data-src]').forEach(function(v) {
      v.removeAttribute('autoplay');
      v.controls = true;
      v.pause();
    });
  }
  syncReduced(rm.matches);
  if (rm.addEventListener) rm.addEventListener('change', function(e) { syncReduced(e.matches); });

  var lazyVids = document.querySelectorAll('video[data-src]');
  if (!lazyVids.length) return;
  function loadVideo(v) {
    var src = v.getAttribute('data-src');
    if (!src) return;
    if (rm.matches) {
      v.removeAttribute('autoplay');
      v.controls = true;
      v.preload = 'metadata';
      v.src = src;
      v.removeAttribute('data-src');
      v.pause();
    } else {
      v.src = src;
      v.removeAttribute('data-src');
      v.load();
      var p = v.play();
      if (p && p.catch) p.catch(function() {});
    }
  }
  if ('IntersectionObserver' in window) {
    var vo = new IntersectionObserver(function(entries) {
      entries.forEach(function(e) {
        if (!e.isIntersecting) return;
        vo.unobserve(e.target);
        loadVideo(e.target);
      });
    }, { rootMargin: '250px 0px' });
    lazyVids.forEach(function(v) { vo.observe(v); });
  } else {
    lazyVids.forEach(loadVideo);
  }
})();

(function() {
  var imgs = document.querySelectorAll('article.h-entry .e-content img:not(.inline-icon-svg):not(.photo-img):not([src*="/gifs/"])');
  if (!imgs.length) return;
  var dlg;
  function openZoom(img) {
    if (!dlg) {
      dlg = document.createElement('dialog');
      dlg.className = 'lightbox is-prose-lb';
      dlg.setAttribute('aria-label', 'image preview');
      dlg.innerHTML = '<button class="lb-close" type="button" aria-label="esc (close)" title="close (Esc)">esc</button><figure class="lb-figure"><div class="lb-frame"><img class="lb-img" alt="" /></div><figcaption class="lb-meta"><span class="lb-caption"></span></figcaption></figure>';
      dlg.addEventListener('click', function(e) {
        if (e.target === dlg || e.target.closest('.lb-close') || e.target.closest('.lb-figure')) dlg.close();
      });
      document.body.appendChild(dlg);
    }
    dlg.querySelector('.lb-img').src = img.currentSrc || img.src;
    dlg.querySelector('.lb-img').alt = img.alt || '';
    dlg.querySelector('.lb-caption').textContent = img.alt || '';
    dlg.showModal();
  }
  imgs.forEach(function(img) {
    if (img.closest('a')) return;
    img.classList.add('is-zoomable');
    img.tabIndex = 0;
    img.setAttribute('role', 'button');
    img.setAttribute('aria-label', img.alt ? 'Zoom image: ' + img.alt : 'Zoom image');
    img.addEventListener('click', function() { openZoom(img); });
    img.addEventListener('keydown', function(e) {
      if (e.key === 'Enter') { e.preventDefault(); openZoom(img); }
      else if (e.key === ' ') { e.preventDefault(); }
    });
    img.addEventListener('keyup', function(e) {
      if (e.key === ' ') { e.preventDefault(); openZoom(img); }
    });
  });
})();

(function() {
  var backdrop = document.getElementById('telescope-backdrop');
  if (!backdrop) return;
  var input = document.getElementById('ts-input');
  var resultsEl = document.getElementById('ts-results');
  var statusMsgEl = document.getElementById('ts-status-msg');
  var triggerBtn = document.getElementById('cmd-trigger');
  var closeBtn = document.getElementById('ts-close');
  var chordEl = document.getElementById('vim-chord');
  var loadingTs = false;

  function showToast(msg, duration) {
    if (!chordEl) return;
    chordEl.textContent = msg;
    chordEl.hidden = false;
    clearTimeout(chordEl._timer);
    if (duration !== 0) {
      chordEl._timer = setTimeout(function() { chordEl.hidden = true; }, duration || 2200);
    }
  }

  var modalEl = backdrop.querySelector('.ts-modal');

  function setBackgroundInert(state) {
    document.querySelectorAll('body > nav, body > main, body > footer').forEach(function(el) {
      el.inert = state;
    });
  }

  function closeStub() {
    backdrop.hidden = true;
    backdrop.setAttribute('aria-hidden', 'true');
    setBackgroundInert(false);
    var prev = window.__tsPrevFocus;
    window.__tsPrevFocus = null;
    var target = (prev && prev !== document.body && typeof prev.focus === 'function' && prev.isConnected) ? prev : triggerBtn;
    if (target) target.focus();
  }

  function loadBundle() {
    if (loadingTs) return;
    loadingTs = true;
    if (statusMsgEl) {
      statusMsgEl.classList.remove('ts-error');
      statusMsgEl.textContent = 'loading…';
    }
    if (resultsEl) {
      resultsEl.innerHTML = '<li class="ts-empty-item" role="option" aria-disabled="true">Loading…</li>';
    }
    var s = document.createElement('script');
    s.src = backdrop.getAttribute('data-src');
    s.onerror = function() {
      loadingTs = false;
      s.remove();
      if (statusMsgEl) {
        statusMsgEl.classList.add('ts-error');
        statusMsgEl.textContent = 'failed to load';
      }
      if (resultsEl) {
        resultsEl.innerHTML = '<li class="ts-empty-item" role="presentation">Failed to load Telescope. <button type="button" class="ts-close" id="ts-retry" style="display:inline-block;margin-left:8px">retry</button></li>';
        var retryBtn = document.getElementById('ts-retry');
        if (retryBtn) {
          var retry = function() { loadBundle(); input.focus(); };
          retryBtn.addEventListener('click', retry);
          retryBtn.addEventListener('keydown', function(e) {
            if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); retry(); }
          });
        }
      }
    };
    document.body.appendChild(s);
  }

  function openTelescope(initialVal) {
    if (window.__ts) {
      window.__ts.open(initialVal);
      return;
    }
    if (backdrop.hidden) window.__tsPrevFocus = document.activeElement;
    backdrop.hidden = false;
    backdrop.setAttribute('aria-hidden', 'false');
    setBackgroundInert(true);
    input.value = initialVal || '';
    input.focus();
    if (!window.__tsIndexPromise) {
      window.__tsIndexPromise = fetch('/index.json').then(function(r) {
        if (!r.ok) throw new Error(r.status);
        return r.json();
      }).catch(function(err) {
        window.__tsIndexPromise = null;
        throw err;
      });
    }
    loadBundle();
  }

  if (triggerBtn) triggerBtn.addEventListener('click', function() { openTelescope(''); });
  if (closeBtn) {
    closeBtn.addEventListener('click', function() {
      if (!window.__ts) closeStub();
    });
  }
  backdrop.addEventListener('click', function(e) {
    if (!window.__ts && e.target === backdrop) closeStub();
  });

  var pendingG = false, gTimer = null;
  document.addEventListener('keydown', function(e) {
    if (window.__ts && window.__ts.isOpen()) return;
    if (!backdrop.hidden) {
      if (e.key === 'Tab' && modalEl) {
        var focusables = Array.prototype.slice.call(
          modalEl.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])')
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
      if (e.key === 'Escape' || (e.ctrlKey && e.key === '[')) { e.preventDefault(); closeStub(); }
      return;
    }
    if (document.querySelector('dialog[open]')) return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      openTelescope('');
      return;
    }

    var tag = (e.target && e.target.tagName) ? e.target.tagName.toLowerCase() : '';
    if (tag === 'input' || tag === 'textarea' || tag === 'select' || (e.target && e.target.isContentEditable)) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'Shift' || e.key === 'Control' || e.key === 'Alt' || e.key === 'Meta') return;

    if (e.key === '/' || e.key === ':' || e.key === '?') {
      e.preventDefault();
      pendingG = false;
      clearTimeout(gTimer);
      openTelescope(e.key === '/' ? '' : (e.key === ':' ? ':' : ':keymaps'));
      return;
    }

    if (pendingG) {
      pendingG = false;
      clearTimeout(gTimer);
      var k = e.key.toLowerCase();
      if (k === 'g') {
        e.preventDefault();
        var sb = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
        window.scrollTo({ top: 0, behavior: sb });
        showToast('NORMAL · gg (top)', 900);
        return;
      }
      var routes = {
        'h': ['/', '~/home'],
        'p': ['/me/', '~/me (portfolio)'],
        'a': ['/me/', '~/me (about)'],
        'w': ['/writings/', '~/writings'],
        'n': ['/now/', '~/now'],
        'c': ['/me/contact/', '~/me/contact'],
        'f': ['/photography/', '~/photography']
      };
      if (routes[k]) {
        e.preventDefault();
        showToast('cd ' + routes[k][1], 900);
        window.location.href = routes[k][0];
        return;
      }
      if (chordEl) chordEl.hidden = true;
      return;
    }

    if (e.key === 'g') {
      pendingG = true;
      showToast('NORMAL · g… (h:home  p:projects  w:writings  n:now  f:photos  g:top)', 2500);
      gTimer = setTimeout(function() { pendingG = false; }, 2500);
      return;
    }

    if (e.key === 'G') {
      e.preventDefault();
      var sbEnd = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
      var maxScroll = Math.max(document.body.scrollHeight, document.documentElement.scrollHeight);
      window.scrollTo({ top: maxScroll, behavior: sbEnd });
      showToast('NORMAL · G (bottom)', 900);
      return;
    }

    if (e.key === 'j' || e.key === 'k') {
      var sbMove = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
      window.scrollBy({ top: e.key === 'j' ? 140 : -140, behavior: sbMove });
    }
  });
})();

(function() {
  var nowCard = document.getElementById('now-commit');
  if (!nowCard) return;
  var USER = 'jitendradara12';
  var KEY = 'gh_commit_swr_v3';
  var TTL = 15 * 60 * 1000;

  function timeAgo(date) {
    var s = Math.floor((Date.now() - date.getTime()) / 1000);
    if (s < 60) return 'just now';
    var m = Math.floor(s / 60);
    if (m < 60) return m + 'm ago';
    var h = Math.floor(m / 60);
    if (h < 24) return h + 'h ago';
    var d = Math.floor(h / 24);
    if (d === 1) return 'yesterday';
    if (d < 30) return d + 'd ago';
    var months = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
    return String(date.getDate()).padStart(2, '0') + ' ' + months[date.getMonth()] + ' ' + date.getFullYear();
  }

  function formatMessage(rawMsg, branch) {
    var line = rawMsg ? String(rawMsg).split('\n')[0].trim() : '';
    if (!line) return 'push to ' + (branch || 'main');
    return line.length > 72 ? line.slice(0, 69) + '…' : line;
  }

  function updateDOM(d) {
    if (!d || !d.sha) return;
    var ago = d.date ? timeAgo(new Date(d.date)) : '';
    var shaEl = nowCard.querySelector('.now-commit-sha');
    var msgEl = nowCard.querySelector('.now-commit-msg');
    var repoEl = nowCard.querySelector('.now-commit-repo');
    var branchEl = nowCard.querySelector('.now-commit-branch');
    var timeEl = nowCard.querySelector('time');

    if (shaEl && d.short_sha) {
      shaEl.href = d.commit_url || ('https://github.com/' + d.repo + '/commit/' + d.sha);
      var code = shaEl.querySelector('code');
      if (code) code.textContent = d.short_sha;
      else shaEl.textContent = d.short_sha;
    }
    if (msgEl && d.message) {
      msgEl.textContent = formatMessage(d.message, d.branch);
      if (d.commit_url && msgEl.tagName === 'A') msgEl.href = d.commit_url;
    }
    if (repoEl && d.repo_name) {
      repoEl.href = d.repo_url || ('https://github.com/' + d.repo);
      repoEl.textContent = d.repo_name;
    }
    if (d.branch) {
      if (!branchEl) {
        var metaEl = nowCard.querySelector('.now-commit-meta');
        if (metaEl) {
          branchEl = document.createElement('span');
          branchEl.className = 'now-commit-branch';
          metaEl.appendChild(branchEl);
        }
      }
      if (branchEl) { branchEl.textContent = d.branch; branchEl.hidden = false; }
    } else if (branchEl) {
      branchEl.textContent = '';
      branchEl.hidden = true;
    }
    if (timeEl && d.date) {
      timeEl.setAttribute('datetime', d.date);
      timeEl.textContent = ago;
    }
  }

  var ssrTimeEl = nowCard.querySelector('time[datetime]');
  var ssrShaEl = nowCard.querySelector('.now-commit-sha');
  var ssrSha = ssrShaEl ? ssrShaEl.textContent.trim() : '';
  var ssrDateMs = 0;
  if (ssrTimeEl) {
    var ssrDt = new Date(ssrTimeEl.getAttribute('datetime'));
    if (!isNaN(ssrDt.getTime())) {
      ssrDateMs = ssrDt.getTime();
      ssrTimeEl.textContent = timeAgo(ssrDt);
    }
  }

  function isFresherThanSSR(d) {
    if (!d || !d.sha) return false;
    var ms = d.date ? Date.parse(d.date) : 0;
    if (ssrDateMs && (!ms || ms < ssrDateMs)) return false;
    if (d._fallback && ssrSha && d.short_sha === ssrSha) return false;
    return true;
  }

  function saveCache(data) {
    try { localStorage.setItem(KEY, JSON.stringify({ time: Date.now(), data: data })); } catch (e) {}
  }

  var cached = null;
  try {
    var raw = localStorage.getItem(KEY);
    if (raw) cached = JSON.parse(raw);
  } catch (e) {}

  if (cached && cached.data && isFresherThanSSR(cached.data)) updateDOM(cached.data);

  function saveAndApply(data) {
    if (isFresherThanSSR(data)) {
      delete data._fallback;
      saveCache(data);
      updateDOM(data);
    } else {
      saveCache(cached && cached.data && isFresherThanSSR(cached.data) ? cached.data : null);
    }
  }

  function revalidate() {
    var fallbackCache = (cached && cached.data && isFresherThanSSR(cached.data)) ? cached.data : null;
    fetch('https://api.github.com/users/' + USER + '/events?per_page=30', { priority: 'low' })
      .then(function(r) {
        if (!r.ok) { saveCache(fallbackCache); return null; }
        return r.json();
      })
      .then(function(events) {
        if (!Array.isArray(events)) { saveCache(fallbackCache); return; }
        var pushes = [];
        for (var i = 0; i < events.length; i++) {
          if (events[i].type === 'PushEvent' && events[i].payload) pushes.push(events[i]);
        }
        if (!pushes.length) { saveCache(fallbackCache); return; }
        pushes.sort(function(a, b) { return new Date(b.created_at) - new Date(a.created_at); });
        var push = pushes[0];
        var repoFull = push.repo.name;
        var repoName = repoFull.split('/')[1] || repoFull;
        var p = push.payload;
        var headSha = p.head || (p.commits && p.commits.length ? p.commits[p.commits.length - 1].sha : null);
        if (!headSha) { saveCache(fallbackCache); return; }
        var commitMsg = (p.commits && p.commits.length) ? p.commits[p.commits.length - 1].message : null;
        var rawRef = p.ref || '';
        var branch = rawRef.indexOf('refs/tags/') === 0 ? '' : rawRef.replace(/^refs\/heads\//, '');
        var commitData = {
          sha: headSha,
          short_sha: headSha.substring(0, 7),
          repo: repoFull,
          repo_name: repoName,
          branch: branch,
          message: formatMessage(commitMsg, branch),
          date: push.created_at,
          commit_url: 'https://github.com/' + repoFull + '/commit/' + headSha,
          repo_url: 'https://github.com/' + repoFull,
          _fallback: !commitMsg
        };
        if (!commitMsg) {
          fetch('https://api.github.com/repos/' + repoFull + '/commits/' + headSha, { priority: 'low' })
            .then(function(r) { return r.ok ? r.json() : null; })
            .then(function(d) {
              if (d && d.commit && d.commit.message) {
                commitData.message = formatMessage(d.commit.message, branch);
                commitData._fallback = false;
                if (d.commit.author && d.commit.author.date) commitData.date = d.commit.author.date;
              }
              saveAndApply(commitData);
            })
            .catch(function() { saveAndApply(commitData); });
        } else {
          saveAndApply(commitData);
        }
      })
      .catch(function() { saveCache(fallbackCache); });
  }

  if (!cached || (Date.now() - cached.time > TTL)) {
    var schedule = function() {
      if ('requestIdleCallback' in window) requestIdleCallback(revalidate, { timeout: 3000 });
      else setTimeout(revalidate, 1500);
    };
    if (document.readyState === 'complete') schedule();
    else window.addEventListener('load', schedule, { once: true });
  }
})();
