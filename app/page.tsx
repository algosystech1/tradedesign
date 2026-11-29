import { Studio } from '../components/Studio';

export default function Home() {
  return <>
    {['site','learn','booking','accounts'].map(name => <link key={name} rel="stylesheet" href={'/'+name+'.css'} />)}
    <script src="/deployment-config.js"></script><script src="/config.js"></script>
    <a href="#content" className="skip">Skip to content</a>
    <header><div className="nav wrap"><a className="brand" href="#home"><img src="/assets/mark.svg" alt=""/>Trade<span>Design</span></a>
      <nav id="primary"><a href="#strategy">Strategy Lab</a><a href="#psychology">Psychology</a><a href="#blog">Knowledge Centre</a><a href="#contact">Contact</a></nav>
      <div className="nav-actions"><a href="#login" id="account">Log in</a><a className="btn primary nav-book" href="#booking">Book a session</a><button className="menu" aria-label="Open menu" aria-expanded="false">☰</button></div>
    </div></header>
    <main id="content" tabIndex={-1}><section className="hero"><div className="wrap"><h1>Stop Guessing. Start Trading with Probability.</h1><p>Master the Strategy. Understand the Probability. Control the Mind.</p><a href="/blog">Read the knowledge centre</a></div></section></main>
    <footer><div className="wrap"><div className="foot-top"><a className="brand" href="#home"><img src="/assets/mark.svg" alt=""/>Trade<span>Design</span></a><div><a href="/blog">Articles</a><a href="#contact">Contact</a><a href="#privacy">Privacy</a><a href="#terms">Terms</a><a href="#refunds">Cancellations</a></div></div>
      <p>This website provides educational content and coaching for learning purposes. It does not provide personalised investment recommendations or guaranteed trading returns. Options trading involves significant financial risk. Historical backtested performance and model-estimated Probability of Profit do not guarantee future results.</p></div></footer>
    <Studio />
  </>;
}
