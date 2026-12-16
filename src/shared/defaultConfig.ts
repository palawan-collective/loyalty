import { getDefaultRatesMap } from './currency.ts';
import type {
  AppDatabaseState,
  BusinessConfig,
  MultiTenantDatabaseState,
} from './types.ts';

export const DEFAULT_BUSINESS_CONFIG: BusinessConfig = {
  id: 'amihan-cove-el-nido',
  industryType: 'cafe_restaurant',
  catalogHeading: 'Island Menu & Drinks',
  stationLabel: 'Table / Cabana',
  name: 'Amihan Cove Café & Bistro',
  shortMark: 'AC',
  tagline: 'Coastal Roastery, Island Kitchen & Sunset Bar',
  location: 'Corong-Corong Beach, El Nido, Palawan',
  ctaHeadline: 'Scan to Mint Your VIP Pass & Earn Rewards',
  logoUrl: '',
  heroImageUrl: '',
  galleryImages: [],
  primaryColor: '#B60212',
  accentColor: '#CD7C32',
  googlePlaceId: 'ChIJN1t_tDeuEmsRUsoyG83frY4',
  socialLinks: {
    instagram: 'https://instagram.com/amihancovepalawan',
    facebook: 'https://facebook.com/amihancovepalawan',
    tiktok: 'https://tiktok.com/@amihancovepalawan',
  },
  contacts: {
    phone: '+63 917 842 3910',
    whatsapp: 'https://wa.me/639178423910',
    viber: 'viber://chat?number=%2B639178423910',
    email: 'hello@amihancove.ph',
    websiteUrl: 'https://amihancove.ph',
    bookingUrl: '',
    mapShareUrl: 'https://www.google.com/maps/search/?api=1&query=Corong-Corong+Beach+El+Nido+Palawan',
  },
  pointRules: {
    welcome: 50,
    birthdayBonus: 75,
    googleReview: 100,
    socialFollow: 30,
    suggestion: 25,
    pointsPer100Php: 10,
  },
  layout: {
    fontPreset: 'merqato-condensed',
    cardRadius: 'editorial',
    menuColumns: 3,
    showHeroGallery: true,
    tablePresets: ['Table 01', 'Table 04', 'Table 08', 'Beach Cabana 2', 'Bar Counter'],
  },
  currency: {
    defaultCurrency: 'PHP',
    enabledCurrencies: [
      'PHP',
      'USD',
      'EUR',
      'CNY',
      'KRW',
      'VND',
      'THB',
      'SGD',
      'MYR',
      'IDR',
      'GBP',
      'AUD',
      'CAD',
    ],
    ratesInPhp: getDefaultRatesMap(),
  },
  rewardsCatalog: [
    {
      id: 'rew-coffee',
      title: 'Free Palawan Barako Cold Brew',
      description: 'Single-origin cold steep served over crushed island ice.',
      pointsCost: 80,
      category: 'Drinks',
      available: true,
    },
    {
      id: 'rew-halo',
      title: 'Artisanal Mango Sticky Rice Bowl',
      description: 'Warm coconut-infused heirloom rice with ripe Palawan mangoes.',
      pointsCost: 140,
      category: 'Dessert',
      available: true,
    },
    {
      id: 'rew-sunset',
      title: '₱250 Sunset Bistro Tab Credit',
      description: 'Applicable toward any mains or sunset platters at your table.',
      pointsCost: 220,
      category: 'Dining Credit',
      available: true,
    },
    {
      id: 'rew-tote',
      title: 'Limited Amihan Canvas Beach Tote',
      description: 'Heavyweight organic cotton tote screen-printed in Puerto Princesa.',
      pointsCost: 350,
      category: 'Merchandise',
      available: true,
    },
  ],
  menuItems: [
    {
      id: 'menu-barako',
      name: 'El Nido Sea-Salt Cold Brew',
      category: 'Coffee & Brews',
      description: '18-hour Batangas barako extract topped with lightly salted coconut cream.',
      pricePhp: 195,
      pointsEarned: 20,
      available: true,
      illustrationKey: 'coffee',
    },
    {
      id: 'menu-calamansi',
      name: 'Charred Calamansi Espresso Tonic',
      category: 'Coffee & Brews',
      description: 'Double espresso over sparkling botanical tonic and scorched native citrus.',
      pricePhp: 210,
      pointsEarned: 22,
      available: true,
      illustrationKey: 'coffee',
    },
    {
      id: 'menu-kinilaw',
      name: 'Palawan Tanigue Kinilaw Bowl',
      category: 'Island Plates',
      description: 'Line-caught Spanish mackerel cured in coconut vinegar, ginger, and chili oil.',
      pricePhp: 460,
      pointsEarned: 46,
      available: true,
      illustrationKey: 'bowl',
    },
    {
      id: 'menu-adobo',
      name: 'Crisp Coconut-Glazed Pork Belly',
      category: 'Island Plates',
      description: 'Slow-braised pork belly with black garlic adobo jus and red mountain rice.',
      pricePhp: 520,
      pointsEarned: 52,
      available: true,
      illustrationKey: 'plate',
    },
    {
      id: 'menu-croissant',
      name: 'Tablea Dark Chocolate Croissant',
      category: 'Bakery',
      description: 'Laminated butter pastry filled with 70% Davao single-estate tablea.',
      pricePhp: 185,
      pointsEarned: 18,
      available: true,
      illustrationKey: 'pastry',
    },
    {
      id: 'menu-hibiscus',
      name: 'Corong-Corong Hibiscus Spritz',
      category: 'Sunset Drinks',
      description: 'Wild roselle infusion, pomelo zest, and cold-pressed pandan syrup.',
      pricePhp: 240,
      pointsEarned: 24,
      available: true,
      illustrationKey: 'drink',
    },
  ],
  paymentRails: [
    {
      id: 'rail-qrph',
      label: 'QR Ph / InstaPay Universal',
      type: 'qr_static',
      enabled: true,
      accountName: 'Amihan Cove Cafe & Bistro Inc.',
      accountNumber: 'QRPH-ELNIDO-0917842',
      qrImageUrl: '',
      badgeNote: 'Scan with GCash, Maya, SeaBank, or any Philippine banking app',
      instructions: 'Open your e-wallet or banking app, scan the QR Ph code, and enter the reference number below.',
      currencyCode: 'PHP',
    },
    {
      id: 'rail-moreta',
      label: 'Moreta Pay (Foreign Tourists)',
      type: 'moreta_pay',
      enabled: true,
      accountName: 'Amihan Cove Cafe & Bistro (QR Ph)',
      accountNumber: 'QRPH-ELNIDO-0917842',
      qrImageUrl: '',
      badgeNote: 'Pay from USD, EUR, GBP, AUD, CAD & SE Asia wallets over QR Ph (~1.5% rate)',
      instructions:
        'Open Moreta Pay, select your home currency, scan our QR Ph code (look for the QR Ph mark), and enter your Moreta reference ID.',
      currencyCode: 'USD',
      moretaFeePercent: 1.5,
      moretaMaxPhp: 50000,
    },
    {
      id: 'rail-gcash',
      label: 'GCash Direct & QR',
      type: 'number_transfer',
      enabled: true,
      accountName: 'Amihan Cove Cafe (Maria Santos)',
      accountNumber: '0917 842 3910',
      qrImageUrl: '',
      badgeNote: 'Upload GCash QR or use copy-number fallback for low-signal tables',
      instructions: 'Scan the GCash QR or copy the mobile number, send the exact PHP total, then paste your reference.',
      currencyCode: 'PHP',
    },
    {
      id: 'rail-maya',
      label: 'Maya Wallet & QR',
      type: 'number_transfer',
      enabled: true,
      accountName: 'Amihan Cove Bistro',
      accountNumber: '0998 514 7720',
      qrImageUrl: '',
      badgeNote: 'Zero-fee Maya QR or mobile transfer',
      instructions: 'Scan the Maya QR or copy the mobile number, complete your transfer, and enter the transaction reference.',
      currencyCode: 'PHP',
    },
    {
      id: 'rail-global',
      label: 'International Card / Wise Link',
      type: 'external_link',
      enabled: true,
      accountName: 'Amihan Cove Global Checkout',
      externalUrl: 'https://wise.com/pay/me/amihancovepalawan',
      qrImageUrl: '',
      badgeNote: 'Visa, Mastercard, Apple Pay, Pix, or Wise global rail',
      instructions: 'Open the secure payment link (or scan its QR), complete payment, and submit the confirmation ID.',
      currencyCode: 'PHP',
    },
  ],
  updatedAt: new Date('2026-12-15T08:00:00.000Z').toISOString(),
};

export function createSeedDatabaseState(): AppDatabaseState {
  const now = new Date().toISOString();
  const demoMemberId = 'mem_sample_01';
  return {
    config: structuredClone(DEFAULT_BUSINESS_CONFIG),
    members: [
      {
        id: demoMemberId,
        tokenId: 'MQ-004192',
        walletAddress: '0x7a9e4c18b30f22d198a4e61c00f3b892d41e9a04',
        fullName: 'Marco Villanueva',
        email: 'marco.v@palawanmail.ph',
        birthday: '1994-06-18',
        pointsBalance: 68,
        claimedActions: {
          googleReview: false,
          instagram: false,
          facebook: false,
          tiktok: false,
          birthdayBonusYear: null,
        },
        metadataJson: {
          name: 'Amihan Cove Café & Bistro — VIP Pass #MQ-004192',
          description: 'Zero-friction table-side membership NFT issued by Amihan Cove Café & Bistro.',
          external_url: 'https://loyalty.merqato.digital',
          image: 'svg:vip-pass',
          chainStandard: 'ERC-721 Compatible (Base / Polygon Ready)',
          issuer: 'Amihan Cove Café & Bistro',
          attributes: [
            { trait_type: 'Member Name', value: 'Marco Villanueva' },
            { trait_type: 'Token ID', value: 'MQ-004192' },
            { trait_type: 'Home Venue', value: 'El Nido, Palawan' },
            { trait_type: 'Points Balance', value: 68 },
          ],
        },
        createdAt: now,
      },
    ],
    ledger: [
      {
        id: 'led_seed_1',
        memberId: demoMemberId,
        delta: 50,
        reason: 'Welcome Pass Mint Bonus',
        category: 'welcome',
        createdAt: now,
      },
      {
        id: 'led_seed_3',
        memberId: demoMemberId,
        delta: 18,
        reason: 'Order #ORD-1041 Verified',
        category: 'menu_order',
        referenceId: 'ORD-1041',
        createdAt: now,
      },
    ],
    orders: [
      {
        id: 'ORD-1042',
        memberId: demoMemberId,
        memberName: 'Marco Villanueva',
        tableNumber: 'Table 04',
        items: [
          {
            menuItemId: 'menu-barako',
            name: 'El Nido Sea-Salt Cold Brew',
            pricePhp: 195,
            pointsEarned: 20,
            quantity: 2,
          },
          {
            menuItemId: 'menu-kinilaw',
            name: 'Palawan Tanigue Kinilaw Bowl',
            pricePhp: 460,
            pointsEarned: 46,
            quantity: 1,
          },
        ],
        totalPhp: 850,
        currencyViewed: 'PHP',
        pointsEarned: 86,
        paymentRailId: 'rail-gcash',
        paymentRailLabel: 'GCash Direct & QR',
        paymentReference: '9024817552310',
        status: 'pending_verification',
        createdAt: now,
      },
    ],
    redemptions: [],
    suggestions: [
      {
        id: 'sug_seed_1',
        memberId: demoMemberId,
        memberName: 'Marco Villanueva',
        message: 'Loved the salted coconut cream on the cold brew—a late-afternoon acoustic set on Fridays would be amazing.',
        pointsAwarded: 25,
        createdAt: now,
      },
    ],
  };
}

export function createEmptyTenantState(config: BusinessConfig): AppDatabaseState {
  return {
    config: structuredClone(config),
    members: [],
    ledger: [],
    orders: [],
    redemptions: [],
    suggestions: [],
  };
}

export function createSeedMultiTenantState(): MultiTenantDatabaseState {
  const initialTenant = createSeedDatabaseState();
  const slug = initialTenant.config.id || 'amihan-cove-el-nido';
  return {
    activeTenantSlug: slug,
    tenants: {
      [slug]: initialTenant,
    },
  };
}

/**
 * Automatically upgrades legacy single-tenant stores into multi-tenant format
 * while preserving every existing member, order, ledger entry, and config.
 */
export function normalizeMultiTenantState(raw: unknown): MultiTenantDatabaseState {
  if (raw && typeof raw === 'object') {
    const obj = raw as Partial<MultiTenantDatabaseState & AppDatabaseState>;
    if (obj.tenants && typeof obj.tenants === 'object' && Object.keys(obj.tenants).length > 0) {
      const slugs = Object.keys(obj.tenants);
      const active =
        obj.activeTenantSlug && obj.tenants[obj.activeTenantSlug]
          ? obj.activeTenantSlug
          : slugs[0];
      return {
        activeTenantSlug: active,
        tenants: obj.tenants,
      };
    }
    if (obj.config && typeof obj.config === 'object') {
      const slug = obj.config.id || 'amihan-cove-el-nido';
      const legacyState: AppDatabaseState = {
        config: obj.config,
        members: Array.isArray(obj.members) ? obj.members : [],
        ledger: Array.isArray(obj.ledger) ? obj.ledger : [],
        orders: Array.isArray(obj.orders) ? obj.orders : [],
        redemptions: Array.isArray(obj.redemptions) ? obj.redemptions : [],
        suggestions: Array.isArray(obj.suggestions) ? obj.suggestions : [],
      };
      return {
        activeTenantSlug: slug,
        tenants: {
          [slug]: legacyState,
        },
      };
    }
  }
  return createSeedMultiTenantState();
}
