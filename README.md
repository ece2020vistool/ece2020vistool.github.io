<p align="center">
  <a href="https://ece2020vistool.github.io"><img src="assets/banner.svg" alt="ECE 2020 Vis-Tool: interactive visualizations from logic gates to a RISC-V processor" width="100%"></a>
</p>

<p align="center">
  <a href="https://ece2020vistool.github.io"><img alt="Open the live site" src="https://img.shields.io/badge/open%20the%20live%20site-ece2020vistool.github.io-B3A369?style=for-the-badge&labelColor=003057"></a>
</p>

<p align="center">
  <img alt="Course: Georgia Tech ECE 2020" src="https://img.shields.io/badge/course-GT%20ECE%202020-003057?style=flat-square">
  <img alt="Textbook: Harris and Harris, RISC-V Edition" src="https://img.shields.io/badge/textbook-Harris%20%26%20Harris%2C%20RISC--V%20Ed.-B3A369?style=flat-square">
  <img alt="Built with React and Vite" src="https://img.shields.io/badge/built%20with-React%20%2B%20Vite-1d63c6?style=flat-square">
  <a href="https://github.com/ece2020vistool/ece2020vistool.github.io/actions/workflows/deploy.yml"><img alt="Tests and deploy" src="https://github.com/ece2020vistool/ece2020vistool.github.io/actions/workflows/deploy.yml/badge.svg"></a>
  <img alt="Works on phones and laptops" src="https://img.shields.io/badge/works%20on-phones%20%2B%20laptops-08867a?style=flat-square">
</p>

---

Digital design is about things that **change**: a carry rippling across an adder, a state register ticking on each clock edge, data moving through a processor one stage at a time. Textbook figures and lecture slides have to freeze those moments. **ECE 2020 Vis-Tool** puts them back in motion, so you can click, predict and step through the core ideas of Georgia Tech's ECE 2020 at your own pace.

It follows the course schedule, from Boolean algebra in week 1 to the single-cycle processor in weeks 13–14, and ends with a practice mode that checks your answers.

| | Tool | Weeks | Core idea you can *see* |
|:-:|---|:-:|---|
| <img src="https://img.shields.io/badge/-%20-2f7fd6?style=flat-square" alt=""> | [**K-Map**](#-k-map--boolean-logic-weeks-14) | 1–4 | Why adjacent 1s merge, and which variables drop out |
| <img src="https://img.shields.io/badge/-%20-c42a59?style=flat-square" alt=""> | [**Number Systems**](#-number-systems-weeks-56) | 5–6 | One bit pattern, three meanings, and where overflow comes from |
| <img src="https://img.shields.io/badge/-%20-B3A369?style=flat-square" alt=""> | [**FSM**](#-finite-state-machines-weeks-811) | 8–11 | How a state diagram becomes flip-flops, logic equations and a timing diagram |
| <img src="https://img.shields.io/badge/-%20-cf600c?style=flat-square" alt=""> | [**Datapath**](#-single-cycle-risc-v-datapath-weeks-1214) | 12–14 | Which wires, units and control signals each RISC-V instruction uses |
| <img src="https://img.shields.io/badge/-%20-1fa36b?style=flat-square" alt=""> | [**Practice**](#-practice-all-weeks) | all | Fresh questions on every topic, checked instantly, each linked to the tool that explains it |

<p align="center"><img src="assets/home.jpg" alt="The Vis-Tool home page with a card for each of the four tools" width="88%"></p>

---

## 🟦 K-Map · Boolean logic (weeks 1–4)

<img src="assets/kmap.jpg" alt="A 4-variable K-map with two coloured groups and the minimal expression F = B'D' + BD" width="100%">

- Build a 2-, 3- or 4-variable function by clicking cells (**0 → 1 → X**) or typing Σm and don't-care lists.
- The map draws the minimal sum-of-products groups in colour, including groups that **wrap around the edges**.
- Step through the groups one at a time. Each step explains which minterms it covers, which variables change (and so drop out), which don't cares it borrows, and whether it is an **essential prime implicant**.

> [!TIP]
> **Try this:** enter Σm(0, 2, 8, 10). Before pressing *Next group*, decide whether the four corners can form one group. Then check what the tool says drops out.

## 🟥 Number Systems (weeks 5–6)

<img src="assets/numbers.jpg" alt="Adding 100 + 60 in 8 bits, column 5 of a ripple-carry adder highlighted" width="100%">

- Toggle bits and read the same pattern as **unsigned**, **two's complement** or **sign/magnitude**, with each place weight shown (the MSB weight turns negative in two's complement).
- Add **fraction bits** to see fixed-point values, and **negate by invert + 1**, including the most-negative edge case.
- Switch to the **ripple-carry adder**: A + B or A − B (B inverted, carry-in 1), one full adder per step, ending with the unsigned carry/borrow check and the signed overflow rule *V = c<sub>in,MSB</sub> ⊕ c<sub>out</sub>*.

> [!TIP]
> **Try this:** in 8 bits, add 100 + 60. The unsigned answer is correct, but the two's-complement answer is −96. Watch the last two carries to see why.

## 🟨 Finite State Machines (weeks 8–11)

<img src="assets/fsm.jpg" alt="The traffic-light controller in state S2, with its state diagram, hardware block diagram and tables" width="100%">

- Four machines: a **Moore** and a **Mealy** "101" sequence detector, the textbook **traffic-light controller**, and a **divide-by-3 counter**.
- Every rising clock edge updates five linked views at once: the **state diagram** (the next transition is dashed), the **hardware** (next-state logic → state register → output logic), the **transition and output tables**, the **minimized next-state equations**, and a scrolling **timing diagram**.
- Type an input sequence and press *Play*, or clock it by hand and undo.

> [!TIP]
> **Try this:** run the same input sequence through the Moore and Mealy detectors and compare their timing diagrams. Which output rises first, and why?

## 🟧 Single-cycle RISC-V datapath (weeks 12–14)

<img src="assets/datapath.jpg" alt="The single-cycle datapath executing lw x6, 0(x7), with active wires coloured by stage" width="100%">

<p>
  <img alt="Fetch" src="https://img.shields.io/badge/Fetch-1d63c6?style=flat-square">
  <img alt="Decode" src="https://img.shields.io/badge/Decode-7140c0?style=flat-square">
  <img alt="Execute" src="https://img.shields.io/badge/Execute-cf600c?style=flat-square">
  <img alt="Memory" src="https://img.shields.io/badge/Memory-08867a?style=flat-square">
  <img alt="Write back" src="https://img.shields.io/badge/Write%20back-c42a59?style=flat-square">
</p>

- Two views of the same processor. **Lecture slides** (the default) follows the Week 13–14 drawing, with its signals `alu_ctrl` `alu_src` `reg_write` `wr_src` `st_en` `mem_rw` `mem_en` `pc_src`. **Textbook** shows the Harris & Harris Section 7.3 version with its main and ALU decoder tables.
- Step any instruction through **Fetch → Decode → Execute → Memory → Write back**. Wires light up in the colour of the stage that uses them, with the values they carry.
- See the **bit fields** of the encoding, the **RTL** with real numbers filled in, and every **control signal** with its meaning.
- **Program mode** assembles your own code and runs it cycle by cycle beside the registers and data memory. It supports `lw` `sw`, `add` `sub` `and` `or` `xor` `slt` `sll` `srl` `sra` and their immediate forms, `beq` `bne` `blt` `bge`, `jal` `jalr`, common pseudo-instructions (`li` `la` `mv` `not` `j` `ret` …), and `.text` `.data` `.section` `.word` `.end`.

> [!TIP]
> **Try this:** compare *beq taken* and *beq not taken*. Only one control signal changes. Find it before you look at the table.

## 🟩 Practice (all weeks)

<img src="assets/practice.jpg" alt="A K-map practice question answered correctly, with the minimal answer and a link to the K-Map tool" width="100%">

- Questions are **generated fresh every time** and checked with the same code that runs the visualizers, so there is no fixed answer key to memorize.
- **K-maps:** write a minimal sum of products (`A'B + CD'`). The checker tells you the first minterm you got wrong, or whether your answer is correct but not minimal.
- **Number systems:** decimal ↔ two's complement, reading a pattern as unsigned / two's complement / sign-magnitude, and 8-bit add or subtract with signed overflow.
- **FSMs:** trace states or outputs through an input sequence, with feedback on the first wrong clock edge.
- **Datapath:** fill in the lecture datapath's control signals, encode an instruction to hex, or decode machine code back to assembly.
- After each answer you get the worked solution and a link that opens the same problem in the matching tool. Progress and streaks are kept in your browser only.

## 🔗 Shareable links

Every page keeps its setup in the address bar, and each has a **Copy link** button. A link opens the tool exactly as you left it: a K-map's minterms, a bit pattern, an FSM with its input sequence, a RISC-V program, or one specific practice question. For example:

- [`#kmap?n=4&m=0,2,8,10`](https://ece2020vistool.github.io/#kmap?n=4&m=0,2,8,10): the four-corners K-map
- [`#numbers?v=add&w=8&a=100&b=60&op=add`](https://ece2020vistool.github.io/#numbers?v=add&w=8&a=100&b=60&op=add): signed overflow in 100 + 60
- [`#datapath?i=beq taken`](https://ece2020vistool.github.io/#datapath?i=beq%20taken): a taken branch, stage by stage

The browser's Back and Forward buttons move between pages without losing your place, and a broken or mistyped link falls back to the default setup instead of breaking the page.

---

## How to study with it

1. **Predict, then step.** Before each step, say what should happen next. The tool is most useful when it proves you right or wrong.
2. **Change one thing.** Flip one K-map cell, one bit or one input, and see what changes downstream.
3. **Connect the views.** Every tool shows the same idea several ways (map and expression, bits and number line, diagram and equations, wires and control table). Moving between them is where the understanding happens.

Keyboard: **←** and **→** step on every tool page.

## Accuracy and sources

- The default datapath drawing, its control signals and mux numbering follow the **ECE 2020 lecture slides** (Weeks 13–14). The `add` and `lw` signal values are the ones worked in lecture; the other rows are derived from the same drawing. That drawing has no path for writing PC + 4 to `rd` (`jal`, `jalr`) and doesn't show how a branch comparison reaches the decoder, and the site says so.
- The textbook datapath view, its decoder tables, instruction encodings and the traffic-light controller follow **Harris & Harris, *Digital Design and Computer Architecture, RISC-V Edition*** (Chapters 3 and 7).
- The K-map tool finds a true minimum cover (Quine–McCluskey plus exact search). An automated test compares it with brute force on all 256 three-variable functions and checks hundreds of random four-variable maps with don't cares.
- Automated tests also cover the adder (every 4-bit add and subtract), the FSM traces and equations, instruction encodings, the example programs, and 2,000 generated practice questions. They run on every change before the site deploys.
- Deliberate simplifications, stated on the site: `la` assembles to a single `addi` because data starts at address 1024 (a full assembler uses `auipc` + `addi`).

> [!NOTE]
> This is a student-made study aid, **not an official Georgia Tech course resource**. If you spot an error, please [open an issue](https://github.com/ece2020vistool/ece2020vistool.github.io/issues).

## 📝 Changelog

**December 2026: matched to the lecture slides**
- 🟧 **Datapath:** the default view is now the datapath drawn in lecture. Earlier versions showed only the textbook's processor, whose signal names and layout differ. The textbook view is still there as an option.
- 🧮 **Instructions:** programs from the lecture slides now run, including `bne`, `blt`, `xori`, shifts, `.section .data` and `.end`.
- 🟩 **Practice:** control-signal questions use the lecture's signals.
- 🟨 **FSM:** the sequence detectors and the counter use Q and Q⁺ for state bits, as in lecture.
- ✅ **Recheck:** about 18,000 answers (K-map covers, adder results, FSM traces, RISC-V encodings and execution) were compared with a separately written program, with no mismatches.

**December 2026: final review fixes**
- 🔙 **Back button:** going back to a tool no longer resets it, and a practice question can no longer be scored twice by revisiting it.
- 🛡️ **Broken links:** an unusual or damaged link now falls back to the default or explains what's wrong, instead of showing a blank page. If something unexpected does go wrong, only that tool shows an error with a reload button; the rest of the site keeps working.
- ⏯️ **Datapath:** pausing right after Play no longer makes the next **Next stage** click do nothing.
- 🔁 **FSM:** an empty input sequence is kept when you share the link.
- 🧹 **K-map:** old error messages and list text clear whenever you change the map.

**December 2026: React version**
- Rebuilt with React and Vite, with the same interface.
- New **Practice** page with generated questions on every topic.
- **Shareable links** for every tool setup and practice question.
- Automated tests run before every deploy.

**December 2026: first release**
- K-map, Number Systems, FSM and RISC-V datapath visualizers, checked against Harris & Harris.

## Run it locally

The site is a [React](https://react.dev) app built with [Vite](https://vite.dev). You need [Node.js](https://nodejs.org) 20 or newer.

```bash
npm install
npm run dev     # open the local address it prints
npm test        # run the automated checks
npm run build   # production build in dist/
```

Pushing to `main` runs the tests and deploys to GitHub Pages automatically.

<details>
<summary><b>Project layout</b></summary>

```
src/
  lib/          pure logic shared by tools and practice: minimizer, number systems, FSMs, RISC-V assembler and executor
  components/   step/play controller, bottom bar, copy-link button, Boolean term rendering, error boundary
  tools/        one component per visualizer (KMap, Numbers, Fsm, Datapath)
  practice/     question generators, answer checkers and the Practice page
tests/          Vitest unit tests
```

</details>

---

<p align="center">
  Made by <b>Shashank Ramireddy</b> as a study aid for ECE 2020.<br>
  <sub>Interface style inspired by student-built course visualizers such as the CS 1332 and CS 2110 vis-tools.</sub>
</p>
