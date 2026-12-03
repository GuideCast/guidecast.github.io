/**
 * Extra player code for the standalone HTML guide (exportStandaloneHtml).
 * Kept as String.raw so regular expressions and escapes are written exactly as in the player
 * (no double escaping as in the main template literal). Do not use backticks or "${" in here.
 *
 * Ported from the hand-tuned Fabric guide (v0.11.0): full page with a one-row section strip,
 * zoom and pan of the screenshot, HD PNG export (2560 px) of the current step.
 */

export const PLAYER_ZOOM_CSS = String.raw`
/* header: full page button stands out, theme and language grouped on the right */
.tools-right{display:inline-flex;align-items:center;gap:8px;margin-left:10px;padding-left:14px;border-left:1px solid var(--line)}
#fsb{background:rgba(15,123,108,.12);border:1.5px solid var(--accent);color:var(--accent);font-weight:700}
#fsb:hover{background:var(--accent);color:var(--accent-ink)}
:root[data-theme="dark"] #fsb{background:rgba(43,181,160,.16)}
:root[data-theme="dark"] #fsb:hover{background:var(--accent);color:var(--accent-ink)}
@media (max-width:860px){.tools-right{margin-left:0;padding-left:0;border-left:0}}
/* full page: one row of sections with up/down, hide bar, click screenshot to expand, zoom and pan */
body.fs #fsx{display:none!important}
.sec-strip-wrap{display:contents}
.fs-sec-ctrl{display:none;align-items:center;gap:4px;flex:none}
.fs-sec-ctrl button{border:1px solid var(--line);background:var(--bg);color:var(--ink);height:26px;padding:0 8px;border-radius:6px;font:inherit;font-size:12px;font-weight:600;cursor:pointer}
.fs-sec-ctrl button:hover{border-color:var(--accent);color:var(--accent)}
.fs-sec-ctrl button:disabled{opacity:.38;cursor:default}
body.fs .sec-strip-wrap{display:flex;align-items:center;gap:8px;background:var(--card);border-bottom:1px solid var(--line);padding:5px 12px;flex:none;z-index:4}
body.fs .sec-strip-wrap.empty,body.fs.fs-notabs .sec-strip-wrap{display:none!important}
body.fs .sections.show{flex:1;min-width:0;margin:0;padding:0;border:0;background:transparent;height:28px;overflow:hidden;align-content:flex-start;gap:6px;scroll-behavior:smooth}
body.fs .sections button{padding:3px 9px;font-size:12px;height:26px;line-height:18px;white-space:nowrap}
body.fs .fs-sec-ctrl{display:inline-flex}
.shotbox{position:relative;overflow:hidden}
.shot{transform-origin:center center;will-change:transform}
body:not(.fs) .shotbox.can-expand,body:not(.fs) .shotbox.can-expand .shot{cursor:zoom-in}
.shotbox.is-zoomed,.shotbox.is-zoomed .shot{cursor:grab}
.shotbox.is-zoomed.panning,.shotbox.is-zoomed.panning .shot{cursor:grabbing}
.shot-hint-pill{position:absolute;top:10px;left:50%;transform:translateX(-50%);background:rgba(17,24,39,.78);color:#fff;border:1px solid rgba(255,255,255,.18);padding:4px 12px;border-radius:99px;font-size:12px;font-weight:600;pointer-events:none;opacity:0;transition:opacity .18s;backdrop-filter:blur(6px);z-index:5;white-space:nowrap}
body:not(.fs) .shotbox:hover .shot-hint-pill{opacity:1}
body.fs .shot-hint-pill,body.edit-mode .shot-hint-pill{display:none!important}
.shot-ctrls{position:absolute;bottom:10px;right:12px;display:inline-flex;align-items:center;gap:4px;background:rgba(17,24,39,.82);border:1px solid rgba(255,255,255,.18);padding:4px 6px;border-radius:10px;z-index:6;backdrop-filter:blur(6px)}
body.edit-mode .shot-ctrls{display:none!important}
.shot-ctrls button{border:0;background:transparent;color:#f3f4f6;padding:4px 8px;border-radius:6px;font:inherit;font-size:12px;font-weight:600;cursor:pointer;line-height:1.2}
.shot-ctrls button:hover{background:rgba(255,255,255,.14)}
.shot-ctrls button:disabled{opacity:.4;cursor:default}
.shot-ctrls .sc-sep{width:1px;height:16px;background:rgba(255,255,255,.22);margin:0 2px}
.shot-ctrls .sc-fs{background:var(--accent);color:var(--accent-ink);font-weight:700;padding:5px 12px;border:1px solid rgba(255,255,255,.35);box-shadow:0 2px 8px rgba(0,0,0,.35)}
.shot-ctrls .sc-fs:hover{filter:brightness(1.1);background:var(--accent)}
body.fs .shot-ctrls .sc-fs{border-color:rgba(255,255,255,.65);box-shadow:0 0 0 2px rgba(43,181,160,.45),0 2px 10px rgba(0,0,0,.45)}
body:not(.fs) .shot-ctrls .sc-tabs,body:not(.fs) .shot-ctrls .sc-hd{display:none}
.fs-top-restore{display:none;position:absolute;top:10px;right:12px;z-index:7;background:rgba(17,24,39,.84);color:#f3f4f6;border:1px solid rgba(255,255,255,.24);padding:5px 12px;border-radius:8px;font:inherit;font-size:12px;font-weight:600;cursor:pointer;backdrop-filter:blur(6px)}
.fs-top-restore:hover{border-color:var(--accent);color:#fff;background:var(--accent)}
body.fs.fs-notabs .fs-top-restore{display:inline-flex;align-items:center;gap:5px}
body.edit-mode .fs-top-restore{display:none!important}
`;

/** Functions: zoom/pan, full page section strip, HD PNG export. Plain function declarations (hoisted). */
export const PLAYER_ZOOM_HD_FUNCTIONS = String.raw`
function clampPan() {
  if (zoomScale <= 1) { panX = 0; panY = 0; return; }
  const sh = $("shot");
  if (!sh) return;
  const maxX = Math.max(40, (sh.offsetWidth * (zoomScale - 1)) / 2 + 60);
  const maxY = Math.max(40, (sh.offsetHeight * (zoomScale - 1)) / 2 + 60);
  panX = Math.max(-maxX, Math.min(maxX, panX));
  panY = Math.max(-maxY, Math.min(maxY, panY));
}

function applyZoom() {
  const sh = $("shot"), sb = $("shotbox");
  if (!sh || !sb) return;
  if (zoomScale <= 1.02) {
    zoomScale = 1; panX = 0; panY = 0;
    sh.style.transform = "";
  } else {
    clampPan();
    sh.style.transform = "translate(" + panX + "px," + panY + "px) scale(" + zoomScale + ")";
  }
  const isFs = document.body.classList.contains("fs");
  sb.classList.toggle("is-zoomed", zoomScale > 1);
  sb.classList.toggle("can-expand", !isFs && zoomScale === 1 && !editOn);
  if ($("zReset")) $("zReset").textContent = Math.round(zoomScale * 100) + "%";
  if ($("zOut")) $("zOut").disabled = zoomScale <= 1;
  if ($("zIn")) $("zIn").disabled = zoomScale >= 3.45;
}

function setZoom(next) {
  if (editOn) return;
  zoomScale = Math.max(1, Math.min(3.5, Math.round(next * 100) / 100));
  applyZoom();
}

function resetZoom() {
  zoomScale = 1; panX = 0; panY = 0;
  applyZoom();
}

function syncFsSectionStrip() {
  const sec = $("sections"), wrap = $("secStripWrap");
  if (!sec || !wrap) return;
  wrap.classList.toggle("empty", !sec.classList.contains("show"));
  if ($("fsShowTabsBtn")) $("fsShowTabsBtn").style.display = sec.classList.contains("show") ? "" : "none";
  if (!document.body.classList.contains("fs") || document.body.classList.contains("fs-notabs")) return;
  const rowH = 32;
  const maxScroll = Math.max(0, sec.scrollHeight - sec.clientHeight);
  const maxRow = Math.max(0, Math.round(maxScroll / rowH));
  const actBtn = sec.querySelector('button[aria-current="true"]');
  if (actBtn) {
    fsRowIdx = Math.min(maxRow, Math.floor((actBtn.offsetTop - sec.offsetTop) / rowH));
  } else {
    fsRowIdx = Math.min(maxRow, fsRowIdx);
  }
  sec.scrollTop = fsRowIdx * rowH;
  if ($("fsRowUp")) $("fsRowUp").disabled = fsRowIdx <= 0;
  if ($("fsRowDn")) $("fsRowDn").disabled = fsRowIdx >= maxRow;
}

function stepFsRow(delta) {
  const sec = $("sections");
  if (!sec) return;
  const rowH = 32;
  const maxRow = Math.max(0, Math.round((sec.scrollHeight - sec.clientHeight) / rowH));
  fsRowIdx = Math.max(0, Math.min(maxRow, fsRowIdx + delta));
  sec.scrollTop = fsRowIdx * rowH;
  if ($("fsRowUp")) $("fsRowUp").disabled = fsRowIdx <= 0;
  if ($("fsRowDn")) $("fsRowDn").disabled = fsRowIdx >= maxRow;
}

function updateShotControlsUi() {
  const t = I18N[lang];
  const isFs = document.body.classList.contains("fs");
  const noTabs = document.body.classList.contains("fs-notabs");
  if ($("shotHintPill")) $("shotHintPill").textContent = t.clickExpand;
  if ($("shotFsBtn")) $("shotFsBtn").textContent = isFs ? ("✕ " + t.exitShort) : ("⛶ " + t.full);
  if ($("fsHideLbl")) $("fsHideLbl").textContent = t.hideTabs;
  if ($("fsTopRestoreLbl")) $("fsTopRestoreLbl").textContent = t.showTabs;
  if ($("fsShowTabsBtn")) {
    $("fsShowTabsBtn").textContent = noTabs ? ("👁 " + t.showTabs) : ("🙈 " + t.hideTabs);
    $("fsShowTabsBtn").title = noTabs ? t.showTabs : t.hideTabs;
  }
  if ($("explbl")) $("explbl").textContent = t.hdPng;
  if ($("fsExplbl")) $("fsExplbl").textContent = t.hdPng;
  applyZoom();
  setTimeout(syncFsSectionStrip, 20);
}

// ---- HD PNG export (2560 px wide, crisp for messengers) ----
function hdPal() {
  const dark = document.documentElement.getAttribute("data-theme") === "dark";
  return dark
    ? { bg:"#14171a", card:"#1d2125", ink:"#eceff2", muted:"#9aa4af", line:"#2c3238", accent:"#2bb5a0", accentInk:"#06201b", hl:"#ff5a54", chip:"#272d33", success:"#10b981" }
    : { bg:"#f4f5f7", card:"#ffffff", ink:"#1b1f24", muted:"#5b6470", line:"#dde1e6", accent:"#0f7b6c", accentInk:"#ffffff", hl:"#e5322d", chip:"#eef1f4", success:"#10b981" };
}

function rr(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function decodeHtmlText(h) {
  const d = document.createElement("div");
  d.innerHTML = String(h || "").replace(/<br\s*\/?>/gi, "\n");
  return d.textContent || "";
}

function parseRichTokens(html) {
  const s = String(html || "").replace(/<br\s*\/?>/gi, "\n");
  const out = [];
  let bold = 0, italic = 0, code = 0, pos = 0;
  const tagRe = /<(\/?)(b|strong|i|em|code)\b[^>]*>/gi;
  let m;
  function pushPlain(txt) {
    const dec = decodeHtmlText(txt);
    const parts = dec.split("\n");
    parts.forEach((p, idx) => {
      if (idx > 0) out.push({ br: true });
      const bParts = p.split(BT);
      bParts.forEach((bp, bi) => {
        const isC = code > 0 || (bi % 2 === 1 && bParts.length > 1);
        const words = bp.split(/(\s+)/);
        words.forEach(w => { if (w) out.push({ text: w, bold: bold > 0, italic: italic > 0, code: isC }); });
      });
    });
  }
  while ((m = tagRe.exec(s)) !== null) {
    if (m.index > pos) pushPlain(s.slice(pos, m.index));
    const close = m[1] === "/";
    const tag = m[2].toLowerCase();
    const d = close ? -1 : 1;
    if (tag === "b" || tag === "strong") bold = Math.max(0, bold + d);
    else if (tag === "i" || tag === "em") italic = Math.max(0, italic + d);
    else if (tag === "code") code = Math.max(0, code + d);
    pos = m.index + m[0].length;
  }
  if (pos < s.length) pushPlain(s.slice(pos));
  return out;
}

function layoutRichText(ctx, html, x, y, maxW, fontSize, lineH, pal, draw, colorOverride) {
  const tokens = parseRichTokens(html);
  const lines = [[]];
  let curW = 0;
  function setFont(tk) {
    if (tk.code) ctx.font = Math.round(fontSize * 0.88) + 'px ui-monospace, SFMono-Regular, Consolas, monospace';
    else ctx.font = (tk.italic ? "italic " : "") + (tk.bold ? "700 " : "400 ") + fontSize + 'px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
  }
  for (const tk of tokens) {
    if (tk.br) { lines.push([]); curW = 0; continue; }
    setFont(tk);
    const isSpace = /^\s+$/.test(tk.text);
    const pad = tk.code ? 10 : 0;
    const tw = ctx.measureText(tk.text).width + pad;
    if (curW > 0 && curW + tw > maxW && !isSpace) {
      lines.push([]); curW = 0;
    }
    if (curW === 0 && isSpace) continue;
    lines[lines.length - 1].push({ tk, w: tw });
    curW += tw;
  }
  if (draw) {
    ctx.textBaseline = "middle";
    lines.forEach((ln, li) => {
      let cx = x;
      const cy = y + li * lineH + lineH * 0.52;
      ln.forEach(item => {
        const tk = item.tk;
        setFont(tk);
        if (tk.code) {
          ctx.fillStyle = pal.chip;
          rr(ctx, cx, cy - fontSize * 0.6, item.w, fontSize * 1.2, 6);
          ctx.fill();
          ctx.fillStyle = colorOverride || pal.ink;
          ctx.fillText(tk.text, cx + 5, cy);
        } else {
          ctx.fillStyle = colorOverride || pal.ink;
          ctx.fillText(tk.text, cx, cy);
        }
        cx += item.w;
      });
    });
  }
  return lines.length * lineH;
}

function layoutMonoBlock(ctx, code, x, y, maxW, fontSize, lineH, pal, draw) {
  ctx.font = fontSize + 'px ui-monospace, SFMono-Regular, Consolas, monospace';
  const rawLines = String(code || "").split(/\r?\n/);
  const wrapped = [];
  rawLines.forEach(rl => {
    if (!rl) { wrapped.push(""); return; }
    let s = rl;
    while (s.length) {
      let cut = s.length;
      while (cut > 1 && ctx.measureText(s.slice(0, cut)).width > maxW) cut--;
      wrapped.push(s.slice(0, cut));
      s = s.slice(cut);
    }
  });
  if (draw) {
    ctx.fillStyle = pal.ink;
    ctx.textBaseline = "middle";
    wrapped.forEach((ln, idx) => ctx.fillText(ln, x, y + idx * lineH + lineH * 0.5));
  }
  return wrapped.length * lineH;
}

function hdFileBase() {
  const raw = String(META.title_en || META.title_ru || "guide").toLowerCase();
  const slug = raw.replace(/[^a-z0-9а-яё]+/gi, "-").replace(/^-+|-+$/g, "").slice(0, 40);
  return slug || "guide";
}

function hdDownload(canvas, fname) {
  const t = I18N[lang];
  const labels = [$("explbl"), $("fsExplbl")].filter(Boolean);
  const doneUi = () => {
    labels.forEach(l => { l.textContent = t.hdDone; });
    setTimeout(() => labels.forEach(l => { l.textContent = I18N[lang].hdPng; }), 1400);
  };
  if (canvas.toBlob) {
    canvas.toBlob(blob => {
      if (!blob) { doneUi(); return; }
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url; a.download = fname;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      doneUi();
    }, "image/png");
  } else {
    const a = document.createElement("a");
    a.href = canvas.toDataURL("image/png"); a.download = fname;
    document.body.appendChild(a); a.click(); a.remove();
    doneUi();
  }
}

function exportHdPng() {
  const t = I18N[lang];
  const labels = [$("explbl"), $("fsExplbl")].filter(Boolean);
  labels.forEach(l => { l.textContent = t.hdBusy; });
  try {
    if (typeof exportHdScreen === "function" && exportHdScreen()) return;
    exportHdStep();
  } catch (err) {
    console.error("HD export failed:", err);
    labels.forEach(l => { l.textContent = t.hdPng; });
  }
}

// Step view: title, section tabs, screenshot with frame/blur/cursor, caption, code
function exportHdStep() {
  const t = I18N[lang];
  const pal = hdPal();
  const secs = getSections();
  const isRu = lang === "ru";
  const im = $("img");
  if (!im || !im.naturalWidth) { alert("Image not loaded yet."); [$("explbl"), $("fsExplbl")].filter(Boolean).forEach(l => { l.textContent = t.hdPng; }); return; }
  const s = STEPS[i];
  let curSec = 0;
  for (let k = 0; k < secs.length; k++) { if (i >= secs[k].start) curSec = k; }
  const sc = secs[curSec];
  const g = sc ? findSectionGuide(sc.st) : null;

  const W = 2560, P = 42, CW = W - P * 2;
  const mc = document.createElement("canvas"); mc.width = 10; mc.height = 10;
  const mctx = mc.getContext("2d");

  // 1. Section tabs, wrapped into rows
  mctx.font = '600 20px system-ui, sans-serif';
  const tabLabels = secs.length >= 2 ? secs.map((scItem, k) => ({ label: secTitle(scItem.st), active: k === curSec })) : [];
  const tabRows = [[]]; let tx = 0;
  tabLabels.forEach(tb => {
    const tw = mctx.measureText(tb.label).width + 30;
    if (tx > 0 && tx + tw > CW) { tabRows.push([]); tx = 0; }
    tabRows[tabRows.length - 1].push(Object.assign({}, tb, { w: tw }));
    tx += tw + 10;
  });
  const tabsH = tabLabels.length ? tabRows.length * 46 + (tabRows.length - 1) * 8 : 0;

  // 2. Screenshot scaled to CW
  const imgH = Math.round(CW * (im.naturalHeight / im.naturalWidth));

  // 3. Bottom panel: section intro, caption, section outro, code
  const panelPad = 34, txtX = 112, txtW = CW - txtX - panelPad;
  let panelBodyH = 44;
  const isFirst = sc && i === sc.start;
  const isLast = sc && i === sc.end - 1;
  const showIntro = !!(g && (isFirst || showInlineBrief));
  const showOutro = !!(g && isLast);
  let introH = 0, outroH = 0, codeH = 0;
  if (showIntro) {
    introH = 52 + layoutRichText(mctx, "<b>" + t.secGoal + ":</b> " + escHtml(isRu ? g.goalRu : g.goalEn), 0, 0, txtW - 36, 22, 31, pal, false) + 8 + layoutRichText(mctx, "<b>" + t.secWhy + ":</b> " + escHtml(isRu ? g.whyRu : g.whyEn), 0, 0, txtW - 36, 22, 31, pal, false) + 18;
    panelBodyH += introH + 14;
  }
  const stepHtml = s[lang] || s.ru || s.en || "";
  const textH = layoutRichText(mctx, stepHtml, 0, 0, txtW, 28, 40, pal, false);
  panelBodyH += textH + 12;
  if (showOutro) {
    outroH = 52 + layoutRichText(mctx, "<b>" + t.secBuilt + ":</b> " + escHtml(isRu ? g.outroRu : g.outroEn), 0, 0, txtW - 36, 22, 31, pal, false) + 8 + layoutRichText(mctx, "<b>" + t.secNext + ":</b> " + escHtml(isRu ? g.nextRu : g.nextEn), 0, 0, txtW - 36, 22, 31, pal, false) + 18;
    panelBodyH += outroH + 14;
  }
  if (s.code) {
    codeH = layoutMonoBlock(mctx, s.code, 0, 0, txtW - 32, 22, 30, pal, false) + 28;
    panelBodyH += codeH + 12;
  }
  const panelH = Math.max(150, panelPad * 2 + panelBodyH);
  const headerH = 62;
  const H = P + headerH + 14 + tabsH + 18 + imgH + panelH + P;

  const cvs = document.createElement("canvas");
  cvs.width = W; cvs.height = H;
  const ctx = cvs.getContext("2d");
  ctx.fillStyle = pal.bg; ctx.fillRect(0, 0, W, H);

  // Header
  ctx.textBaseline = "middle";
  ctx.fillStyle = pal.ink; ctx.font = '700 30px system-ui, sans-serif';
  ctx.fillText(t.title, P, P + 22);
  ctx.fillStyle = pal.muted; ctx.font = '400 20px system-ui, sans-serif';
  ctx.fillText(t.sub, P, P + 50);
  const badgeRight = t.step + " " + (i + 1) + " / " + STEPS.length + " · " + lang.toUpperCase();
  ctx.font = '700 22px system-ui, sans-serif';
  const brw = ctx.measureText(badgeRight).width + 32;
  ctx.fillStyle = pal.card; ctx.strokeStyle = pal.line; ctx.lineWidth = 2;
  rr(ctx, W - P - brw, P + 8, brw, 42, 12); ctx.fill(); ctx.stroke();
  ctx.fillStyle = pal.accent;
  ctx.fillText(badgeRight, W - P - brw + 16, P + 29);

  // Section tabs
  let tabY = P + headerH + 14;
  ctx.font = '600 20px system-ui, sans-serif';
  if (tabLabels.length) tabRows.forEach(row => {
    let cx = P;
    row.forEach(tb => {
      ctx.fillStyle = tb.active ? pal.accent : pal.card;
      ctx.strokeStyle = tb.active ? pal.accent : pal.line;
      ctx.lineWidth = 2;
      rr(ctx, cx, tabY, tb.w, 42, 12); ctx.fill(); ctx.stroke();
      ctx.fillStyle = tb.active ? pal.accentInk : pal.muted;
      ctx.fillText(tb.label, cx + 15, tabY + 21);
      cx += tb.w + 10;
    });
    tabY += 50;
  });

  // Stage card
  const stageY = tabY + 12;
  ctx.fillStyle = pal.card; ctx.strokeStyle = pal.line; ctx.lineWidth = 2;
  rr(ctx, P, stageY, CW, imgH + panelH, 20); ctx.fill(); ctx.stroke();
  ctx.save();
  rr(ctx, P, stageY, CW, imgH + panelH, 20); ctx.clip();

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(im, P, stageY, CW, imgH);

  // Step blur areas (the private export keeps them as overlays; the public one has them burned in)
  if (Array.isArray(s.blur)) {
    s.blur.forEach(b => {
      const bx = P + (b[0] / 100) * CW, by = stageY + (b[1] / 100) * imgH;
      const bw = (b[2] / 100) * CW, bh = (b[3] / 100) * imgH;
      ctx.fillStyle = "rgba(240,242,245,0.82)";
      rr(ctx, bx, by, bw, bh, 6); ctx.fill();
    });
  }

  // Dim around the frame, red frame, cursor
  const hxP = s.box[0], hyP = s.box[1], hwP = s.box[2], hhP = s.box[3];
  const hx = P + (hxP / 100) * CW, hy = stageY + (hyP / 100) * imgH;
  const hw = (hwP / 100) * CW, hh = (hhP / 100) * imgH;
  ctx.fillStyle = "rgba(0,0,0,0.20)";
  ctx.fillRect(P, stageY, CW, Math.max(0, hy - stageY));
  ctx.fillRect(P, hy + hh, CW, Math.max(0, stageY + imgH - (hy + hh)));
  ctx.fillRect(P, hy, Math.max(0, hx - P), hh);
  ctx.fillRect(hx + hw, hy, Math.max(0, P + CW - (hx + hw)), hh);
  ctx.strokeStyle = pal.hl; ctx.lineWidth = 5;
  rr(ctx, hx, hy, hw, hh, 12); ctx.stroke();

  const cp = (s.cursorPos && Array.isArray(s.cursorPos)) ? s.cursorPos : [hxP + hwP * 0.96, hyP + hhP * 0.92];
  const curX = P + (cp[0] / 100) * CW - 6, curY = stageY + (cp[1] / 100) * imgH - 6;
  ctx.save();
  ctx.translate(curX, curY);
  ctx.scale(2.1, 2.1);
  ctx.shadowColor = "rgba(0,0,0,0.55)"; ctx.shadowBlur = 4; ctx.shadowOffsetY = 2;
  const curPath = new Path2D("M4 2l15 9.5-6.5 1.6 3.7 6.9-3 1.6-3.7-6.9L4.5 19z");
  ctx.fillStyle = "#ffffff"; ctx.fill(curPath);
  ctx.lineWidth = 1.5; ctx.strokeStyle = "#111111"; ctx.stroke(curPath);
  ctx.restore();

  // Bottom panel
  const py = stageY + imgH;
  ctx.fillStyle = pal.card; ctx.fillRect(P, py, CW, panelH);
  ctx.fillStyle = pal.line; ctx.fillRect(P, py, CW, 2);

  ctx.fillStyle = pal.accent;
  ctx.beginPath(); ctx.arc(P + 62, py + panelPad + 32, 32, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = pal.accentInk; ctx.font = '700 28px system-ui, sans-serif'; ctx.textAlign = "center";
  ctx.fillText(String(i + 1), P + 62, py + panelPad + 33);
  ctx.textAlign = "left";

  let by = py + panelPad;
  let bx = P + txtX;
  if (secTitle(s)) {
    const blbl = "📑 " + secTitle(s);
    ctx.font = '600 18px system-ui, sans-serif';
    const bw = ctx.measureText(blbl).width + 24;
    ctx.fillStyle = pal.line; rr(ctx, bx, by, bw, 32, 8); ctx.fill();
    ctx.fillStyle = pal.ink; ctx.fillText(blbl, bx + 12, by + 16);
    bx += bw + 10;
  }
  const actLbl = t[s.act] || s.act;
  ctx.font = '500 18px system-ui, sans-serif';
  const aw = ctx.measureText(actLbl).width + 26;
  ctx.fillStyle = pal.chip; rr(ctx, bx, by, aw, 32, 16); ctx.fill();
  ctx.fillStyle = pal.muted; ctx.fillText(actLbl, bx + 13, by + 16);
  by += 44;

  if (showIntro) {
    ctx.fillStyle = "rgba(15,123,108,0.09)"; ctx.strokeStyle = pal.line; ctx.lineWidth = 1.5;
    rr(ctx, P + txtX, by, txtW, introH, 12); ctx.fill(); ctx.stroke();
    ctx.fillStyle = pal.accent; ctx.fillRect(P + txtX, by + 6, 6, introH - 12);
    ctx.fillStyle = pal.ink; ctx.font = '700 22px system-ui, sans-serif';
    ctx.fillText("🎯 " + t.secOverview + " · " + t.stepLabel + " " + (sc.start + 1) + "-" + sc.end, P + txtX + 20, by + 26);
    let iy = by + 50;
    iy += layoutRichText(ctx, "<b>" + t.secGoal + ":</b> " + escHtml(isRu ? g.goalRu : g.goalEn), P + txtX + 20, iy, txtW - 36, 22, 31, pal, true) + 8;
    layoutRichText(ctx, "<b>" + t.secWhy + ":</b> " + escHtml(isRu ? g.whyRu : g.whyEn), P + txtX + 20, iy, txtW - 36, 22, 31, pal, true);
    by += introH + 14;
  }

  by += layoutRichText(ctx, stepHtml, P + txtX, by, txtW, 28, 40, pal, true) + 12;

  if (showOutro) {
    ctx.fillStyle = "rgba(16,185,129,0.10)"; ctx.strokeStyle = pal.line; ctx.lineWidth = 1.5;
    rr(ctx, P + txtX, by, txtW, outroH, 12); ctx.fill(); ctx.stroke();
    ctx.fillStyle = pal.success; ctx.fillRect(P + txtX, by + 6, 6, outroH - 12);
    ctx.fillStyle = pal.ink; ctx.font = '700 22px system-ui, sans-serif';
    ctx.fillText("✅ " + t.secDone, P + txtX + 20, by + 26);
    let oy = by + 50;
    oy += layoutRichText(ctx, "<b>" + t.secBuilt + ":</b> " + escHtml(isRu ? g.outroRu : g.outroEn), P + txtX + 20, oy, txtW - 36, 22, 31, pal, true) + 8;
    layoutRichText(ctx, "<b>" + t.secNext + ":</b> " + escHtml(isRu ? g.nextRu : g.nextEn), P + txtX + 20, oy, txtW - 36, 22, 31, pal, true);
    by += outroH + 14;
  }

  if (s.code) {
    ctx.fillStyle = pal.bg; ctx.strokeStyle = pal.line; ctx.lineWidth = 1.5;
    rr(ctx, P + txtX, by, txtW, codeH, 12); ctx.fill(); ctx.stroke();
    layoutMonoBlock(ctx, s.code, P + txtX + 16, by + 14, txtW - 32, 22, 30, pal, true);
  }

  ctx.restore();
  hdDownload(cvs, hdFileBase() + "-step-" + (i + 1) + "-hd.png");
}
`;

/** Event wiring for zoom, pan, click-to-expand and the screenshot control bar. Runs once after the DOM. */
export const PLAYER_ZOOM_HANDLERS = String.raw`
let panDrag = null, didPan = false;
$("shotbox").addEventListener("pointerdown", e => {
  if (editOn || zoomScale <= 1) return;
  if (e.target.closest(".shot-ctrls") || e.target.closest(".fs-top-restore")) return;
  didPan = false;
  panDrag = { sx: e.clientX, sy: e.clientY, px: panX, py: panY };
  $("shotbox").classList.add("panning");
});
window.addEventListener("pointermove", e => {
  if (!panDrag) return;
  const dx = e.clientX - panDrag.sx, dy = e.clientY - panDrag.sy;
  if (!didPan && (Math.abs(dx) > 4 || Math.abs(dy) > 4)) didPan = true;
  if (didPan) {
    panX = panDrag.px + dx;
    panY = panDrag.py + dy;
    applyZoom();
  }
});
window.addEventListener("pointerup", () => {
  if (!panDrag) return;
  panDrag = null;
  $("shotbox").classList.remove("panning");
  if (didPan) setTimeout(() => { didPan = false; }, 0);
});
$("shotbox").addEventListener("wheel", e => {
  if (editOn) return;
  const isFs = document.body.classList.contains("fs");
  if (!isFs && zoomScale <= 1 && !e.ctrlKey) return;
  e.preventDefault();
  setZoom(zoomScale * (e.deltaY < 0 ? 1.18 : 1 / 1.18));
}, { passive: false });
$("shotbox").onclick = e => {
  if (didPan) { didPan = false; return; }
  if (editOn || e.target.closest(".shot-ctrls") || e.target.closest(".fs-top-restore")) return;
  if (e.target.id === "hl") return;
  if (!document.body.classList.contains("fs") && zoomScale === 1) { toggleFS(); return; }
  // Trainer mode: a click outside the frame makes the frame blink
  if (trainerMode && e.target.closest("#shot")) {
    const hl = $("hl");
    hl.style.borderColor = "#f59e0b";
    setTimeout(() => { hl.style.borderColor = ""; }, 400);
  }
};
$("zIn").onclick = e => { e.stopPropagation(); setZoom(zoomScale * 1.3); };
$("zOut").onclick = e => { e.stopPropagation(); setZoom(zoomScale <= 1.15 ? 1 : zoomScale / 1.3); };
$("zReset").onclick = e => { e.stopPropagation(); resetZoom(); };
$("shotFsBtn").onclick = e => { e.stopPropagation(); toggleFS(); };
$("fsRowUp").onclick = () => stepFsRow(-1);
$("fsRowDn").onclick = () => stepFsRow(1);
function toggleNoTabs(force) {
  if (force === undefined) document.body.classList.toggle("fs-notabs");
  else document.body.classList.toggle("fs-notabs", force);
  fit();
  updateShotControlsUi();
}
$("fsHideTabs").onclick = () => toggleNoTabs();
$("fsShowTabsBtn").onclick = e => { e.stopPropagation(); toggleNoTabs(); };
$("fsTopRestore").onclick = e => { e.stopPropagation(); toggleNoTabs(false); };
$("expbtn").onclick = exportHdPng;
$("fsExpBtn").onclick = e => { e.stopPropagation(); exportHdPng(); };
`;
