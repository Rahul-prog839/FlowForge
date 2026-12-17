
import {
  ArrowLeft,
  ArrowUpRight,
  Layers3,
  MousePointer2,
  Workflow,
} from 'lucide-react'

import { Link } from 'react-router-dom'
import Brand from '../components/Brand'

const principles = [
  {
    icon: Workflow,
    title: 'Clarity before complexity',
    text: 'A good diagram makes the next step easier to understand. FlowForge is designed to keep processes readable as they grow.',
  },
  {
    icon: MousePointer2,
    title: 'You stay in control',
    text: 'AI can help create a starting point, but every node, connection and decision remains yours to shape.',
  },
  {
    icon: Layers3,
    title: 'One flexible workspace',
    text: 'Map algorithms, product journeys, system logic and everyday operations in one consistent canvas.',
  },
]

export default function About() {
  return (
    <div className="about-page">
      <header className="site-header">
        <div className="site-nav wrap">
          <Brand />

          <nav>
            <Link to="/#features">Features</Link>
            <Link to="/#how-it-works">How it works</Link>
            <span className="about-nav-active">About</span>
          </nav>

          <div className="nav-actions">
            <Link className="nav-signin" to="/signin">
              Sign in
            </Link>
            <Link className="button button-dark" to="/signup">
              Get started <ArrowUpRight size={16} />
            </Link>
          </div>
        </div>
      </header>

      <main>
        <section className="about-hero wrap">
          <Link to="/" className="about-back">
            <ArrowLeft size={15} /> Back to home
          </Link>

          <div className="eyebrow">WHY FLOWFORGE EXISTS</div>

          <h1>
            Make the complicated
            <br />
            <em>easier to see.</em>
          </h1>

          <p>
            FlowForge is a workspace for turning processes, decisions and ideas
            into diagrams people can understand and improve together.
          </p>

          <div className="about-hero-art">
            <div className="about-art-node about-art-start">Start</div>
            <div className="about-art-line" />
            <div className="about-art-node">Understand the process</div>
            <div className="about-art-line" />
            <div className="about-art-branches">
              <span>Option A</span>
              <span>Option B</span>
            </div>
          </div>
        </section>

        <section className="about-principles">
          <div className="wrap">
            <div className="eyebrow">OUR APPROACH</div>

            <h2>
              Tools should make thinking
              <br />
              <em>feel more natural.</em>
            </h2>

            <div className="about-principle-grid">
              {principles.map(({ icon: Icon, title, text }, index) => (
                <article className="about-principle" key={title}>
                  <span className="about-principle-number">
                    0{index + 1}
                  </span>

                  <div className="about-principle-icon">
                    <Icon size={21} />
                  </div>

                  <h3>{title}</h3>
                  <p>{text}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="about-bottom wrap">
          <div>
            <span className="eyebrow">START WITH WHAT YOU KNOW</span>
            <h2>
              Your next process
              <br />
              has a clearer path.
            </h2>
          </div>

          <Link className="button button-teal" to="/signup">
            Create your workspace <ArrowUpRight size={17} />
          </Link>
        </section>
      </main>

      <footer className="site-footer">
        <div className="wrap footer-main">
          <div>
            <Brand />
            <p>
              A clearer space for mapping ideas,
              <br />
              decisions and the way work gets done.
            </p>
          </div>

          <div className="footer-links">
            <div>
              <strong>Explore</strong>
              <Link to="/#features">Features</Link>
              <Link to="/about">About</Link>
              <Link to="/signin">Sign in</Link>
            </div>

            <div>
              <strong>Information</strong>
              <Link to="/terms">Terms & Conditions</Link>
              <Link to="/privacy">Privacy Policy</Link>
              <Link to="/cookies">Cookie Policy</Link>

              <button
                className="footer-cookie-button"
                onClick={() =>
                  window.dispatchEvent(
                    new Event('flowforge:cookie-settings')
                  )
                }
              >
                Cookie preferences
              </button>
            </div>
          </div>
        </div>

        <div className="wrap footer-bottom">
          <span>
            © {new Date().getFullYear()} FlowForge. All rights reserved.
          </span>
          <span>Made for clearer thinking.</span>
        </div>
      </footer>
    </div>
  )
}
