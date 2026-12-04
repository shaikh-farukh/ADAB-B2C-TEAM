import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';

const B2C_FEATURES = [
  {
    icon: 'fa-cash-register',
    title: 'In-Store POS & Billing',
    desc: 'Fast walk-in checkout synced with your live ADAB Shop Portal inventory.',
    items: ['Barcode & SKU quick scan', 'Cash, UPI & card split payments', 'Instant digital & thermal receipts']
  },
  {
    icon: 'fa-shopping-bag',
    title: 'Orders Management',
    desc: 'Real-time incoming B2C order queue with instant status updates.',
    items: ['Accept, pack & ready-for-pickup flow', 'Order history, search & status filters', 'Automated customer notifications']
  },
  {
    icon: 'fa-shipping-fast',
    title: 'Fulfillment & Delivery',
    desc: 'Streamlined dispatch from store shelf to customer doorstep.',
    items: ['Delivery partner assignment', 'Pickup vs. doorstep delivery modes', 'Live fulfillment tracking']
  },
  {
    icon: 'fa-boxes',
    title: 'Catalog & Listings',
    desc: 'Complete control over your store products, variants, and stock.',
    items: ['Create & edit product listings', 'Manage units, variants & stock', 'Category & image management']
  },
  {
    icon: 'fa-tags',
    title: 'Dynamic Pricing & Offers',
    desc: 'Flexible pricing tools to boost local conversions and repeat buys.',
    items: ['MRP & selling price controls', 'Store-level discounts & deals', 'Instant price sync across POS & app']
  },
  {
    icon: 'fa-wallet',
    title: 'Finance & Payouts',
    desc: 'Transparent earnings, settlements, and revenue breakdown.',
    items: ['Daily sales & payout ledger', 'Commission & tax summary', 'Settlement history & reports']
  },
  {
    icon: 'fa-store',
    title: 'Seller Profile & Storefront',
    desc: 'Configure your digital storefront and business identity.',
    items: ['Store hours & delivery radius', 'KYC & bank account settings', 'Verified seller badge & branding']
  }
];

const B2B_FEATURES = [
  {
    icon: 'fa-cubes',
    title: 'Bulk Ordering & Quick Reorder',
    desc: 'High-volume wholesale procurement built for restaurants, offices, and retailers.',
    items: ['MOQ & wholesale pack-size support', 'One-click repeat order templates', 'High-volume cart management']
  },
  {
    icon: 'fa-handshake',
    title: 'Partner & Tiered Pricing',
    desc: 'Custom negotiated rate cards tailored to each B2B buyer.',
    items: ['Volume-based price slabs', 'Contract & partner-specific rates', 'Real-time quote & margin visibility']
  },
  {
    icon: 'fa-sitemap',
    title: 'Enterprise Purchase Workflows',
    desc: 'Structured procurement with multi-branch and role-based controls.',
    items: ['Multi-branch delivery addresses', 'Manager approval & PO tracking', 'Department-level order history']
  },
  {
    icon: 'fa-calendar-check',
    title: 'Credit Terms & Due Dates',
    desc: 'Flexible B2B credit management with clear payment timelines.',
    items: ['Net-15 / Net-30 credit limits', 'Automated due-date tracking', 'Outstanding balance & limit alerts']
  },
  {
    icon: 'fa-file-invoice-dollar',
    title: 'GST Invoicing & Statements',
    desc: 'Compliance-ready billing and downloadable financial records.',
    items: ['Auto-generated GST invoices', 'Downloadable PDF invoice & receipts', 'Monthly account statements']
  },
  {
    icon: 'fa-warehouse',
    title: 'Dedicated B2B Catalog',
    desc: 'Curated wholesale catalog with live supplier availability.',
    items: ['Case, carton & bulk unit listings', 'Supplier-specific SKU mapping', 'Scheduled recurring supply']
  }
];

const Features = () => {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('all');

  // Intersection Observer for animations
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('active');
          }
        });
      },
      { threshold: 0.1 }
    );

    const revealElements = document.querySelectorAll('.reveal');
    revealElements.forEach((el) => observer.observe(el));

    return () => revealElements.forEach((el) => observer.unobserve(el));
  }, [activeTab]);

  return (
    <>
      {/* Hero Section */}
      <section className="features-hero">
        <div className="features-hero-content">
          <span className="badge">ADAB Shop Portal &amp; B2B Standalone</span>
          <h1>Everything You Need for <span className="highlight-page">B2C Retail</span> &amp; <span className="highlight-page">B2B Wholesale</span></h1>
          <p>Explore every feature and option across ADAB Shop Portal (B2C) and ADAB B2B Standalone.</p>
          <div style={{ display: 'flex', gap: '12px', justifyContent: 'center', marginTop: '24px', flexWrap: 'wrap' }}>
            <button
              className={activeTab === 'all' ? 'primary-btn' : 'secondary-btn'}
              onClick={() => setActiveTab('all')}
            >
              All Features
            </button>
            <button
              className={activeTab === 'b2c' ? 'primary-btn' : 'secondary-btn'}
              onClick={() => setActiveTab('b2c')}
            >
              B2C Shop Portal
            </button>
            <button
              className={activeTab === 'b2b' ? 'primary-btn' : 'secondary-btn'}
              onClick={() => setActiveTab('b2b')}
            >
              B2B Standalone
            </button>
          </div>
        </div>
      </section>

      {/* B2C Shop Portal Section */}
      {(activeTab === 'all' || activeTab === 'b2c') && (
        <section className="features-grid-section">
          <div style={{ textAlign: 'center', marginBottom: '32px' }}>
            <span className="badge">B2C • ADAB-Shop-Portal</span>
            <h2 style={{ marginTop: '10px' }}>B2C Shop Portal Features</h2>
          </div>
          <div className="features-grid">
            {B2C_FEATURES.map((feat) => (
              <div className="feature-card" key={feat.title}>
                <div className="feature-icon"><i className={`fas ${feat.icon}`}></i></div>
                <h3>{feat.title}</h3>
                <p>{feat.desc}</p>
                <ul className="feature-list">
                  {feat.items.map((item) => (
                    <li key={item}><i className="fas fa-check"></i> {item}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* B2B Standalone Section */}
      {(activeTab === 'all' || activeTab === 'b2b') && (
        <section className="features-grid-section">
          <div style={{ textAlign: 'center', marginBottom: '32px' }}>
            <span className="badge">B2B • ADAB B2B Standalone</span>
            <h2 style={{ marginTop: '10px' }}>B2B Wholesale &amp; Enterprise Features</h2>
          </div>
          <div className="features-grid">
            {B2B_FEATURES.map((feat) => (
              <div className="feature-card" key={feat.title}>
                <div className="feature-icon"><i className={`fas ${feat.icon}`}></i></div>
                <h3>{feat.title}</h3>
                <p>{feat.desc}</p>
                <ul className="feature-list">
                  {feat.items.map((item) => (
                    <li key={item}><i className="fas fa-check"></i> {item}</li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Join Us Section */}
      <section className="join-section reveal">
        <div className="join-content reveal">
          <h2 className="reveal">Ready to Get Started</h2>
          <p className="reveal">Join thousands of successful store owners on ADAB</p>
          <div className="join-buttons">
            <button className="primary-btn" onClick={() => navigate('/register')}>Get Started Now</button>
            <button className="secondary-btn" onClick={() => navigate('/coming-soon')}>
              <span>Talk to Sales</span>
            </button>
          </div>
        </div>
      </section>
    </>
  );
};

export default Features;
