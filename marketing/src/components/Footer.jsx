import React from 'react';
import { Link } from 'react-router-dom';
import logoImg from '../assets/images/logo.png';

const Footer = () => {
  const publicSiteUrl =
    import.meta.env.VITE_PUBLIC_SITE_URL ||
    (typeof window !== 'undefined' ? window.location.origin : '');
  const registerUrl = publicSiteUrl
    ? `${publicSiteUrl.replace(/\/$/, '')}/register`
    : 'https://adab.com/register';
  const registerQrSrc = `https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${encodeURIComponent(
    registerUrl
  )}`;

  return (
    <footer className="footer">
      <div className="footer-content size">
        <div className="footer-sections">
          <div className="footer-section footer-section-logo">
            <Link to="/" className="footer-logo">
              <img src={logoImg} alt="ADAB Logo" className="footer-logo-img" />
            </Link>
            <p className="footer-description">
              Empowering local grocery stores and connecting communities through digital innovation.
            </p>
            <div className="social-links">
              <a href="/coming-soon" className="social-link"><i className="fa-brands fa-facebook-f"></i></a>
              <a href="/coming-soon" className="social-link"><i className="fa-brands fa-twitter"></i></a>
              <a href="/coming-soon" className="social-link"><i className="fa-brands fa-instagram"></i></a>
              <a href="/coming-soon" className="social-link"><i className="fa-brands fa-linkedin-in"></i></a>
            </div>
          </div>

          <div className="footer-section">
            <h3>Contact Us</h3>
            <ul className="footer-links">
              <li><a href="mailto:adab.officiall01@gmail.com"><i className="fas fa-envelope"></i> adab.officiall01@gmail.com</a></li>
              <li><a href="#" className="location-link"><i className="fas fa-map-marker-alt"></i> Gujarat, Ahmedabad</a></li>
            </ul>
          </div>

          <div className="footer-section">
            <h3>Download App</h3>
            <div className="app-buttons">
              <a href="/coming-soon" className="app-button">
                <i className="fab fa-google-play"></i>
                <div className="app-button-text">
                  <span>GET IT ON</span>
                  <strong>Google Play</strong>
                </div>
              </a>
              <a href="/coming-soon" className="app-button">
                <i className="fab fa-apple"></i>
                <div className="app-button-text">
                  <span>Download on the</span>
                  <strong>App Store</strong>
                </div>
              </a>
            </div>
          </div>

          <div className="footer-section">
            <h3>Register for Shopkeeper</h3>
            <div className="qr-code-container">
              <img src={registerQrSrc} alt="Scan to Register Your Store" className="qr-code" />
              <p className="qr-code-text">Scan to Register Your Store</p>
            </div>
          </div>
        </div>
        
        <div className="footer-bottom">
          <div className="footer-bottom-content">
            <p>&copy; 2026 ADAB. All rights reserved.</p>
            <div className="footer-bottom-links">
              <a href="/coming-soon">Privacy Policy</a>
              <a href="/coming-soon">Terms of Service</a>
              <a href="/coming-soon">Cookie Policy</a>
            </div>
          </div>
        </div>
      </div>
      <div className="footer-shape"></div>
    </footer>
  );
};

export default Footer;
