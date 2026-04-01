# Mini Compiler — Visual Compilation Pipeline

> A production-grade educational tool for demystifying the internals of a stack-machine compiler through an interactive, multi-phase visual pipeline.

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![Technology: Vanilla JS](https://img.shields.io/badge/Tech-Vanilla_JS-f7df1e.svg)](https://developer.mozilla.org/en-US/docs/Web/JavaScript)
[![Architecture: 6-Phase](https://img.shields.io/badge/Architecture-6--Phase-blue.svg)](#architecture--how-it-works)

---

## 📑 Table of Contents
- [Overview](#overview)
- [Key Features](#features)
- [Demo](#demo)
- [Architecture & How It Works](#architecture--how-it-works)
- [Tech Stack](#tech-stack)
- [Getting Started](#getting-started)
- [Usage](#usage)
- [Project Structure](#project-structure)
- [Roadmap](#roadmap)
- [Contributing](#contributing)
- [License](#license)
- [Acknowledgements](#acknowledgements)

---

## 🧐 Overview

### What is it?
**Mini Compiler** is a high-fidelity visualizer designed to expose the "black box" of compilation. It specifically targets C-style `for` loops, transforming high-level source code into optimized stack-machine instructions through a rigorous, animated 6-phase pipeline.

### Why does it exist?
Compiler construction is often seen as a daunting, abstract topic. **Mini Compiler** bridges the gap between theory and implementation by providing a tangible, real-time representation of how code is tokenized, parsed, analyzed, and optimized.

### Target Audience
- **Computer Science Students** learning the principles of ATCD (Automata Theory & Compiler Design).
- **Educators** looking for a visual aid to explain compilation phases.
- **Curious Developers** interested in how high-level logic becomes machine-executable instructions.

---

## ✨ Features

### 🛠 The 6-Phase Pipeline
1.  **Lexical Analysis**: Instant tokenization with categorization (Keywords, Identifiers, Operators, etc.) and error reporting.
2.  **Syntax Analysis**: Dynamic Parse Tree generation using a recursive-descent parser, rendered on an interactive canvas.
3.  **Semantic Analysis**: symbol table management, scope verification, and intelligent warnings (e.g., potential infinite loop detection).
4.  **Intermediate Code Generation (IR)**: Multi-representation output supporting Three-Address Code, Quadruples, Triples, and Indirect Triples.
5.  **Code Optimization**: Advanced multi-pass optimizer implementing Constant Folding, Strength Reduction, Copy Propagation, and Dead Code Elimination.
6.  **Stack-Based Code Generation**: Final translation into a robust instruction set compatible with stack-based virtual machines.

### 🍱 Premium UI/UX
- **Interactive Code Editor**: Syntax-highlighting environment with immediate feedback.
- **Pre-loaded Test Cases**: 15+ curated test cases covering everything from basic loops to complex nested structures and error handling.
- **Glassmorphic Design**: A state-of-the-art dark theme with vibrant color-coded phases and smooth micro-animations.
- **Real-time Progress Tracking**: A visual telemetry bar monitoring the pipeline as it executes.

---

## 📸 Demo

![Mini Compiler Interface](C:\Users\Ram\.gemini\antigravity\brain\970a6f0f-6620-4eed-81a3-0a1462092446/mini_compiler_final_verification_1775050176957.png)

---

## 🏗 Architecture & How It Works

The system follows a standard **Frontend-to-Backend** compiler architecture, implemented entirely in client-side JavaScript.

### Data Flow
1.  **Source Input**: The `Lexer` consumes the source string and produces a Stream of `Tokens`.
2.  **Structuring**: The `Parser` consumes tokens and builds a standard **Abstract Syntax Tree (AST)**.
3.  **Verification**: The `SemanticAnalyzer` traverses the AST to populate the **Symbol Table** and verify logic.
4.  **Abstraction**: The `IRGenerator` translates the AST into a linear **Three-Address Code**.
5.  **Refinement**: The `Optimizer` runs multiple passes over the IR to reduce computational overhead.
6.  **Synthesis**: The `CodeGenerator` maps optimized IR to the final **Stack Instruction Set**.

---

## 💻 Tech Stack

| Category | Technology |
| :--- | :--- |
| **Logic** | JavaScript (ES6+) |
| **Styling** | Vanilla CSS3 (Custom Design System) |
| **Structure** | HTML5 (Semantic) |
| **Visualization** | HTML5 Canvas API |
| **Typography** | Inter, JetBrains Mono (via Google Fonts) |

---

## 🚀 Getting Started

### Prerequisites
- Any modern web browser (Chrome, Firefox, Edge, Safari).
- (Optional) A local HTTP server for optimal performance.

### Installation
1.  Clone the repository:
    ```bash
    git clone https://github.com/your-username/mini-compiler.git
    ```
2.  Navigate to the project directory:
    ```bash
    cd mini-compiler
    ```

### Running Locally
You can open `index.html` directly in your browser, or use a simple server:

**Using Python:**
```bash
python -m http.server 8000
```

**Using Node.js:**
```bash
npx serve .
```

---

## 📖 Usage

1.  **Input**: Enter a C-style for loop in the source editor.
    - *Example*: `for(i=0; i<10; i++) { x = i * 2; }`
2.  **Evaluate**: Click the **▶ Compile & Visualize** button.
3.  **Explore**: Scroll through the expanded cards to inspect the output of each compilation phase.
4.  **Analyze**: Hover over tokens or inspect the optimized diff to see exactly how the code changed.

---

## 📁 Project Structure

```text
/
├── index.html        # Main application entry point & semantic structure
├── styles.css        # Design system, layout, and glassmorphic effects
├── compiler.js       # Core engine: Lexer, Parser, IR, Optimizer
├── visualizer.js     # Rendering logic: Trees, Tables, and IR displays
├── app.js            # Controller: Wiring UI events to the compiler
└── README.md         # Comprehensive documentation
```

---

## 🛣 Roadmap

- [ ] **Multi-Statement Support**: Support for full blocks of code beyond single for-loops.
- [ ] **Custom VM Integration**: An integrated stack-machine simulator for real-time execution.
- [ ] **Export Options**: Export generated IR and Stack Code as JSON or Text files.
- [ ] **Graph Visualization**: Use D3.js or similar for even more advanced control-flow graphs.

---

## 🤝 Contributing

Contributions are what make the open-source community such an amazing place to learn, inspire, and create. 

1.  **Fork** the Project.
2.  **Create** your Feature Branch (`git checkout -b feature/AmazingFeature`).
3.  **Commit** your Changes (`git commit -m 'Add some AmazingFeature'`).
4.  **Push** to the Branch (`git checkout -b feature/AmazingFeature`).
5.  **Open** a Pull Request.

---

## ⚖️ License

Distributed under the MIT License. See `LICENSE` for more information.

---

## 👏 Acknowledgements

- **Inspiration**: Classic compiler texts by Aho, Lam, Sethi, and Ullman (The Dragon Book).
- **Design Inspiration**: Modern developer-centric IDEs and high-performance dashboards.
- **Assets**: Icons from [Google Fonts](https://fonts.google.com/icons).
