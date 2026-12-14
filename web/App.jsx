import { useEffect } from 'react';
import { Link, NavLink, Route, Routes, useLocation } from 'react-router-dom';
import Guide from './Guide.jsx';
import Home from './Home.jsx';
import Requests from './Requests.jsx';

const pageTitles = {
  '/': 'Fieldwork | Campus facilities',
  '/requests': 'Maintenance requests | Fieldwork',
  '/help': 'Reporting guide | Fieldwork',
};

function NotFound() {
  return (
    <main id="main" className="wrap">
      <div className="page-heading">
        <h1>Page not found</h1>
        <Link className="button primary" to="/">Back to home</Link>
      </div>
    </main>
  );
}

export default function App() {
  const { pathname } = useLocation();

  useEffect(() => {
    document.title = pageTitles[pathname] ?? 'Page not found | Fieldwork';
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <>
      <a className="skip-link" href="#main">Skip to content</a>
      <header className="site-bar">
        <div className="wrap bar-content">
          <NavLink className="brand" to="/" end aria-label="Fieldwork home">
            <span className="brand-mark" aria-hidden="true">F</span>Fieldwork
          </NavLink>
          <nav className="site-nav" aria-label="Main navigation">
            <NavLink to="/requests">Requests</NavLink>
            <NavLink to="/help">Reporting guide</NavLink>
          </nav>
        </div>
      </header>

      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/requests" element={<Requests />} />
        <Route path="/help" element={<Guide />} />
        <Route path="*" element={<NotFound />} />
      </Routes>

      <footer className="site-footer">
        <div className="wrap footer-content">
          <span>Fieldwork Facilities Desk</span>
          {pathname === '/help' ? <Link to="/">Home</Link> : <Link to="/help">Reporting guide</Link>}
        </div>
      </footer>
    </>
  );
}
