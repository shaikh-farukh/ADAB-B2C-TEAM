import React, { useState, useEffect } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import logoImg from '../assets/images/logo.png';
import PortalHubModal from './PortalHubModal';

const Header = () => {
  const [isMenuOpen, setMenuOpen] = useState(false);
  const [isScrolled, setScrolled] = useState(false);
  const [isPortalModalOpen, setPortalModalOpen] = useState(false);
  const navigate = useNavigate();

  const toggleMenu = () => {
    setMenuOpen(!isMenuOpen);
  };

  const openPortalModal = () => {
    setPortalModalOpen(true);
    setMenuOpen(false);
  };

  const closePortalModal = () => setPortalModalOpen(false);

  useEffect(() => {
    const handleScroll = () => {
      if (window.scrollY > 50) {
        setScrolled(true);
      } else {
        setScrolled(false);
      }
    };

    window.addEventListener('scroll', handleScroll);
    
    if (isMenuOpen) {
      document.body.classList.add('menu-open');
    } else {
      document.body.classList.remove('menu-open');
    }

    return () => {
      window.removeEventListener('scroll', handleScroll);
    };
  }, [isMenuOpen]);

  return (
    <>
      <header className={`header ${isScrolled ? 'scrolled' : ''}`}>
        <nav className="navbar size">
          <div className="nav-brand">
            <NavLink to="/" className="logo">
              <img src={logoImg} alt="ADAB Logo" className="logo-img" />
            </NavLink>
          </div>
          <div className={`hamburger ${isMenuOpen ? 'active' : ''}`} onClick={toggleMenu}>
            <span></span>
            <span></span>
            <span></span>
          </div>
          <ul className="nav-menu">
            <li><NavLink to="/" className={({ isActive }) => (isActive ? 'active' : '')}>Home</NavLink></li>
            <li><NavLink to="/about" className={({ isActive }) => (isActive ? 'active' : '')}>About</NavLink></li>
            <li><NavLink to="/features" className={({ isActive }) => (isActive ? 'active' : '')}>Features</NavLink></li>
            <li>
              <button className="portal-link" onClick={openPortalModal}>
                B2B
              </button>
            </li>
            <li><NavLink to="/blog" className={({ isActive }) => (isActive ? 'active' : '')}>Blog</NavLink></li>
            <li><NavLink to="/contact" className={({ isActive }) => (isActive ? 'active' : '')}>Contact</NavLink></li>
          </ul>
          {/* Main CTA — opens portal hub modal */}
          <button className="nav-cta" onClick={openPortalModal}>
            Get Started <i className="fas fa-arrow-right" style={{ marginLeft: '6px', fontSize: '0.75rem' }}></i>
          </button>
        </nav>
      </header>

      {/* Mobile Menu */}
      <div className={`mobile-menu ${isMenuOpen ? 'menu-open' : ''}`}>
        <div className="mobile-menu-header">
           <NavLink to="/" className="logo">
             <img src={logoImg} alt="ADAB Logo" className="logo-img" />
           </NavLink>
          <div className="close-menu" onClick={toggleMenu}>
            <i className="fas fa-times"></i>
          </div>
        </div>
        <ul className="mobile-nav-menu">
            <li><NavLink to="/" onClick={toggleMenu}><i className="fas fa-home"></i><span>Home</span></NavLink></li>
            <li><NavLink to="/about" onClick={toggleMenu}><i className="fas fa-store"></i><span>About</span></NavLink></li>
            <li><NavLink to="/features" onClick={toggleMenu}><i className="fas fa-shopping-bag"></i><span>Features</span></NavLink></li>
            <li><NavLink to="/blog" onClick={toggleMenu}><i className="fas fa-blog"></i><span>Blog</span></NavLink></li>
            <li><NavLink to="/contact" onClick={toggleMenu}><i className="fas fa-envelope"></i><span>Contact</span></NavLink></li>
        </ul>
        <div className="mobile-cta">
            <button className="primary-btn" onClick={openPortalModal}>
                <i className="fas fa-store"></i>
                Register Your Store
            </button>
            <button className="secondary-btn" onClick={openPortalModal}>
                <i className="fas fa-shopping-cart"></i>
                Start Shopping
            </button>
            <button className="secondary-btn" onClick={openPortalModal}>
                <i className="fas fa-handshake"></i>
                B2B Portal
            </button>
        </div>
      </div>
      {isMenuOpen && <div className="menu-overlay" onClick={toggleMenu}></div>}

      {/* Portal Hub Modal */}
      <PortalHubModal isOpen={isPortalModalOpen} onClose={closePortalModal} />
    </>
  );
};

export default Header;
