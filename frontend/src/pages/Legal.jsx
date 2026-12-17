
import { Link, useLocation } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import Brand from '../components/Brand'

const pages = {
  terms: {
    title: 'Terms & Conditions',
    intro: 'The ground rules for using FlowForge.',
    sections: [
      ['Using FlowForge', 'You may use FlowForge to create, edit, store and share diagrams for lawful purposes. You are responsible for the content you submit and the diagrams you publish.'],
      ['Your account', 'Keep your sign-in details secure and provide accurate account information. You are responsible for activity carried out through your account.'],
      ['Your content', 'You retain ownership of the diagrams and content you create. You give FlowForge permission to process that content only as needed to provide the service.'],
      ['Acceptable use', 'Do not misuse the service, interfere with its operation, attempt unauthorized access or use it to violate another person’s rights.'],
      ['Availability and changes', 'Features may change as the product develops. We aim to keep the service available, but uninterrupted access cannot be guaranteed.'],
      ['Contact', 'For questions about these terms, contact support through the contact details provided in the application.'],
    ],
  },

  privacy: {
    title: 'Privacy Policy',
    intro: 'A straightforward explanation of the information used to provide the service.',
    sections: [
      ['Information we collect', 'Account details, diagrams you save, settings you choose and technical information needed to operate and secure the application.'],
      ['How information is used', 'We use information to authenticate users, store diagrams, provide requested features, maintain security and improve the service.'],
      ['AI-assisted features', 'When you request diagram generation, the prompt or code you submit is sent to the configured AI provider to produce a result. Do not submit confidential information unless you are authorized to do so.'],
      ['Storage and security', 'Account and diagram data are stored using the application’s configured database and security controls. No online service can guarantee absolute security.'],
      ['Your choices', 'You can update account information and manage diagrams through the application. You may request account or data assistance through support.'],
      ['Policy updates', 'This policy may be updated as the service changes. The latest version will be published on this page.'],
    ],
  },

  cookies: {
    title: 'Cookie Policy',
    intro: 'How browser storage helps FlowForge work.',
    sections: [
      ['Essential storage', 'FlowForge may use browser storage for session tokens, authentication state and preferences required to operate the application.'],
      ['Preferences', 'The application may remember choices such as display settings and cookie preferences so you do not need to set them again.'],
      ['Analytics', 'If analytics are enabled in a future release, the application will explain the relevant cookies or storage before they are used where required.'],
      ['Managing cookies', 'You can control cookies through your browser settings. Blocking essential storage may prevent sign-in or other features from working.'],
      ['Changes', 'This policy will be updated if the application introduces additional cookie or tracking technologies.'],
    ],
  },
}

const legalLinks = [
  { path: '/terms', label: 'Terms & Conditions', type: 'terms' },
  { path: '/privacy', label: 'Privacy Policy', type: 'privacy' },
  { path: '/cookies', label: 'Cookie Policy', type: 'cookies' },
]

export default function Legal() {
  const location = useLocation()
  const type = location.pathname.replace('/', '')
  const page = pages[type] || pages.terms

  return (
    <div className="legal-page">
      <header className="legal-header">
        <div className="wrap">
          <Brand />
          <Link to="/" className="text-link">
            <ArrowLeft size={16} />
            Back to home
          </Link>
        </div>
      </header>

      <main className="legal-content">
        <div className="eyebrow">FLOWFORGE INFORMATION</div>

        <h1>{page.title}</h1>

        <p className="legal-intro">{page.intro}</p>

        <p className="legal-date">
          Last updated: December 16, 2026
        </p>

        {page.sections.map(([heading, body], index) => (
          <section key={heading}>
            <h2>
              {index + 1}. {heading}
            </h2>
            <p>{body}</p>
          </section>
        ))}
      </main>

      <footer className="legal-footer">
        <div className="legal-footer-inner">
          <div className="legal-footer-brand">
            <span className="legal-footer-name">FlowForge</span>
            <p>
              A clearer workspace for creating, managing
              <br className="legal-footer-break" />
              and sharing flowcharts and diagrams.
            </p>
          </div>

          <nav className="legal-footer-links" aria-label="Legal policies">
            {legalLinks.map((item) => (
              <Link
                key={item.type}
                to={item.path}
                aria-current={type === item.type ? 'page' : undefined}
                className={type === item.type ? 'active' : ''}
              >
                {item.label}
              </Link>
            ))}
          </nav>
        </div>
      </footer>
    </div>
  )
}
