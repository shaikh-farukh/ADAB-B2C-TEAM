/**
 * ADAB Marketplace — Customer Portal OpenAPI 3.0 Specification
 * Comprehensive documentation for all Customer Backend REST APIs.
 */

const swaggerDocument = {
  openapi: '3.0.3',
  info: {
    title: 'ADAB Marketplace — Customer Portal API',
    version: '1.0.0',
    description: `
**ADAB B2C Customer Portal REST API Documentation**

This interactive API documentation covers all customer-facing endpoints for the ADAB Hyperlocal Marketplace:
- 🛒 **Shopping Cart & Checkout**: Multi-vendor store grouping, stock verification, coupon validation, and order placement.
- 💳 **Payments & Gateways**: Razorpay test-mode payment intents, webhook verification, and retry workflows.
- 📦 **Orders & Live Tracking**: Real-time order lifecycle, seller splits, dispatch milestones, and tax invoice generation.
- 🔄 **Returns, Refunds & Disputes**: Item-level returns, damage evidence upload, pickup scheduling, and refund tracking.
- 🔔 **Notifications & Customer Inbox**: Read/unread notifications, order updates, and delivery alerts.
- 📍 **Customer Addresses & Geocoding**: Saved addresses, city/pincode auto-detection, and local merchant delivery zone serviceability.
- ⭐ **Reviews & Ratings**: Customer reviews, star ratings, and photo evidence uploads.
- 🎁 **Loyalty Rewards & Support**: Points ledger, checkout redemption, and customer support ticket messaging.
- 🔐 **Authentication & Identity**: Customer login, registration, OTP SMS/Email dispatch, Google OAuth, and JWT session handling.

---
**Authentication Headers:**
- **Bearer Token**: \`Authorization: Bearer <jwt_token>\`
- **Guest / Cart Session**: \`x-session-token: <uuid_session_token>\`
- **Idempotency**: \`x-idempotency-key: <uuid_or_custom_key>\`
    `,
    contact: {
      name: 'ADAB Developer Team',
      email: 'mjsheth2004@gmail.com'
    }
  },
  servers: [
    {
      url: 'http://localhost:5002',
      description: 'Local Development Server'
    },
    {
      url: '/',
      description: 'Current Host'
    }
  ],
  tags: [
    { name: 'Authentication', description: 'Customer login, registration, OTP validation, and Google OAuth' },
    { name: 'Shopping Cart', description: 'Guest & auth cart persistence, item management, coupons, and stock checks' },
    { name: 'Checkout', description: 'Checkout preview, serviceability, delivery slots, and order submission' },
    { name: 'Orders & Tracking', description: 'Order status, tracking telemetry, shipments, and tax invoice download' },
    { name: 'Payments', description: 'Payment intent initialization, Razorpay webhook, and retry handling' },
    { name: 'Returns & Replacements', description: 'Item return workflow, photo evidence upload, and pickup scheduling' },
    { name: 'Refunds & Disputes', description: 'Customer refund history and dispute escalation' },
    { name: 'Customer Addresses', description: 'Saved delivery addresses, city/state auto-detection, and zone checks' },
    { name: 'Notifications', description: 'In-app notification inbox, unread counts, and preference toggles' },
    { name: 'Reviews & Ratings', description: 'Verified purchase reviews, photo attachments, and helpfulness voting' },
    { name: 'Rewards & Points', description: 'Loyalty balance, reward ledger, and checkout discounts' },
    { name: 'Help & Support', description: 'Customer support tickets and follow-up messaging' },
    { name: 'Catalog & Discovery', description: 'Store browsing, search suggestions, categories, and deals' }
  ],
  components: {
    securitySchemes: {
      BearerAuth: {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        description: 'Standard JSON Web Token. Example: `Bearer eyJhbGciOiJIUzI1Ni...`'
      },
      SessionToken: {
        type: 'apiKey',
        in: 'header',
        name: 'x-session-token',
        description: 'Session identifier for guest and authenticated shopping carts'
      },
      IdempotencyKey: {
        type: 'apiKey',
        in: 'header',
        name: 'x-idempotency-key',
        description: 'Unique key preventing duplicate order placement and payment execution'
      }
    },
    schemas: {
      ApiResponse: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: true },
          message: { type: 'string', example: 'Operation completed successfully' }
        }
      },
      ErrorResponse: {
        type: 'object',
        properties: {
          success: { type: 'boolean', example: false },
          message: { type: 'string', example: 'Invalid request payload or resource not found' },
          error: { type: 'string', example: 'Detailed error description' }
        }
      },
      CartItem: {
        type: 'object',
        properties: {
          id: { type: 'string', format: 'uuid', example: 'b3f12e84-18d4-469a-9e79-3c7ff8b71d44' },
          listing_id: { type: 'string', format: 'uuid' },
          title: { type: 'string', example: 'Fresh Farm Tomatoes (1 kg)' },
          price: { type: 'number', example: 34.00 },
          mrp: { type: 'number', example: 45.00 },
          quantity: { type: 'integer', example: 2 },
          store_id: { type: 'string', format: 'uuid' },
          store_name: { type: 'string', example: 'Shabbir Grocery Shop' },
          image_url: { type: 'string', example: 'https://images.unsplash.com/photo-1546470427-e26264be0b11' }
        }
      },
      CartSummary: {
        type: 'object',
        properties: {
          item_count: { type: 'integer', example: 3 },
          subtotal: { type: 'number', example: 212.00 },
          delivery_fee: { type: 'number', example: 29.00 },
          discount: { type: 'number', example: 30.00 },
          coupon_code: { type: 'string', example: 'ADAB100', nullable: true },
          total: { type: 'number', example: 211.00 }
        }
      },
      Address: {
        type: 'object',
        properties: {
          id: { type: 'string', format: 'uuid' },
          full_name: { type: 'string', example: 'Mrunal Sheth' },
          phone: { type: 'string', example: '9876512340' },
          address_line: { type: 'string', example: 'Flat 304, Reflection Heights, Ring Road' },
          city: { type: 'string', example: 'Ahmedabad' },
          state: { type: 'string', example: 'Gujarat' },
          pincode: { type: 'string', example: '382470' },
          is_default: { type: 'boolean', example: true }
        }
      },
      Order: {
        type: 'object',
        properties: {
          id: { type: 'string', format: 'uuid' },
          order_number: { type: 'string', example: 'ORD-20261014-9842' },
          status: { type: 'string', example: 'CONFIRMED', enum: ['PENDING', 'CONFIRMED', 'PROCESSING', 'DISPATCHED', 'OUT_FOR_DELIVERY', 'DELIVERED', 'CANCELLED'] },
          total_amount: { type: 'number', example: 211.00 },
          payment_method: { type: 'string', example: 'ONLINE_RAZORPAY', enum: ['ONLINE_RAZORPAY', 'COD', 'WALLET'] },
          payment_status: { type: 'string', example: 'PAID', enum: ['PENDING', 'PAID', 'FAILED', 'REFUNDED'] },
          created_at: { type: 'string', format: 'date-time' }
        }
      }
    }
  },
  paths: {
    // ==========================================
    // 1. AUTHENTICATION & IDENTITY
    // ==========================================
    '/api/v1/auth/register': {
      post: {
        tags: ['Authentication'],
        summary: 'Register a new customer account',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['email', 'password', 'full_name'],
                properties: {
                  email: { type: 'string', format: 'email', example: 'customer@adab.local' },
                  password: { type: 'string', format: 'password', example: 'StrongP@ss123' },
                  full_name: { type: 'string', example: 'Mrunal Sheth' },
                  phone: { type: 'string', example: '9876543210' }
                }
              }
            }
          }
        },
        responses: {
          201: { description: 'Account registered successfully', content: { 'application/json': { schema: { $ref: '#/components/schemas/ApiResponse' } } } },
          400: { description: 'Validation failed or email already registered', content: { 'application/json': { schema: { $ref: '#/components/schemas/ErrorResponse' } } } }
        }
      }
    },
    '/api/v1/auth/login': {
      post: {
        tags: ['Authentication'],
        summary: 'Customer login with email and password',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['email', 'password'],
                properties: {
                  email: { type: 'string', format: 'email', example: 'mjsheth2004@gmail.com' },
                  password: { type: 'string', format: 'password', example: 'Customer@123' }
                }
              }
            }
          }
        },
        responses: {
          200: { description: 'Login successful with JWT token' },
          401: { description: 'Invalid email or password' }
        }
      }
    },
    '/api/v1/auth/send-otp': {
      post: {
        tags: ['Authentication'],
        summary: 'Send verification or login OTP to email/phone',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['target'],
                properties: {
                  target: { type: 'string', example: 'customer@example.com' },
                  purpose: { type: 'string', example: 'login', enum: ['login', 'registration', 'password_reset'] }
                }
              }
            }
          }
        },
        responses: {
          200: { description: 'OTP dispatched successfully' }
        }
      }
    },
    '/api/v1/auth/verify-otp': {
      post: {
        tags: ['Authentication'],
        summary: 'Verify received OTP and authenticate',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['target', 'otp'],
                properties: {
                  target: { type: 'string', example: 'customer@example.com' },
                  otp: { type: 'string', example: '123456' }
                }
              }
            }
          }
        },
        responses: {
          200: { description: 'OTP verified successfully' }
        }
      }
    },
    '/api/v1/auth/google': {
      post: {
        tags: ['Authentication'],
        summary: '1-Click Google OAuth login and registration',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['credential'],
                properties: {
                  credential: { type: 'string', description: 'Google ID token from frontend Google Identity Services SDK' }
                }
              }
            }
          }
        },
        responses: {
          200: { description: 'Google authentication successful' }
        }
      }
    },
    '/api/v1/auth/me': {
      get: {
        tags: ['Authentication'],
        summary: 'Get current authenticated user profile',
        security: [{ BearerAuth: [] }],
        responses: {
          200: { description: 'User profile retrieved' },
          401: { description: 'Unauthorized' }
        }
      }
    },
    '/api/v1/auth/logout': {
      post: {
        tags: ['Authentication'],
        summary: 'Log out and invalidate active backend session',
        security: [{ BearerAuth: [] }],
        requestBody: {
          required: false,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  all_devices: { type: 'boolean', description: 'Revoke all sessions for the user' }
                }
              }
            }
          }
        },
        responses: {
          200: { description: 'Logged out successfully' },
          401: { description: 'Unauthorized or session already revoked' }
        }
      }
    },

    // ==========================================
    // 2. SHOPPING CART
    // ==========================================
    '/api/v1/cart': {
      get: {
        tags: ['Shopping Cart'],
        summary: 'Get active shopping cart with seller-grouped items & bill breakdown',
        security: [{ SessionToken: [] }, { BearerAuth: [] }],
        responses: {
          200: { description: 'Active cart retrieved successfully' }
        }
      }
    },
    '/api/v1/cart/items': {
      get: {
        tags: ['Shopping Cart'],
        summary: 'Get cart items with seller grouping and subtotal thresholds',
        security: [{ SessionToken: [] }, { BearerAuth: [] }],
        responses: {
          200: { description: 'Cart items grouped by seller retrieved successfully' }
        }
      },
      post: {
        tags: ['Shopping Cart'],
        summary: 'Add a product listing to active cart',
        security: [{ SessionToken: [] }, { BearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['listing_id', 'quantity'],
                properties: {
                  listing_id: { type: 'string', format: 'uuid' },
                  quantity: { type: 'integer', minimum: 1, default: 1 }
                }
              }
            }
          }
        },
        responses: {
          201: { description: 'Item added or updated in cart' },
          400: { description: 'Insufficient stock or invalid listing' }
        }
      },
      delete: {
        tags: ['Shopping Cart'],
        summary: 'Clear all items from active cart',
        security: [{ SessionToken: [] }, { BearerAuth: [] }],
        responses: {
          200: { description: 'Cart cleared successfully' }
        }
      }
    },
    '/api/v1/cart/items/bulk': {
      post: {
        tags: ['Shopping Cart'],
        summary: 'Add or update multiple cart items atomically in bulk',
        security: [{ SessionToken: [] }, { BearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['items'],
                properties: {
                  items: {
                    type: 'array',
                    items: {
                      type: 'object',
                      required: ['listing_id', 'quantity'],
                      properties: {
                        listing_id: { type: 'string', format: 'uuid' },
                        quantity: { type: 'integer', minimum: 1 }
                      }
                    }
                  }
                }
              }
            }
          }
        },
        responses: {
          201: { description: 'Items added/updated in bulk' },
          400: { description: 'Invalid items array' }
        }
      }
    },
    '/api/v1/cart/items/merge': {
      post: {
        tags: ['Shopping Cart'],
        summary: 'Merge guest cart into authenticated customer account',
        security: [{ SessionToken: [] }, { BearerAuth: [] }],
        requestBody: {
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  customer_id: { type: 'string', format: 'uuid' },
                  session_token: { type: 'string' }
                }
              }
            }
          }
        },
        responses: {
          200: { description: 'Guest cart merged successfully' },
          400: { description: 'Missing customer_id or session_token' }
        }
      }
    },
    '/api/v1/cart/validate-stock': {
      post: {
        tags: ['Shopping Cart'],
        summary: 'Pre-checkout real-time warehouse inventory check',
        security: [{ SessionToken: [] }, { BearerAuth: [] }],
        responses: {
          200: { description: 'Inventory stock availability report' }
        }
      }
    },
    '/api/v1/cart/estimate-delivery': {
      post: {
        tags: ['Shopping Cart'],
        summary: 'Estimate delivery charges and speed per seller based on destination pincode',
        security: [{ SessionToken: [] }, { BearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['pincode'],
                properties: {
                  pincode: { type: 'string', example: '400001' },
                  delivery_speed: { type: 'string', enum: ['EXPRESS_30M', 'SAME_DAY', 'STANDARD'], default: 'EXPRESS_30M' }
                }
              }
            }
          }
        },
        responses: {
          200: { description: 'Delivery fee estimate per seller' },
          400: { description: 'Missing or invalid 6-digit pincode' }
        }
      }
    },
    '/api/v1/cart/items/{id}': {
      patch: {
        tags: ['Shopping Cart'],
        summary: 'Update cart item quantity',
        security: [{ SessionToken: [] }, { BearerAuth: [] }],
        parameters: [
          { in: 'path', name: 'id', required: true, schema: { type: 'string', format: 'uuid' } }
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['quantity'],
                properties: {
                  quantity: { type: 'integer', minimum: 0 }
                }
              }
            }
          }
        },
        responses: {
          200: { description: 'Quantity updated (item removed if quantity is 0)' }
        }
      },
      delete: {
        tags: ['Shopping Cart'],
        summary: 'Remove an item from active cart',
        security: [{ SessionToken: [] }, { BearerAuth: [] }],
        parameters: [
          { in: 'path', name: 'id', required: true, schema: { type: 'string', format: 'uuid' } }
        ],
        responses: {
          200: { description: 'Item removed from cart' }
        }
      }
    },
    '/api/v1/cart/summary': {
      get: {
        tags: ['Shopping Cart'],
        summary: 'Get financial bill breakdown (subtotal, delivery fee, taxes, discount)',
        security: [{ SessionToken: [] }, { BearerAuth: [] }],
        responses: {
          200: { description: 'Authoritative bill calculation' }
        }
      }
    },
    '/api/v1/cart/validate': {
      post: {
        tags: ['Shopping Cart'],
        summary: 'Validate real-time stock and pricing before checkout',
        security: [{ SessionToken: [] }, { BearerAuth: [] }],
        responses: {
          200: { description: 'Stock validation successful' },
          409: { description: 'Stock conflict or price changed' }
        }
      }
    },
    '/api/v1/cart/coupons': {
      get: {
        tags: ['Shopping Cart'],
        summary: 'List available and applicable discount coupons',
        responses: {
          200: { description: 'Active coupons list' }
        }
      }
    },
    '/api/v1/cart/coupon': {
      post: {
        tags: ['Shopping Cart'],
        summary: 'Apply a discount coupon code to active cart',
        security: [{ SessionToken: [] }, { BearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['code'],
                properties: { code: { type: 'string', example: 'ADAB100' } }
              }
            }
          }
        },
        responses: {
          200: { description: 'Coupon applied and discount calculated' },
          400: { description: 'Invalid or expired coupon' }
        }
      },
      delete: {
        tags: ['Shopping Cart'],
        summary: 'Remove applied coupon code from cart',
        security: [{ SessionToken: [] }, { BearerAuth: [] }],
        responses: {
          200: { description: 'Coupon removed and bill recalculated' }
        }
      }
    },
    '/api/v1/cart/merge': {
      post: {
        tags: ['Shopping Cart'],
        summary: 'Merge guest session cart into logged-in customer cart',
        security: [{ BearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['sessionToken'],
                properties: { sessionToken: { type: 'string' } }
              }
            }
          }
        },
        responses: {
          200: { description: 'Carts merged successfully' }
        }
      }
    },

    // ==========================================
    // 3. CHECKOUT & ORDERS (Phase 2 Multi-Seller Expansion)
    // ==========================================
    '/api/v1/checkout/summary': {
      get: {
        tags: ['Checkout'],
        summary: 'Definitive multi-seller checkout summary with itemized seller packages, taxes, platform fee, and active session',
        security: [{ SessionToken: [] }, { BearerAuth: [] }],
        parameters: [
          { in: 'query', name: 'cart_id', schema: { type: 'string', format: 'uuid' } },
          { in: 'query', name: 'delivery_speed', schema: { type: 'string', enum: ['STANDARD', 'EXPRESS_30M', 'SAME_DAY', 'STORE_PICKUP'] } },
          { in: 'query', name: 'coupon_code', schema: { type: 'string' } },
          { in: 'query', name: 'address_id', schema: { type: 'string', format: 'uuid' } }
        ],
        responses: {
          200: { description: 'Checkout summary with seller subtotals, delivery fees, and payable total' }
        }
      }
    },
    '/api/v1/checkout/address': {
      post: {
        tags: ['Checkout'],
        summary: 'Lock delivery address into active checkout session and re-verify serviceability',
        security: [{ SessionToken: [] }, { BearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  cart_id: { type: 'string', format: 'uuid' },
                  address_id: { type: 'string', format: 'uuid' },
                  address: { type: 'object' }
                }
              }
            }
          }
        },
        responses: {
          200: { description: 'Address locked and serviceability confirmed' },
          400: { description: 'Invalid address or unserviceable pincode' }
        }
      }
    },
    '/api/v1/checkout/delivery-slot': {
      post: {
        tags: ['Checkout'],
        summary: 'Select and confirm preferred delivery date and time window',
        security: [{ SessionToken: [] }, { BearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  cart_id: { type: 'string', format: 'uuid' },
                  slot_id: { type: 'string', format: 'uuid' },
                  slot_date: { type: 'string', format: 'date' },
                  slot_time: { type: 'string', example: '09:00 - 12:00' }
                }
              }
            }
          }
        },
        responses: {
          200: { description: 'Delivery slot confirmed' }
        }
      }
    },
    '/api/v1/checkout/shipping-method': {
      post: {
        tags: ['Checkout'],
        summary: 'Select shipping speed per seller package (Standard vs Express / Same-Day)',
        security: [{ SessionToken: [] }, { BearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  cart_id: { type: 'string', format: 'uuid' },
                  shipping_method: { type: 'string', enum: ['STANDARD', 'EXPRESS_30M', 'SAME_DAY', 'STORE_PICKUP'] },
                  seller_preferences: { type: 'object' }
                }
              }
            }
          }
        },
        responses: {
          200: { description: 'Shipping method updated with recalculated delivery fee' }
        }
      }
    },
    '/api/v1/checkout/payment-method': {
      post: {
        tags: ['Checkout'],
        summary: 'Validate eligibility and lock customer payment method (Razorpay, UPI, COD)',
        security: [{ SessionToken: [] }, { BearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['payment_method'],
                properties: {
                  cart_id: { type: 'string', format: 'uuid' },
                  payment_method: { type: 'string', enum: ['RAZORPAY', 'UPI', 'COD', 'CARD', 'NETBANKING'] },
                  upi_id: { type: 'string', example: 'customer@okhdfcbank' }
                }
              }
            }
          }
        },
        responses: {
          200: { description: 'Payment method locked to checkout session' },
          400: { description: 'Payment method ineligible (e.g. COD limit exceeded)' }
        }
      }
    },
    '/api/v1/checkout/validate': {
      post: {
        tags: ['Checkout'],
        summary: 'Atomic pre-payment transaction validator & 15-minute inventory reservation locker',
        security: [{ SessionToken: [] }, { BearerAuth: [] }],
        requestBody: {
          required: false,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  cart_id: { type: 'string', format: 'uuid' },
                  address_id: { type: 'string', format: 'uuid' },
                  coupon_code: { type: 'string' }
                }
              }
            }
          }
        },
        responses: {
          200: { description: 'Checkout validated and inventory reserved with reservation token' },
          400: { description: 'Stock, address, or coupon issue detected' }
        }
      }
    },
    '/api/v1/checkout/idempotency-check': {
      post: {
        tags: ['Checkout'],
        summary: 'Verify client idempotency key against ongoing or completed checkout operations',
        parameters: [
          { in: 'header', name: 'x-idempotency-key', schema: { type: 'string' }, description: 'Unique request idempotency UUID' }
        ],
        requestBody: {
          required: false,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  key: { type: 'string' },
                  idempotency_key: { type: 'string' },
                  request_path: { type: 'string' }
                }
              }
            }
          }
        },
        responses: {
          200: { description: 'Idempotency key acquired or cached completed response returned' },
          409: { description: 'Conflict: Request with this idempotency key is currently processing' }
        }
      }
    },
    '/api/v1/checkout/preview': {
      post: {
        tags: ['Checkout'],
        summary: 'Generate checkout preview with seller splits, taxes, and delivery estimate',
        security: [{ SessionToken: [] }, { BearerAuth: [] }],
        responses: {
          200: { description: 'Checkout preview projection' }
        }
      }
    },
    '/api/v1/checkout/delivery-slots': {
      get: {
        tags: ['Checkout'],
        summary: 'Get available delivery time slots for selected stores',
        parameters: [
          { in: 'query', name: 'store_id', schema: { type: 'string' } }
        ],
        responses: {
          200: { description: 'Available delivery slots' }
        }
      }
    },
    '/api/v1/checkout/serviceability': {
      post: {
        tags: ['Checkout'],
        summary: 'Check address pincode serviceability against store dispatch zones',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['pincode'],
                properties: {
                  pincode: { type: 'string', example: '382470' },
                  lat: { type: 'number', example: 23.1147 },
                  lng: { type: 'number', example: 72.5385 }
                }
              }
            }
          }
        },
        responses: {
          200: { description: 'Serviceability evaluated with nearest fulfillment hubs' }
        }
      }
    },
    '/api/v1/checkout/payment-intent': {
      post: {
        tags: ['Checkout'],
        summary: 'Initialize payment session and obtain payment intent or Razorpay Order ID',
        security: [{ BearerAuth: [] }, { IdempotencyKey: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['addressId', 'paymentMethod'],
                properties: {
                  addressId: { type: 'string', format: 'uuid' },
                  paymentMethod: { type: 'string', example: 'ONLINE_RAZORPAY', enum: ['ONLINE_RAZORPAY', 'COD', 'WALLET'] },
                  deliverySlotId: { type: 'string' }
                }
              }
            }
          }
        },
        responses: {
          200: { description: 'Payment intent created with order details' }
        }
      }
    },
    '/api/v1/checkout/place-order': {
      post: {
        tags: ['Checkout'],
        summary: 'Finalize order submission with multi-seller sub-order distribution',
        security: [{ BearerAuth: [] }, { IdempotencyKey: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['addressId', 'paymentMethod'],
                properties: {
                  addressId: { type: 'string', format: 'uuid' },
                  paymentMethod: { type: 'string', example: 'ONLINE_RAZORPAY' },
                  razorpayPaymentId: { type: 'string' },
                  razorpayOrderId: { type: 'string' },
                  razorpaySignature: { type: 'string' }
                }
              }
            }
          }
        },
        responses: {
          201: { description: 'Order placed successfully' }
        }
      }
    },

    // ==========================================
    // 4. ORDERS & SHIPMENT TRACKING
    // ==========================================
    '/api/v1/orders': {
      get: {
        tags: ['Orders & Tracking'],
        summary: 'List orders for authenticated customer',
        security: [{ BearerAuth: [] }],
        responses: {
          200: { description: 'List of customer orders' }
        }
      }
    },
    '/api/v1/orders/{id}': {
      get: {
        tags: ['Orders & Tracking'],
        summary: 'Get comprehensive order detail with package items and merchant info',
        security: [{ BearerAuth: [] }],
        parameters: [
          { in: 'path', name: 'id', required: true, schema: { type: 'string', format: 'uuid' } }
        ],
        responses: {
          200: { description: 'Detailed order information' }
        }
      }
    },
    '/api/v1/orders/{id}/tracking': {
      get: {
        tags: ['Orders & Tracking'],
        summary: 'Real-time delivery telemetry, rider coordinates & ETA',
        security: [{ BearerAuth: [] }],
        parameters: [
          { in: 'path', name: 'id', required: true, schema: { type: 'string', format: 'uuid' } }
        ],
        responses: {
          200: { description: 'Tracking telemetry and milestones' }
        }
      }
    },
    '/api/v1/orders/{id}/invoice': {
      get: {
        tags: ['Orders & Tracking'],
        summary: 'Download or view official GST Tax Invoice',
        security: [{ BearerAuth: [] }],
        parameters: [
          { in: 'path', name: 'id', required: true, schema: { type: 'string', format: 'uuid' } }
        ],
        responses: {
          200: { description: 'Tax invoice data and formatted print bill' }
        }
      }
    },
    '/api/v1/orders/{id}/cancel': {
      post: {
        tags: ['Orders & Tracking'],
        summary: 'Cancel an active eligible order',
        security: [{ BearerAuth: [] }],
        parameters: [
          { in: 'path', name: 'id', required: true, schema: { type: 'string', format: 'uuid' } }
        ],
        requestBody: {
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: { reason: { type: 'string', example: 'Order placed by mistake' } }
              }
            }
          }
        },
        responses: {
          200: { description: 'Order cancelled and refund queued' }
        }
      }
    },
    '/api/v1/orders/{id}/reorder': {
      post: {
        tags: ['Orders & Tracking'],
        summary: 'Re-add all available items from a prior order to active cart',
        security: [{ BearerAuth: [] }],
        parameters: [
          { in: 'path', name: 'id', required: true, schema: { type: 'string', format: 'uuid' } }
        ],
        responses: {
          200: { description: 'Items added to shopping cart' }
        }
      }
    },

    // --- Phase 4 Enterprise Order Lifecycle & Multi-Package Tracking ---
    '/api/v1/customers/me/orders/{id}/payment': {
      get: {
        tags: ['Orders & Tracking'],
        summary: 'Get itemized payment receipt, gateway status, and refund deductions',
        security: [{ BearerAuth: [] }],
        parameters: [
          { in: 'path', name: 'id', required: true, schema: { type: 'string', format: 'uuid' } }
        ],
        responses: {
          200: { description: 'Detailed payment receipt breakdown returned' },
          404: { description: 'Order not found' }
        }
      }
    },
    '/api/v1/customers/me/orders/{id}/invoice/download': {
      get: {
        tags: ['Orders & Tracking'],
        summary: 'Download official GST tax invoice with full itemized breakdown',
        security: [{ BearerAuth: [] }],
        parameters: [
          { in: 'path', name: 'id', required: true, schema: { type: 'string', format: 'uuid' } }
        ],
        responses: {
          200: { description: 'Official tax invoice download URL and JSON payload' },
          404: { description: 'Order or invoice not found' }
        }
      }
    },
    '/api/v1/customers/me/orders/{id}/cancel/preview': {
      post: {
        tags: ['Orders & Tracking'],
        summary: 'Preview order cancellation feasibility, refund destination, and cancellation reasons',
        security: [{ BearerAuth: [] }],
        parameters: [
          { in: 'path', name: 'id', required: true, schema: { type: 'string', format: 'uuid' } }
        ],
        responses: {
          200: { description: 'Cancellation preview data with eligibility flag and refund destination' },
          404: { description: 'Order not found' }
        }
      }
    },
    '/api/v1/customers/me/orders/{id}/cancel/confirm': {
      post: {
        tags: ['Orders & Tracking'],
        summary: 'Confirm order cancellation, restock inventory, trigger refund, and update status',
        security: [{ BearerAuth: [] }],
        parameters: [
          { in: 'path', name: 'id', required: true, schema: { type: 'string', format: 'uuid' } }
        ],
        requestBody: {
          required: false,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  reason: { type: 'string', example: 'Found a better price elsewhere' },
                  notes: { type: 'string' }
                }
              }
            }
          }
        },
        responses: {
          200: { description: 'Order cancelled, inventory restocked, and refund processed' },
          400: { description: 'Order is not eligible for cancellation' }
        }
      }
    },
    '/api/v1/customers/me/orders/{id}/reorder/validate': {
      post: {
        tags: ['Orders & Tracking'],
        summary: 'Validate prior order items for current stock, active status, and price differences',
        security: [{ BearerAuth: [] }],
        parameters: [
          { in: 'path', name: 'id', required: true, schema: { type: 'string', format: 'uuid' } }
        ],
        responses: {
          200: { description: 'Reorder validation result with available and unavailable items' },
          404: { description: 'Order not found' }
        }
      }
    },
    '/api/v1/customers/me/orders/{id}/items': {
      get: {
        tags: ['Orders & Tracking'],
        summary: 'Get granular item-level tracking, store grouping, and package assignments',
        security: [{ BearerAuth: [] }],
        parameters: [
          { in: 'path', name: 'id', required: true, schema: { type: 'string', format: 'uuid' } }
        ],
        responses: {
          200: { description: 'List of order items with status badges and package tracking details' },
          404: { description: 'Order not found' }
        }
      }
    },
    '/api/v1/customers/me/orders/{id}/shipments/{shipmentId}': {
      get: {
        tags: ['Orders & Tracking'],
        summary: 'Get dedicated carrier package details, tracking link, and transit milestones',
        security: [{ BearerAuth: [] }],
        parameters: [
          { in: 'path', name: 'id', required: true, schema: { type: 'string', format: 'uuid' } },
          { in: 'path', name: 'shipmentId', required: true, schema: { type: 'string', format: 'uuid' } }
        ],
        responses: {
          200: { description: 'Shipment package details with carrier and timeline' },
          404: { description: 'Shipment or order not found' }
        }
      }
    },
    '/api/v1/customers/me/orders/{id}/delivery-eta': {
      get: {
        tags: ['Orders & Tracking'],
        summary: 'Get dynamic real-time delivery ETA calculation and service guarantee',
        security: [{ BearerAuth: [] }],
        parameters: [
          { in: 'path', name: 'id', required: true, schema: { type: 'string', format: 'uuid' } }
        ],
        responses: {
          200: { description: 'Real-time dynamic delivery ETA and promise' },
          404: { description: 'Order not found' }
        }
      }
    },

    // ==========================================
    // 5. PAYMENTS & GATEWAY INTEGRATIONS (Phase 3 Enterprise Expansion)
    // ==========================================
    '/api/v1/payments/providers': {
      get: {
        tags: ['Payments'],
        summary: 'List available payment gateways and active payment methods',
        responses: {
          200: { description: 'Active payment providers and configuration' }
        }
      }
    },
    '/api/v1/payments/orders': {
      post: {
        tags: ['Payments'],
        summary: 'Create an official payment order in gateway tied to cart/order',
        security: [{ BearerAuth: [] }, { SessionToken: [] }, { IdempotencyKey: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['order_id'],
                properties: {
                  order_id: { type: 'string', format: 'uuid' },
                  amount: { type: 'number' },
                  currency: { type: 'string', default: 'INR' },
                  payment_method: { type: 'string', default: 'CARD' }
                }
              }
            }
          }
        },
        responses: {
          201: { description: 'Payment order created with gateway order ID' }
        }
      }
    },
    '/api/v1/payments/{id}/status': {
      get: {
        tags: ['Payments'],
        summary: 'Real-time verified status check directly with database & audit logs',
        parameters: [
          { in: 'path', name: 'id', required: true, schema: { type: 'string' } }
        ],
        responses: {
          200: { description: 'Verified payment status and transaction history' }
        }
      }
    },
    '/api/v1/payments/{id}/capture': {
      post: {
        tags: ['Payments'],
        summary: 'Officially capture an authorized payment hold',
        security: [{ BearerAuth: [] }, { IdempotencyKey: [] }],
        parameters: [
          { in: 'path', name: 'id', required: true, schema: { type: 'string' } }
        ],
        responses: {
          200: { description: 'Payment hold successfully captured' }
        }
      }
    },
    '/api/v1/payments/{id}/cancel': {
      post: {
        tags: ['Payments'],
        summary: 'Cancel uncaptured or abandoned payment attempt',
        security: [{ BearerAuth: [] }, { IdempotencyKey: [] }],
        parameters: [
          { in: 'path', name: 'id', required: true, schema: { type: 'string' } }
        ],
        responses: {
          200: { description: 'Payment attempt cancelled' }
        }
      }
    },
    '/api/v1/payments/{id}/refund': {
      post: {
        tags: ['Payments'],
        summary: 'Initiate automated refund back to customer source',
        security: [{ BearerAuth: [] }, { IdempotencyKey: [] }],
        parameters: [
          { in: 'path', name: 'id', required: true, schema: { type: 'string' } }
        ],
        requestBody: {
          required: false,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  amount: { type: 'number' },
                  reason: { type: 'string' },
                  return_id: { type: 'string', format: 'uuid' }
                }
              }
            }
          }
        },
        responses: {
          200: { description: 'Refund processed successfully' }
        }
      }
    },
    '/api/v1/payments/{id}/refunds': {
      get: {
        tags: ['Payments'],
        summary: 'Fetch all refund transaction attempts and ARN tracking numbers for this payment',
        parameters: [
          { in: 'path', name: 'id', required: true, schema: { type: 'string' } }
        ],
        responses: {
          200: { description: 'List of refund attempts' }
        }
      }
    },
    '/api/v1/webhooks/razorpay': {
      post: {
        tags: ['Payments'],
        summary: 'Razorpay webhook receiver with HMAC signature validation',
        requestBody: {
          required: true,
          content: {
            'application/json': { schema: { type: 'object' } }
          }
        },
        responses: {
          200: { description: 'Webhook processed' }
        }
      }
    },
    '/api/v1/webhooks/stripe': {
      post: {
        tags: ['Payments'],
        summary: 'Stripe webhook receiver for card payment intents',
        requestBody: {
          required: true,
          content: {
            'application/json': { schema: { type: 'object' } }
          }
        },
        responses: {
          200: { description: 'Stripe webhook processed' }
        }
      }
    },
    '/api/v1/webhooks/paypal': {
      post: {
        tags: ['Payments'],
        summary: 'PayPal webhook receiver for wallet transactions',
        requestBody: {
          required: true,
          content: {
            'application/json': { schema: { type: 'object' } }
          }
        },
        responses: {
          200: { description: 'PayPal webhook processed' }
        }
      }
    },
    '/api/v1/webhooks/payment/{provider}/replay': {
      post: {
        tags: ['Payments'],
        summary: 'Administrative and automated recovery tool to re-run dropped webhooks',
        parameters: [
          { in: 'path', name: 'provider', required: true, schema: { type: 'string', enum: ['razorpay', 'stripe', 'paypal'] } }
        ],
        requestBody: {
          required: false,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  webhook_id: { type: 'string', format: 'uuid' },
                  event_type: { type: 'string' }
                }
              }
            }
          }
        },
        responses: {
          200: { description: 'Webhook replayed successfully' }
        }
      }
    },
    '/api/v1/payments/{id}/confirm': {
      post: {
        tags: ['Payments'],
        summary: 'Verify Razorpay payment signature & update payment status',
        security: [{ BearerAuth: [] }],
        parameters: [
          { in: 'path', name: 'id', required: true, schema: { type: 'string', format: 'uuid' } }
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['razorpay_payment_id', 'razorpay_order_id', 'razorpay_signature'],
                properties: {
                  razorpay_payment_id: { type: 'string' },
                  razorpay_order_id: { type: 'string' },
                  razorpay_signature: { type: 'string' }
                }
              }
            }
          }
        },
        responses: {
          200: { description: 'Payment confirmed and verified' },
          400: { description: 'Invalid payment signature' }
        }
      }
    },
    '/api/v1/payments/{id}/retry': {
      post: {
        tags: ['Payments'],
        summary: 'Re-attempt a failed payment intent with alternate method',
        security: [{ BearerAuth: [] }],
        parameters: [
          { in: 'path', name: 'id', required: true, schema: { type: 'string', format: 'uuid' } }
        ],
        responses: {
          200: { description: 'Payment intent refreshed' }
        }
      }
    },
    '/api/v1/payments/webhook': {
      post: {
        tags: ['Payments'],
        summary: 'Receive asynchronous payment capture/failure webhooks from Razorpay',
        requestBody: {
          required: true,
          content: {
            'application/json': { schema: { type: 'object' } }
          }
        },
        responses: {
          200: { description: 'Webhook received and processed' }
        }
      }
    },

    // ==========================================
    // 6. RETURNS & REFUNDS
    // ==========================================
    '/api/v1/returns': {
      get: {
        tags: ['Returns & Replacements'],
        summary: 'List customer return and replacement requests',
        security: [{ BearerAuth: [] }],
        responses: {
          200: { description: 'Return requests retrieved' }
        }
      }
    },
    '/api/v1/orders/{id}/return': {
      post: {
        tags: ['Returns & Replacements'],
        summary: 'Request item return or replacement with reason',
        security: [{ BearerAuth: [] }],
        parameters: [
          { in: 'path', name: 'id', required: true, schema: { type: 'string', format: 'uuid' } }
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['items', 'reason'],
                properties: {
                  items: { type: 'array', items: { type: 'object' } },
                  reason: { type: 'string', example: 'Damaged item received' },
                  comments: { type: 'string' }
                }
              }
            }
          }
        },
        responses: {
          201: { description: 'Return ticket created' }
        }
      }
    },
    '/api/v1/returns/{id}/evidence': {
      post: {
        tags: ['Returns & Replacements'],
        summary: 'Upload photographic evidence for a return claim',
        security: [{ BearerAuth: [] }],
        parameters: [
          { in: 'path', name: 'id', required: true, schema: { type: 'string', format: 'uuid' } }
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['mediaUrl'],
                properties: { mediaUrl: { type: 'string' }, caption: { type: 'string' } }
              }
            }
          }
        },
        responses: {
          200: { description: 'Evidence attached to return request' }
        }
      }
    },
    '/api/v1/refunds': {
      get: {
        tags: ['Refunds & Disputes'],
        summary: 'List customer refund transactions and status',
        security: [{ BearerAuth: [] }],
        responses: {
          200: { description: 'Refund history retrieved' }
        }
      }
    },

    // --- Phase 5 Reverse Logistics: Returns, Pickups & Refund Disputes ---
    '/api/v1/customers/me/orders/{id}/return/eligibility': {
      post: {
        tags: ['Returns & Reverse Logistics'],
        summary: 'Evaluate order/item return policy, category eligibility & 7-day time window',
        security: [{ BearerAuth: [] }],
        parameters: [
          { in: 'path', name: 'id', required: true, schema: { type: 'string', format: 'uuid' } }
        ],
        requestBody: {
          required: false,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  items: { type: 'array', items: { type: 'object' } }
                }
              }
            }
          }
        },
        responses: {
          200: { description: 'Return eligibility evaluated with countdown & item flags' }
        }
      }
    },
    '/api/v1/customers/me/returns/{id}/label': {
      post: {
        tags: ['Returns & Reverse Logistics'],
        summary: 'Generate printable return shipping label with courier barcodes and warehouse address',
        security: [{ BearerAuth: [] }],
        parameters: [
          { in: 'path', name: 'id', required: true, schema: { type: 'string', format: 'uuid' } }
        ],
        responses: {
          200: { description: 'Printable return shipping label payload generated' }
        }
      }
    },
    '/api/v1/customers/me/returns/{id}/pickup': {
      post: {
        tags: ['Returns & Reverse Logistics'],
        summary: 'Schedule doorstep pickup date, time slot & assign reverse logistics courier agent',
        security: [{ BearerAuth: [] }],
        parameters: [
          { in: 'path', name: 'id', required: true, schema: { type: 'string', format: 'uuid' } }
        ],
        requestBody: {
          required: false,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  pickupDate: { type: 'string', format: 'date' },
                  timeSlot: { type: 'string', example: '10:00 AM - 01:00 PM' },
                  pickupAddress: { type: 'object' }
                }
              }
            }
          }
        },
        responses: {
          200: { description: 'Doorstep pickup appointment confirmed with agent details' }
        }
      }
    },
    '/api/v1/customers/me/returns/{id}/cancel/confirm': {
      post: {
        tags: ['Returns & Reverse Logistics'],
        summary: 'Customer cancellation of active return request (keep the items)',
        security: [{ BearerAuth: [] }],
        parameters: [
          { in: 'path', name: 'id', required: true, schema: { type: 'string', format: 'uuid' } }
        ],
        requestBody: {
          required: false,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  reason: { type: 'string', example: 'Decided to keep the item' }
                }
              }
            }
          }
        },
        responses: {
          200: { description: 'Return request successfully cancelled' }
        }
      }
    },
    '/api/v1/customers/me/returns/{id}/status-history': {
      get: {
        tags: ['Returns & Reverse Logistics'],
        summary: 'Chronological return timeline: initiated -> scheduled -> picked up -> inspected -> refunded',
        security: [{ BearerAuth: [] }],
        parameters: [
          { in: 'path', name: 'id', required: true, schema: { type: 'string', format: 'uuid' } }
        ],
        responses: {
          200: { description: 'Chronological return event timeline and milestone matrix' }
        }
      }
    },
    '/api/v1/customers/me/refunds/summary': {
      get: {
        tags: ['Refunds & Disputes'],
        summary: 'Consolidated customer refund statement: total refunded, pending, and failed',
        security: [{ BearerAuth: [] }],
        responses: {
          200: { description: 'Consolidated financial statement of all refunds' }
        }
      }
    },
    '/api/v1/customers/me/refunds/{id}/dispute': {
      post: {
        tags: ['Refunds & Disputes'],
        summary: 'Customer dispute and escalation ticket creation for delayed refund or rejected return',
        security: [{ BearerAuth: [] }],
        parameters: [
          { in: 'path', name: 'id', required: true, schema: { type: 'string', format: 'uuid' } }
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['reason'],
                properties: {
                  reason: { type: 'string', example: 'REFUND_DELAYED' },
                  notes: { type: 'string', example: 'Bank has not received credit after 7 days' },
                  attachments: { type: 'array', items: { type: 'string' } }
                }
              }
            }
          }
        },
        responses: {
          201: { description: 'High-priority refund dispute ticket created' }
        }
      }
    },

    // ==========================================
    // 7. CUSTOMER PROFILE, ADDRESSES & NOTIFICATIONS
    // ==========================================
    '/api/v1/customers/me/addresses': {
      get: {
        tags: ['Customer Addresses'],
        summary: 'Get saved customer delivery addresses',
        security: [{ BearerAuth: [] }],
        responses: {
          200: { description: 'List of saved addresses', content: { 'application/json': { schema: { type: 'array', items: { $ref: '#/components/schemas/Address' } } } } }
        }
      },
      post: {
        tags: ['Customer Addresses'],
        summary: 'Add a new saved delivery address',
        security: [{ BearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: { $ref: '#/components/schemas/Address' }
            }
          }
        },
        responses: {
          201: { description: 'Address saved successfully' }
        }
      }
    },
    '/api/v1/customers/me/addresses/validate': {
      post: {
        tags: ['Customer Addresses'],
        summary: 'Validate and normalize delivery pincode, city, and state',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['pincode'],
                properties: { pincode: { type: 'string', example: '382470' } }
              }
            }
          }
        },
        responses: {
          200: { description: 'Normalized city and state returned' }
        }
      }
    },
    '/api/v1/customers/me/payment-methods/{id}': {
      get: {
        tags: ['Payments'],
        summary: 'Get details of a specific saved payment card or instrument',
        security: [{ BearerAuth: [] }],
        parameters: [
          { in: 'path', name: 'id', required: true, schema: { type: 'string', format: 'uuid' } }
        ],
        responses: {
          200: { description: 'Saved payment instrument details' }
        }
      },
      patch: {
        tags: ['Payments'],
        summary: 'Update nickname or billing address for a saved payment instrument',
        security: [{ BearerAuth: [] }],
        parameters: [
          { in: 'path', name: 'id', required: true, schema: { type: 'string', format: 'uuid' } }
        ],
        requestBody: {
          required: false,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  nickname: { type: 'string', example: 'Shopping Card' },
                  billing_address: { type: 'object' },
                  is_default: { type: 'boolean' }
                }
              }
            }
          }
        },
        responses: {
          200: { description: 'Payment method updated' }
        }
      }
    },
    '/api/v1/customers/me/payment-methods/{id}/default': {
      post: {
        tags: ['Payments'],
        summary: 'Set a saved payment method as primary default for one-click checkout',
        security: [{ BearerAuth: [] }],
        parameters: [
          { in: 'path', name: 'id', required: true, schema: { type: 'string', format: 'uuid' } }
        ],
        responses: {
          200: { description: 'Payment method set as primary default' }
        }
      }
    },
    '/api/v1/customers/me/notifications': {
      get: {
        tags: ['Notifications'],
        summary: 'List in-app customer notifications and delivery alerts',
        security: [{ BearerAuth: [] }],
        responses: {
          200: { description: 'Notification cards retrieved' }
        }
      }
    },
    '/api/v1/customers/me/notifications/unread-count': {
      get: {
        tags: ['Notifications'],
        summary: 'Get real-time unread notifications count for UI badges',
        security: [{ BearerAuth: [] }],
        responses: {
          200: { description: 'Unread notification count', content: { 'application/json': { schema: { type: 'object', properties: { count: { type: 'integer', example: 3 } } } } } }
        }
      }
    },
    '/api/v1/customers/me/notifications/read-all': {
      post: {
        tags: ['Notifications'],
        summary: 'Mark all customer notifications as read',
        security: [{ BearerAuth: [] }],
        responses: {
          200: { description: 'All notifications marked as read' }
        }
      }
    },

    // ==========================================
    // 8. REWARDS & SUPPORT
    // ==========================================
    '/api/v1/rewards': {
      get: {
        tags: ['Rewards & Points'],
        summary: 'Get current customer reward points balance and tier',
        security: [{ BearerAuth: [] }],
        responses: {
          200: { description: 'Loyalty points balance' }
        }
      }
    },
    '/api/v1/rewards/ledger': {
      get: {
        tags: ['Rewards & Points'],
        summary: 'Transaction ledger of earned, spent, and expired points',
        security: [{ BearerAuth: [] }],
        responses: {
          200: { description: 'Points transaction ledger' }
        }
      }
    },
    '/api/v1/rewards/redeem': {
      post: {
        tags: ['Rewards & Points'],
        summary: 'Redeem points against active checkout bill',
        security: [{ BearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['points'],
                properties: { points: { type: 'integer', minimum: 10, example: 50 } }
              }
            }
          }
        },
        responses: {
          200: { description: 'Points redeemed as discount' }
        }
      }
    },
    '/api/v1/support/tickets': {
      get: {
        tags: ['Help & Support'],
        summary: 'List customer support tickets',
        security: [{ BearerAuth: [] }],
        responses: {
          200: { description: 'Support tickets list' }
        }
      },
      post: {
        tags: ['Help & Support'],
        summary: 'Create a new customer support ticket',
        security: [{ BearerAuth: [] }],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['subject', 'message'],
                properties: {
                  subject: { type: 'string', example: 'Missing item in order' },
                  category: { type: 'string', example: 'ORDER_ISSUE' },
                  message: { type: 'string', example: 'One item was not delivered.' }
                }
              }
            }
          }
        },
        responses: {
          201: { description: 'Support ticket opened' }
        }
      }
    },
    '/api/v1/support/tickets/{id}/messages': {
      post: {
        tags: ['Help & Support'],
        summary: 'Send reply message in an active support ticket',
        security: [{ BearerAuth: [] }],
        parameters: [
          { in: 'path', name: 'id', required: true, schema: { type: 'string', format: 'uuid' } }
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['message'],
                properties: { message: { type: 'string', example: 'Thank you for following up.' } }
              }
            }
          }
        },
        responses: {
          201: { description: 'Message sent' }
        }
      }
    },

    // ==========================================
    // 9. REVIEWS & RATINGS
    // ==========================================
    '/api/v1/products/{id}/reviews': {
      get: {
        tags: ['Reviews & Ratings'],
        summary: 'Get customer ratings and reviews for a product',
        parameters: [
          { in: 'path', name: 'id', required: true, schema: { type: 'string', format: 'uuid' } }
        ],
        responses: {
          200: { description: 'Product reviews list with average score' }
        }
      },
      post: {
        tags: ['Reviews & Ratings'],
        summary: 'Post a verified purchase rating & review',
        security: [{ BearerAuth: [] }],
        parameters: [
          { in: 'path', name: 'id', required: true, schema: { type: 'string', format: 'uuid' } }
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['rating', 'title', 'comment'],
                properties: {
                  rating: { type: 'integer', minimum: 1, maximum: 5, example: 5 },
                  title: { type: 'string', example: 'Excellent quality and fast delivery' },
                  comment: { type: 'string', example: 'Very fresh groceries delivered in 20 minutes.' }
                }
              }
            }
          }
        },
        responses: {
          201: { description: 'Review submitted' }
        }
      }
    },

    // ==========================================
    // PHASE 6: SOCIAL PROOF (REVIEWS) & SUPPORT SLA (APIs 43-48)
    // ==========================================
    '/api/v1/customers/me/reviews/{id}': {
      get: {
        tags: ['Reviews & Ratings'],
        summary: 'API 43: Get customer own review by ID',
        security: [{ BearerAuth: [] }],
        parameters: [
          { in: 'path', name: 'id', required: true, schema: { type: 'string', format: 'uuid' } }
        ],
        responses: {
          200: { description: 'Review details with attached media, replies, and helpful count' },
          404: { description: 'Review not found' }
        }
      },
      patch: {
        tags: ['Reviews & Ratings'],
        summary: 'API 44: Update review text, rating, or photos within allowed edit window',
        security: [{ BearerAuth: [] }],
        parameters: [
          { in: 'path', name: 'id', required: true, schema: { type: 'string', format: 'uuid' } }
        ],
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                properties: {
                  rating: { type: 'integer', minimum: 1, maximum: 5 },
                  title: { type: 'string' },
                  comment: { type: 'string' }
                }
              }
            }
          }
        },
        responses: {
          200: { description: 'Review updated successfully' },
          400: { description: 'Invalid rating or payload' }
        }
      },
      delete: {
        tags: ['Reviews & Ratings'],
        summary: 'API 45: Delete customer review and recalculate store/product rating',
        security: [{ BearerAuth: [] }],
        parameters: [
          { in: 'path', name: 'id', required: true, schema: { type: 'string', format: 'uuid' } }
        ],
        responses: {
          200: { description: 'Review deleted successfully' },
          404: { description: 'Review not found' }
        }
      }
    },
    '/api/v1/customers/me/reviews/{id}/helpful': {
      post: {
        tags: ['Reviews & Ratings'],
        summary: 'API 46: Upvote another customer review as helpful',
        security: [{ BearerAuth: [] }],
        parameters: [
          { in: 'path', name: 'id', required: true, schema: { type: 'string', format: 'uuid' } }
        ],
        responses: {
          200: { description: 'Helpful vote registered (idempotent)' }
        }
      },
      delete: {
        tags: ['Reviews & Ratings'],
        summary: 'API 47: Remove helpful upvote from review',
        security: [{ BearerAuth: [] }],
        parameters: [
          { in: 'path', name: 'id', required: true, schema: { type: 'string', format: 'uuid' } }
        ],
        responses: {
          200: { description: 'Helpful vote removed (idempotent)' }
        }
      }
    },
    '/api/v1/customers/me/support/tickets/{id}/status': {
      get: {
        tags: ['Help & Support'],
        summary: 'API 48: Real-time resolution status, priority, and SLA countdown for support ticket',
        security: [{ BearerAuth: [] }],
        parameters: [
          { in: 'path', name: 'id', required: true, schema: { type: 'string', format: 'uuid' } }
        ],
        responses: {
          200: { description: 'Real-time ticket status, SLA deadline, time remaining, and lifecycle progress stages' }
        }
      }
    },

    // ==========================================
    // 10. CATALOG & STORE DISCOVERY
    // ==========================================
    '/api/v1/catalog/home': {
      get: {
        tags: ['Catalog & Discovery'],
        summary: 'Get home merchandising blocks (featured categories, trending, local shops)',
        responses: {
          200: { description: 'Home page catalog content' }
        }
      }
    },
    '/api/v1/catalog/categories': {
      get: {
        tags: ['Catalog & Discovery'],
        summary: 'List all store categories with child categories',
        responses: {
          200: { description: 'Category tree' }
        }
      }
    },
    '/api/v1/catalog/search': {
      get: {
        tags: ['Catalog & Discovery'],
        summary: 'Search products and local shops with full-text search and filters',
        parameters: [
          { in: 'query', name: 'q', schema: { type: 'string' } },
          { in: 'query', name: 'category', schema: { type: 'string' } },
          { in: 'query', name: 'store_id', schema: { type: 'string' } },
          { in: 'query', name: 'minPrice', schema: { type: 'number' } },
          { in: 'query', name: 'maxPrice', schema: { type: 'number' } },
          { in: 'query', name: 'sortBy', schema: { type: 'string', enum: ['relevance', 'price_asc', 'price_desc', 'rating_desc'] } }
        ],
        responses: {
          200: { description: 'Filtered search results' }
        }
      }
    },
    '/api/v1/catalog/stores': {
      get: {
        tags: ['Catalog & Discovery'],
        summary: 'List verified local merchant shops and stores in user zone',
        responses: {
          200: { description: 'Verified shops list' }
        }
      }
    }
  }
};

module.exports = swaggerDocument;
