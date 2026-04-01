/* ============================================================
   VISUALIZER — Rendering engine for all compiler phases
   Token tables, Canvas parse trees, IR display, Stack animation
   ============================================================ */
'use strict';

const VIS_COLORS = {
  ForStmt:  '#00d4ff',
  Assign:   '#ff9800',
  Cond:     '#b388ff',
  BinOp:    '#00e676',
  Id:       '#ff6b9d',
  Num:      '#ffc107',
  Block:    '#607d8b',
  BreakStmt: '#ff5252',
  ContinueStmt: '#4caf50'
};

/* ============================================================
   PHASE 1 — Token Visualization
   ============================================================ */
function renderTokens(tokens, source, container) {
  const validTokens = tokens.filter(t => t.type !== 'EOF');
  const cats = {};
  const types = new Set();
  validTokens.forEach(t => { cats[t.category] = (cats[t.category]||0)+1; types.add(t.type); });

  let statsHtml = `<div class="lex-stats" style="display:flex;gap:16px;margin-bottom:14px;padding:12px;background:rgba(255,255,255,0.02);border-radius:4px;border:1px solid rgba(255,255,255,0.05);align-items:center;flex-wrap:wrap">
    <div style="color:var(--cyan);font-size:0.85rem"><strong>${validTokens.length}</strong> Total Tokens</div>
    <div style="color:var(--purple);font-size:0.85rem"><strong>${types.size}</strong> Unique Types</div>
    <div style="flex:1"></div>`;
  for(const [c, count] of Object.entries(cats)) {
    statsHtml += `<div class="token-badge ${c}" style="margin-left:8px">${c}: ${count}</div>`;
  }
  statsHtml += `</div>`;

  // 1) Highlighted source
  let hlHtml = '<div class="source-highlight">';
  let lastEnd = 0;
  for (const t of tokens) {
    if (t.type === 'EOF') break;
    if (t.pos > lastEnd) hlHtml += escHtml(source.substring(lastEnd, t.pos));
    hlHtml += `<span class="tok-${t.category}">${escHtml(t.value)}</span>`;
    lastEnd = t.pos + t.value.length;
  }
  hlHtml += '</div>';

  // 2) Token table
  let tblHtml = `<div style="max-height:320px;overflow-y:auto">
    <table class="token-table"><thead><tr>
      <th>#</th><th>Token</th><th>Type</th><th>Category</th><th>Location</th>
    </tr></thead><tbody>`;
  tokens.forEach((t, i) => {
    if (t.type === 'EOF') return;
    const delay = Math.min(i * 10, 400);
    tblHtml += `<tr style="animation-delay:${delay}ms">
      <td style="color:var(--text-muted)">${i + 1}</td>
      <td><code>${escHtml(t.value)}</code></td>
      <td><span class="token-badge ${t.category}">${t.type}</span></td>
      <td style="color:var(--text-secondary)">${t.category}</td>
      <td style="color:var(--text-muted);font-size:0.75rem">Line <strong style="color:var(--text-primary)">${t.line}</strong>, Col <strong style="color:var(--text-primary)">${t.col}</strong></td>
    </tr>`;
  });
  tblHtml += '</tbody></table></div>';

  container.innerHTML = statsHtml + hlHtml + tblHtml;
}

/* ============================================================
   PHASE 2 — AST / Parse Tree (Canvas)
   ============================================================ */
const NODE_W = 100, NODE_H = 36, LEVEL_H = 70, GAP_X = 14;

function astToTree(n) {
  if (!n) return null;
  const nd = { label: '', sub: '', children: [], color: VIS_COLORS[n.type] || '#888', w: 0, x: 0, y: 0 };

  switch (n.type) {
    case 'ForStmt':
      nd.label = 'ForStmt';
      nd.children = [astToTree(n.init), astToTree(n.cond), astToTree(n.update), astToTree(n.body)].filter(Boolean);
      break;
    case 'Assign':
      nd.label = 'Assign';
      nd.sub = n.variable?.name || '';
      nd.children = [astToTree(n.variable), astToTree(n.expr)].filter(Boolean);
      break;
    case 'Cond':
      nd.label = `Cond (${n.op})`;
      nd.children = [astToTree(n.left), astToTree(n.right)].filter(Boolean);
      break;
    case 'BinOp':
      nd.label = `BinOp (${n.op})`;
      nd.children = [astToTree(n.left), astToTree(n.right)].filter(Boolean);
      break;
    case 'Id':
      nd.label = n.name;
      nd.sub = 'identifier';
      break;
    case 'Num':
      nd.label = String(n.value);
      nd.sub = 'literal';
      break;
    case 'BreakStmt':
      nd.label = 'Break';
      nd.sub = 'control flow';
      break;
    case 'ContinueStmt':
      nd.label = 'Continue';
      nd.sub = 'control flow';
      break;
    case 'Block':
      nd.label = 'Block';
      nd.children = (n.stmts || []).map(s => astToTree(s)).filter(Boolean);
      if (nd.children.length === 0) { nd.sub = '(empty)'; }
      break;
  }
  return nd;
}

function calcWidth(nd) {
  if (!nd) return 0;
  if (nd.children.length === 0) {
    nd.w = NODE_W + GAP_X;
    return nd.w;
  }
  let total = 0;
  nd.children.forEach(c => { total += calcWidth(c); });
  nd.w = Math.max(total, NODE_W + GAP_X);
  return nd.w;
}

function positionTree(nd, x, y) {
  if (!nd) return;
  nd.y = y;
  if (nd.children.length === 0) {
    nd.x = x + nd.w / 2;
    return;
  }
  let cx = x;
  nd.children.forEach(c => {
    positionTree(c, cx, y + LEVEL_H);
    cx += c.w;
  });
  // Center parent above children
  const first = nd.children[0], last = nd.children[nd.children.length - 1];
  nd.x = (first.x + last.x) / 2;
}

function getTreeDepth(nd) {
  if (!nd || nd.children.length === 0) return 1;
  return 1 + Math.max(...nd.children.map(getTreeDepth));
}

function renderParseTree(ast, container) {
  const tree = astToTree(ast);
  if (!tree) { container.innerHTML = '<p style="color:var(--red)">No parse tree generated</p>'; return; }

  calcWidth(tree);
  const depth = getTreeDepth(tree);
  const canvasW = Math.max(tree.w + 40, 400);
  const canvasH = depth * LEVEL_H + 60;

  positionTree(tree, 20, 30);

  container.innerHTML = `<div class="tree-container"><canvas id="treeCanvas" width="${canvasW}" height="${canvasH}"></canvas></div>`;
  const canvas = document.getElementById('treeCanvas');
  const ctx = canvas.getContext('2d');

  // Background
  ctx.fillStyle = '#06080f';
  ctx.fillRect(0, 0, canvasW, canvasH);

  drawTreeEdges(ctx, tree);
  drawTreeNodes(ctx, tree);
}

function drawTreeEdges(ctx, nd) {
  if (!nd) return;
  nd.children.forEach(c => {
    ctx.beginPath();
    ctx.moveTo(nd.x, nd.y + NODE_H / 2);
    const midY = (nd.y + NODE_H / 2 + c.y - NODE_H / 2) / 2;
    ctx.bezierCurveTo(nd.x, midY, c.x, midY, c.x, c.y - NODE_H / 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    drawTreeEdges(ctx, c);
  });
}

function drawTreeNodes(ctx, nd) {
  if (!nd) return;
  const x = nd.x, y = nd.y, w = NODE_W, h = NODE_H;
  const color = nd.color;

  // Glow
  ctx.shadowColor = color;
  ctx.shadowBlur = 12;

  // Rounded rect
  const r = 8;
  ctx.beginPath();
  ctx.roundRect(x - w/2, y - h/2, w, h, r);
  const grad = ctx.createLinearGradient(x - w/2, y - h/2, x + w/2, y + h/2);
  grad.addColorStop(0, color + '44');
  grad.addColorStop(1, color + '22');
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.strokeStyle = color + '88';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.shadowBlur = 0;

  // Label
  ctx.fillStyle = '#fff';
  ctx.font = '600 11px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  if (nd.sub) {
    ctx.fillText(nd.label, x, y - 5);
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.font = '10px "JetBrains Mono", monospace';
    ctx.fillText(nd.sub, x, y + 8);
  } else {
    ctx.fillText(nd.label, x, y);
  }

  nd.children.forEach(c => drawTreeNodes(ctx, c));
}

/* ============================================================
   PHASE 3 — Semantic Analysis Display
   ============================================================ */
function renderSemantic(symTable, warnings, errors, ast, container) {
  let html = '';

  // Symbol table
  html += `<table class="symbol-table"><thead><tr>
    <th>Variable</th><th>Type</th><th>Scope</th><th>Initialized</th><th>Used</th>
  </tr></thead><tbody>`;
  for (const [name, info] of Object.entries(symTable)) {
    html += `<tr>
      <td style="color:var(--purple);font-weight:600">${name}</td>
      <td>${info.type}</td>
      <td>${info.scope}</td>
      <td class="${info.init?'sym-yes':'sym-no'}">${info.init?'✓ Yes':'✗ No'}</td>
      <td class="${info.used?'sym-yes':'sym-no'}">${info.used?'✓ Yes':'✗ No'}</td>
    </tr>`;
  }
  html += '</tbody></table>';

  // Annotated AST text view
  html += '<div style="margin-top:14px"><strong style="color:var(--text-secondary);font-size:0.75rem;text-transform:uppercase">Annotated AST</strong></div>';
  html += '<div class="annotated-tree-text">';
  html += renderAnnotatedAST(ast, 0);
  html += '</div>';

  // Warnings
  if (warnings.length > 0) {
    html += '<div class="warning-display" style="margin-top:14px">';
    warnings.forEach(w => {
      html += `<div class="warning-item"><span class="error-icon">⚠️</span> ${escHtml(w)}</div>`;
    });
    html += '</div>';
  }

  // Errors
  if (errors.length > 0) {
    html += '<div class="error-display" style="margin-top:14px">';
    errors.forEach(e => {
      html += `<div class="error-item"><span class="error-icon">❌</span> ${escHtml(e.message || e)}</div>`;
    });
    html += '</div>';
  }

  container.innerHTML = html;
}

function renderAnnotatedAST(n, depth) {
  if (!n) return '';
  const indent = '  '.repeat(depth);
  let s = '';
  const dtype = n.dtype ? `<span class="ann-type">: ${n.dtype}</span>` : '';

  switch (n.type) {
    case 'ForStmt':
      s += `${indent}<span style="color:var(--cyan)">ForStatement</span>${dtype}\n`;
      s += `${indent}  ├─ init:\n${renderAnnotatedAST(n.init, depth + 2)}`;
      s += `${indent}  ├─ cond:\n${renderAnnotatedAST(n.cond, depth + 2)}`;
      s += `${indent}  ├─ update:\n${renderAnnotatedAST(n.update, depth + 2)}`;
      s += `${indent}  └─ body:\n${renderAnnotatedAST(n.body, depth + 2)}`;
      break;
    case 'Assign':
      s += `${indent}<span style="color:var(--orange)">Assignment</span>${dtype}\n`;
      s += `${indent}  ├─ var: <span style="color:var(--purple)">${n.variable?.name}</span>\n`;
      s += `${indent}  └─ expr:\n${renderAnnotatedAST(n.expr, depth + 2)}`;
      break;
    case 'Cond':
      s += `${indent}<span style="color:var(--purple)">Condition (${escHtml(n.op)})</span>${dtype}\n`;
      s += `${indent}  ├─ left:\n${renderAnnotatedAST(n.left, depth + 2)}`;
      s += `${indent}  └─ right:\n${renderAnnotatedAST(n.right, depth + 2)}`;
      break;
    case 'BinOp':
      s += `${indent}<span style="color:var(--green)">BinaryOp (${escHtml(n.op)})</span>${dtype}\n`;
      s += `${indent}  ├─ left:\n${renderAnnotatedAST(n.left, depth + 2)}`;
      s += `${indent}  └─ right:\n${renderAnnotatedAST(n.right, depth + 2)}`;
      break;
    case 'Id':
      s += `${indent}<span style="color:var(--pink)">Identifier: ${n.name}</span>${dtype}\n`;
      break;
    case 'Num':
      s += `${indent}<span style="color:var(--amber)">Number: ${n.value}</span>${dtype}\n`;
      break;
    case 'BreakStmt':
      s += `${indent}<span style="color:var(--red)">BreakStatement</span>\n`;
      break;
    case 'ContinueStmt':
      s += `${indent}<span style="color:var(--green)">ContinueStatement</span>\n`;
      break;
    case 'Block':
      s += `${indent}<span style="color:#607d8b">Block [${(n.stmts||[]).length} stmt(s)]</span>\n`;
      (n.stmts || []).forEach((st, i) => {
        const sym = i < (n.stmts.length - 1) ? '├─' : '└─';
        s += `${indent}  ${sym}\n${renderAnnotatedAST(st, depth + 2)}`;
      });
      break;
  }
  return s;
}

/* ============================================================
   PHASE 4 — IR / Three-Address Code Display
   ============================================================ */
function renderIR(ir, container) {
  // Helper to map tN to (Index) for Triples
  const tMap = {};
  ir.forEach((inst, i) => {
    if (inst.dest && inst.dest.startsWith('t')) tMap[inst.dest] = `(${i})`;
  });
  const tResolved = (arg) => tMap[arg] || arg;

  // 1. Three-address code (Text representation)
  let tacHtml = '<div><strong style="color:var(--text-secondary);font-size:0.75rem;text-transform:uppercase">Three-Address Code</strong>';
  tacHtml += '<div class="ir-code" style="margin-top:8px">';
  ir.forEach((inst, i) => {
    const text = irToString(inst);
    const highlighted = highlightIR(text, inst);
    tacHtml += `<div class="ir-line"><span class="ir-line-num">${i}</span><span class="ir-line-text">${highlighted}</span></div>`;
  });
  tacHtml += '</div></div>';

  // 2. Quadruples
  let quadHtml = `<div><strong style="color:var(--text-secondary);font-size:0.75rem;text-transform:uppercase">Quadruples</strong>`;
  quadHtml += `<table class="quad-table" style="margin-top:8px"><thead><tr><th>#</th><th>Op</th><th>Arg1</th><th>Arg2</th><th>Result</th></tr></thead><tbody>`;
  ir.forEach((inst, i) => {
    const q = irToQuad(inst);
    quadHtml += `<tr><td style="color:var(--text-muted)">${i}</td>
      <td style="color:var(--cyan);font-weight:600">${escHtml(q[0])}</td>
      <td style="color:var(--purple)">${escHtml(q[1])}</td>
      <td style="color:var(--purple)">${escHtml(q[2])}</td>
      <td style="color:var(--orange)">${escHtml(q[3])}</td></tr>`;
  });
  quadHtml += '</tbody></table></div>';

  // 3. Triples
  let tripHtml = `<div><strong style="color:var(--text-secondary);font-size:0.75rem;text-transform:uppercase">Triples</strong>`;
  tripHtml += `<table class="quad-table" style="margin-top:8px"><thead><tr><th>#</th><th>Op</th><th>Arg1</th><th>Arg2</th></tr></thead><tbody>`;
  ir.forEach((inst, i) => {
    let t = ['?', '—', '—'];
    switch (inst.type) {
      case 'assign': t = ['=', tResolved(inst.dest), tResolved(inst.src)]; break;
      case 'binary': t = [inst.op, tResolved(inst.arg1), tResolved(inst.arg2)]; break;
      case 'label': t = ['label', inst.name, '—']; break;
      case 'if_goto': t = ['if_' + inst.op, tResolved(inst.left), tResolved(inst.right) + ' goto ' + inst.label]; break;
      case 'goto': t = ['goto', inst.label, '—']; break;
    }
    // Don't render pure 'assign' mapping a temp to a value in triples if we already track 't' internally, but for simplicity we render them all.
    tripHtml += `<tr><td style="color:var(--text-muted)">(${i})</td>
      <td style="color:var(--green);font-weight:600">${escHtml(t[0])}</td>
      <td style="color:var(--pink)">${escHtml(t[1])}</td>
      <td style="color:var(--pink)">${escHtml(t[2])}</td></tr>`;
  });
  tripHtml += '</tbody></table></div>';

  // 4. Indirect Triples (Pointers and References)
  let indTripHtml = `<div><strong style="color:var(--text-secondary);font-size:0.75rem;text-transform:uppercase">Indirect Triples</strong>`;
  indTripHtml += `<table class="quad-table" style="margin-top:8px"><thead><tr><th>Mem Addr</th><th>Reference Ptr</th></tr></thead><tbody>`;
  ir.forEach((inst, i) => {
    const memIdx = (100 + i * 4).toString(16).toUpperCase();
    indTripHtml += `<tr>
      <td style="color:var(--text-muted);font-family:monospace">0x${memIdx}</td>
      <td style="color:var(--cyan);font-weight:600">➔ &nbsp;(${i})</td>
    </tr>`;
  });
  indTripHtml += '</tbody></table></div>';

  container.innerHTML = `
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:24px;">
      ${tacHtml}
      ${quadHtml}
      ${tripHtml}
      ${indTripHtml}
    </div>
  `;
}

function highlightIR(text, inst) {
  switch (inst.type) {
    case 'label':
      return `<span class="ir-label">${escHtml(text)}</span>`;
    case 'goto':
      return `<span class="ir-keyword">goto</span> <span class="ir-label">${inst.label}</span>`;
    case 'if_goto':
      return `<span class="ir-keyword">if</span> <span class="ir-var">${inst.left}</span> <span class="ir-op">${escHtml(inst.op)}</span> <span class="ir-var">${inst.right}</span> <span class="ir-keyword">goto</span> <span class="ir-label">${inst.label}</span>`;
    case 'assign':
      return `<span class="ir-var">${inst.dest}</span> <span class="ir-op">=</span> <span class="ir-var">${inst.src}</span>`;
    case 'binary':
      return `<span class="ir-var">${inst.dest}</span> <span class="ir-op">=</span> <span class="ir-var">${inst.arg1}</span> <span class="ir-op">${escHtml(inst.op)}</span> <span class="ir-var">${inst.arg2}</span>`;
    default:
      return escHtml(text);
  }
}

/* ============================================================
   PHASE 5 — Optimization Diff Display
   ============================================================ */
function renderOptimization(original, optimized, applied, container) {
  let html = '';

  if (applied.length === 0) {
    html += '<div class="opt-summary"><strong>No optimizations applicable</strong> — code is already optimal.</div>';
    container.innerHTML = html;
    return;
  }

  // Side-by-side diff
  html += '<div class="opt-container">';

  // Before
  html += '<div class="opt-panel"><div class="opt-panel-title before">Before (Original IR)</div><div class="opt-panel-body">';
  original.forEach((inst, i) => {
    const text = irToString(inst);
    // Check if this line was changed
    const wasChanged = applied.some(a => a.line === i);
    html += `<div class="${wasChanged ? 'opt-line-removed' : ''}">${i}: ${escHtml(text)}</div>`;
  });
  html += '</div></div>';

  // After
  html += '<div class="opt-panel"><div class="opt-panel-title after">After (Optimized IR)</div><div class="opt-panel-body">';
  optimized.forEach((inst, i) => {
    const text = irToString(inst);
    const optInfo = applied.find(a => a.line === i);
    html += `<div class="${optInfo ? 'opt-line-changed' : ''}">${i}: ${escHtml(text)}`;
    if (optInfo) html += `<span class="opt-annotation"> ← ${escHtml(optInfo.type)}</span>`;
    html += '</div>';
  });
  html += '</div></div></div>';

  // Summary
  html += '<div class="opt-summary"><strong>Optimizations Applied:</strong><br>';
  applied.forEach(a => {
    html += `• <strong>${escHtml(a.type)}</strong>: ${escHtml(a.detail)}<br>`;
  });
  html += '</div>';

  container.innerHTML = html;
}

/* ============================================================
   PHASE 6 — Stack Instructions Display
   ============================================================ */
function renderStackCode(code, container) {
  let html = '<div class="stack-instr-list" id="simInstrList">';
  code.forEach((c, i) => {
    html += `<div class="stack-instr-line" id="instr-${i}">
      <span class="stack-instr-addr">${String(i).padStart(3, '0')}</span>
      <span class="stack-instr-op">${c.op}</span>
      <span class="stack-instr-arg">${c.arg !== undefined && c.op !== 'ADD' && c.op !== 'SUB' && c.op !== 'MUL' && c.op !== 'DIV' && c.op !== 'HALT' && !c.op.startsWith('CMP') ? c.arg : ''}</span>
      <span class="stack-instr-comment">; ${escHtml(c.comment || '')}</span>
    </div>`;
  });
  html += '</div>';
  container.innerHTML = html;
}

/* ============================================================
   SIMULATOR — Stack Machine Visual Controller
   ============================================================ */


/* ============================================================
   ERROR DISPLAY
   ============================================================ */
function renderErrors(errors, container) {
  let html = '<div class="error-display">';
  errors.forEach(e => {
    const loc = e.line ? `Ln ${e.line}, Col ${e.col}: ` : '';
    html += `<div class="error-item"><span class="error-icon">❌</span>${loc}${escHtml(e.message || String(e))}</div>`;
  });
  html += '</div>';
  container.innerHTML = html;
}

/* ============================================================
   UTILITIES
   ============================================================ */
function escHtml(s) {
  const d = document.createElement('div');
  d.textContent = String(s);
  return d.innerHTML;
}
