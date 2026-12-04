import React, { useState, useEffect, Suspense, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';

// Import 3D Background Component
import Background3DScene from '../components/Background3DScene';
import PhaseB2C from '../components/PhaseB2C';
import PhaseB2B from '../components/PhaseB2B';
import PhaseDrone from '../components/PhaseDrone';
import PortalHubModal from '../components/PortalHubModal';

// Import Swiper React components and styles
import { Swiper, SwiperSlide } from 'swiper/react';
import { Autoplay, EffectCoverflow, Pagination, Navigation } from 'swiper/modules';
import 'swiper/css';
import 'swiper/css/effect-coverflow';
import 'swiper/css/pagination';
import 'swiper/css/navigation';

// Import smooth animations
import '../assets/css/smooth-animations.css';

// Import only the images needed for THIS page
import heroRightImg from '../assets/images/hero-right.png';
import aboutShopOwnerImg from '../assets/images/About-ADAB-shop-owner.png';
import whyAdabShopImg from '../assets/images/Why-ADAB-Shop.png';
import whyAdabCustomerImg from '../assets/images/Why-ADAB-customer.png';
import testimonialsImg from '../assets/images/testomonials.jpg';

// --- API Configuration ---
const API_BASE_URL = "https://adab-server-tp-1.onrender.com/api";

// --- Static Data (Defined outside the component) ---
const testimonialData = [
    {
        name: 'Raj Patel',
        title: 'Fresh Mart Owner',
        text: "Since joining ADAB, my store's daily orders have increased by 40%. The platform is incredibly easy to use, and the support team is always there when I need them.",
        rating: 5,
        img: testimonialsImg
    },
    {
        name: 'Priya Shah',
        title: 'Family Grocers',
        text: 'ADAB has transformed my traditional grocery store into a digital success. I can now reach customers I never could before, and my business is thriving.',
        rating: 4.5,
        img: testimonialsImg
    },
    {
        name: 'Ahmed Khan',
        title: 'Super Market Owner',
        text: 'The analytics and inventory management features have revolutionized how I run my store. My profits have increased significantly since joining ADAB.',
        rating: 5,
        img: testimonialsImg
    },
    {
        name: 'Neha Verma',
        title: 'Organic Store Owner',
        text: "ADAB's delivery tracking and customer management system have streamlined my operations completely. I've reduced my workload by 50% while doubling my revenue!",
        rating: 5,
        img: testimonialsImg
    },
    {
        name: 'Sanjay Gupta',
        title: 'Grocery Store Owner',
        text: 'The digital transformation with ADAB was seamless. My customers love the convenience, and I\'ve seen a 60% increase in repeat customers. Best decision for my business!',
        rating: 5,
        img: testimonialsImg
    },
    {
        name: 'Kavya Sharma',
        title: 'Fresh Produce Vendor',
        text: "ADAB's marketing tools and promotional features have helped me attract new customers daily. My monthly sales have tripled since I joined the platform.",
        rating: 4.5,
        img: testimonialsImg
    },
    {
        name: 'Rohit Mehta',
        title: 'Convenience Store Owner',
        text: 'From order management to payment processing, ADAB handles everything efficiently. I can now focus on growing my business instead of managing operations.',
        rating: 5,
        img: testimonialsImg
    }
];

const faqData = [
    { q: 'How do I register my store on ADAB?', a: 'Registration is simple! Click on "Register Your Shop", fill in your store details, upload required documents, and our team will verify your information within 24 hours.' },
    { q: 'What are the charges for using ADAB?', a: "ADAB operates on a commission-based model. There's no registration fee or monthly charges. We only take a small percentage of successful orders processed through our platform." },
    { q: 'How do I manage my inventory?', a: 'Our easy-to-use dashboard lets you add, update, and track your inventory in real-time. You can also set up automatic alerts for low stock items and generate inventory reports.' },
    { q: 'How do payments work?', a: 'We support multiple payment methods including UPI, cards, and cash on delivery. Payments are processed securely and transferred to your linked bank account within 24-48 hours.' }
];

const appScreenshots = [
    { file: 'Splash Screen.jpg', title: 'Splash Screen' },
    { file: 'Home.jpg', title: 'Home Screen' },
    { file: 'Enhance Design with Color.jpg', title: 'Color Themes' },
    { file: 'Manage Order Pending.jpg', title: 'Manage Orders' },
    { file: 'Schedule Orders.jpg', title: 'Schedule Orders' },
    { file: 'Chats.jpg', title: 'Chats' },
    { file: 'Add offer.jpg', title: 'Add Offer' }
];

const instagramReels = [
    {
        id: 'adab-featured',
        linkUrl: 'https://www.instagram.com/p/DQvqJ6ykwqQ/',
        title: 'Latest on Instagram',
        subtitle: 'Fresh updates from ADAB',
        badge: 'Featured',
        accent: '#FDE3CC',
        accentStrong: '#F58D3A',
        icon: 'fa-play'
    },
    {
        id: 'adab-reel-01',
        linkUrl: 'https://www.instagram.com/reel/DQjQ7KwE2NR/',
        title: 'ADAB Reel',
        subtitle: 'Quick highlights',
        badge: 'New',
        accent: '#E3F4D5',
        accentStrong: '#79B94A',
        icon: 'fa-store'
    },
    {
        id: 'adab-reel-02',
        linkUrl: 'https://www.instagram.com/reel/DQCY4cmkzK1/',
        title: 'ADAB Reel',
        subtitle: 'Community update',
        badge: 'New',
        accent: '#FFF0C9',
        accentStrong: '#F2B553',
        icon: 'fa-users'
    },
    {
        id: 'adab-reel-03',
        linkUrl: 'https://www.instagram.com/reel/DP6TwjQk3Qw/',
        title: 'ADAB Reel',
        subtitle: 'Behind the scenes',
        badge: 'New',
        accent: '#EAF6DF',
        accentStrong: '#6FB34A',
        icon: 'fa-gift'
    },
    {
        id: 'adab-reel-04',
        linkUrl: 'https://www.instagram.com/reel/DP3uscLDW1r/',
        title: 'ADAB Reel',
        subtitle: 'Store spotlight',
        badge: 'New',
        accent: '#FCE0CD',
        accentStrong: '#F58220',
        icon: 'fa-camera'
    }
];

const renderStars = (rating) => {
    const fullStars = Math.floor(rating);
    const hasHalfStar = rating % 1 !== 0;
    const stars = [];

    for (let i = 0; i < fullStars; i++) {
        stars.push(<i className="fas fa-star" key={`star-${i}`}></i>);
    }
    if (hasHalfStar) {
        stars.push(<i className="fas fa-star-half-alt" key="half-star"></i>);
    }
    return stars;
};

const getInstagramShortcode = (linkUrl) => {
    if (!linkUrl) return null;
    const match = linkUrl.match(/instagram\.com\/(?:p|reel)\/([^/]+)/i);
    return match ? match[1] : null;
};

const getLocalInstagramImage = (linkUrl) => {
    const shortcode = getInstagramShortcode(linkUrl);
    return shortcode ? `/instagram/${shortcode}.jpg` : null;
};

// --- Home Component ---

const Home = () => {
    const navigate = useNavigate();
    const [activeTab, setActiveTab] = useState('screenshots');
    const [activeFaq, setActiveFaq] = useState(null);
    const [videoReady, setVideoReady] = useState(false);
    const [videoFailed, setVideoFailed] = useState(false);
    const [isPlaying, setIsPlaying] = useState(false);
    const [isPortalModalOpen, setPortalModalOpen] = useState(false);
    const videoRef = useRef(null);
    const videoWrapperRef = useRef(null);

    const openPortalModal = () => setPortalModalOpen(true);
    const closePortalModal = () => setPortalModalOpen(false);

    // State for API data (default values used as fallback)
    const [shopCount, setShopCount] = useState('500+');
    const [customerCount, setCustomerCount] = useState('10K+');

    // --- Core API Logic with Fix for Nested Data Structure ---
    useEffect(() => {
        // Function to format the number (handles string/number input)
        const formatStatNumber = (num) => {
            const parsedNum = parseInt(num, 10);
            if (isNaN(parsedNum) || parsedNum < 0) return null;
            
            if (parsedNum >= 10000) {
                // e.g., 10250 -> 10K+
                return `${Math.floor(parsedNum / 1000)}K+`;
            }
            if (parsedNum >= 1000) {
                 // e.g., 1500 -> 1.5K+
                return `${(parsedNum / 1000).toFixed(1)}K+`;
            }
            return `${parsedNum}+`; // e.g., 55 -> 55+
        };

        const fetchStats = async () => {
            try {
                const [shopResponse, customerResponse] = await axios.all([
                    axios.get(`${API_BASE_URL}/home/numberofshop`),
                    axios.get(`${API_BASE_URL}/home/numberofcutomer`)
                ]);

                const shopData = shopResponse.data;
                const customerData = customerResponse.data;
                
                // --- FIX APPLIED HERE: Accessing the nested 'data.count' ---
                const rawShopCount = shopData?.data?.count;
                const rawCustomerCount = customerData?.data?.count;

                const formattedShopCount = formatStatNumber(rawShopCount);
                const formattedCustomerCount = formatStatNumber(rawCustomerCount);

                if (formattedShopCount) {
                    setShopCount(formattedShopCount);
                }
                if (formattedCustomerCount) {
                    setCustomerCount(formattedCustomerCount);
                }
                
            } catch (error) {
                // Log the error to the console for debugging
                console.error("Failed to fetch stats from API. Check CORS/Server:", error);
            }
        };

        fetchStats();
    }, []);

    // --- Rest of the React Logic (Unchanged) ---

    // Lazy load images for better performance
    useEffect(() => {
        const images = document.querySelectorAll('img[loading="lazy"]');
        images.forEach(img => {
            if (img.complete) {
                img.classList.add('loaded');
            } else {
                img.addEventListener('load', () => {
                    img.classList.add('loaded');
                });
            }
        });
    }, [activeTab]);

    // Intersection Observer for animations with smooth scroll handling
    useEffect(() => {
        document.body.classList.add('js-enabled');
        document.documentElement.style.scrollBehavior = 'smooth';

        const dividerIcon = document.querySelector('.divider-icon');
        const benefitsContainer = document.querySelector('.benefits-container');
        let ticking = false;

        const handleDividerScroll = () => {
            if (!dividerIcon || !benefitsContainer) return;
            const containerRect = benefitsContainer.getBoundingClientRect();
            const containerHeight = containerRect.height;
            const viewportHeight = window.innerHeight;
            let progress = 0;
            if (containerRect.top < viewportHeight && containerRect.bottom > 0) {
                progress = Math.max(0, Math.min(1, (viewportHeight - containerRect.top) / (containerHeight + viewportHeight)));
            }
            const iconPosition = progress * 80;
            dividerIcon.style.transform = `translateY(${iconPosition}%)`;
            if (progress > 0) {
                dividerIcon.classList.add('animate-position');
            }
            ticking = false;
        };

        const requestDividerTick = () => {
            if (!ticking) {
                requestAnimationFrame(handleDividerScroll);
                ticking = true;
            }
        };

        const observer = new IntersectionObserver(
            (entries) => {
                entries.forEach((entry) => {
                    if (entry.isIntersecting) {
                        requestAnimationFrame(() => {
                            entry.target.classList.add('active');
                        });
                        if (entry.target.classList.contains('benefits-container')) {
                            const benefitItems = entry.target.querySelectorAll('.benefit-item');
                            benefitItems.forEach((item, index) => {
                                setTimeout(() => {
                                    requestAnimationFrame(() => {
                                        item.classList.add('animate');
                                    });
                                }, index * 80);
                            });
                        }
                        if (entry.target.classList.contains('about-section')) {
                            requestAnimationFrame(() => {
                                entry.target.classList.add('animate');
                                const aboutContent = entry.target.querySelector('.about-content');
                                if (aboutContent) {
                                    aboutContent.classList.add('animate');
                                }
                            });
                            const aboutImage = entry.target.querySelector('.about-image');
                            if (aboutImage) {
                                setTimeout(() => {
                                    requestAnimationFrame(() => {
                                        aboutImage.classList.add('animate');
                                    });
                                }, 200);
                            }
                            const featureItems = entry.target.querySelectorAll('.feature-item');
                            featureItems.forEach((item, index) => {
                                setTimeout(() => {
                                    requestAnimationFrame(() => {
                                        item.classList.add('animate');
                                    });
                                }, index * 150);
                            });
                        }
                    }
                });
            },
            {
                threshold: [0, 0.1, 0.2],
                rootMargin: '50px'
            }
        );

        const revealElements = document.querySelectorAll('.reveal');
        const aboutSection = document.querySelector('.about-section');
        revealElements.forEach((el) => observer.observe(el));
        if (aboutSection) observer.observe(aboutSection);

        window.addEventListener('scroll', requestDividerTick, { passive: true });
        handleDividerScroll();

        return () => {
            revealElements.forEach((el) => observer.unobserve(el));
            if (aboutSection) observer.unobserve(aboutSection);
            window.removeEventListener('scroll', requestDividerTick);
            document.body.classList.remove('js-enabled');
            document.documentElement.style.scrollBehavior = '';
        };
    }, []);

    const handleFaqToggle = (index) => {
        setActiveFaq(activeFaq === index ? null : index);
    };

    const handleTogglePlay = () => {
        const video = videoRef.current;
        if (!video) return;
        if (video.paused || video.ended) {
            video.play();
        } else {
            video.pause();
        }
    };

    const handleFullscreen = () => {
        const video = videoRef.current;
        const wrapper = videoWrapperRef.current;
        if (!video) return;

        const fullscreenElement =
            document.fullscreenElement ||
            document.webkitFullscreenElement ||
            document.mozFullScreenElement ||
            document.msFullscreenElement;

        if (fullscreenElement) {
            if (document.exitFullscreen) {
                document.exitFullscreen();
            } else if (document.webkitExitFullscreen) {
                document.webkitExitFullscreen();
            } else if (document.mozCancelFullScreen) {
                document.mozCancelFullScreen();
            } else if (document.msExitFullscreen) {
                document.msExitFullscreen();
            }
            return;
        }

        const target = wrapper || video;
        if (target.requestFullscreen) {
            target.requestFullscreen();
        } else if (target.webkitRequestFullscreen) {
            target.webkitRequestFullscreen();
        } else if (target.mozRequestFullScreen) {
            target.mozRequestFullScreen();
        } else if (target.msRequestFullscreen) {
            target.msRequestFullscreen();
        } else if (video.webkitEnterFullscreen) {
            video.webkitEnterFullscreen();
        }
    };

    return (
        <>
            {/* 3D Background */}
            <div className="background-3d-wrapper">
                <Suspense fallback={null}>
                    <Background3DScene />
                </Suspense>
            </div>

            {/* Hero Section */}
            <section className="hero-section-wrapper">
                <div className="hero_section">
                    <div className="hero_content flex">
                        <div className="badge">Empowering Local Businesses 🏪</div>
                        <h2 className="animate-text">Connect with<br /><span className="highlight">Local Stores</span><br />Shop Smarter.</h2>
                        <p>ADAB brings your neighborhood grocery stores online, making shopping convenient for customers while helping local store owners grow their business digitally. Join the movement to support and strengthen your local community.</p>
                        <div className="cta-group">
                            <button className="primary-btn" onClick={openPortalModal}>Register Your Store <i className="fas fa-store"></i></button>
                            <button className="secondary-btn-home" onClick={openPortalModal}><span>Start Shopping</span></button>
                            <button className="secondary-btn-home" onClick={openPortalModal}><span>Visit B2B Portal</span></button>
                        </div>
                        <div className="stats hero-stats">
                            {/* API से update huye state variables */}
                            <div className="stat-item hero-stat-item"><span className="stat-number">{shopCount}</span><span className="stat-label">Local Stores</span></div>
                            <div className="stat-item hero-stat-item"><span className="stat-number">{customerCount}</span><span className="stat-label">Happy Customers</span></div>
                            <div className="stat-item hero-stat-item"><span className="stat-number hero-stat-no">5+</span><span className="stat-label">Cities</span></div>
                        </div>
                    </div>
                    <div className="hero-image-container">
                        <img src={heroRightImg} alt="Delivery person on a scooter" className="floating" />
                        <div className="background-shape"></div>
                    </div>
                </div>
            </section>

            {/* Phase Sections */}
            <section className="phases-section">
                <div className="phases-content-wrapper">
                    <div className="section-header reveal">
                        <span className="section-badge">Roadmap</span>
                        <h2>ADAB <span className="highlight">Phases</span></h2>
                        <p className="phases-description">B2C launch, B2B operations, and drone delivery in one unified view.</p>
                    </div>
                    <div className="phases-grid">
                        <PhaseB2C />
                        <PhaseB2B />
                        <PhaseDrone />
                    </div>
                </div>
            </section>

            {/* About Section */}
            <section className="about-section-wrapper">
                <section className="about-section reveal">
                    <div className="about-content">
                        <div className="section-header hero-header">
                            <span className="section-badge">Our Mission</span>
                                <h2>About <span className="highlight">ADAB</span></h2>
                        </div>
                        <div className="about-grid">
                            <div className="about-text">
                                <p className="mission-text">Empowering local grocery stores in the digital age while making shopping convenient for everyone.</p>
                                <div className="about-features">
                                    <div className="feature-item"><div className="feature-icon"><i className="fas fa-store"></i></div><div className="feature-content"><h3>For Store Owners</h3><p>We help local grocery stores digitize their business, reach more customers, and grow their revenue through our innovative platform.</p></div></div>
                                    <div className="feature-item"><div className="feature-icon"><i className="fas fa-users"></i></div><div className="feature-content"><h3>For Community</h3><p>Supporting local businesses strengthens our communities, preserves neighborhood character, and keeps money within our local economy.</p></div></div>
                                    <div className="feature-item"><div className="feature-icon"><i className="fas fa-mobile-alt"></i></div><div className="feature-content"><h3>Easy to Use</h3><p>Our user-friendly platform makes it simple for both store owners and customers to connect, order, and manage their shopping needs.</p></div></div>
                                </div>
                            </div>
                            <div className="about-image">
                                <img src={aboutShopOwnerImg} alt="Local store owner using ADAB app" />
                                <div className="image-shape"></div>
                                <div className="stats-card">
                                    <div className="stat-row"><i className="fas fa-shopping-basket"></i><div className="stat-content"><h4>15K+</h4><p>Daily Orders</p></div></div>
                                    {/* API se update huye state variables */}
                                    <div className="stat-row"><i className="fas fa-store-alt"></i><div className="stat-content"><h4>{shopCount}</h4><p>Local Stores</p></div></div>
                                </div>
                            </div>
                        </div>
                    </div>
                </section>
            </section>

            {/* Why Use ADAB Section (No change) */}
            <section className="why-section">
                <div className="why-content-wrapper">
                    <div className="section-header reveal">
                        <span className="section-badge">Benefits</span>
                        <h2>Why Use <span className="highlight">ADAB</span>?</h2>
                    </div>
                    <div className="benefits-container reveal">
                        <div className="benefit-group store-benefits">
                            <div className="benefit-header"><img src={whyAdabShopImg} alt="Store owner using ADAB" className="benefit-image" /><h3>For Store Owners</h3><p>Transform your local store into a digital success</p></div>
                            <div className="benefits-list">
                                <div className="benefit-item">
                                    <div className="benefit-icon"><i className="fas fa-chart-line" data-fallback="📈"></i></div>
                                    <div className="benefit-content">
                                        <h4>Increased Visibility</h4>
                                        <p>Get discovered by thousands of customers in your area through our platform</p>
                                    </div>
                                </div>
                                <div className="benefit-item">
                                    <div className="benefit-icon"><i className="fas fa-coins" data-fallback="💰"></i></div>
                                    <div className="benefit-content">
                                        <h4>Higher Sales</h4>
                                        <p>Boost your revenue with online orders and expanded customer reach</p>
                                    </div>
                                </div>
                                <div className="benefit-item">
                                    <div className="benefit-icon"><i className="fas fa-hand-holding-usd" data-fallback="💵"></i></div>
                                    <div className="benefit-content">
                                        <h4>Lower Costs</h4>
                                        <p>No hefty commissions or complex tech requirements to get started</p>
                                    </div>
                                </div>
                            </div>
                        </div>
                        <div className="benefits-divider"><div className="divider-line"></div><div className="divider-icon"><i className="fas fa-plus"></i></div></div>
                        <div className="benefit-group customer-benefits">
                            <div className="benefit-header"><img src={whyAdabCustomerImg} alt="Customer using ADAB app" className="benefit-image" /><h3>For Customers</h3><p>Shop smarter while supporting your local community</p></div>
                            <div className="benefits-list">
                                <div className="benefit-item">
                                    <div className="benefit-icon"><i className="fas fa-heart" data-fallback="❤️"></i></div>
                                    <div className="benefit-content">
                                        <h4>Support Local</h4>
                                        <p>Help your neighborhood thrive by supporting local businesses</p>
                                    </div>
                                </div>
                                <div className="benefit-item">
                                    <div className="benefit-icon"><i className="fas fa-truck" data-fallback="🚚"></i></div>
                                    <div className="benefit-content">
                                        <h4>Quick Delivery</h4>
                                        <p>Get your groceries delivered fast from stores near you</p>
                                    </div>
                                </div>
                                <div className="benefit-item">
                                    <div className="benefit-icon"><i className="fas fa-tags" data-fallback="🏷️"></i></div>
                                    <div className="benefit-content">
                                        <h4>Better Prices</h4>
                                        <p>Enjoy competitive prices without platform markups</p>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                    <div className="benefits-cta cta-reveal reveal">
                        <div className="cta-card enhanced-cta-card">
                            <i className="fas fa-store floating-icon icon-1"></i><i className="fas fa-shopping-cart floating-icon icon-2"></i><i className="fas fa-mobile-alt floating-icon icon-3"></i><i className="fas fa-tag floating-icon icon-4"></i>
                            <div className="cta-content enhanced-cta-content"><h3>Ready to Get Started?</h3><p>Join the digital transformation of local grocery shopping</p></div>
                            <div className="cta-buttons enhanced-cta-buttons">
                                <button className="primary-btn" onClick={() => navigate('/register')}>Register Your Store <i className="fas fa-arrow-right"></i></button>
                                <button className="secondary-btn"><span>Start Shopping</span></button>
                            </div>
                        </div>
                    </div>
                </div>
            </section>
            
            {/* App Showcase Section (No change) */}
            <section className="app-showcase">
                <div className="showcase-content-wrapper">
                    <div className="section-header reveal">
                        <span className="section-badge">Preview</span>
                        <h2>See <span className="highlight">ADAB</span> in Action</h2>
                    </div>
                    <div className="showcase-container">
                        <div className="showcase-tabs reveal">
                            <button className={`tab-btn ${activeTab === 'screenshots' ? 'active' : ''}`} onClick={() => setActiveTab('screenshots')}><i className="fas fa-mobile-alt"></i> App Screenshots</button>
                            <button className={`tab-btn ${activeTab === 'video' ? 'active' : ''}`} onClick={() => setActiveTab('video')}><i className="fas fa-play-circle"></i> Watch Demo</button>
                        </div>
                        <div className="showcase-content-wrapper">
                            <div
                                className={`tab-content ${activeTab === 'screenshots' ? 'active' : ''}`}
                                id="screenshots"
                                style={{ display: activeTab === 'screenshots' ? 'block' : 'none' }}
                            >
                                <div className="screenshot-slider reveal">
                                    <div className="phone-frame">
                                    <Swiper
                                        className="slider-container"
                                        modules={[Pagination, Autoplay]}
                                        pagination={{ 
                                            clickable: true,
                                            dynamicBullets: true 
                                        }}
                                        autoplay={{ 
                                            delay: 4000,
                                            disableOnInteraction: false 
                                        }}
                                        loop={true}
                                        spaceBetween={0}
                                        slidesPerView={1}
                                        effect="slide"
                                    >
                                            {appScreenshots.map((screen) => (
                                                <SwiperSlide key={screen.file}>
                                                    <div className="screenshot-slide">
                                                        <img
                                                            src={`${import.meta.env.BASE_URL}${encodeURIComponent(screen.file)}`}
                                                            alt={screen.title}
                                                            loading="lazy"
                                                        />
                                                    </div>
                                                </SwiperSlide>
                                            ))}
                                        </Swiper>
                                    </div>
                                    <div className="screenshot-info">
                                        <h3>ADAB Mobile App</h3>
                                        <p>Experience seamless grocery shopping with our intuitive mobile application</p>
                                    </div>
                                </div>
                            </div>
                            <div
                                className={`tab-content ${activeTab === 'video' ? 'active' : ''}`}
                                id="video"
                                style={{ display: activeTab === 'video' ? 'block' : 'none' }}
                            >
                                <div className="video-container">
                                <div className="video-wrapper" ref={videoWrapperRef}>
                                        {!videoReady && !videoFailed && (
                                            <img
                                                src={heroRightImg}
                                                alt="Video placeholder"
                                                className="video-thumbnail"
                                                style={{ minHeight: '300px', objectFit: 'cover' }}
                                            />
                                        )}
                                        {!videoFailed && (
                                            <video
                                                className="video-thumbnail"
                                                ref={videoRef}
                                                src="/video.mp4"
                                                poster={heroRightImg}
                                                controls
                                                preload="metadata"
                                                playsInline
                                                muted
                                                style={{
                                                    minHeight: '300px',
                                                    backgroundColor: '#000',
                                                    display: videoFailed ? 'none' : 'block'
                                                }}
                                                onLoadedData={() => setVideoReady(true)}
                                                onPlay={() => setIsPlaying(true)}
                                                onPause={() => setIsPlaying(false)}
                                                onEnded={() => setIsPlaying(false)}
                                                onError={() => {
                                                    setVideoFailed(true);
                                                    setVideoReady(false);
                                                }}
                                            >
                                                <source src="/video.mp4" type="video/mp4" />
                                                <source src={`${import.meta.env.BASE_URL}video.mp4`} type="video/mp4" />
                                                Your browser does not support the video tag.
                                            </video>
                                        )}
                                    </div>
                                    <div className="video-controls">
                                        <button
                                            type="button"
                                            className="video-control-btn"
                                            onClick={handleTogglePlay}
                                            disabled={videoFailed}
                                        >
                                            <i className={`fas ${isPlaying ? 'fa-pause' : 'fa-play'}`}></i>
                                            {isPlaying ? 'Pause' : 'Play'}
                                        </button>
                                        <button
                                            type="button"
                                            className="video-control-btn fullscreen"
                                            onClick={handleFullscreen}
                                            disabled={videoFailed}
                                        >
                                            <i className="fas fa-expand"></i>
                                            Fullscreen
                                        </button>
                                    </div>
                                    <a
                                        className="video-fallback always-visible"
                                        href="/video.mp4"
                                        target="_blank"
                                        rel="noopener noreferrer"
                                    >
                                        <i className="fas fa-play-circle"></i>
                                        <span>Tap here if the video doesn’t load</span>
                                    </a>
                                </div>
                            </div>
                        </div>
                    </div>
                    </div>
            </section>

            {/* Testimonials Section (No change) */}
            <section className="testimonials">
                <div className="testimonials-content-wrapper">
                    <div className="section-header reveal">
                        <span className="section-badge">Success Stories</span>
                        <h2>What Store Owners <span className="highlight">Say</span></h2>
                    </div>
                    <Swiper
                        effect={'coverflow'}
                        grabCursor={true}
                        centeredSlides={true}
                        slidesPerView={1}
                        loop={true}
                        autoplay={{ delay: 3500, disableOnInteraction: false }}
                        coverflowEffect={{ rotate: 0, stretch: 0, depth: 100, modifier: 2, slideShadows: false }}
                        pagination={{ el: '.swiper-pagination', clickable: true }}
                        modules={[Autoplay, EffectCoverflow, Pagination]}
                        className="testimonials-slider reveal"
                        breakpoints={{ 768: { slidesPerView: 2, spaceBetween: 30 }, 1024: { slidesPerView: 3, spaceBetween: 30 } }} >
                        
                        {testimonialData.map((testimonial, index) => (
                            <SwiperSlide key={index}>
                                <div className="testimonial-card">
                                    <div className="quote-icon"><i className="fas fa-quote-right"></i></div>
                                    <p className="testimonial-text">{testimonial.text}</p>
                                    <div className="testimonial-author">
                                        <img src={testimonial.img} alt={testimonial.name} className="author-image" />
                                        <div className="author-info">
                                            <h4>{testimonial.name}</h4>
                                            <p>{testimonial.title}</p>
                                            <div className="rating">
                                                {renderStars(testimonial.rating)}
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </SwiperSlide>
                        ))}
                        
                        <div className="swiper-pagination"></div>
                    </Swiper>
                </div>
            </section>

            {/* FAQ Section (No change) */}
            <section className="faq-section">
                <div className="faq-content-wrapper">
                    <div className="section-header faq-animate reveal">
                        <span className="section-badge">FAQ</span>
                        <h2>Frequently Asked <span className="highlight">Questions</span></h2>
                    </div>
                    <div className="faq-container faq-animate reveal">
                        {faqData.map((faq, index) => (
                            <div className={`faq-item ${activeFaq === index ? 'active' : ''}`} key={index}>
                                <div className="faq-question" onClick={() => handleFaqToggle(index)}>
                                    <h3>{faq.q}</h3>
                                    <button className="toggle-btn"><i className="fas fa-plus"></i></button>

                                </div>
                                <div className="faq-answer"><p>{faq.a}</p></div>
                            </div>
                        ))}
                    </div>
                </div>
            </section>

            {/* Instagram Reels Section */}
            <section className="instagram-reels-section instagram-hub">
                <div className="reels-content-wrapper">
                    <div className="instagram-hub__top instagram-hub__top--simple">
                        <h2 className="instagram-hub__heading">Follow us on Instagram</h2>
                    </div>
                    <Swiper
                        className="instagram-hub__slider"
                        modules={[Pagination, Navigation, Autoplay]}
                        grabCursor={true}
                        loop={true}
                        centeredSlides={true}
                        autoplay={{ delay: 4500, disableOnInteraction: false }}
                        pagination={{ clickable: true }}
                        navigation
                        spaceBetween={24}
                        slidesPerView={1.1}
                        breakpoints={{
                            640: { slidesPerView: 1.6, spaceBetween: 24 },
                            900: { slidesPerView: 2.2, spaceBetween: 28, centeredSlides: false },
                            1200: { slidesPerView: 3, spaceBetween: 32, centeredSlides: false }
                        }}
                    >
                        {instagramReels.map((reel) => {
                            const reelLink = reel.linkUrl;
                            const reelImage = getLocalInstagramImage(reelLink);

                            return (
                                <SwiperSlide key={reel.id}>
                                    <article
                                        className={`instagram-phone-card ${
                                            reelImage ? 'instagram-phone-card--image' : ''
                                        }`}
                                        style={{
                                            '--card-accent': reel.accent,
                                            '--card-accent-strong': reel.accentStrong,
                                            ...(reelImage
                                                ? {
                                                      '--card-image': `url("${reelImage}")`
                                                  }
                                                : {})
                                        }}
                                    >
                                        <div className="instagram-phone-card__screen">
                                            <span className="instagram-phone-card__notch"></span>
                                            <div className="instagram-phone-card__art">
                                                <span className="instagram-phone-card__badge">
                                                    <i className="fab fa-instagram"></i>
                                                    {reel.badge}
                                                </span>
                                                <span className="instagram-phone-card__icon">
                                                    <i className={`fas ${reel.icon}`}></i>
                                                </span>
                                                <p className="instagram-phone-card__tap">Tap to open on Instagram</p>
                                            </div>
                                            <a
                                                className="instagram-phone-card__overlay"
                                                href={reelLink}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                aria-label={`Open ${reel.title} on Instagram`}
                                            ></a>
                                        </div>
                                        <div className="instagram-phone-card__panel">
                                            <h3>{reel.title}</h3>
                                            <p>{reel.subtitle}</p>
                                            <a
                                                className="instagram-phone-card__cta"
                                                href={reelLink}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                            >
                                                Open on Instagram <i className="fas fa-arrow-right"></i>
                                            </a>
                                        </div>
                                    </article>
                                </SwiperSlide>
                            );
                        })}
                    </Swiper>
                </div>
            </section>
            {/* Portal Hub Modal — triggered by hero & header CTAs */}
            <PortalHubModal isOpen={isPortalModalOpen} onClose={closePortalModal} />
        </>
    );
};


export default Home;
