<p align="center">
  <a href="https://ece2020vistool.github.io"><img src="assets/banner.svg" alt="ECE 2020 Vis-Tool: interactive visualizations from logic gates to a RISC-V processor" width="100%"></a>
</p>

<p align="center">
  <a href="https://ece2020vistool.github.io"><img alt="Open the live site" src="https://img.shields.io/badge/open%20the%20live%20site-ece2020vistool.github.io-B3A369?style=for-the-badge&labelColor=003057"></a>
</p>

<p align="center">
  <img alt="Course: Georgia Tech ECE 2020" src="https://img.shields.io/badge/course-GT%20ECE%202020-003057?style=flat-square">
  <img alt="Textbook: Harris and Harris, RISC-V Edition" src="https://img.shields.io/badge/textbook-Harris%20%26%20Harris%2C%20RISC--V%20Ed.-B3A369?style=flat-square">
  <img alt="One HTML file, no build step" src="https://img.shields.io/badge/one%20HTML%20file-no%20build%20step-1d63c6?style=flat-square">
  <img alt="Works on phones and laptops" src="https://img.shields.io/badge/works%20on-phones%20%2B%20laptops-08867a?style=flat-square">
</p>

---

Digital design is about things that **change**: a carry rippling across an adder, a state register ticking on each clock edge, data moving through a processor one stage at a time. Textbook figures and lecture slides have to freeze those moments. **ECE 2020 Vis-Tool** puts them back in motion, so you can click, predict and step through the core ideas of Georgia Tech's ECE 2020 at your own pace.

It follows the course schedule, from Boolean algebra in week 1 to the single-cycle processor in week 13.

| | Tool | Weeks | Core idea you can *see* |
|:-:|---|:-:|---|
| <img src="https://img.shields.io/badge/-%20-2f7fd6?style=flat-square" alt=""> | [**K-Map**](#-k-map--boolean-logic-weeks-14) | 1–4 | Why adjacent 1s merge, and which variables drop out |
| <img src="https://img.shields.io/badge/-%20-c42a59?style=flat-square" alt=""> | [**Number Systems**](#-number-systems-weeks-56) | 5–6 | One bit pattern, three meanings, and where overflow comes from |
| <img src="https://img.shields.io/badge/-%20-B3A369?style=flat-square" alt=""> | [**FSM**](#-finite-state-machines-weeks-811) | 8–11 | How a state diagram becomes flip-flops, logic equations and a timing diagram |
| <img src="https://img.shields.io/badge/-%20-cf600c?style=flat-square" alt=""> | [**Datapath**](#-single-cycle-risc-v-datapath-weeks-1213) | 12–13 | Which wires, units and control signals each RISC-V instruction uses |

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

## 🟧 Single-cycle RISC-V datapath (weeks 12–13)

<img src="assets/datapath.jpg" alt="The single-cycle datapath executing lw x6, 0(x7), with active wires coloured by stage" width="100%">

<p>
  <img alt="Fetch" src="https://img.shields.io/badge/Fetch-1d63c6?style=flat-square">
  <img alt="Decode" src="https://img.shields.io/badge/Decode-7140c0?style=flat-square">
  <img alt="Execute" src="https://img.shields.io/badge/Execute-cf600c?style=flat-square">
  <img alt="Memory" src="https://img.shields.io/badge/Memory-08867a?style=flat-square">
  <img alt="Write back" src="https://img.shields.io/badge/Write%20back-c42a59?style=flat-square">
</p>

- The processor from Harris & Harris, Section 7.3, with exactly the textbook's instruction set: `lw` `sw` `add` `sub` `and` `or` `slt` `addi` `andi` `ori` `slti` `beq` `jal`.
- Step any instruction through **Fetch → Decode → Execute → Memory → Write back**. Wires light up in the colour of the stage that uses them, with the values they carry.
- See the **bit fields** of the encoding, the **RTL** with real numbers filled in, every **control signal** with its meaning, and the matching rows of the **main decoder** and **ALU decoder** tables.
- **Program mode** assembles your own code (with `li`, `la`, `mv`, `j` and other pseudo-instructions) and runs it cycle by cycle beside the registers and data memory.

> [!TIP]
> **Try this:** compare *beq taken* and *beq not taken*. Only one control signal changes. Find it before you look at the table.

---

## How to study with it

1. **Predict, then step.** Before each step, say what should happen next. The tool is most useful when it proves you right or wrong.
2. **Change one thing.** Flip one K-map cell, one bit or one input, and see what changes downstream.
3. **Connect the views.** Every tool shows the same idea several ways (map and expression, bits and number line, diagram and equations, wires and control table). Moving between them is where the understanding happens.

Keyboard: **←** and **→** step on every tool page.

## Accuracy and sources

- The datapath, control tables, instruction encodings and traffic-light controller follow **Harris & Harris, *Digital Design and Computer Architecture, RISC-V Edition*** (Chapters 3 and 7).
- The K-map tool finds a true minimum cover (Quine–McCluskey plus exact search). It was checked against all 256 three-variable functions and thousands of random four-variable maps with don't cares.
- Deliberate simplifications, stated on the site: `la` assembles to a single `addi` because data starts at address 1024 (a full assembler uses `auipc` + `addi`), and the ALU implements only the operations this instruction set needs.

> [!NOTE]
> This is a student-made study aid, **not an official Georgia Tech course resource**. If you spot an error, please [open an issue](https://github.com/ece2020vistool/ece2020vistool.github.io/issues).

## Run it locally

The whole site is a single self-contained [`index.html`](index.html), with no build step and no dependencies. Download it and open it in any modern browser.

---

<p align="center">
  Made by <b>Shashank Ramireddy</b> as a study aid for ECE 2020.<br>
  <sub>Interface style inspired by student-built course visualizers such as the CS 1332 and CS 2110 vis-tools.</sub>
</p>
