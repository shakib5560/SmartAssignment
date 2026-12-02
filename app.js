/* ==========================================================================
   SmartAvatar B.V. — Presentation Controller
   Zero-dependency Vanilla JS: Navigation, Scaling, Fullscreen, Overview, Notes
   ========================================================================== */

(function () {
  'use strict';

  const SLIDE_W = 1280;
  const SLIDE_H = 720;
  const isEmbedded = new URLSearchParams(window.location.search).get('embed') === '1';

  const shell = document.getElementById('deckShell');
  const stage = document.getElementById('stage');
  const slides = Array.from(document.querySelectorAll('.deck-viewport > .slide'));
  const totalSlides = slides.length;

  const btnPrev = document.getElementById('btnPrev');
  const btnNext = document.getElementById('btnNext');
  const btnRestart = document.getElementById('btnRestart');
  const btnOverview = document.getElementById('btnOverview');
  const btnCloseOverview = document.getElementById('btnCloseOverview');
  const btnNotes = document.getElementById('btnNotes');
  const btnCloseNotes = document.getElementById('btnCloseNotes');
  const btnFullscreen = document.getElementById('btnFullscreen');

  const counterEl = document.getElementById('slideCounter');
  const btnGuideLink = document.getElementById('btnGuideLink');
  const progressEl = document.getElementById('progressFill');
  const overviewOverlay = document.getElementById('overviewOverlay');
  const overviewGrid = document.getElementById('overviewGrid');
  const notesDrawer = document.getElementById('notesDrawer');
  const notesTitle = document.getElementById('notesTitle');
  const notesBody = document.getElementById('notesBody');

  let currentIndex = 0;
  let overviewBuilt = false;
  let idleTimer = null;
  let touchStartX = null;
  let touchStartY = null;

  function pad2(num) {
    return String(num).padStart(2, '0');
  }

  function computeScale() {
    if (!stage) return;
    const isFs = Boolean(document.fullscreenElement);
    const isEmb = shell.classList.contains('is-embedded');
    const padX = (isFs || isEmb) ? 0 : 28;
    const padY = (isFs || isEmb) ? 0 : 20;
    const availW = Math.max(320, stage.clientWidth - padX);
    const availH = Math.max(180, stage.clientHeight - padY);
    const scale = Math.min(availW / SLIDE_W, availH / SLIDE_H);
    document.documentElement.style.setProperty('--slide-scale', scale.toFixed(4));
  }

  function scaleThumbnails() {
    if (!overviewOverlay.classList.contains('is-open')) return;
    const stages = overviewGrid.querySelectorAll('.thumb-stage');
    stages.forEach((thumbStage) => {
      const wrap = thumbStage.querySelector('.thumb-clone-wrap');
      if (!wrap) return;
      const ratio = thumbStage.clientWidth / SLIDE_W;
      wrap.style.transform = `scale(${ratio.toFixed(4)})`;
    });
  }

  function syncNotes() {
    const slide = slides[currentIndex];
    if (!slide) return;
    const titleEl = slide.querySelector('.slide-title');
    const noteEl = slide.querySelector('.speaker-notes');
    notesTitle.textContent = `Slide ${pad2(currentIndex + 1)} / ${pad2(totalSlides)} — ${titleEl ? titleEl.textContent : 'Notes'}`;
    notesBody.innerHTML = noteEl ? noteEl.innerHTML : '<p>No presenter notes for this slide.</p>';
  }

  function goToSlide(index, updateHash = true, notifyParent = true) {
    const clamped = Math.max(0, Math.min(totalSlides - 1, index));
    currentIndex = clamped;

    slides.forEach((slide, i) => {
      slide.classList.toggle('is-active', i === clamped);
      slide.classList.toggle('is-prev', i < clamped);
      slide.setAttribute('aria-hidden', i === clamped ? 'false' : 'true');
    });

    counterEl.textContent = `${pad2(clamped + 1)} / ${pad2(totalSlides)}`;
    progressEl.style.width = `${(((clamped + 1) / totalSlides) * 100).toFixed(2)}%`;

    btnPrev.disabled = clamped === 0;
    btnNext.disabled = clamped === totalSlides - 1;

    if (updateHash && !isEmbedded) {
      const targetHash = `#slide-${pad2(clamped + 1)}`;
      if (btnGuideLink) btnGuideLink.href = `guide.html${targetHash}`;
      if (window.location.hash !== targetHash) {
        history.replaceState(null, '', targetHash);
      }
    }

    if (overviewBuilt) {
      const cards = overviewGrid.querySelectorAll('.thumb-card');
      cards.forEach((card, i) => card.classList.toggle('is-current', i === clamped));
    }

    syncNotes();

    if (notifyParent && window.self !== window.top) {
      try {
        window.parent.postMessage({
          type: 'smartavatar:slideChanged',
          index: clamped,
          total: totalSlides
        }, '*');
      } catch (_err) {
        // Ignore restricted cross-frame messaging
      }
    }
  }

  function nextSlide() {
    if (currentIndex < totalSlides - 1) {
      goToSlide(currentIndex + 1);
    }
  }

  function prevSlide() {
    if (currentIndex > 0) {
      goToSlide(currentIndex - 1);
    }
  }

  function buildOverview() {
    if (overviewBuilt) return;
    const frag = document.createDocumentFragment();

    slides.forEach((slide, idx) => {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'thumb-card' + (idx === currentIndex ? ' is-current' : '');
      card.setAttribute('aria-label', `Jump to Slide ${idx + 1}`);

      const thumbStage = document.createElement('div');
      thumbStage.className = 'thumb-stage';

      const wrap = document.createElement('div');
      wrap.className = 'thumb-clone-wrap';

      const clone = slide.cloneNode(true);
      clone.removeAttribute('id');
      clone.setAttribute('aria-hidden', 'true');
      // Avoid duplicate SVG marker/clipPath/gradient IDs when cloning into overview grid
      clone.querySelectorAll('svg [id]').forEach((el) => {
        const oldId = el.getAttribute('id');
        const newId = `${oldId}-ov-${idx}`;
        el.setAttribute('id', newId);
        ['marker-start', 'marker-end', 'clip-path', 'fill', 'stroke'].forEach((attr) => {
          clone.querySelectorAll(`[${attr}="url(#${oldId})"]`).forEach((ref) => {
            ref.setAttribute(attr, `url(#${newId})`);
          });
        });
      });
      wrap.appendChild(clone);
      thumbStage.appendChild(wrap);

      const titleText = slide.querySelector('.slide-title')?.textContent || `Slide ${idx + 1}`;
      const meta = document.createElement('div');
      meta.className = 'thumb-meta';
      meta.innerHTML = `<span class="thumb-num">${pad2(idx + 1)}</span><span class="thumb-name"></span>`;
      meta.querySelector('.thumb-name').textContent = titleText;

      card.appendChild(thumbStage);
      card.appendChild(meta);
      card.addEventListener('click', () => {
        goToSlide(idx);
        toggleOverview(false);
      });

      frag.appendChild(card);
    });

    overviewGrid.appendChild(frag);
    overviewBuilt = true;
  }

  function toggleOverview(forceState) {
    const shouldOpen = typeof forceState === 'boolean'
      ? forceState
      : !overviewOverlay.classList.contains('is-open');

    if (shouldOpen) {
      buildOverview();
      overviewOverlay.classList.add('is-open');
      overviewOverlay.setAttribute('aria-hidden', 'false');
      btnOverview.classList.add('is-active');
      requestAnimationFrame(scaleThumbnails);
    } else {
      overviewOverlay.classList.remove('is-open');
      overviewOverlay.setAttribute('aria-hidden', 'true');
      btnOverview.classList.remove('is-active');
    }
  }

  function toggleNotes(forceState) {
    const shouldOpen = typeof forceState === 'boolean'
      ? forceState
      : !notesDrawer.classList.contains('is-open');

    notesDrawer.classList.toggle('is-open', shouldOpen);
    notesDrawer.setAttribute('aria-hidden', shouldOpen ? 'false' : 'true');
    btnNotes.classList.toggle('is-active', shouldOpen);
  }

  async function toggleFullscreen() {
    try {
      if (!document.fullscreenElement) {
        await shell.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch (_err) {
      // Fallback ignored cleanly if browser blocks fullscreen in restricted frame
    }
  }

  function resetIdleTimer() {
    shell.classList.remove('controls-hidden');
    if (idleTimer) clearTimeout(idleTimer);
    if (document.fullscreenElement) {
      idleTimer = setTimeout(() => {
        if (!notesDrawer.classList.contains('is-open') && !overviewOverlay.classList.contains('is-open')) {
          shell.classList.add('controls-hidden');
        }
      }, 2800);
    }
  }

  function syncFullscreenState() {
    const isFs = Boolean(document.fullscreenElement);
    shell.classList.toggle('is-fullscreen', isFs);
    btnFullscreen.classList.toggle('is-active', isFs);
    const label = btnFullscreen.querySelector('.ctrl-btn-label');
    if (label) label.textContent = isFs ? 'Exit Fullscreen' : 'Fullscreen';
    computeScale();
    resetIdleTimer();
  }

  function parseInitialHash() {
    const match = window.location.hash.match(/slide-(\d+)/i);
    if (match) {
      const idx = parseInt(match[1], 10) - 1;
      if (!Number.isNaN(idx) && idx >= 0 && idx < totalSlides) {
        return idx;
      }
    }
    return 0;
  }

  // Event Listeners
  btnPrev.addEventListener('click', prevSlide);
  btnNext.addEventListener('click', nextSlide);
  btnRestart.addEventListener('click', () => goToSlide(0));
  btnOverview.addEventListener('click', () => toggleOverview());
  btnCloseOverview.addEventListener('click', () => toggleOverview(false));
  btnNotes.addEventListener('click', () => toggleNotes());
  btnCloseNotes.addEventListener('click', () => toggleNotes(false));
  btnFullscreen.addEventListener('click', toggleFullscreen);

  document.addEventListener('keydown', (e) => {
    if (e.target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return;
    resetIdleTimer();

    const overviewOpen = overviewOverlay.classList.contains('is-open');

    if (e.key === 'Escape') {
      if (overviewOpen) {
        e.preventDefault();
        toggleOverview(false);
      } else if (notesDrawer.classList.contains('is-open')) {
        e.preventDefault();
        toggleNotes(false);
      }
      return;
    }

    if (overviewOpen) {
      if (e.key === 'o' || e.key === 'O' || e.key === 'g' || e.key === 'G') {
        e.preventDefault();
        toggleOverview(false);
      }
      return;
    }

    switch (e.key) {
      case 'ArrowRight':
      case 'PageDown':
      case ' ':
        e.preventDefault();
        nextSlide();
        break;
      case 'ArrowLeft':
      case 'PageUp':
        e.preventDefault();
        prevSlide();
        break;
      case 'Home':
      case 'r':
      case 'R':
        e.preventDefault();
        goToSlide(0);
        break;
      case 'End':
        e.preventDefault();
        goToSlide(totalSlides - 1);
        break;
      case 'f':
      case 'F':
        e.preventDefault();
        toggleFullscreen();
        break;
      case 'o':
      case 'O':
      case 'g':
      case 'G':
        e.preventDefault();
        toggleOverview();
        break;
      case 'n':
      case 'N':
        e.preventDefault();
        toggleNotes();
        break;
      default:
        if (/^[1-9]$/.test(e.key)) {
          const target = parseInt(e.key, 10) - 1;
          if (target < totalSlides) goToSlide(target);
        } else if (e.key === '0' && totalSlides >= 10) {
          goToSlide(9);
        }
        break;
    }
  });

  // Touch / Swipe Navigation
  stage.addEventListener('touchstart', (e) => {
    if (e.changedTouches.length !== 1) return;
    touchStartX = e.changedTouches[0].clientX;
    touchStartY = e.changedTouches[0].clientY;
  }, { passive: true });

  stage.addEventListener('touchend', (e) => {
    if (touchStartX === null || e.changedTouches.length !== 1) return;
    const dx = e.changedTouches[0].clientX - touchStartX;
    const dy = e.changedTouches[0].clientY - touchStartY;
    touchStartX = null;
    touchStartY = null;
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.4) {
      if (dx < 0) nextSlide();
      else prevSlide();
    }
  }, { passive: true });

  window.addEventListener('resize', () => {
    computeScale();
    scaleThumbnails();
  });

  window.addEventListener('hashchange', () => {
    goToSlide(parseInitialHash(), false);
  });

  document.addEventListener('fullscreenchange', syncFullscreenState);
  shell.addEventListener('mousemove', resetIdleTimer, { passive: true });

  window.addEventListener('message', (e) => {
    const data = e.data;
    if (!data || typeof data !== 'object') return;
    if (data.type === 'smartavatar:goToSlide' && typeof data.index === 'number') {
      goToSlide(data.index, false, false);
    } else if (data.type === 'smartavatar:next') {
      nextSlide();
    } else if (data.type === 'smartavatar:prev') {
      prevSlide();
    } else if (data.type === 'smartavatar:toggleOverview') {
      toggleOverview(typeof data.open === 'boolean' ? data.open : undefined);
    }
  });

  // Initialize
  shell.classList.add('is-instant');
  if (isEmbedded) {
    shell.classList.add('is-embedded');
  }
  computeScale();
  goToSlide(parseInitialHash(), !isEmbedded, false);
  if (stage) void stage.offsetWidth;
  setTimeout(() => {
    shell.classList.remove('is-instant');
  }, 60);
  if (window.self !== window.top) {
    try {
      window.parent.postMessage({ type: 'smartavatar:ready', index: currentIndex, total: totalSlides }, '*');
    } catch (_err) {
      // Ignore restricted cross-frame messaging
    }
  }
})();
