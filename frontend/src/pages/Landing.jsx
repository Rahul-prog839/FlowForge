import { ArrowRight, ArrowUpRight, Check, ChevronRight, GitBranch, Layers3, MousePointer2, Sparkles, Workflow, Zap } from 'lucide-react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import Brand from '../components/Brand'
import FlowPreview from '../components/FlowPreview'

const features = [
  { icon: Sparkles, title: 'From words to workflows', text: 'Describe a process in plain language and get a structured diagram you can refine.' },
  { icon: MousePointer2, title: 'An editor that stays out of the way', text: 'Move steps, connect branches and adjust the details on a flexible canvas.' },
  { icon: GitBranch, title: 'Every path, clearly mapped', text: 'Build decisions, alternate routes and connected processes without the clutter.' },
  { icon: Layers3, title: 'A good place to start', text: 'Use practical templates for product flows, algorithms and everyday operations.' }
]

export default function Landing() {
  return <div className="site-shell">
    <header className="site-header">
      <div className="site-nav wrap">
        <Brand />
        <nav aria-label="Main navigation">
          <Link to="/" aria-current="page">Home</Link>
          <a href="#features">Features</a>
          <a href="#how-it-works">How it works</a>
          <Link to="/about">About</Link>
        </nav>
        <div className="nav-actions">
          <Link className="nav-signin" to="/signin">Sign in</Link>
          <Link className="button button-dark" to="/signup">Get started <ArrowUpRight size={16} /></Link>
        </div>
      </div>
    </header>

    <main>
      <section className="hero wrap">
        <div className="hero-copy">
          <div className="eyebrow"><span /> A clearer way to work through ideas</div>
          <motion.h1 initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .55 }}>Make every process <em>easy to follow.</em></motion.h1>
          <p className="hero-description">Turn complex steps into clear, connected flowcharts. Create from scratch, start with a description, and shape every detail on your own canvas.</p>
          <div className="hero-actions">
            <Link className="button button-teal" to="/signup">Create your first flowchart <ArrowRight size={17} /></Link>
            <a className="text-link" href="#how-it-works">See how it works <ChevronRight size={16} /></a>
          </div>
          <div className="hero-proof">
            <div className="proof-avatars"><span>J</span><span>M</span><span>A</span></div>
            <span>For teams, makers and curious minds</span>
          </div>
        </div>
        <div className="hero-visual">
          <div className="visual-orbit orbit-one" />
          <div className="visual-orbit orbit-two" />
          <FlowPreview />
          <div className="floating-note"><span className="note-icon"><Zap size={16} /></span><div><strong>A little less busywork</strong><small>Keep the thinking, skip the drawing</small></div></div>
        </div>
      </section>

      <section className="trust-strip"><div className="wrap trust-inner"><span>BUILT FOR CLEARER THINKING</span><div><span><Workflow size={17} /> Processes</span><span><GitBranch size={17} /> Decisions</span><span><Layers3 size={17} /> Systems</span><span><Zap size={17} /> Ideas</span></div></div></section>

      <section className="features-section section-pad" id="features"><div className="wrap"><div className="section-heading"><div><div className="eyebrow">A WORKSPACE THAT MAKES SENSE</div><h2>Everything you need to<br /><em>see the bigger picture.</em></h2></div><p>Start with a blank canvas or a few lines of text. FlowForge gives you the tools to turn a rough idea into a diagram people can actually use.</p></div><div className="feature-grid">{features.map(({ icon: Icon, title, text }, index) => <motion.article className="feature-card" key={title} initial={{ opacity: 0, y: 18 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: index * .08 }}><div className="feature-icon"><Icon size={21} /></div><h3>{title}</h3><p>{text}</p><span className="feature-number">0{index + 1}</span></motion.article>)}</div></div></section>

      <section className="how-section section-pad" id="how-it-works"><div className="wrap how-grid"><div><div className="eyebrow">A SIMPLE WAY TO GET THERE</div><h2>From first thought<br />to <em>finished flow.</em></h2><p className="section-copy">Keep your process moving. Start with the idea, make the structure yours, then share a diagram everyone can follow.</p><Link to="/signup" className="button button-outline">Start building <ArrowRight size={16} /></Link></div><div className="steps-list"><div className="step-item"><span>01</span><div><h3>Describe what happens</h3><p>Write out the steps, paste pseudocode or begin with a template.</p></div><Check size={18} /></div><div className="step-item"><span>02</span><div><h3>Shape the flow</h3><p>Arrange nodes, add decisions and connect each part of the process.</p></div><Check size={18} /></div><div className="step-item"><span>03</span><div><h3>Share it with confidence</h3><p>Save your work and export a clean diagram for the people who need it.</p></div><Check size={18} /></div></div></div></section>

      <section className="about-section" id="about"><div className="wrap about-inner"><div><div className="eyebrow">ABOUT FLOWFORGE</div><h2>Good ideas deserve<br />a <em>clear path.</em></h2></div><p>FlowForge is a practical space for mapping the way things work. Whether you are planning a product journey, explaining an algorithm or improving a team process, the goal is simple: make complicated things easier to understand.</p></div></section>

      <section className="cta-section"><div className="wrap cta-inner"><div><div className="eyebrow">YOUR NEXT IDEA STARTS HERE</div><h2>Put your process<br />on the page.</h2></div><Link to="/signup" className="button button-light">Get started for free <ArrowUpRight size={17} /></Link></div></section>
    </main>

    <footer className="site-footer"><div className="wrap footer-main"><div><Brand /><p>A clearer space for mapping ideas,<br />decisions and the way work gets done.</p></div><div className="footer-links"><div><strong>Explore</strong><a href="#features">Features</a><Link to="/about">About</Link><Link to="/signin">Sign in</Link></div><div><strong>Information</strong><Link to="/terms">Terms &amp; Conditions</Link><Link to="/privacy">Privacy Policy</Link><Link to="/cookies">Cookie Policy</Link><button className="footer-cookie-button" onClick={() => window.dispatchEvent(new Event('flowforge:cookie-settings'))}>Cookie preferences</button></div></div></div><div className="wrap footer-bottom"><span>© {new Date().getFullYear()} FlowForge. All rights reserved.</span><span>Made for clearer thinking.</span></div></footer>
  </div>
}
