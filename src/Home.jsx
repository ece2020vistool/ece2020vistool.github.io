function Card({ href, weeks, title, children, art }) {
  return (
    <a className="hc" href={href}>
      {art}
      <div><small>{weeks}</small><h2>{title}</h2><p>{children}</p><em>Open →</em></div>
    </a>
  );
}

const mono = 'Roboto Mono,monospace', sans = 'Roboto,sans-serif';

export default function Home({ active }) {
  return (
    <section className="route" hidden={!active}>
      <div className="hero">
        <h1>ECE 2020 Digital System Design Visualization Tool</h1>
        <i />
        <p>Four interactive tools that follow the course from logic gates to a working processor, plus practice questions that check your answers. Click, toggle and step through each one at your own pace.</p>
      </div>
      <div className="cards">
        <Card href="#kmap" weeks="Weeks 1–4" title="Boolean logic & K-maps" art={
          <svg viewBox="0 0 260 120" aria-hidden="true"><g fontFamily={mono} fontSize="15" textAnchor="middle" fill="currentColor">
            <g stroke="currentColor" fill="none" strokeWidth="1.4"><rect x="70" y="20" width="160" height="80" /><path d="M110 20v80M150 20v80M190 20v80M70 60h160" /></g>
            <text x="90" y="45">1</text><text x="130" y="45">1</text><text x="170" y="45">0</text><text x="210" y="45">0</text>
            <text x="90" y="85">1</text><text x="130" y="85">1</text><text x="170" y="85">1</text><text x="210" y="85">0</text>
            <rect x="75" y="25" width="70" height="70" rx="14" fill="#2f7fd622" stroke="#2f7fd6" strokeWidth="3" />
            <rect x="153" y="65" width="34" height="30" rx="10" fill="#e0533d22" stroke="#e0533d" strokeWidth="3" />
            <text x="40" y="66" fontFamily={sans} fontWeight="700">F</text></g></svg>}>
          Click cells to build a function and watch the prime implicants group into a minimal sum of products.
        </Card>
        <Card href="#numbers" weeks="Weeks 5–6" title="Number systems" art={
          <svg viewBox="0 0 260 120" aria-hidden="true"><g fontFamily={mono} fontSize="17" textAnchor="middle">
            <rect x="22" y="34" width="26" height="34" rx="4" fill="#c42a59" /><text x="35" y="57" fill="#fff">1</text>
            <rect x="52" y="34" width="26" height="34" rx="4" fill="#003057" /><text x="65" y="57" fill="#fff">1</text>
            <rect x="82" y="34" width="26" height="34" rx="4" fill="none" stroke="currentColor" /><text x="95" y="57" fill="currentColor">0</text>
            <rect x="112" y="34" width="26" height="34" rx="4" fill="#003057" /><text x="125" y="57" fill="#fff">1</text>
            <text x="35" y="88" fontSize="11" fill="currentColor">−8</text><text x="65" y="88" fontSize="11" fill="currentColor">4</text>
            <text x="95" y="88" fontSize="11" fill="currentColor">2</text><text x="125" y="88" fontSize="11" fill="currentColor">1</text>
            <text x="200" y="60" fontFamily={sans} fontSize="30" fontWeight="700" fill="currentColor">= −3</text></g></svg>}>
          Toggle bits to see unsigned, two's complement and fixed-point values, then add or subtract with a ripple-carry adder.
        </Card>
        <Card href="#fsm" weeks="Weeks 8–11" title="Finite state machines" art={
          <svg viewBox="0 0 260 120" aria-hidden="true"><g fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="60" cy="60" r="24" /><circle cx="200" cy="60" r="24" fill="#B3A369" stroke="#003057" strokeWidth="3" />
            <path d="M84 52 Q130 22 176 52" /><path d="M176 68 Q130 98 84 68" /><path d="M48 38 C36 8 84 8 72 38" /></g>
            <g fontFamily={sans} fontWeight="700" fontSize="15" textAnchor="middle" fill="currentColor"><text x="60" y="65">S0</text>
              <text x="200" y="65" fill="#13212f">S1</text><text x="130" y="30" fontSize="12" fontWeight="500">X</text><text x="130" y="100" fontSize="12" fontWeight="500">X̅</text></g></svg>}>
          Clock Moore and Mealy machines through their state diagram, transition table, next-state logic and timing diagram.
        </Card>
        <Card href="#datapath" weeks="Weeks 12–14" title="RISC-V datapath" art={
          <svg viewBox="0 0 260 120" aria-hidden="true"><g fill="none" stroke="currentColor" strokeWidth="1.6">
            <rect x="16" y="45" width="26" height="26" /><rect x="62" y="32" width="46" height="52" /><rect x="128" y="32" width="46" height="52" />
            <path d="M194 30 L226 44 L226 72 L194 86 L194 66 L202 58 L194 50 Z" /></g>
            <g strokeWidth="3" fill="none"><path d="M42 58H62" stroke="#1d63c6" /><path d="M108 58H128" stroke="#7140c0" /><path d="M174 50H194M174 66H194" stroke="#cf600c" />
              <path d="M226 58H248V104H120V76" stroke="#c42a59" /></g>
            <g fontFamily={sans} fontSize="10" textAnchor="middle" fill="currentColor"><text x="29" y="62">PC</text><text x="85" y="62">IMem</text>
              <text x="151" y="62">Reg</text><text x="212" y="62">ALU</text></g></svg>}>
          Step instructions through the datapath from lecture, see every control signal, and run your own assembly programs.
        </Card>
        <Card href="#practice" weeks="All weeks" title="Practice" art={
          <svg viewBox="0 0 260 120" aria-hidden="true">
            <g fontFamily={sans} fontSize="14" fill="currentColor">
              <rect x="30" y="24" width="200" height="30" rx="8" fill="none" stroke="currentColor" strokeWidth="1.4" />
              <text x="44" y="44" fontFamily={mono}>F = B̅D̅ + BD</text>
              <circle cx="212" cy="39" r="10" fill="#1fa36b" /><path d="M207 39l4 4 7-8" stroke="#fff" strokeWidth="2.4" fill="none" />
              <rect x="30" y="66" width="62" height="30" rx="8" fill="#003057" /><text x="61" y="86" textAnchor="middle" fill="#fff" fontWeight="700">Check</text>
              <rect x="100" y="66" width="130" height="30" rx="8" fill="none" stroke="#B3A369" strokeWidth="2" /><text x="165" y="86" textAnchor="middle" fontWeight="700">Streak 5</text>
            </g></svg>}>
          Fresh questions every time on K-maps, number systems, FSMs and the datapath. Each answer is checked instantly, with an explanation.
        </Card>
      </div>
    </section>
  );
}
