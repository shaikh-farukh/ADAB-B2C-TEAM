// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useNavigate } from 'react-router-dom';
import api, { clearApiCache } from '../api/api';
import { getCategoryImage } from '../utils/categoryHelper';
import HomePage from '../pages/HomePage';
import CategoriesPage from '../pages/CategoriesPage';
import BrowsePage from '../pages/BrowsePage';

const MOCK_TREE = [
  {
    id: 1,
    name: 'Fruits & Vegetables',
    slug: 'fruits-vegetables',
    parent_id: null,
    image_url: null,
    children: [
      {
        id: 11,
        name: 'Fresh Vegetables',
        slug: 'fresh-vegetables',
        parent_id: 1,
        image_url: null,
        children: [
          {
            id: 12,
            name: 'Daily Essentials',
            slug: 'daily-essentials-pot-on-tom',
            parent_id: 11,
            image_url: null,
            children: []
          },
          {
            id: 13,
            name: 'Leafy Greens',
            slug: 'leafy-greens',
            parent_id: 11,
            image_url: null,
            children: []
          }
        ]
      }
    ]
  },
  {
    id: 5,
    name: 'Beverages',
    slug: 'beverages',
    parent_id: null,
    image_url: 'https://example.com/beverages.jpg',
    children: [
      {
        id: 57,
        name: 'Tea & Coffee',
        slug: 'tea-coffee',
        parent_id: 5,
        image_url: 'https://example.com/tea.jpg',
        children: [
          {
            id: 58,
            name: 'Black & CTC Tea',
            slug: 'black-ctc-tea-powder',
            parent_id: 57,
            image_url: 'https://example.com/black-tea.jpg',
            children: []
          }
        ]
      }
    ]
  }
];

describe('Category Merchandising & Navigation Flow', () => {
  let originalAdapter;

  beforeEach(() => {
    clearApiCache();
    originalAdapter = api.defaults.adapter;
  });

  afterEach(() => {
    cleanup();
    api.defaults.adapter = originalAdapter;
    clearApiCache();
    vi.restoreAllMocks();
  });

  it('1. getCategoryImage returns image_url first, then image, then null', () => {
    expect(getCategoryImage({ image_url: 'https://cdn.example/a.jpg', image: 'https://cdn.example/b.jpg' }))
      .toBe('https://cdn.example/a.jpg');
    expect(getCategoryImage({ image_url: null, image: 'https://cdn.example/b.jpg' }))
      .toBe('https://cdn.example/b.jpg');
    expect(getCategoryImage({ image_url: null, image: null })).toBeNull();
    expect(getCategoryImage({ image_url: '  ', image: 'null' })).toBeNull();
    expect(getCategoryImage(null)).toBeNull();
  });

  it('2. HomePage shows only parent categories (max 12), renders image_url with fallback, and navigates on click', async () => {
    const parents = Array.from({ length: 14 }, (_, i) => ({
      id: i + 1,
      name: `Parent ${i + 1}`,
      slug: `parent-${i + 1}`,
      parent_id: null,
      image_url: i === 0 ? 'https://example.com/p1.jpg' : null
    }));
    const child = {
      id: 999,
      name: 'Hidden Child Category',
      slug: 'hidden-child',
      parent_id: 1,
      image_url: null
    };

    api.defaults.adapter = async (config) => {
      const url = config.url || '';
      if (url.includes('/catalog/categories')) {
        return { status: 200, statusText: 'OK', headers: {}, config, data: { success: true, data: [...parents, child] } };
      }
      return { status: 200, statusText: 'OK', headers: {}, config, data: { success: true, data: [] } };
    };

    const onNavigate = vi.fn();
    render(
      <MemoryRouter initialEntries={['/']}>
        <HomePage onNavigate={onNavigate} />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Parent 1')).toBeInTheDocument();
    });

    expect(screen.getByText('Parent 12')).toBeInTheDocument();
    expect(screen.queryByText('Parent 13')).not.toBeInTheDocument();
    expect(screen.queryByText('Hidden Child Category')).not.toBeInTheDocument();

    const img = screen.getByAltText('Parent 1');
    expect(img).toHaveAttribute('src', 'https://example.com/p1.jpg');

    // Trigger image error -> falls back to theme SVG without crashing
    fireEvent.error(img);
    expect(screen.queryByAltText('Parent 1')).not.toBeInTheDocument();

    fireEvent.click(screen.getByText('Parent 1'));
    expect(onNavigate.mock.calls[0][0]).toBe('browse?category=parent-1');

    fireEvent.click(screen.getByText('View All Categories →'));
    expect(onNavigate.mock.calls[1][0]).toBe('categories');
  });

  it('3. CategoriesPage renders parent sidebar, selects first by default, shows level-2 headings & level-3 cards, and navigates on click', async () => {
    api.defaults.adapter = async (config) => {
      const url = config.url || '';
      if (url.includes('/catalog/categories/tree')) {
        return { status: 200, statusText: 'OK', headers: {}, config, data: { success: true, data: MOCK_TREE } };
      }
      return { status: 200, statusText: 'OK', headers: {}, config, data: { success: true, data: [] } };
    };

    const onNavigate = vi.fn();
    render(
      <MemoryRouter initialEntries={['/categories']}>
        <CategoriesPage onNavigate={onNavigate} />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Fresh Vegetables')).toBeInTheDocument();
    });

    // First parent is selected by default
    const sidebar = screen.getByLabelText('Parent categories');
    const firstParentBtn = sidebar.querySelector('button[aria-pressed="true"]');
    expect(firstParentBtn?.textContent).toContain('Fruits & Vegetables');

    // Level-3 cards under first parent are visible
    expect(screen.getByText('Daily Essentials')).toBeInTheDocument();
    expect(screen.getByText('Leafy Greens')).toBeInTheDocument();

    // Switch to second parent ("Beverages") which has image_url values
    fireEvent.click(screen.getByText('Beverages'));
    await waitFor(() => {
      expect(screen.getByText('Tea & Coffee')).toBeInTheDocument();
    });
    expect(screen.getByText('Black & CTC Tea')).toBeInTheDocument();
    expect(screen.getByAltText('Black & CTC Tea')).toHaveAttribute('src', 'https://example.com/black-tea.jpg');

    // Click level-2 heading -> navigates to browse for level-2 slug
    fireEvent.click(screen.getByText('Tea & Coffee'));
    expect(onNavigate).toHaveBeenCalledWith('browse?category=tea-coffee');

    // Click level-3 card -> navigates to browse for level-3 slug
    fireEvent.click(screen.getByText('Black & CTC Tea'));
    expect(onNavigate).toHaveBeenCalledWith('browse?category=black-ctc-tea-powder');
  });

  it('4. BrowsePage reads category slug from URL, passes it to /catalog/search, and shows "No products found" when empty', async () => {
    const requestedUrls = [];

    api.defaults.adapter = async (config) => {
      const url = config.url || '';
      requestedUrls.push(url);
      if (url.includes('/catalog/filters')) {
        return {
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
          data: {
            success: true,
            data: {
              categories: [
                { id: 9, name: 'Meat & Seafood', slug: 'meat-seafood', parent_id: null },
                { id: 5, name: 'Beverages', slug: 'beverages', parent_id: null }
              ],
              brands: [],
              priceRanges: []
            }
          }
        };
      }
      if (url.includes('/catalog/search')) {
        if (url.includes('category=meat-seafood')) {
          return {
            status: 200,
            statusText: 'OK',
            headers: {},
            config,
            data: {
              success: true,
              data: [{ id: 'p-1', name: 'Frozen Fish', price: 220, mrp: 250, stock_qty: 10, sellerName: 'Fresh Catch' }],
              pagination: { total: 1, page: 1, limit: 12, totalPages: 1 }
            }
          };
        }
        return {
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
          data: { success: true, data: [], pagination: { total: 0, page: 1, limit: 12, totalPages: 1 } }
        };
      }
      return { status: 200, statusText: 'OK', headers: {}, config, data: { success: true, data: [] } };
    };

    const { unmount } = render(
      <MemoryRouter initialEntries={['/browse?category=meat-seafood']}>
        <Routes>
          <Route path="/browse" element={<BrowsePage />} />
        </Routes>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Frozen Fish')).toBeInTheDocument();
    });
    expect(requestedUrls.some(u => u.includes('/catalog/search') && u.includes('category=meat-seafood'))).toBe(true);

    unmount();

    render(
      <MemoryRouter initialEntries={['/browse?category=beverages']}>
        <Routes>
          <Route path="/browse" element={<BrowsePage />} />
        </Routes>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('No products found')).toBeInTheDocument();
    });
    expect(screen.getByText(/No products found in Beverages/i)).toBeInTheDocument();
  });

  it('5. go("browse?category=<slug>") supports browser back navigation and URL refresh', async () => {
    api.defaults.adapter = async (config) => {
      const url = config.url || '';
      if (url.includes('/catalog/categories/tree')) {
        return {
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
          data: { success: true, data: MOCK_TREE }
        };
      }
      if (url.includes('/catalog/search') && url.includes('category=leafy-greens')) {
        return {
          status: 200,
          statusText: 'OK',
          headers: {},
          config,
          data: {
            success: true,
            data: [{ id: 'p-spinach', name: 'Fresh Spinach', price: 30, mrp: 40, stock_qty: 12, sellerName: 'Farm Fresh' }],
            pagination: { total: 1, page: 1, limit: 12, totalPages: 1 }
          }
        };
      }
      return { status: 200, statusText: 'OK', headers: {}, config, data: { success: true, data: [] } };
    };

    function RouterHarness() {
      const navigate = useNavigate();
      return (
        <div>
          <button type="button" onClick={() => navigate(-1)}>Back</button>
          <Routes>
            <Route path="/categories" element={<CategoriesPage onNavigate={(tab) => navigate(`/${tab}`)} />} />
            <Route path="/browse" element={<BrowsePage />} />
          </Routes>
        </div>
      );
    }

    render(
      <MemoryRouter initialEntries={['/categories']}>
        <RouterHarness />
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Leafy Greens')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByText('Leafy Greens'));

    await waitFor(() => {
      expect(screen.getByText('Fresh Spinach')).toBeInTheDocument();
    });

    // Simulate browser back button returning to /categories
    fireEvent.click(screen.getByText('Back'));

    await waitFor(() => {
      expect(screen.getByText('Fresh Vegetables')).toBeInTheDocument();
    });
  });
});
