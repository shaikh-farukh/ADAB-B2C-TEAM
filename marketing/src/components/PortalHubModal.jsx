import React from 'react';

const PortalHubModal = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  // Resolve Portal URLs dynamically based on local/production host
  const getPortalUrls = () => {
    const hostname = window.location.hostname;
    const origin = window.location.origin;
    
    const isLocal = hostname === 'localhost' || hostname === '127.0.0.1';
    if (isLocal) {
      return {
        shop: 'http://localhost:3001',
        client: 'http://localhost:5001',
        admin: 'http://localhost:3000',
        b2b: 'https://adab-frontend-b-b.onrender.com',
      };
    }

    // If running under a custom domain (like myadab.com) that proxies the applications, use subpaths
    if (!hostname.includes('onrender.com') || hostname.includes('myadab.com')) {
      return {
        shop: `${origin}/shop`,
        client: `${origin}/client`,
        admin: `${origin}/admin`,
        b2b: `${origin}/b2b`,
      };
    }

    // Fallback to direct Render deployment URLs
    return {
      shop: 'https://adab-frontend-shop-1705.onrender.com',
      client: 'https://adab-frontend-client-1705.onrender.com',
      admin: 'https://adab-frontend-admin.onrender.com',
      b2b: 'https://adab-frontend-b-b.onrender.com',
    };
  };

  const urls = getPortalUrls();

  return (
    <div className="portal-modal-overlay" onClick={onClose}>
      <div className="portal-modal-card glass-card reveal active" onClick={(e) => e.stopPropagation()}>
        <button className="portal-modal-close" onClick={onClose} aria-label="Close modal">
          <i className="fas fa-times"></i>
        </button>

        <div className="portal-modal-header">
          <h2 className="text-gradient">Select ADAB Portal</h2>
          <p>Choose where you would like to proceed inside the ADAB Ecosystem</p>
        </div>

        <div className="portal-modal-grid">
          {/* Card 1: Shop Partners */}
          <div className="portal-option-card store-option">
            <div className="option-glow"></div>
            <div className="option-icon-wrapper">
              <i className="fas fa-store"></i>
            </div>
            <h3>Store Partners</h3>
            <p>Manage your local grocery shop, update products, process orders, track daily earnings, and scale your sales.</p>
            <div className="option-actions">
              <a 
                href={urls.shop} 
                target="_blank" 
                rel="noopener noreferrer" 
                className="portal-btn partner-login-btn"
              >
                Log In to Dashboard <i className="fas fa-sign-in-alt"></i>
              </a>
              <a 
                href={`${urls.shop}/#/auth/signup`} 
                target="_blank" 
                rel="noopener noreferrer" 
                className="portal-btn partner-register-btn"
              >
                Onboard New Store <i className="fas fa-arrow-right"></i>
              </a>
            </div>
          </div>

          {/* Card 2: Customers */}
          <div className="portal-option-card customer-option">
            <div className="option-glow"></div>
            <div className="option-icon-wrapper">
              <i className="fas fa-shopping-bag"></i>
            </div>
            <h3>Customers</h3>
            <p>Order fresh farm-to-table groceries, discover local discounts, set recurring schedules, and buy from nearby premium stores.</p>
            <div className="option-actions">
              <a 
                href={urls.client} 
                target="_blank" 
                rel="noopener noreferrer" 
                className="portal-btn client-shop-btn"
              >
                Start Shopping Now <i className="fas fa-shopping-cart"></i>
              </a>
              <a 
                href={`${urls.client}?auth=signup`} 
                target="_blank" 
                rel="noopener noreferrer" 
                className="portal-btn client-register-btn"
              >
                Create Account <i className="fas fa-user-plus"></i>
              </a>
            </div>
          </div>

          {/* Card 3: B2B Clients */}
          <div className="portal-option-card b2b-option">
            <div className="option-glow"></div>
            <div className="option-icon-wrapper">
              <i className="fas fa-handshake"></i>
            </div>
            <h3>B2B Clients</h3>
            <p>Access the B2B portal for business buyers, bulk orders, partner pricing, and enterprise-grade purchase workflows.</p>
            <div className="option-actions">
              <a 
                href={urls.b2b} 
                target="_blank" 
                rel="noopener noreferrer" 
                className="portal-btn client-shop-btn"
              >
                Go to B2B Portal <i className="fas fa-arrow-right"></i>
              </a>
              <a 
                href={`${urls.b2b}/#/auth/signup`} 
                target="_blank" 
                rel="noopener noreferrer" 
                className="portal-btn client-register-btn"
              >
                Register Business <i className="fas fa-user-plus"></i>
              </a>
            </div>
          </div>

          {/* Card 4: Admin Portal */}
          <div className="portal-option-card admin-option">
            <div className="option-glow"></div>
            <div className="option-icon-wrapper">
              <i className="fas fa-user-shield"></i>
            </div>
            <h3>System Admin</h3>
            <p>Access the central command center. Manage users, monitor ecosystem health, and configure platform settings.</p>
            <div className="option-actions">
              <a 
                href={urls.admin} 
                target="_blank" 
                rel="noopener noreferrer" 
                className="portal-btn admin-login-btn"
              >
                Access Console <i className="fas fa-lock"></i>
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default PortalHubModal;
