/* ============================================================
   STACK-MACHINE FOR-LOOP COMPILER — Core Engine
   Lexer → Parser → Semantic → IR → Optimizer → CodeGen → VM
   ============================================================ */
'use strict';

// ── Token Types ──
const TT = Object.freeze({
  FOR:'FOR', BREAK:'BREAK', CONTINUE:'CONTINUE', IDENT:'IDENT', NUM:'NUM',
  PLUS:'+', MINUS:'-', STAR:'*', SLASH:'/',
  ASSIGN:'=', LT:'<', GT:'>', LE:'<=', GE:'>=', EQ:'==', NE:'!=',
  INC:'++', DEC:'--',
  LP:'(', RP:')', LB:'{', RB:'}', SEMI:';',
  EOF:'EOF'
});

const TokenCat = {
  [TT.FOR]:'keyword', [TT.BREAK]:'keyword', [TT.CONTINUE]:'keyword',
  [TT.IDENT]:'identifier', [TT.NUM]:'literal',
  [TT.PLUS]:'operator',[TT.MINUS]:'operator',[TT.STAR]:'operator',[TT.SLASH]:'operator',
  [TT.ASSIGN]:'operator',[TT.INC]:'operator',[TT.DEC]:'operator',
  [TT.LT]:'comparator',[TT.GT]:'comparator',[TT.LE]:'comparator',
  [TT.GE]:'comparator',[TT.EQ]:'comparator',[TT.NE]:'comparator',
  [TT.LP]:'delimiter',[TT.RP]:'delimiter',[TT.LB]:'delimiter',
  [TT.RB]:'delimiter',[TT.SEMI]:'delimiter',[TT.EOF]:'special'
};

class Token {
  constructor(type, value, pos, line, col) {
    this.type = type;
    this.value = value;
    this.pos = pos;
    this.line = line;
    this.col = col;
    this.category = TokenCat[type] || 'unknown';
  }
}

/* ============================================================
   PHASE 1 — LEXER
   ============================================================ */
class Lexer {
  constructor(src) {
    this.src = src; this.i = 0; this.line = 1; this.col = 1;
    this.tokens = []; this.errors = [];
  }

  peek() { return this.i < this.src.length ? this.src[this.i] : null; }

  advance() {
    const ch = this.src[this.i++];
    if (ch === '\n') { this.line++; this.col = 1; } else { this.col++; }
    return ch;
  }

  skipWS() {
    while (this.i < this.src.length && /\s/.test(this.src[this.i])) this.advance();
  }

  readNum() {
    const s = this.i, c = this.col;
    let v = '';
    while (this.i < this.src.length && /[0-9]/.test(this.src[this.i])) v += this.advance();
    return new Token(TT.NUM, v, s, this.line, c);
  }

  readId() {
    const s = this.i, c = this.col;
    let v = '';
    while (this.i < this.src.length && /[a-zA-Z0-9_]/.test(this.src[this.i])) v += this.advance();
    let type = TT.IDENT;
    if (v === 'for') type = TT.FOR;
    if (v === 'break') type = TT.BREAK;
    if (v === 'continue') type = TT.CONTINUE;
    return new Token(type, v, s, this.line, c);
  }

  match2(c1, c2, tok2, tok1) {
    const s = this.i, l = this.line, c = this.col;
    this.advance();
    if (this.i < this.src.length && this.src[this.i] === c2) {
      this.advance();
      return new Token(tok2, c1 + c2, s, l, c);
    }
    return new Token(tok1, c1, s, l, c);
  }

  tokenize() {
    while (this.i < this.src.length) {
      this.skipWS();
      if (this.i >= this.src.length) break;
      const ch = this.src[this.i], s = this.i, l = this.line, c = this.col;

      if (/[0-9]/.test(ch)) { this.tokens.push(this.readNum()); continue; }
      if (/[a-zA-Z_]/.test(ch)) { this.tokens.push(this.readId()); continue; }

      // Two-char ops
      if (ch === '+') { this.tokens.push(this.match2('+', '+', TT.INC, TT.PLUS)); continue; }
      if (ch === '-') { this.tokens.push(this.match2('-', '-', TT.DEC, TT.MINUS)); continue; }
      if (ch === '<') { this.tokens.push(this.match2('<', '=', TT.LE, TT.LT)); continue; }
      if (ch === '>') { this.tokens.push(this.match2('>', '=', TT.GE, TT.GT)); continue; }
      if (ch === '=' && this.i+1 < this.src.length && this.src[this.i+1] === '=') {
        this.advance(); this.advance();
        this.tokens.push(new Token(TT.EQ, '==', s, l, c)); continue;
      }
      if (ch === '!' && this.i+1 < this.src.length && this.src[this.i+1] === '=') {
        this.advance(); this.advance();
        this.tokens.push(new Token(TT.NE, '!=', s, l, c)); continue;
      }

      const singles = { '=':TT.ASSIGN, '(':TT.LP, ')':TT.RP, '{':TT.LB, '}':TT.RB, ';':TT.SEMI, '*':TT.STAR, '/':TT.SLASH };
      if (singles[ch]) {
        this.advance();
        this.tokens.push(new Token(singles[ch], ch, s, l, c));
      } else {
        this.errors.push({ message: `Unexpected character '${ch}'`, pos: s, line: l, col: c });
        this.advance();
      }
    }
    this.tokens.push(new Token(TT.EOF, 'EOF', this.i, this.line, this.col));
    return { tokens: this.tokens, errors: this.errors };
  }
}

/* ============================================================
   AST NODE
   ============================================================ */
let _nodeId = 0;
function resetNodeId() { _nodeId = 0; }
function makeNode(type, props) { return { type, id: _nodeId++, ...props }; }

/* ============================================================
   PHASE 2 — PARSER (Recursive Descent)
   ============================================================ */
class Parser {
  constructor(tokens) {
    this.tokens = tokens;
    this.pos = 0;
    this.errors = [];
  }

  cur() { return this.tokens[this.pos] || this.tokens[this.tokens.length - 1]; }
  adv() { const t = this.cur(); if (this.pos < this.tokens.length - 1) this.pos++; return t; }

  expect(type) {
    if (this.cur().type === type) return this.adv();
    const t = this.cur();
    this.errors.push({ message: `Expected ${type} but got '${t.value}'`, line: t.line, col: t.col });
    return null;
  }

  parse() {
    resetNodeId();
    const ast = this.parseFor();
    return { ast, errors: this.errors };
  }

  parseFor() {
    this.expect(TT.FOR);
    this.expect(TT.LP);
    const init = this.parseInit();
    this.expect(TT.SEMI);
    const cond = this.parseCond();
    this.expect(TT.SEMI);
    const update = this.parseUpdate();
    this.expect(TT.RP);
    const body = this.parseBlock();
    return makeNode('ForStmt', { init, cond, update, body });
  }

  parseInit() {
    const id = this.expect(TT.IDENT);
    this.expect(TT.ASSIGN);
    const expr = this.parseExpr();
    return makeNode('Assign', {
      variable: makeNode('Id', { name: id ? id.value : '?' }),
      expr
    });
  }

  parseCond() {
    const left = this.parseExpr();
    const ops = [TT.LT, TT.GT, TT.LE, TT.GE, TT.EQ, TT.NE];
    if (ops.includes(this.cur().type)) {
      const op = this.adv();
      const right = this.parseExpr();
      return makeNode('Cond', { op: op.value, left, right });
    }
    this.errors.push({ message: `Expected comparison operator, got '${this.cur().value}'`, line: this.cur().line, col: this.cur().col });
    return makeNode('Cond', { op: '?', left, right: left });
  }

  parseUpdate() {
    const id = this.expect(TT.IDENT);
    const name = id ? id.value : '?';
    if (this.cur().type === TT.INC) {
      this.adv();
      return makeNode('Assign', {
        variable: makeNode('Id', { name }),
        expr: makeNode('BinOp', { op: '+', left: makeNode('Id', { name }), right: makeNode('Num', { value: 1 }) })
      });
    }
    if (this.cur().type === TT.DEC) {
      this.adv();
      return makeNode('Assign', {
        variable: makeNode('Id', { name }),
        expr: makeNode('BinOp', { op: '-', left: makeNode('Id', { name }), right: makeNode('Num', { value: 1 }) })
      });
    }
    this.expect(TT.ASSIGN);
    const expr = this.parseExpr();
    return makeNode('Assign', { variable: makeNode('Id', { name }), expr });
  }

  parseBlock() {
    const stmts = [];
    if (this.cur().type === TT.LB) {
      this.adv();
      while (this.cur().type !== TT.RB && this.cur().type !== TT.EOF) stmts.push(this.parseStmt());
      this.expect(TT.RB);
    }
    return makeNode('Block', { stmts });
  }

  parseStmt() {
    if (this.cur().type === TT.FOR) return this.parseFor();
    if (this.cur().type === TT.BREAK) { this.adv(); this.expect(TT.SEMI); return makeNode('BreakStmt', {}); }
    if (this.cur().type === TT.CONTINUE) { this.adv(); this.expect(TT.SEMI); return makeNode('ContinueStmt', {}); }
    
    const id = this.expect(TT.IDENT);
    this.expect(TT.ASSIGN);
    const expr = this.parseExpr();
    this.expect(TT.SEMI);
    return makeNode('Assign', { variable: makeNode('Id', { name: id ? id.value : '?' }), expr });
  }

  parseExpr() {
    let left = this.parseTerm();
    while (this.cur().type === TT.PLUS || this.cur().type === TT.MINUS) {
      const op = this.adv();
      left = makeNode('BinOp', { op: op.value, left, right: this.parseTerm() });
    }
    return left;
  }

  parseTerm() {
    let left = this.parseFactor();
    while (this.cur().type === TT.STAR || this.cur().type === TT.SLASH) {
      const op = this.adv();
      left = makeNode('BinOp', { op: op.value, left, right: this.parseFactor() });
    }
    return left;
  }

  parseFactor() {
    const t = this.cur();
    if (t.type === TT.NUM) { this.adv(); return makeNode('Num', { value: parseInt(t.value, 10) }); }
    if (t.type === TT.IDENT) { this.adv(); return makeNode('Id', { name: t.value }); }
    if (t.type === TT.LP) {
      this.adv();
      const e = this.parseExpr();
      this.expect(TT.RP);
      return e;
    }
    this.errors.push({ message: `Unexpected '${t.value}' in expression`, line: t.line, col: t.col });
    this.adv();
    return makeNode('Num', { value: 0 });
  }
}

/* ============================================================
   PHASE 3 — SEMANTIC ANALYZER
   ============================================================ */
class SemanticAnalyzer {
  constructor(ast) {
    this.ast = ast;
    this.symTable = {};
    this.errors = [];
    this.warnings = [];
    this.loopDepth = 0;
  }

  analyze() {
    this.visit(this.ast);
    this.checkTermination();
    return { symTable: this.symTable, errors: this.errors, warnings: this.warnings };
  }

  decl(name, extra = {}) {
    if (!this.symTable[name])
      this.symTable[name] = { type: 'int', scope: 'local', init: false, used: false, ...extra };
  }

  visit(n) {
    if (!n) return;
    switch (n.type) {
      case 'ForStmt':
        this.visit(n.init); this.visit(n.cond); this.visit(n.update);
        this.loopDepth++;
        this.visit(n.body);
        this.loopDepth--;
        break;
      case 'BreakStmt':
      case 'ContinueStmt':
        if (this.loopDepth === 0) {
          this.errors.push({ message: `${n.type === 'BreakStmt' ? 'break' : 'continue'} statement not within a loop` });
        }
        break;
      case 'Assign':
        this.visit(n.expr);
        this.decl(n.variable.name, { init: true });
        this.symTable[n.variable.name].init = true;
        n.variable.dtype = 'int'; n.dtype = 'int';
        break;
      case 'Cond':
        this.visit(n.left); this.visit(n.right);
        n.dtype = 'bool';
        break;
      case 'BinOp':
        this.visit(n.left); this.visit(n.right);
        n.dtype = 'int';
        break;
      case 'Id':
        this.decl(n.name);
        this.symTable[n.name].used = true;
        n.dtype = 'int';
        break;
      case 'Num':
        n.dtype = 'int';
        break;
      case 'Block':
        (n.stmts || []).forEach(s => this.visit(s));
        break;
    }
  }

  checkTermination() {
    const a = this.ast;
    if (a.type !== 'ForStmt') return;
    const iv = a.init?.variable?.name;
    const op = a.cond?.op;
    const upExpr = a.update?.expr;
    if (!iv || !op || !upExpr) return;

    // Check condition variable matches
    const cv = a.cond?.left?.name;
    if (cv && cv !== iv) {
      this.warnings.push(`Loop var '${iv}' differs from condition var '${cv}'`);
    }

    // Detect direction mismatch
    if (upExpr.type === 'BinOp' && upExpr.left?.name === iv) {
      const uOp = upExpr.op;
      if ((op === '<' || op === '<=') && uOp === '-')
        this.warnings.push(`Potential infinite loop: '${iv}' decrements but condition checks '${op}'`);
      if ((op === '>' || op === '>=') && uOp === '+')
        this.warnings.push(`Potential infinite loop: '${iv}' increments but condition checks '${op}'`);
    }
  }
}

/* ============================================================
   PHASE 4 — INTERMEDIATE CODE GENERATOR (Three-Address Code)
   ============================================================ */
class IRGenerator {
  constructor(ast) {
    this.ast = ast; this.ir = []; this.tc = 0; this.lc = 0;
    this.loopStack = [];
  }
  temp() { return 't' + (++this.tc); }
  label() { return 'L' + (++this.lc); }

  generate() {
    this.ir = []; this.tc = 0; this.lc = 0;
    this.genStmt(this.ast);
    return this.ir;
  }

  emit(obj) { obj.idx = this.ir.length; this.ir.push(obj); }

  genStmt(n) {
    if (!n) return;
    if (n.type === 'Assign') this.genAssign(n);
    if (n.type === 'ForStmt') this.genFor(n);
    if (n.type === 'BreakStmt') this.emit({ type: 'goto', label: this.loopStack[this.loopStack.length - 1].end });
    if (n.type === 'ContinueStmt') this.emit({ type: 'goto', label: this.loopStack[this.loopStack.length - 1].update });
  }

  genFor(n) {
    this.genAssign(n.init);
    const lStart = this.label(), lUpdate = this.label(), lEnd = this.label();
    this.emit({ type: 'label', name: lStart });
    this.genCondJump(n.cond, lEnd);
    
    this.loopStack.push({ start: lStart, update: lUpdate, end: lEnd });
    if (n.body?.stmts) n.body.stmts.forEach(s => this.genStmt(s));
    this.loopStack.pop();

    this.emit({ type: 'label', name: lUpdate });
    this.genAssign(n.update);
    this.emit({ type: 'goto', label: lStart });
    this.emit({ type: 'label', name: lEnd });
  }

  negOp(op) {
    return { '<':'>=', '>':'<=', '<=':'>', '>=':'<', '==':'!=', '!=':'==' }[op] || op;
  }

  genCondJump(c, lbl) {
    const l = this.genExpr(c.left), r = this.genExpr(c.right);
    this.emit({ type: 'if_goto', left: l, op: this.negOp(c.op), right: r, label: lbl });
  }

  genAssign(n) {
    if (!n || n.type !== 'Assign') return;
    const v = this.genExpr(n.expr);
    this.emit({ type: 'assign', src: v, dest: n.variable.name });
  }

  genExpr(n) {
    if (!n) return '?';
    if (n.type === 'Num') return String(n.value);
    if (n.type === 'Id') return n.name;
    if (n.type === 'BinOp') {
      const l = this.genExpr(n.left), r = this.genExpr(n.right), t = this.temp();
      this.emit({ type: 'binary', op: n.op, arg1: l, arg2: r, dest: t });
      return t;
    }
    return '?';
  }
}

/* ============================================================
   IR Instruction → String helpers
   ============================================================ */
function irToString(inst) {
  switch (inst.type) {
    case 'assign': return `${inst.dest} = ${inst.src}`;
    case 'binary': return `${inst.dest} = ${inst.arg1} ${inst.op} ${inst.arg2}`;
    case 'label': return `${inst.name}:`;
    case 'if_goto': return `if ${inst.left} ${inst.op} ${inst.right} goto ${inst.label}`;
    case 'goto': return `goto ${inst.label}`;
    default: return '?';
  }
}

function irToQuad(inst) {
  switch (inst.type) {
    case 'assign': return [':=', inst.src, '—', inst.dest];
    case 'binary': return [inst.op, inst.arg1, inst.arg2, inst.dest];
    case 'label': return ['label', inst.name, '—', '—'];
    case 'if_goto': return ['if_' + inst.op, inst.left, inst.right, inst.label];
    case 'goto': return ['goto', inst.label, '—', '—'];
    default: return ['?','?','?','?'];
  }
}

/* ============================================================
   PHASE 5 — OPTIMIZER
   ============================================================ */
class Optimizer {
  constructor(ir) {
    this.original = ir.map(i => ({...i}));
    this.ir = ir.map(i => ({...i}));
    this.applied = [];
  }

  optimize() {
    this.constantFolding();
    this.strengthReduction();
    this.copyPropagation();
    this.deadCodeElim();
    return { optimized: this.ir, original: this.original, applied: this.applied };
  }

  isNum(s) { return /^-?\d+$/.test(s); }

  constantFolding() {
    for (let i = 0; i < this.ir.length; i++) {
      const inst = this.ir[i];
      if (inst.type === 'binary' && this.isNum(inst.arg1) && this.isNum(inst.arg2)) {
        const a = parseInt(inst.arg1), b = parseInt(inst.arg2);
        let val;
        switch (inst.op) {
          case '+': val = a + b; break;
          case '-': val = a - b; break;
          case '*': val = a * b; break;
          case '/': val = b !== 0 ? Math.floor(a / b) : 0; break;
          default: continue;
        }
        const old = irToString(inst);
        this.ir[i] = { type: 'assign', src: String(val), dest: inst.dest, idx: inst.idx };
        this.applied.push({ type: 'Constant Folding', line: i, detail: `${old} → ${inst.dest} = ${val}` });
      }
    }
  }

  strengthReduction() {
    for (let i = 0; i < this.ir.length; i++) {
      const inst = this.ir[i];
      if (inst.type !== 'binary' || inst.op !== '*') continue;
      // x * 2 or 2 * x → x + x
      if (inst.arg2 === '2') {
        const old = irToString(inst);
        inst.op = '+'; inst.arg2 = inst.arg1;
        this.applied.push({ type: 'Strength Reduction', line: i, detail: `${old} → ${irToString(inst)}` });
      } else if (inst.arg1 === '2') {
        const old = irToString(inst);
        inst.op = '+'; inst.arg1 = inst.arg2;
        this.applied.push({ type: 'Strength Reduction', line: i, detail: `${old} → ${irToString(inst)}` });
      }
    }
  }

  copyPropagation() {
    // Simple: if assign dest=src where src is a constant, replace dest in subsequent uses
    const copies = {};
    for (let i = 0; i < this.ir.length; i++) {
      const inst = this.ir[i];
      if (inst.type === 'assign' && this.isNum(inst.src)) {
        copies[inst.dest] = inst.src;
      }
      if (inst.type === 'binary') {
        if (copies[inst.arg1] && inst.arg1.startsWith('t')) {
          const old = irToString(inst);
          inst.arg1 = copies[inst.arg1];
          this.applied.push({ type: 'Copy Propagation', line: i, detail: `${old} → ${irToString(inst)}` });
        }
        if (copies[inst.arg2] && inst.arg2.startsWith('t')) {
          const old = irToString(inst);
          inst.arg2 = copies[inst.arg2];
          this.applied.push({ type: 'Copy Propagation', line: i, detail: `${old} → ${irToString(inst)}` });
        }
      }
      // Reset if dest is reassigned
      if ((inst.type === 'assign' || inst.type === 'binary') && copies[inst.dest] && !this.isNum(inst.src)) {
        delete copies[inst.dest];
      }
    }
  }

  deadCodeElim() {
    // Find used temps
    const used = new Set();
    for (const inst of this.ir) {
      if (inst.type === 'binary') { used.add(inst.arg1); used.add(inst.arg2); }
      if (inst.type === 'assign') used.add(inst.src);
      if (inst.type === 'if_goto') { used.add(inst.left); used.add(inst.right); }
    }
    const before = this.ir.length;
    this.ir = this.ir.filter(inst => {
      if (inst.type === 'assign' && inst.dest.startsWith('t') && !used.has(inst.dest)) return false;
      return true;
    });
    if (this.ir.length < before) {
      this.applied.push({ type: 'Dead Code Elimination', line: -1, detail: `Removed ${before - this.ir.length} unused instruction(s)` });
    }
  }
}

/* ============================================================
   PHASE 6 — STACK-BASED CODE GENERATOR
   ============================================================ */
class CodeGenerator {
  constructor(ir) { this.ir = ir; this.code = []; }

  isNum(s) { return /^-?\d+$/.test(s); }

  pushOrLoad(v, comment) {
    if (this.isNum(v)) {
      this.code.push({ op: 'PUSH', arg: parseInt(v), comment: comment || `push ${v}` });
    } else {
      this.code.push({ op: 'LOAD', arg: v, comment: comment || `push ${v}` });
    }
  }

  cmpOp(op) {
    return { '<':'CMP_LT', '>':'CMP_GT', '<=':'CMP_LE', '>=':'CMP_GE', '==':'CMP_EQ', '!=':'CMP_NE' }[op] || 'CMP_EQ';
  }

  generate() {
    this.code = [];
    for (const inst of this.ir) {
      switch (inst.type) {
        case 'assign':
          this.pushOrLoad(inst.src, `value ${inst.src}`);
          this.code.push({ op: 'STORE', arg: inst.dest, comment: `${inst.dest} = ${inst.src}` });
          break;
        case 'binary':
          this.pushOrLoad(inst.arg1, `left operand ${inst.arg1}`);
          this.pushOrLoad(inst.arg2, `right operand ${inst.arg2}`);
          const ops = {'+':'ADD','-':'SUB','*':'MUL','/':'DIV'};
          this.code.push({ op: ops[inst.op] || 'ADD', comment: `${inst.arg1} ${inst.op} ${inst.arg2}` });
          this.code.push({ op: 'STORE', arg: inst.dest, comment: `store result → ${inst.dest}` });
          break;
        case 'label':
          this.code.push({ op: 'LABEL', arg: inst.name, comment: `label ${inst.name}` });
          break;
        case 'if_goto':
          this.pushOrLoad(inst.left, `left: ${inst.left}`);
          this.pushOrLoad(inst.right, `right: ${inst.right}`);
          this.code.push({ op: this.cmpOp(inst.op), comment: `compare ${inst.op}` });
          this.code.push({ op: 'JMP_TRUE', arg: inst.label, comment: `if true → ${inst.label}` });
          break;
        case 'goto':
          this.code.push({ op: 'JMP', arg: inst.label, comment: `jump to ${inst.label}` });
          break;
      }
    }
    this.code.push({ op: 'HALT', comment: 'end program' });
    // Add addresses
    this.code.forEach((c, i) => c.addr = i);
    return this.code;
  }
}

/* ============================================================
   STACK MACHINE SIMULATOR
   ============================================================ */


/* ============================================================
   TEST CASES
   ============================================================ */
const TEST_CASES = [
  { id: 1, code: 'for(i=0; i<10; i=i+1) { }', desc: 'Basic empty loop', cat: 'ok' },
  { id: 2, code: 'for(i=0; i<10; i=i+1) { x = i * 2; }', desc: 'Loop with computation', cat: 'ok' },
  { id: 3, code: 'for(i=10; i>0; i=i-1) { x = i + 5; }', desc: 'Decrementing loop', cat: 'ok' },
  { id: 4, code: 'for(i=0; i<100; i=i+2) { x = i * 3 + 1; }', desc: 'Step-by-2, complex expr', cat: 'ok' },
  { id: 5, code: 'for(i=1; i<=5; i++) { x = i * i; }', desc: 'Increment operator', cat: 'ok' },
  { id: 6, code: 'for(i=0; i<10; i=i+1) { x = 2 * 3 + i; }', desc: 'Constant folding test', cat: 'ok' },
  { id: 7, code: 'for(i=0 i<10; i=i+1) { }', desc: 'Missing semicolon', cat: 'error' },
  { id: 8, code: 'for(i=0; i<10; i=i+1) { x = ; }', desc: 'Incomplete expression', cat: 'error' },
  { id: 9, code: 'for(; i<10; i=i+1) { }', desc: 'Missing initialization', cat: 'error' },
  { id: 10, code: 'for(i=0; i<10; i=i-1) { }', desc: 'Potential infinite loop', cat: 'warn' },
  { id: 11, code: 'for(i=0; i<3; i++) { for(j=0; j<2; j++) { x = i + j; } }', desc: 'Nested For Loops', cat: 'ok' },
  { id: 12, code: 'for(i=0; i<5; i++) { x = i; continue; y = i; break; }', desc: 'Break and Continue', cat: 'ok' },
  { id: 13, code: 'for(i=0; i<3; i++) { for(j=0; j<5; j++) { break; } continue; }', desc: 'Nested with Control Flow', cat: 'ok' },
  { id: 14, code: 'for(i=0 i<10) { for(j=0; j<5; j++) { break } }', desc: 'Multiple Syntax Errors', cat: 'error' },
  { id: 15, code: 'for(i=0; i<5; i++) { break continue; }', desc: 'Missing semicolons control flow', cat: 'error' },
];

if (typeof module !== 'undefined' && typeof module.exports !== 'undefined') {
  module.exports = {
    TT,
    Token,
    Lexer,
    Parser,
    SemanticAnalyzer,
    IRGenerator,
    Optimizer,
    CodeGenerator,
    TEST_CASES
  };
}
