const {
  Lexer,
  Parser,
  SemanticAnalyzer,
  IRGenerator,
  Optimizer,
  CodeGenerator,
  TEST_CASES
} = require('./js/engine/engine');

describe('Mini Compiler Engine Tests', () => {

  describe('Lexer', () => {
    test('Tokenizes basic empty loop correctly', () => {
      const src = 'for(i=0; i<10; i=i+1) { }';
      const lexer = new Lexer(src);
      const { tokens, errors } = lexer.tokenize();

      expect(errors).toHaveLength(0);
      expect(tokens.length).toBeGreaterThan(5);
      expect(tokens[0].type).toBe('FOR');
    });

    test('Collects lexical errors for unexpected characters', () => {
      const src = 'for(i=0; i<10; i=i#1) { }';
      const lexer = new Lexer(src);
      const { errors } = lexer.tokenize();

      expect(errors.length).toBeGreaterThan(0);
      expect(errors[0].message).toContain("Unexpected character '#'");
    });
  });

  describe('Parser', () => {
    test('Parses correct AST structure for a valid loop', () => {
      const src = 'for(i=0; i<5; i=i+1) { x = i * 2; }';
      const lexer = new Lexer(src);
      const { tokens } = lexer.tokenize();
      const parser = new Parser(tokens);
      const { ast, errors } = parser.parse();

      expect(errors).toHaveLength(0);
      expect(ast).toBeDefined();
      expect(ast.type).toBe('ForStmt');
      expect(ast.init.type).toBe('Assign');
      expect(ast.cond.type).toBe('Cond');
    });

    test('Identifies parser syntax errors for malformed loop', () => {
      const src = 'for(i=0 i<5; i=i+1) { }'; // missing semicolon
      const lexer = new Lexer(src);
      const { tokens } = lexer.tokenize();
      const parser = new Parser(tokens);
      parser.parse();

      expect(parser.errors.length).toBeGreaterThan(0);
    });
  });

  describe('Semantic Analyzer', () => {
    test('Performs static semantic check successfully on valid loop', () => {
      const src = 'for(i=0; i<5; i=i+1) { x = i * 2; }';
      const lexer = new Lexer(src);
      const { tokens } = lexer.tokenize();
      const parser = new Parser(tokens);
      const { ast } = parser.parse();
      const sem = new SemanticAnalyzer(ast);
      const result = sem.analyze();

      expect(result.errors).toHaveLength(0);
    });

    test('Generates warning for potential infinite loop (decrement with < condition)', () => {
      const src = 'for(i=0; i<10; i=i-1) { }';
      const lexer = new Lexer(src);
      const { tokens } = lexer.tokenize();
      const parser = new Parser(tokens);
      const { ast } = parser.parse();
      const sem = new SemanticAnalyzer(ast);
      const result = sem.analyze();

      expect(result.warnings.length).toBeGreaterThan(0);
      expect(result.warnings.some(w => w.toLowerCase().includes('infinite'))).toBe(true);
    });
  });

  describe('Optimizer', () => {
    test('Performs constant folding on 2 * 3 to produce 6', () => {
      const src = 'for(i=0; i<10; i=i+1) { x = 2 * 3 + i; }';
      const lexer = new Lexer(src);
      const { tokens } = lexer.tokenize();
      const parser = new Parser(tokens);
      const { ast } = parser.parse();

      const irGen = new IRGenerator(ast);
      const ir = irGen.generate();

      const opt = new Optimizer(ir);
      const { optimized, applied } = opt.optimize();

      // Constant folding should have reduced 2 * 3 → 6
      const foldedEntry = applied.find(a => a.type === 'Constant Folding');
      expect(foldedEntry).toBeDefined();
      expect(foldedEntry.detail).toContain('6');
    });

    test('Generates valid stack code from optimized IR', () => {
      const src = 'for(i=0; i<5; i=i+1) { x = i + 1; }';
      const lexer = new Lexer(src);
      const { tokens } = lexer.tokenize();
      const parser = new Parser(tokens);
      const { ast } = parser.parse();

      const ir = new IRGenerator(ast).generate();
      const { optimized } = new Optimizer(ir).optimize();
      const code = new CodeGenerator(optimized).generate();

      expect(Array.isArray(code)).toBe(true);
      expect(code.length).toBeGreaterThan(0);
      expect(code[code.length - 1].op).toBe('HALT');
    });
  });

  describe('TEST_CASES', () => {
    test('All test cases have required fields', () => {
      expect(TEST_CASES.length).toBeGreaterThan(0);
      TEST_CASES.forEach(tc => {
        expect(tc).toHaveProperty('id');
        expect(tc).toHaveProperty('code');
        expect(tc).toHaveProperty('desc');
        expect(tc).toHaveProperty('cat');
      });
    });

    test('Error test cases actually produce parse errors', () => {
      const errorCases = TEST_CASES.filter(tc => tc.cat === 'error');
      errorCases.forEach(tc => {
        const lexer = new Lexer(tc.code);
        const { tokens } = lexer.tokenize();
        const parser = new Parser(tokens);
        parser.parse();
        const hasErrors = parser.errors.length > 0;
        // Error cases must produce lexer or parser errors
        expect(hasErrors).toBe(true);
      });
    });
  });
});
