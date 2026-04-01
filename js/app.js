/* ============================================================
   MINI COMPILER — Core Engine
   Lexer → Parser → Semantic → IR → Optimizer → CodeGen
   ============================================================ */
'use strict';



document.addEventListener('DOMContentLoaded', () => {
  const editor = document.getElementById('codeEditor');
  const compileBtn = document.getElementById('compileBtn');
  const contentArea = document.getElementById('contentArea');

  const clearBtn = document.getElementById('clearBtn');

  // Load test cases
  const tcContainer = document.getElementById('testCases');
  TEST_CASES.forEach(tc => {
    const btn = document.createElement('button');
    btn.className = `test-case-btn ${tc.cat === 'error' ? 'error-case' : tc.cat === 'warn' ? 'warn-case' : ''}`;
    btn.innerHTML = `<span class="tc-num">${tc.cat === 'error' ? '✗' : tc.cat === 'warn' ? '⚠' : '✓'}</span>${tc.desc}`;
    btn.addEventListener('click', () => {
      editor.value = tc.code;
      localStorage.setItem('mini_compiler_code', tc.code);
      document.querySelectorAll('.test-case-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
    });
    tcContainer.appendChild(btn);
  });

  // Load persistence
  const savedCode = localStorage.getItem('mini_compiler_code');
  if (savedCode) {
    editor.value = savedCode;
  } else {
    editor.value = TEST_CASES[1].code;
    tcContainer.children[1].classList.add('active');
  }

  // Compile
  compileBtn.addEventListener('click', () => {
    localStorage.setItem('mini_compiler_code', editor.value);
    runCompiler(editor.value);
  });

  // Clear
  clearBtn.addEventListener('click', () => {
    editor.value = '';
    localStorage.removeItem('mini_compiler_code');
    editor.focus();
  });
});

function runCompiler(source) {


  const contentArea = document.getElementById('contentArea');
  contentArea.innerHTML = '';

  const progress = document.getElementById('progressFill');
  progress.style.width = '0%';

  const phases = [];
  let hasError = false;

  // Helper to add phase with animation delay
  function addPhase(num, title, subtitle, status, renderFn) {
    const card = document.createElement('div');
    card.className = `phase-card collapsed ${status === 'error' ? 'error-card' : status === 'warn' ? 'warn-card' : ''}`;
    card.innerHTML = `
      <div class="phase-header" onclick="this.parentElement.classList.toggle('collapsed')">
        <div class="phase-number phase-${num}">${num}</div>
        <div class="phase-title">${title}<small>${subtitle}</small></div>
        <span class="phase-status ${status}">${status === 'done' ? '✓ Done' : status === 'error' ? '✗ Error' : status === 'warn' ? '⚠ Warning' : '● Done'}</span>
        <span class="phase-toggle">▼</span>
      </div>
      <div class="phase-content-wrapper">
        <div class="phase-content">
          <div class="phase-inner" id="phase${num}Content"></div>
        </div>
      </div>`;
    contentArea.appendChild(card);
    setTimeout(() => card.classList.add('visible'), num * 120);
    phases.push(card);
    const container = card.querySelector(`#phase${num}Content`);
    renderFn(container);
    progress.style.width = `${(num / 6) * 100}%`;
  }

  // ── PHASE 1: Lexical Analysis ──
  const lexer = new Lexer(source);
  const lexResult = lexer.tokenize();

  if (lexResult.errors.length > 0) {
    addPhase(1, 'Lexical Analysis', 'Tokenization', 'error', (el) => {
      renderTokens(lexResult.tokens, source, el);
      const errDiv = document.createElement('div');
      errDiv.style.marginTop = '14px';
      renderErrors(lexResult.errors, errDiv);
      el.appendChild(errDiv);
    });
    hasError = true;
  } else {
    addPhase(1, 'Lexical Analysis', `${lexResult.tokens.length - 1} tokens`, 'done', (el) => {
      renderTokens(lexResult.tokens, source, el);
    });
  }

  // ── PHASE 2: Syntax Analysis ──
  const parser = new Parser(lexResult.tokens);
  const parseResult = parser.parse();

  if (parseResult.errors.length > 0) {
    addPhase(2, 'Syntax Analysis', 'Parse Errors', 'error', (el) => {
      renderErrors(parseResult.errors, el);
      // Still try to render partial tree if we have one
      if (parseResult.ast) {
        const treeDiv = document.createElement('div');
        treeDiv.style.marginTop = '14px';
        renderParseTree(parseResult.ast, treeDiv);
        el.appendChild(treeDiv);
      }
    });
    if (parseResult.errors.length > 2) hasError = true; // Allow partial recovery
  } else {
    addPhase(2, 'Syntax Analysis', 'Parse Tree Generated', 'done', (el) => {
      renderParseTree(parseResult.ast, el);
    });
  }

  // ── PHASE 3: Semantic Analysis ──
  const semantic = new SemanticAnalyzer(parseResult.ast);
  const semResult = semantic.analyze();

  const semStatus = semResult.errors.length > 0 ? 'error' : semResult.warnings.length > 0 ? 'warn' : 'done';
  const semSubtitle = `${Object.keys(semResult.symTable).length} variables`;

  addPhase(3, 'Semantic Analysis', semSubtitle, semStatus, (el) => {
    renderSemantic(semResult.symTable, semResult.warnings, semResult.errors, parseResult.ast, el);
  });

  if (semResult.errors.length > 0) hasError = true;

  // ── PHASE 4: Intermediate Code Generation ──
  const irGen = new IRGenerator(parseResult.ast);
  const ir = irGen.generate();

  addPhase(4, 'Intermediate Code Generation', `${ir.length} instructions`, 'done', (el) => {
    renderIR(ir, el);
  });

  // ── PHASE 5: Code Optimization ──
  const optimizer = new Optimizer(ir);
  const optResult = optimizer.optimize();

  const optSubtitle = optResult.applied.length > 0 ? `${optResult.applied.length} optimization(s)` : 'No optimizations needed';
  addPhase(5, 'Code Optimization', optSubtitle, optResult.applied.length > 0 ? 'done' : 'done', (el) => {
    renderOptimization(optResult.original, optResult.optimized, optResult.applied, el);
  });

  // ── PHASE 6: Stack-Based Code Generation ──
  const codeGen = new CodeGenerator(optResult.optimized);
  const stackCode = codeGen.generate();

  addPhase(6, 'Stack-Based Code Generation', `${stackCode.length} instructions`, 'done', (el) => {
    renderStackCode(stackCode, el);
  });
}


