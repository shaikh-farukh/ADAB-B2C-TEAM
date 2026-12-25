export type UserRole = 'seller' | 'distributor' | 'manufacturer';

export type OrderStatus =
  | 'New'
  | 'Pending'
  | 'Accepted'
  | 'Packing'
  | 'Processing'
  | 'Shipped'
  | 'In Transit'
  | 'Dispatched'
  | 'Delivered'
  | 'Completed'
  | 'Cancelled';

export interface Product {
  id: string;
  name: string;
  brand: string;
  category: string;
  sku: string;
  mrp: number;
  price: number;
  wholesalePrice: number;
  stock: number;
  moq: number;
  unit: string;
  discountPct: number;
  rating: number;
  active: boolean;
  tierSlabs?: { minQty: number; price: number }[];
  description?: string;
}

export interface CartItem {
  product: Product;
  qty: number;
  storeName?: string;
}

export interface OrderRecord {
  id: string;
  code: string;
  partyName: string;
  partyType: 'Customer' | 'Seller Shop' | 'Distributor' | 'Manufacturer';
  itemsCount: number;
  total: number;
  status: OrderStatus;
  date: string;
  paymentStatus: 'Paid' | 'Due' | 'Partial' | 'COD';
  eta?: string;
  driverName?: string;
  driverPhone?: string;
  vehicleNo?: string;
  cartons?: number;
  invoiceNo?: string;
}

export interface CreditTx {
  id: string;
  title: string;
  ref: string;
  date: string;
  amount: number;
  type: 'debit' | 'credit';
  status: 'Paid' | 'Due' | 'Pending';
}

export interface ReturnRequest {
  id: string;
  orderCode: string;
  customer: string;
  productName: string;
  reason: string;
  amount: number;
  status: 'Requested' | 'Approved' | 'Refunded' | 'Rejected';
  date: string;
}

export interface OfferItem {
  id: string;
  title: string;
  code: string;
  discountText: string;
  validTill: string;
  redemptions: number;
  active: boolean;
}

export interface NotificationItem {
  id: string;
  title: string;
  body: string;
  category: 'Orders' | 'Payments' | 'Low Stock' | 'KYC' | 'System';
  time: string;
  group: 'Today' | 'Earlier';
  read: boolean;
}

export interface MessageThread {
  id: string;
  name: string;
  roleTag: string;
  lastMessage: string;
  time: string;
  unread: number;
  messages: { id: string; sender: 'me' | 'them'; text: string; time: string }[];
}

export interface PartnerEntity {
  id: string;
  name: string;
  owner: string;
  region: string;
  category: string;
  phone: string;
  kycVerified: boolean;
  rating: number;
  distanceKm?: number;
  open?: boolean;
  moq?: number;
  marginPct?: number;
  creditLimit?: number;
  creditUsed?: number;
  ordersCount?: number;
  leadTimeDays?: number;
  status?: 'Pending' | 'Approved' | 'Rejected';
  type: 'manufacturer' | 'distributor' | 'store' | 'brand';
}

export interface FleetDriver {
  id: string;
  name: string;
  phone: string;
  licenseNo: string;
  vehicleTag: string;
  status: 'Active' | 'On Trip' | 'Off Duty';
}

export interface FleetVehicle {
  id: string;
  regNo: string;
  type: 'Mini-Truck' | 'Tempo' | 'Van' | 'E-Cart';
  capacity: string;
  status: 'Available' | 'In Transit' | 'Maintenance';
  route: string;
}

export interface LogisticsProvider {
  id: string;
  name: string;
  coverage: string;
  ratePerKg: number;
  etaDays: string;
  active: boolean;
}

export interface DeliveryZone {
  id: string;
  area: string;
  fee: number;
  freeAbove: number;
  eta: string;
  active: boolean;
}

export interface AuditLog {
  id: string;
  category: 'Orders' | 'Inventory' | 'Payments' | 'Team' | 'Products' | 'Distributors' | 'Finance';
  actor: string;
  action: string;
  time: string;
}

export interface CampaignItem {
  id: string;
  title: string;
  slab: string;
  region: string;
  roi: string;
  active: boolean;
}

export interface UserProfile {
  name: string;
  businessName: string;
  email: string;
  phone: string;
  kycApproved: boolean;
  kycSteps: { step1: boolean; step2: boolean; step3: boolean; step4: boolean; step5: boolean };
  storeOpen: boolean;
  language: 'English' | 'हिन्दी';
  notificationsEnabled: boolean;
  roles: UserRole[];
  pointsBalance: number;
  creditLimit: number;
  creditUsed: number;
}
