import { Link } from 'react-router-dom';
import campusPhoto from './assets/campus-courtyard.webp';

export default function Home() {
  return (
    <main id="main" className="wrap home-main">
      <section className="home-hero" aria-labelledby="home-title">
        <div className="hero-copy">
          <p className="hero-label">Campus facilities desk</p>
          <h1 id="home-title">Something on campus needs fixing?</h1>
          <p className="hero-intro">From a leaking tap to a faulty light, let the facilities team know what needs attention and follow its progress.</p>
          <div className="hero-actions">
            <Link className="button primary" to="/requests?new=1">Report an issue</Link>
            <Link className="button secondary" to="/requests">View request queue</Link>
          </div>
        </div>
        <img className="hero-photo" src={campusPhoto} alt="A shaded walkway between red-brick campus buildings" width="1200" height="800" fetchPriority="high" />
      </section>

      <section className="home-section" aria-labelledby="issues-title">
        <h2 id="issues-title">What you can report</h2>
        <ul className="issue-types">
          <li><h3>Electrical</h3><p>Faulty lights, outlets, and switches</p></li>
          <li><h3>Plumbing</h3><p>Leaks, blocked drains, and broken taps</p></li>
          <li><h3>Heating &amp; cooling</h3><p>Temperature, ventilation, and airflow issues</p></li>
          <li><h3>General repairs</h3><p>Doors, handrails, furniture, and fixtures</p></li>
        </ul>
      </section>

      <section className="home-help" aria-labelledby="directory-title">
        <div>
          <h2 id="directory-title">Campus directory</h2>
          <p>Find a building or piece of equipment and see its maintenance history.</p>
        </div>
        <div className="directory-links">
          <Link className="text-link" to="/buildings">Browse buildings <span aria-hidden="true">→</span></Link>
          <Link className="text-link" to="/equipment">Browse equipment <span aria-hidden="true">→</span></Link>
        </div>
      </section>

      <section className="home-help" aria-labelledby="help-title">
        <div>
          <h2 id="help-title">Before you submit</h2>
          <p>Use the building and room number, describe what you observed, and choose a priority based on the impact.</p>
        </div>
        <Link className="text-link" to="/help">Read the reporting guide <span aria-hidden="true">→</span></Link>
      </section>
    </main>
  );
}
