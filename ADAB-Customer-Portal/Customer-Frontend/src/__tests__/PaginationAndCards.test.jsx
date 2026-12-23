// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
import '@testing-library/jest-dom/vitest';
import { renderToString } from 'react-dom/server';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import fs from 'fs';
import path from 'path';
import ProductCard from '../components/ProductCard.jsx';
import PaginationBar from '../components/PaginationBar.jsx';

describe('ProductCard & Pagination Across All Pages', () => {
  const sampleProduct = {
    id: 'p1',
    name: 'Frozen Fish',
    price: 95,
    mrp: 100,
    rating: 5.0,
    reviews: 0,
    sellerName: 'SHABBIR KIRANA STORE',
    store_id: 's1',
    stock_qty: 12
  };

  it('1. ProductCard renders compact live e-commerce layout with lazy images and single-line ADD', () => {
    const html = renderToString(
      <MemoryRouter>
        <ProductCard
          product={{ ...sampleProduct, image: 'https://example.com/fish.jpg' }}
          onAddToCart={() => {}}
          wishlist={[]}
        />
      </MemoryRouter>
    );

    expect(html).toContain('aspect-[4/3]');
    expect(html).toContain('loading="lazy"');
    expect(html).toContain('whitespace-nowrap');
    expect(html.replace(/<!--[\s\S]*?-->/g, '')).toContain('Save ₹5');
    expect(html).toContain('ADD');

    const htmlNoImage = renderToString(
      <MemoryRouter>
        <ProductCard product={sampleProduct} onAddToCart={() => {}} wishlist={[]} />
      </MemoryRouter>
    );
    expect(htmlNoImage).toContain('image unavailable');
    expect(htmlNoImage).not.toContain('unsplash.com');
  });

  it('2. ProductCard with onRemove (Wishlist) prevents wrapping of ADD TO CART button', () => {
    const html = renderToString(
      <MemoryRouter>
        <ProductCard
          product={sampleProduct}
          onAddToCart={() => {}}
          onRemove={() => {}}
          actionButtonText="ADD TO CART"
          wishlist={['p1']}
        />
      </MemoryRouter>
    );

    expect(html).toContain('ADD TO CART');
    expect(html).toContain('Remove');
    expect(html).toContain('whitespace-nowrap');
  });

  it('3. PaginationBar hides when totalPages is 1 and items fit in a single page', () => {
    const { container } = render(
      <PaginationBar page={1} totalPages={1} totalItems={5} pageSize={12} onPageChange={() => {}} />
    );
    expect(container.firstChild).toBeNull();
  });

  it('4. PaginationBar renders range, numbered pages, and handles page navigation', () => {
    const onPageChange = vi.fn();
    render(
      <PaginationBar page={2} totalPages={5} totalItems={58} pageSize={12} onPageChange={onPageChange} itemLabel="products" />
    );

    expect(screen.getByText(/13–24/)).toBeInTheDocument();
    expect(screen.getByText('58')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Next/i }));
    expect(onPageChange).toHaveBeenCalledWith(3);

    fireEvent.click(screen.getByRole('button', { name: '4' }));
    expect(onPageChange).toHaveBeenCalledWith(4);
  });

  it('5. All major listing pages and views wire PaginationBar to prevent heavy DOM loads', () => {
    const filesToCheck = [
      '../pages/BrowsePage.jsx',
      '../pages/SearchPage.jsx',
      '../pages/OffersPage.jsx',
      '../pages/BrandPage.jsx',
      '../pages/WishlistPage.jsx',
      '../pages/ShopsPage.jsx',
      '../components/OrdersView.jsx',
      '../components/NotificationsView.jsx'
    ];

    filesToCheck.forEach((relPath) => {
      const content = fs.readFileSync(path.resolve(import.meta.dirname, relPath), 'utf-8');
      expect(content).toContain('PaginationBar');
    });
  });
});
