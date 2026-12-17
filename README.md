# ECE 2020 Vis-Tool

Interactive visualizations for Georgia Tech ECE 2020 (Digital System Design).

**Live site:** https://ece2020vistool.github.io

| Tool | Course weeks | What it shows |
|---|---|---|
| K-Map | 1–4 | Click cells (0 / 1 / don't care) and step through the prime-implicant groups of the minimal sum of products |
| Number Systems | 5–6 | Unsigned, two's complement, sign/magnitude and fixed-point readings of a bit pattern; a ripple-carry adder for A + B and A − B with carry, borrow and overflow |
| FSM | 8–11 | Moore and Mealy sequence detectors, the traffic-light controller and a divide-by-3 counter, with state diagram, transition table, next-state equations and timing diagram |
| Datapath | 12–13 | The single-cycle RISC-V processor from Harris & Harris: lw, sw, add, sub, and, or, slt, addi, andi, ori, slti, beq and jal, stage by stage with every control signal |

The whole site is one self-contained `index.html` (no build step, no dependencies). To run it locally, open `index.html` in a browser.

Made by Shashank Ramireddy as a study aid. It is not an official Georgia Tech course resource; the datapath, control tables and traffic-light example follow Harris & Harris, *Digital Design and Computer Architecture, RISC-V Edition*.
