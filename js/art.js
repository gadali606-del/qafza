/* قفزة — canvas vector art: backgrounds (10 worlds), character, obstacles, coins (no bitmap assets) */
(function (root) {
  'use strict';
  var QArt = {};

  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
  function hash(n) { var x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }

  function rr(ctx, x, y, w, h, r) {
    r = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function ell(ctx, x, y, rx, ry) {
    ctx.beginPath();
    ctx.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), 0, 0, Math.PI * 2);
  }

  function layerX(i, spacing, W, offset, margin) {
    var span = W + margin * 2;
    var x = (i * spacing - offset) % span;
    if (x < 0) x += span;
    return x - margin;
  }

  function countFor(W, spacing, margin) {
    return Math.ceil((W + margin * 2) / spacing) + 2;
  }

  function hillLayer(ctx, W, gy, base, amp, wavelength, phase, color, offset, fill) {
    ctx.beginPath();
    ctx.moveTo(0, gy);
    for (var x = 0; x <= W + 8; x += 8) {
      var y = gy - base - amp * (0.55 + 0.45 * Math.sin((x + offset) / wavelength + phase)) - amp * 0.35 * Math.sin((x + offset) / (wavelength * 0.37) + phase * 2);
      ctx.lineTo(x, y);
    }
    ctx.lineTo(W, gy);
    ctx.closePath();
    ctx.fillStyle = fill || color;
    ctx.fill();
  }

  function starField(ctx, W, gy, t, count, maxY, alphaBase) {
    for (var i = 0; i < count; i++) {
      var x = hash(i * 3.1) * W;
      var y = hash(i * 7.7 + 5) * maxY;
      var tw = 0.45 + 0.45 * Math.sin(t * (1.2 + hash(i) * 1.8) + i);
      var r = 0.7 + hash(i + 9) * 1.4;
      ctx.globalAlpha = clamp(alphaBase * tw + 0.15, 0, 1);
      ctx.fillStyle = i % 5 === 0 ? '#ffe9a8' : '#ffffff';
      ell(ctx, x, y, r, r);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  /* ---------- backgrounds ---------- */
  function drawBackground(ctx, W, H, gy, w, dist, t) {
    var g = ctx.createLinearGradient(0, 0, 0, gy);
    g.addColorStop(0, w.sky[0]);
    g.addColorStop(1, w.sky[1]);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    var sunR = clamp(W * 0.085, 16, 40);
    var sunX = W * 0.76;
    var sunY = gy * 0.24;

    if (w.decor === 'space') {
      starField(ctx, W, gy, t, 46, gy * 0.95, 0.9);
      // nebula
      ctx.globalAlpha = 0.14;
      ctx.fillStyle = w.accent;
      ell(ctx, W * 0.25, gy * 0.45, W * 0.38, gy * 0.25); ctx.fill();
      ctx.fillStyle = '#ff7ad1';
      ell(ctx, W * 0.82, gy * 0.2, W * 0.3, gy * 0.18); ctx.fill();
      ctx.globalAlpha = 1;
      // ringed planet
      var pr = clamp(W * 0.095, 18, 42);
      ctx.save();
      ctx.translate(sunX, sunY);
      ctx.rotate(-0.35);
      ctx.strokeStyle = w.sun;
      ctx.lineWidth = Math.max(2, pr * 0.12);
      ctx.beginPath(); ctx.ellipse(0, 0, pr * 1.65, pr * 0.5, 0, 0, Math.PI * 2); ctx.stroke();
      var pg = ctx.createLinearGradient(0, -pr, 0, pr);
      pg.addColorStop(0, w.sun); pg.addColorStop(1, w.accent);
      ctx.fillStyle = pg;
      ell(ctx, 0, 0, pr, pr); ctx.fill();
      ctx.restore();
      // small moon
      ctx.fillStyle = '#ffd166';
      ell(ctx, W * 0.18, gy * 0.3, pr * 0.28, pr * 0.28); ctx.fill();
    } else if (w.decor === 'stars' || w.decor === 'moon') {
      starField(ctx, W, gy, t, 40, gy * 0.9, 0.9);
      // moon
      ctx.fillStyle = w.sun;
      ell(ctx, sunX, sunY, sunR, sunR); ctx.fill();
      ctx.fillStyle = w.sky[0];
      ell(ctx, sunX - sunR * 0.38, sunY - sunR * 0.18, sunR * 0.9, sunR * 0.9); ctx.fill();
      if (w.decor === 'moon') {
        // earth in the sky
        var er = clamp(W * 0.13, 22, 54);
        var ex = W * 0.24, ey = gy * 0.3;
        ctx.fillStyle = '#2f7fd6';
        ell(ctx, ex, ey, er, er); ctx.fill();
        ctx.fillStyle = '#43b06a';
        ell(ctx, ex - er * 0.3, ey - er * 0.2, er * 0.42, er * 0.3); ctx.fill();
        ell(ctx, ex + er * 0.25, ey + er * 0.35, er * 0.3, er * 0.24); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,.35)';
        ell(ctx, ex + er * 0.15, ey - er * 0.45, er * 0.35, er * 0.12); ctx.fill();
      }
    } else {
      // sun with soft halo
      ctx.globalAlpha = 0.25;
      ctx.fillStyle = w.sun;
      ell(ctx, sunX, sunY, sunR * 1.55, sunR * 1.55); ctx.fill();
      ctx.globalAlpha = 1;
      ctx.fillStyle = w.sun;
      ell(ctx, sunX, sunY, sunR, sunR); ctx.fill();
    }

    var d = w.decor;
    if (d === 'dunes' || d === 'clouds' || d === 'flowers') {
      if (d === 'clouds') drawClouds(ctx, W, gy, w, dist, t);
      hillLayer(ctx, W, gy, gy * 0.16 + 22, 16, 90, 0.6, w.hill2, dist * 0.12);
      hillLayer(ctx, W, gy, gy * 0.09 + 12, 12, 62, 2.1, w.hill1, dist * 0.26);
      if (d === 'dunes') drawPalms(ctx, W, gy, w, dist);
      if (d === 'flowers') drawFlowers(ctx, W, gy, w, dist);
    } else if (d === 'sea') {
      // sea band
      ctx.fillStyle = w.hill1;
      ctx.beginPath();
      ctx.moveTo(0, gy);
      for (var x = 0; x <= W + 8; x += 8) {
        var yy = gy - 46 - 5 * Math.sin((x + dist * 0.5) / 26) - 3 * Math.sin((x - dist * 0.3) / 11);
        ctx.lineTo(x, yy);
      }
      ctx.lineTo(W, gy); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = w.hill2;
      ctx.lineWidth = 2;
      ctx.globalAlpha = 0.7;
      for (var k = 0; k < 3; k++) {
        ctx.beginPath();
        for (var x2 = 0; x2 <= W + 8; x2 += 6) {
          var y2 = gy - 32 + k * 9 - 2 * Math.sin((x2 + dist * (0.6 + k * 0.2)) / 16 + k);
          if (x2 === 0) ctx.moveTo(x2, y2); else ctx.lineTo(x2, y2);
        }
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      // sailboat
      drawBoat(ctx, W, gy, w, dist);
    } else if (d === 'trees') {
      // far + near pines
      drawPines(ctx, W, gy, w, dist * 0.14, w.hill2, 150, gy * 0.10 + 26, 34, 0.09);
      drawPines(ctx, W, gy, w, dist * 0.28, w.hill1, 110, gy * 0.06 + 18, 44, 0.11);
      hillLayer(ctx, W, gy, 10, 6, 44, 1.2, w.hill1, dist * 0.3);
    } else if (d === 'mountains') {
      drawPeaks(ctx, W, gy, w, dist * 0.14, w.hill2, 170, gy * 0.34 + 40, false);
      drawPeaks(ctx, W, gy, w, dist * 0.3, w.hill1, 140, gy * 0.22 + 24, true);
    } else if (d === 'city') {
      drawSkyline(ctx, W, gy, w, dist * 0.16, w.hill1, 58, gy * 0.36 + 40, 0.55);
      drawSkyline(ctx, W, gy, w, dist * 0.32, w.hill2, 46, gy * 0.22 + 26, 1);
    } else if (d === 'stars' || d === 'moon' || d === 'space') {
      hillLayer(ctx, W, gy, gy * 0.10 + 18, 12, 76, 0.4, w.hill2, dist * 0.12);
      hillLayer(ctx, W, gy, gy * 0.05 + 10, 9, 54, 2.4, w.hill1, dist * 0.24);
      if (d === 'moon') {
        for (var ci = 0; ci < 7; ci++) {
          var cx = layerX(ci, 90, W, dist * 0.6, 30);
          var cr = 5 + hash(ci * 2.3) * 7;
          ctx.fillStyle = 'rgba(0,0,0,.14)';
          ell(ctx, cx, gy + 14 + (ci % 3) * 9, cr, cr * 0.45); ctx.fill();
        }
      }
    }

    if (d === 'aurora') {
      drawAurora(ctx, W, gy, t, w);
      hillLayer(ctx, W, gy, gy * 0.12 + 18, 14, 82, 0.5, w.hill2, dist * 0.12);
      hillLayer(ctx, W, gy, gy * 0.06 + 10, 10, 58, 2.2, w.hill1, dist * 0.24);
    } else if (d === 'volcano') {
      drawVolcano(ctx, W, gy, w, dist, t);
      hillLayer(ctx, W, gy, gy * 0.10 + 14, 12, 70, 1.1, w.hill2, dist * 0.12);
      hillLayer(ctx, W, gy, gy * 0.05 + 8, 8, 50, 2.7, w.hill1, dist * 0.24);
    }

    drawGround(ctx, W, H, gy, w, dist, t);
  }

  function drawAurora(ctx, W, gy, t, w) {
    starField(ctx, W, gy, t, 34, gy * 0.78, 0.75);
    var colors = [w.accent, '#8f7bff', '#4fe3d0', '#b78cff'];
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (var b = 0; b < 3; b++) {
      var baseY = gy * (0.18 + b * 0.13);
      var amp = 20 + b * 7;
      var phase = t * 0.35 + b * 1.7;
      ctx.globalAlpha = 0.22 + b * 0.04;
      var grad = ctx.createLinearGradient(0, baseY - 40, 0, baseY + 46);
      grad.addColorStop(0, colors[b % colors.length]);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.strokeStyle = grad;
      ctx.lineWidth = 20 + b * 8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      for (var x = -20; x <= W + 20; x += 14) {
        var y = baseY + Math.sin((x / W) * Math.PI * 2.2 + phase) * amp + Math.sin(x / 37 + phase * 2) * 6;
        if (x === -20) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawVolcano(ctx, W, gy, w, dist, t) {
    var x0 = layerX(0, W * 1.15, W, dist * 0.14, 120);
    var h = Math.min(gy * 0.42, 200);
    var baseY = gy - 2;
    // ash glow
    ctx.globalAlpha = 0.25;
    ctx.fillStyle = w.accent;
    ell(ctx, x0, baseY - h, 46, 28); ctx.fill();
    ctx.globalAlpha = 1;
    // cone
    ctx.fillStyle = w.hill1;
    ctx.beginPath();
    ctx.moveTo(x0 - 150, baseY);
    ctx.lineTo(x0 - 26, baseY - h);
    ctx.lineTo(x0 + 26, baseY - h);
    ctx.lineTo(x0 + 150, baseY);
    ctx.closePath();
    ctx.fill();
    // crater lava
    ctx.fillStyle = w.accent;
    ell(ctx, x0, baseY - h, 26, 7); ctx.fill();
    ctx.fillStyle = '#ffd166';
    ell(ctx, x0, baseY - h + 1, 12, 3); ctx.fill();
    // lava trails
    ctx.strokeStyle = w.accent;
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    for (var i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(x0 + i * 10, baseY - h + 4);
      ctx.quadraticCurveTo(x0 + i * 26, baseY - h * 0.55, x0 + i * 48, baseY - 6 + Math.abs(i) * 8);
      ctx.stroke();
    }
    // smoke puffs
    for (var k = 0; k < 3; k++) {
      var ph = (t * 0.4 + k * 0.33) % 1;
      ctx.globalAlpha = 0.22 * (1 - ph);
      ctx.fillStyle = '#e6d6d0';
      ell(ctx, x0 + Math.sin(t * 0.8 + k) * 14, baseY - h - 18 - ph * 60, 16 + ph * 16, 12 + ph * 12);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawClouds(ctx, W, gy, w, dist, t) {
    var n = countFor(W, 150, 80);
    ctx.fillStyle = 'rgba(255,255,255,.82)';
    for (var i = 0; i < n; i++) {
      var x = layerX(i, 150, W, dist * 0.06 + i * 13, 80);
      var y = gy * (0.14 + 0.3 * hash(i * 4.7)) + (i % 2) * 18;
      var s = 0.7 + hash(i * 1.9) * 0.6;
      ell(ctx, x, y, 26 * s, 12 * s); ctx.fill();
      ell(ctx, x - 16 * s, y + 4 * s, 16 * s, 9 * s); ctx.fill();
      ell(ctx, x + 17 * s, y + 3 * s, 18 * s, 10 * s); ctx.fill();
      ell(ctx, x + 3 * s, y - 8 * s, 15 * s, 10 * s); ctx.fill();
    }
  }

  function drawPalms(ctx, W, gy, w, dist) {
    var n = countFor(W, 190, 40);
    for (var i = 0; i < n; i++) {
      if (i % 2 === 1) continue;
      var x = layerX(i, 190, W, dist * 0.55, 40);
      var baseY = gy - 12;
      var h = 62 + hash(i * 2.2) * 20;
      ctx.strokeStyle = '#8a5a2b';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x, baseY);
      ctx.quadraticCurveTo(x + 5, baseY - h * 0.55, x + (i % 4 === 0 ? -4 : 6), baseY - h);
      ctx.stroke();
      var tx = x + (i % 4 === 0 ? -4 : 6), ty = baseY - h;
      ctx.fillStyle = '#2f9a52';
      for (var f = 0; f < 5; f++) {
        var ang = Math.PI + (f / 4) * Math.PI;
        var fx = tx + Math.cos(ang) * 17;
        var fy = ty + 4 + Math.sin(ang) * 13 + 6;
        ctx.beginPath();
        ctx.moveTo(tx, ty);
        ctx.quadraticCurveTo((tx + fx) / 2, ty - 14, fx, fy);
        ctx.quadraticCurveTo((tx + fx) / 2, ty - 4, tx, ty);
        ctx.fill();
      }
    }
  }

  function drawFlowers(ctx, W, gy, w, dist) {
    var n = countFor(W, 34, 20);
    var colors = [w.accent, '#ffffff', '#ffd166', '#ff8ad8'];
    for (var i = 0; i < n; i++) {
      var x = layerX(i, 34, W, dist, 20);
      var y = gy + 7 + (i % 3) * 3;
      ctx.fillStyle = colors[i % colors.length];
      ell(ctx, x, y, 2.4, 2.4); ctx.fill();
      ctx.fillStyle = '#fff6c2';
      ell(ctx, x, y, 1, 1); ctx.fill();
    }
  }

  function drawBoat(ctx, W, gy, w, dist) {
    var x = layerX(1, W * 1.3, W, dist * 0.22, 60);
    var y = gy - 52;
    ctx.fillStyle = w.obsDark;
    ctx.beginPath(); ctx.moveTo(x - 16, y); ctx.lineTo(x + 16, y); ctx.lineTo(x + 10, y + 7); ctx.lineTo(x - 10, y + 7); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.moveTo(x, y - 26); ctx.lineTo(x + 13, y - 2); ctx.lineTo(x, y - 2); ctx.closePath(); ctx.fill();
    ctx.fillStyle = w.accent;
    ctx.beginPath(); ctx.moveTo(x - 2, y - 22); ctx.lineTo(x - 13, y - 2); ctx.lineTo(x - 2, y - 2); ctx.closePath(); ctx.fill();
  }

  function drawPines(ctx, W, gy, w, offset, color, spacing, base, size, trunkRatio) {
    var n = countFor(W, spacing, 60);
    for (var i = 0; i < n; i++) {
      var x = layerX(i, spacing, W, offset + i * 17, 60);
      var s = size * (0.75 + hash(i * 3.3) * 0.5);
      var y = gy - base + (i % 3) * 4;
      ctx.fillStyle = '#5b3b1f';
      ctx.fillRect(x - s * 0.08, y, s * 0.16, s * 0.4);
      ctx.fillStyle = color;
      for (var k = 0; k < 3; k++) {
        var yy = y - k * s * 0.42;
        var ww = s * (0.62 - k * 0.13);
        ctx.beginPath();
        ctx.moveTo(x, yy - s * 0.95);
        ctx.lineTo(x + ww, yy);
        ctx.lineTo(x - ww, yy);
        ctx.closePath();
        ctx.fill();
      }
    }
  }

  function drawPeaks(ctx, W, gy, w, offset, color, spacing, h, snow) {
    var n = countFor(W, spacing, 80);
    for (var i = 0; i < n; i++) {
      var x = layerX(i, spacing, W, offset + i * 23, 80);
      var hh = h * (0.75 + hash(i * 5.1) * 0.45);
      var ww = spacing * 0.62;
      var baseY = gy - 4;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(x - ww, baseY);
      ctx.lineTo(x, baseY - hh);
      ctx.lineTo(x + ww, baseY);
      ctx.closePath();
      ctx.fill();
      if (snow) {
        ctx.fillStyle = 'rgba(255,255,255,.85)';
        ctx.beginPath();
        ctx.moveTo(x, baseY - hh);
        ctx.lineTo(x + ww * 0.28, baseY - hh * 0.7);
        ctx.lineTo(x + ww * 0.1, baseY - hh * 0.74);
        ctx.lineTo(x - ww * 0.05, baseY - hh * 0.62);
        ctx.lineTo(x - ww * 0.22, baseY - hh * 0.72);
        ctx.closePath();
        ctx.fill();
      }
    }
  }

  function drawSkyline(ctx, W, gy, w, offset, color, spacing, maxH, lit) {
    var n = countFor(W, spacing, 60);
    for (var i = 0; i < n; i++) {
      var x = layerX(i, spacing, W, offset + i * 29, 60);
      var bw = spacing * (0.55 + hash(i * 1.3) * 0.35);
      var bh = maxH * (0.4 + hash(i * 6.1) * 0.6);
      ctx.fillStyle = color;
      ctx.fillRect(x, gy - bh, bw, bh);
      if (hash(i * 8.3) < 0.25) ctx.fillRect(x + bw * 0.4, gy - bh - 10, 3, 10);
      if (lit > 0.7) {
        ctx.fillStyle = w.accent;
        ctx.globalAlpha = 0.75;
        for (var wy = gy - bh + 8; wy < gy - 10; wy += 12) {
          for (var wx = x + 5; wx < x + bw - 5; wx += 11) {
            if (hash(wx * 0.7 + wy * 1.3 + i) > 0.55) ctx.fillRect(wx, wy, 4.5, 6);
          }
        }
        ctx.globalAlpha = 1;
      }
    }
  }

  function drawGround(ctx, W, H, gy, w, dist, t) {
    ctx.fillStyle = w.ground;
    ctx.fillRect(0, gy, W, H - gy);
    var topH = clamp((H - gy) * 0.16, 6, 14);
    ctx.fillStyle = w.groundTop;
    ctx.fillRect(0, gy, W, topH);
    ctx.fillStyle = w.groundLine;
    ctx.fillRect(0, gy, W, 2);
    // moving pebbles / dashes
    var step = 52;
    var off = dist % step;
    ctx.fillStyle = 'rgba(0,0,0,.10)';
    for (var x = -off - step; x < W + step; x += step) {
      rr(ctx, x + 10, gy + topH + 16, 16, 4, 2);
      ctx.fill();
      rr(ctx, x + 34, gy + topH + 34, 8, 3, 1.5);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,255,255,.10)';
    for (var x2 = -((dist * 1.3) % 120) - 120; x2 < W + 120; x2 += 120) {
      rr(ctx, x2 + 20, gy + topH + 6, 28, 3, 1.5);
      ctx.fill();
    }
  }

  /* ---------- character ---------- */
  QArt.drawCharacter = function (ctx, cx, cy, r, def, opts) {
    opts = opts || {};
    var t = opts.t || 0;
    var vy = opts.vy || 0;
    var dead = !!opts.dead;
    var running = opts.running !== false;
    var squash = opts.squash || 0;
    var stride = running ? Math.sin(t * 15) : 0;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(clamp(vy / 2200, -0.16, 0.22));

    var bw = r * 2.08 * (1 - squash * 0.10);
    var bh = r * 2.1 * (1 + squash * 0.14);

    // feet
    ctx.fillStyle = def.body2;
    ell(ctx, -r * 0.42, bh * 0.47 + stride * r * 0.07, r * 0.27, r * 0.15); ctx.fill();
    ell(ctx, r * 0.42, bh * 0.47 - stride * r * 0.07, r * 0.27, r * 0.15); ctx.fill();

    // body
    var g = ctx.createLinearGradient(0, -bh * 0.55, 0, bh * 0.55);
    g.addColorStop(0, def.body);
    g.addColorStop(1, def.body2);
    ctx.fillStyle = g;
    ell(ctx, 0, 0, bw / 2, bh / 2);
    ctx.fill();
    ctx.lineWidth = Math.max(1.2, r * 0.07);
    ctx.strokeStyle = 'rgba(0,0,0,.16)';
    ctx.stroke();

    // belly
    ctx.globalAlpha = 0.92;
    ctx.fillStyle = def.belly;
    ell(ctx, 0, r * 0.3, r * 0.55, r * 0.48); ctx.fill();
    ctx.globalAlpha = 1;

    // optional body pattern (stripes) clipped to the body
    if (def.pattern === 'stripes') {
      ctx.save();
      ell(ctx, 0, 0, bw / 2, bh / 2);
      ctx.clip();
      ctx.fillStyle = def.body2;
      ctx.globalAlpha = 0.55;
      for (var si = -2; si <= 2; si++) {
        ctx.fillRect(-bw, si * r * 0.34 - r * 0.08, bw * 2, r * 0.16);
      }
      ctx.restore();
    }

    // cheeks
    ctx.globalAlpha = 0.6;
    ctx.fillStyle = def.cheek;
    ell(ctx, -r * 0.58, r * 0.06, r * 0.16, r * 0.1); ctx.fill();
    ell(ctx, r * 0.58, r * 0.06, r * 0.16, r * 0.1); ctx.fill();
    ctx.globalAlpha = 1;

    // eyes
    var ex = r * 0.3, ey = -r * 0.16;
    var blinking = running && !dead && (((t + (def.blink || 0)) % 3.6) < 0.11);
    if (dead) {
      ctx.strokeStyle = '#2a1a3a';
      ctx.lineWidth = Math.max(1.6, r * 0.11);
      ctx.lineCap = 'round';
      [-ex, ex].forEach(function (px) {
        ctx.beginPath();
        ctx.moveTo(px - r * 0.12, ey - r * 0.12); ctx.lineTo(px + r * 0.12, ey + r * 0.12);
        ctx.moveTo(px + r * 0.12, ey - r * 0.12); ctx.lineTo(px - r * 0.12, ey + r * 0.12);
        ctx.stroke();
      });
    } else if (blinking) {
      ctx.strokeStyle = '#2a1a3a';
      ctx.lineWidth = Math.max(1.4, r * 0.09);
      ctx.lineCap = 'round';
      [-ex, ex].forEach(function (px) {
        ctx.beginPath(); ctx.moveTo(px - r * 0.13, ey); ctx.lineTo(px + r * 0.13, ey); ctx.stroke();
      });
    } else {
      ctx.fillStyle = '#ffffff';
      ell(ctx, -ex, ey, r * 0.2, r * 0.24); ctx.fill();
      ell(ctx, ex, ey, r * 0.2, r * 0.24); ctx.fill();
      ctx.fillStyle = '#2a1a3a';
      ell(ctx, -ex + r * 0.04, ey + r * 0.03, r * 0.1, r * 0.13); ctx.fill();
      ell(ctx, ex + r * 0.04, ey + r * 0.03, r * 0.1, r * 0.13); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ell(ctx, -ex + r * 0.08, ey - r * 0.03, r * 0.035, r * 0.045); ctx.fill();
      ell(ctx, ex + r * 0.08, ey - r * 0.03, r * 0.035, r * 0.045); ctx.fill();
    }

    // mouth
    ctx.strokeStyle = '#2a1a3a';
    ctx.lineWidth = Math.max(1.2, r * 0.075);
    ctx.lineCap = 'round';
    ctx.beginPath();
    if (dead || (!running && opts.smile)) {
      ctx.arc(0, r * 0.18, r * 0.17, 0.15 * Math.PI, 0.85 * Math.PI);
    } else if (!opts.grounded) {
      ctx.arc(0, r * 0.18, r * 0.08, 0, Math.PI * 2);
    } else {
      ctx.arc(0, r * 0.14, r * 0.18, 0.12 * Math.PI, 0.88 * Math.PI);
    }
    ctx.stroke();

    // accessory
    var acc = def.acc;
    ctx.save();
    if (acc === 'star') {
      var sr = r * 0.32, sx = r * 0.62, sy = -r * 1.28;
      ctx.translate(sx, sy);
      ctx.rotate(Math.sin(t * 2.5) * 0.15);
      ctx.fillStyle = '#ffe066';
      ctx.strokeStyle = '#d99a00';
      ctx.lineWidth = Math.max(1, r * 0.06);
      ctx.beginPath();
      for (var i = 0; i < 10; i++) {
        var ang = -Math.PI / 2 + (i * Math.PI) / 5;
        var rad = i % 2 === 0 ? sr : sr * 0.45;
        var px = Math.cos(ang) * rad, py = Math.sin(ang) * rad;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath(); ctx.fill(); ctx.stroke();
    } else if (acc === 'bolt') {
      ctx.fillStyle = '#ffe066';
      ctx.translate(r * 0.3, -r * 1.3);
      ctx.beginPath();
      ctx.moveTo(r * 0.1, -r * 0.28);
      ctx.lineTo(-r * 0.16, r * 0.05);
      ctx.lineTo(-r * 0.02, r * 0.05);
      ctx.lineTo(-r * 0.1, r * 0.32);
      ctx.lineTo(r * 0.2, -r * 0.06);
      ctx.lineTo(r * 0.05, -r * 0.06);
      ctx.closePath();
      ctx.fill();
    } else if (acc === 'horns') {
      ctx.fillStyle = def.body2;
      [-1, 1].forEach(function (s) {
        ctx.beginPath();
        ctx.moveTo(s * r * 0.36, -r * 0.92);
        ctx.lineTo(s * r * 0.62, -r * 1.32);
        ctx.lineTo(s * r * 0.66, -r * 0.86);
        ctx.closePath();
        ctx.fill();
      });
    } else if (acc === 'leaf') {
      ctx.fillStyle = '#2f9a52';
      ell(ctx, -r * 0.16, -r * 1.1, r * 0.26, r * 0.14); ctx.fill();
      ctx.save();
      ctx.translate(r * 0.18, -r * 1.15);
      ctx.rotate(-0.6);
      ell(ctx, 0, 0, r * 0.24, r * 0.13); ctx.fill();
      ctx.restore();
      ctx.strokeStyle = '#1d6e38'; ctx.lineWidth = Math.max(1, r * 0.05);
      ctx.beginPath(); ctx.moveTo(0, -r * 0.95); ctx.lineTo(0, -r * 1.12); ctx.stroke();
    } else if (acc === 'glasses') {
      ctx.strokeStyle = '#1a1430';
      ctx.lineWidth = Math.max(1.4, r * 0.08);
      ell(ctx, -ex, ey, r * 0.27, r * 0.27); ctx.stroke();
      ell(ctx, ex, ey, r * 0.27, r * 0.27); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-ex + r * 0.27, ey); ctx.lineTo(ex - r * 0.27, ey); ctx.stroke();
    } else if (acc === 'fin') {
      ctx.fillStyle = def.belly;
      ctx.strokeStyle = def.body2;
      ctx.lineWidth = Math.max(1, r * 0.06);
      ctx.beginPath();
      ctx.moveTo(-r * 0.2, -r * 0.95);
      ctx.quadraticCurveTo(-r * 0.1, -r * 1.5, r * 0.42, -r * 1.12);
      ctx.closePath(); ctx.fill(); ctx.stroke();
    } else if (acc === 'crown') {
      ctx.translate(0, -r * 1.16);
      ctx.fillStyle = '#ffd23f';
      ctx.strokeStyle = '#c18b00';
      ctx.lineWidth = Math.max(1, r * 0.06);
      ctx.beginPath();
      ctx.moveTo(-r * 0.46, r * 0.1);
      ctx.lineTo(-r * 0.56, -r * 0.26);
      ctx.lineTo(-r * 0.24, -r * 0.06);
      ctx.lineTo(0, -r * 0.36);
      ctx.lineTo(r * 0.24, -r * 0.06);
      ctx.lineTo(r * 0.56, -r * 0.26);
      ctx.lineTo(r * 0.46, r * 0.1);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ff5a5f';
      ell(ctx, 0, -r * 0.06, r * 0.07, r * 0.07); ctx.fill();
    } else if (acc === 'halo') {
      ctx.strokeStyle = '#ffe066';
      ctx.lineWidth = Math.max(2, r * 0.11);
      ctx.globalAlpha = 0.45;
      ell(ctx, 0, -r * 1.26, r * 0.52, r * 0.2); ctx.stroke();
      ctx.globalAlpha = 1;
      ell(ctx, 0, -r * 1.26, r * 0.42, r * 0.14); ctx.stroke();
    } else if (acc === 'rays') {
      ctx.strokeStyle = '#ffd23f';
      ctx.lineWidth = Math.max(1.6, r * 0.1);
      ctx.lineCap = 'round';
      ctx.globalAlpha = 0.9;
      for (var ri = 0; ri < 7; ri++) {
        var ra = Math.PI + (ri / 6) * Math.PI;
        var r1 = r * 1.06, r2 = r * (1.34 + (ri % 2) * 0.12);
        ctx.beginPath();
        ctx.moveTo(Math.cos(ra) * r1, Math.sin(ra) * r1 - r * 0.25);
        ctx.lineTo(Math.cos(ra) * r2, Math.sin(ra) * r2 - r * 0.25);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    } else if (acc === 'beak') {
      // hooked beak + wing = falcon silhouette
      ctx.fillStyle = '#ffb347';
      ctx.strokeStyle = '#c77800';
      ctx.lineWidth = Math.max(1, r * 0.05);
      ctx.beginPath();
      ctx.moveTo(r * 0.92, r * 0.02);
      ctx.lineTo(r * 1.42, r * 0.18);
      ctx.lineTo(r * 0.94, r * 0.32);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = def.body2;
      ctx.beginPath();
      ctx.moveTo(-r * 0.7, -r * 0.25);
      ctx.quadraticCurveTo(-r * 1.55, -r * 0.7, -r * 1.02, r * 0.36);
      ctx.quadraticCurveTo(-r * 0.72, r * 0.1, -r * 0.7, -r * 0.25);
      ctx.closePath(); ctx.fill();
    } else if (acc === 'antlers') {
      ctx.strokeStyle = '#8a6a44';
      ctx.lineWidth = Math.max(1.6, r * 0.09);
      ctx.lineCap = 'round';
      [-1, 1].forEach(function (sx) {
        var bx = sx * r * 0.3, by = -r * 0.92;
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.lineTo(bx + sx * r * 0.18, by - r * 0.52);
        ctx.moveTo(bx + sx * r * 0.1, by - r * 0.26);
        ctx.lineTo(bx + sx * r * 0.42, by - r * 0.34);
        ctx.moveTo(bx + sx * r * 0.2, by - r * 0.52);
        ctx.lineTo(bx + sx * r * 0.5, by - r * 0.62);
        ctx.stroke();
      });
    } else if (acc === 'antennae') {
      ctx.strokeStyle = '#2b2233';
      ctx.lineWidth = Math.max(1.4, r * 0.075);
      ctx.lineCap = 'round';
      [-1, 1].forEach(function (sx) {
        ctx.beginPath();
        ctx.moveTo(sx * r * 0.22, -r * 0.95);
        ctx.quadraticCurveTo(sx * r * 0.42, -r * 1.4, sx * r * 0.2, -r * 1.62);
        ctx.stroke();
        ctx.fillStyle = '#2b2233';
        ell(ctx, sx * r * 0.2, -r * 1.66, r * 0.13, r * 0.13); ctx.fill();
      });
    } else if (acc === 'pearl') {
      var pr = r * 0.32;
      var px = r * 0.04, py = -r * 1.26;
      var pg = ctx.createRadialGradient(px - pr * 0.3, py - pr * 0.35, pr * 0.15, px, py, pr);
      pg.addColorStop(0, '#ffffff');
      pg.addColorStop(0.6, '#dff4ff');
      pg.addColorStop(1, '#8fc7ec');
      ctx.fillStyle = pg;
      ell(ctx, px, py, pr, pr); ctx.fill();
      ctx.strokeStyle = 'rgba(60,120,170,.35)';
      ctx.lineWidth = Math.max(1, r * 0.05);
      ell(ctx, px, py, pr, pr); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,.9)';
      ell(ctx, px - pr * 0.3, py - pr * 0.35, pr * 0.2, pr * 0.14); ctx.fill();
    } else if (acc === 'tentacles') {
      ctx.strokeStyle = def.body2;
      ctx.lineWidth = Math.max(2, r * 0.16);
      ctx.lineCap = 'round';
      for (var ti = 0; ti < 4; ti++) {
        var tx = (ti - 1.5) * r * 0.34;
        var wob = Math.sin(t * 7 + ti) * r * 0.16;
        ctx.beginPath();
        ctx.moveTo(tx, r * 0.86);
        ctx.quadraticCurveTo(tx + wob, r * 1.22, tx + wob * 1.6, r * 1.52);
        ctx.stroke();
      }
    }
    ctx.restore();
    ctx.restore();
  };

  /* ---------- obstacles ---------- */
  QArt.drawObstacle = function (ctx, o, w, t) {
    if (o.type === 'bird') {
      var cx = o.x + o.w / 2, cy = o.y + o.h / 2;
      var flap = Math.sin(t * 15 + (o.phase || 0));
      ctx.save();
      ctx.translate(cx, cy);
      // wings
      ctx.fillStyle = w.obsDark;
      ctx.beginPath();
      ctx.moveTo(0, -2);
      ctx.quadraticCurveTo(4, -12 - flap * 7, 18, -9 - flap * 8);
      ctx.quadraticCurveTo(10, -2, 0, 2);
      ctx.closePath(); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(0, -2);
      ctx.quadraticCurveTo(-8, -12 - flap * 7, -18, -9 - flap * 8);
      ctx.quadraticCurveTo(-9, -1, 0, 2);
      ctx.closePath(); ctx.fill();
      // body
      ctx.fillStyle = w.obs;
      ell(ctx, 0, 1, 10, 8); ctx.fill();
      // eye + beak
      ctx.fillStyle = '#fff';
      ell(ctx, -5, -1, 3.4, 3.4); ctx.fill();
      ctx.fillStyle = '#231a33';
      ell(ctx, -5.8, -1, 1.6, 1.6); ctx.fill();
      ctx.fillStyle = w.accent;
      ctx.beginPath(); ctx.moveTo(-9, 1); ctx.lineTo(-15, 3); ctx.lineTo(-9, 5); ctx.closePath(); ctx.fill();
      ctx.restore();
      return;
    }
    var rad = o.type === 'tall' ? 6 : 8;
    ctx.fillStyle = w.obs;
    rr(ctx, o.x, o.y, o.w, o.h, rad); ctx.fill();
    // bottom shade
    ctx.fillStyle = w.obsDark;
    rr(ctx, o.x + 2, o.y + o.h * 0.55, o.w - 4, o.h * 0.45 - 2, rad * 0.6); ctx.fill();
    // highlight
    ctx.fillStyle = 'rgba(255,255,255,.18)';
    rr(ctx, o.x + 4, o.y + 3, Math.max(3, o.w * 0.28), Math.max(3, o.h * 0.35), 3); ctx.fill();
    // eyes for character blocks
    var eyeY = o.y + Math.min(o.h * 0.34, 16);
    ctx.fillStyle = '#fff';
    ell(ctx, o.x + o.w * 0.36, eyeY, 3.2, 3.6); ctx.fill();
    ell(ctx, o.x + o.w * 0.64, eyeY, 3.2, 3.6); ctx.fill();
    ctx.fillStyle = '#1a1430';
    ell(ctx, o.x + o.w * 0.36, eyeY + 0.4, 1.5, 1.8); ctx.fill();
    ell(ctx, o.x + o.w * 0.64, eyeY + 0.4, 1.5, 1.8); ctx.fill();
    if (o.type === 'wide') {
      ctx.strokeStyle = w.accent;
      ctx.lineWidth = 2.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(o.x + o.w * 0.2, o.y + 6);
      ctx.lineTo(o.x + o.w * 0.28, o.y + 2);
      ctx.lineTo(o.x + o.w * 0.36, o.y + 6);
      ctx.stroke();
    }
  };

  /* ---------- coin ---------- */
  QArt.drawCoin = function (ctx, x, y, r, t) {
    var bob = Math.sin(t * 5 + x * 0.05) * 2;
    ctx.save();
    ctx.translate(x, y + bob);
    var g = ctx.createLinearGradient(0, -r, 0, r);
    g.addColorStop(0, '#ffe37a');
    g.addColorStop(1, '#f59f00');
    ctx.fillStyle = g;
    ell(ctx, 0, 0, r, r); ctx.fill();
    ctx.strokeStyle = '#c77800';
    ctx.lineWidth = Math.max(1, r * 0.16);
    ell(ctx, 0, 0, r - 1, r - 1); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.75)';
    ell(ctx, -r * 0.3, -r * 0.32, r * 0.22, r * 0.16); ctx.fill();
    ctx.strokeStyle = 'rgba(199,120,0,.55)';
    ctx.lineWidth = Math.max(1, r * 0.12);
    ell(ctx, 0, 0, r * 0.42, r * 0.42); ctx.stroke();
    ctx.restore();
  };

  QArt.drawBackground = drawBackground;
  QArt.rr = rr;
  QArt.ell = ell;
  QArt.clamp = clamp;
  QArt.ACC_IDS = ['star', 'bolt', 'horns', 'leaf', 'glasses', 'fin', 'crown', 'halo', 'rays', 'beak', 'antlers', 'antennae', 'pearl', 'tentacles'];
  QArt.DECORS = ['dunes', 'sea', 'flowers', 'trees', 'mountains', 'clouds', 'city', 'stars', 'space', 'moon', 'aurora', 'volcano'];

  if (typeof module !== 'undefined' && module.exports) module.exports = QArt;
  root.QArt = QArt;
})(typeof globalThis !== 'undefined' ? globalThis : this);
