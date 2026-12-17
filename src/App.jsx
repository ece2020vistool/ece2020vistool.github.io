import { useEffect, useState } from 'react';
import { readHash } from './lib/share.js';
import Home from './Home.jsx';
import KMap from './tools/KMap.jsx';
import Numbers from './tools/Numbers.jsx';
import Fsm from './tools/Fsm.jsx';
import Datapath from './tools/Datapath.jsx';
import Practice from './practice/Practice.jsx';

const LINKS = [['home', 'Home'], ['kmap', 'K-Map'], ['numbers', 'Number Systems'], ['fsm', 'FSM'], ['datapath', 'Datapath'], ['practice', 'Practice']];

// Every tool stays mounted (hidden when not shown) so its state survives switching pages.
export default function App() {
  const [nav, setNav] = useState(() => { const h = readHash(); return { route: h.route, incoming: { ...h, n: 0 } }; });

  useEffect(() => {
    const onHash = () => setNav(p => {
      const h = readHash();
      if (h.route !== p.route) scrollTo(0, 0);
      return { route: h.route, incoming: h.params ? { ...h, n: p.incoming.n + 1 } : p.incoming };
    });
    addEventListener('hashchange', onHash);
    return () => removeEventListener('hashchange', onHash);
  }, []);

  const { route, incoming } = nav;
  const inc = r => (incoming.route === r ? incoming : null);
  return <>
    <nav className="top" aria-label="Tools">
      <div className="nw">
        <a className="brand" href="#home"><b>2020</b>Vis-Tool</a>
        <div className="links scroll">
          {LINKS.map(([r, t]) => <a key={r} href={'#' + r} className={route === r ? 'on' : ''} aria-current={route === r ? 'page' : undefined}>{t}</a>)}
        </div>
      </div>
    </nav>
    <main>
      <Home active={route === 'home'} />
      <KMap active={route === 'kmap'} incoming={inc('kmap')} />
      <Numbers active={route === 'numbers'} incoming={inc('numbers')} />
      <Fsm active={route === 'fsm'} incoming={inc('fsm')} />
      <Datapath active={route === 'datapath'} incoming={inc('datapath')} />
      <Practice active={route === 'practice'} incoming={inc('practice')} />
    </main>
    <footer>Made by <b>Shashank Ramireddy</b> as a study aid for ECE 2020; not an official Georgia Tech resource. Datapath, control tables and the traffic-light FSM follow Harris &amp; Harris, <i>Digital Design and Computer Architecture, RISC-V Edition</i>. Keys: ← and → step on any tool page. <a href="https://github.com/ece2020vistool/ece2020vistool.github.io">Source on GitHub</a>.</footer>
  </>;
}
