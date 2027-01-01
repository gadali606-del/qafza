/* قفزة — result card (canvas → PNG) and share text */
(function (root) {
  'use strict';
  var C = root.QConfig || (typeof require === 'function' ? require('./config.js') : null);
  var Art = root.QArt || (typeof require === 'function' ? require('./art.js') : null);

  var W = 1080, H = 1350;
  var FONT = '"Segoe UI", Tahoma, "Noto Sans Arabic", "Droid Arabic Kufi", system-ui, -apple-system, sans-serif';

  function fmt(n) { try { return Math.max(0, Math.floor(n || 0)).toLocaleString('en-US'); } catch (e) { return String(Math.max(0, Math.floor(n || 0))); } }
  function font(px, weight) { return (weight || 800) + ' ' + px + 'px ' + FONT; }
  function rr(ctx, x, y, w, h, r) { Art.rr(ctx, x, y, w, h, r); }

  function resultText(data) {
    var url = data.url || C.URL;
    var s = 'سجّلت ' + fmt(data.score) + ' نقطة في لعبة «قفزة» 🎮\n' +
      'اقفز، اجمع العملات، ولا تتوقف!\n' +
      'جرّب أنت وتحدَّ نتيجتي: ' + url;
    return s;
  }

  function render(ctx, data) {
    var url = data.url || C.URL;
    var def = data.avatarDef || C.CHARS[0];

    // background gradient
    var g = ctx.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, '#2a1a6b');
    g.addColorStop(0.55, '#6c3bbf');
    g.addColorStop(1, '#ff7a1f');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    // decorative bubbles
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    Art.ell(ctx, 900, 120, 220, 220); ctx.fill();
    Art.ell(ctx, 120, 1180, 260, 260); ctx.fill();
    Art.ell(ctx, 980, 720, 140, 140); ctx.fill();
    ctx.fillStyle = 'rgba(255,224,102,0.55)';
    for (var i = 0; i < 14; i++) {
      var sx = (i * 173 + 57) % W, sy = (i * 211 + 33) % 320;
      Art.ell(ctx, sx, sy, 4 + (i % 3) * 2, 4 + (i % 3) * 2); ctx.fill();
    }

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.direction = 'rtl';

    // title
    ctx.fillStyle = '#ffffff';
    ctx.font = font(128, 900);
    ctx.fillText('قَفْزَة', W / 2, 130);
    ctx.font = font(34, 600);
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillText('اقفز، اجمع، ولا تتوقف', W / 2, 222);

    // card panel
    ctx.fillStyle = 'rgba(255,255,255,0.96)';
    rr(ctx, 70, 270, 940, 660, 48);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 6;
    ctx.stroke();

    // new best ribbon
    if (data.isNewBest) {
      ctx.save();
      ctx.translate(815, 300);
      ctx.rotate(0.12);
      ctx.fillStyle = '#ffd23f';
      rr(ctx, -135, -34, 270, 68, 34); ctx.fill();
      ctx.fillStyle = '#3a2500';
      ctx.font = font(30, 900);
      ctx.fillText('رقم قياسي جديد!', 0, 2);
      ctx.restore();
    }

    // avatar
    Art.drawCharacter(ctx, W / 2, 455, 102, def, { t: 0.4, running: false, smile: true, grounded: true });

    // name
    ctx.fillStyle = '#4a3b7a';
    ctx.font = font(42, 800);
    ctx.fillText(data.name || 'لاعب', W / 2, 615);

    // score
    ctx.fillStyle = '#1b1240';
    ctx.font = font(168, 900);
    ctx.fillText(fmt(data.score), W / 2, 750);
    ctx.fillStyle = '#7a6ea8';
    ctx.font = font(38, 700);
    ctx.fillText('نقطة', W / 2, 865);

    // best + coins row
    ctx.font = font(34, 700);
    ctx.fillStyle = '#5b4b8a';
    var rowY = 915;
    ctx.fillText('🏆 الأفضل: ' + fmt(data.best), W / 2 + 190, rowY);
    ctx.fillText('🪙 العملات: ' + fmt(data.coins), W / 2 - 190, rowY);

    // rank line
    if (data.rankText) {
      ctx.fillStyle = '#ffffff';
      ctx.font = font(36, 700);
      ctx.fillText(data.rankText, W / 2, 990);
    }

    // bottom: QR + CTA
    var qrSize = 210, qx = 84, qy = 1052;
    if (data.qrImg && data.qrImg.complete && data.qrImg.naturalWidth) {
      ctx.fillStyle = '#ffffff';
      rr(ctx, qx - 14, qy - 14, qrSize + 28, qrSize + 28, 26); ctx.fill();
      try { ctx.drawImage(data.qrImg, qx, qy, qrSize, qrSize); } catch (e) {}
    }

    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = font(56, 900);
    ctx.fillText('جرّب أنت وتحدَّ نتيجتي!', W - 375, 1105);
    ctx.font = font(30, 600);
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    var cleanUrl = url.replace(/^https?:\/\//, '').replace(/\/$/, '');
    ctx.fillText(cleanUrl, W - 375, 1170);
    ctx.font = font(28, 600);
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.fillText(data.qrImg ? 'أو امسح الكود' : 'قفزة — لعبة القفز اللانهائية', W - 375, 1225);

    ctx.font = font(24, 600);
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.fillText('قفزة • لعبة عربية بلا نهاية', W / 2, 1312);
  }

  function buildCard(data) {
    var canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    var ctx = canvas.getContext('2d');
    render(ctx, data);
    return canvas;
  }

  function canvasToBlob(canvas, cb) {
    if (canvas.toBlob) {
      canvas.toBlob(function (b) { cb(b); }, 'image/png');
    } else {
      try {
        var dataUrl = canvas.toDataURL('image/png');
        var bin = atob(dataUrl.split(',')[1]);
        var arr = new Uint8Array(bin.length);
        for (var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
        cb(new Blob([arr], { type: 'image/png' }));
      } catch (e) { cb(null); }
    }
  }

  var QShare = { W: W, H: H, render: render, buildCard: buildCard, canvasToBlob: canvasToBlob, resultText: resultText, fmt: fmt };
  if (typeof module !== 'undefined' && module.exports) module.exports = QShare;
  root.QShare = QShare;
})(typeof globalThis !== 'undefined' ? globalThis : this);
