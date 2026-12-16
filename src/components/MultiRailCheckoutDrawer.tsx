import React, { useEffect, useMemo, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  Check,
  Copy,
  ExternalLink,
  Globe,
  Maximize2,
  Upload,
  X,
} from 'lucide-react';
import {
  CURRENCIES,
  formatCurrency,
  formatPricePair,
  type CurrencyCode,
} from '../shared/currency.ts';
import type { BusinessConfig, MemberPass, Order, PaymentRail } from '../shared/types.ts';
import { readAndOptimizeImageFile } from '../lib/imageUtils.ts';

interface MultiRailCheckoutDrawerProps {
  open: boolean;
  onClose: () => void;
  config: BusinessConfig;
  member: MemberPass;
  tableLabel: string;
  currencyCode: CurrencyCode;
  onCurrencyChange: (code: CurrencyCode) => void;
  cart: Record<string, number>;
  onSubmitOrder: (payload: {
    tableNumber: string;
    items: Array<{ menuItemId: string; quantity: number }>;
    paymentRailId: string;
    paymentReference: string;
    currencyViewed?: CurrencyCode;
    receiptImage?: string;
    notes?: string;
  }) => Promise<Order>;
  onOrderSuccess: (order: Order) => void;
}

export const MultiRailCheckoutDrawer: React.FC<MultiRailCheckoutDrawerProps> = ({
  open,
  onClose,
  config,
  member,
  tableLabel,
  currencyCode,
  onCurrencyChange,
  cart,
  onSubmitOrder,
  onOrderSuccess,
}) => {
  const enabledRails = useMemo(
    () => config.paymentRails.filter((r) => r.enabled),
    [config.paymentRails]
  );

  const [selectedRailId, setSelectedRailId] = useState<string>(enabledRails[0]?.id || '');
  const [tableNumber, setTableNumber] = useState(tableLabel);
  const [paymentReference, setPaymentReference] = useState('');
  const [receiptImage, setReceiptImage] = useState<string>('');
  const [notes, setNotes] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [zoomQrRailId, setZoomQrRailId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setTableNumber(tableLabel);
  }, [tableLabel]);

  const activeRail: PaymentRail | null =
    enabledRails.find((r) => r.id === selectedRailId) || enabledRails[0] || null;

  const qrPhFallbackImage = useMemo(() => {
    const qrph = config.paymentRails.find((r) => r.id === 'rail-qrph' || r.type === 'qr_static');
    return qrph?.qrImageUrl || '';
  }, [config.paymentRails]);

  const cartItems = useMemo(() => {
    return config.menuItems
      .filter((item) => (cart[item.id] || 0) > 0)
      .map((item) => ({
        item,
        quantity: cart[item.id],
      }));
  }, [config.menuItems, cart]);

  const totals = useMemo(() => {
    return cartItems.reduce(
      (acc, entry) => {
        acc.totalPhp += entry.item.pricePhp * entry.quantity;
        acc.points += entry.item.pointsEarned * entry.quantity;
        return acc;
      },
      { totalPhp: 0, points: 0 }
    );
  }, [cartItems]);

  if (!open) return null;

  const rates = config.currency?.ratesInPhp;
  const enabledCurrencies = config.currency?.enabledCurrencies || ['PHP', 'USD', 'EUR'];
  const totalFormatted = formatPricePair(totals.totalPhp, currencyCode, rates);

  const handleCopyNumber = async (id: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // Ignore clipboard restriction
    }
  };

  const handleReceiptUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const optimized = await readAndOptimizeImageFile(file, 960, 0.82);
    setReceiptImage(optimized);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeRail) return;
    setError(null);
    setSubmitting(true);
    try {
      const order = await onSubmitOrder({
        tableNumber,
        items: cartItems.map((c) => ({ menuItemId: c.item.id, quantity: c.quantity })),
        paymentRailId: activeRail.id,
        paymentReference: paymentReference.trim(),
        currencyViewed: currencyCode,
        receiptImage: receiptImage || undefined,
        notes: notes.trim() || undefined,
      });
      setPaymentReference('');
      setReceiptImage('');
      setNotes('');
      onOrderSuccess(order);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit order.');
    } finally {
      setSubmitting(false);
    }
  };

  const resolveRailQrImage = (rail: PaymentRail) => {
    if (rail.qrImageUrl) return rail.qrImageUrl;
    if (rail.type === 'moreta_pay' && qrPhFallbackImage) return qrPhFallbackImage;
    return '';
  };

  const renderRailQrBox = (rail: PaymentRail, size = 140) => {
    const uploadedQr = resolveRailQrImage(rail);
    if (uploadedQr) {
      return (
        <img
          src={uploadedQr}
          alt={`${rail.label} QR code`}
          referrerPolicy="no-referrer"
          style={{ width: size, height: size }}
          className="object-contain"
        />
      );
    }
    const qrValue =
      rail.type === 'external_link' && rail.externalUrl
        ? rail.externalUrl
        : `${rail.label.toUpperCase()}|${rail.accountName}|${rail.accountNumber || config.id}|PHP:${totals.totalPhp}`;
    return (
      <QRCodeSVG
        value={qrValue}
        size={size}
        level="M"
        bgColor="#FFFFFF"
        fgColor="#151719"
      />
    );
  };

  const zoomedRail = enabledRails.find((r) => r.id === zoomQrRailId);
  const touristCurrency: CurrencyCode = currencyCode === 'PHP' ? 'USD' : currencyCode;
  const moretaFeePct = activeRail?.moretaFeePercent ?? 1.5;
  const moretaEstimatedPhp = Math.round(totals.totalPhp * (1 + moretaFeePct / 100));

  return (
    <>
      <div
        className="fixed inset-0 z-40 bg-black/70 backdrop-blur-sm flex justify-end"
        role="dialog"
        aria-modal="true"
        aria-label="Multi-Rail Checkout"
      >
        <div className="w-full max-w-xl bg-[var(--bg-surface)] text-[var(--text-primary)] h-full overflow-y-auto overflow-x-hidden border-l border-[var(--border-hairline)] flex flex-col">
          {/* Header */}
          <div className="sticky top-0 z-10 bg-[var(--bg-surface)] px-4 sm:px-6 py-4 border-b border-[var(--border-hairline)] flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs text-[var(--text-muted)] truncate">
                Pass {member.tokenId} · {member.fullName}
              </p>
              <h2 className="font-display text-xl sm:text-2xl font-bold truncate">Multi-Rail Checkout</h2>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <select
                aria-label="Checkout display currency"
                value={currencyCode}
                onChange={(e) => onCurrencyChange(e.target.value as CurrencyCode)}
                className="min-h-[38px] px-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-xs font-semibold"
              >
                {enabledCurrencies.map((code) => (
                  <option key={code} value={code}>
                    {code} ({CURRENCIES[code]?.symbol})
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]"
                aria-label="Close checkout drawer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="p-4 sm:p-6 space-y-6 flex-1 min-w-0">
            {/* Order Summary */}
            <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-4 space-y-3">
              <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
                <span>Order Items</span>
                <span>+{totals.points} pts upon verification</span>
              </div>
              <div className="divide-y divide-[var(--border-hairline)]">
                {cartItems.map(({ item, quantity }) => {
                  const linePair = formatPricePair(item.pricePhp * quantity, currencyCode, rates);
                  return (
                    <div
                      key={item.id}
                      className="py-2 flex items-center justify-between gap-3 text-sm"
                    >
                      <span className="truncate">
                        {quantity}x {item.name}
                      </span>
                      <span className="font-mono-code tabular-nums shrink-0">
                        {linePair.primary}
                      </span>
                    </div>
                  );
                })}
              </div>
              <div className="pt-2 border-t border-[var(--border-hairline)] flex items-baseline justify-between gap-3">
                <span className="text-sm font-semibold">Total Due</span>
                <div className="text-right">
                  <span className="font-display text-2xl font-bold tabular-nums">
                    {totalFormatted.primary}
                  </span>
                  {totalFormatted.phpSecondary && (
                    <span className="ml-2 text-xs font-mono-code text-[var(--text-muted)]">
                      ({totalFormatted.phpSecondary} PHP settlement)
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Table Number */}
            <div>
              <label
                htmlFor="checkout-table"
                className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5"
              >
                {config.stationLabel || 'Table / Cabana'} Number or Name
              </label>
              <input
                id="checkout-table"
                type="text"
                required
                value={tableNumber}
                onChange={(e) => setTableNumber(e.target.value)}
                className="w-full min-h-[44px] px-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-sm"
              />
            </div>

            {/* Pluggable Payment Rails Selector */}
            <div className="space-y-3">
              <p className="text-xs font-semibold text-[var(--text-secondary)]">
                Choose Payment Method
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {enabledRails.map((rail) => {
                  const selected = activeRail?.id === rail.id;
                  return (
                    <button
                      key={rail.id}
                      type="button"
                      onClick={() => setSelectedRailId(rail.id)}
                      className={`min-h-[48px] p-3.5 rounded-xl border text-left transition-colors ${
                        selected
                          ? 'bg-[var(--bg-elevated)]'
                          : 'border-[var(--border-hairline)] hover:bg-[var(--bg-elevated)]/60'
                      }`}
                      style={selected ? { borderColor: config.primaryColor } : undefined}
                    >
                      <p className="text-xs font-semibold text-[var(--text-primary)] truncate">
                        {rail.label}
                      </p>
                      <p className="mt-0.5 text-[11px] text-[var(--text-muted)] truncate">
                        {rail.type === 'moreta_pay'
                          ? 'Foreign Tourist QR Ph Wallet'
                          : rail.type === 'qr_static'
                          ? 'Universal QR Scan'
                          : rail.type === 'number_transfer'
                          ? 'QR + Mobile Number Transfer'
                          : 'External Payment Link'}
                      </p>
                    </button>
                  );
                })}
              </div>

              {/* Active Rail Instructions & QR / Copy Card */}
              {activeRail && (
                <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-5 space-y-4">
                  <div className="space-y-1">
                    <p className="text-sm font-semibold text-[var(--text-primary)]">
                      {activeRail.label}
                    </p>
                    {activeRail.badgeNote && (
                      <p className="text-xs font-medium text-[#CD7C32]">
                        {activeRail.badgeNote}
                      </p>
                    )}
                    <p className="text-xs text-[var(--text-secondary)]">
                      {activeRail.instructions}
                    </p>
                  </div>

                  {/* Moreta Pay International Tourist Conversion & Tips Card */}
                  {activeRail.type === 'moreta_pay' && (
                    <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-3.5 sm:p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
                          <Globe className="w-3.5 h-3.5 text-[#CD7C32] shrink-0" />
                          Moreta Pay Tourist Estimator
                        </span>
                        <div className="flex flex-wrap items-center gap-1">
                          {(['USD', 'EUR', 'GBP', 'AUD', 'CAD', 'KRW', 'CNY', 'SGD'] as CurrencyCode[]).map(
                            (code) => (
                              <button
                                key={code}
                                type="button"
                                onClick={() => onCurrencyChange(code)}
                                className={`px-2 py-1 rounded text-[11px] font-semibold transition-colors ${
                                  touristCurrency === code
                                    ? 'text-[#F7F2EA]'
                                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                                }`}
                                style={
                                  touristCurrency === code
                                    ? { backgroundColor: config.primaryColor }
                                    : undefined
                                }
                              >
                                {code}
                              </button>
                            )
                          )}
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-2 sm:gap-3 pt-2 border-t border-[var(--border-hairline)] text-xs">
                        <div className="min-w-0">
                          <p className="text-[var(--text-muted)] truncate">Est. Cost</p>
                          <p className="font-display text-base sm:text-lg font-bold tabular-nums text-[var(--text-primary)] truncate">
                            {formatCurrency(moretaEstimatedPhp, touristCurrency, rates)}
                          </p>
                        </div>
                        <div className="min-w-0">
                          <p className="text-[var(--text-muted)] truncate">Rate / Fee</p>
                          <p className="font-mono-code font-semibold tabular-nums text-[var(--text-primary)]">
                            ~{moretaFeePct}%
                          </p>
                        </div>
                        <div className="min-w-0">
                          <p className="text-[var(--text-muted)] truncate">Max QR Ph</p>
                          <p className="font-mono-code font-semibold tabular-nums text-[var(--text-primary)]">
                            ₱{(activeRail.moretaMaxPhp || 50000).toLocaleString()}
                          </p>
                        </div>
                      </div>

                      <p className="text-[11px] text-[var(--text-muted)] leading-relaxed pt-1 border-t border-[var(--border-hairline)]">
                        Tip: Look for the QR Ph mark on the code below. Mobile signal can be slow on outer islands—open Moreta Pay before scanning.
                      </p>
                    </div>
                  )}

                  {/* QR Display for QR Ph, Moreta Pay, Number Transfers (when QR uploaded or fallback), and External Link */}
                  {(activeRail.type === 'qr_static' ||
                    activeRail.type === 'moreta_pay' ||
                    Boolean(resolveRailQrImage(activeRail))) && (
                    <div className="flex flex-col sm:flex-row items-center gap-4">
                      <div className="bg-white p-3 rounded-xl border border-black/10 shrink-0">
                        {renderRailQrBox(activeRail, 140)}
                      </div>
                      <div className="space-y-2.5 text-center sm:text-left">
                        <p className="text-xs text-[var(--text-secondary)]">
                          Account:{' '}
                          <strong className="text-[var(--text-primary)]">
                            {activeRail.accountName}
                          </strong>
                        </p>
                        <button
                          type="button"
                          onClick={() => setZoomQrRailId(activeRail.id)}
                          className="min-h-[42px] px-4 py-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap"
                        >
                          <Maximize2 className="w-3.5 h-3.5" />
                          Full-Screen QR Zoom
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Copy Number Transfer Block */}
                  {activeRail.type === 'number_transfer' && activeRail.accountNumber && (
                    <div className="rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-xs text-[var(--text-muted)] truncate">
                          {activeRail.accountName}
                        </p>
                        <p className="font-mono-code text-lg font-semibold text-[var(--text-primary)] tabular-nums">
                          {activeRail.accountNumber}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          handleCopyNumber(activeRail.id, activeRail.accountNumber || '')
                        }
                        className="min-h-[44px] px-4 py-2 rounded-xl text-xs font-semibold text-[#F7F2EA] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                        style={{ backgroundColor: config.primaryColor }}
                      >
                        {copiedId === activeRail.id ? (
                          <>
                            <Check className="w-3.5 h-3.5" />
                            Copied
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            Copy Number
                          </>
                        )}
                      </button>
                    </div>
                  )}

                  {activeRail.type === 'external_link' && activeRail.externalUrl && (
                    <a
                      href={activeRail.externalUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-h-[44px] max-w-full px-4 py-2.5 rounded-xl text-xs font-semibold text-[#F7F2EA] inline-flex items-center gap-2"
                      style={{ backgroundColor: config.primaryColor }}
                    >
                      <span className="truncate">Open Payment Link ({activeRail.accountName})</span>
                      <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                    </a>
                  )}
                </div>
              )}
            </div>

            {/* Payment Reference & Optional Receipt */}
            <div className="space-y-4">
              <div>
                <label
                  htmlFor="payment-ref"
                  className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5"
                >
                  Payment Reference Number
                </label>
                <input
                  id="payment-ref"
                  type="text"
                  value={paymentReference}
                  onChange={(e) => setPaymentReference(e.target.value)}
                  placeholder="e.g. 9024817552310 or Moreta / Wise Ref ID"
                  className="w-full min-h-[44px] px-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] font-mono-code text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                  Optional Receipt Screenshot
                </label>
                <label className="min-h-[44px] px-4 py-2.5 rounded-xl border border-dashed border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex items-center justify-center gap-2 cursor-pointer">
                  <Upload className="w-4 h-4" />
                  <span>{receiptImage ? 'Receipt attached (tap to replace)' : 'Upload screenshot'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleReceiptUpload}
                    className="sr-only"
                  />
                </label>
              </div>

              <div>
                <label
                  htmlFor="order-notes"
                  className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5"
                >
                  Kitchen / Allergy Notes (Optional)
                </label>
                <input
                  id="order-notes"
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Less ice, extra calamansi on the side..."
                  className="w-full min-h-[44px] px-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-sm"
                />
              </div>
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-xl border border-red-500/35 bg-red-500/10 px-4 py-3 text-xs text-red-600 dark:text-red-300"
              >
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting || cartItems.length === 0}
              className="w-full min-h-[48px] px-6 py-3 rounded-xl text-sm font-semibold text-[#F7F2EA] flex items-center justify-center gap-2 transition-transform active:scale-[0.98] disabled:opacity-60"
              style={{ backgroundColor: config.primaryColor }}
            >
              {submitting
                ? 'Submitting Order...'
                : `Submit Order (Pending Verification · +${totals.points} pts)`}
            </button>
          </form>
        </div>
      </div>

      {/* Full-Screen QR Zoom Modal */}
      {zoomedRail && (
        <div
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Full-Screen Payment QR"
        >
          <div className="w-full max-w-sm rounded-3xl bg-white text-[#151719] p-6 text-center space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#464B52]">{zoomedRail.label}</span>
              <button
                type="button"
                onClick={() => setZoomQrRailId(null)}
                className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center hover:bg-black/5"
                aria-label="Close zoomed QR"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="inline-block p-2">{renderRailQrBox(zoomedRail, 240)}</div>
            <div>
              <p className="font-display text-2xl font-bold tabular-nums">
                {totalFormatted.primary}
              </p>
              {totalFormatted.phpSecondary && (
                <p className="text-xs font-mono-code text-[#464B52]">
                  {totalFormatted.phpSecondary} PHP
                </p>
              )}
            </div>
            {zoomedRail.badgeNote && (
              <p className="text-xs text-[#464B52]">{zoomedRail.badgeNote}</p>
            )}
          </div>
        </div>
      )}
    </>
  );
};
