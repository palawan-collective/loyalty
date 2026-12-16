import {
  createEmptyTenantState,
  createSeedMultiTenantState,
  normalizeMultiTenantState,
} from '../shared/defaultConfig.ts';
import type {
  AppDatabaseState,
  BusinessConfig,
  MemberPass,
  MultiTenantDatabaseState,
  Order,
  PointLedgerEntry,
  RedemptionRecord,
  Suggestion,
  TenantSummary,
} from '../shared/types.ts';

/**
 * Swappable multi-tenant persistence contract.
 * Works identically on Cloudflare Workers KV/D1 or local JSON file storage.
 */
export interface StorageAdapter {
  readStore(): Promise<MultiTenantDatabaseState>;
  writeStore(nextStore: MultiTenantDatabaseState): Promise<void>;
  listTenants(): Promise<TenantSummary[]>;
  hasTenant(venueSlug: string): Promise<boolean>;
  createTenant(
    slug: string,
    initialConfig: BusinessConfig,
    makeActive?: boolean
  ): Promise<BusinessConfig>;
  setActiveTenant(slug: string): Promise<BusinessConfig>;
  deleteTenant(slug: string): Promise<void>;
  importTenantBundle(bundle: AppDatabaseState, customSlug?: string): Promise<BusinessConfig>;

  readState(venueSlug?: string): Promise<AppDatabaseState>;
  writeState(nextState: AppDatabaseState, venueSlug?: string): Promise<void>;
  getConfig(venueSlug?: string): Promise<BusinessConfig>;
  saveConfig(config: BusinessConfig, venueSlug?: string): Promise<BusinessConfig>;
  getMemberById(id: string, venueSlug?: string): Promise<MemberPass | null>;
  findMember(query: string, venueSlug?: string): Promise<MemberPass | null>;
  upsertMember(member: MemberPass, venueSlug?: string): Promise<MemberPass>;
  listLedger(memberId?: string, venueSlug?: string): Promise<PointLedgerEntry[]>;
  appendLedger(entry: PointLedgerEntry, venueSlug?: string): Promise<PointLedgerEntry>;
  listOrders(venueSlug?: string): Promise<Order[]>;
  getOrderById(id: string, venueSlug?: string): Promise<Order | null>;
  upsertOrder(order: Order, venueSlug?: string): Promise<Order>;
  listRedemptions(memberId?: string, venueSlug?: string): Promise<RedemptionRecord[]>;
  addRedemption(record: RedemptionRecord, venueSlug?: string): Promise<RedemptionRecord>;
  listSuggestions(venueSlug?: string): Promise<Suggestion[]>;
  addSuggestion(suggestion: Suggestion, venueSlug?: string): Promise<Suggestion>;
}

export abstract class BaseMultiTenantStorageAdapter implements StorageAdapter {
  abstract readStore(): Promise<MultiTenantDatabaseState>;
  abstract writeStore(nextStore: MultiTenantDatabaseState): Promise<void>;

  protected resolveSlug(store: MultiTenantDatabaseState, venueSlug?: string): string {
    const requested = venueSlug?.trim().toLowerCase();
    if (requested && store.tenants[requested]) {
      return requested;
    }
    if (store.activeTenantSlug && store.tenants[store.activeTenantSlug]) {
      return store.activeTenantSlug;
    }
    return Object.keys(store.tenants)[0];
  }

  async hasTenant(venueSlug: string): Promise<boolean> {
    const store = await this.readStore();
    return Boolean(store.tenants[venueSlug.trim().toLowerCase()]);
  }

  async listTenants(): Promise<TenantSummary[]> {
    const store = await this.readStore();
    return Object.entries(store.tenants).map(([slug, tenant]) => ({
      slug,
      name: tenant.config.name,
      shortMark: tenant.config.shortMark,
      industryType: tenant.config.industryType || 'cafe_restaurant',
      location: tenant.config.location,
      primaryColor: tenant.config.primaryColor,
      accentColor: tenant.config.accentColor,
      memberCount: tenant.members.length,
      pendingOrdersCount: tenant.orders.filter((o) => o.status === 'pending_verification').length,
      catalogCount: tenant.config.menuItems.length,
      isActive: slug === store.activeTenantSlug,
      updatedAt: tenant.config.updatedAt,
    }));
  }

  async createTenant(
    slug: string,
    initialConfig: BusinessConfig,
    makeActive = true
  ): Promise<BusinessConfig> {
    const store = await this.readStore();
    const cleanSlug = slug.trim().toLowerCase();
    let finalSlug = cleanSlug;
    let suffix = 2;
    while (store.tenants[finalSlug]) {
      finalSlug = `${cleanSlug}-${suffix}`;
      suffix += 1;
    }

    const scopedConfig: BusinessConfig = {
      ...structuredClone(initialConfig),
      id: finalSlug,
      updatedAt: new Date().toISOString(),
    };

    store.tenants[finalSlug] = createEmptyTenantState(scopedConfig);
    if (makeActive) {
      store.activeTenantSlug = finalSlug;
    }
    await this.writeStore(store);
    return scopedConfig;
  }

  async setActiveTenant(slug: string): Promise<BusinessConfig> {
    const store = await this.readStore();
    const clean = slug.trim().toLowerCase();
    if (!store.tenants[clean]) {
      throw new Error(`Workspace "${clean}" not found.`);
    }
    store.activeTenantSlug = clean;
    await this.writeStore(store);
    return store.tenants[clean].config;
  }

  async deleteTenant(slug: string): Promise<void> {
    const store = await this.readStore();
    const clean = slug.trim().toLowerCase();
    const keys = Object.keys(store.tenants);
    if (keys.length <= 1) {
      throw new Error('Cannot delete the only remaining workspace.');
    }
    if (!store.tenants[clean]) {
      throw new Error(`Workspace "${clean}" not found.`);
    }
    delete store.tenants[clean];
    if (store.activeTenantSlug === clean) {
      store.activeTenantSlug = Object.keys(store.tenants)[0];
    }
    await this.writeStore(store);
  }

  async importTenantBundle(bundle: AppDatabaseState, customSlug?: string): Promise<BusinessConfig> {
    const store = await this.readStore();
    const baseSlug = (customSlug || bundle.config.id || `venue-${Date.now()}`).trim().toLowerCase();
    let finalSlug = baseSlug;
    let counter = 2;
    while (store.tenants[finalSlug]) {
      finalSlug = `${baseSlug}-${counter}`;
      counter += 1;
    }
    const nextConfig: BusinessConfig = {
      ...bundle.config,
      id: finalSlug,
      updatedAt: new Date().toISOString(),
    };
    store.tenants[finalSlug] = {
      config: nextConfig,
      members: Array.isArray(bundle.members) ? bundle.members : [],
      ledger: Array.isArray(bundle.ledger) ? bundle.ledger : [],
      orders: Array.isArray(bundle.orders) ? bundle.orders : [],
      redemptions: Array.isArray(bundle.redemptions) ? bundle.redemptions : [],
      suggestions: Array.isArray(bundle.suggestions) ? bundle.suggestions : [],
    };
    store.activeTenantSlug = finalSlug;
    await this.writeStore(store);
    return nextConfig;
  }

  async readState(venueSlug?: string): Promise<AppDatabaseState> {
    const store = await this.readStore();
    const slug = this.resolveSlug(store, venueSlug);
    return store.tenants[slug];
  }

  async writeState(nextState: AppDatabaseState, venueSlug?: string): Promise<void> {
    const store = await this.readStore();
    const slug = this.resolveSlug(store, venueSlug);
    store.tenants[slug] = nextState;
    await this.writeStore(store);
  }

  async getConfig(venueSlug?: string): Promise<BusinessConfig> {
    const state = await this.readState(venueSlug);
    return state.config;
  }

  async saveConfig(config: BusinessConfig, venueSlug?: string): Promise<BusinessConfig> {
    const store = await this.readStore();
    const slug = this.resolveSlug(store, venueSlug);
    const saved = { ...config, id: slug };
    store.tenants[slug].config = saved;
    await this.writeStore(store);
    return saved;
  }

  async getMemberById(id: string, venueSlug?: string): Promise<MemberPass | null> {
    const state = await this.readState(venueSlug);
    return state.members.find((m) => m.id === id) ?? null;
  }

  async findMember(query: string, venueSlug?: string): Promise<MemberPass | null> {
    const q = query.trim().toLowerCase();
    const state = await this.readState(venueSlug);
    return (
      state.members.find(
        (m) =>
          m.id.toLowerCase() === q ||
          m.tokenId.toLowerCase() === q ||
          m.email.toLowerCase() === q ||
          m.walletAddress.toLowerCase() === q
      ) ?? null
    );
  }

  async upsertMember(member: MemberPass, venueSlug?: string): Promise<MemberPass> {
    const store = await this.readStore();
    const slug = this.resolveSlug(store, venueSlug);
    const tenant = store.tenants[slug];
    const idx = tenant.members.findIndex((m) => m.id === member.id);
    if (idx >= 0) {
      tenant.members[idx] = member;
    } else {
      tenant.members.unshift(member);
    }
    await this.writeStore(store);
    return member;
  }

  async listLedger(memberId?: string, venueSlug?: string): Promise<PointLedgerEntry[]> {
    const state = await this.readState(venueSlug);
    const items = memberId ? state.ledger.filter((l) => l.memberId === memberId) : state.ledger;
    return [...items].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async appendLedger(entry: PointLedgerEntry, venueSlug?: string): Promise<PointLedgerEntry> {
    const store = await this.readStore();
    const slug = this.resolveSlug(store, venueSlug);
    store.tenants[slug].ledger.unshift(entry);
    await this.writeStore(store);
    return entry;
  }

  async listOrders(venueSlug?: string): Promise<Order[]> {
    const state = await this.readState(venueSlug);
    return [...state.orders].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async getOrderById(id: string, venueSlug?: string): Promise<Order | null> {
    const state = await this.readState(venueSlug);
    return state.orders.find((o) => o.id === id) ?? null;
  }

  async upsertOrder(order: Order, venueSlug?: string): Promise<Order> {
    const store = await this.readStore();
    const slug = this.resolveSlug(store, venueSlug);
    const tenant = store.tenants[slug];
    const idx = tenant.orders.findIndex((o) => o.id === order.id);
    if (idx >= 0) {
      tenant.orders[idx] = order;
    } else {
      tenant.orders.unshift(order);
    }
    await this.writeStore(store);
    return order;
  }

  async listRedemptions(memberId?: string, venueSlug?: string): Promise<RedemptionRecord[]> {
    const state = await this.readState(venueSlug);
    const items = memberId
      ? state.redemptions.filter((r) => r.memberId === memberId)
      : state.redemptions;
    return [...items].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async addRedemption(
    record: RedemptionRecord,
    venueSlug?: string
  ): Promise<RedemptionRecord> {
    const store = await this.readStore();
    const slug = this.resolveSlug(store, venueSlug);
    store.tenants[slug].redemptions.unshift(record);
    await this.writeStore(store);
    return record;
  }

  async listSuggestions(venueSlug?: string): Promise<Suggestion[]> {
    const state = await this.readState(venueSlug);
    return [...state.suggestions].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async addSuggestion(suggestion: Suggestion, venueSlug?: string): Promise<Suggestion> {
    const store = await this.readStore();
    const slug = this.resolveSlug(store, venueSlug);
    store.tenants[slug].suggestions.unshift(suggestion);
    await this.writeStore(store);
    return suggestion;
  }
}

export interface KVNamespaceLike {
  get(key: string, type?: 'text'): Promise<string | null>;
  put(key: string, value: string): Promise<void>;
}

/**
 * Edge-ready Cloudflare Workers KV adapter with full multi-tenant support.
 */
export class CloudflareKVStorageAdapter extends BaseMultiTenantStorageAdapter {
  private readonly kv: KVNamespaceLike;
  private readonly storageKey: string;

  constructor(kv: KVNamespaceLike, storageKey = 'merqato_loyalty_state_v1') {
    super();
    this.kv = kv;
    this.storageKey = storageKey;
  }

  async readStore(): Promise<MultiTenantDatabaseState> {
    const raw = await this.kv.get(this.storageKey, 'text');
    if (!raw) {
      const seed = createSeedMultiTenantState();
      await this.kv.put(this.storageKey, JSON.stringify(seed));
      return seed;
    }
    return normalizeMultiTenantState(JSON.parse(raw));
  }

  async writeStore(nextStore: MultiTenantDatabaseState): Promise<void> {
    await this.kv.put(this.storageKey, JSON.stringify(nextStore));
  }
}
