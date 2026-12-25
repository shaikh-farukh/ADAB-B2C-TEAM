import {
  CampaignItem,
  CreditTx,
  FleetDriver,
  FleetVehicle,
  LogisticsProvider,
  MessageThread,
  NotificationItem,
  OfferItem,
  OrderRecord,
  OrderStatus,
  PartnerEntity,
  Product,
  ReturnRequest,
} from '../types';

export const mapProduct = (raw: any): Product => {
  const price = Number(raw.selling_price ?? raw.price ?? raw.unit_price ?? raw.wholesale_price ?? 0);
  const mrp = Number(raw.mrp ?? raw.max_retail_price ?? price);
  const wholesalePrice = Number(raw.wholesale_price ?? raw.b2b_price ?? raw.dealer_price ?? price);
  const discountPct = mrp > 0 ? Math.max(0, Math.round(((mrp - price) / mrp) * 100)) : 0;

  return {
    id: String(raw.id ?? raw.listing_id ?? raw.product_id ?? Math.random()),
    name: String(raw.name ?? raw.title ?? raw.product_name ?? 'Untitled Product'),
    brand: String(raw.brand ?? raw.brand_name ?? raw.manufacturer_name ?? 'ADAB'),
    category: String(raw.category_name ?? raw.category ?? 'General'),
    sku: String(raw.sku ?? raw.product_code ?? raw.barcode ?? '-'),
    mrp,
    price,
    wholesalePrice,
    stock: Number(raw.stock_quantity ?? raw.stock ?? raw.quantity ?? 0),
    moq: Number(raw.moq ?? raw.min_order_qty ?? 1),
    unit: String(raw.unit ?? 'Unit'),
    discountPct,
    rating: Number(raw.rating ?? 0),
    active:
      raw.is_active !== undefined
        ? Boolean(raw.is_active)
        : raw.is_published !== undefined
        ? Boolean(raw.is_published)
        : String(raw.status ?? 'active').toLowerCase() === 'active',
    tierSlabs: Array.isArray(raw.tier_slabs) ? raw.tier_slabs : [],
    description: String(raw.description ?? ''),
  };
};

export const mapOrder = (raw: any): OrderRecord => ({
  id: String(raw.id ?? raw.order_id ?? ''),
  code: String(raw.order_number ?? raw.code ?? raw.id ?? ''),
  partyName: String(
    raw.customer_name ??
      raw.shop_name ??
      raw.distributor_name ??
      raw.buyer_name ??
      raw.party_name ??
      'Order Partner'
  ),
  partyType: raw.distributor_name
    ? 'Distributor'
    : raw.shop_name
    ? 'Seller Shop'
    : raw.manufacturer_name
    ? 'Manufacturer'
    : 'Customer',
  itemsCount: Number(raw.items_count ?? (Array.isArray(raw.items) ? raw.items.length : 1)),
  total: Number(raw.total_amount ?? raw.total ?? raw.grand_total ?? 0),
  status: normalizeStatus(raw.status),
  date: String(raw.created_at ?? raw.date ?? '').slice(0, 16).replace('T', ' '),
  paymentStatus: (raw.payment_status ?? 'Pending') as any,
  eta: raw.eta ?? raw.estimated_delivery,
  driverName: raw.driver_name,
  driverPhone: raw.driver_phone,
  vehicleNo: raw.vehicle_number,
  cartons: Number(raw.cartons ?? raw.box_count ?? 0) || undefined,
  invoiceNo: raw.invoice_number ?? raw.invoice_no,
});

function normalizeStatus(status?: string): OrderStatus {
  const s = String(status ?? 'Pending').toLowerCase();
  if (s === 'new') return 'New';
  if (s === 'accepted' || s === 'confirmed') return 'Accepted';
  if (s === 'packing' || s === 'packed') return 'Packing';
  if (s === 'processing') return 'Processing';
  if (s === 'shipped') return 'Shipped';
  if (s === 'in_transit' || s === 'in transit') return 'In Transit';
  if (s === 'dispatched') return 'Dispatched';
  if (s === 'delivered') return 'Delivered';
  if (s === 'completed') return 'Completed';
  if (s === 'cancelled' || s === 'rejected') return 'Cancelled';
  return 'Pending';
}

export const mapTx = (raw: any): CreditTx => ({
  id: String(raw.id ?? raw.reference_id ?? Math.random()),
  title: String(raw.description ?? raw.title ?? raw.type ?? 'Transaction'),
  ref: String(raw.reference_id ?? raw.ref ?? raw.utr ?? raw.id ?? ''),
  date: String(raw.created_at ?? raw.date ?? '').slice(0, 10),
  amount: Number(raw.amount ?? raw.debit ?? raw.credit ?? 0),
  type: raw.debit > 0 || String(raw.type).toLowerCase() === 'debit' ? 'debit' : 'credit',
  status:
    String(raw.status ?? 'Pending').toLowerCase() === 'paid' ||
    String(raw.status ?? '').toLowerCase() === 'completed'
      ? 'Paid'
      : String(raw.status ?? '').toLowerCase() === 'due'
      ? 'Due'
      : 'Pending',
});

export const mapReturn = (raw: any): ReturnRequest => ({
  id: String(raw.id ?? raw.return_id ?? ''),
  orderCode: String(raw.order_number ?? raw.order_id ?? ''),
  customer: String(raw.customer_name ?? raw.buyer_name ?? 'Customer'),
  productName: String(raw.product_name ?? raw.reason ?? 'Return Item'),
  reason: String(raw.reason ?? ''),
  amount: Number(raw.refund_amount ?? raw.amount ?? 0),
  status: (String(raw.status ?? 'Requested').charAt(0).toUpperCase() +
    String(raw.status ?? 'requested').slice(1)) as ReturnRequest['status'],
  date: String(raw.created_at ?? '').slice(0, 10),
});

export const mapOffer = (raw: any): OfferItem => ({
  id: String(raw.id ?? raw.coupon_id ?? ''),
  title: String(raw.title ?? raw.name ?? raw.code ?? 'Offer'),
  code: String(raw.code ?? raw.coupon_code ?? ''),
  discountText: String(raw.discount_text ?? `${raw.discount_value ?? 0} OFF`),
  validTill: String(raw.valid_till ?? raw.expires_at ?? '').slice(0, 10),
  redemptions: Number(raw.redemptions ?? raw.used_count ?? 0),
  active: raw.is_active !== undefined ? Boolean(raw.is_active) : String(raw.status).toLowerCase() === 'active',
});

export const mapNotification = (raw: any): NotificationItem => ({
  id: String(raw.id ?? Math.random()),
  title: String(raw.title ?? 'Notification'),
  body: String(raw.body ?? raw.message ?? ''),
  category: (raw.category ?? 'System') as NotificationItem['category'],
  time: String(raw.created_at ?? '').slice(0, 16).replace('T', ' '),
  group: 'Today',
  read: Boolean(raw.is_read ?? raw.read),
});

export const mapThread = (raw: any): MessageThread => ({
  id: String(raw.id ?? raw.thread_id ?? ''),
  name: String(raw.name ?? raw.participant_name ?? 'Conversation'),
  roleTag: String(raw.role ?? 'Partner'),
  lastMessage: String(raw.last_message ?? ''),
  time: String(raw.updated_at ?? '').slice(0, 16).replace('T', ' '),
  unread: Number(raw.unread_count ?? 0),
  messages: Array.isArray(raw.messages)
    ? raw.messages.map((m: any) => ({
        id: String(m.id ?? Math.random()),
        sender: m.is_mine || m.sender === 'me' ? 'me' : 'them',
        text: String(m.content ?? m.text ?? ''),
        time: String(m.created_at ?? '').slice(11, 16),
      }))
    : [],
});

export const mapPartner = (raw: any, type: PartnerEntity['type']): PartnerEntity => ({
  id: String(raw.id ?? Math.random()),
  name: String(raw.store_name ?? raw.company_name ?? raw.brand_name ?? raw.name ?? 'Partner'),
  owner: String(raw.owner_name ?? raw.full_name ?? raw.contact_person ?? ''),
  region: String(raw.city ?? raw.region ?? raw.address ?? ''),
  category: String(raw.category ?? raw.business_type ?? 'General'),
  phone: String(raw.phone ?? raw.mobile ?? ''),
  kycVerified: Boolean(raw.kyc_verified ?? raw.is_verified ?? false),
  rating: Number(raw.rating ?? 0),
  distanceKm: raw.distance_km !== undefined ? Number(raw.distance_km) : undefined,
  open: raw.is_open !== undefined ? Boolean(raw.is_open) : undefined,
  moq: raw.moq !== undefined ? Number(raw.moq) : undefined,
  marginPct: raw.margin_pct !== undefined ? Number(raw.margin_pct) : undefined,
  creditLimit: raw.credit_limit !== undefined ? Number(raw.credit_limit) : undefined,
  creditUsed: raw.credit_used !== undefined ? Number(raw.credit_used) : undefined,
  ordersCount: raw.orders_count !== undefined ? Number(raw.orders_count) : undefined,
  leadTimeDays: raw.lead_time_days !== undefined ? Number(raw.lead_time_days) : undefined,
  status: raw.status,
  type,
});

export const mapDriver = (raw: any): FleetDriver => ({
  id: String(raw.id ?? ''),
  name: String(raw.driver_name ?? raw.name ?? ''),
  phone: String(raw.mobile ?? raw.phone ?? ''),
  licenseNo: String(raw.license_number ?? ''),
  vehicleTag: String(raw.vehicle_number ?? raw.provider_name ?? 'Unassigned'),
  status: raw.is_available ? 'Active' : String(raw.status).toLowerCase() === 'active' ? 'On Trip' : 'Off Duty',
});

export const mapVehicle = (raw: any): FleetVehicle => ({
  id: String(raw.id ?? ''),
  regNo: String(raw.vehicle_number ?? ''),
  type: (raw.vehicle_type ?? 'Van') as FleetVehicle['type'],
  capacity: String(raw.capacity ?? '-'),
  status: raw.is_available ? 'Available' : 'In Transit',
  route: String(raw.driver_name ?? raw.provider_name ?? '-'),
});

export const mapProvider = (raw: any): LogisticsProvider => ({
  id: String(raw.id ?? ''),
  name: String(raw.provider_name ?? raw.name ?? ''),
  coverage: String(raw.address ?? raw.coverage ?? 'Regional'),
  ratePerKg: Number(raw.rate_per_kg ?? 0),
  etaDays: String(raw.eta_days ?? '1–3 Days'),
  active: String(raw.status ?? 'active').toLowerCase() === 'active',
});

export const mapCampaign = (raw: any): CampaignItem => ({
  id: String(raw.id ?? ''),
  title: String(raw.campaign_name ?? raw.title ?? ''),
  slab: String(raw.message ?? raw.slab ?? ''),
  region: String(raw.targeting_type ?? 'All'),
  roi: String(raw.roi ?? '-'),
  active: raw.is_active !== undefined ? Boolean(raw.is_active) : true,
});
