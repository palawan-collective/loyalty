import React, { useEffect, useMemo, useState } from 'react';
import { Moon, QrCode, ShoppingBag, Store, Sun, User } from 'lucide-react';
import { CURRENCIES, type CurrencyCode } from './shared/currency.ts';
import type {
  BusinessConfig,
  FontPreset,
  MemberPass,
  Order,
  PointLedgerEntry,
  RedemptionRecord,
  ThemeMode,
} from './shared/types.ts';
import { DEFAULT_BUSINESS_CONFIG } from './shared/defaultConfig.ts';
import { api, setApiVenueScope } from './lib/api.ts';
import { BrandLogo, VenueLogo } from './components/BrandMark.tsx';
import { PassMintForm } from './components/PassMintForm.tsx';
import { VipPassCard } from './components/VipPassCard.tsx';
import { RewardsHub } from './components/RewardsHub.tsx';
import { OnlineMenu } from './components/OnlineMenu.tsx';
import { MultiRailCheckoutDrawer } from './components/MultiRailCheckoutDrawer.tsx';
import { OwnerDashboard } from './components/OwnerDashboard.tsx';

type AppMode = 'customer' | 'owner';
type CustomerTab = 'hub' | 'menu';

const THEME_STORAGE_KEY = 'merqato_theme_mode';
const MEMBER_STORAGE_KEY_PREFIX = 'merqato_active_member_id';
const CURRENCY_STORAGE_KEY = 'merqato_active_currency';

function getMemberStorageKey(venueId: string): string {
  return `${MEMBER_STORAGE_KEY_PREFIX}:${venueId || 'default'}`;
}

const FONT_STACKS: Record<FontPreset, { display: string; body: string }> = {
  'merqato-condensed': {
    display: '"Open Sans Condensed", "Open Sans", sans-serif',
    body: '"Open Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
  },
  'luxury-serif': {
    display: '"Playfair Display", Georgia, serif',
    body: '"Open Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
  },
  'coastal-sans': {
    display: '"Plus Jakarta Sans", "Open Sans", sans-serif',
    body: '"Plus Jakarta Sans", "Open Sans", sans-serif',
  },
  'studio-mono': {
    display: '"JetBrains Mono", monospace',
    body: '"Open Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
  },
};

export default function App() {
  const [theme, setTheme] = useState<ThemeMode>(() => {
    if (typeof window === 'undefined') return 'dark';
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    return saved === 'light' ? 'light' : 'dark';
  });

  const [mode, setMode] = useState<AppMode>(() => {
    if (typeof window === 'undefined') return 'customer';
    const params = new URLSearchParams(window.location.search);
    return params.get('mode') === 'owner' ? 'owner' : 'customer';
  });
  const [customerTab, setCustomerTab] = useState<CustomerTab>('hub');

  const [config, setConfig] = useState<BusinessConfig>(DEFAULT_BUSINESS_CONFIG);
  const [currencyCode, setCurrencyCode] = useState<CurrencyCode>(() => {
    if (typeof window === 'undefined') return 'PHP';
    const saved = window.localStorage.getItem(CURRENCY_STORAGE_KEY) as CurrencyCode | null;
    return saved && CURRENCIES[saved] ? saved : 'PHP';
  });

  const [tableLabel, setTableLabel] = useState<string>(() => {
    if (typeof window === 'undefined') return 'Table 04';
    const params = new URLSearchParams(window.location.search);
    return params.get('table') || 'Table 04';
  });

  const [member, setMember] = useState<MemberPass | null>(null);
  const [ledger, setLedger] = useState<PointLedgerEntry[]>([]);
  const [redemptions, setRedemptions] = useState<RedemptionRecord[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [mintLoading, setMintLoading] = useState(false);
  const [mintError, setMintError] = useState<string | null>(null);

  const [cart, setCart] = useState<Record<string, number>>({});
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // Sync dark/light class on <html>
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', theme === 'dark');
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  }, [theme]);

  // Inject dynamic white-label brand colors & typography preset
  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty('--brand-primary', config.primaryColor);
    root.style.setProperty('--brand-accent', config.accentColor);
    const preset = FONT_STACKS[config.layout?.fontPreset || 'merqato-condensed'];
    root.style.setProperty('--font-display', preset.display);
    root.style.setProperty('--font-body', preset.body);
  }, [config.primaryColor, config.accentColor, config.layout?.fontPreset]);

  // Persist currency choice
  useEffect(() => {
    window.localStorage.setItem(CURRENCY_STORAGE_KEY, currencyCode);
  }, [currencyCode]);

  const loadSavedMemberForVenue = async (venueId: string, isCancelled?: () => boolean) => {
    const key = getMemberStorageKey(venueId);
    const savedMemberId = window.localStorage.getItem(key);
    if (!savedMemberId) {
      if (!isCancelled?.()) {
        setMember(null);
        setLedger([]);
        setRedemptions([]);
        setOrders([]);
      }
      return;
    }
    try {
      const data = await api.getMember(savedMemberId);
      if (!isCancelled?.()) {
        setMember(data.member);
        setLedger(data.ledger);
        setRedemptions(data.redemptions);
        setOrders(data.orders);
      }
    } catch {
      window.localStorage.removeItem(key);
      if (!isCancelled?.()) {
        setMember(null);
        setLedger([]);
        setRedemptions([]);
        setOrders([]);
      }
    }
  };

  // Hydrate business config (?venue= scoped) and active member on boot
  useEffect(() => {
    let active = true;
    const params = new URLSearchParams(window.location.search);
    const initialVenue = params.get('venue');
    if (initialVenue) {
      setApiVenueScope(initialVenue);
    }

    const bootstrap = async () => {
      let resolvedVenueId = DEFAULT_BUSINESS_CONFIG.id;
      try {
        const cfg = await api.getConfig(initialVenue || undefined);
        if (active) {
          resolvedVenueId = cfg.id;
          setApiVenueScope(cfg.id);
          setConfig(cfg);
          const urlTable = params.get('table');
          if (!urlTable && cfg.layout?.tablePresets?.[0]) {
            setTableLabel(cfg.layout.tablePresets[0]);
          }
          const savedCurr = window.localStorage.getItem(CURRENCY_STORAGE_KEY) as CurrencyCode | null;
          if (!savedCurr && cfg.currency?.defaultCurrency) {
            setCurrencyCode(cfg.currency.defaultCurrency);
          }
        }
      } catch {
        // Fallback stays at DEFAULT_BUSINESS_CONFIG
      }

      await loadSavedMemberForVenue(resolvedVenueId, () => !active);
    };
    bootstrap();
    return () => {
      active = false;
    };
  }, []);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((current) => (current === msg ? null : current));
    }, 3600);
  };

  const refreshActiveMember = async (memberId: string) => {
    try {
      const data = await api.getMember(memberId);
      setMember(data.member);
      setLedger(data.ledger);
      setRedemptions(data.redemptions);
      setOrders(data.orders);
    } catch {
      // Ignore refresh failure
    }
  };

  const handleMintPass = async (payload: {
    fullName: string;
    email: string;
    birthday: string;
  }) => {
    setMintError(null);
    setMintLoading(true);
    try {
      const res = await api.mintPass(payload);
      setMember(res.member);
      setLedger(res.ledger);
      setRedemptions(res.redemptions);
      setOrders(res.orders);
      window.localStorage.setItem(getMemberStorageKey(config.id), res.member.id);
      setCustomerTab('hub');
      showToast(
        res.isReturning
          ? `Welcome back, ${res.member.fullName}!`
          : `VIP Pass ${res.member.tokenId} minted (+${config.pointRules.welcome} welcome pts).`
      );
    } catch (err) {
      setMintError(err instanceof Error ? err.message : 'Unable to create pass.');
    } finally {
      setMintLoading(false);
    }
  };

  const handleLookupExisting = async (query: string) => {
    setMintError(null);
    setMintLoading(true);
    try {
      const res = await api.lookupMember(query);
      setMember(res.member);
      setLedger(res.ledger);
      setRedemptions(res.redemptions);
      setOrders(res.orders);
      window.localStorage.setItem(getMemberStorageKey(config.id), res.member.id);
      setCustomerTab('hub');
      showToast(`Pass ${res.member.tokenId} restored.`);
    } catch (err) {
      setMintError(err instanceof Error ? err.message : 'Member pass not found.');
    } finally {
      setMintLoading(false);
    }
  };

  const handleTenantSwitched = async (nextConfig: BusinessConfig) => {
    setApiVenueScope(nextConfig.id);
    setConfig(nextConfig);
    setCart({});
    setCheckoutOpen(false);
    setMintError(null);
    if (nextConfig.currency?.defaultCurrency) {
      setCurrencyCode(nextConfig.currency.defaultCurrency);
    }
    if (nextConfig.layout?.tablePresets?.[0]) {
      setTableLabel(nextConfig.layout.tablePresets[0]);
    }
    const nextUrl = new URL(window.location.href);
    nextUrl.searchParams.set('venue', nextConfig.id);
    window.history.replaceState({}, '', `${nextUrl.pathname}?${nextUrl.searchParams.toString()}`);
    await loadSavedMemberForVenue(nextConfig.id);
  };

  const handleClaimAction = async (
    action: 'googleReview' | 'instagram' | 'facebook' | 'tiktok',
    details?: { rating?: number; comment?: string }
  ) => {
    if (!member) return;
    const res = await api.claimAction(member.id, action, details);
    setMember(res.member);
    setLedger(res.ledger);
  };

  const handleRedeemReward = async (rewardId: string) => {
    if (!member) return;
    const res = await api.redeemReward(member.id, rewardId);
    setMember(res.member);
    setLedger(res.ledger);
    setRedemptions(res.redemptions);
  };

  const handleSubmitSuggestion = async (message: string) => {
    if (!member) return;
    const res = await api.submitSuggestion(member.id, message);
    setMember(res.member);
    setLedger(res.ledger);
  };

  const handleChangeCartQuantity = (itemId: string, delta: number) => {
    setCart((prev) => {
      const nextQty = (prev[itemId] || 0) + delta;
      if (nextQty <= 0) {
        const copy = { ...prev };
        delete copy[itemId];
        return copy;
      }
      return { ...prev, [itemId]: nextQty };
    });
  };

  const handleSubmitOrder = async (payload: {
    tableNumber: string;
    items: Array<{ menuItemId: string; quantity: number }>;
    paymentRailId: string;
    paymentReference: string;
    currencyViewed?: CurrencyCode;
    receiptImage?: string;
    notes?: string;
  }) => {
    if (!member) throw new Error('Mint your VIP Pass first.');
    return api.createOrder({
      memberId: member.id,
      ...payload,
    });
  };

  const handleOrderSuccess = (order: Order) => {
    setOrders((prev) => [order, ...prev]);
    setCart({});
    setCheckoutOpen(false);
    setCustomerTab('hub');
    showToast(
      `Order ${order.id} submitted (${order.paymentRailLabel}). Points release once verified.`
    );
  };

  const cartItemCount = useMemo(
    () => Object.values(cart).reduce((sum, q) => sum + q, 0),
    [cart]
  );

  const enabledCurrencies = config.currency?.enabledCurrencies || ['PHP', 'USD', 'EUR'];

  const primaryAction = () => {
    if (mode === 'owner') {
      return (
        <button
          type="button"
          onClick={() => setMode('customer')}
          className="min-h-[40px] px-4 py-2 rounded-xl text-xs font-semibold text-[#F7F2EA] whitespace-nowrap shrink-0 transition-transform active:scale-[0.98]"
          style={{ backgroundColor: config.primaryColor }}
        >
          Preview Guest View
        </button>
      );
    }

    if (cartItemCount > 0) {
      return (
        <button
          type="button"
          onClick={() => setCheckoutOpen(true)}
          className="min-h-[40px] px-4 py-2 rounded-xl text-xs font-semibold text-[#F7F2EA] inline-flex items-center gap-2 whitespace-nowrap shrink-0"
          style={{ backgroundColor: config.primaryColor }}
        >
          <ShoppingBag className="w-3.5 h-3.5" />
          Cart ({cartItemCount})
        </button>
      );
    }

    if (member) {
      return (
        <button
          type="button"
          onClick={() => setCustomerTab(customerTab === 'menu' ? 'hub' : 'menu')}
          className="min-h-[40px] px-4 py-2 rounded-xl text-xs font-semibold text-[#F7F2EA] whitespace-nowrap shrink-0"
          style={{ backgroundColor: config.primaryColor }}
        >
          {customerTab === 'menu' ? 'My VIP Pass' : 'Order Menu'}
        </button>
      );
    }

    return (
      <button
        type="button"
        onClick={() => setMode('owner')}
        className="min-h-[40px] px-4 py-2 rounded-xl text-xs font-semibold text-[#F7F2EA] whitespace-nowrap shrink-0"
        style={{ backgroundColor: config.primaryColor }}
      >
        Owner Display
      </button>
    );
  };

  return (
    <div className="min-h-screen w-full max-w-full overflow-x-clip flex flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Top Bar Contract: Zone 1 (Wordmark) — Zone 2 (Nav links) — Zone 3 (1 Primary Action) */}
      <header className="sticky top-0 z-30 w-full border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)]/90 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 h-16 flex items-center justify-between gap-3 md:gap-8">
          {/* Zone 1: Single text element wordmark */}
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setMode('customer');
              setCustomerTab('hub');
            }}
            className="min-w-0 flex-1 md:flex-initial inline-flex items-center gap-2.5 text-base sm:text-lg font-display font-bold tracking-tight text-[var(--text-primary)] overflow-hidden"
          >
            <VenueLogo config={config} size="sm" />
            <span className="truncate">{config.name}</span>
          </a>

          {/* Zone 2: Concise single-line text navigation links */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-semibold text-[var(--text-secondary)]">
            <button
              type="button"
              onClick={() => {
                setMode('customer');
                setCustomerTab('hub');
              }}
              className="hover:text-[var(--text-primary)] hover:underline underline-offset-4 whitespace-nowrap shrink-0"
            >
              VIP Pass
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('customer');
                setCustomerTab('menu');
              }}
              className="hover:text-[var(--text-primary)] hover:underline underline-offset-4 whitespace-nowrap shrink-0"
            >
              {config.industryType === 'cafe_restaurant' || !config.industryType ? 'Menu' : 'Offerings'}
            </button>
            <button
              type="button"
              onClick={() => setMode('owner')}
              className="hover:text-[var(--text-primary)] hover:underline underline-offset-4 whitespace-nowrap shrink-0"
            >
              {config.stationLabel ? `${config.stationLabel} QR` : 'Table QR'}
            </button>
            <button
              type="button"
              onClick={() => setMode('owner')}
              className="hover:text-[var(--text-primary)] hover:underline underline-offset-4 whitespace-nowrap shrink-0"
            >
              Owner Studio
            </button>
          </nav>

          {/* Zone 3: Single Primary Contextual Action */}
          <div className="shrink-0">{primaryAction()}</div>
        </div>
      </header>

      {/* Workspace Mode, Currency & Theme Toolbar */}
      <div className="w-full border-b border-[var(--border-hairline)] bg-[var(--bg-elevated)]/60">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
          <div className="inline-flex max-w-full items-center gap-1 p-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
            <button
              type="button"
              onClick={() => setMode('customer')}
              className={`min-h-[36px] px-2.5 sm:px-3.5 py-1.5 rounded-lg text-[11px] sm:text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                mode === 'customer'
                  ? 'text-[#F7F2EA]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
              style={mode === 'customer' ? { backgroundColor: config.primaryColor } : undefined}
            >
              <User className="w-3.5 h-3.5 shrink-0" />
              <span>Customer View</span>
            </button>
            <button
              type="button"
              onClick={() => setMode('owner')}
              className={`min-h-[36px] px-2.5 sm:px-3.5 py-1.5 rounded-lg text-[11px] sm:text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                mode === 'owner'
                  ? 'text-[#F7F2EA]'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
              style={mode === 'owner' ? { backgroundColor: config.primaryColor } : undefined}
            >
              <Store className="w-3.5 h-3.5 shrink-0" />
              <span>Owner & Display</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="hidden lg:inline text-xs text-[var(--text-muted)]">
              {tableLabel} · {config.location}
            </span>

            {/* Global Multi-Currency Switcher */}
            <select
              aria-label="Display currency"
              value={currencyCode}
              onChange={(e) => setCurrencyCode(e.target.value as CurrencyCode)}
              className="min-h-[38px] px-2.5 sm:px-3 py-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-semibold text-[var(--text-primary)]"
            >
              {enabledCurrencies.map((code) => (
                <option key={code} value={code}>
                  {code} ({CURRENCIES[code]?.symbol})
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
              className="min-h-[38px] px-3 sm:px-3.5 py-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-semibold text-[var(--text-primary)] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              aria-label="Toggle Dark Slate and Light Paper mode"
            >
              {theme === 'dark' ? (
                <>
                  <Sun className="w-3.5 h-3.5 text-[#CD7C32]" />
                  <span>Paper Light</span>
                </>
              ) : (
                <>
                  <Moon className="w-3.5 h-3.5" />
                  <span>Slate Dark</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <main id="top" className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 py-6 sm:py-8 md:py-10 min-w-0">
        {toast && (
          <div
            role="status"
            className="mb-6 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-300 flex items-center justify-between gap-3"
          >
            <span>{toast}</span>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="text-xs font-semibold underline shrink-0"
            >
              Close
            </button>
          </div>
        )}

        {mode === 'owner' ? (
          <OwnerDashboard
            config={config}
            currencyCode={currencyCode}
            tableLabel={tableLabel}
            onTableChange={setTableLabel}
            onConfigUpdated={(next) => {
              setConfig(next);
              if (next.currency?.defaultCurrency) {
                setCurrencyCode(next.currency.defaultCurrency);
              }
            }}
            onTenantSwitched={handleTenantSwitched}
            onPreviewCustomerScan={() => setMode('customer')}
            onMemberMutated={(id) => {
              if (member && member.id === id) {
                refreshActiveMember(id);
              }
            }}
          />
        ) : !member ? (
          <PassMintForm
            config={config}
            tableLabel={tableLabel}
            onMint={handleMintPass}
            onLookupExisting={handleLookupExisting}
            loading={mintLoading}
            error={mintError}
          />
        ) : (
          <div className="space-y-8">
            {/* Customer Sub-Tabs */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex max-w-full items-center gap-1 p-1 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
                <button
                  type="button"
                  onClick={() => setCustomerTab('hub')}
                  className={`min-h-[40px] px-3 sm:px-4 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                    customerTab === 'hub'
                      ? 'text-[#F7F2EA]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                  style={
                    customerTab === 'hub' ? { backgroundColor: config.primaryColor } : undefined
                  }
                >
                  VIP Pass & Rewards
                </button>
                <button
                  type="button"
                  onClick={() => setCustomerTab('menu')}
                  className={`min-h-[40px] px-3 sm:px-4 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                    customerTab === 'menu'
                      ? 'text-[#F7F2EA]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                  style={
                    customerTab === 'menu' ? { backgroundColor: config.primaryColor } : undefined
                  }
                >
                  {config.catalogHeading || 'Online Menu'}{' '}
                  {cartItemCount > 0 ? `(${cartItemCount})` : ''}
                </button>
              </div>

              <button
                type="button"
                onClick={() => setMode('owner')}
                className="min-h-[40px] px-3.5 py-1.5 rounded-xl border border-[var(--border-hairline)] text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <QrCode className="w-3.5 h-3.5" />
                View {config.stationLabel || 'Table'} QR
              </button>
            </div>

            {customerTab === 'hub' ? (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 items-start">
                <div className="lg:col-span-5 lg:sticky lg:top-24 min-w-0">
                  <VipPassCard
                    config={config}
                    member={member}
                    onSwitchPass={() => {
                      window.localStorage.removeItem(getMemberStorageKey(config.id));
                      setMember(null);
                      setLedger([]);
                      setRedemptions([]);
                      setOrders([]);
                    }}
                  />
                </div>
                <div className="lg:col-span-7 min-w-0">
                  <RewardsHub
                    config={config}
                    currencyCode={currencyCode}
                    member={member}
                    ledger={ledger}
                    redemptions={redemptions}
                    orders={orders}
                    onOpenMenu={() => setCustomerTab('menu')}
                    onClaimAction={handleClaimAction}
                    onRedeemReward={handleRedeemReward}
                    onSubmitSuggestion={handleSubmitSuggestion}
                  />
                </div>
              </div>
            ) : (
              <OnlineMenu
                config={config}
                currencyCode={currencyCode}
                cart={cart}
                onChangeQuantity={handleChangeCartQuantity}
                onOpenCheckout={() => setCheckoutOpen(true)}
              />
            )}
          </div>
        )}
      </main>

      {/* Quiet Editorial Footer */}
      <footer className="border-t border-[var(--border-hairline)] py-6 px-4 sm:px-6 text-xs text-[var(--text-muted)]">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 text-center sm:text-left">
          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2.5 sm:gap-3">
            <BrandLogo className="h-7 w-auto max-w-[84px]" alt="Palawan Collective" />
            <span>
              {config.name} · Open-Source Loyalty Platform · Built in Palawan
            </span>
          </div>
          <span>Zero SaaS fees · Cloudflare & Self-Hosted Ready</span>
        </div>
      </footer>

      {/* Multi-Rail Checkout Drawer */}
      {member && (
        <MultiRailCheckoutDrawer
          open={checkoutOpen}
          onClose={() => setCheckoutOpen(false)}
          config={config}
          member={member}
          tableLabel={tableLabel}
          currencyCode={currencyCode}
          onCurrencyChange={setCurrencyCode}
          cart={cart}
          onSubmitOrder={handleSubmitOrder}
          onOrderSuccess={handleOrderSuccess}
        />
      )}
    </div>
  );
}
