import type {
  AppDatabaseState,
  BusinessConfig,
  IndustryType,
  MemberPass,
  Order,
  PointLedgerEntry,
  RedemptionRecord,
  Suggestion,
  TenantSummary,
} from '../shared/types.ts';

let activeVenueScope: string | null = null;

export function setApiVenueScope(slug: string | null) {
  activeVenueScope = slug ? slug.trim().toLowerCase() : null;
}

export function getApiVenueScope(): string | null {
  return activeVenueScope;
}

function appendVenueParam(url: string, explicitVenue?: string): string {
  const venue = explicitVenue || activeVenueScope;
  if (!venue) return url;
  const separator = url.includes('?') ? '&' : '?';
  return `${url}${separator}venue=${encodeURIComponent(venue)}`;
}

async function requestJson<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: {
      'Content-Type': 'application/json',
      ...(activeVenueScope ? { 'x-venue-slug': activeVenueScope } : {}),
      ...(options?.headers || {}),
    },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const message = typeof data?.error === 'string' ? data.error : `Request failed (${res.status})`;
    throw new Error(message);
  }
  return data as T;
}

export interface MemberHydrationResponse {
  member: MemberPass;
  ledger: PointLedgerEntry[];
  redemptions: RedemptionRecord[];
  orders: Order[];
  isReturning?: boolean;
}

export const api = {
  // Multi-Tenant Workspace APIs
  listTenants: () => requestJson<TenantSummary[]>('/api/tenants'),

  createTenant: (payload: {
    slug?: string;
    config: BusinessConfig;
    industryType?: IndustryType;
    makeActive?: boolean;
  }) =>
    requestJson<BusinessConfig>('/api/tenants', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  activateTenant: (slug: string) =>
    requestJson<BusinessConfig>(`/api/tenants/${encodeURIComponent(slug)}/activate`, {
      method: 'POST',
    }),

  deleteTenant: (slug: string) =>
    requestJson<{ ok: boolean; deletedSlug: string }>(
      `/api/tenants/${encodeURIComponent(slug)}`,
      { method: 'DELETE' }
    ),

  importTenantBundle: (bundle: AppDatabaseState, slug?: string) =>
    requestJson<BusinessConfig>('/api/tenants/import', {
      method: 'POST',
      body: JSON.stringify({ bundle, slug }),
    }),

  // Scoped Business Config
  getConfig: (venueSlug?: string) =>
    requestJson<BusinessConfig>(appendVenueParam('/api/config', venueSlug)),

  saveConfig: (config: BusinessConfig, venueSlug?: string) =>
    requestJson<BusinessConfig>(appendVenueParam('/api/config', venueSlug), {
      method: 'PUT',
      body: JSON.stringify(config),
    }),

  resetConfig: (venueSlug?: string) =>
    requestJson<BusinessConfig>(appendVenueParam('/api/config/reset', venueSlug), {
      method: 'POST',
    }),

  // Scoped Members, Claims & Redemptions
  listMembers: () => requestJson<MemberPass[]>(appendVenueParam('/api/members')),

  getMember: (id: string) =>
    requestJson<MemberHydrationResponse>(
      appendVenueParam(`/api/members/${encodeURIComponent(id)}`)
    ),

  lookupMember: (query: string) =>
    requestJson<MemberHydrationResponse>(
      appendVenueParam(`/api/members/lookup?q=${encodeURIComponent(query)}`)
    ),

  mintPass: (payload: { fullName: string; email: string; birthday: string }) =>
    requestJson<MemberHydrationResponse>(appendVenueParam('/api/members/mint'), {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  claimAction: (
    memberId: string,
    action: 'googleReview' | 'instagram' | 'facebook' | 'tiktok',
    details?: { rating?: number; comment?: string }
  ) =>
    requestJson<{ member: MemberPass; ledger: PointLedgerEntry[]; awarded: number }>(
      appendVenueParam(`/api/members/${encodeURIComponent(memberId)}/claim`),
      {
        method: 'POST',
        body: JSON.stringify({ action, ...details }),
      }
    ),

  redeemReward: (memberId: string, rewardId: string) =>
    requestJson<{
      member: MemberPass;
      redemption: RedemptionRecord;
      ledger: PointLedgerEntry[];
      redemptions: RedemptionRecord[];
    }>(appendVenueParam(`/api/members/${encodeURIComponent(memberId)}/redeem`), {
      method: 'POST',
      body: JSON.stringify({ rewardId }),
    }),

  awardPoints: (memberId: string, delta: number, reason: string) =>
    requestJson<{ member: MemberPass; ledger: PointLedgerEntry[] }>(
      appendVenueParam(`/api/members/${encodeURIComponent(memberId)}/award`),
      {
        method: 'POST',
        body: JSON.stringify({ delta, reason }),
      }
    ),

  // Scoped Orders
  listOrders: () => requestJson<Order[]>(appendVenueParam('/api/orders')),

  createOrder: (payload: {
    memberId: string;
    tableNumber: string;
    items: Array<{ menuItemId: string; quantity: number }>;
    paymentRailId: string;
    paymentReference: string;
    currencyViewed?: string;
    receiptImage?: string;
    notes?: string;
  }) =>
    requestJson<Order>(appendVenueParam('/api/orders'), {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  verifyOrder: (orderId: string) =>
    requestJson<{ order: Order; member: MemberPass | null }>(
      appendVenueParam(`/api/orders/${encodeURIComponent(orderId)}/verify`),
      { method: 'POST' }
    ),

  rejectOrder: (orderId: string) =>
    requestJson<{ order: Order }>(
      appendVenueParam(`/api/orders/${encodeURIComponent(orderId)}/reject`),
      {
        method: 'POST',
      }
    ),

  // Scoped Suggestions
  listSuggestions: () => requestJson<Suggestion[]>(appendVenueParam('/api/suggestions')),

  submitSuggestion: (memberId: string, message: string) =>
    requestJson<{ suggestion: Suggestion; member: MemberPass; ledger: PointLedgerEntry[] }>(
      appendVenueParam('/api/suggestions'),
      {
        method: 'POST',
        body: JSON.stringify({ memberId, message }),
      }
    ),
};
