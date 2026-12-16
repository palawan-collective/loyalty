import React, { useEffect, useState } from 'react';
import {
  Building2,
  Check,
  CheckCircle2,
  Coins,
  Copy,
  Download,
  ImagePlus,
  LayoutGrid,
  MessageSquare,
  Palette,
  Plus,
  QrCode,
  Receipt,
  Rocket,
  RotateCcw,
  Save,
  Search,
  Trash2,
  Upload,
  UserCheck,
  UtensilsCrossed,
  XCircle,
} from 'lucide-react';
import {
  ALL_CURRENCY_CODES,
  CURRENCIES,
  formatPricePair,
  type CurrencyCode,
} from '../shared/currency.ts';
import { getIndustryPreset } from '../shared/industryPresets.ts';
import {
  normalizePhoneToLinks,
  normalizeWebsiteUrl,
  parseGoogleMapsUrl,
  parseSocialUrl,
} from '../shared/urlParser.ts';
import type {
  AppDatabaseState,
  BusinessConfig,
  CardRadiusStyle,
  FontPreset,
  MemberPass,
  MenuItem,
  Order,
  PaymentRail,
  PaymentRailType,
  RewardItem,
  Suggestion,
  TenantSummary,
} from '../shared/types.ts';
import { api, type MemberHydrationResponse } from '../lib/api.ts';
import {
  readAndOptimizeImageFile,
  removeWhiteBackgroundFromDataUrl,
} from '../lib/imageUtils.ts';
import { MotionQrDisplay } from './MotionQrDisplay.tsx';
import { OnboardingWizard } from './OnboardingWizard.tsx';

interface OwnerDashboardProps {
  config: BusinessConfig;
  currencyCode: CurrencyCode;
  tableLabel: string;
  onTableChange: (table: string) => void;
  onConfigUpdated: (next: BusinessConfig) => void;
  onTenantSwitched: (next: BusinessConfig) => void;
  onPreviewCustomerScan: () => void;
  onMemberMutated?: (memberId: string) => void;
}

type OwnerTab = 'qr' | 'orders' | 'members' | 'suggestions' | 'customizer' | 'workspaces';
type StudioSection = 'visuals' | 'menu' | 'payments' | 'currencies' | 'rewards';

const COLOR_PRESETS = [
  { label: 'MerQato Crimson', primary: '#B60212', accent: '#CD7C32' },
  { label: 'Palawan Lagoon', primary: '#0F766E', accent: '#D97706' },
  { label: 'Sunset Coral', primary: '#C2410C', accent: '#EAB308' },
  { label: 'Botanical Ink', primary: '#15803D', accent: '#A16207' },
];

const FONT_PRESETS: Array<{ id: FontPreset; label: string; sample: string }> = [
  { id: 'merqato-condensed', label: 'MerQato Condensed + Open Sans', sample: 'Editorial Impact' },
  { id: 'luxury-serif', label: 'Playfair Serif + Open Sans', sample: 'Resort Luxury' },
  { id: 'coastal-sans', label: 'Plus Jakarta Sans + Open Sans', sample: 'Modern Coastal' },
  { id: 'studio-mono', label: 'JetBrains Mono + Open Sans', sample: 'Studio Technical' },
];

export const OwnerDashboard: React.FC<OwnerDashboardProps> = ({
  config,
  currencyCode,
  tableLabel,
  onTableChange,
  onConfigUpdated,
  onTenantSwitched,
  onPreviewCustomerScan,
  onMemberMutated,
}) => {
  const [activeTab, setActiveTab] = useState<OwnerTab>('qr');
  const [studioSection, setStudioSection] = useState<StudioSection>('visuals');
  const [orders, setOrders] = useState<Order[]>([]);
  const [members, setMembers] = useState<MemberPass[]>([]);
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [tenants, setTenants] = useState<TenantSummary[]>([]);
  const [wizardOpen, setWizardOpen] = useState(false);
  const [copiedTenantSlug, setCopiedTenantSlug] = useState<string | null>(null);
  const [loadingData, setLoadingData] = useState(false);

  // Member lookup & staff award state
  const [lookupQuery, setLookupQuery] = useState('');
  const [lookedUp, setLookedUp] = useState<MemberHydrationResponse | null>(null);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [awardDelta, setAwardDelta] = useState('25');
  const [awardReason, setAwardReason] = useState('Counter Purchase Bonus');
  const [awarding, setAwarding] = useState(false);

  // Customizer draft state
  const [draft, setDraft] = useState<BusinessConfig>(config);
  const [savingConfig, setSavingConfig] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [newTableInput, setNewTableInput] = useState('');

  // New Menu Item Builder
  const [newMenuName, setNewMenuName] = useState('');
  const [newMenuCategory, setNewMenuCategory] = useState('Island Plates');
  const [newMenuPrice, setNewMenuPrice] = useState('250');
  const [newMenuPoints, setNewMenuPoints] = useState('25');
  const [newMenuDesc, setNewMenuDesc] = useState('');
  const [newMenuImage, setNewMenuImage] = useState('');

  // New Payment Rail Builder
  const [newRailLabel, setNewRailLabel] = useState('');
  const [newRailType, setNewRailType] = useState<PaymentRailType>('qr_static');
  const [newRailAccount, setNewRailAccount] = useState('');
  const [newRailValue, setNewRailValue] = useState('');
  const [newRailQr, setNewRailQr] = useState('');

  // Rail readiness check
  const [railCheckResults, setRailCheckResults] = useState<
    Array<{ id: string; label: string; ok: boolean; note: string }>
  >([]);

  useEffect(() => {
    setDraft(config);
    setLookedUp(null);
    setRailCheckResults([]);
  }, [config]);

  const loadOwnerData = async () => {
    setLoadingData(true);
    try {
      const [ord, mem, sug, tenantList] = await Promise.all([
        api.listOrders(),
        api.listMembers(),
        api.listSuggestions(),
        api.listTenants(),
      ]);
      setOrders(ord);
      setMembers(mem);
      setSuggestions(sug);
      setTenants(tenantList);
    } finally {
      setLoadingData(false);
    }
  };

  useEffect(() => {
    loadOwnerData();
  }, [config.id]);

  const handleSwitchTenant = async (slug: string) => {
    try {
      const switched = await api.activateTenant(slug);
      onTenantSwitched(switched);
      setStatusMessage(`Switched active workspace to ${switched.name} (?venue=${switched.id}).`);
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'Unable to switch workspace.');
    }
  };

  const handleDeleteTenant = async (slug: string, name: string) => {
    try {
      await api.deleteTenant(slug);
      const updatedList = await api.listTenants();
      setTenants(updatedList);
      if (slug === config.id && updatedList[0]) {
        const switched = await api.activateTenant(updatedList[0].slug);
        onTenantSwitched(switched);
      }
      setStatusMessage(`Deleted workspace "${name}".`);
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'Cannot delete workspace.');
    }
  };

  const handleImportClientBundle = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as AppDatabaseState;
      if (!parsed?.config?.name) {
        throw new Error('Invalid client JSON backup (missing config.name).');
      }
      const imported = await api.importTenantBundle(parsed);
      onTenantSwitched(imported);
      await loadOwnerData();
      setStatusMessage(`Imported workspace "${imported.name}" (?venue=${imported.id}).`);
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'Failed to import client JSON.');
    } finally {
      e.target.value = '';
    }
  };

  const handleCopyTenantUrl = async (slug: string) => {
    const url = `${window.location.origin}/?venue=${encodeURIComponent(slug)}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedTenantSlug(slug);
      setTimeout(() => setCopiedTenantSlug(null), 1800);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const pendingOrdersCount = orders.filter((o) => o.status === 'pending_verification').length;

  const handleVerifyOrder = async (orderId: string) => {
    const res = await api.verifyOrder(orderId);
    setOrders((prev) => prev.map((o) => (o.id === orderId ? res.order : o)));
    if (res.member) {
      setMembers((prev) => prev.map((m) => (m.id === res.member!.id ? res.member! : m)));
      onMemberMutated?.(res.member.id);
    }
    setStatusMessage(`Order ${orderId} verified and points released.`);
  };

  const handleRejectOrder = async (orderId: string) => {
    const res = await api.rejectOrder(orderId);
    setOrders((prev) => prev.map((o) => (o.id === orderId ? res.order : o)));
    setStatusMessage(`Order ${orderId} marked as rejected.`);
  };

  const handleMemberSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    setLookupError(null);
    let cleanQuery = lookupQuery.trim();
    if (cleanQuery.startsWith('{')) {
      try {
        const parsed = JSON.parse(cleanQuery) as { tokenId?: string; memberId?: string };
        cleanQuery = parsed.tokenId || parsed.memberId || cleanQuery;
      } catch {
        // Keep raw query
      }
    }
    try {
      const res = await api.lookupMember(cleanQuery);
      setLookedUp(res);
    } catch (err) {
      setLookedUp(null);
      setLookupError(err instanceof Error ? err.message : 'Member not found.');
    }
  };

  const handleAwardCounterPoints = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!lookedUp) return;
    setAwarding(true);
    try {
      const res = await api.awardPoints(lookedUp.member.id, Number(awardDelta), awardReason);
      setLookedUp({ ...lookedUp, member: res.member, ledger: res.ledger });
      setMembers((prev) => prev.map((m) => (m.id === res.member.id ? res.member : m)));
      onMemberMutated?.(res.member.id);
      setStatusMessage(`Updated ${res.member.fullName}'s balance (${awardDelta} pts).`);
    } finally {
      setAwarding(false);
    }
  };

  const persistDraft = async (nextDraft: BusinessConfig, notice?: string) => {
    setSavingConfig(true);
    setStatusMessage(null);
    try {
      const saved = await api.saveConfig(nextDraft);
      onConfigUpdated(saved);
      setDraft(saved);
      setStatusMessage(notice || 'Configuration saved and applied live across the app.');
    } finally {
      setSavingConfig(false);
    }
  };

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    await persistDraft(draft);
  };

  const handleResetConfig = async () => {
    setSavingConfig(true);
    try {
      const reset = await api.resetConfig();
      onConfigUpdated(reset);
      setDraft(reset);
      setStatusMessage('Restored default Palawan beachfront café configuration.');
    } finally {
      setSavingConfig(false);
    }
  };

  const handleLogoFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const optimized = await readAndOptimizeImageFile(file, 512, 0.9);
    setDraft((prev) => ({ ...prev, logoUrl: optimized }));
  };

  const handleMultipleGalleryUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    const encoded = await Promise.all(
      files.map((f) => readAndOptimizeImageFile(f, 960, 0.82))
    );
    setDraft((prev) => ({
      ...prev,
      galleryImages: [...(prev.galleryImages || []), ...encoded],
      heroImageUrl: prev.heroImageUrl || encoded[0] || '',
    }));
    setStatusMessage(`Uploaded ${encoded.length} image(s) to your venue gallery. Click Save Configuration to persist.`);
  };

  const handleMenuItemImageUpload = async (
    itemId: string,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const optimized = await readAndOptimizeImageFile(file, 720, 0.84);
    setDraft((prev) => ({
      ...prev,
      menuItems: prev.menuItems.map((m) => (m.id === itemId ? { ...m, imageUrl: optimized } : m)),
    }));
  };

  const handleRailQrUpload = async (railId: string, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const optimized = await readAndOptimizeImageFile(file, 720, 0.92);
    setDraft((prev) => ({
      ...prev,
      paymentRails: prev.paymentRails.map((r) =>
        r.id === railId ? { ...r, qrImageUrl: optimized } : r
      ),
    }));
  };

  const handleAddMenuItem = () => {
    if (!newMenuName.trim()) return;
    const pricePhp = Math.max(1, Number(newMenuPrice) || 100);
    const pointsEarned = Math.max(0, Number(newMenuPoints) || Math.round(pricePhp / 10));
    const item: MenuItem = {
      id: `menu-${Date.now()}`,
      name: newMenuName.trim(),
      category: newMenuCategory.trim() || 'Specials',
      description: newMenuDesc.trim() || 'Freshly prepared at our island kitchen.',
      pricePhp,
      pointsEarned,
      available: true,
      imageUrl: newMenuImage || undefined,
      illustrationKey: 'plate',
    };
    setDraft((prev) => ({ ...prev, menuItems: [item, ...prev.menuItems] }));
    setNewMenuName('');
    setNewMenuDesc('');
    setNewMenuImage('');
  };

  const handleAddGlobalRail = () => {
    if (!newRailLabel.trim()) return;
    const id = `rail-${Date.now()}`;
    const rail: PaymentRail = {
      id,
      label: newRailLabel.trim(),
      type: newRailType,
      enabled: true,
      accountName: newRailAccount.trim() || draft.name,
      accountNumber: newRailType !== 'external_link' ? newRailValue.trim() : undefined,
      externalUrl: newRailType === 'external_link' ? newRailValue.trim() : undefined,
      qrImageUrl: newRailQr || '',
      badgeNote:
        newRailType === 'moreta_pay'
          ? 'Foreign tourist QR Ph wallet'
          : 'Custom payment rail',
      instructions: 'Complete payment using this method and submit your reference number.',
      currencyCode: 'PHP',
      moretaFeePercent: newRailType === 'moreta_pay' ? 1.5 : undefined,
      moretaMaxPhp: newRailType === 'moreta_pay' ? 50000 : undefined,
    };
    setDraft((prev) => ({ ...prev, paymentRails: [...prev.paymentRails, rail] }));
    setNewRailLabel('');
    setNewRailAccount('');
    setNewRailValue('');
    setNewRailQr('');
  };

  const handleVerifyAllRailsEndpoints = async () => {
    const saved = await api.saveConfig(draft);
    onConfigUpdated(saved);
    const enabled = saved.paymentRails.filter((r) => r.enabled);
    const firstMenu = saved.menuItems.find((m) => m.available);
    const firstMember = members[0];
    const results: Array<{ id: string; label: string; ok: boolean; note: string }> = [];

    for (const rail of enabled) {
      const hasQrOrTarget = Boolean(
        rail.qrImageUrl || rail.accountNumber || rail.externalUrl || rail.type === 'qr_static' || rail.type === 'moreta_pay'
      );
      if (firstMember && firstMenu) {
        try {
          const testOrder = await api.createOrder({
            memberId: firstMember.id,
            tableNumber: 'Rail-Check',
            items: [{ menuItemId: firstMenu.id, quantity: 1 }],
            paymentRailId: rail.id,
            paymentReference: `CHECK-${rail.id.toUpperCase()}`,
          });
          await api.rejectOrder(testOrder.id);
          results.push({
            id: rail.id,
            label: rail.label,
            ok: hasQrOrTarget,
            note: rail.qrImageUrl
              ? 'Endpoint OK · Custom QR uploaded'
              : 'Endpoint OK · Built-in QR/Number ready',
          });
        } catch (err) {
          results.push({
            id: rail.id,
            label: rail.label,
            ok: false,
            note: err instanceof Error ? err.message : 'Endpoint error',
          });
        }
      } else {
        results.push({
          id: rail.id,
          label: rail.label,
          ok: hasQrOrTarget,
          note: hasQrOrTarget ? 'Configured & ready' : 'Missing account/QR details',
        });
      }
    }
    setRailCheckResults(results);
    await loadOwnerData();
    setStatusMessage(`Verified ${results.length} active payment rail endpoints.`);
  };

  const handleAddReward = () => {
    const next: RewardItem = {
      id: `rew-${Date.now()}`,
      title: 'New Custom Reward',
      description: 'Describe the complimentary item or discount.',
      pointsCost: 100,
      category: 'VIP Perk',
      available: true,
    };
    setDraft((prev) => ({ ...prev, rewardsCatalog: [...prev.rewardsCatalog, next] }));
  };

  const navItems: Array<{ id: OwnerTab; label: string; icon: React.ReactNode; count?: number }> = [
    { id: 'qr', label: `${config.stationLabel || 'Table'} QR`, icon: <QrCode className="w-4 h-4" /> },
    {
      id: 'orders',
      label: 'Verify Orders',
      icon: <Receipt className="w-4 h-4" />,
      count: pendingOrdersCount,
    },
    { id: 'members', label: 'Member Lookup', icon: <UserCheck className="w-4 h-4" /> },
    {
      id: 'suggestions',
      label: 'Suggestions',
      icon: <MessageSquare className="w-4 h-4" />,
      count: suggestions.length,
    },
    { id: 'customizer', label: 'Owner Studio', icon: <Palette className="w-4 h-4" /> },
    {
      id: 'workspaces',
      label: 'Client Workspaces',
      icon: <Building2 className="w-4 h-4" />,
      count: tenants.length,
    },
  ];

  const studioSections: Array<{ id: StudioSection; label: string; icon: React.ReactNode }> = [
    { id: 'visuals', label: 'Visuals, Fonts & Gallery', icon: <LayoutGrid className="w-4 h-4" /> },
    { id: 'menu', label: 'Catalog Items & Photos', icon: <UtensilsCrossed className="w-4 h-4" /> },
    { id: 'payments', label: 'Payments & QR Uploads', icon: <QrCode className="w-4 h-4" /> },
    { id: 'currencies', label: 'Currencies & Rates', icon: <Coins className="w-4 h-4" /> },
    { id: 'rewards', label: 'Contacts, Links & Rewards', icon: <Palette className="w-4 h-4" /> },
  ];

  return (
    <div className="space-y-6 min-w-0">
      {/* Multi-Tenant Workspace Selector Strip */}
      <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 min-w-0">
          <span className="text-xs font-semibold text-[var(--text-muted)]">Active Client:</span>
          <select
            aria-label="Switch client workspace"
            value={config.id}
            onChange={(e) => handleSwitchTenant(e.target.value)}
            className="min-h-[38px] max-w-full px-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-xs font-semibold text-[var(--text-primary)]"
          >
            {tenants.length === 0 ? (
              <option value={config.id}>{config.name}</option>
            ) : (
              tenants.map((t) => (
                <option key={t.slug} value={t.slug}>
                  {t.name} (?venue={t.slug})
                </option>
              ))
            )}
          </select>
          <span className="text-xs text-[var(--text-muted)] hidden sm:inline">
            {getIndustryPreset(config.industryType || 'cafe_restaurant').shortTag} · {config.location}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => handleCopyTenantUrl(config.id)}
            className="min-h-[38px] px-3 py-1.5 rounded-xl border border-[var(--border-hairline)] text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            {copiedTenantSlug === config.id ? (
              <Check className="w-3.5 h-3.5 text-emerald-500" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
            {copiedTenantSlug === config.id ? 'Copied ?venue Link' : 'Copy Guest Link'}
          </button>

          <button
            type="button"
            onClick={() => setWizardOpen(true)}
            className="min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-semibold text-[#F7F2EA] inline-flex items-center gap-1.5 whitespace-nowrap"
            style={{ backgroundColor: config.primaryColor }}
          >
            <Rocket className="w-3.5 h-3.5" />
            + Onboard New Business
          </button>
        </div>
      </div>

      {/* Owner Sub-Nav */}
      <div className="flex flex-wrap items-center justify-between gap-3 sm:gap-4 pb-4 border-b border-[var(--border-hairline)]">
        <div className="flex flex-wrap items-center gap-1.5">
          {navItems.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`min-h-[42px] px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors ${
                activeTab === tab.id
                  ? 'text-[#F7F2EA]'
                  : 'border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
              style={activeTab === tab.id ? { backgroundColor: config.primaryColor } : undefined}
            >
              {tab.icon}
              <span>{tab.label}</span>
              {typeof tab.count === 'number' && tab.count > 0 && (
                <span className="font-mono-code tabular-nums opacity-85">({tab.count})</span>
              )}
            </button>
          ))}
        </div>

        <a
          href={`/api/export?venue=${encodeURIComponent(config.id)}`}
          download={`${config.id}-loyalty-backup.json`}
          className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[var(--border-hairline)] text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
        >
          <Download className="w-3.5 h-3.5" />
          Export Client JSON
        </a>
      </div>

      {statusMessage && (
        <div
          role="status"
          className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-300 flex items-center justify-between gap-3"
        >
          <span>{statusMessage}</span>
          <button
            type="button"
            onClick={() => setStatusMessage(null)}
            className="text-xs font-semibold underline shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* TAB 1: Motion QR & Table-Side Tent Display */}
      {activeTab === 'qr' && (
        <MotionQrDisplay
          config={config}
          tableLabel={tableLabel}
          onTableChange={onTableChange}
          onSimulateScan={onPreviewCustomerScan}
        />
      )}

      {/* TAB 2: Payment Verification Queue */}
      {activeTab === 'orders' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-2xl font-bold text-[var(--text-primary)]">
                Payment Reference Verification
              </h2>
              <p className="text-sm text-[var(--text-secondary)]">
                Confirm incoming QR Ph, Moreta Pay, GCash, Maya, or global payment references in one tap to release points.
              </p>
            </div>
            <button
              type="button"
              onClick={loadOwnerData}
              className="min-h-[40px] px-3.5 py-1.5 rounded-xl border border-[var(--border-hairline)] text-xs font-semibold whitespace-nowrap shrink-0"
            >
              {loadingData ? 'Refreshing...' : 'Refresh'}
            </button>
          </div>

          {orders.length === 0 ? (
            <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-8 text-center text-sm text-[var(--text-muted)]">
              No menu orders submitted yet.
            </div>
          ) : (
            <div className="space-y-3">
              {orders.map((order) => {
                const pair = formatPricePair(
                  order.totalPhp,
                  currencyCode,
                  config.currency?.ratesInPhp
                );
                return (
                  <div
                    key={order.id}
                    className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-5"
                  >
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--text-muted)]">
                        <span className="font-mono-code font-semibold text-[var(--text-primary)]">
                          {order.id}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{order.tableNumber}</span>
                        <span aria-hidden="true">·</span>
                        <span>{order.memberName}</span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={`font-semibold ${
                            order.status === 'verified'
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : order.status === 'rejected'
                              ? 'text-red-500'
                              : 'text-[#CD7C32]'
                          }`}
                        >
                          {order.status === 'verified'
                            ? 'Verified'
                            : order.status === 'rejected'
                            ? 'Rejected'
                            : 'Pending Verification'}
                        </span>
                      </div>

                      <p className="text-sm text-[var(--text-primary)]">
                        {order.items.map((i) => `${i.quantity}x ${i.name}`).join(', ')}
                      </p>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[var(--text-secondary)]">
                        <span className="font-semibold tabular-nums">
                          Total: {pair.primary}
                          {pair.phpSecondary ? ` (${pair.phpSecondary})` : ''}
                        </span>
                        <span>Rail: {order.paymentRailLabel}</span>
                        <span className="font-mono-code">Ref: {order.paymentReference}</span>
                        <span>Points: +{order.pointsEarned} pts</span>
                      </div>

                      {order.receiptImage && (
                        <img
                          src={order.receiptImage}
                          alt={`Receipt for ${order.id}`}
                          className="mt-2 h-20 w-auto rounded-lg border border-[var(--border-hairline)] object-cover"
                        />
                      )}
                    </div>

                    {order.status === 'pending_verification' && (
                      <div className="flex items-center gap-2.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleVerifyOrder(order.id)}
                          className="min-h-[44px] px-4 py-2 rounded-xl text-xs font-semibold text-[#F7F2EA] inline-flex items-center gap-1.5 whitespace-nowrap"
                          style={{ backgroundColor: config.primaryColor }}
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          Verify & Release +{order.pointsEarned} pts
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRejectOrder(order.id)}
                          className="min-h-[44px] px-3.5 py-2 rounded-xl border border-[var(--border-hairline)] text-xs font-semibold text-[var(--text-secondary)] hover:text-red-500 inline-flex items-center gap-1.5 whitespace-nowrap"
                        >
                          <XCircle className="w-4 h-4" />
                          Reject
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: Member QR Lookup & Registry */}
      {activeTab === 'members' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-5">
            <div>
              <h2 className="font-display text-2xl font-bold text-[var(--text-primary)]">
                Counter Pass Lookup
              </h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Search by Token ID (e.g. MQ-004192), email, or paste a scanned member QR payload.
              </p>
            </div>

            <form onSubmit={handleMemberSearch} className="flex gap-2 min-w-0">
              <input
                type="text"
                required
                value={lookupQuery}
                onChange={(e) => setLookupQuery(e.target.value)}
                placeholder="MQ-004192 or email..."
                className="flex-1 min-w-0 min-h-[44px] px-3.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-sm"
              />
              <button
                type="submit"
                className="min-h-[44px] px-4 rounded-xl text-xs font-semibold text-[#F7F2EA] inline-flex items-center gap-1.5 shrink-0"
                style={{ backgroundColor: config.primaryColor }}
              >
                <Search className="w-4 h-4" />
                Find
              </button>
            </form>

            {lookupError && <p className="text-xs text-red-500">{lookupError}</p>}

            {lookedUp && (
              <div className="pt-4 border-t border-[var(--border-hairline)] space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-semibold text-[var(--text-primary)] truncate">
                      {lookedUp.member.fullName}
                    </p>
                    <p className="font-mono-code text-xs text-[var(--text-muted)] truncate">
                      {lookedUp.member.tokenId} · {lookedUp.member.email}
                    </p>
                  </div>
                  <p className="font-display text-2xl font-bold tabular-nums text-[var(--text-primary)] shrink-0">
                    {lookedUp.member.pointsBalance} pts
                  </p>
                </div>

                <form onSubmit={handleAwardCounterPoints} className="space-y-3">
                  <div className="grid grid-cols-3 gap-2">
                    <input
                      type="number"
                      required
                      value={awardDelta}
                      onChange={(e) => setAwardDelta(e.target.value)}
                      className="min-w-0 min-h-[42px] px-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] font-mono-code text-sm"
                    />
                    <input
                      type="text"
                      required
                      value={awardReason}
                      onChange={(e) => setAwardReason(e.target.value)}
                      className="col-span-2 min-w-0 min-h-[42px] px-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-xs"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={awarding}
                    className="w-full min-h-[42px] rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] hover:border-[var(--text-muted)] text-xs font-semibold"
                  >
                    {awarding ? 'Applying...' : 'Apply Counter Point Adjustment'}
                  </button>
                </form>
              </div>
            )}
          </div>

          <div className="lg:col-span-7 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[var(--border-hairline)]">
              <h3 className="font-display text-xl font-bold text-[var(--text-primary)]">
                Minted VIP Members
              </h3>
              <span className="text-xs font-mono-code tabular-nums text-[var(--text-muted)]">
                {members.length} passes
              </span>
            </div>

            <div className="divide-y divide-[var(--border-hairline)]">
              {members.map((m) => (
                <div key={m.id} className="py-3 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[var(--text-primary)] truncate">
                      {m.fullName}
                    </p>
                    <p className="font-mono-code text-xs text-[var(--text-muted)] truncate">
                      {m.tokenId} · {m.email}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-mono-code text-sm font-semibold tabular-nums text-[var(--text-primary)]">
                      {m.pointsBalance} pts
                    </p>
                    <button
                      type="button"
                      onClick={() => setLookupQuery(m.tokenId)}
                      className="text-xs text-[#CD7C32] hover:underline"
                    >
                      Select
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: Suggestions Inbox */}
      {activeTab === 'suggestions' && (
        <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-[var(--border-hairline)]">
            <h2 className="font-display text-2xl font-bold text-[var(--text-primary)]">
              Guest Suggestion Box Inbox
            </h2>
            <span className="text-xs font-mono-code tabular-nums text-[var(--text-muted)]">
              {suggestions.length} notes
            </span>
          </div>

          {suggestions.length === 0 ? (
            <p className="text-sm text-[var(--text-muted)] py-6">No guest suggestions yet.</p>
          ) : (
            <div className="divide-y divide-[var(--border-hairline)]">
              {suggestions.map((sug) => (
                <div key={sug.id} className="py-4 space-y-1">
                  <div className="flex items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
                    <span className="font-semibold text-[var(--text-primary)]">
                      {sug.memberName}
                    </span>
                    <span className="tabular-nums">
                      {new Date(sug.createdAt).toLocaleString()} · +{sug.pointsAwarded} pts
                    </span>
                  </div>
                  <p className="text-sm text-[var(--text-secondary)]">{sug.message}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 5: Expanded White-Label Owner Studio */}
      {activeTab === 'customizer' && (
        <form onSubmit={handleSaveConfig} className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-2xl font-bold text-[var(--text-primary)]">
                Owner Studio — Visuals, Layout & Data
              </h2>
              <p className="text-sm text-[var(--text-secondary)]">
                Add, edit, or delete menu items, upload multiple venue images, upload QR codes per payment rail, switch fonts, and manage currencies.
              </p>
            </div>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={handleResetConfig}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-[var(--border-hairline)] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset Demo
              </button>
              <button
                type="submit"
                disabled={savingConfig}
                className="min-h-[44px] px-5 py-2 rounded-xl text-xs font-semibold text-[#F7F2EA] inline-flex items-center gap-1.5 whitespace-nowrap"
                style={{ backgroundColor: draft.primaryColor }}
              >
                <Save className="w-4 h-4" />
                {savingConfig ? 'Saving...' : 'Save Configuration'}
              </button>
            </div>
          </div>

          {/* Studio Sub-Sections */}
          <div className="flex flex-wrap items-center gap-1.5">
            {studioSections.map((sec) => (
              <button
                key={sec.id}
                type="button"
                onClick={() => setStudioSection(sec.id)}
                className={`min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors ${
                  studioSection === sec.id
                    ? 'bg-[var(--bg-elevated)] border border-[var(--text-muted)] text-[var(--text-primary)]'
                    : 'border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {sec.icon}
                {sec.label}
              </button>
            ))}
          </div>

          {/* STUDIO 1: Visuals, Fonts, Colors, Layout & Multi-Image Device Upload */}
          {studioSection === 'visuals' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-4">
                <h3 className="font-display text-xl font-bold pb-2 border-b border-[var(--border-hairline)]">
                  Venue Identity & Color Palette
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                      Business Name
                    </label>
                    <input
                      type="text"
                      required
                      value={draft.name}
                      onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                      className="w-full min-h-[42px] px-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                      Monogram Mark
                    </label>
                    <input
                      type="text"
                      maxLength={4}
                      value={draft.shortMark}
                      onChange={(e) => setDraft({ ...draft, shortMark: e.target.value })}
                      className="w-full min-h-[42px] px-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                    Tagline
                  </label>
                  <input
                    type="text"
                    value={draft.tagline}
                    onChange={(e) => setDraft({ ...draft, tagline: e.target.value })}
                    className="w-full min-h-[42px] px-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                    Location
                  </label>
                  <input
                    type="text"
                    value={draft.location}
                    onChange={(e) => setDraft({ ...draft, location: e.target.value })}
                    className="w-full min-h-[42px] px-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                    Table-Side QR Call-to-Action
                  </label>
                  <input
                    type="text"
                    value={draft.ctaHeadline}
                    onChange={(e) => setDraft({ ...draft, ctaHeadline: e.target.value })}
                    className="w-full min-h-[42px] px-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-sm"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                      Catalog Heading
                    </label>
                    <input
                      type="text"
                      value={draft.catalogHeading || ''}
                      onChange={(e) => setDraft({ ...draft, catalogHeading: e.target.value })}
                      placeholder="Island Menu & Drinks"
                      className="w-full min-h-[40px] px-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                      Station / Booking Label
                    </label>
                    <input
                      type="text"
                      value={draft.stationLabel || ''}
                      onChange={(e) => setDraft({ ...draft, stationLabel: e.target.value })}
                      placeholder="Table / Cabana"
                      className="w-full min-h-[40px] px-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-xs"
                    />
                  </div>
                </div>

                {/* Color Presets */}
                <div className="space-y-2 pt-1">
                  <label className="block text-xs font-semibold text-[var(--text-secondary)]">
                    Color Palette Presets
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {COLOR_PRESETS.map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() =>
                          setDraft({
                            ...draft,
                            primaryColor: preset.primary,
                            accentColor: preset.accent,
                          })
                        }
                        className="min-h-[40px] px-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-xs font-semibold flex items-center gap-2 hover:border-[var(--text-muted)]"
                      >
                        <span
                          className="w-3.5 h-3.5 rounded-full shrink-0"
                          style={{ backgroundColor: preset.primary }}
                        />
                        <span
                          className="w-3.5 h-3.5 rounded-full shrink-0"
                          style={{ backgroundColor: preset.accent }}
                        />
                        <span className="truncate">{preset.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="min-w-0">
                    <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                      Primary Color
                    </label>
                    <div className="flex items-center gap-2 min-w-0">
                      <input
                        type="color"
                        value={draft.primaryColor}
                        onChange={(e) => setDraft({ ...draft, primaryColor: e.target.value })}
                        className="h-10 w-12 shrink-0 rounded-lg border border-[var(--border-hairline)] bg-transparent cursor-pointer"
                      />
                      <input
                        type="text"
                        value={draft.primaryColor}
                        onChange={(e) => setDraft({ ...draft, primaryColor: e.target.value })}
                        className="flex-1 min-w-0 min-h-[40px] px-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] font-mono-code text-xs"
                      />
                    </div>
                  </div>
                  <div className="min-w-0">
                    <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                      Accent Color
                    </label>
                    <div className="flex items-center gap-2 min-w-0">
                      <input
                        type="color"
                        value={draft.accentColor}
                        onChange={(e) => setDraft({ ...draft, accentColor: e.target.value })}
                        className="h-10 w-12 shrink-0 rounded-lg border border-[var(--border-hairline)] bg-transparent cursor-pointer"
                      />
                      <input
                        type="text"
                        value={draft.accentColor}
                        onChange={(e) => setDraft({ ...draft, accentColor: e.target.value })}
                        className="flex-1 min-w-0 min-h-[40px] px-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] font-mono-code text-xs"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Typography, Layout & Multi-Image Upload */}
              <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 sm:p-6 space-y-5 min-w-0">
                <h3 className="font-display text-xl font-bold pb-2 border-b border-[var(--border-hairline)]">
                  Typography, Layout & Multi-Image Upload
                </h3>

                {/* Font Type Picker */}
                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-[var(--text-secondary)]">
                    Font Pairing
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {FONT_PRESETS.map((fp) => {
                      const active = draft.layout?.fontPreset === fp.id;
                      return (
                        <button
                          key={fp.id}
                          type="button"
                          onClick={() =>
                            setDraft({
                              ...draft,
                              layout: { ...draft.layout, fontPreset: fp.id },
                            })
                          }
                          className={`min-h-[46px] p-3 rounded-xl border text-left transition-colors ${
                            active
                              ? 'bg-[var(--bg-elevated)]'
                              : 'border-[var(--border-hairline)] hover:bg-[var(--bg-elevated)]/60'
                          }`}
                          style={active ? { borderColor: draft.primaryColor } : undefined}
                        >
                          <p className="text-xs font-semibold text-[var(--text-primary)]">
                            {fp.sample}
                          </p>
                          <p className="text-[11px] text-[var(--text-muted)]">{fp.label}</p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Layout Controls */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="min-w-0">
                    <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                      Card Corner Style
                    </label>
                    <select
                      value={draft.layout?.cardRadius || 'editorial'}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          layout: {
                            ...draft.layout,
                            cardRadius: e.target.value as CardRadiusStyle,
                          },
                        })
                      }
                      className="w-full min-h-[40px] px-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-xs"
                    >
                      <option value="sharp">Sharp (8px)</option>
                      <option value="editorial">Editorial (16px)</option>
                      <option value="rounded">Soft Rounded (24px)</option>
                    </select>
                  </div>
                  <div className="min-w-0">
                    <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                      Menu Grid Columns
                    </label>
                    <select
                      value={draft.layout?.menuColumns || 3}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          layout: {
                            ...draft.layout,
                            menuColumns: Number(e.target.value) === 2 ? 2 : 3,
                          },
                        })
                      }
                      className="w-full min-h-[40px] px-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-xs"
                    >
                      <option value={3}>3 Columns (Desktop)</option>
                      <option value={2}>2 Columns (Wide Cards)</option>
                    </select>
                  </div>
                </div>

                {/* Table Presets Edit/Add/Delete */}
                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-[var(--text-secondary)]">
                    Table / Cabana Labels
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {(draft.layout?.tablePresets || []).map((tbl) => (
                      <span
                        key={tbl}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-xs"
                      >
                        <span>{tbl}</span>
                        <button
                          type="button"
                          onClick={() =>
                            setDraft({
                              ...draft,
                              layout: {
                                ...draft.layout,
                                tablePresets: draft.layout.tablePresets.filter((t) => t !== tbl),
                              },
                            })
                          }
                          className="text-[var(--text-muted)] hover:text-red-500"
                          aria-label={`Remove ${tbl}`}
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                  <div className="flex gap-2 min-w-0">
                    <input
                      type="text"
                      value={newTableInput}
                      onChange={(e) => setNewTableInput(e.target.value)}
                      placeholder="Add table label (e.g. Sunset Deck 3)"
                      className="flex-1 min-w-0 min-h-[38px] px-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!newTableInput.trim()) return;
                        setDraft({
                          ...draft,
                          layout: {
                            ...draft.layout,
                            tablePresets: [
                              ...(draft.layout?.tablePresets || []),
                              newTableInput.trim(),
                            ],
                          },
                        });
                        setNewTableInput('');
                      }}
                      className="min-h-[38px] px-3 rounded-xl border border-[var(--border-hairline)] text-xs font-semibold"
                    >
                      Add
                    </button>
                  </div>
                </div>

                {/* Logo & Multi-Image Upload from Device */}
                <div className="pt-2 border-t border-[var(--border-hairline)] space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="text-xs font-semibold text-[var(--text-secondary)]">
                      Venue Logo & Multi-Image Gallery ({draft.galleryImages?.length || 0} photos)
                    </label>
                    <label className="inline-flex items-center gap-1.5 text-xs text-[var(--text-muted)] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={draft.layout?.showHeroGallery ?? true}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            layout: { ...draft.layout, showHeroGallery: e.target.checked },
                          })
                        }
                        className="accent-[#B60212]"
                      />
                      Show Gallery on Welcome
                    </label>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <label className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5">
                      <Upload className="w-3.5 h-3.5" />
                      Upload Venue Logo
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleLogoFileUpload}
                        className="sr-only"
                      />
                    </label>

                    <label className="min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-semibold text-[#F7F2EA] cursor-pointer inline-flex items-center gap-1.5" style={{ backgroundColor: draft.primaryColor }}>
                      <ImagePlus className="w-3.5 h-3.5" />
                      Upload Multiple Photos
                      <input
                        type="file"
                        accept="image/*"
                        multiple
                        onChange={handleMultipleGalleryUpload}
                        className="sr-only"
                      />
                    </label>

                    {draft.logoUrl && (
                      <>
                        <button
                          type="button"
                          onClick={async () => {
                            const transparent = await removeWhiteBackgroundFromDataUrl(draft.logoUrl);
                            setDraft({ ...draft, logoUrl: transparent });
                          }}
                          className="min-h-[38px] px-3 py-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-xs font-semibold text-[#CD7C32]"
                        >
                          Make White Transparent
                        </button>
                        <button
                          type="button"
                          onClick={() => setDraft({ ...draft, logoUrl: '' })}
                          className="text-xs text-[var(--text-muted)] hover:text-red-500"
                        >
                          Reset Logo
                        </button>
                      </>
                    )}
                  </div>

                  {(draft.galleryImages?.length || 0) > 0 && (
                    <div className="grid grid-cols-3 gap-2.5 pt-1">
                      {draft.galleryImages.map((imgSrc, idx) => {
                        const isHero = draft.heroImageUrl === imgSrc;
                        return (
                          <div
                            key={`${idx}-${imgSrc.slice(0, 24)}`}
                            className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] overflow-hidden"
                          >
                            <img
                              src={imgSrc}
                              alt={`Gallery asset ${idx + 1}`}
                              className="w-full h-20 object-cover"
                            />
                            <div className="p-1.5 flex items-center justify-between gap-1 text-[10px]">
                              <button
                                type="button"
                                onClick={() => setDraft({ ...draft, heroImageUrl: imgSrc })}
                                className={`font-semibold truncate ${
                                  isHero ? 'text-emerald-500' : 'text-[var(--text-secondary)] hover:underline'
                                }`}
                              >
                                {isHero ? 'Hero Banner' : 'Set Hero'}
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setDraft({
                                    ...draft,
                                    galleryImages: draft.galleryImages.filter((_, i) => i !== idx),
                                    heroImageUrl:
                                      draft.heroImageUrl === imgSrc ? '' : draft.heroImageUrl,
                                  })
                                }
                                className="text-red-500 hover:underline shrink-0"
                              >
                                Delete
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* STUDIO 2: Menu Items Add / Edit / Delete + Photo Upload + Prices */}
          {studioSection === 'menu' && (
            <div className="space-y-6">
              {/* Add New Menu Item */}
              <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-4">
                <h3 className="font-display text-xl font-bold text-[var(--text-primary)]">
                  Add New Menu Item
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                  <input
                    type="text"
                    value={newMenuName}
                    onChange={(e) => setNewMenuName(e.target.value)}
                    placeholder="Dish / Drink Name"
                    className="min-h-[42px] px-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-sm"
                  />
                  <input
                    type="text"
                    value={newMenuCategory}
                    onChange={(e) => setNewMenuCategory(e.target.value)}
                    placeholder="Category"
                    className="min-h-[42px] px-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-sm"
                  />
                  <input
                    type="number"
                    value={newMenuPrice}
                    onChange={(e) => setNewMenuPrice(e.target.value)}
                    placeholder="Price (PHP)"
                    className="min-h-[42px] px-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] font-mono-code text-sm"
                  />
                  <input
                    type="number"
                    value={newMenuPoints}
                    onChange={(e) => setNewMenuPoints(e.target.value)}
                    placeholder="Points Earned"
                    className="min-h-[42px] px-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] font-mono-code text-sm"
                  />
                  <label className="min-h-[42px] px-3 rounded-xl border border-dashed border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-xs flex items-center justify-center gap-1.5 cursor-pointer">
                    <ImagePlus className="w-4 h-4" />
                    <span>{newMenuImage ? 'Photo Ready' : 'Upload Dish Photo'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (file) {
                          setNewMenuImage(await readAndOptimizeImageFile(file, 720, 0.84));
                        }
                      }}
                      className="sr-only"
                    />
                  </label>
                </div>
                <div className="flex flex-col sm:flex-row gap-3">
                  <input
                    type="text"
                    value={newMenuDesc}
                    onChange={(e) => setNewMenuDesc(e.target.value)}
                    placeholder="Short appetizing description..."
                    className="flex-1 min-h-[42px] px-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-sm"
                  />
                  <button
                    type="button"
                    onClick={handleAddMenuItem}
                    className="min-h-[42px] px-5 rounded-xl text-xs font-semibold text-[#F7F2EA] inline-flex items-center justify-center gap-1.5 shrink-0"
                    style={{ backgroundColor: draft.primaryColor }}
                  >
                    <Plus className="w-4 h-4" />
                    Add Menu Item
                  </button>
                </div>
              </div>

              {/* Existing Menu Items Edit & Delete */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {draft.menuItems.map((item, idx) => (
                  <div
                    key={item.id}
                    className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        {item.imageUrl && (
                          <img
                            src={item.imageUrl}
                            alt={item.name}
                            className="w-14 h-14 rounded-xl object-cover shrink-0 border border-[var(--border-hairline)]"
                          />
                        )}
                        <div className="min-w-0">
                          <label className="inline-flex items-center gap-1.5 text-xs text-[var(--text-muted)] cursor-pointer">
                            <input
                              type="checkbox"
                              checked={item.available}
                              onChange={(e) => {
                                const next = [...draft.menuItems];
                                next[idx] = { ...item, available: e.target.checked };
                                setDraft({ ...draft, menuItems: next });
                              }}
                              className="accent-[#B60212]"
                            />
                            <span>Available on Menu</span>
                          </label>
                          <p className="font-mono-code text-[11px] text-[var(--text-muted)]">
                            {item.id}
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          setDraft({
                            ...draft,
                            menuItems: draft.menuItems.filter((m) => m.id !== item.id),
                          })
                        }
                        className="min-h-[38px] min-w-[38px] rounded-xl flex items-center justify-center text-[var(--text-muted)] hover:text-red-500"
                        aria-label={`Delete ${item.name}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <input
                        type="text"
                        value={item.name}
                        onChange={(e) => {
                          const next = [...draft.menuItems];
                          next[idx] = { ...item, name: e.target.value };
                          setDraft({ ...draft, menuItems: next });
                        }}
                        className="min-w-0 min-h-[38px] px-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-xs font-semibold"
                      />
                      <input
                        type="text"
                        value={item.category}
                        onChange={(e) => {
                          const next = [...draft.menuItems];
                          next[idx] = { ...item, category: e.target.value };
                          setDraft({ ...draft, menuItems: next });
                        }}
                        className="min-w-0 min-h-[38px] px-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-xs"
                      />
                    </div>

                    <textarea
                      rows={2}
                      value={item.description}
                      onChange={(e) => {
                        const next = [...draft.menuItems];
                        next[idx] = { ...item, description: e.target.value };
                        setDraft({ ...draft, menuItems: next });
                      }}
                      className="w-full p-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-xs"
                    />

                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 items-center">
                      <div className="min-w-0">
                        <label className="block text-[10px] text-[var(--text-muted)] mb-0.5">
                          Price (PHP ₱)
                        </label>
                        <input
                          type="number"
                          value={item.pricePhp}
                          onChange={(e) => {
                            const next = [...draft.menuItems];
                            next[idx] = { ...item, pricePhp: Number(e.target.value) || 0 };
                            setDraft({ ...draft, menuItems: next });
                          }}
                          className="w-full min-w-0 min-h-[36px] px-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-elevated)] font-mono-code text-xs"
                        />
                      </div>
                      <div className="min-w-0">
                        <label className="block text-[10px] text-[var(--text-muted)] mb-0.5">
                          Points
                        </label>
                        <input
                          type="number"
                          value={item.pointsEarned}
                          onChange={(e) => {
                            const next = [...draft.menuItems];
                            next[idx] = { ...item, pointsEarned: Number(e.target.value) || 0 };
                            setDraft({ ...draft, menuItems: next });
                          }}
                          className="w-full min-w-0 min-h-[36px] px-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-elevated)] font-mono-code text-xs"
                        />
                      </div>
                      <div className="col-span-2 sm:col-span-1 pt-1 sm:pt-3 flex items-center gap-2">
                        <label className="min-h-[36px] px-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[11px] font-semibold flex items-center justify-center cursor-pointer flex-1 truncate">
                          {item.imageUrl ? 'Change Photo' : 'Add Photo'}
                          <input
                            type="file"
                            accept="image/*"
                            onChange={(e) => handleMenuItemImageUpload(item.id, e)}
                            className="sr-only"
                          />
                        </label>
                        {item.imageUrl && (
                          <button
                            type="button"
                            onClick={() => {
                              const next = [...draft.menuItems];
                              next[idx] = { ...item, imageUrl: undefined };
                              setDraft({ ...draft, menuItems: next });
                            }}
                            className="text-[11px] text-red-500 hover:underline shrink-0"
                          >
                            Clear
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* STUDIO 3: Payment Rails CRUD + QR Upload on Every Rail + Endpoint Verifier */}
          {studioSection === 'payments' && (
            <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="font-display text-xl font-bold text-[var(--text-primary)]">
                    Universal Payment Rails & Per-Rail QR Uploads
                  </h3>
                  <p className="text-xs text-[var(--text-secondary)]">
                    Upload a QR code image for any rail (QR Ph, Moreta Pay, GCash, Maya, or global wallets), edit instructions, or test every rail endpoint together.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleVerifyAllRailsEndpoints}
                  className="min-h-[42px] px-4 py-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] hover:border-[var(--text-muted)] text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap"
                >
                  <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                  Verify All Payment Endpoints
                </button>
              </div>

              {railCheckResults.length > 0 && (
                <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {railCheckResults.map((res) => (
                    <div key={res.id} className="text-xs">
                      <p className="font-semibold text-[var(--text-primary)]">{res.label}</p>
                      <p className={res.ok ? 'text-emerald-600 dark:text-emerald-300' : 'text-red-500'}>
                        {res.note}
                      </p>
                    </div>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {draft.paymentRails.map((rail) => (
                  <div
                    key={rail.id}
                    className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-4 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <label className="inline-flex items-center gap-2 text-sm font-semibold cursor-pointer min-w-0">
                        <input
                          type="checkbox"
                          checked={rail.enabled}
                          onChange={(e) =>
                            setDraft({
                              ...draft,
                              paymentRails: draft.paymentRails.map((r) =>
                                r.id === rail.id ? { ...r, enabled: e.target.checked } : r
                              ),
                            })
                          }
                          className="w-4 h-4 accent-[#B60212] shrink-0"
                        />
                        <input
                          type="text"
                          value={rail.label}
                          onChange={(e) =>
                            setDraft({
                              ...draft,
                              paymentRails: draft.paymentRails.map((r) =>
                                r.id === rail.id ? { ...r, label: e.target.value } : r
                              ),
                            })
                          }
                          className="min-w-0 w-full bg-transparent border-b border-transparent focus:border-[var(--text-muted)] focus:outline-none truncate"
                        />
                      </label>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-mono-code text-[11px] text-[var(--text-muted)]">
                          {rail.type}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setDraft({
                              ...draft,
                              paymentRails: draft.paymentRails.filter((r) => r.id !== rail.id),
                            })
                          }
                          className="text-[var(--text-muted)] hover:text-red-500"
                          aria-label={`Delete ${rail.label}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <input
                        type="text"
                        value={rail.accountName}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            paymentRails: draft.paymentRails.map((r) =>
                              r.id === rail.id ? { ...r, accountName: e.target.value } : r
                            ),
                          })
                        }
                        placeholder="Account Name"
                        className="min-w-0 min-h-[38px] px-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs"
                      />
                      {rail.type === 'external_link' ? (
                        <input
                          type="url"
                          value={rail.externalUrl || ''}
                          onChange={(e) =>
                            setDraft({
                              ...draft,
                              paymentRails: draft.paymentRails.map((r) =>
                                r.id === rail.id ? { ...r, externalUrl: e.target.value } : r
                              ),
                            })
                          }
                          placeholder="https://..."
                          className="min-w-0 min-h-[38px] px-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs"
                        />
                      ) : (
                        <input
                          type="text"
                          value={rail.accountNumber || ''}
                          onChange={(e) =>
                            setDraft({
                              ...draft,
                              paymentRails: draft.paymentRails.map((r) =>
                                r.id === rail.id ? { ...r, accountNumber: e.target.value } : r
                              ),
                            })
                          }
                          placeholder="Account / Mobile Number"
                          className="min-w-0 min-h-[38px] px-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] font-mono-code text-xs"
                        />
                      )}
                    </div>

                    <input
                      type="text"
                      value={rail.badgeNote || ''}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          paymentRails: draft.paymentRails.map((r) =>
                            r.id === rail.id ? { ...r, badgeNote: e.target.value } : r
                          ),
                        })
                      }
                      placeholder="Badge note / tourist tip..."
                      className="w-full min-h-[36px] px-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs"
                    />

                    {/* QR Upload available on ALL relevant payment rails */}
                    <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                      <div className="flex items-center gap-2.5">
                        {rail.qrImageUrl && (
                          <img
                            src={rail.qrImageUrl}
                            alt={`${rail.label} QR`}
                            className="w-10 h-10 rounded-lg bg-white object-contain border border-[var(--border-hairline)]"
                          />
                        )}
                        <label className="min-h-[36px] px-3 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5">
                          <Upload className="w-3.5 h-3.5" />
                          {rail.qrImageUrl ? 'Replace QR Image' : 'Upload QR Image'}
                          <input
                            type="file"
                            accept="image/*"
                            onChange={(e) => handleRailQrUpload(rail.id, e)}
                            className="sr-only"
                          />
                        </label>
                      </div>
                      {rail.qrImageUrl && (
                        <button
                          type="button"
                          onClick={() =>
                            setDraft({
                              ...draft,
                              paymentRails: draft.paymentRails.map((r) =>
                                r.id === rail.id ? { ...r, qrImageUrl: '' } : r
                              ),
                            })
                          }
                          className="text-xs text-red-500 hover:underline"
                        >
                          Remove QR
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {/* Add Payment Rail */}
              <div className="pt-4 border-t border-[var(--border-hairline)] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 items-end">
                <div>
                  <label className="block text-xs text-[var(--text-muted)] mb-1">Rail Name</label>
                  <input
                    type="text"
                    value={newRailLabel}
                    onChange={(e) => setNewRailLabel(e.target.value)}
                    placeholder="Moreta / PromptPay / Alipay"
                    className="w-full min-h-[40px] px-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[var(--text-muted)] mb-1">Rail Type</label>
                  <select
                    value={newRailType}
                    onChange={(e) => setNewRailType(e.target.value as PaymentRailType)}
                    className="w-full min-h-[40px] px-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-xs"
                  >
                    <option value="qr_static">qr_static</option>
                    <option value="moreta_pay">moreta_pay</option>
                    <option value="number_transfer">number_transfer</option>
                    <option value="external_link">external_link</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-[var(--text-muted)] mb-1">Account Label</label>
                  <input
                    type="text"
                    value={newRailAccount}
                    onChange={(e) => setNewRailAccount(e.target.value)}
                    placeholder="Merchant Name"
                    className="w-full min-h-[40px] px-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[var(--text-muted)] mb-1">
                    {newRailType === 'external_link' ? 'Payment URL' : 'Number / ID'}
                  </label>
                  <input
                    type="text"
                    value={newRailValue}
                    onChange={(e) => setNewRailValue(e.target.value)}
                    placeholder={newRailType === 'external_link' ? 'https://...' : '0917...'}
                    className="w-full min-h-[40px] px-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-xs"
                  />
                </div>
                <label className="min-h-[40px] px-3 rounded-xl border border-dashed border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-xs flex items-center justify-center cursor-pointer">
                  {newRailQr ? 'QR Ready' : 'Upload QR'}
                  <input
                    type="file"
                    accept="image/*"
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (f) setNewRailQr(await readAndOptimizeImageFile(f, 720, 0.92));
                    }}
                    className="sr-only"
                  />
                </label>
                <button
                  type="button"
                  onClick={handleAddGlobalRail}
                  className="min-h-[40px] px-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] hover:border-[var(--text-muted)] text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                >
                  <Plus className="w-4 h-4" />
                  Add Rail
                </button>
              </div>
            </div>
          )}

          {/* STUDIO 4: Multi-Currency & Live Exchange Rates */}
          {studioSection === 'currencies' && (
            <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[var(--border-hairline)]">
                <div>
                  <h3 className="font-display text-xl font-bold text-[var(--text-primary)]">
                    Multi-Currency & Exchange Rates (PHP Base)
                  </h3>
                  <p className="text-xs text-[var(--text-secondary)]">
                    Philippine Peso (₱) is the default settlement currency. Enable USD, EUR, CNY, KRW, VND, SE Asia, and tourist currencies below.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <label className="text-xs font-semibold text-[var(--text-secondary)]">
                    Default View:
                  </label>
                  <select
                    value={draft.currency?.defaultCurrency || 'PHP'}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        currency: {
                          ...draft.currency,
                          defaultCurrency: e.target.value as CurrencyCode,
                        },
                      })
                    }
                    className="min-h-[38px] px-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-xs font-semibold"
                  >
                    {ALL_CURRENCY_CODES.map((code) => (
                      <option key={code} value={code}>
                        {code} ({CURRENCIES[code].symbol})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {ALL_CURRENCY_CODES.map((code) => {
                  const meta = CURRENCIES[code];
                  const enabled = draft.currency?.enabledCurrencies?.includes(code) ?? true;
                  const rateVal =
                    draft.currency?.ratesInPhp?.[code] ?? meta.defaultRateInPhp;
                  return (
                    <div
                      key={code}
                      className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-3.5 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
                          <input
                            type="checkbox"
                            disabled={code === 'PHP'}
                            checked={code === 'PHP' || enabled}
                            onChange={(e) => {
                              const current = draft.currency?.enabledCurrencies || ['PHP'];
                              const next = e.target.checked
                                ? Array.from(new Set([...current, code]))
                                : current.filter((c) => c !== code);
                              setDraft({
                                ...draft,
                                currency: { ...draft.currency, enabledCurrencies: next },
                              });
                            }}
                            className="accent-[#B60212]"
                          />
                          <span>
                            {code} ({meta.symbol}) · {meta.name}
                          </span>
                        </label>
                      </div>
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="text-[var(--text-muted)]">1 {code} =</span>
                        <div className="flex items-center gap-1">
                          <input
                            type="number"
                            step="any"
                            disabled={code === 'PHP'}
                            value={rateVal}
                            onChange={(e) =>
                              setDraft({
                                ...draft,
                                currency: {
                                  ...draft.currency,
                                  ratesInPhp: {
                                    ...draft.currency.ratesInPhp,
                                    [code]: Number(e.target.value) || meta.defaultRateInPhp,
                                  },
                                },
                              })
                            }
                            className="w-24 min-h-[34px] px-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] font-mono-code text-xs text-right"
                          />
                          <span className="text-[var(--text-muted)]">PHP</span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* STUDIO 5: Rewards Catalog, Point Rules, Google Place ID & Social Links */}
          {studioSection === 'rewards' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-4">
                <h3 className="font-display text-xl font-bold pb-2 border-b border-[var(--border-hairline)]">
                  Review Link, Socials & Point Rules
                </h3>

                <div>
                  <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                    Google Maps Link or Place ID (Auto-Extracts)
                  </label>
                  <input
                    type="text"
                    value={draft.contacts?.mapShareUrl || draft.googlePlaceId}
                    onChange={(e) => {
                      const raw = e.target.value;
                      const parsed = parseGoogleMapsUrl(raw, draft.name);
                      setDraft({
                        ...draft,
                        googlePlaceId: parsed.placeId || draft.googlePlaceId,
                        contacts: {
                          phone: draft.contacts?.phone || '',
                          whatsapp: draft.contacts?.whatsapp || '',
                          viber: draft.contacts?.viber || '',
                          email: draft.contacts?.email || '',
                          websiteUrl: draft.contacts?.websiteUrl || '',
                          bookingUrl: draft.contacts?.bookingUrl || '',
                          mapShareUrl: raw ? parsed.mapShareUrl : '',
                        },
                      });
                    }}
                    placeholder="Paste Google Maps share link or ChIJ... Place ID"
                    className="w-full min-h-[42px] px-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] font-mono-code text-xs"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                      Instagram URL / @handle
                    </label>
                    <input
                      type="text"
                      value={draft.socialLinks.instagram}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          socialLinks: {
                            ...draft.socialLinks,
                            instagram: parseSocialUrl('instagram', e.target.value).url || e.target.value,
                          },
                        })
                      }
                      className="w-full min-h-[42px] px-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                      Facebook URL / Page
                    </label>
                    <input
                      type="text"
                      value={draft.socialLinks.facebook}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          socialLinks: {
                            ...draft.socialLinks,
                            facebook: parseSocialUrl('facebook', e.target.value).url || e.target.value,
                          },
                        })
                      }
                      className="w-full min-h-[42px] px-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                      TikTok URL / @handle
                    </label>
                    <input
                      type="text"
                      value={draft.socialLinks.tiktok}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          socialLinks: {
                            ...draft.socialLinks,
                            tiktok: parseSocialUrl('tiktok', e.target.value).url || e.target.value,
                          },
                        })
                      }
                      className="w-full min-h-[42px] px-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-xs"
                    />
                  </div>
                </div>

                {/* Guest Direct Contacts Hub */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-[var(--border-hairline)]">
                  <div>
                    <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                      Phone / WhatsApp / Viber (09xx or +63...)
                    </label>
                    <input
                      type="text"
                      value={draft.contacts?.phone || ''}
                      onChange={(e) => {
                        const phoneInfo = normalizePhoneToLinks(e.target.value);
                        setDraft({
                          ...draft,
                          contacts: {
                            phone: e.target.value,
                            whatsapp: phoneInfo.whatsappUrl,
                            viber: phoneInfo.viberUrl,
                            email: draft.contacts?.email || '',
                            websiteUrl: draft.contacts?.websiteUrl || '',
                            bookingUrl: draft.contacts?.bookingUrl || '',
                            mapShareUrl: draft.contacts?.mapShareUrl || '',
                          },
                        });
                      }}
                      placeholder="0917 842 3910"
                      className="w-full min-h-[40px] px-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] font-mono-code text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                      Contact Email
                    </label>
                    <input
                      type="email"
                      value={draft.contacts?.email || ''}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          contacts: {
                            phone: draft.contacts?.phone || '',
                            whatsapp: draft.contacts?.whatsapp || '',
                            viber: draft.contacts?.viber || '',
                            email: e.target.value,
                            websiteUrl: draft.contacts?.websiteUrl || '',
                            bookingUrl: draft.contacts?.bookingUrl || '',
                            mapShareUrl: draft.contacts?.mapShareUrl || '',
                          },
                        })
                      }
                      placeholder="hello@palawanvenue.ph"
                      className="w-full min-h-[40px] px-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                      Website URL
                    </label>
                    <input
                      type="text"
                      value={draft.contacts?.websiteUrl || ''}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          contacts: {
                            phone: draft.contacts?.phone || '',
                            whatsapp: draft.contacts?.whatsapp || '',
                            viber: draft.contacts?.viber || '',
                            email: draft.contacts?.email || '',
                            websiteUrl: e.target.value ? normalizeWebsiteUrl(e.target.value) : '',
                            bookingUrl: draft.contacts?.bookingUrl || '',
                            mapShareUrl: draft.contacts?.mapShareUrl || '',
                          },
                        })
                      }
                      placeholder="https://..."
                      className="w-full min-h-[40px] px-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                      Direct Booking / Inquiry URL
                    </label>
                    <input
                      type="text"
                      value={draft.contacts?.bookingUrl || ''}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          contacts: {
                            phone: draft.contacts?.phone || '',
                            whatsapp: draft.contacts?.whatsapp || '',
                            viber: draft.contacts?.viber || '',
                            email: draft.contacts?.email || '',
                            websiteUrl: draft.contacts?.websiteUrl || '',
                            bookingUrl: e.target.value ? normalizeWebsiteUrl(e.target.value) : '',
                            mapShareUrl: draft.contacts?.mapShareUrl || '',
                          },
                        })
                      }
                      placeholder="https://..."
                      className="w-full min-h-[40px] px-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-xs"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-2">
                  <div>
                    <label className="block text-xs text-[var(--text-muted)] mb-1">
                      Welcome Bonus
                    </label>
                    <input
                      type="number"
                      value={draft.pointRules.welcome}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          pointRules: { ...draft.pointRules, welcome: Number(e.target.value) || 0 },
                        })
                      }
                      className="w-full min-h-[40px] px-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] font-mono-code text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[var(--text-muted)] mb-1">
                      Google Review
                    </label>
                    <input
                      type="number"
                      value={draft.pointRules.googleReview}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          pointRules: {
                            ...draft.pointRules,
                            googleReview: Number(e.target.value) || 0,
                          },
                        })
                      }
                      className="w-full min-h-[40px] px-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] font-mono-code text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[var(--text-muted)] mb-1">
                      Social Follow
                    </label>
                    <input
                      type="number"
                      value={draft.pointRules.socialFollow}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          pointRules: {
                            ...draft.pointRules,
                            socialFollow: Number(e.target.value) || 0,
                          },
                        })
                      }
                      className="w-full min-h-[40px] px-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] font-mono-code text-xs"
                    />
                  </div>
                </div>
              </div>

              <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6 space-y-4">
                <div className="flex items-center justify-between pb-2 border-b border-[var(--border-hairline)]">
                  <h3 className="font-display text-xl font-bold">
                    Redeemable Rewards ({draft.rewardsCatalog.length})
                  </h3>
                  <button
                    type="button"
                    onClick={handleAddReward}
                    className="text-xs font-semibold text-[#CD7C32] inline-flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add Reward
                  </button>
                </div>

                <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
                  {draft.rewardsCatalog.map((rew, idx) => (
                    <div
                      key={rew.id}
                      className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-3 space-y-2"
                    >
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={rew.title}
                          onChange={(e) => {
                            const next = [...draft.rewardsCatalog];
                            next[idx] = { ...rew, title: e.target.value };
                            setDraft({ ...draft, rewardsCatalog: next });
                          }}
                          className="flex-1 min-w-0 min-h-[36px] px-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-semibold"
                        />
                        <input
                          type="number"
                          value={rew.pointsCost}
                          onChange={(e) => {
                            const next = [...draft.rewardsCatalog];
                            next[idx] = { ...rew, pointsCost: Number(e.target.value) || 0 };
                            setDraft({ ...draft, rewardsCatalog: next });
                          }}
                          className="w-20 min-h-[36px] px-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] font-mono-code text-xs"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setDraft({
                              ...draft,
                              rewardsCatalog: draft.rewardsCatalog.filter((r) => r.id !== rew.id),
                            })
                          }
                          className="min-h-[36px] min-w-[36px] rounded-lg flex items-center justify-center text-[var(--text-muted)] hover:text-red-500"
                          aria-label={`Remove ${rew.title}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                      <input
                        type="text"
                        value={rew.description}
                        onChange={(e) => {
                          const next = [...draft.rewardsCatalog];
                          next[idx] = { ...rew, description: e.target.value };
                          setDraft({ ...draft, rewardsCatalog: next });
                        }}
                        className="w-full min-h-[34px] px-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs"
                      />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </form>
      )}

      {/* TAB 6: Multi-Tenant Client Workspaces & Launch Kit */}
      {activeTab === 'workspaces' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-2xl font-bold text-[var(--text-primary)]">
                Palawan Client Workspaces
              </h2>
              <p className="text-sm text-[var(--text-secondary)]">
                Manage isolated client portals on this Cloudflare deployment. Each client gets its own{' '}
                <code className="font-mono-code text-xs">?venue=slug</code> link, members, menu, and QR rails.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <label className="min-h-[42px] px-4 py-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5">
                <Upload className="w-3.5 h-3.5" />
                Import Client JSON
                <input
                  type="file"
                  accept="application/json,.json"
                  onChange={handleImportClientBundle}
                  className="sr-only"
                />
              </label>

              <a
                href="/api/export?scope=all"
                download="palawan-all-workspaces-backup.json"
                className="min-h-[42px] px-4 py-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                Export All Clients
              </a>

              <button
                type="button"
                onClick={() => setWizardOpen(true)}
                className="min-h-[42px] px-4 py-2 rounded-xl text-xs font-semibold text-[#F7F2EA] inline-flex items-center gap-1.5"
                style={{ backgroundColor: config.primaryColor }}
              >
                <Rocket className="w-4 h-4" />
                Onboard New Business
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {tenants.map((tenant) => {
              const isCurrent = tenant.slug === config.id;
              const preset = getIndustryPreset(tenant.industryType);
              return (
                <div
                  key={tenant.slug}
                  className="rounded-2xl border bg-[var(--bg-surface)] p-5 space-y-4 min-w-0"
                  style={{
                    borderColor: isCurrent ? tenant.primaryColor : 'var(--border-hairline)',
                  }}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs text-[var(--text-muted)]">
                        {preset.shortTag} · {tenant.location}
                      </p>
                      <h3 className="font-display text-xl font-bold text-[var(--text-primary)] truncate">
                        {tenant.name}
                      </h3>
                      <p className="font-mono-code text-xs text-[#CD7C32] truncate">
                        /?venue={tenant.slug}
                      </p>
                    </div>
                    <span
                      className={`text-xs font-semibold shrink-0 ${
                        isCurrent ? 'text-emerald-500' : 'text-[var(--text-muted)]'
                      }`}
                    >
                      {isCurrent ? 'Active Workspace' : 'Ready'}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[var(--text-secondary)]">
                    <span className="tabular-nums">{tenant.catalogCount} offerings</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{tenant.memberCount} VIP members</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{tenant.pendingOrdersCount} pending orders</span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[var(--border-hairline)]">
                    {!isCurrent && (
                      <button
                        type="button"
                        onClick={() => handleSwitchTenant(tenant.slug)}
                        className="min-h-[40px] px-4 rounded-xl text-xs font-semibold text-[#F7F2EA]"
                        style={{ backgroundColor: tenant.primaryColor }}
                      >
                        Switch Workspace
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => handleCopyTenantUrl(tenant.slug)}
                      className="min-h-[40px] px-3.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-xs font-semibold inline-flex items-center gap-1.5"
                    >
                      {copiedTenantSlug === tenant.slug ? (
                        <Check className="w-3.5 h-3.5 text-emerald-500" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      {copiedTenantSlug === tenant.slug ? 'Copied Link' : 'Copy ?venue Link'}
                    </button>

                    <a
                      href={`/api/export?venue=${encodeURIComponent(tenant.slug)}`}
                      download={`${tenant.slug}-backup.json`}
                      className="min-h-[40px] px-3 rounded-xl border border-[var(--border-hairline)] text-xs font-semibold inline-flex items-center gap-1.5"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Backup
                    </a>

                    {tenants.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleDeleteTenant(tenant.slug, tenant.name)}
                        className="min-h-[40px] px-3 rounded-xl border border-[var(--border-hairline)] text-xs font-semibold text-red-500 hover:bg-red-500/10 inline-flex items-center gap-1 ml-auto"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Delete
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Guided 5-Step New Client Onboarding Wizard */}
      <OnboardingWizard
        open={wizardOpen}
        onClose={() => setWizardOpen(false)}
        onTenantCreated={(created, openQrDisplay) => {
          setWizardOpen(false);
          onTenantSwitched(created);
          loadOwnerData();
          if (openQrDisplay) {
            setActiveTab('qr');
          } else {
            onPreviewCustomerScan();
          }
        }}
      />
    </div>
  );
};
