import { Link } from 'react-router-dom';

export default function Guide() {
  return (
    <main id="main" className="wrap guide-main">
      <section className="page-heading" aria-labelledby="guide-title">
        <div>
          <h1 id="guide-title">Reporting guide</h1>
          <p>Help the facilities team find the issue, understand its impact, and take action.</p>
        </div>
        <Link className="button primary" to="/requests?new=1">Report an issue</Link>
      </section>

      <div className="guide-grid">
        <section className="guide-card" aria-labelledby="details-title">
          <h2 id="details-title">What to include</h2>
          <ul>
            <li>Give the building, floor, and room number or a nearby landmark.</li>
            <li>Link the building and equipment if they appear in the campus directory.</li>
            <li>Say what happened, when you noticed it, and whether it happens repeatedly.</li>
            <li>Describe how the issue affects use of the space.</li>
          </ul>
          <p className="guide-note">Requests appear in a shared queue. Keep personal details out of the report.</p>
        </section>

        <section className="guide-card" aria-labelledby="priority-title">
          <h2 id="priority-title">Choose a priority</h2>
          <dl className="guide-list">
            <div><dt><span className="priority">Normal</span></dt><dd>Routine work, such as a single flickering light where other lights still work.</dd></div>
            <div><dt><span className="priority high">High</span></dt><dd>An issue that significantly disrupts use of a room or shared facility.</dd></div>
            <div><dt><span className="priority urgent">Urgent</span></dt><dd>An issue that needs prompt attention, such as an active leak in a shared area.</dd></div>
          </dl>
          <p className="guide-note">For an immediate safety hazard, contact campus security directly.</p>
        </section>

        <section className="guide-card guide-wide" aria-labelledby="progress-title">
          <h2 id="progress-title">Follow your request</h2>
          <dl className="guide-list">
            <div><dt><span className="dot open" aria-hidden="true"></span> Open</dt><dd>The request is recorded and awaiting action.</dd></div>
            <div><dt><span className="dot active" aria-hidden="true"></span> In progress</dt><dd>The team is investigating or working on the issue.</dd></div>
            <div><dt><span className="dot resolved" aria-hidden="true"></span> Resolved</dt><dd>The issue has been addressed and the request is closed.</dd></div>
          </dl>
          <Link className="text-link" to="/requests">Find your request <span aria-hidden="true">→</span></Link>
        </section>
      </div>
    </main>
  );
}
