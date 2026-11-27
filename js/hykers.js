/* ==========================================================================
   LaFerrari Redesign V2 — HY-KERS 9,250 rpm Dual-Canvas Telemetry Workbench
   Left: Overhead V12 Engine Bay + Live Energy Flux / Ram-Air Vector Stream
   Right: Dual-Path Torque-Fill Curve + V12 NA Baseline Toggle + Web Audio Synth
   ========================================================================== */
(function () {
  'use strict';

  var section = document.getElementById('hykers');
  var curveCanvas = document.getElementById('hykersCanvas');
  var flowCanvas = document.getElementById('hykersFlowCanvas');
  if (!section || !curveCanvas) return;

  var ctx = curveCanvas.getContext('2d');
  var fctx = flowCanvas ? flowCanvas.getContext('2d') : null;

  var slider = document.getElementById('rpmSlider');
  var modeBtns = Array.prototype.slice.call(section.querySelectorAll('[data-hykers-mode]'));
  var compareBtn = document.getElementById('compareNaBtn');
  var sweepBtn = document.getElementById('hykersSweepBtn');
  var statusBox = document.getElementById('labStageStatus');
  var statusText = document.getElementById('labBadgeText');

  var els = {
    v12: document.getElementById('hudV12'),
    motor: document.getElementById('hudMotor'),
    total: document.getElementById('hudTotal'),
    torque: document.getElementById('hudTorque'),
    speed: document.getElementById('hudSpeed'),
    rpm: document.getElementById('hudRpm')
  };

  var isEn = (document.documentElement.lang || '').toLowerCase().indexOf('en') === 0;
  var reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var RPM_MIN = 900;
  var RPM_MAX = 9250;

  var MODES = {
    strada:  { label: 'STRADA',      v12Peak: 800, v12TqPeak: 700, motorMax: 163,  regen: false },
    qualify: { label: 'QUALIFY',     v12Peak: 860, v12TqPeak: 750, motorMax: 190,  regen: false },
    longrun: { label: 'LONG RUN',    v12Peak: 860, v12TqPeak: 750, motorMax: 130,  regen: false },
    charge:  { label: 'FAST CHARGE', v12Peak: 800, v12TqPeak: 700, motorMax: -145, regen: true  }
  };

  var state = {
    mode: 'strada',
    compareNa: true,
    targetRpm: 5400,
    rpm: reducedMotion ? 5400 : 3400,
    sweeping: false,
    sweepDir: 1,
    dragging: false,
    inView: false,
    awakened: false,
    rafId: null,
    lastTs: 0,
    phase: 0
  };

  var lastDom = {};
  function setVal(key, el, html) {
    if (!el || lastDom[key] === html) return;
    lastDom[key] = html;
    el.innerHTML = html;
  }

  /* ---- Physics Curve Model ---- */
  function computeV12Torque(rpm, cfg) {
    if (rpm <= RPM_MIN + 40) return 0;
    var x = Math.max(0, Math.min(1, (rpm - RPM_MIN) / (RPM_MAX - RPM_MIN)));
    var shape = 0.62 + 0.38 * Math.sin(Math.min(1, x / 0.72) * (Math.PI / 2)) - 0.11 * Math.pow(Math.max(0, x - 0.72) / 0.28, 1.5);
    return cfg.regen ? Math.round(cfg.v12TqPeak * shape * 0.28) : Math.round(cfg.v12TqPeak * shape);
  }

  function computeMotorTorque(rpm, cfg) {
    if (rpm <= RPM_MIN + 40) return 0;
    if (cfg.regen) {
      var regFactor = Math.min(1, Math.max(0, (rpm - 1400) / 3600));
      return -Math.round(180 * regFactor);
    }
    var x = (rpm - RPM_MIN) / (RPM_MAX - RPM_MIN);
    var fill = 265 * (1 - 0.56 * Math.pow(x, 1.15));
    if (cfg.motorMax === 190) fill *= 1.12;
    if (cfg.motorMax === 130) fill *= 0.80;
    return Math.round(Math.max(85, fill));
  }

  function torqueToCv(torqueNm, rpm) {
    if (rpm <= RPM_MIN + 40 || torqueNm === 0) return 0;
    return (torqueNm * (2 * Math.PI * rpm / 60) / 1000) * 1.35962;
  }

  function computePoint(rpm, modeKey) {
    var cfg = MODES[modeKey] || MODES.strada;
    if (rpm <= RPM_MIN + 40) {
      return { rpm: RPM_MIN, v12Cv: 0, motorCv: 0, totalCv: 0, totalTq: 0, gear: 'N', speed: 0 };
    }
    var v12Tq = computeV12Torque(rpm, cfg);
    var motorTq = computeMotorTorque(rpm, cfg);
    var v12Cv = Math.min(cfg.v12Peak, Math.max(0, Math.round((cfg.v12Peak / 748) * torqueToCv(v12Tq, rpm))));
    var rawMotorCv = torqueToCv(motorTq, rpm);
    var motorCv = cfg.regen
      ? Math.max(cfg.motorMax, Math.min(0, Math.round(rawMotorCv * 1.15)))
      : Math.min(cfg.motorMax, Math.max(0, Math.round(rawMotorCv * 0.92)));

    var totalCv = Math.max(0, v12Cv + motorCv);
    if (!cfg.regen && modeKey === 'strada' && rpm >= 8800) totalCv = Math.min(963, totalCv);
    if (!cfg.regen && modeKey === 'qualify' && rpm >= 8900) totalCv = Math.min(1050, totalCv);

    var totalTq = Math.max(0, v12Tq + motorTq);
    if (!cfg.regen && rpm > 2200 && totalTq > 900) totalTq = Math.min(960, totalTq);

    var normRpm = (rpm - RPM_MIN) / (RPM_MAX - RPM_MIN);
    var gear = Math.min(7, Math.max(1, Math.floor(normRpm * 6.99) + 1));
    var speed = Math.round(32 + Math.pow(normRpm, 1.18) * 323);

    return {
      rpm: Math.round(rpm),
      v12Cv: v12Cv,
      motorCv: motorCv,
      totalCv: totalCv,
      totalTq: totalTq,
      gear: String(gear),
      speed: speed
    };
  }

  /* ---- Canvas Sizing ---- */
  var pad = { left: 42, right: 16, top: 20, bottom: 26 };
  var cssW = 0, cssH = 0, flowW = 0, flowH = 0;

  function resizeCanvases() {
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var rect = curveCanvas.getBoundingClientRect();
    if (rect.width && rect.height) {
      cssW = rect.width; cssH = rect.height;
      curveCanvas.width = Math.round(cssW * dpr);
      curveCanvas.height = Math.round(cssH * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    if (flowCanvas && fctx) {
      var fr = flowCanvas.getBoundingClientRect();
      if (fr.width && fr.height) {
        flowW = fr.width; flowH = fr.height;
        flowCanvas.width = Math.round(flowW * dpr);
        flowCanvas.height = Math.round(flowH * dpr);
        fctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
    }
    drawCurve();
    drawFlow();
  }

  /* ---- Left Canvas: Overhead V12 Energy Flux + Ram-Air Streamlines ---- */
  function drawFlow() {
    if (!fctx || !flowW || !flowH) return;
    fctx.clearRect(0, 0, flowW, flowH);

    var cfg = MODES[state.mode] || MODES.strada;
    var pt = computePoint(state.rpm, state.mode);
    var norm = Math.max(0, (state.rpm - RPM_MIN) / (RPM_MAX - RPM_MIN));
    var dir = cfg.regen ? -1 : 1;

    fctx.save();
    // 1. Symmetric Intake Ram-Air Streamlines Entering Rear Quarter Ducts (+5 cv at high speed)
    var airAlpha = 0.14 + norm * 0.42;
    fctx.strokeStyle = cfg.regen ? 'rgba(143, 164, 184, ' + airAlpha.toFixed(2) + ')' : 'rgba(244, 243, 239, ' + airAlpha.toFixed(2) + ')';
    fctx.lineWidth = 1.1;

    [-1, 1].forEach(function (side) {
      var yBase = flowH * (0.5 + side * 0.27);
      fctx.beginPath();
      fctx.moveTo(flowW * 0.16, yBase + side * 12);
      fctx.bezierCurveTo(flowW * 0.34, yBase + side * 4, flowW * 0.48, flowH * (0.5 + side * 0.15), flowW * 0.62, flowH * (0.5 + side * 0.08));
      fctx.stroke();

      // Animated pulse dot along air streamline
      if (pt.speed > 0) {
        var t = (state.phase * (0.6 + norm * 1.4)) % 1;
        var px = flowW * (0.16 + t * 0.46);
        var py = yBase + side * (12 * (1 - t) - t * 6);
        fctx.fillStyle = cfg.regen ? '#8FA4B8' : '#FFFFFF';
        fctx.beginPath();
        fctx.arc(px, py, 2.2, 0, Math.PI * 2);
        fctx.fill();
      }
    });

    // 2. Central HY-KERS Electric Flux Channel (Battery behind cabin <-> DCT/Motor)
    var fluxColor = cfg.regen ? 'rgba(143, 164, 184, 0.78)' : 'rgba(242, 38, 31, 0.82)';
    var lineW = 1.6 + Math.abs(pt.motorCv) / 160;
    fctx.strokeStyle = fluxColor;
    fctx.lineWidth = lineW;
    fctx.setLineDash([5, 6]);
    fctx.lineDashOffset = -dir * state.phase * 38;
    fctx.beginPath();
    fctx.moveTo(flowW * 0.25, flowH * 0.5);
    fctx.lineTo(flowW * 0.72, flowH * 0.5);
    fctx.stroke();
    fctx.setLineDash([]);

    // Flux Core Node
    var nodeX = dir > 0 ? flowW * (0.28 + ((state.phase * 0.7) % 1) * 0.42) : flowW * (0.70 - ((state.phase * 0.7) % 1) * 0.42);
    if (Math.abs(pt.motorCv) > 5) {
      fctx.fillStyle = cfg.regen ? '#8FA4B8' : '#F2261F';
      fctx.beginPath();
      fctx.arc(nodeX, flowH * 0.5, 3.6, 0, Math.PI * 2);
      fctx.fill();
    }

    // Minimal Ram-Air Label
    if (!cfg.regen && pt.speed >= 160) {
      fctx.font = '10px ui-monospace, SFMono-Regular, Consolas, monospace';
      fctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
      fctx.textAlign = 'right';
      fctx.fillText('RAM AIR +5 CV', flowW - 10, flowH - 10);
    }
    fctx.restore();
  }

  /* ---- Right Canvas: Dual-Path Torque-Fill Curve ---- */
  function rpmToX(rpm) {
    var plotW = cssW - pad.left - pad.right;
    return pad.left + ((rpm - RPM_MIN) / (RPM_MAX - RPM_MIN)) * plotW;
  }

  function drawCurve() {
    if (!cssW || !cssH) return;
    ctx.clearRect(0, 0, cssW, cssH);

    var cfg = MODES[state.mode] || MODES.strada;
    var plotH = cssH - pad.top - pad.bottom;
    var scaleMax = cfg.regen ? 960 : 1120;
    var scaleMin = cfg.regen ? -220 : 0;

    function yMap(v) {
      return pad.top + ((scaleMax - v) / (scaleMax - scaleMin)) * plotH;
    }

    var zeroY = yMap(0);
    ctx.save();
    ctx.font = '10px ui-monospace, SFMono-Regular, Consolas, monospace';
    ctx.textBaseline = 'middle';

    // Redline Zone (9,000 - 9,250 rpm)
    var rx9000 = rpmToX(9000);
    ctx.fillStyle = 'rgba(217, 20, 20, 0.15)';
    ctx.fillRect(rx9000, pad.top, cssW - pad.right - rx9000, plotH);

    var yTicks = cfg.regen ? [-200, 0, 300, 600, 900] : [0, 300, 600, 900, 1050];
    yTicks.forEach(function (tv) {
      var yy = Math.round(yMap(tv)) + 0.5;
      ctx.strokeStyle = tv === 0 ? 'rgba(255, 255, 255, 0.24)' : 'rgba(255, 255, 255, 0.07)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(pad.left, yy);
      ctx.lineTo(cssW - pad.right, yy);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.44)';
      ctx.textAlign = 'right';
      ctx.fillText(String(tv), pad.left - 8, yy);
    });

    [1000, 3000, 5000, 7000, 9000, 9250].forEach(function (rv) {
      var xx = Math.round(rpmToX(rv)) + 0.5;
      ctx.strokeStyle = rv === 9250 ? 'rgba(242, 38, 31, 0.48)' : 'rgba(255, 255, 255, 0.06)';
      ctx.beginPath();
      ctx.moveTo(xx, pad.top);
      ctx.lineTo(xx, pad.top + plotH);
      ctx.stroke();
      if (rv === 9000) return;
      ctx.fillStyle = rv === 9250 ? 'rgba(242, 38, 31, 0.85)' : 'rgba(255, 255, 255, 0.44)';
      ctx.textAlign = rv === 9250 ? 'right' : 'center';
      ctx.fillText(rv === 9250 ? '9,250' : (rv / 1000) + 'k', xx, cssH - 9);
    });

    var steps = 72;
    var pts = [];
    for (var i = 0; i <= steps; i++) {
      var r = RPM_MIN + (i / steps) * (RPM_MAX - RPM_MIN);
      var pt = computePoint(r, state.mode);
      pts.push({ x: rpmToX(r), v12Y: yMap(pt.v12Cv), totY: yMap(pt.totalCv), regenY: yMap(pt.motorCv) });
    }

    // Torque-Fill / Regen Shaded Envelope
    ctx.beginPath();
    if (cfg.regen) {
      ctx.moveTo(pts[0].x, zeroY);
      for (var k = 0; k < pts.length; k++) ctx.lineTo(pts[k].x, pts[k].regenY);
      ctx.lineTo(pts[pts.length - 1].x, zeroY);
      ctx.closePath();
      ctx.fillStyle = 'rgba(143, 164, 184, 0.25)';
      ctx.fill();
    } else if (state.compareNa) {
      ctx.moveTo(pts[0].x, pts[0].v12Y);
      for (var a = 1; a < pts.length; a++) ctx.lineTo(pts[a].x, pts[a].v12Y);
      for (var b = pts.length - 1; b >= 0; b--) ctx.lineTo(pts[b].x, pts[b].totY);
      ctx.closePath();
      var gFill = ctx.createLinearGradient(0, pad.top, 0, pad.top + plotH);
      gFill.addColorStop(0, 'rgba(242, 38, 31, 0.34)');
      gFill.addColorStop(1, 'rgba(217, 20, 20, 0.08)');
      ctx.fillStyle = gFill;
      ctx.fill();
    }

    // V12 Natural Aspiration Baseline Curve
    if (state.compareNa || cfg.regen) {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.lineWidth = 1.6;
      if (!cfg.regen) ctx.setLineDash([4, 4]);
      ctx.beginPath();
      for (var m = 0; m < pts.length; m++) {
        if (m === 0) ctx.moveTo(pts[m].x, pts[m].v12Y);
        else ctx.lineTo(pts[m].x, pts[m].v12Y);
      }
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Combined Output / Regen Curve
    ctx.strokeStyle = cfg.regen ? '#8FA4B8' : '#F2261F';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    for (var n = 0; n < pts.length; n++) {
      var yy2 = cfg.regen ? pts[n].regenY : pts[n].totY;
      if (n === 0) ctx.moveTo(pts[n].x, yy2);
      else ctx.lineTo(pts[n].x, yy2);
    }
    ctx.stroke();

    // Active Cursor
    var cur = computePoint(state.rpm, state.mode);
    var curX = rpmToX(state.rpm);
    var curV12Y = yMap(cur.v12Cv);
    var curTotY = yMap(cfg.regen ? cur.motorCv : cur.totalCv);

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.50)';
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(curX, pad.top);
    ctx.lineTo(curX, pad.top + plotH);
    ctx.stroke();
    ctx.setLineDash([]);

    if (!cfg.regen && state.compareNa && cur.motorCv > 0) {
      ctx.strokeStyle = '#F2261F';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(curX, curV12Y);
      ctx.lineTo(curX, curTotY);
      ctx.stroke();

      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(curX, curV12Y, 3.6, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = cfg.regen ? '#8FA4B8' : '#F2261F';
    ctx.beginPath();
    ctx.arc(curX, curTotY, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    var tag = cur.rpm + ' rpm · ' + cur.totalCv + ' cv';
    var tw = ctx.measureText(tag).width + 14;
    var tx = curX + 10 + tw > cssW - pad.right ? curX - tw - 10 : curX + 10;
    var ty = Math.max(pad.top + 10, Math.min(pad.top + plotH - 22, curTotY - 12));
    ctx.fillStyle = 'rgba(5, 5, 6, 0.88)';
    ctx.fillRect(tx, ty - 10, tw, 20);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.lineWidth = 1;
    ctx.strokeRect(tx, ty - 10, tw, 20);
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'left';
    ctx.fillText(tag, tx + 7, ty);

    ctx.restore();
  }

  function syncUI() {
    var cfg = MODES[state.mode] || MODES.strada;
    var pt = computePoint(state.rpm, state.mode);
    var pct = ((state.rpm - RPM_MIN) / (RPM_MAX - RPM_MIN)) * 100;

    if (slider) {
      slider.value = String(Math.round(state.rpm));
      slider.style.setProperty('--pct', pct.toFixed(1) + '%');
    }

    if (statusBox) statusBox.classList.toggle('is-regen', cfg.regen);
    if (statusText) statusText.textContent = cfg.label + ' · ' + pt.rpm + ' RPM';

    setVal('v12', els.v12, pt.v12Cv + '<em>cv</em>');
    var sign = pt.motorCv > 0 ? '+' : '';
    setVal('motor', els.motor, sign + pt.motorCv + '<em>cv</em>');
    if (els.motor) {
      els.motor.classList.toggle('is-accent', !cfg.regen);
      els.motor.classList.toggle('is-regen', cfg.regen);
    }
    setVal('total', els.total, pt.totalCv + '<em>cv</em>');
    setVal('torque', els.torque, pt.totalTq + '<em>N·m</em>');
    var spd = String(pt.speed).padStart(3, '0');
    var gLbl = isEn ? 'G' : '挡';
    var gStr = pt.gear === 'N' ? 'N' : (pt.gear + ' ' + gLbl);
    setVal('speed', els.speed, spd + '<em>km/h</em> · ' + gStr);
    if (els.rpm) els.rpm.textContent = pt.rpm.toLocaleString('en-US') + ' rpm';

    drawCurve();
    drawFlow();
  }

  /* ---- Controlled Animation Loop ---- */
  function tick(ts) {
    if (!state.inView || document.hidden) {
      state.rafId = null;
      return;
    }
    var dt = state.lastTs ? Math.min(0.05, (ts - state.lastTs) / 1000) : 0.016;
    state.lastTs = ts;
    state.phase += dt;

    if (state.sweeping) {
      state.targetRpm += state.sweepDir * 4200 * dt;
      if (state.targetRpm >= RPM_MAX) {
        state.targetRpm = RPM_MAX;
        state.sweepDir = -1;
      } else if (state.targetRpm <= 1800 && state.sweepDir < 0) {
        state.targetRpm = 5400;
        state.sweeping = false;
        if (sweepBtn) {
          sweepBtn.classList.remove('is-active');
          sweepBtn.setAttribute('aria-pressed', 'false');
        }
      }
    }

    var diff = state.targetRpm - state.rpm;
    if (Math.abs(diff) > 1.5) {
      state.rpm += diff * Math.min(1, dt * 11);
      syncUI();
    } else if (state.rpm !== state.targetRpm) {
      state.rpm = state.targetRpm;
      syncUI();
    } else {
      drawFlow();
    }

    state.rafId = window.requestAnimationFrame(tick);
  }

  function startLoop() {
    if (!state.inView || document.hidden || state.rafId) return;
    state.lastTs = 0;
    state.rafId = window.requestAnimationFrame(tick);
  }

  function stopLoop() {
    if (state.rafId) {
      window.cancelAnimationFrame(state.rafId);
      state.rafId = null;
    }
  }

  /* ---- Controls ---- */
  modeBtns.forEach(function (btn) {
    btn.addEventListener('click', function () {
      var m = btn.getAttribute('data-hykers-mode');
      if (!MODES[m]) return;
      state.sweeping = false;
      if (sweepBtn) { sweepBtn.classList.remove('is-active'); sweepBtn.setAttribute('aria-pressed', 'false'); }
      state.mode = m;
      modeBtns.forEach(function (b) {
        var on = b === btn;
        b.classList.toggle('is-active', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      syncUI();
    });
  });

  if (compareBtn) {
    compareBtn.addEventListener('click', function () {
      state.compareNa = !state.compareNa;
      compareBtn.classList.toggle('is-active', state.compareNa);
      compareBtn.setAttribute('aria-pressed', state.compareNa ? 'true' : 'false');
      drawCurve();
    });
  }

  if (sweepBtn) {
    sweepBtn.addEventListener('click', function () {
      state.sweeping = !state.sweeping;
      state.sweepDir = 1;
      sweepBtn.classList.toggle('is-active', state.sweeping);
      sweepBtn.setAttribute('aria-pressed', state.sweeping ? 'true' : 'false');
      if (state.sweeping && state.rpm > RPM_MAX - 250) state.targetRpm = 1400;
      startLoop();
    });
  }

  if (slider) {
    slider.addEventListener('input', function () {
      state.sweeping = false;
      if (sweepBtn) { sweepBtn.classList.remove('is-active'); sweepBtn.setAttribute('aria-pressed', 'false'); }
      state.targetRpm = Number(slider.value);
      state.rpm = state.targetRpm;
      syncUI();
    });
  }

  function scrubFromPointer(clientX) {
    var rect = curveCanvas.getBoundingClientRect();
    var plotW = rect.width - pad.left - pad.right;
    if (plotW <= 0) return;
    var ratio = Math.max(0, Math.min(1, (clientX - rect.left - pad.left) / plotW));
    state.sweeping = false;
    if (sweepBtn) { sweepBtn.classList.remove('is-active'); sweepBtn.setAttribute('aria-pressed', 'false'); }
    state.targetRpm = Math.round(RPM_MIN + ratio * (RPM_MAX - RPM_MIN));
    state.rpm = state.targetRpm;
    syncUI();
  }

  curveCanvas.addEventListener('pointerdown', function (ev) {
    state.dragging = true;
    curveCanvas.setPointerCapture(ev.pointerId);
    scrubFromPointer(ev.clientX);
  });
  curveCanvas.addEventListener('pointermove', function (ev) {
    if (state.dragging) scrubFromPointer(ev.clientX);
  });
  curveCanvas.addEventListener('pointerup', function (ev) {
    state.dragging = false;
    try { curveCanvas.releasePointerCapture(ev.pointerId); } catch (e) {}
  });
  curveCanvas.addEventListener('pointercancel', function () { state.dragging = false; });

  if (window.ResizeObserver) {
    new ResizeObserver(resizeCanvases).observe(curveCanvas);
    if (flowCanvas) new ResizeObserver(resizeCanvases).observe(flowCanvas);
  } else {
    window.addEventListener('resize', resizeCanvases);
  }

  if (window.IntersectionObserver) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        state.inView = entry.isIntersecting;
        if (entry.isIntersecting) {
          if (!state.awakened && !reducedMotion) {
            state.awakened = true;
            state.targetRpm = 5400;
          }
          startLoop();
        } else {
          stopLoop();
        }
      });
    }, { threshold: 0.05 });
    io.observe(section);
  } else {
    state.inView = true;
    startLoop();
  }

  document.addEventListener('visibilitychange', function () {
    if (document.hidden) {
      stopLoop();
    } else if (state.inView) {
      startLoop();
    }
  });

  resizeCanvases();
  syncUI();
})();
