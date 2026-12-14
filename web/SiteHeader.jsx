import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import fieldworkMark from './assets/fieldwork-mark.png';

const links = [
  { path: '/requests', label: 'Requests' },
  { path: '/buildings', label: 'Buildings' },
  { path: '/equipment', label: 'Equipment' },
  { path: '/help', label: 'Reporting guide' },
];

export default function SiteHeader() {
  const [menuOpen, setMenuOpen] = useState(false);
  const { pathname } = useLocation();
  const menuButton = useRef(null);

  useEffect(() => setMenuOpen(false), [pathname]);

  function closeMenu() {
    setMenuOpen(false);
    menuButton.current.focus();
  }

  function handleKeyDown(event) {
    if (menuOpen && event.key === 'Escape') {
      event.preventDefault();
      closeMenu();
    }
  }

  function handleLinkClick(event) {
    if (menuOpen && event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
      closeMenu();
    }
  }

  const brand = (
    <>
      <img className="brand-mark" src={fieldworkMark} alt="" width="38" height="38" draggable={false} />
      <span>Fieldwork</span>
    </>
  );

  return (
    <header className="site-bar" onKeyDown={handleKeyDown}>
      <div className="wrap bar-content">
        {pathname === '/' ? (
          <span className="brand">{brand}</span>
        ) : (
          <Link className="brand" to="/" aria-label="Fieldwork home" onClick={() => setMenuOpen(false)}>
            {brand}
          </Link>
        )}
        <button className="menu-toggle" type="button" ref={menuButton}
          aria-expanded={menuOpen} aria-controls="site-navigation"
          onClick={() => setMenuOpen((open) => !open)}>
          <span className="menu-icon" aria-hidden="true" />
          Menu
        </button>
        <nav id="site-navigation" className="site-nav" aria-label="Main navigation" data-open={menuOpen}>
          {links.map(({ path, label }) => (
            <NavLink key={path} to={path} onClick={handleLinkClick}>{label}</NavLink>
          ))}
        </nav>
      </div>
    </header>
  );
}
