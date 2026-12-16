import React, { useState } from 'react';
import {
  ArrowUpRight,
  CalendarCheck,
  Check,
  ExternalLink,
  Gift,
  Globe,
  Mail,
  MapPin,
  MessageCircle,
  MessageSquarePlus,
  Phone,
  Send,
  ShoppingBag,
  Star,
  Ticket,
  UserPlus,
  X,
} from 'lucide-react';
import { formatPricePair, type CurrencyCode } from '../shared/currency.ts';
import { normalizePhoneToLinks, parseGoogleMapsUrl } from '../shared/urlParser.ts';
import type {
  BusinessConfig,
  MemberPass,
  Order,
  PointLedgerEntry,
  RedemptionRecord,
} from '../shared/types.ts';
import { VenueLogo } from './BrandMark.tsx';

interface RewardsHubProps {
  config: BusinessConfig;
  currencyCode: CurrencyCode;
  member: MemberPass;
  ledger: PointLedgerEntry[];
  redemptions: RedemptionRecord[];
  orders: Order[];
  onOpenMenu: () => void;
  onClaimAction: (
    action: 'googleReview' | 'instagram' | 'facebook' | 'tiktok',
    details?: { rating?: number; comment?: string }
  ) => Promise<void>;
  onRedeemReward: (rewardId: string) => Promise<void>;
  onSubmitSuggestion: (message: string) => Promise<void>;
}

type SocialPlatformKey = 'instagram' | 'facebook' | 'tiktok';

export const RewardsHub: React.FC<RewardsHubProps> = ({
  config,
  currencyCode,
  member,
  ledger,
  redemptions,
  orders,
  onOpenMenu,
  onClaimAction,
  onRedeemReward,
  onSubmitSuggestion,
}) => {
  // Interactive On-Screen Google Review Modal State
  const [googleModalOpen, setGoogleModalOpen] = useState(false);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [submittingGoogle, setSubmittingGoogle] = useState(false);

  // Interactive On-Screen Social Follow Modal State
  const [activeSocialModal, setActiveSocialModal] = useState<SocialPlatformKey | null>(null);
  const [submittingSocial, setSubmittingSocial] = useState(false);

  const [redeemingId, setRedeemingId] = useState<string | null>(null);
  const [suggestionText, setSuggestionText] = useState('');
  const [submittingSuggestion, setSubmittingSuggestion] = useState(false);
  const [feedbackBanner, setFeedbackBanner] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const handleSubmitGoogleReview = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorBanner(null);
    setFeedbackBanner(null);
    setSubmittingGoogle(true);
    try {
      await onClaimAction('googleReview', {
        rating: reviewRating,
        comment: reviewComment.trim(),
      });
      setGoogleModalOpen(false);
      setReviewComment('');
      setFeedbackBanner(
        `Done! Your ${reviewRating}-star review was posted and +${config.pointRules.googleReview} points were added.`
      );
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Unable to post review.');
    } finally {
      setSubmittingGoogle(false);
    }
  };

  const handleConfirmSocialFollow = async (platform: SocialPlatformKey) => {
    setErrorBanner(null);
    setFeedbackBanner(null);
    setSubmittingSocial(true);
    try {
      await onClaimAction(platform);
      setActiveSocialModal(null);
      const label =
        platform === 'instagram' ? 'Instagram' : platform === 'facebook' ? 'Facebook' : 'TikTok';
      setFeedbackBanner(
        `Done! Now following ${config.name} on ${label} (+${config.pointRules.socialFollow} points added).`
      );
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Unable to claim social follow.');
    } finally {
      setSubmittingSocial(false);
    }
  };

  const handleRedeem = async (rewardId: string, title: string) => {
    setErrorBanner(null);
    setFeedbackBanner(null);
    setRedeemingId(rewardId);
    try {
      await onRedeemReward(rewardId);
      setFeedbackBanner(`Voucher unlocked for ${title}. Show it at the counter!`);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Unable to redeem reward.');
    } finally {
      setRedeemingId(null);
    }
  };

  const handleSuggestionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!suggestionText.trim()) return;
    setErrorBanner(null);
    setFeedbackBanner(null);
    setSubmittingSuggestion(true);
    try {
      await onSubmitSuggestion(suggestionText.trim());
      setSuggestionText('');
      setFeedbackBanner(`Thank you! +${config.pointRules.suggestion} points credited to your pass.`);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Unable to submit suggestion.');
    } finally {
      setSubmittingSuggestion(false);
    }
  };

  const mapsInfo = parseGoogleMapsUrl(
    config.googlePlaceId || config.contacts?.mapShareUrl || '',
    `${config.name} ${config.location}`
  );
  const googleReviewUrl = mapsInfo.reviewUrl;
  const mapsDirectionsUrl = config.contacts?.mapShareUrl || mapsInfo.mapShareUrl;
  const phoneLinks = normalizePhoneToLinks(config.contacts?.phone || '');
  const whatsappUrl = config.contacts?.whatsapp || phoneLinks.whatsappUrl;
  const viberUrl = config.contacts?.viber || phoneLinks.viberUrl;

  const extractHandle = (url: string) => {
    if (!url) return `@${config.id}`;
    try {
      const cleaned = url.replace(/\/+$/, '').split('/').pop() || config.id;
      return cleaned.startsWith('@') ? cleaned : `@${cleaned}`;
    } catch {
      return `@${config.id}`;
    }
  };

  const socialPlatforms: Array<{
    key: SocialPlatformKey;
    label: string;
    url: string;
    handle: string;
    followers: string;
    helper: string;
  }> = [
    {
      key: 'instagram',
      label: 'Instagram',
      url: config.socialLinks.instagram,
      handle: extractHandle(config.socialLinks.instagram),
      followers: '4.8K followers',
      helper: 'Follow venue stories & coastal drops',
    },
    {
      key: 'facebook',
      label: 'Facebook',
      url: config.socialLinks.facebook,
      handle: extractHandle(config.socialLinks.facebook),
      followers: '6.2K followers',
      helper: 'Follow for weekend acoustic schedules',
    },
    {
      key: 'tiktok',
      label: 'TikTok',
      url: config.socialLinks.tiktok,
      handle: extractHandle(config.socialLinks.tiktok),
      followers: '9.1K followers',
      helper: 'Follow behind-the-bar kitchen reels',
    },
  ];

  const activeSocialInfo = socialPlatforms.find((s) => s.key === activeSocialModal) || null;

  return (
    <>
      <div className="space-y-8">
        {(feedbackBanner || errorBanner) && (
          <div
            role={errorBanner ? 'alert' : 'status'}
            className={`rounded-xl border px-4 py-3 text-sm flex items-center justify-between gap-3 ${
              errorBanner
                ? 'border-red-500/35 bg-red-500/10 text-red-600 dark:text-red-300'
                : 'border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
            }`}
          >
            <span>{errorBanner || feedbackBanner}</span>
            <button
              type="button"
              onClick={() => {
                setFeedbackBanner(null);
                setErrorBanner(null);
              }}
              className="text-xs font-semibold underline shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Earn Points Action Hub */}
        <section className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 pb-3 border-b border-[var(--border-hairline)]">
            <div>
              <h2 className="font-display text-2xl md:text-3xl font-bold text-[var(--text-primary)]">
                Earn Points at Your Table
              </h2>
              <p className="text-sm text-[var(--text-secondary)]">
                Order dishes or complete verified community actions to build your balance.
              </p>
            </div>
            <span className="text-xs font-mono-code tabular-nums text-[var(--text-muted)]">
              Live Balance: {member.pointsBalance} pts
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* 1. Online Catalog / Offerings Action Card */}
            <div className="min-w-0 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 sm:p-6 flex flex-col justify-between gap-5">
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs text-[var(--text-muted)]">
                    {config.stationLabel || 'Direct'} Checkout · +{config.pointRules.pointsPer100Php} pts per ₱100
                  </span>
                  <ShoppingBag className="w-4 h-4 shrink-0" style={{ color: config.primaryColor }} />
                </div>
                <h3 className="font-display text-2xl font-bold text-[var(--text-primary)]">
                  {config.catalogHeading || 'Order from the Online Menu'}
                </h3>
                <p className="text-sm text-[var(--text-secondary)]">
                  Browse available packages or menu offerings, pay with QR Ph, GCash, Maya, or Moreta Pay, and earn points upon confirmation.
                </p>
              </div>

              <button
                type="button"
                onClick={onOpenMenu}
                className="w-full min-h-[46px] px-4 py-2.5 rounded-xl text-sm font-semibold text-[#F7F2EA] flex items-center justify-center gap-2 transition-transform active:scale-[0.98]"
                style={{ backgroundColor: config.primaryColor }}
              >
                <span>Open {config.catalogHeading || 'Online Menu'}</span>
                <ArrowUpRight className="w-4 h-4 shrink-0" />
              </button>
            </div>

            {/* 2. Seamless In-App Google Business Profile Review Card */}
            <div className="min-w-0 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 sm:p-6 flex flex-col justify-between gap-5">
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-xs text-[var(--text-muted)]">
                    One-Time Perk · +{config.pointRules.googleReview} Points
                  </span>
                  <Star className="w-4 h-4 shrink-0" style={{ color: config.accentColor }} />
                </div>
                <h3 className="font-display text-2xl font-bold text-[var(--text-primary)]">
                  Leave a Google Profile Review
                </h3>
                <p className="text-sm text-[var(--text-secondary)]">
                  Tap below to rate your visit with stars and a short comment right here—points credit immediately once submitted.
                </p>
              </div>

              {member.claimedActions.googleReview ? (
                <div className="min-h-[46px] px-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-sm font-semibold flex items-center justify-center gap-2 text-center">
                  <Check className="w-4 h-4 shrink-0" />
                  <span>Done · +{config.pointRules.googleReview} Review Points Claimed</span>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setGoogleModalOpen(true)}
                  className="w-full min-h-[46px] px-4 py-2.5 rounded-xl text-sm font-semibold text-[#F7F2EA] flex items-center justify-center gap-2 transition-transform active:scale-[0.98]"
                  style={{ backgroundColor: config.accentColor }}
                >
                  <Star className="w-4 h-4 fill-current shrink-0" />
                  <span>Leave Review (+{config.pointRules.googleReview} pts)</span>
                </button>
              )}
            </div>
          </div>

          {/* 3. Seamless Social Media Follows (+30 Points each) */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {socialPlatforms.map((platform) => {
              const claimed = member.claimedActions[platform.key];
              return (
                <div
                  key={platform.key}
                  className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 flex flex-col justify-between gap-4"
                >
                  <div>
                    <p className="text-xs text-[var(--text-muted)]">
                      Social Follow · +{config.pointRules.socialFollow} pts
                    </p>
                    <h3 className="mt-1 font-display text-xl font-bold text-[var(--text-primary)]">
                      Follow on {platform.label}
                    </h3>
                    <p className="mt-1 text-xs text-[var(--text-secondary)]">{platform.helper}</p>
                  </div>

                  {claimed ? (
                    <div className="min-h-[44px] px-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 text-xs font-semibold flex items-center justify-center gap-1.5">
                      <Check className="w-3.5 h-3.5" />
                      Done · Following (+{config.pointRules.socialFollow} pts)
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setActiveSocialModal(platform.key)}
                      className="w-full min-h-[44px] px-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] hover:border-[var(--text-muted)] text-xs font-semibold text-[var(--text-primary)] flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                      Follow {platform.label}
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          {/* 4. Direct Suggestion Box (+25 Points) */}
          <form
            onSubmit={handleSuggestionSubmit}
            className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 md:p-6"
          >
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2">
                <MessageSquarePlus className="w-4 h-4" style={{ color: config.accentColor }} />
                <h3 className="font-display text-xl font-bold text-[var(--text-primary)]">
                  Direct Suggestion Box
                </h3>
              </div>
              <span className="text-xs text-[var(--text-muted)]">
                Immediate credit · +{config.pointRules.suggestion} pts per helpful note
              </span>
            </div>
            <div className="flex flex-col sm:flex-row gap-3 min-w-0">
              <input
                type="text"
                required
                minLength={3}
                value={suggestionText}
                onChange={(e) => setSuggestionText(e.target.value)}
                placeholder="Tell the owner what dish, playlist, or amenity would make your next visit better..."
                className="flex-1 min-w-0 w-full min-h-[46px] px-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2"
                style={{ '--tw-ring-color': config.primaryColor } as React.CSSProperties}
              />
              <button
                type="submit"
                disabled={submittingSuggestion}
                className="min-h-[46px] px-5 py-2.5 rounded-xl text-sm font-semibold text-[#F7F2EA] inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 disabled:opacity-60"
                style={{ backgroundColor: config.primaryColor }}
              >
                <Send className="w-4 h-4" />
                {submittingSuggestion
                  ? 'Sending...'
                  : `Send (+${config.pointRules.suggestion} pts)`}
              </button>
            </div>
          </form>

          {/* 5. Zero-API Direct Contact, Booking & Directions Hub */}
          {(phoneLinks.telHref ||
            whatsappUrl ||
            viberUrl ||
            config.contacts?.email ||
            config.contacts?.bookingUrl ||
            config.contacts?.websiteUrl ||
            mapsDirectionsUrl) && (
            <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display text-xl font-bold text-[var(--text-primary)]">
                  Direct Contact, Directions & Booking
                </h3>
                <span className="text-xs text-[var(--text-muted)]">{config.location}</span>
              </div>

              <div className="flex flex-wrap gap-2">
                {config.contacts?.bookingUrl && (
                  <a
                    href={config.contacts.bookingUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[42px] px-4 py-2 rounded-xl text-xs font-semibold text-[#F7F2EA] inline-flex items-center gap-1.5"
                    style={{ backgroundColor: config.primaryColor }}
                  >
                    <CalendarCheck className="w-4 h-4 shrink-0" />
                    Book Online
                  </a>
                )}

                {whatsappUrl && (
                  <a
                    href={whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[42px] px-4 py-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-xs font-semibold text-[var(--text-primary)] inline-flex items-center gap-1.5"
                  >
                    <MessageCircle className="w-4 h-4 text-emerald-500 shrink-0" />
                    WhatsApp
                  </a>
                )}

                {viberUrl && (
                  <a
                    href={viberUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[42px] px-4 py-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-xs font-semibold text-[var(--text-primary)] inline-flex items-center gap-1.5"
                  >
                    <MessageCircle className="w-4 h-4 text-[#CD7C32] shrink-0" />
                    Viber
                  </a>
                )}

                {phoneLinks.telHref && (
                  <a
                    href={phoneLinks.telHref}
                    className="min-h-[42px] px-4 py-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-xs font-semibold text-[var(--text-primary)] inline-flex items-center gap-1.5"
                  >
                    <Phone className="w-4 h-4 shrink-0" />
                    Call {phoneLinks.display}
                  </a>
                )}

                {config.contacts?.email && (
                  <a
                    href={`mailto:${config.contacts.email}`}
                    className="min-h-[42px] px-4 py-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-xs font-semibold text-[var(--text-primary)] inline-flex items-center gap-1.5"
                  >
                    <Mail className="w-4 h-4 shrink-0" />
                    Email
                  </a>
                )}

                {config.contacts?.websiteUrl && (
                  <a
                    href={config.contacts.websiteUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[42px] px-4 py-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-xs font-semibold text-[var(--text-primary)] inline-flex items-center gap-1.5"
                  >
                    <Globe className="w-4 h-4 shrink-0" />
                    Website
                  </a>
                )}

                {mapsDirectionsUrl && (
                  <a
                    href={mapsDirectionsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[42px] px-4 py-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-xs font-semibold text-[var(--text-primary)] inline-flex items-center gap-1.5"
                  >
                    <MapPin className="w-4 h-4 text-[#CD7C32] shrink-0" />
                    Google Maps Directions
                  </a>
                )}
              </div>
            </div>
          )}
        </section>

        {/* Redeemable Rewards Catalog */}
        <section className="space-y-4">
          <div className="flex items-end justify-between gap-2 pb-3 border-b border-[var(--border-hairline)]">
            <div>
              <h2 className="font-display text-2xl md:text-3xl font-bold text-[var(--text-primary)]">
                Redeemable Perks
              </h2>
              <p className="text-sm text-[var(--text-secondary)]">
                Unlock table perks directly with your balance—show the generated code to your server.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {config.rewardsCatalog
              .filter((r) => r.available)
              .map((reward) => {
                const canAfford = member.pointsBalance >= reward.pointsCost;
                return (
                  <div
                    key={reward.id}
                    className="min-w-0 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4"
                  >
                    <div className="min-w-0">
                      <p className="text-xs text-[var(--text-muted)]">
                        {reward.category} · {reward.pointsCost} pts
                      </p>
                      <h3 className="mt-0.5 font-display text-xl font-bold text-[var(--text-primary)]">
                        {reward.title}
                      </h3>
                      <p className="mt-1 text-xs text-[var(--text-secondary)]">
                        {reward.description}
                      </p>
                    </div>

                    <button
                      type="button"
                      disabled={!canAfford || redeemingId === reward.id}
                      onClick={() => handleRedeem(reward.id, reward.title)}
                      className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 inline-flex items-center justify-center gap-1.5 transition-colors self-start sm:self-center ${
                        canAfford
                          ? 'text-[#F7F2EA]'
                          : 'border border-[var(--border-hairline)] text-[var(--text-muted)] cursor-not-allowed'
                      }`}
                      style={canAfford ? { backgroundColor: config.primaryColor } : undefined}
                    >
                      <Gift className="w-3.5 h-3.5" />
                      {redeemingId === reward.id
                        ? 'Unlocking...'
                        : canAfford
                        ? 'Redeem'
                        : `Need ${reward.pointsCost - member.pointsBalance} pts`}
                    </button>
                  </div>
                );
              })}
          </div>
        </section>

        {/* Active Vouchers, Recent Orders & Ledger Activity */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="min-w-0 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 sm:p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[var(--border-hairline)]">
              <h3 className="font-display text-xl font-bold text-[var(--text-primary)]">
                Your Vouchers & Table Orders
              </h3>
              <Ticket className="w-4 h-4 text-[var(--text-muted)] shrink-0" />
            </div>

            {redemptions.length === 0 && orders.length === 0 ? (
              <p className="text-sm text-[var(--text-muted)] py-4">
                No redemptions or table orders yet. Redeem a perk or order from the menu to see live status here.
              </p>
            ) : (
              <div className="divide-y divide-[var(--border-hairline)]">
                {redemptions.map((rec) => (
                  <div key={rec.id} className="py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[var(--text-primary)] truncate">
                        {rec.rewardTitle}
                      </p>
                      <p className="text-xs text-[var(--text-muted)]">
                        Redeemed · -{rec.pointsCost} pts
                      </p>
                    </div>
                    <span className="font-mono-code text-xs font-semibold px-2.5 py-1 rounded-lg border border-[var(--border-hairline)] text-[var(--text-primary)] shrink-0">
                      {rec.voucherCode}
                    </span>
                  </div>
                ))}

                {orders.map((ord) => {
                  const ordPair = formatPricePair(
                    ord.totalPhp,
                    currencyCode,
                    config.currency?.ratesInPhp
                  );
                  return (
                    <div key={ord.id} className="py-3 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[var(--text-primary)] truncate">
                          Order {ord.id} · {ordPair.primary}
                          {ordPair.phpSecondary ? ` (${ordPair.phpSecondary})` : ''}
                        </p>
                        <p className="text-xs text-[var(--text-muted)] truncate">
                          {ord.paymentRailLabel} · Ref {ord.paymentReference}
                        </p>
                      </div>
                      <span
                        className={`text-xs font-semibold shrink-0 ${
                          ord.status === 'verified'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : ord.status === 'rejected'
                            ? 'text-red-500'
                            : 'text-[#CD7C32]'
                        }`}
                      >
                        {ord.status === 'verified'
                          ? `Verified (+${ord.pointsEarned} pts)`
                          : ord.status === 'rejected'
                          ? 'Needs Check'
                          : 'Pending Staff Verify'}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="min-w-0 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 sm:p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[var(--border-hairline)]">
              <h3 className="font-display text-xl font-bold text-[var(--text-primary)]">
                Points Ledger
              </h3>
              <span className="text-xs font-mono-code tabular-nums text-[var(--text-muted)]">
                {ledger.length} entries
              </span>
            </div>

            <div className="divide-y divide-[var(--border-hairline)] max-h-72 overflow-y-auto pr-1">
              {ledger.map((entry) => (
                <div key={entry.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm text-[var(--text-primary)] truncate">{entry.reason}</p>
                    <p className="text-xs text-[var(--text-muted)]">
                      {new Date(entry.createdAt).toLocaleString()}
                    </p>
                  </div>
                  <span
                    className={`font-mono-code text-sm font-semibold tabular-nums shrink-0 ${
                      entry.delta >= 0
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-[var(--text-secondary)]'
                    }`}
                  >
                    {entry.delta >= 0 ? `+${entry.delta}` : entry.delta} pts
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>

      {/* Seamless On-Screen Google Business Profile 5-Star Review Modal */}
      {googleModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Google Business Profile Review"
        >
          <form
            onSubmit={handleSubmitGoogleReview}
            className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-6 space-y-5"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <VenueLogo config={config} size="sm" />
                <div className="min-w-0">
                  <p className="text-xs text-[var(--text-muted)]">Google Business Profile</p>
                  <h3 className="font-display text-xl font-bold text-[var(--text-primary)] truncate">
                    {config.name}
                  </h3>
                  <p className="text-xs text-[var(--text-muted)] inline-flex items-center gap-1 truncate">
                    <MapPin className="w-3 h-3 shrink-0" />
                    {config.location}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setGoogleModalOpen(false)}
                className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]"
                aria-label="Close review modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2 text-center py-2">
              <p className="text-xs font-semibold text-[var(--text-secondary)]">
                Tap a star rating ({reviewRating} / 5)
              </p>
              <div className="flex items-center justify-center gap-2">
                {[1, 2, 3, 4, 5].map((star) => {
                  const active = star <= reviewRating;
                  return (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setReviewRating(star)}
                      className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center transition-transform hover:scale-110 active:scale-95"
                      aria-label={`Rate ${star} stars`}
                    >
                      <Star
                        className={`w-8 h-8 ${
                          active ? 'text-[#CD7C32] fill-[#CD7C32]' : 'text-[var(--text-muted)]'
                        }`}
                      />
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label
                htmlFor="google-review-comment"
                className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5"
              >
                Share your experience as {member.fullName}
              </label>
              <textarea
                id="google-review-comment"
                rows={3}
                required
                value={reviewComment}
                onChange={(e) => setReviewComment(e.target.value)}
                placeholder="Great sea-salt cold brew and sunset view right on Corong-Corong Beach..."
                className="w-full p-3.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2"
                style={{ '--tw-ring-color': config.primaryColor } as React.CSSProperties}
              />
            </div>

            <div className="space-y-2.5">
              <button
                type="submit"
                disabled={submittingGoogle}
                className="w-full min-h-[48px] px-5 py-3 rounded-xl text-sm font-semibold text-[#F7F2EA] flex items-center justify-center gap-2 transition-transform active:scale-[0.98] disabled:opacity-60"
                style={{ backgroundColor: config.primaryColor }}
              >
                <Check className="w-4 h-4" />
                {submittingGoogle
                  ? 'Posting Review...'
                  : `Post ${reviewRating}★ Review & Claim +${config.pointRules.googleReview} pts`}
              </button>

              <a
                href={googleReviewUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full min-h-[38px] text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] inline-flex items-center justify-center gap-1.5"
              >
                Open external Google Place link instead
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </form>
        </div>
      )}

      {/* Seamless On-Screen Social Media Profile Follow Modal */}
      {activeSocialInfo && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`Follow ${config.name} on ${activeSocialInfo.label}`}
        >
          <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-6 space-y-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[var(--text-muted)]">
                {activeSocialInfo.label} Official Profile
              </span>
              <button
                type="button"
                onClick={() => setActiveSocialModal(null)}
                className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]"
                aria-label="Close social profile modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] p-5 space-y-3">
              <div className="flex items-center gap-3.5">
                <VenueLogo config={config} size="lg" />
                <div className="min-w-0">
                  <h3 className="font-display text-2xl font-bold text-[var(--text-primary)] truncate">
                    {config.name}
                  </h3>
                  <p className="font-mono-code text-xs text-[#CD7C32] truncate">
                    {activeSocialInfo.handle} · {activeSocialInfo.followers}
                  </p>
                </div>
              </div>

              <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                {config.tagline} · {config.location}
              </p>
            </div>

            <div className="space-y-2.5">
              <button
                type="button"
                disabled={submittingSocial}
                onClick={() => handleConfirmSocialFollow(activeSocialInfo.key)}
                className="w-full min-h-[48px] px-5 py-3 rounded-xl text-sm font-semibold text-[#F7F2EA] flex items-center justify-center gap-2 transition-transform active:scale-[0.98] disabled:opacity-60"
                style={{ backgroundColor: config.primaryColor }}
              >
                <UserPlus className="w-4 h-4" />
                {submittingSocial
                  ? 'Following...'
                  : `Follow ${activeSocialInfo.handle} & Claim +${config.pointRules.socialFollow} pts`}
              </button>

              <a
                href={activeSocialInfo.url}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full min-h-[38px] text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] inline-flex items-center justify-center gap-1.5"
              >
                Open external {activeSocialInfo.label} page
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
