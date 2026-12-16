import type { CurrencyCode } from './currency.ts';

export type ThemeMode = 'dark' | 'light';

export type PaymentRailType = 'qr_static' | 'number_transfer' | 'external_link' | 'moreta_pay';

export type FontPreset = 'merqato-condensed' | 'luxury-serif' | 'coastal-sans' | 'studio-mono';

export type CardRadiusStyle = 'sharp' | 'editorial' | 'rounded';

export interface LayoutConfig {
  fontPreset: FontPreset;
  cardRadius: CardRadiusStyle;
  menuColumns: 2 | 3;
  showHeroGallery: boolean;
  tablePresets: string[];
}

export interface CurrencySettings {
  defaultCurrency: CurrencyCode;
  enabledCurrencies: CurrencyCode[];
  ratesInPhp: Record<CurrencyCode, number>;
}

export interface PaymentRail {
  id: string;
  label: string;
  type: PaymentRailType;
  enabled: boolean;
  accountName: string;
  accountNumber?: string;
  qrImageUrl?: string;
  externalUrl?: string;
  badgeNote?: string;
  instructions: string;
  currencyCode?: string;
  moretaFeePercent?: number;
  moretaMaxPhp?: number;
}

export interface MenuItem {
  id: string;
  name: string;
  category: string;
  description: string;
  pricePhp: number;
  pointsEarned: number;
  available: boolean;
  imageUrl?: string;
  illustrationKey: 'coffee' | 'bowl' | 'pastry' | 'drink' | 'plate';
}

export interface RewardItem {
  id: string;
  title: string;
  description: string;
  pointsCost: number;
  category: string;
  available: boolean;
}

export interface SocialLinks {
  instagram: string;
  facebook: string;
  tiktok: string;
}

export interface PointRules {
  welcome: number;
  birthdayBonus: number;
  googleReview: number;
  socialFollow: number;
  suggestion: number;
  pointsPer100Php: number;
}

export type IndustryType =
  | 'cafe_restaurant'
  | 'resort_stay'
  | 'island_tours'
  | 'dive_shop'
  | 'van_transport'
  | 'wellness_service'
  | 'universal';

export interface ContactLinks {
  phone: string;
  whatsapp: string;
  viber: string;
  email: string;
  websiteUrl: string;
  bookingUrl: string;
  mapShareUrl: string;
}

export interface BusinessConfig {
  id: string;
  industryType?: IndustryType;
  catalogHeading?: string;
  stationLabel?: string;
  name: string;
  shortMark: string;
  tagline: string;
  location: string;
  ctaHeadline: string;
  logoUrl: string;
  heroImageUrl: string;
  galleryImages: string[];
  primaryColor: string;
  accentColor: string;
  googlePlaceId: string;
  socialLinks: SocialLinks;
  contacts?: ContactLinks;
  pointRules: PointRules;
  layout: LayoutConfig;
  currency: CurrencySettings;
  rewardsCatalog: RewardItem[];
  menuItems: MenuItem[];
  paymentRails: PaymentRail[];
  updatedAt: string;
}

export interface ClaimedActions {
  googleReview: boolean;
  instagram: boolean;
  facebook: boolean;
  tiktok: boolean;
  birthdayBonusYear: number | null;
}

export interface Erc721Attribute {
  trait_type: string;
  value: string | number;
}

export interface Erc721Metadata {
  name: string;
  description: string;
  external_url: string;
  image: string;
  attributes: Erc721Attribute[];
  chainStandard: string;
  issuer: string;
}

export interface MemberPass {
  id: string;
  tokenId: string;
  walletAddress: string;
  fullName: string;
  email: string;
  birthday: string;
  pointsBalance: number;
  claimedActions: ClaimedActions;
  metadataJson: Erc721Metadata;
  createdAt: string;
}

export interface PointLedgerEntry {
  id: string;
  memberId: string;
  delta: number;
  reason: string;
  category:
    | 'welcome'
    | 'birthday'
    | 'menu_order'
    | 'google_review'
    | 'social'
    | 'suggestion'
    | 'redemption'
    | 'staff_award';
  referenceId?: string;
  createdAt: string;
}

export interface OrderItem {
  menuItemId: string;
  name: string;
  pricePhp: number;
  pointsEarned: number;
  quantity: number;
}

export type OrderStatus = 'pending_verification' | 'verified' | 'rejected';

export interface Order {
  id: string;
  memberId: string;
  memberName: string;
  tableNumber: string;
  items: OrderItem[];
  totalPhp: number;
  currencyViewed?: CurrencyCode;
  pointsEarned: number;
  paymentRailId: string;
  paymentRailLabel: string;
  paymentReference: string;
  receiptImage?: string;
  notes?: string;
  status: OrderStatus;
  createdAt: string;
  verifiedAt?: string;
}

export interface RedemptionRecord {
  id: string;
  memberId: string;
  memberName: string;
  rewardId: string;
  rewardTitle: string;
  pointsCost: number;
  voucherCode: string;
  status: 'active' | 'used';
  createdAt: string;
}

export interface Suggestion {
  id: string;
  memberId: string;
  memberName: string;
  message: string;
  pointsAwarded: number;
  createdAt: string;
}

export interface AppDatabaseState {
  config: BusinessConfig;
  members: MemberPass[];
  ledger: PointLedgerEntry[];
  orders: Order[];
  redemptions: RedemptionRecord[];
  suggestions: Suggestion[];
}

export interface TenantSummary {
  slug: string;
  name: string;
  shortMark: string;
  industryType: IndustryType;
  location: string;
  primaryColor: string;
  accentColor: string;
  memberCount: number;
  pendingOrdersCount: number;
  catalogCount: number;
  isActive: boolean;
  updatedAt: string;
}

export interface MultiTenantDatabaseState {
  activeTenantSlug: string;
  tenants: Record<string, AppDatabaseState>;
}
