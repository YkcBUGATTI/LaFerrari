/* ==========================================================================
   LaFerrari Redesign V2 — Multi-Stage Tabs, Aero Pins, White Gallery & Carousel
   ========================================================================== */
(function () {
  'use strict';

  /* 1. Full-Bleed Cinema Stages (with optional bidirectional spatial pins) */
  document.querySelectorAll('.cinema-stage[data-stage]').forEach(function (stage) {
    var tabs = Array.prototype.slice.call(stage.querySelectorAll('.stage-tab[data-target]'));
    var layers = Array.prototype.slice.call(stage.querySelectorAll('.cinema-stage__layer[data-layer]'));
    var pins = Array.prototype.slice.call(stage.querySelectorAll('.aero-pin[data-target]'));
    var titleEl = stage.querySelector('[data-stage-title]');
    var copyEl = stage.querySelector('[data-stage-copy]');
    var copyWrap = stage.querySelector('.cinema-stage__copy');

    function activate(target) {
      var activeTab = tabs.find(function (t) { return t.getAttribute('data-target') === target; });
      if (!activeTab) return;

      tabs.forEach(function (t) {
        var on = t === activeTab;
        t.classList.toggle('is-active', on);
        t.setAttribute('aria-selected', on ? 'true' : 'false');
      });

      layers.forEach(function (ly) {
        ly.classList.toggle('is-active', ly.getAttribute('data-layer') === target);
      });

      pins.forEach(function (p) {
        p.classList.toggle('is-active', p.getAttribute('data-target') === target);
      });

      var nextTitle = activeTab.getAttribute('data-title');
      var nextCopy = activeTab.getAttribute('data-copy');
      if (copyWrap && (nextTitle || nextCopy)) {
        copyWrap.classList.add('is-swapping');
        setTimeout(function () {
          if (titleEl && nextTitle) titleEl.textContent = nextTitle;
          if (copyEl && nextCopy) copyEl.textContent = nextCopy;
          copyWrap.classList.remove('is-swapping');
        }, 120);
      }

      if (window.LaFerrariSyncStageVideos) {
        window.LaFerrariSyncStageVideos(stage);
      }
    }

    tabs.forEach(function (t) {
      t.addEventListener('click', function () {
        activate(t.getAttribute('data-target'));
      });
    });

    pins.forEach(function (p) {
      p.addEventListener('click', function () {
        activate(p.getAttribute('data-target'));
      });
    });
  });

  /* 2. Pure White Centro Stile Sketch Gallery Switcher */
  var sketchTabs = Array.prototype.slice.call(document.querySelectorAll('.sketch-tab[data-src]'));
  var sketchWrap = document.getElementById('sketchCanvasWrap');
  var sketchImg = document.getElementById('sketchImg');
  var sketchTitle = document.getElementById('sketchTitle');
  var sketchDesc = document.getElementById('sketchDesc');

  if (sketchTabs.length && sketchImg && sketchWrap) {
    sketchTabs.forEach(function (tab) {
      tab.addEventListener('click', function () {
        sketchTabs.forEach(function (b) {
          var on = b === tab;
          b.classList.toggle('is-active', on);
          b.setAttribute('aria-selected', on ? 'true' : 'false');
        });
        var src = tab.getAttribute('data-src');
        var alt = tab.getAttribute('data-alt') || '';
        var title = tab.getAttribute('data-title') || '';
        var desc = tab.getAttribute('data-desc') || '';
        var mode = tab.getAttribute('data-mode') || 'multiply';

        sketchWrap.classList.toggle('is-multiply', mode === 'multiply');
        sketchWrap.classList.toggle('is-framed', mode === 'framed');
        sketchImg.src = src;
        sketchImg.alt = alt;
        sketchWrap.setAttribute('data-lightbox-src', src);
        sketchWrap.setAttribute('data-lightbox-alt', alt);
        sketchWrap.setAttribute('data-lightbox-cap', title + (desc ? ' — ' + desc : ''));
        if (sketchTitle) sketchTitle.textContent = title;
        if (sketchDesc) sketchDesc.textContent = desc;
      });
    });
  }

  /* 3. XX Programme Variant Toggle (2014 FXX K vs 2017 FXX K Evo) */
  var xxTabs = Array.prototype.slice.call(document.querySelectorAll('[data-xx-tab]'));
  var xxPanels = Array.prototype.slice.call(document.querySelectorAll('[data-xx-panel]'));
  var xxHeroImg = document.getElementById('xxStudioImg');
  var xxStudioWrap = document.getElementById('xxStudioWrap');

  if (xxTabs.length) {
    xxTabs.forEach(function (tab) {
      tab.addEventListener('click', function () {
        var key = tab.getAttribute('data-xx-tab');
        xxTabs.forEach(function (t) {
          var on = t === tab;
          t.classList.toggle('is-active', on);
          t.setAttribute('aria-selected', on ? 'true' : 'false');
        });
        xxPanels.forEach(function (p) {
          if (p.getAttribute('data-xx-panel') === key) p.removeAttribute('hidden');
          else p.setAttribute('hidden', '');
        });
        if (xxHeroImg && xxStudioWrap) {
          var src = tab.getAttribute('data-src');
          var srcset = tab.getAttribute('data-srcset') || '';
          var alt = tab.getAttribute('data-alt') || '';
          var cap = tab.getAttribute('data-cap') || '';
          if (src) {
            xxHeroImg.src = src;
            if (srcset) xxHeroImg.srcset = srcset;
            else xxHeroImg.removeAttribute('srcset');
            xxHeroImg.alt = alt;
            xxStudioWrap.setAttribute('data-lightbox-src', src);
            xxStudioWrap.setAttribute('data-lightbox-alt', alt);
            xxStudioWrap.setAttribute('data-lightbox-cap', cap);
            if (key === 'fxxk') xxStudioWrap.setAttribute('data-lightbox-dark', '');
            else xxStudioWrap.removeAttribute('data-lightbox-dark');
          }
        }
      });
    });
  }

  /* 4. Interactive Lineage Columns & Model Comparison Strip */
  ['.lineage-cols .lineage-col', '.modes-row .mode-row-btn'].forEach(function (sel) {
    var items = Array.prototype.slice.call(document.querySelectorAll(sel));
    items.forEach(function (item) {
      item.addEventListener('click', function () {
        items.forEach(function (it) { it.classList.toggle('is-active', it === item); });
      });
    });
  });

  /* 5. Specification Ledger Filter */
  var specTabs = Array.prototype.slice.call(document.querySelectorAll('.spec-tab[data-cat]'));
  var ledgerItems = Array.prototype.slice.call(document.querySelectorAll('.ledger-item[data-cat]'));
  if (specTabs.length && ledgerItems.length) {
    specTabs.forEach(function (tab) {
      tab.addEventListener('click', function () {
        var cat = tab.getAttribute('data-cat');
        specTabs.forEach(function (t) {
          var on = t === tab;
          t.classList.toggle('is-active', on);
          t.setAttribute('aria-selected', on ? 'true' : 'false');
        });
        ledgerItems.forEach(function (row) {
          var cats = (row.getAttribute('data-cat') || '').split(/\s+/);
          if (cat === 'all' || cats.indexOf(cat) !== -1) row.removeAttribute('hidden');
          else row.setAttribute('hidden', '');
        });
      });
    });
  }

  /* 6. IMAX Continuous Constant-Velocity Filmstrip Carousel */
  var track = document.getElementById('imaxTrack');
  if (track) {
    var carouselWrap = track.closest('.imax-carousel-wrap');
    var origSlides = Array.prototype.slice.call(track.querySelectorAll('.imax-slide'));
    var prevBtn = document.getElementById('imaxPrevBtn');
    var nextBtn = document.getElementById('imaxNextBtn');
    var playBtn = document.getElementById('imaxPlayBtn');
    var counterEl = document.getElementById('imaxCounter');
    var progEl = document.getElementById('imaxProgressBar');
    var lightboxEl = document.getElementById('lightbox');
    var reducedQuery = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;

    if (origSlides.length) {
      var origCount = origSlides.length;
      var reel = document.createElement('div');
      reel.className = 'imax-reel';

      origSlides.forEach(function (s) {
        reel.appendChild(s);
      });
      origSlides.forEach(function (s) {
        var clone = s.cloneNode(true);
        clone.classList.add('is-clone');
        clone.setAttribute('aria-hidden', 'true');
        clone.setAttribute('tabindex', '-1');
        var cImg = clone.querySelector('img');
        if (cImg) cImg.loading = 'eager';
        reel.appendChild(clone);
      });
      track.appendChild(reel);

      var firstClone = reel.children[origCount] || null;
      var loopWidth = 0;
      var offset = 0;
      var currentSpeed = 0;
      var nudgeDelta = 0;
      var inView = !('IntersectionObserver' in window);
      var isDragging = false;
      var userPaused = false;
      var lastTs = 0;
      var rafId = null;

      function pad2(n) {
        return n < 10 ? '0' + n : String(n);
      }

      function isReducedMotion() {
        return !!(reducedQuery && reducedQuery.matches);
      }

      function isLightboxOpen() {
        return !!(lightboxEl && (lightboxEl.classList.contains('is-open') || !lightboxEl.hasAttribute('hidden')));
      }

      function getBaseSpeed() {
        return window.innerWidth <= 600 ? 36 : 56;
      }

      function wrapOffset(v) {
        if (loopWidth <= 0) return 0;
        var r = v % loopWidth;
        return r < 0 ? r + loopWidth : r;
      }

      function applyVisual() {
        if (loopWidth <= 0) return;
        reel.style.transform = 'translate3d(' + (-offset).toFixed(2) + 'px, 0, 0)';
        if (progEl) {
          progEl.style.setProperty('--prog', (offset / loopWidth).toFixed(4));
        }
        if (counterEl) {
          var stepW = loopWidth / origCount;
          if (stepW > 0) {
            var activeIdx = Math.floor(wrapOffset(offset + stepW * 0.35) / stepW) % origCount;
            counterEl.textContent = pad2(activeIdx + 1) + ' / ' + pad2(origCount);
          }
        }
      }

      function measureLoop() {
        var prevLoop = loopWidth;
        var nextLoop = 0;
        if (firstClone && origSlides[0]) {
          nextLoop = firstClone.offsetLeft - origSlides[0].offsetLeft;
        }
        if (nextLoop > 10) {
          if (prevLoop > 10 && Math.abs(prevLoop - nextLoop) > 1) {
            offset = wrapOffset(offset * (nextLoop / prevLoop));
          }
          loopWidth = nextLoop;
          applyVisual();
        }
      }

      function shouldCruise() {
        return (
          origCount > 1 &&
          inView &&
          !document.hidden &&
          !userPaused &&
          !isDragging &&
          !isLightboxOpen() &&
          !isReducedMotion()
        );
      }

      function wakeLoop() {
        if (rafId === null) {
          lastTs = performance.now();
          rafId = requestAnimationFrame(onFrame);
        }
      }

      function onFrame(now) {
        rafId = null;
        if (loopWidth <= 0) measureLoop();
        if (!lastTs) lastTs = now;
        var dt = Math.min(0.05, Math.max(0, (now - lastTs) / 1000));
        lastTs = now;

        var targetSpeed = shouldCruise() ? getBaseSpeed() : 0;
        currentSpeed += (targetSpeed - currentSpeed) * Math.min(1, dt * 10);
        if (Math.abs(currentSpeed - targetSpeed) < 0.25) {
          currentSpeed = targetSpeed;
        }

        if (Math.abs(nudgeDelta) > 0.3) {
          var nudgeStep = nudgeDelta * Math.min(1, dt * 8);
          offset = wrapOffset(offset + nudgeStep);
          nudgeDelta -= nudgeStep;
        } else if (nudgeDelta !== 0) {
          offset = wrapOffset(offset + nudgeDelta);
          nudgeDelta = 0;
        }

        if (currentSpeed > 0) {
          offset = wrapOffset(offset + currentSpeed * dt);
        }

        applyVisual();

        if (shouldCruise() || currentSpeed > 0.25 || Math.abs(nudgeDelta) > 0.3) {
          rafId = requestAnimationFrame(onFrame);
        }
      }

      function syncState() {
        var cruising = shouldCruise();
        if (carouselWrap) {
          carouselWrap.classList.toggle('is-paused', !cruising);
        }
        if (playBtn) {
          playBtn.classList.toggle('is-paused', userPaused);
          playBtn.setAttribute('aria-pressed', userPaused ? 'true' : 'false');
          var lbl = userPaused
            ? (playBtn.getAttribute('data-lbl-play') || 'Resume gallery autoplay')
            : (playBtn.getAttribute('data-lbl-pause') || 'Pause gallery autoplay');
          playBtn.setAttribute('aria-label', lbl);
        }
        if (cruising || currentSpeed > 0.25 || Math.abs(nudgeDelta) > 0.3) {
          wakeLoop();
        }
      }

      function nudgeBy(dir) {
        measureLoop();
        if (loopWidth <= 0) return;
        var stepW = loopWidth / origCount;
        if (isReducedMotion()) {
          offset = wrapOffset(offset + dir * stepW);
          applyVisual();
          return;
        }
        nudgeDelta += dir * stepW;
        wakeLoop();
      }

      if (prevBtn) {
        prevBtn.addEventListener('click', function () {
          nudgeBy(-1);
        });
      }

      if (nextBtn) {
        nextBtn.addEventListener('click', function () {
          nudgeBy(1);
        });
      }

      if (playBtn) {
        playBtn.addEventListener('click', function () {
          userPaused = !userPaused;
          syncState();
        });
      }

      if (carouselWrap) {
        carouselWrap.addEventListener('keydown', function (e) {
          if (isLightboxOpen()) return;
          if (e.key === 'ArrowRight') {
            e.preventDefault();
            nudgeBy(1);
          } else if (e.key === 'ArrowLeft') {
            e.preventDefault();
            nudgeBy(-1);
          }
        });
      }

      var dragLastX = 0;
      var dragMoved = 0;
      var capturedDrag = false;
      var suppressClickUntil = 0;

      track.addEventListener('dragstart', function (e) {
        e.preventDefault();
      });

      track.addEventListener('pointerdown', function (e) {
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        isDragging = true;
        dragLastX = e.clientX;
        dragMoved = 0;
        capturedDrag = false;
        nudgeDelta = 0;
        currentSpeed = 0;
        track.classList.add('is-dragging');
        syncState();
      });

      window.addEventListener('pointermove', function (e) {
        if (!isDragging) return;
        var dx = e.clientX - dragLastX;
        dragLastX = e.clientX;
        dragMoved += Math.abs(dx);
        if (!capturedDrag && dragMoved > 6 && track.setPointerCapture) {
          capturedDrag = true;
          try { track.setPointerCapture(e.pointerId); } catch (_) {}
        }
        offset = wrapOffset(offset - dx);
        applyVisual();
      }, { passive: true });

      function endDrag(e) {
        if (!isDragging) return;
        isDragging = false;
        track.classList.remove('is-dragging');
        if (capturedDrag && track.releasePointerCapture && e && e.pointerId !== undefined) {
          try { track.releasePointerCapture(e.pointerId); } catch (_) {}
        }
        capturedDrag = false;
        if (dragMoved > 8) {
          suppressClickUntil = performance.now() + 240;
        }
        syncState();
      }

      window.addEventListener('pointerup', endDrag, { passive: true });
      window.addEventListener('pointercancel', endDrag, { passive: true });

      track.addEventListener('click', function (e) {
        if (performance.now() < suppressClickUntil) {
          e.preventDefault();
          e.stopPropagation();
        }
      }, true);

      track.addEventListener('wheel', function (e) {
        if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) {
          e.preventDefault();
          nudgeDelta = 0;
          offset = wrapOffset(offset + e.deltaX);
          applyVisual();
        }
      }, { passive: false });

      if ('IntersectionObserver' in window) {
        var obsTarget = carouselWrap || track;
        var trackObserver = new IntersectionObserver(function (entries) {
          entries.forEach(function (entry) {
            if (entry.isIntersecting !== inView) {
              inView = entry.isIntersecting;
              if (inView) measureLoop();
              syncState();
            }
          });
        }, { threshold: 0.1 });
        trackObserver.observe(obsTarget);
      }

      if ('ResizeObserver' in window) {
        var reelObserver = new ResizeObserver(measureLoop);
        reelObserver.observe(reel);
      }
      window.addEventListener('resize', measureLoop);

      if (lightboxEl && 'MutationObserver' in window) {
        var lbObserver = new MutationObserver(syncState);
        lbObserver.observe(lightboxEl, { attributes: true, attributeFilter: ['class', 'hidden'] });
      }

      document.addEventListener('visibilitychange', syncState);
      if (reducedQuery && reducedQuery.addEventListener) {
        reducedQuery.addEventListener('change', syncState);
      }

      measureLoop();
      syncState();
    }
  }
})();
