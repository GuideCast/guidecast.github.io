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
  if ($("shotHintPill")) $("shotHintPill").innerHTML = t.clickExpand;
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
  const d = new DOMParser().parseFromString("<!DOCTYPE html><html><body>" + String(h || "").replace(/<br\s*\/?>/gi, "\n"), "text/html").body;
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
  const showIntro = !!(g && (isFirst || showInlineBrief) && (L(g, "goal") || L(g, "why")));
  const showOutro = !!(g && isLast && (L(g, "outro") || L(g, "next")));
  let introH = 0, outroH = 0, codeH = 0;
  if (showIntro) {
    introH = 52 + layoutRichText(mctx, "<b>" + t.secGoal + ":</b> " + escHtml(L(g, "goal")), 0, 0, txtW - 36, 22, 31, pal, false) + 8 + layoutRichText(mctx, "<b>" + t.secWhy + ":</b> " + escHtml(L(g, "why")), 0, 0, txtW - 36, 22, 31, pal, false) + 18;
    panelBodyH += introH + 14;
  }
  const stepHtml = s[lang] || s.ru || s.en || "";
  const textH = layoutRichText(mctx, stepHtml, 0, 0, txtW, 28, 40, pal, false);
  panelBodyH += textH + 12;
  if (showOutro) {
    outroH = 52 + layoutRichText(mctx, "<b>" + t.secBuilt + ":</b> " + escHtml(L(g, "outro")), 0, 0, txtW - 36, 22, 31, pal, false) + 8 + layoutRichText(mctx, "<b>" + t.secNext + ":</b> " + escHtml(L(g, "next")), 0, 0, txtW - 36, 22, 31, pal, false) + 18;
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
    ctx.fillText("🎯 " + t.secOverview + " · " + t.stepLabel + " " + (sc.start + 1) + "–" + sc.end, P + txtX + 20, by + 26);
    let iy = by + 50;
    iy += layoutRichText(ctx, "<b>" + t.secGoal + ":</b> " + escHtml(L(g, "goal")), P + txtX + 20, iy, txtW - 36, 22, 31, pal, true) + 8;
    layoutRichText(ctx, "<b>" + t.secWhy + ":</b> " + escHtml(L(g, "why")), P + txtX + 20, iy, txtW - 36, 22, 31, pal, true);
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
    oy += layoutRichText(ctx, "<b>" + t.secBuilt + ":</b> " + escHtml(L(g, "outro")), P + txtX + 20, oy, txtW - 36, 22, 31, pal, true) + 8;
    layoutRichText(ctx, "<b>" + t.secNext + ":</b> " + escHtml(L(g, "next")), P + txtX + 20, oy, txtW - 36, 22, 31, pal, true);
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

/**
 * Default player texts. A project can override any of them (GuideProject.playerLabels, kept from an imported guide);
 * the export writes the overrides into META.labels_en / labels_ru. tocPill, endPill and clickExpand may hold HTML entities.
 */
export const PLAYER_I18N: { en: Record<string, string>; ru: Record<string, string> } = {
  en: {
    title: "Interactive Step Guide",
    sub: "Step-by-step walk-through",
    prev: "Back",
    next: "Next",
    done: "Start over",
    hint: "Tip: click the highlighted box, use arrow keys to navigate, press F for full page.",
    full: "Full page",
    lesson: "Cut a lesson",
    lfrom: "Steps from",
    lto: "to",
    lsave: "Save lesson as HTML",
    lnote: "Saves a separate standalone HTML with only selected steps.",
    exit: "Exit full page",
    click: "Click",
    type: "Type",
    drag: "Drag",
    select: "Select",
    scroll: "Scroll",
    look: "Notice",
    step: "Step",
    chapters: "Chapters",
    trainerOn: "Trainer Mode (Active)",
    trainerOff: "Overview Mode",
    jumpTo: "Jump to chapter...",
    say: "Listen",
    stopSay: "Stop",
    auto: "Read steps aloud automatically",
    copy: "Copy",
    copied: "Copied!",
    pickSection: "Cut by section...",
    hdPng: "HD PNG",
    hdBusy: "Rendering...",
    hdDone: "Saved HD!",
    clickExpand: "⛶ Click the screenshot to open it full page",
    hideTabs: "Hide bar",
    showTabs: "Show sections",
    exitShort: "Exit (F)",
    secOverview: "Section overview",
    secGoal: "What we do here",
    secWhy: "Why we do it",
    secNext: "Up next",
    secDone: "Section complete!",
    secBuilt: "What you built",
    stepLabel: "Steps",
    overview: "Overview",
    startGuide: "Start from step 1",
    jumpFinale: "Summary and what's next",
    nextSec: "Next section",
    openFinale: "Open the summary",
    openAppendix: "Optional section",
    briefBtn: "Section goal",
    closeBrief: "Hide goal",
    tocPill: "&#128506; Overview",
    endPill: "&#127937; Summary",
    countLabel: "steps",
    ofLabel: "of",
    mainBadge: "Main path",
    backToSteps: "Review from step 1",
    finaleRange: "Finale & next",
    tocSub: "{steps} steps. Pick a section or start from step 1.",
  },
  ru: {
    title: "Интерактивная инструкция",
    sub: "Пошаговое интерактивное руководство",
    prev: "Назад",
    next: "Далее",
    done: "Сначала",
    hint: "Подсказка: кликайте по рамке, листайте стрелками на клавиатуре, клавиша F — на весь экран.",
    full: "На всю страницу",
    lesson: "Нарезать урок",
    lfrom: "Шаги с",
    lto: "по",
    lsave: "Сохранить урок в HTML",
    lnote: "Сохранится отдельный автономный HTML только с выбранными шагами.",
    exit: "Свернуть",
    click: "Нажать",
    type: "Ввести",
    drag: "Протянуть",
    select: "Выбрать",
    scroll: "Прокрутить",
    look: "Обратите внимание",
    step: "Шаг",
    chapters: "Разделы",
    trainerOn: "Режим тренажёра (вкл)",
    trainerOff: "Режим обзора",
    jumpTo: "Перейти к разделу...",
    say: "Слушать",
    stopSay: "Стоп",
    auto: "Читать шаги вслух автоматически",
    copy: "Копировать",
    copied: "Скопировано!",
    pickSection: "Нарезать по разделу...",
    hdPng: "Скриншот HD",
    hdBusy: "Рендер...",
    hdDone: "Сохранено!",
    clickExpand: "⛶ Нажмите на скриншот, чтобы открыть на весь экран",
    hideTabs: "Скрыть",
    showTabs: "Разделы",
    exitShort: "Выйти (F)",
    secOverview: "О разделе",
    secGoal: "Что делаем",
    secWhy: "Зачем это нужно",
    secNext: "Дальше",
    secDone: "Раздел завершён!",
    secBuilt: "Что сделано",
    stepLabel: "Шаги",
    overview: "Обзор",
    startGuide: "Начать с шага 1",
    jumpFinale: "Итоги и что дальше",
    nextSec: "Следующий раздел",
    openFinale: "Перейти к итогам",
    openAppendix: "Дополнительный раздел",
    briefBtn: "Цель раздела",
    closeBrief: "Скрыть цель",
    tocPill: "&#128506; Обзор",
    endPill: "&#127937; Итоги",
    countLabel: "шаг.",
    ofLabel: "из",
    mainBadge: "Основной путь",
    backToSteps: "Пройти с шага 1",
    finaleRange: "Финал и дальше",
    tocSub: "Шагов: {steps}. Выберите раздел или начните с шага 1.",
  },
};

/** Overview screen, section cards, final screen (ported from the hand-tuned Fabric guide, v0.12.0). */
export const PLAYER_STRUCT_CSS = String.raw`
/* overview screen, section intro/outro cards, final screen */
.overview-card, .end-card { background:var(--card); border:1px solid var(--line); border-radius:14px; padding:22px 24px; box-shadow:0 4px 16px rgba(0,0,0,.06); display:none; }
.overview-card.show, .end-card.show { display:block; }
.ov-hero { margin-bottom:18px; padding-bottom:16px; border-bottom:1px solid var(--line); }
.ov-hero h2, .end-hero h2 { margin:0 0 6px; font-size:21px; line-height:1.3; }
.ov-hero p, .end-hero p { margin:0; color:var(--muted); font-size:15px; line-height:1.5; }
.flow-strip { display:flex; align-items:center; gap:8px; flex-wrap:wrap; margin:14px 0 16px; }
.flow-node { background:var(--bg); border:1px solid var(--line); border-radius:10px; padding:8px 12px; font-size:13px; line-height:1.3; }
.flow-node b { display:block; color:var(--ink); font-size:13px; }
.flow-node span { color:var(--muted); font-size:12px; }
.flow-arrow { color:var(--accent); font-weight:700; font-size:16px; }
.ov-actions, .end-actions { display:flex; gap:10px; flex-wrap:wrap; margin-top:12px; }
.cta-btn { border:1px solid var(--line); background:var(--bg); color:var(--ink); padding:10px 18px; border-radius:10px; font:inherit; font-size:14px; font-weight:600; cursor:pointer; transition:.15s; }
.cta-btn:hover { border-color:var(--accent); color:var(--accent); }
.cta-btn.primary { background:var(--accent); color:var(--accent-ink); border-color:var(--accent); }
.cta-btn.primary:hover { filter:brightness(1.06); color:var(--accent-ink); }
.toc-grid { display:grid; grid-template-columns:repeat(auto-fill, minmax(320px, 1fr)); gap:12px; margin-top:14px; }
.toc-item { text-align:left; width:100%; border:1px solid var(--line); background:var(--bg); color:var(--ink); border-radius:12px; padding:14px 16px; cursor:pointer; transition:.15s; display:flex; flex-direction:column; gap:6px; font:inherit; }
.toc-item:hover { border-color:var(--accent); transform:translateY(-1px); box-shadow:0 4px 12px rgba(0,0,0,.06); }
.toc-item.appendix { border-style:dashed; }
.toc-item.finale { background:linear-gradient(135deg, rgba(15,123,108,.10), rgba(16,185,129,.08)); border-color:var(--accent); }
.toc-top { display:flex; align-items:center; justify-content:space-between; gap:8px; flex-wrap:wrap; }
.toc-range { font-size:12px; font-weight:700; color:var(--accent); background:var(--card); border:1px solid var(--line); padding:2px 8px; border-radius:99px; }
.toc-role { font-size:11px; font-weight:600; color:var(--muted); background:var(--chip); padding:2px 8px; border-radius:99px; }
.toc-title { font-size:15px; font-weight:700; line-height:1.3; }
.toc-line { font-size:13px; color:var(--muted); line-height:1.45; }
.toc-line b { color:var(--ink); }
.sec-card { margin:0 0 10px; padding:10px 13px; border-radius:10px; border:1px solid var(--line); font-size:14px; line-height:1.45; display:none; }
.sec-card.show { display:block; }
.sec-intro { background:rgba(15,123,108,.07); border-left:4px solid var(--accent); }
.sec-outro { margin:10px 0 0; background:rgba(16,185,129,.09); border-left:4px solid var(--success); }
.sec-card-hd { display:flex; align-items:center; justify-content:space-between; gap:8px; flex-wrap:wrap; font-weight:700; margin-bottom:4px; color:var(--ink); }
.sec-card-body { color:var(--ink); font-size:13.5px; }
.sec-card-body > div + div { margin-top:4px; }
.sec-mini { display:none; align-items:center; justify-content:space-between; gap:8px; flex-wrap:wrap; margin:0 0 6px; padding:4px 9px; border-radius:8px; background:var(--bg); border:1px solid var(--line); font-size:12.5px; color:var(--muted); }
.sec-mini.show { display:flex; }
.sec-mini button, .sec-card button { border:1px solid var(--line); background:var(--card); color:var(--ink); padding:3px 10px; border-radius:6px; font:inherit; font-size:12px; font-weight:600; cursor:pointer; }
.sec-mini button:hover, .sec-card button:hover { border-color:var(--accent); color:var(--accent); }
.sec-card button.primary { background:var(--accent); color:var(--accent-ink); border-color:var(--accent); }
.end-cols { display:grid; grid-template-columns:repeat(auto-fit, minmax(290px, 1fr)); gap:16px; margin:16px 0; }
.end-box { background:var(--bg); border:1px solid var(--line); border-radius:12px; padding:16px 18px; }
.end-box h3 { margin:0 0 10px; font-size:16px; color:var(--ink); }
.end-box.next-box { border-left:4px solid var(--accent); }
.end-box.done-box { border-left:4px solid var(--success); }
.end-box ul { margin:0; padding-left:18px; display:flex; flex-direction:column; gap:8px; font-size:14px; line-height:1.45; color:var(--muted); }
.end-box li b { color:var(--ink); }
.end-box code { background:var(--chip); padding:1px 5px; border-radius:4px; font-size:12.5px; color:var(--ink); }
.wrap{max-width:1240px}
body.fs .sec-mini,body.fs .overview-card,body.fs .end-card{display:none!important}
body.fs .sec-card{padding:6px 10px;font-size:12.5px;margin:4px 0}
`;

export const PLAYER_STRUCT_FUNCTIONS = String.raw`
// ---- Structured guide: overview screen, section intro/outro cards, final screen (v0.12.0) ----
const HAS_TOC = SECTION_GUIDES.length > 0 || !!OVERVIEW;
const HAS_END = !!END_GUIDE;
function L(o, base) {
  if (!o) return "";
  const isRu = lang === "ru";
  const a = o[base + (isRu ? "Ru" : "En")], b = o[base + (isRu ? "En" : "Ru")];
  return String(a || b || "");
}
function itemL(it) { return cleanHtml(String((lang === "ru" ? (it.ru || it.en) : (it.en || it.ru)) || "")); }
function withSteps(str) { return String(str || "").split("{steps}").join(String(STEPS.length)); }
function tocHeroTitle() { return L(OVERVIEW, "title") || I18N[lang].title; }
function tocHeroSub() { return withSteps(L(OVERVIEW, "sub") || I18N[lang].tocSub); }
function tocFlow() { return (OVERVIEW && Array.isArray(OVERVIEW.flow)) ? OVERVIEW.flow.map(n => [L(n, "title"), L(n, "sub")]) : []; }

function setModeVisibility() {
  const isStep = viewMode === "step";
  $("tocScreen").classList.toggle("show", viewMode === "toc");
  $("endScreen").classList.toggle("show", viewMode === "end");
  $("stageCard").style.display = isStep ? "" : "none";
  $("stepNav").style.display = isStep ? "" : "none";
  $("hint").style.display = isStep ? "" : "none";
  $("modebtn").style.display = isStep ? "" : "none";
  $("fsb").style.display = isStep ? "" : "none";
  $("tocbtn").style.display = HAS_TOC ? "" : "none";
  $("toclbl").textContent = I18N[lang].overview;
}

function renderTopBar(secs, curSec) {
  const t = I18N[lang];
  const many = secs.length >= 2;
  $("sections").classList.toggle("show", many);
  $("chbtn").style.display = many ? "none" : "";
  if (!many) { $("sections").innerHTML = ""; return; }
  let h = HAS_TOC ? '<button type="button"' + (viewMode === "toc" ? ' aria-current="true"' : "") + ' data-mode="toc">' + t.tocPill + '</button>' : "";
  h += secs.map((sc, k) =>
    '<button type="button"' + (viewMode === "step" && k === curSec ? ' aria-current="true"' : "") + ' data-sec="' + sc.start + '">' + escHtml(secTitle(sc.st)) + '</button>'
  ).join("");
  if (HAS_END) h += '<button type="button"' + (viewMode === "end" ? ' aria-current="true"' : "") + ' data-mode="end">' + t.endPill + '</button>';
  $("sections").innerHTML = h;
}

function tocCards(secs) {
  const t = I18N[lang];
  return secs.map(sc => {
    const g = findSectionGuide(sc.st);
    return {
      start: sc.start,
      range: t.stepLabel + " " + (sc.start + 1) + "–" + sc.end + " · " + (sc.end - sc.start) + " " + t.countLabel,
      role: (g && L(g, "badge")) || t.mainBadge,
      title: secTitle(sc.st),
      goal: g ? L(g, "goal") : "",
      why: g ? L(g, "why") : "",
      isApp: !!(g && g.isAppendix)
    };
  });
}

function renderToc(secs) {
  const t = I18N[lang];
  const flow = tocFlow();
  let h = '<div class="ov-hero">';
  h += '<h2>' + escHtml(tocHeroTitle()) + '</h2>';
  h += '<p>' + escHtml(tocHeroSub()) + '</p>';
  if (flow.length) h += '<div class="flow-strip">' + flow.map((n, idx) =>
    (idx > 0 ? '<span class="flow-arrow">&rarr;</span>' : '') +
    '<div class="flow-node"><b>' + escHtml(n[0]) + '</b>' + (n[1] ? '<span>' + escHtml(n[1]) + '</span>' : '') + '</div>'
  ).join("") + '</div>';
  h += '<div class="ov-actions">';
  h += '<button type="button" class="cta-btn primary" id="tocStartBtn">&blacktriangleright; ' + escHtml(t.startGuide) + '</button>';
  if (HAS_END) h += '<button type="button" class="cta-btn" id="tocEndBtn">&#127937; ' + escHtml(t.jumpFinale) + '</button>';
  h += '</div></div>';

  h += '<div class="toc-grid">';
  tocCards(secs).forEach(cd => {
    h += '<button type="button" class="toc-item' + (cd.isApp ? ' appendix' : '') + '" data-sec="' + cd.start + '">';
    h += '<div class="toc-top"><span class="toc-range">' + escHtml(cd.range) + '</span><span class="toc-role">' + escHtml(cd.role) + '</span></div>';
    h += '<div class="toc-title">' + escHtml(cd.title) + '</div>';
    if (cd.goal) h += '<div class="toc-line"><b>' + escHtml(t.secGoal) + ':</b> ' + escHtml(cd.goal) + '</div>';
    if (cd.why) h += '<div class="toc-line"><b>' + escHtml(t.secWhy) + ':</b> ' + escHtml(cd.why) + '</div>';
    h += '</button>';
  });
  if (HAS_END) {
    const role = L(END_GUIDE, "role");
    h += '<button type="button" class="toc-item finale" data-mode="end">';
    h += '<div class="toc-top"><span class="toc-range">' + escHtml(t.finaleRange) + '</span>' + (role ? '<span class="toc-role">' + escHtml(role) + '</span>' : '') + '</div>';
    h += '<div class="toc-title">&#127937; ' + escHtml(L(END_GUIDE, "title") || t.jumpFinale) + '</div>';
    if (L(END_GUIDE, "sub")) h += '<div class="toc-line">' + escHtml(L(END_GUIDE, "sub")) + '</div>';
    h += '</button>';
  }
  h += '</div>';

  $("tocScreen").innerHTML = h;
  $("tocStartBtn").onclick = () => go(0);
  if ($("tocEndBtn")) $("tocEndBtn").onclick = () => openEnd();
  $("tocScreen").querySelectorAll("[data-sec]").forEach(b => { b.onclick = () => go(+b.dataset.sec); });
  $("tocScreen").querySelectorAll("[data-mode='end']").forEach(b => { b.onclick = () => openEnd(); });
}

function appendixSection() {
  return getSections().find(sc => { const g = findSectionGuide(sc.st); return g && g.isAppendix; }) || null;
}

function renderEndScreen() {
  const t = I18N[lang];
  const appSec = appendixSection();
  const built = END_GUIDE.builtItems || [], next = END_GUIDE.nextItems || [];
  let h = '<div class="end-hero">';
  h += '<h2>&#127881; ' + escHtml(L(END_GUIDE, "title") || t.jumpFinale) + '</h2>';
  if (L(END_GUIDE, "sub")) h += '<p>' + escHtml(L(END_GUIDE, "sub")) + '</p>';
  h += '</div>';
  if (built.length || next.length) {
    h += '<div class="end-cols">';
    if (built.length) {
      h += '<div class="end-box done-box"><h3>&#9989; ' + escHtml(L(END_GUIDE, "builtTitle") || t.secBuilt) + '</h3><ul>';
      h += built.map(it => '<li>' + itemL(it) + '</li>').join("");
      h += '</ul></div>';
    }
    if (next.length) {
      h += '<div class="end-box next-box"><h3>&#128640; ' + escHtml(L(END_GUIDE, "nextTitle") || t.secNext) + '</h3><ul>';
      h += next.map(it => '<li>' + itemL(it) + '</li>').join("");
      h += '</ul></div>';
    }
    h += '</div>';
  }
  h += '<div class="end-actions">';
  if (HAS_TOC) h += '<button type="button" class="cta-btn primary" id="endTocBtn">&#128506; ' + escHtml(t.overview) + '</button>';
  if (appSec) h += '<button type="button" class="cta-btn" id="endAppBtn">&#128295; ' + escHtml(t.openAppendix) + '</button>';
  h += '<button type="button" class="cta-btn' + (HAS_TOC ? '' : ' primary') + '" id="endRestartBtn">&#8634; ' + escHtml(t.backToSteps) + '</button>';
  h += '</div>';
  $("endScreen").innerHTML = h;
  if ($("endTocBtn")) $("endTocBtn").onclick = () => openToc();
  if ($("endAppBtn")) $("endAppBtn").onclick = () => go(appSec.start);
  $("endRestartBtn").onclick = () => go(0);
}

function cardLine(label, txt) {
  return txt ? '<div><b>' + escHtml(label) + ':</b> ' + escHtml(txt) + '</div>' : '';
}

function renderSectionContext(secs, curSec) {
  const t = I18N[lang];
  const sc = secs[curSec];
  const g = sc ? findSectionGuide(sc.st) : null;
  const introEl = $("secIntro"), outroEl = $("secOutro"), miniEl = $("secMini");
  if (!sc || !g) {
    introEl.classList.remove("show"); outroEl.classList.remove("show"); miniEl.classList.remove("show");
    return;
  }
  const isFirst = i === sc.start;
  const isLast = i === sc.end - 1;
  const stepInSec = i - sc.start + 1;
  const totalInSec = sc.end - sc.start;
  const rangeStr = t.stepLabel + " " + (sc.start + 1) + "–" + sc.end + " (" + totalInSec + " " + t.countLabel + ")";
  const introBody = cardLine(t.secGoal, L(g, "goal")) + cardLine(t.secWhy, L(g, "why"));

  if ((isFirst || showInlineBrief) && introBody) {
    introEl.innerHTML =
      '<div class="sec-card-hd"><span>&#127919; ' + escHtml(t.secOverview) + ' &middot; ' + escHtml(rangeStr) + '</span>' +
      (!isFirst ? '<button type="button" id="hideBriefBtn">' + escHtml(t.closeBrief) + '</button>' : '') +
      '</div><div class="sec-card-body">' + introBody + '</div>';
    introEl.classList.add("show");
    if ($("hideBriefBtn")) $("hideBriefBtn").onclick = () => { showInlineBrief = false; renderSectionContext(secs, curSec); };
  } else {
    introEl.classList.remove("show");
  }

  if (!isFirst) {
    const shortTxt = L(g, "short");
    miniEl.innerHTML =
      '<span><b>' + escHtml(secTitle(sc.st)) + '</b> &middot; ' + escHtml(t.step + " " + stepInSec + " " + t.ofLabel + " " + totalInSec) + (shortTxt ? ': ' + escHtml(shortTxt) : '') + '</span>' +
      (introBody ? '<button type="button" id="toggleBriefBtn">&#128203; ' + escHtml(showInlineBrief ? t.closeBrief : t.briefBtn) + '</button>' : '');
    miniEl.classList.add("show");
    if ($("toggleBriefBtn")) $("toggleBriefBtn").onclick = () => { showInlineBrief = !showInlineBrief; renderSectionContext(secs, curSec); };
  } else {
    miniEl.classList.remove("show");
  }

  const outroBody = cardLine(t.secBuilt, L(g, "outro")) + cardLine(t.secNext, L(g, "next"));
  if (isLast && outroBody) {
    const nextSec = curSec + 1 < secs.length ? secs[curSec + 1] : null;
    const ng = nextSec ? findSectionGuide(nextSec.st) : null;
    const isEndOfMain = !!(nextSec && ng && ng.isAppendix);
    let btns = '';
    if (isEndOfMain) {
      if (HAS_END) btns += ' <button type="button" class="primary" id="outroEndBtn">' + escHtml(t.openFinale) + ' &rarr;</button>';
      btns += ' <button type="button"' + (HAS_END ? '' : ' class="primary"') + ' id="outroNextBtn">' + escHtml(t.openAppendix) + ' &rarr;</button>';
    } else if (nextSec) {
      btns += ' <button type="button" class="primary" id="outroNextBtn">' + escHtml(t.nextSec) + ' &rarr;</button>';
    } else if (HAS_END) {
      btns += ' <button type="button" class="primary" id="outroEndBtn">' + escHtml(t.openFinale) + ' &rarr;</button>';
    }
    outroEl.innerHTML =
      '<div class="sec-card-hd"><span>&#9989; ' + escHtml(t.secDone) + '</span><div>' + btns + '</div></div>' +
      '<div class="sec-card-body">' + outroBody + '</div>';
    outroEl.classList.add("show");
    if ($("outroNextBtn") && nextSec) $("outroNextBtn").onclick = () => go(nextSec.start);
    if ($("outroEndBtn")) $("outroEndBtn").onclick = () => openEnd();
  } else {
    outroEl.classList.remove("show");
  }
}

function leaveStepView(mode) {
  if (document.body.classList.contains("fs")) toggleFS();
  resetZoom();
  viewMode = mode;
  showInlineBrief = false;
  stopSpeech();
  render();
}
function openToc() { if (HAS_TOC) leaveStepView("toc"); }
function openEnd() { if (HAS_END) leaveStepView("end"); }
function goNext() {
  if (i < STEPS.length - 1) go(i + 1);
  else if (HAS_END) openEnd();
  else go(0);
}
function goPrev() {
  if (i > 0) go(i - 1);
  else if (HAS_TOC) openToc();
}

// HD PNG of the overview or final screen. Returns true when it handled the export.
function exportHdScreen() {
  if (viewMode === "toc") { exportHdToc(); return true; }
  if (viewMode === "end") { exportHdEnd(); return true; }
  return false;
}

function exportHdToc() {
  const t = I18N[lang];
  const pal = hdPal();
  const secs = getSections();
  const W = 2800, P = 56, CW = W - P * 2, COLS = 3, GAP = 24;
  const colW = (CW - GAP * (COLS - 1)) / COLS;
  const mc = document.createElement("canvas"); mc.width = 10; mc.height = 10;
  const mctx = mc.getContext("2d");
  const flow = tocFlow();
  const cards = tocCards(secs).map(cd => Object.assign(cd, {
    goal: cd.goal ? "<b>" + escHtml(t.secGoal) + ":</b> " + escHtml(cd.goal) : "",
    why: cd.why ? "<b>" + escHtml(t.secWhy) + ":</b> " + escHtml(cd.why) : "",
    isFin: false
  }));
  if (HAS_END) cards.push({
    range: t.finaleRange,
    role: L(END_GUIDE, "role"),
    title: L(END_GUIDE, "title") || t.jumpFinale,
    goal: escHtml(L(END_GUIDE, "sub")),
    why: escHtml(L(END_GUIDE, "tocWhy")),
    isApp: false,
    isFin: true
  });

  const cardPad = 24, innerW = colW - cardPad * 2;
  const rowHeights = [];
  for (let r = 0; r < cards.length; r += COLS) {
    let maxH = 0;
    for (let c = 0; c < COLS && r + c < cards.length; c++) {
      const cd = cards[r + c];
      let ch = cardPad + 38;
      ch += layoutRichText(mctx, "<b>" + escHtml(cd.title) + "</b>", 0, 0, innerW, 23, 30, pal, false) + 10;
      if (cd.goal) ch += layoutRichText(mctx, cd.goal, 0, 0, innerW, 19, 27, pal, false) + 8;
      if (cd.why) ch += layoutRichText(mctx, cd.why, 0, 0, innerW, 19, 27, pal, false);
      ch += cardPad;
      if (ch > maxH) maxH = ch;
    }
    rowHeights.push(maxH);
  }

  const heroInnerW = CW - 64;
  const heroTitleH = layoutRichText(mctx, "<b>" + escHtml(tocHeroTitle()) + "</b>", 0, 0, heroInnerW, 36, 46, pal, false);
  const heroSubH = layoutRichText(mctx, escHtml(tocHeroSub()), 0, 0, heroInnerW, 22, 32, pal, false);
  const flowH = flow.length ? 92 + 24 : 0;
  const heroH = 28 + heroTitleH + 8 + heroSubH + 20 + flowH + 10;
  const gridTotalH = rowHeights.reduce((a, b) => a + b, 0) + Math.max(0, rowHeights.length - 1) * GAP;
  const totalH = Math.min(8000, P + heroH + 24 + gridTotalH + P);

  const cvs = document.createElement("canvas");
  cvs.width = W; cvs.height = totalH;
  const ctx = cvs.getContext("2d");
  ctx.fillStyle = pal.bg; ctx.fillRect(0, 0, W, totalH);

  ctx.fillStyle = pal.card; ctx.strokeStyle = pal.line; ctx.lineWidth = 2;
  rr(ctx, P, P, CW, heroH, 20); ctx.fill(); ctx.stroke();
  let hy = P + 28;
  hy += layoutRichText(ctx, "<b>" + escHtml(tocHeroTitle()) + "</b>", P + 32, hy, heroInnerW, 36, 46, pal, true) + 8;
  hy += layoutRichText(ctx, escHtml(tocHeroSub()), P + 32, hy, heroInnerW, 22, 32, pal, true, pal.muted) + 20;

  if (flow.length) {
    const n = flow.length;
    const nodeW = (heroInnerW - (n - 1) * 40) / n;
    ctx.textBaseline = "top";
    flow.forEach((fn, fi) => {
      const nx = P + 32 + fi * (nodeW + 40);
      const last = fi === n - 1;
      ctx.fillStyle = pal.bg; ctx.strokeStyle = last ? pal.accent : pal.line; ctx.lineWidth = last ? 2.5 : 2;
      rr(ctx, nx, hy, nodeW, 92, 14); ctx.fill(); ctx.stroke();
      ctx.save();
      rr(ctx, nx, hy, nodeW, 92, 14); ctx.clip();
      ctx.fillStyle = pal.ink; ctx.font = '700 21px system-ui, sans-serif';
      ctx.fillText(fn[0], nx + 18, hy + 18);
      ctx.fillStyle = pal.muted; ctx.font = '400 18px system-ui, sans-serif';
      ctx.fillText(fn[1], nx + 18, hy + 52);
      ctx.restore();
      if (!last) {
        ctx.fillStyle = pal.accent; ctx.font = '700 30px system-ui, sans-serif';
        ctx.fillText("→", nx + nodeW + 7, hy + 28);
      }
    });
  }

  let curY = P + heroH + 24;
  const dark = document.documentElement.getAttribute("data-theme") === "dark";
  for (let r = 0, ri = 0; r < cards.length; r += COLS, ri++) {
    const rh = rowHeights[ri];
    for (let c = 0; c < COLS && r + c < cards.length; c++) {
      const cd = cards[r + c];
      const cx = P + c * (colW + GAP);
      ctx.fillStyle = cd.isFin ? (dark ? "#162925" : "#eaf6f3") : pal.card;
      ctx.strokeStyle = cd.isFin ? pal.accent : pal.line;
      ctx.lineWidth = cd.isFin ? 2.5 : 2;
      if (cd.isApp) ctx.setLineDash([8, 6]); else ctx.setLineDash([]);
      rr(ctx, cx, curY, colW, rh, 16); ctx.fill(); ctx.stroke();
      ctx.setLineDash([]);

      ctx.font = '700 18px system-ui, sans-serif';
      const rw = ctx.measureText(cd.range).width + 24;
      ctx.fillStyle = pal.bg; ctx.strokeStyle = pal.line; ctx.lineWidth = 1.5;
      rr(ctx, cx + cardPad, curY + cardPad, rw, 30, 15); ctx.fill(); ctx.stroke();
      ctx.fillStyle = pal.accent; ctx.textBaseline = "middle";
      ctx.fillText(cd.range, cx + cardPad + 12, curY + cardPad + 15);

      if (cd.role) {
        ctx.font = '600 17px system-ui, sans-serif';
        const rlw = ctx.measureText(cd.role).width + 22;
        ctx.fillStyle = pal.chip;
        rr(ctx, cx + colW - cardPad - rlw, curY + cardPad, rlw, 30, 15); ctx.fill();
        ctx.fillStyle = pal.muted;
        ctx.fillText(cd.role, cx + colW - cardPad - rlw + 11, curY + cardPad + 15);
      }

      let ty = curY + cardPad + 42;
      ty += layoutRichText(ctx, "<b>" + escHtml(cd.title) + "</b>", cx + cardPad, ty, innerW, 23, 30, pal, true) + 10;
      if (cd.goal) ty += layoutRichText(ctx, cd.goal, cx + cardPad, ty, innerW, 19, 27, pal, true, pal.muted) + 8;
      if (cd.why) layoutRichText(ctx, cd.why, cx + cardPad, ty, innerW, 19, 27, pal, true, pal.muted);
    }
    curY += rh + GAP;
  }
  hdDownload(cvs, hdFileBase() + "-overview-hd.png");
}

function exportHdEnd() {
  const t = I18N[lang];
  const pal = hdPal();
  const built = END_GUIDE.builtItems || [], next = END_GUIDE.nextItems || [];
  const W = 2560, P = 56, CW = W - P * 2, colW = (CW - 32) / 2;
  const mc = document.createElement("canvas"); mc.width = 10; mc.height = 10;
  const mctx = mc.getContext("2d");
  const innerW = colW - 60;
  const title = "🎉 " + (L(END_GUIDE, "title") || t.jumpFinale);
  const sub = L(END_GUIDE, "sub");
  const titleH = layoutRichText(mctx, "<b>" + escHtml(title) + "</b>", 0, 0, CW - 80, 36, 46, pal, false);
  const subH = sub ? layoutRichText(mctx, escHtml(sub), 0, 0, CW - 80, 24, 34, pal, false) : 0;
  let leftH = 90, rightH = 90;
  built.forEach(it => { leftH += layoutRichText(mctx, "• " + itemL(it), 0, 0, innerW, 23, 33, pal, false) + 14; });
  next.forEach(it => { rightH += layoutRichText(mctx, "• " + itemL(it), 0, 0, innerW, 23, 33, pal, false) + 14; });
  const boxH = Math.max(leftH, rightH) + 30;
  const headH = 36 + titleH + 10 + subH + 30;
  const H = P + headH + boxH + 70 + P;
  const cvs = document.createElement("canvas"); cvs.width = W; cvs.height = H;
  const ctx = cvs.getContext("2d");
  ctx.fillStyle = pal.bg; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = pal.card; ctx.strokeStyle = pal.line; ctx.lineWidth = 2;
  rr(ctx, P, P, CW, H - P * 2, 22); ctx.fill(); ctx.stroke();

  let y = P + 36;
  y += layoutRichText(ctx, "<b>" + escHtml(title) + "</b>", P + 40, y, CW - 80, 36, 46, pal, true) + 10;
  if (sub) y += layoutRichText(ctx, escHtml(sub), P + 40, y, CW - 80, 24, 34, pal, true, pal.muted);
  const y0 = P + headH;

  const drawBox = (x, items, head, bar) => {
    ctx.fillStyle = pal.bg; ctx.strokeStyle = pal.line; ctx.lineWidth = 2;
    rr(ctx, x, y0, colW - 20, boxH, 16); ctx.fill(); ctx.stroke();
    ctx.fillStyle = bar; ctx.fillRect(x, y0 + 12, 7, boxH - 24);
    ctx.fillStyle = pal.ink; ctx.font = '700 26px system-ui, sans-serif'; ctx.textBaseline = "top";
    ctx.fillText(head, x + 28, y0 + 26);
    let cy = y0 + 76;
    items.forEach(it => { cy += layoutRichText(ctx, "• " + itemL(it), x + 28, cy, innerW, 23, 33, pal, true, pal.muted) + 14; });
  };
  if (built.length) drawBox(P + 40, built, "✅ " + (L(END_GUIDE, "builtTitle") || t.secBuilt), pal.success);
  if (next.length) drawBox(P + 40 + (built.length ? colW : 0), next, "🚀 " + (L(END_GUIDE, "nextTitle") || t.secNext), pal.accent);

  ctx.fillStyle = pal.muted; ctx.font = '600 20px system-ui, sans-serif'; ctx.textBaseline = "top";
  ctx.fillText(t.title, P + 40, H - P - 46);
  hdDownload(cvs, hdFileBase() + "-summary-hd.png");
}
`;
