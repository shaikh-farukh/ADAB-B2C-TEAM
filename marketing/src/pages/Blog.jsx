import { useState } from 'react';

const Blog = () => {
  // Sample blog data
  const [blogs] = useState([
    {
      id: 1,
      image: 'https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?w=800&q=80',
      title: 'Digital Transformation in Retail',
      description: 'Discover how ADAB is revolutionizing the retail industry with cutting-edge digital solutions that empower store owners.',
      date: 'March 15, 2024',
      author: 'ADAB Team',
      category: 'Technology',
      readTime: '5 min read',
      video: 'https://www.youtube.com/embed/dQw4w9WgXcQ',
    },
    {
      id: 2,
      image: 'https://images.unsplash.com/photo-1604719312566-8912e9227c6a?w=800&q=80',
      title: 'Success Stories: Local Stores Going Digital',
      description: 'Read inspiring stories of local store owners who transformed their businesses using ADAB platform and increased their revenue.',
      date: 'March 10, 2024',
      author: 'Marketing Team',
      category: 'Success Stories',
      readTime: '7 min read',
      video: 'https://www.youtube.com/embed/dQw4w9WgXcQ',
    },
    {
      id: 3,
      image: 'https://images.unsplash.com/photo-1460925895917-afdab827c52f?w=800&q=80',
      title: 'The Future of E-Commerce',
      description: 'Explore the latest trends and technologies shaping the future of online retail and e-commerce platforms.',
      date: 'March 5, 2024',
      author: 'Tech Team',
      category: 'E-Commerce',
      readTime: '6 min read',
      video: 'https://www.youtube.com/embed/dQw4w9WgXcQ',
    },
    {
      id: 4,
      image: 'https://images.unsplash.com/photo-1551288049-bebda4e38f71?w=800&q=80',
      title: 'AI in Retail Management',
      description: 'Discover how artificial intelligence is transforming inventory management and customer service in retail.',
      date: 'March 1, 2024',
      author: 'ADAB Team',
      category: 'Technology',
      readTime: '8 min read',
      video: 'https://www.youtube.com/embed/dQw4w9WgXcQ',
    },
    {
      id: 5,
      image: 'https://images.unsplash.com/photo-1557821552-17105176677c?w=800&q=80',
      title: 'Building Customer Loyalty',
      description: 'Learn proven strategies to build lasting relationships with customers and increase repeat business.',
      date: 'February 28, 2024',
      author: 'Marketing Team',
      category: 'Success Stories',
      readTime: '5 min read',
      video: 'https://www.youtube.com/embed/dQw4w9WgXcQ',
    },
    {
      id: 6,
      image: 'https://images.unsplash.com/photo-1563986768609-322da13575f3?w=800&q=80',
      title: 'Mobile Commerce Revolution',
      description: 'Understanding the shift to mobile shopping and how to optimize your business for mobile users.',
      date: 'February 25, 2024',
      author: 'Tech Team',
      category: 'E-Commerce',
      readTime: '6 min read',
      video: 'https://www.youtube.com/embed/dQw4w9WgXcQ',
    }
  ]);

  const [selectedBlog, setSelectedBlog] = useState(null);
  const [showViewMore, setShowViewMore] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState('All');

  const categories = ['All', 'Technology', 'Success Stories', 'E-Commerce'];

  // Filter logic
  const filteredBlogs = selectedCategory === 'All'
    ? blogs
    : blogs.filter(blog => blog.category === selectedCategory);

  const handleViewMore = (blog) => {
    setSelectedBlog(blog);
    setShowViewMore(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleBack = () => {
    setShowViewMore(false);
    setSelectedBlog(null);
  };

  return (
    <div className="blog-page-simple">
      {/* Simple Hero Section */}
      <div className="blog-hero-simple">
        <div className="size">
          <h1>Our Blog</h1>
          <p>Stay updated with the latest news, insights, and success stories</p>
        </div>
      </div>

      {/* Main Content */}
      <section className="blog-section-simple size">
        {!showViewMore ? (
          <>
            {/* Category Filter */}
            <div className="category-filter-simple">
              {categories.map((category) => (
                <button
                  key={category}
                  className={`category-btn ${selectedCategory === category ? 'active' : ''}`}
                  onClick={() => setSelectedCategory(category)}
                >
                  {category}
                </button>
              ))}
            </div>

            {/* Blog Grid */}
            <div className="blog-grid-simple">
              {filteredBlogs.map((blog) => (
                <article key={blog.id} className="blog-card-simple">
                  <div className="blog-image-simple">
                    <img src={blog.image} alt={blog.title} loading="lazy" />
                    <span className="category-badge-simple">{blog.category}</span>
                  </div>

                  <div className="blog-content-simple">
                    <div className="blog-meta-simple">
                      <span><i className="far fa-calendar"></i> {blog.date}</span>
                      <span><i className="far fa-clock"></i> {blog.readTime}</span>
                    </div>

                    <h3 onClick={() => handleViewMore(blog)}>{blog.title}</h3>
                    <p>{blog.description}</p>

                    <div className="blog-footer-simple">
                      <span className="author-simple">
                        <i className="fas fa-user"></i> {blog.author}
                      </span>
                      <button className="read-btn-simple" onClick={() => handleViewMore(blog)}>
                        Read More <i className="fas fa-arrow-right"></i>
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>

          </>
        ) : (
          <>
            {/* Simple Detail View */}
            <div className="blog-detail-simple">
              <button className="back-btn-simple" onClick={handleBack}>
                <i className="fas fa-arrow-left"></i> Back to Blog
              </button>

              <div className="detail-container">
                {/* Article Image */}
                <div className="detail-image">
                  <img src={selectedBlog.image} alt={selectedBlog.title} />
                </div>

                {/* Article Info */}
                <div className="detail-header">
                  <span className="detail-category">{selectedBlog.category}</span>
                  <h1>{selectedBlog.title}</h1>
                  <div className="detail-meta">
                    <span><i className="fas fa-user"></i> {selectedBlog.author}</span>
                    <span><i className="far fa-calendar"></i> {selectedBlog.date}</span>
                    <span><i className="far fa-clock"></i> {selectedBlog.readTime}</span>
                  </div>
                </div>

                {/* Article Content */}
                <div className="detail-content">
                  <p className="lead-text">{selectedBlog.description}</p>

                  <h2>Introduction</h2>
                  <p>
                    In today's rapidly evolving digital landscape, businesses need to adapt to stay competitive.
                    ADAB provides innovative solutions that help retail stores transition smoothly into the digital era.
                  </p>

                  <h2>Key Benefits</h2>
                  <p>
                    Our platform offers comprehensive tools for inventory management, customer engagement,
                    and sales analytics. Store owners can track their business performance in real-time
                    and make data-driven decisions.
                  </p>

                  <h2>Success Metrics</h2>
                  <p>
                    Stores using ADAB have reported an average increase of 40% in sales within the first
                    six months. The digital tools streamline operations and enhance customer experience.
                  </p>

                  <h2>Getting Started</h2>
                  <p>
                    Join thousands of successful store owners who have transformed their businesses with ADAB.
                    Our onboarding process is simple and our support team is available 24/7 to help you succeed.
                  </p>
                </div>

                {/* Video Section */}
                <div className="detail-video">
                  <h3>Watch Video</h3>
                  <div className="video-container">
                    <iframe
                      src={selectedBlog.video}
                      title={selectedBlog.title}
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                    ></iframe>
                  </div>
                </div>

                {/* Share Section */}
                <div className="detail-share">
                  <h3>Share this article</h3>
                  <div className="share-buttons-simple">
                    <button className="share-btn facebook"><i className="fab fa-facebook-f"></i></button>
                    <button className="share-btn twitter"><i className="fab fa-twitter"></i></button>
                    <button className="share-btn linkedin"><i className="fab fa-linkedin-in"></i></button>
                    <button className="share-btn whatsapp"><i className="fab fa-whatsapp"></i></button>
                  </div>
                </div>
              </div>
            </div>
          </>
        )}
      </section>
    </div>
  );
};

export default Blog;
