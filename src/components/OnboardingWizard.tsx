import React, { useMemo, useState } from 'react';
import {
  Anchor,
  ArrowLeft,
  ArrowRight,
  BedDouble,
  Briefcase,
  Car,
  Check,
  CheckCircle2,
  ClipboardList,
  Coffee,
  Copy,
  Download,
  ExternalLink,
  Globe,
  ImagePlus,
  Link2,
  MapPin,
  MessageCircle,
  Phone,
  Plus,
  QrCode,
  Rocket,
  Sparkles,
  Trash2,
  Upload,
  Waves,
  X,
} from 'lucide-react';
import { ALL_CURRENCY_CODES, CURRENCIES, formatPricePair, type CurrencyCode } from '../shared/currency.ts';
import {
  buildConfigFromPreset,
  buildDefaultPaymentRails,
  getIndustryPreset,
  INDUSTRY_PRESETS,
} from '../shared/industryPresets.ts';
import {
  deriveShortMark,
  normalizePhoneToLinks,
  normalizeWebsiteUrl,
  parseGoogleMapsUrl,
  parseQuickCatalogPaste,
  parseSocialUrl,
  slugifyVenueName,
} from '../shared/urlParser.ts';
import type {
  BusinessConfig,
  CardRadiusStyle,
  FontPreset,
  IndustryType,
  MenuItem,
} from '../shared/types.ts';
import { api } from '../lib/api.ts';
import {
  readAndOptimizeImageFile,
  removeWhiteBackgroundFromDataUrl,
} from '../lib/imageUtils.ts';
import { BrandLogo } from './BrandMark.tsx';

interface OnboardingWizardProps {
  open: boolean;
  onClose: () => void;
  onTenantCreated: (createdConfig: BusinessConfig, openQrDisplay?: boolean) => void;
}

const COLOR_PRESETS = [
  { label: 'Crimson Coral', primary: '#B60212', accent: '#CD7C32' },
  { label: 'Palawan Lagoon', primary: '#0F766E', accent: '#D97706' },
  { label: 'Deep Reef Navy', primary: '#1E3A8A', accent: '#CD7C32' },
  { label: 'Botanical Palm', primary: '#15803D', accent: '#A16207' },
  { label: 'Sunset Terracotta', primary: '#C2410C', accent: '#EAB308' },
];

const FONT_PRESETS: Array<{ id: FontPreset; label: string; sample: string }> = [
  { id: 'merqato-condensed', label: 'Condensed Editorial', sample: 'Impact Display' },
  { id: 'luxury-serif', label: 'Playfair Luxury Serif', sample: 'Boutique Resort' },
  { id: 'coastal-sans', label: 'Plus Jakarta Coastal', sample: 'Modern Hospitality' },
  { id: 'studio-mono', label: 'JetBrains Studio Mono', sample: 'Dive & Marine' },
];

const INDUSTRY_ICONS: Record<IndustryType, React.ReactNode> = {
  cafe_restaurant: <Coffee className="w-4 h-4" />,
  resort_stay: <BedDouble className="w-4 h-4" />,
  island_tours: <Anchor className="w-4 h-4" />,
  dive_shop: <Waves className="w-4 h-4" />,
  van_transport: <Car className="w-4 h-4" />,
  wellness_service: <Sparkles className="w-4 h-4" />,
  universal: <Briefcase className="w-4 h-4" />,
};

const STEP_LABELS = [
  '1. Industry & Name',
  '2. Logo & Visuals',
  '3. Menu & Perks',
  '4. Maps & Contacts',
  '5. Payments & Launch',
];

export const OnboardingWizard: React.FC<OnboardingWizardProps> = ({
  open,
  onClose,
  onTenantCreated,
}) => {
  const [step, setStep] = useState(0);
  const [slugTouched, setSlugTouched] = useState(false);

  const [draft, setDraft] = useState<BusinessConfig>(() =>
    buildConfigFromPreset({
      slug: 'coron-lagoon-tours',
      name: 'Coron Lagoon Tours & Bistro',
      location: 'Coron, Palawan',
      industryType: 'island_tours',
    })
  );

  // Raw URL / contact paste states for smart live parsing
  const [mapsInput, setMapsInput] = useState('');
  const [igInput, setIgInput] = useState('');
  const [fbInput, setFbInput] = useState('');
  const [ttInput, setTtInput] = useState('');
  const [phoneInput, setPhoneInput] = useState('');
  const [websiteInput, setWebsiteInput] = useState('');
  const [bookingInput, setBookingInput] = useState('');

  // Quick paste catalog drawer
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasteText, setPasteText] = useState('');

  // Quick new item inline
  const [newItemName, setNewItemName] = useState('');
  const [newItemCategory, setNewItemCategory] = useState('Featured');
  const [newItemPrice, setNewItemPrice] = useState('450');

  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createdTenant, setCreatedTenant] = useState<BusinessConfig | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const parsedMaps = useMemo(
    () => parseGoogleMapsUrl(mapsInput, draft.name),
    [mapsInput, draft.name]
  );
  const parsedIg = useMemo(() => parseSocialUrl('instagram', igInput), [igInput]);
  const parsedFb = useMemo(() => parseSocialUrl('facebook', fbInput), [fbInput]);
  const parsedTt = useMemo(() => parseSocialUrl('tiktok', ttInput), [ttInput]);
  const parsedPhone = useMemo(() => normalizePhoneToLinks(phoneInput), [phoneInput]);

  if (!open) return null;

  const handleSelectIndustry = (industryType: IndustryType) => {
    const preset = getIndustryPreset(industryType);
    const currentSlug = slugTouched ? draft.id : slugifyVenueName(draft.name);
    const nextConfig = buildConfigFromPreset({
      slug: currentSlug,
      name: draft.name,
      location: draft.location,
      industryType,
    });
    // Preserve already uploaded logo/gallery/contacts if any
    setDraft({
      ...nextConfig,
      logoUrl: draft.logoUrl,
      heroImageUrl: draft.heroImageUrl,
      galleryImages: draft.galleryImages,
      googlePlaceId: draft.googlePlaceId,
      socialLinks: draft.socialLinks,
      contacts: draft.contacts,
      paymentRails:
        draft.paymentRails.some((r) => r.qrImageUrl)
          ? draft.paymentRails
          : buildDefaultPaymentRails(draft.name, currentSlug),
      catalogHeading: preset.catalogHeading,
      stationLabel: preset.stationLabel,
    });
  };

  const handleBusinessNameChange = (name: string) => {
    const nextSlug = slugTouched ? draft.id : slugifyVenueName(name);
    setDraft((prev) => ({
      ...prev,
      name,
      id: nextSlug,
      shortMark: deriveShortMark(name),
      paymentRails: prev.paymentRails.map((rail) => ({
        ...rail,
        accountName:
          rail.type === 'moreta_pay'
            ? `${name.trim() || 'Palawan Business'} (QR Ph)`
            : rail.type === 'external_link'
            ? `${name.trim() || 'Palawan Business'} Global`
            : name.trim() || 'Palawan Business',
      })),
    }));
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const optimized = await readAndOptimizeImageFile(file, 512, 0.9);
    setDraft((prev) => ({ ...prev, logoUrl: optimized }));
  };

  const handleRemoveLogoWhiteBg = async () => {
    if (!draft.logoUrl) return;
    const transparent = await removeWhiteBackgroundFromDataUrl(draft.logoUrl);
    setDraft((prev) => ({ ...prev, logoUrl: transparent }));
  };

  const handleGalleryUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    const encoded = await Promise.all(files.map((f) => readAndOptimizeImageFile(f, 960, 0.82)));
    setDraft((prev) => ({
      ...prev,
      galleryImages: [...(prev.galleryImages || []), ...encoded],
      heroImageUrl: prev.heroImageUrl || encoded[0] || '',
    }));
  };

  const handleAddInlineCatalogItem = () => {
    if (!newItemName.trim()) return;
    const pricePhp = Math.max(1, Number(newItemPrice) || 250);
    const item: MenuItem = {
      id: `item-${Date.now()}`,
      name: newItemName.trim(),
      category: newItemCategory.trim() || 'Featured',
      description: 'Available for instant order or booking via QR.',
      pricePhp,
      pointsEarned: Math.max(5, Math.round((pricePhp / 100) * (draft.pointRules.pointsPer100Php || 10))),
      available: true,
      illustrationKey: 'plate',
    };
    setDraft((prev) => ({ ...prev, menuItems: [item, ...prev.menuItems] }));
    setNewItemName('');
  };

  const handleImportQuickPaste = () => {
    const parsed = parseQuickCatalogPaste(
      pasteText,
      'plate',
      draft.pointRules.pointsPer100Php || 10
    );
    if (parsed.length === 0) return;
    setDraft((prev) => ({ ...prev, menuItems: [...parsed, ...prev.menuItems] }));
    setPasteText('');
    setPasteOpen(false);
  };

  const syncParsedContactsToDraft = (): BusinessConfig => {
    const nextPlaceId = parsedMaps.placeId || draft.googlePlaceId;
    const nextMapUrl = mapsInput.trim() ? parsedMaps.mapShareUrl : draft.contacts?.mapShareUrl || '';
    const nextIg = igInput.trim() ? parsedIg.url : draft.socialLinks.instagram;
    const nextFb = fbInput.trim() ? parsedFb.url : draft.socialLinks.facebook;
    const nextTt = ttInput.trim() ? parsedTt.url : draft.socialLinks.tiktok;
    const nextWebsite = websiteInput.trim()
      ? normalizeWebsiteUrl(websiteInput)
      : draft.contacts?.websiteUrl || '';
    const nextBooking = bookingInput.trim()
      ? normalizeWebsiteUrl(bookingInput)
      : draft.contacts?.bookingUrl || '';

    return {
      ...draft,
      googlePlaceId: nextPlaceId,
      socialLinks: {
        instagram: nextIg,
        facebook: nextFb,
        tiktok: nextTt,
      },
      contacts: {
        phone: parsedPhone.display || draft.contacts?.phone || '',
        whatsapp: parsedPhone.whatsappUrl || draft.contacts?.whatsapp || '',
        viber: parsedPhone.viberUrl || draft.contacts?.viber || '',
        email: draft.contacts?.email || '',
        websiteUrl: nextWebsite,
        bookingUrl: nextBooking,
        mapShareUrl: nextMapUrl,
      },
    };
  };

  const handleNextStep = () => {
    if (step === 3) {
      setDraft(syncParsedContactsToDraft());
    }
    setStep((s) => Math.min(4, s + 1));
  };

  const handleCreateWorkspace = async () => {
    setError(null);
    setCreating(true);
    try {
      const prepared = syncParsedContactsToDraft();
      const created = await api.createTenant({
        slug: prepared.id,
        config: prepared,
        industryType: prepared.industryType,
        makeActive: true,
      });
      setCreatedTenant(created);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create business workspace.');
    } finally {
      setCreating(false);
    }
  };

  const handleCopyText = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const origin =
    typeof window !== 'undefined' ? window.location.origin : 'https://loyalty.merqato.digital';
  const createdGuestUrl = createdTenant ? `${origin}/?venue=${encodeURIComponent(createdTenant.id)}` : '';
  const createdOwnerUrl = createdTenant
    ? `${origin}/?venue=${encodeURIComponent(createdTenant.id)}&mode=owner`
    : '';

  const previewCurrency: CurrencyCode = draft.currency?.defaultCurrency || 'PHP';

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-stretch sm:items-center justify-center p-0 sm:p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="New Palawan Business Onboarding Wizard"
    >
      <div className="w-full max-w-6xl bg-[var(--bg-surface)] text-[var(--text-primary)] sm:rounded-3xl border border-[var(--border-hairline)] flex flex-col max-h-full sm:max-h-[92vh] overflow-hidden shadow-2xl">
        {/* Top Header */}
        <div className="px-4 sm:px-6 py-4 border-b border-[var(--border-hairline)] flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <p className="text-xs text-[#CD7C32] font-semibold">
              Zero-API Palawan Client Onboarding
            </p>
            <h2 className="font-display text-xl sm:text-2xl font-bold truncate">
              {createdTenant ? 'Business Workspace Ready' : 'Launch a New Business Workspace'}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] shrink-0"
            aria-label="Close onboarding wizard"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Step Bar */}
        {!createdTenant && (
          <div className="px-4 sm:px-6 py-3 border-b border-[var(--border-hairline)] bg-[var(--bg-elevated)]/60 overflow-x-auto shrink-0">
            <div className="flex items-center gap-2 min-w-max">
              {STEP_LABELS.map((label, idx) => {
                const active = idx === step;
                const done = idx < step;
                return (
                  <button
                    key={label}
                    type="button"
                    onClick={() => {
                      if (step === 3) setDraft(syncParsedContactsToDraft());
                      setStep(idx);
                    }}
                    className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                      active
                        ? 'text-[#F7F2EA]'
                        : done
                        ? 'bg-[var(--bg-surface)] border border-emerald-500/40 text-emerald-500'
                        : 'border border-[var(--border-hairline)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                    }`}
                    style={active ? { backgroundColor: draft.primaryColor } : undefined}
                  >
                    {done && <Check className="w-3.5 h-3.5" />}
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6">
          {createdTenant ? (
            /* Launch Kit Summary */
            <div className="max-w-3xl mx-auto space-y-6 py-2">
              <div className="rounded-2xl border border-emerald-500/35 bg-emerald-500/10 p-5 sm:p-6 flex items-start gap-4">
                <CheckCircle2 className="w-7 h-7 text-emerald-500 shrink-0 mt-0.5" />
                <div className="min-w-0 space-y-1">
                  <h3 className="font-display text-2xl font-bold text-[var(--text-primary)]">
                    {createdTenant.name} is Live
                  </h3>
                  <p className="text-sm text-[var(--text-secondary)]">
                    Isolated workspace created at{' '}
                    <span className="font-mono-code font-semibold text-[var(--text-primary)]">
                      ?venue={createdTenant.id}
                    </span>{' '}
                    with {createdTenant.menuItems.length} offerings,{' '}
                    {createdTenant.rewardsCatalog.length} rewards, and{' '}
                    {createdTenant.paymentRails.filter((r) => r.enabled).length} active payment rails.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-5 space-y-3 min-w-0">
                  <p className="text-xs font-semibold text-[var(--text-muted)]">
                    Guest VIP Pass & Menu URL
                  </p>
                  <p className="font-mono-code text-xs break-all text-[var(--text-primary)]">
                    {createdGuestUrl}
                  </p>
                  <button
                    type="button"
                    onClick={() => handleCopyText('guest', createdGuestUrl)}
                    className="min-h-[42px] px-4 rounded-xl text-xs font-semibold text-[#F7F2EA] inline-flex items-center gap-2"
                    style={{ backgroundColor: createdTenant.primaryColor }}
                  >
                    {copiedKey === 'guest' ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                    {copiedKey === 'guest' ? 'Copied Guest URL' : 'Copy Guest URL'}
                  </button>
                </div>

                <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-5 space-y-3 min-w-0">
                  <p className="text-xs font-semibold text-[var(--text-muted)]">
                    Client Owner & Display URL
                  </p>
                  <p className="font-mono-code text-xs break-all text-[var(--text-primary)]">
                    {createdOwnerUrl}
                  </p>
                  <button
                    type="button"
                    onClick={() => handleCopyText('owner', createdOwnerUrl)}
                    className="min-h-[42px] px-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-semibold inline-flex items-center gap-2"
                  >
                    {copiedKey === 'owner' ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
                    {copiedKey === 'owner' ? 'Copied Owner URL' : 'Copy Owner URL'}
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => onTenantCreated(createdTenant, true)}
                  className="min-h-[46px] px-5 py-2.5 rounded-xl text-sm font-semibold text-[#F7F2EA] inline-flex items-center gap-2"
                  style={{ backgroundColor: createdTenant.primaryColor }}
                >
                  <QrCode className="w-4 h-4" />
                  Switch to Workspace & Open {createdTenant.stationLabel || 'Table'} QR
                </button>

                <button
                  type="button"
                  onClick={() => onTenantCreated(createdTenant, false)}
                  className="min-h-[46px] px-5 py-2.5 rounded-xl border border-[var(--border-hairline)] text-sm font-semibold inline-flex items-center gap-2"
                >
                  Preview Guest VIP Portal
                </button>

                <a
                  href={`/api/export?venue=${encodeURIComponent(createdTenant.id)}`}
                  download={`${createdTenant.id}-backup.json`}
                  className="min-h-[46px] px-4 py-2.5 rounded-xl border border-[var(--border-hairline)] text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <Download className="w-4 h-4" />
                  Download Client JSON
                </a>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Left 7 Cols: Active Step Form */}
              <div className="lg:col-span-7 space-y-5 min-w-0">
                {/* STEP 1: Industry & Identity */}
                {step === 0 && (
                  <div className="space-y-5">
                    <div>
                      <h3 className="font-display text-xl font-bold">
                        1. Choose Palawan Business Type
                      </h3>
                      <p className="text-xs text-[var(--text-secondary)]">
                        Selecting a preset auto-loads tailored services/menu items, loyalty perks, station labels, and QR Ph payment rails.
                      </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {INDUSTRY_PRESETS.map((preset) => {
                        const selected = draft.industryType === preset.id;
                        return (
                          <button
                            key={preset.id}
                            type="button"
                            onClick={() => handleSelectIndustry(preset.id)}
                            className={`p-3.5 rounded-2xl border text-left transition-colors ${
                              selected
                                ? 'bg-[var(--bg-elevated)]'
                                : 'border-[var(--border-hairline)] hover:bg-[var(--bg-elevated)]/60'
                            }`}
                            style={selected ? { borderColor: draft.primaryColor } : undefined}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span
                                className="inline-flex items-center gap-2 text-xs font-semibold"
                                style={selected ? { color: draft.primaryColor } : undefined}
                              >
                                {INDUSTRY_ICONS[preset.id]}
                                {preset.label}
                              </span>
                              <span className="text-[11px] text-[var(--text-muted)]">
                                {preset.menuItems.length} items
                              </span>
                            </div>
                            <p className="mt-1.5 text-[11px] text-[var(--text-secondary)] leading-relaxed">
                              {preset.description}
                            </p>
                          </button>
                        );
                      })}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-[var(--border-hairline)]">
                      <div>
                        <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                          Business Name
                        </label>
                        <input
                          type="text"
                          value={draft.name}
                          onChange={(e) => handleBusinessNameChange(e.target.value)}
                          placeholder="e.g. Nacpan Sunset Villas"
                          className="w-full min-h-[42px] px-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-sm"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                          Workspace Slug (?venue=...)
                        </label>
                        <input
                          type="text"
                          value={draft.id}
                          onChange={(e) => {
                            setSlugTouched(true);
                            setDraft({ ...draft, id: slugifyVenueName(e.target.value) });
                          }}
                          placeholder="nacpan-sunset-villas"
                          className="w-full min-h-[42px] px-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] font-mono-code text-xs"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                          Palawan Area / Location
                        </label>
                        <input
                          type="text"
                          value={draft.location}
                          onChange={(e) => setDraft({ ...draft, location: e.target.value })}
                          placeholder="El Nido / Coron / Port Barton / PPS"
                          className="w-full min-h-[42px] px-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-sm"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                          Monogram (Fallback Mark)
                        </label>
                        <input
                          type="text"
                          maxLength={4}
                          value={draft.shortMark}
                          onChange={(e) => setDraft({ ...draft, shortMark: e.target.value.toUpperCase() })}
                          className="w-full min-h-[42px] px-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-sm"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-3">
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
                          Guest Scan Headline
                        </label>
                        <input
                          type="text"
                          value={draft.ctaHeadline}
                          onChange={(e) => setDraft({ ...draft, ctaHeadline: e.target.value })}
                          className="w-full min-h-[42px] px-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-sm"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {/* STEP 2: Logo, Colors, Fonts & Multi-Photo Gallery */}
                {step === 1 && (
                  <div className="space-y-5">
                    <div>
                      <h3 className="font-display text-xl font-bold">
                        2. Logo, Color Palette & Photos
                      </h3>
                      <p className="text-xs text-[var(--text-secondary)]">
                        Upload the client logo (with optional one-click white background removal), choose brand colors, and add venue photos.
                      </p>
                    </div>

                    <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[var(--text-secondary)]">
                          Client Venue Logo (Transparent PNG Recommended)
                        </span>
                        <div className="flex flex-wrap items-center gap-2">
                          <label className="min-h-[38px] px-3 py-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5">
                            <Upload className="w-3.5 h-3.5" />
                            Upload Logo
                            <input
                              type="file"
                              accept="image/*"
                              onChange={handleLogoUpload}
                              className="sr-only"
                            />
                          </label>
                          {draft.logoUrl && (
                            <>
                              <button
                                type="button"
                                onClick={handleRemoveLogoWhiteBg}
                                className="min-h-[38px] px-3 py-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-semibold text-[#CD7C32]"
                              >
                                Make White Transparent
                              </button>
                              <button
                                type="button"
                                onClick={() => setDraft({ ...draft, logoUrl: '' })}
                                className="text-xs text-red-500 hover:underline px-2"
                              >
                                Use Default
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                      <p className="text-[11px] text-[var(--text-muted)]">
                        {draft.logoUrl
                          ? 'Custom client logo loaded — preview shows exact transparent fit across dark and light cards.'
                          : 'Currently displaying the transparent Palawan Collective emblem until a custom client logo is uploaded.'}
                      </p>
                    </div>

                    <div className="space-y-2">
                      <label className="block text-xs font-semibold text-[var(--text-secondary)]">
                        Color Presets & Hex Overrides
                      </label>
                      <div className="flex flex-wrap gap-2">
                        {COLOR_PRESETS.map((cp) => (
                          <button
                            key={cp.label}
                            type="button"
                            onClick={() =>
                              setDraft({ ...draft, primaryColor: cp.primary, accentColor: cp.accent })
                            }
                            className="min-h-[38px] px-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-xs font-semibold inline-flex items-center gap-2"
                          >
                            <span className="w-3 h-3 rounded-full" style={{ backgroundColor: cp.primary }} />
                            <span className="w-3 h-3 rounded-full" style={{ backgroundColor: cp.accent }} />
                            <span>{cp.label}</span>
                          </button>
                        ))}
                      </div>
                      <div className="grid grid-cols-2 gap-3 pt-1">
                        <div className="flex items-center gap-2">
                          <input
                            type="color"
                            value={draft.primaryColor}
                            onChange={(e) => setDraft({ ...draft, primaryColor: e.target.value })}
                            className="h-10 w-12 rounded-lg border border-[var(--border-hairline)] bg-transparent cursor-pointer shrink-0"
                          />
                          <input
                            type="text"
                            value={draft.primaryColor}
                            onChange={(e) => setDraft({ ...draft, primaryColor: e.target.value })}
                            className="flex-1 min-w-0 min-h-[40px] px-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] font-mono-code text-xs"
                          />
                        </div>
                        <div className="flex items-center gap-2">
                          <input
                            type="color"
                            value={draft.accentColor}
                            onChange={(e) => setDraft({ ...draft, accentColor: e.target.value })}
                            className="h-10 w-12 rounded-lg border border-[var(--border-hairline)] bg-transparent cursor-pointer shrink-0"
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

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                          Typography Pairing
                        </label>
                        <select
                          value={draft.layout.fontPreset}
                          onChange={(e) =>
                            setDraft({
                              ...draft,
                              layout: { ...draft.layout, fontPreset: e.target.value as FontPreset },
                            })
                          }
                          className="w-full min-h-[42px] px-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-xs"
                        >
                          {FONT_PRESETS.map((fp) => (
                            <option key={fp.id} value={fp.id}>
                              {fp.sample} ({fp.label})
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                          Card Corner Style
                        </label>
                        <select
                          value={draft.layout.cardRadius}
                          onChange={(e) =>
                            setDraft({
                              ...draft,
                              layout: {
                                ...draft.layout,
                                cardRadius: e.target.value as CardRadiusStyle,
                              },
                            })
                          }
                          className="w-full min-h-[42px] px-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-xs"
                        >
                          <option value="sharp">Sharp (8px)</option>
                          <option value="editorial">Editorial (16px)</option>
                          <option value="rounded">Soft Rounded (24px)</option>
                        </select>
                      </div>
                    </div>

                    <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[var(--text-secondary)]">
                          Multi-Photo Venue Gallery ({draft.galleryImages.length} photos)
                        </span>
                        <label
                          className="min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-semibold text-[#F7F2EA] cursor-pointer inline-flex items-center gap-1.5"
                          style={{ backgroundColor: draft.primaryColor }}
                        >
                          <ImagePlus className="w-3.5 h-3.5" />
                          Add Multiple Photos
                          <input
                            type="file"
                            accept="image/*"
                            multiple
                            onChange={handleGalleryUpload}
                            className="sr-only"
                          />
                        </label>
                      </div>

                      {draft.galleryImages.length > 0 && (
                        <div className="grid grid-cols-3 gap-2">
                          {draft.galleryImages.map((img, i) => (
                            <div
                              key={i}
                              className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] overflow-hidden"
                            >
                              <img src={img} alt={`Photo ${i + 1}`} className="w-full h-16 object-cover" />
                              <div className="p-1.5 flex items-center justify-between text-[10px]">
                                <button
                                  type="button"
                                  onClick={() => setDraft({ ...draft, heroImageUrl: img })}
                                  className={
                                    draft.heroImageUrl === img
                                      ? 'text-emerald-500 font-semibold'
                                      : 'text-[var(--text-muted)] hover:underline'
                                  }
                                >
                                  {draft.heroImageUrl === img ? 'Hero' : 'Set Hero'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setDraft({
                                      ...draft,
                                      galleryImages: draft.galleryImages.filter((_, idx) => idx !== i),
                                      heroImageUrl: draft.heroImageUrl === img ? '' : draft.heroImageUrl,
                                    })
                                  }
                                  className="text-red-500"
                                >
                                  Remove
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* STEP 3: Menu / Packages & Loyalty Perks */}
                {step === 2 && (
                  <div className="space-y-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <h3 className="font-display text-xl font-bold">
                          3. Offerings, Station Label & Perks
                        </h3>
                        <p className="text-xs text-[var(--text-secondary)]">
                          Customize your catalog title, add or quick-paste services/dishes, and adjust loyalty rewards.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setPasteOpen((v) => !v)}
                        className="min-h-[38px] px-3 py-1.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-xs font-semibold inline-flex items-center gap-1.5"
                      >
                        <ClipboardList className="w-3.5 h-3.5 text-[#CD7C32]" />
                        {pasteOpen ? 'Close Quick Paste' : 'Quick Paste Services / Menu'}
                      </button>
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
                          placeholder="e.g. Island Hopping Tours & Upgrades"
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
                          placeholder="e.g. Boat / Dock or Villa / Room"
                          className="w-full min-h-[40px] px-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-xs"
                        />
                      </div>
                    </div>

                    {pasteOpen && (
                      <div className="rounded-2xl border border-[#CD7C32]/40 bg-[var(--bg-elevated)] p-4 space-y-3">
                        <p className="text-xs font-semibold text-[var(--text-primary)]">
                          Paste one item per line: <code className="font-mono-code">Name | Category | Price PHP | Description</code>
                        </p>
                        <textarea
                          rows={4}
                          value={pasteText}
                          onChange={(e) => setPasteText(e.target.value)}
                          placeholder={
                            'Coron Ultimate Tour | Joiner Tours | 1750 | Kayangan Lake, Twin Lagoon & Reef Lunch\nPrivate Speedboat | Charters | 18500 | Full-day captain & snorkel gear for up to 8 pax'
                          }
                          className="w-full p-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-mono-code"
                        />
                        <button
                          type="button"
                          onClick={handleImportQuickPaste}
                          className="min-h-[38px] px-4 rounded-xl text-xs font-semibold text-[#F7F2EA]"
                          style={{ backgroundColor: draft.primaryColor }}
                        >
                          Parse & Add Lines to Catalog
                        </button>
                      </div>
                    )}

                    {/* Inline quick add item */}
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                      <input
                        type="text"
                        value={newItemName}
                        onChange={(e) => setNewItemName(e.target.value)}
                        placeholder="Add service, tour, or dish name..."
                        className="sm:col-span-5 min-h-[40px] px-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-xs"
                      />
                      <input
                        type="text"
                        value={newItemCategory}
                        onChange={(e) => setNewItemCategory(e.target.value)}
                        placeholder="Category"
                        className="sm:col-span-3 min-h-[40px] px-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-xs"
                      />
                      <input
                        type="number"
                        value={newItemPrice}
                        onChange={(e) => setNewItemPrice(e.target.value)}
                        placeholder="PHP"
                        className="sm:col-span-2 min-h-[40px] px-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] font-mono-code text-xs"
                      />
                      <button
                        type="button"
                        onClick={handleAddInlineCatalogItem}
                        className="sm:col-span-2 min-h-[40px] px-3 rounded-xl text-xs font-semibold text-[#F7F2EA] inline-flex items-center justify-center gap-1"
                        style={{ backgroundColor: draft.primaryColor }}
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Add
                      </button>
                    </div>

                    {/* Editable Catalog List */}
                    <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                      {draft.menuItems.map((item, idx) => (
                        <div
                          key={item.id}
                          className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-3 flex flex-wrap sm:flex-nowrap items-center gap-2.5"
                        >
                          <input
                            type="text"
                            value={item.name}
                            onChange={(e) => {
                              const next = [...draft.menuItems];
                              next[idx] = { ...item, name: e.target.value };
                              setDraft({ ...draft, menuItems: next });
                            }}
                            className="flex-1 min-w-[140px] min-h-[36px] px-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-semibold"
                          />
                          <input
                            type="number"
                            value={item.pricePhp}
                            onChange={(e) => {
                              const pricePhp = Number(e.target.value) || 0;
                              const next = [...draft.menuItems];
                              next[idx] = {
                                ...item,
                                pricePhp,
                                pointsEarned: Math.max(5, Math.round(pricePhp / 10)),
                              };
                              setDraft({ ...draft, menuItems: next });
                            }}
                            className="w-24 min-h-[36px] px-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] font-mono-code text-xs"
                          />
                          <label className="min-h-[36px] px-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-[11px] font-semibold cursor-pointer inline-flex items-center shrink-0">
                            {item.imageUrl ? 'Photo ✓' : 'Photo'}
                            <input
                              type="file"
                              accept="image/*"
                              onChange={async (e) => {
                                const f = e.target.files?.[0];
                                if (!f) return;
                                const url = await readAndOptimizeImageFile(f, 720, 0.84);
                                const next = [...draft.menuItems];
                                next[idx] = { ...item, imageUrl: url };
                                setDraft({ ...draft, menuItems: next });
                              }}
                              className="sr-only"
                            />
                          </label>
                          <button
                            type="button"
                            onClick={() =>
                              setDraft({
                                ...draft,
                                menuItems: draft.menuItems.filter((m) => m.id !== item.id),
                              })
                            }
                            className="min-h-[36px] min-w-[36px] rounded-lg flex items-center justify-center text-[var(--text-muted)] hover:text-red-500"
                            aria-label={`Remove ${item.name}`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      ))}
                    </div>

                    {/* Rewards preview/quick edit */}
                    <div className="pt-2 border-t border-[var(--border-hairline)] space-y-2">
                      <p className="text-xs font-semibold text-[var(--text-secondary)]">
                        Included VIP Rewards ({draft.rewardsCatalog.length})
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {draft.rewardsCatalog.map((rew, idx) => (
                          <div
                            key={rew.id}
                            className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-2.5 flex items-center gap-2"
                          >
                            <input
                              type="text"
                              value={rew.title}
                              onChange={(e) => {
                                const next = [...draft.rewardsCatalog];
                                next[idx] = { ...rew, title: e.target.value };
                                setDraft({ ...draft, rewardsCatalog: next });
                              }}
                              className="flex-1 min-w-0 min-h-[34px] px-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs"
                            />
                            <input
                              type="number"
                              value={rew.pointsCost}
                              onChange={(e) => {
                                const next = [...draft.rewardsCatalog];
                                next[idx] = { ...rew, pointsCost: Number(e.target.value) || 0 };
                                setDraft({ ...draft, rewardsCatalog: next });
                              }}
                              className="w-16 min-h-[34px] px-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] font-mono-code text-xs"
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {/* STEP 4: Smart Zero-API URLs, Maps & Contacts */}
                {step === 3 && (
                  <div className="space-y-4">
                    <div>
                      <h3 className="font-display text-xl font-bold">
                        4. Smart Paste: Maps, Socials & Direct Contacts
                      </h3>
                      <p className="text-xs text-[var(--text-secondary)]">
                        Paste any share URL, Place ID, @handle, or Philippine phone number (`09...` or `+63...`). No Google or Meta API keys needed.
                      </p>
                    </div>

                    {/* Google Maps / Review Smart Paste */}
                    <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-4 space-y-2">
                      <label className="block text-xs font-semibold text-[var(--text-secondary)]">
                        Google Maps Share Link or Place ID
                      </label>
                      <input
                        type="text"
                        value={mapsInput}
                        onChange={(e) => setMapsInput(e.target.value)}
                        placeholder="Paste Google Maps link, ChIJ... ID, or venue search name"
                        className="w-full min-h-[42px] px-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs"
                      />
                      <p className="text-[11px] text-emerald-500 flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">{parsedMaps.extractedLabel}</span>
                      </p>
                    </div>

                    {/* Social Handles / Links */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-3 space-y-1.5">
                        <label className="block text-xs font-semibold text-[var(--text-secondary)]">
                          Instagram URL or @handle
                        </label>
                        <input
                          type="text"
                          value={igInput}
                          onChange={(e) => setIgInput(e.target.value)}
                          placeholder="@coronlagoons or link"
                          className="w-full min-h-[38px] px-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs"
                        />
                        {parsedIg.handle && (
                          <p className="text-[11px] font-mono-code text-[#CD7C32] truncate">
                            Detected: {parsedIg.handle}
                          </p>
                        )}
                      </div>

                      <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-3 space-y-1.5">
                        <label className="block text-xs font-semibold text-[var(--text-secondary)]">
                          Facebook Page URL
                        </label>
                        <input
                          type="text"
                          value={fbInput}
                          onChange={(e) => setFbInput(e.target.value)}
                          placeholder="fb.com/coronlagoons"
                          className="w-full min-h-[38px] px-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs"
                        />
                        {parsedFb.handle && (
                          <p className="text-[11px] font-mono-code text-[#CD7C32] truncate">
                            Detected: {parsedFb.handle}
                          </p>
                        )}
                      </div>

                      <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-3 space-y-1.5">
                        <label className="block text-xs font-semibold text-[var(--text-secondary)]">
                          TikTok URL or @handle
                        </label>
                        <input
                          type="text"
                          value={ttInput}
                          onChange={(e) => setTtInput(e.target.value)}
                          placeholder="@coronlagoons"
                          className="w-full min-h-[38px] px-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs"
                        />
                        {parsedTt.handle && (
                          <p className="text-[11px] font-mono-code text-[#CD7C32] truncate">
                            Detected: {parsedTt.handle}
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Direct Phone -> Auto WhatsApp & Viber */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-4 space-y-2">
                        <label className="block text-xs font-semibold text-[var(--text-secondary)]">
                          Phone / WhatsApp / Viber (09xx or +639xx)
                        </label>
                        <input
                          type="text"
                          value={phoneInput}
                          onChange={(e) => setPhoneInput(e.target.value)}
                          placeholder="0917 842 3910 or +63 917 842 3910"
                          className="w-full min-h-[40px] px-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] font-mono-code text-xs"
                        />
                        {parsedPhone.digits && (
                          <p className="text-[11px] text-emerald-500">
                            Auto-built: Call + WhatsApp (+{parsedPhone.digits}) + Viber
                          </p>
                        )}
                      </div>

                      <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-4 space-y-2">
                        <label className="block text-xs font-semibold text-[var(--text-secondary)]">
                          Business Email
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
                          placeholder="bookings@palawanbusiness.ph"
                          className="w-full min-h-[40px] px-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                          Website URL (Optional)
                        </label>
                        <input
                          type="text"
                          value={websiteInput}
                          onChange={(e) => setWebsiteInput(e.target.value)}
                          placeholder="coronlagoons.ph"
                          className="w-full min-h-[40px] px-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1">
                          Booking / Reservation URL (Optional)
                        </label>
                        <input
                          type="text"
                          value={bookingInput}
                          onChange={(e) => setBookingInput(e.target.value)}
                          placeholder="calendly.com/... or direct booking form"
                          className="w-full min-h-[40px] px-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-xs"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {/* STEP 5: Payment QRs & Currencies */}
                {step === 4 && (
                  <div className="space-y-5">
                    <div>
                      <h3 className="font-display text-xl font-bold">
                        5. Payment QRs, Currencies & Launch
                      </h3>
                      <p className="text-xs text-[var(--text-secondary)]">
                        Upload the business&apos;s QR Ph, Moreta Pay, GCash, or Maya QR screenshots, confirm currencies, and launch the isolated workspace.
                      </p>
                    </div>

                    <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
                      {draft.paymentRails.map((rail) => (
                        <div
                          key={rail.id}
                          className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-3.5 space-y-2.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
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
                                className="accent-[#B60212]"
                              />
                              <span>{rail.label}</span>
                            </label>
                            <span className="font-mono-code text-[11px] text-[var(--text-muted)]">
                              {rail.type}
                            </span>
                          </div>

                          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
                            <input
                              type="text"
                              value={rail.type === 'external_link' ? rail.externalUrl || '' : rail.accountNumber || ''}
                              onChange={(e) =>
                                setDraft({
                                  ...draft,
                                  paymentRails: draft.paymentRails.map((r) =>
                                    r.id === rail.id
                                      ? rail.type === 'external_link'
                                        ? { ...r, externalUrl: e.target.value }
                                        : { ...r, accountNumber: e.target.value }
                                      : r
                                  ),
                                })
                              }
                              placeholder={rail.type === 'external_link' ? 'https://...' : '0917... or QR Ph ID'}
                              className="flex-1 min-w-[140px] min-h-[36px] px-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] font-mono-code text-xs"
                            />
                            {rail.qrImageUrl && (
                              <img
                                src={rail.qrImageUrl}
                                alt={`${rail.label} QR`}
                                className="w-9 h-9 rounded-lg bg-white object-contain border border-[var(--border-hairline)] shrink-0"
                              />
                            )}
                            <label className="min-h-[36px] px-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5 shrink-0">
                              <Upload className="w-3.5 h-3.5" />
                              {rail.qrImageUrl ? 'Replace QR' : 'Upload QR'}
                              <input
                                type="file"
                                accept="image/*"
                                onChange={async (e) => {
                                  const f = e.target.files?.[0];
                                  if (!f) return;
                                  const url = await readAndOptimizeImageFile(f, 720, 0.92);
                                  setDraft((prev) => ({
                                    ...prev,
                                    paymentRails: prev.paymentRails.map((r) =>
                                      r.id === rail.id ? { ...r, qrImageUrl: url } : r
                                    ),
                                  }));
                                }}
                                className="sr-only"
                              />
                            </label>
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-3.5 space-y-2">
                      <p className="text-xs font-semibold text-[var(--text-secondary)]">
                        Active Display Currencies (PHP Default)
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {ALL_CURRENCY_CODES.map((code) => {
                          const active = draft.currency.enabledCurrencies.includes(code);
                          return (
                            <button
                              key={code}
                              type="button"
                              disabled={code === 'PHP'}
                              onClick={() => {
                                const current = draft.currency.enabledCurrencies;
                                const next = active
                                  ? current.filter((c) => c !== code)
                                  : [...current, code];
                                setDraft({
                                  ...draft,
                                  currency: { ...draft.currency, enabledCurrencies: next },
                                });
                              }}
                              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
                                active
                                  ? 'text-[#F7F2EA]'
                                  : 'border border-[var(--border-hairline)] text-[var(--text-muted)]'
                              }`}
                              style={active ? { backgroundColor: draft.primaryColor } : undefined}
                            >
                              {code} ({CURRENCIES[code].symbol})
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {error && (
                      <div
                        role="alert"
                        className="rounded-xl border border-red-500/35 bg-red-500/10 px-4 py-3 text-xs text-red-500"
                      >
                        {error}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Right 5 Cols: Live Interactive Guest Portal Preview */}
              <div className="lg:col-span-5 lg:sticky lg:top-0 min-w-0">
                <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-4 sm:p-5 space-y-4">
                  <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
                    <span>Live Guest Preview</span>
                    <span className="font-mono-code truncate">?venue={draft.id}</span>
                  </div>

                  {/* Mini Branded Card */}
                  <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 space-y-3">
                    <div className="flex items-center gap-3 min-w-0">
                      {draft.logoUrl ? (
                        <img
                          src={draft.logoUrl}
                          alt={draft.name}
                          className="h-10 w-auto max-w-[96px] object-contain shrink-0"
                        />
                      ) : (
                        <BrandLogo className="h-9 w-auto max-w-[88px] shrink-0" />
                      )}
                      <div className="min-w-0">
                        <p className="text-[11px] text-[var(--text-muted)] truncate">
                          {draft.layout.tablePresets[0] || 'Counter'} · {draft.location}
                        </p>
                        <p className="font-display text-lg font-bold text-[var(--text-primary)] truncate">
                          {draft.name || 'Palawan Business'}
                        </p>
                      </div>
                    </div>

                    {draft.heroImageUrl && (
                      <img
                        src={draft.heroImageUrl}
                        alt="Hero preview"
                        className="w-full h-28 object-cover rounded-xl border border-[var(--border-hairline)]"
                      />
                    )}

                    <p className="font-display text-xl font-bold leading-tight text-[var(--text-primary)]">
                      {draft.ctaHeadline}
                    </p>
                    <p className="text-xs text-[var(--text-secondary)]">{draft.tagline}</p>

                    <div
                      className="rounded-xl px-3.5 py-2.5 text-xs font-semibold text-[#F7F2EA] flex items-center justify-between"
                      style={{ backgroundColor: draft.primaryColor }}
                    >
                      <span>{draft.catalogHeading || 'Featured Catalog'}</span>
                      <span className="font-mono-code">{draft.menuItems.length} items</span>
                    </div>

                    {draft.menuItems[0] && (
                      <div className="pt-2 border-t border-[var(--border-hairline)] flex items-center justify-between gap-2 text-xs">
                        <span className="truncate font-semibold">{draft.menuItems[0].name}</span>
                        <span className="font-mono-code tabular-nums shrink-0 text-[#CD7C32]">
                          {formatPricePair(draft.menuItems[0].pricePhp, previewCurrency, draft.currency.ratesInPhp).primary}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Live Contact Strip Preview */}
                  {(phoneInput || mapsInput || websiteInput || bookingInput || draft.contacts?.email) && (
                    <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3 flex flex-wrap gap-2 text-[11px]">
                      {parsedPhone.digits && (
                        <>
                          <span className="inline-flex items-center gap-1 text-[var(--text-secondary)]">
                            <Phone className="w-3 h-3 text-[#CD7C32]" />
                            Call
                          </span>
                          <span className="inline-flex items-center gap-1 text-[var(--text-secondary)]">
                            <MessageCircle className="w-3 h-3 text-emerald-500" />
                            WhatsApp / Viber
                          </span>
                        </>
                      )}
                      {mapsInput && (
                        <span className="inline-flex items-center gap-1 text-[var(--text-secondary)]">
                          <MapPin className="w-3 h-3 text-[#CD7C32]" />
                          Maps Ready
                        </span>
                      )}
                      {(websiteInput || bookingInput) && (
                        <span className="inline-flex items-center gap-1 text-[var(--text-secondary)]">
                          <Globe className="w-3 h-3 text-[#CD7C32]" />
                          Direct Link
                        </span>
                      )}
                      {draft.contacts?.email && (
                        <span className="inline-flex items-center gap-1 text-[var(--text-secondary)]">
                          <Link2 className="w-3 h-3" />
                          {draft.contacts.email}
                        </span>
                      )}
                    </div>
                  )}

                  <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)] pt-1">
                    <span>Zero-API Cloudflare KV Ready</span>
                    <span className="inline-flex items-center gap-1">
                      <ExternalLink className="w-3 h-3" />
                      Isolated Tenant
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer Controls */}
        {!createdTenant && (
          <div className="px-4 sm:px-6 py-4 border-t border-[var(--border-hairline)] bg-[var(--bg-surface)] flex items-center justify-between gap-3 shrink-0">
            <button
              type="button"
              onClick={() => (step === 0 ? onClose() : setStep((s) => s - 1))}
              className="min-h-[44px] px-4 py-2 rounded-xl border border-[var(--border-hairline)] text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <ArrowLeft className="w-4 h-4" />
              {step === 0 ? 'Cancel' : 'Back'}
            </button>

            <div className="flex items-center gap-2">
              {step < 4 ? (
                <button
                  type="button"
                  onClick={handleNextStep}
                  className="min-h-[44px] px-5 py-2 rounded-xl text-xs font-semibold text-[#F7F2EA] inline-flex items-center gap-1.5"
                  style={{ backgroundColor: draft.primaryColor }}
                >
                  <span>Continue</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              ) : (
                <button
                  type="button"
                  disabled={creating || !draft.name.trim()}
                  onClick={handleCreateWorkspace}
                  className="min-h-[44px] px-5 py-2 rounded-xl text-xs font-semibold text-[#F7F2EA] inline-flex items-center gap-2 disabled:opacity-60"
                  style={{ backgroundColor: draft.primaryColor }}
                >
                  <Rocket className="w-4 h-4" />
                  {creating ? 'Creating Workspace...' : 'Create & Launch Business Workspace'}
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
