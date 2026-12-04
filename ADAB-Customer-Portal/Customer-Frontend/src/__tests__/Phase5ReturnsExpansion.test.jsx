import { describe, it, expect } from 'vitest';
import React from 'react';
import { renderToString } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import ReturnsView from '../components/ReturnsView.jsx';
import { ReturnAPI } from '../services/api.js';

describe('Phase 5 Frontend: Reverse Logistics, Returns, Pickups & Disputes Expansion', () => {
  const sampleReturnsList = [
    {
      id: 'ret-p5-101',
      order_id: 'ord-p5-001',
      order_number: 'ORD-P5-987654',
      status: 'PICKUP_SCHEDULED',
      refund_amount: 499.00,
      pickup_scheduled_date: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
      pickup_time_slot: '10:00 AM - 01:00 PM',
      pickup_agent_name: 'Ramesh Kumar (Shadowfax Logistics)',
      pickup_agent_phone: '+91 98765 43210',
      label_barcode: 'RET-BAR-987654',
      tracking_number: 'AWB-RET-889900',
      items: [
        {
          id: 'ri-1',
          product_name: 'Organic Premium Basmati Rice 5kg',
          quantity: 1,
          refund_amount: 499.00
        }
      ],
      refund: {
        id: 'rfnd-p5-001',
        amount: 499.00,
        refund_status: 'INITIATED',
        refund_mode: 'UPI'
      }
    }
  ];

  const sampleRefundsList = [
    {
      id: 'rfnd-p5-001',
      order_id: 'ord-p5-001',
      order_number: 'ORD-P5-987654',
      return_id: 'ret-p5-101',
      amount: 499.00,
      refund_status: 'INITIATED',
      refund_mode: 'UPI',
      dispute_status: 'NONE',
      created_at: new Date().toISOString()
    },
    {
      id: 'rfnd-p5-002',
      order_id: 'ord-p5-002',
      order_number: 'ORD-P5-112233',
      amount: 250.00,
      refund_status: 'PROCESSED',
      refund_mode: 'WALLET',
      dispute_status: 'UNDER_REVIEW',
      dispute_ticket_id: 'tkt-p5-777',
      created_at: new Date(Date.now() - 48 * 60 * 60 * 1000).toISOString()
    }
  ];

  const sampleDeliveredOrder = {
    id: 'ord-p5-001',
    order_number: 'ORD-P5-987654',
    order_status: 'DELIVERED',
    grand_total: 499.00,
    items: [
      {
        id: 'oi-1',
        listing_id: 'lst-1',
        product_name: 'Organic Premium Basmati Rice 5kg',
        quantity: 1,
        unit_price: 499.00
      }
    ]
  };

  it('1. ReturnAPI exports all 7 Phase 5 Enterprise reverse logistics methods', () => {
    expect(typeof ReturnAPI.checkEligibility).toBe('function');
    expect(typeof ReturnAPI.generateLabel).toBe('function');
    expect(typeof ReturnAPI.schedulePickup).toBe('function');
    expect(typeof ReturnAPI.confirmCancel).toBe('function');
    expect(typeof ReturnAPI.getStatusHistory).toBe('function');
    expect(typeof ReturnAPI.getRefundsSummary).toBe('function');
    expect(typeof ReturnAPI.raiseDispute).toBe('function');
  });

  it('2. ReturnsView renders returns list tab with Phase 5 action buttons (Label, Pickup, Timeline, Cancel)', () => {
    const html = renderToString(
      <MemoryRouter>
        <ReturnsView
          initialReturnsList={sampleReturnsList}
          initialRefundsList={sampleRefundsList}
          initialActiveTab="returns"
        />
      </MemoryRouter>
    );

    // Header & Tab counters
    expect(html).toContain('Returns (');
    expect(html).toContain('Refunds Tracker (');

    // Return Card details
    expect(html).toContain('ORD-P5-987654');
    expect(html).toContain('Organic Premium Basmati Rice 5kg');
    expect(html).toContain('499.00');

    // Pickup scheduled notification banner with agent info
    expect(html).toContain('Pickup Appointment:');
    expect(html).toContain('Ramesh Kumar (Shadowfax Logistics)');
    expect(html).toContain('+91 98765 43210');

    // Phase 5 Action buttons
    expect(html).toContain('Label');
    expect(html).toContain('Timeline');
    expect(html).toContain('Cancel');
  });

  it('3. ReturnsView renders Refunds Tracker tab with dispute actions and status badges', () => {
    const html = renderToString(
      <MemoryRouter>
        <ReturnsView
          initialReturnsList={sampleReturnsList}
          initialRefundsList={sampleRefundsList}
          initialActiveTab="refunds"
        />
      </MemoryRouter>
    );

    // Refunds tab active
    expect(html).toContain('Refund #');
    expect(html).toContain('499.00');
    expect(html).toContain('250.00');

    // Phase 5 API 42: Dispute trigger button & Under Review indicator
    expect(html).toContain('Need Help / Dispute');
    expect(html).toContain('UNDER REVIEW');
  });

  it('4. ReturnsView opens New Return Modal with preselected delivered order for eligibility check', () => {
    const html = renderToString(
      <MemoryRouter>
        <ReturnsView
          preselectedOrder={sampleDeliveredOrder}
          initialReturnsList={sampleReturnsList}
          initialRefundsList={sampleRefundsList}
          initialActiveTab="returns"
        />
      </MemoryRouter>
    );

    // New return modal opened
    expect(html).toContain('Request Return / Replacement');
    expect(html).toContain('Organic Premium Basmati Rice 5kg');
    expect(html).toContain('Pickup Time Slot');
    expect(html).toContain('Submit Return Request');
  });
});
