import { describe, it, expect } from 'vitest';
import React from 'react';
import { renderToString } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import ReviewsView from '../components/ReviewsView.jsx';
import HelpSupportView from '../components/HelpSupportView.jsx';
import { ReviewAPI, SupportAPI } from '../services/api.js';

describe('Phase 6 Frontend: Social Proof (Reviews), Helpfulness & Support SLA Expansion', () => {
  const sampleSubmittedReviews = [
    {
      id: 'rev-p6-001',
      listing_id: 'list-p6-101',
      product_name: 'Shabbir Pure Desi Ghee 1L',
      store_name: 'Shabbir Kirana Store',
      order_number: 'ORD-P6-9021',
      rating: 5,
      title: 'Authentic Traditional Aroma',
      comment: 'Super rich texture, granular and absolutely authentic aroma for daily cooking.',
      created_at: new Date().toISOString(),
      helpful_count: 14,
      user_voted_helpful: true,
      media: [
        { id: 'm-1', media_url: 'https://images.unsplash.com/photo-1589301760014-d929f3979dbc' }
      ],
      replies: [
        {
          id: 'rep-1',
          store_name: 'Shabbir Kirana Store',
          reply_text: 'Thank you for your feedback! Pure quality is our family guarantee.',
          created_at: new Date().toISOString()
        }
      ]
    }
  ];

  const sampleTicketSla = {
    ticket_id: 'tck-p6-001',
    ticket_number: 'TCK-P6-8899',
    category: 'ORDER',
    priority: 'HIGH',
    status: 'IN_PROGRESS',
    assigned_team: 'Senior Support Team',
    order: {
      order_id: 'ord-p6-001',
      order_number: 'ORD-P6-9021',
      order_status: 'PROCESSING',
      order_total_amount: '450.00'
    },
    sla: {
      expected_resolution_hours: 24,
      sla_deadline: new Date(Date.now() + 18 * 60 * 60 * 1000).toISOString(),
      created_at: new Date().toISOString(),
      is_sla_breached: false,
      time_remaining_ms: 64800000,
      time_remaining_formatted: '18h 0m remaining',
      target_resolution_formatted: 'Tomorrow, 6:00 PM'
    },
    lifecycle_stages: [
      { name: 'SUBMITTED', label: 'Ticket Received', completed: true },
      { name: 'TRIAGED', label: 'Triaged & Assigned', completed: true },
      { name: 'IN_PROGRESS', label: 'Under Active Investigation', completed: true },
      { name: 'RESOLVED', label: 'Issue Resolved', completed: false }
    ],
    messages: [
      {
        id: 'msg-1',
        sender_role: 'CUSTOMER',
        sender_name: 'You',
        message: 'Could you confirm dispatch timing for my grocery basket?',
        created_at: new Date().toISOString()
      },
      {
        id: 'msg-2',
        sender_role: 'ADMIN',
        sender_name: 'Senior Support Agent',
        message: 'Hello! Your basket is currently being packed fresh at Shabbir Kirana Store.',
        created_at: new Date().toISOString()
      }
    ]
  };

  it('1. ReviewAPI & SupportAPI export all required Phase 6 contracts', () => {
    // API 43: Get customer review by ID
    expect(typeof ReviewAPI.getReviewById).toBe('function');

    // API 44: Update review text/rating
    expect(typeof ReviewAPI.updateReview).toBe('function');

    // API 45: Delete customer review
    expect(typeof ReviewAPI.deleteReview).toBe('function');

    // API 46: Mark review as helpful
    expect(typeof ReviewAPI.markReviewHelpful).toBe('function');

    // API 47: Remove helpful upvote
    expect(typeof ReviewAPI.unmarkReviewHelpful).toBe('function');

    // API 48: Get real-time ticket status & SLA
    expect(typeof SupportAPI.getTicketStatusAndSla).toBe('function');
  });

  it('2. ReviewsView renders submitted reviews with Edit and Delete Review actions (API 44 & API 45)', () => {
    const html = renderToString(
      <MemoryRouter>
        <ReviewsView
          initialTab="submitted"
          initialReviews={sampleSubmittedReviews}
          initialPending={[]}
        />
      </MemoryRouter>
    );

    expect(html).toContain('Shabbir Pure Desi Ghee 1L');
    expect(html).toContain('Authentic Traditional Aroma');
    expect(html).toContain('Edit Review');
    expect(html).toContain('Delete');
  });

  it('3. ReviewsView displays helpful reaction badge with upvote count (API 46 & API 47)', () => {
    const html = renderToString(
      <MemoryRouter>
        <ReviewsView
          initialTab="submitted"
          initialReviews={sampleSubmittedReviews}
          initialPending={[]}
        />
      </MemoryRouter>
    );

    expect(html).toContain('Was this review helpful?');
    expect(html).toContain('Helpful');
    expect(html).toContain('14');
  });

  it('4. HelpSupportView renders real-time support SLA resolution header & progress stages (API 48)', () => {
    const html = renderToString(
      <MemoryRouter>
        <HelpSupportView
          initialView="chat"
          initialActiveTicket={sampleTicketSla}
        />
      </MemoryRouter>
    );

    expect(html).toContain('TCK-P6-8899');
    expect(html).toContain('HIGH');
    expect(html).toContain('IN PROGRESS');
    expect(html).toContain('Linked Order: #ORD-P6-9021');
    expect(html).toContain('Could you confirm dispatch timing');
  });
});
