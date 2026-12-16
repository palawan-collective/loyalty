import React, { useState } from 'react';
import { ArrowRight, Gift, ShieldCheck } from 'lucide-react';
import type { BusinessConfig } from '../shared/types.ts';
import { VenueLogo } from './BrandMark.tsx';

interface PassMintFormProps {
  config: BusinessConfig;
  tableLabel: string;
  onMint: (payload: { fullName: string; email: string; birthday: string }) => Promise<void>;
  onLookupExisting: (query: string) => Promise<void>;
  loading: boolean;
  error: string | null;
}

export const PassMintForm: React.FC<PassMintFormProps> = ({
  config,
  tableLabel,
  onMint,
  onLookupExisting,
  loading,
  error,
}) => {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [birthday, setBirthday] = useState('');
  const [returningMode, setReturningMode] = useState(false);
  const [lookupQuery, setLookupQuery] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (returningMode) {
      await onLookupExisting(lookupQuery);
      return;
    }
    await onMint({ fullName, email, birthday });
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 md:gap-8 items-stretch">
      {/* Editorial Brand Welcome Column */}
      <div className="lg:col-span-6 min-w-0 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 sm:p-7 md:p-10 flex flex-col justify-between">
        <div>
          <div className="flex items-center gap-3.5 min-w-0">
            <VenueLogo config={config} size="lg" />
            <div className="min-w-0">
              <p className="text-xs text-[var(--text-muted)] break-words">
                {tableLabel} · {config.location}
              </p>
              <p className="text-sm font-semibold text-[var(--text-primary)] truncate">
                {config.name}
              </p>
            </div>
          </div>

          <h1 className="mt-6 sm:mt-7 font-display text-3xl sm:text-4xl md:text-5xl font-bold tracking-tight leading-[1.06] text-[var(--text-primary)]">
            {config.ctaHeadline}
          </h1>

          <p className="mt-3 sm:mt-4 font-editorial text-base sm:text-lg text-[var(--text-secondary)]">
            {config.tagline}
          </p>

          {config.layout?.showHeroGallery &&
            (config.heroImageUrl || (config.galleryImages?.length || 0) > 0) && (
              <div className="mt-6 space-y-2">
                {config.heroImageUrl && (
                  <div className="h-44 w-full rounded-2xl overflow-hidden border border-[var(--border-hairline)]">
                    <img
                      src={config.heroImageUrl}
                      alt={`${config.name} featured view`}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                )}
                {(config.galleryImages?.length || 0) > 1 && (
                  <div className="grid grid-cols-4 gap-2">
                    {config.galleryImages.slice(0, 4).map((img, i) => (
                      <div
                        key={i}
                        className="h-14 rounded-lg overflow-hidden border border-[var(--border-hairline)]"
                      >
                        <img
                          src={img}
                          alt={`${config.name} gallery ${i + 1}`}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

          <div className="mt-7 pt-5 border-t border-[var(--border-hairline)] grid grid-cols-3 gap-3 sm:gap-5">
            <div className="min-w-0">
              <p className="font-display text-lg sm:text-2xl font-bold tabular-nums text-[var(--text-primary)]">
                +{config.pointRules.welcome} pts
              </p>
              <p className="mt-1 text-[11px] sm:text-xs text-[var(--text-muted)] leading-snug">
                Instant welcome credit
              </p>
            </div>
            <div className="min-w-0">
              <p className="font-display text-lg sm:text-2xl font-bold tabular-nums text-[var(--text-primary)]">
                +{config.pointRules.birthdayBonus} pts
              </p>
              <p className="mt-1 text-[11px] sm:text-xs text-[var(--text-muted)] leading-snug">
                Birthday month perk
              </p>
            </div>
            <div className="min-w-0">
              <p className="font-display text-lg sm:text-2xl font-bold tabular-nums text-[var(--text-primary)]">
                Zero App
              </p>
              <p className="mt-1 text-[11px] sm:text-xs text-[var(--text-muted)] leading-snug">
                No wallet extensions
              </p>
            </div>
          </div>
        </div>

        <div className="mt-7 pt-4 border-t border-[var(--border-hairline)] flex items-start sm:items-center gap-2.5 text-xs text-[var(--text-muted)]">
          <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 sm:mt-0" style={{ color: config.accentColor }} />
          <span>
            ERC-721 compatible membership pass · Deterministic local key · Open-source privacy
          </span>
        </div>
      </div>

      {/* 3-Field Zero-Friction Mint Form */}
      <div className="lg:col-span-6 min-w-0 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 sm:p-7 md:p-10 flex flex-col justify-center">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3.5 pb-5 border-b border-[var(--border-hairline)]">
          <div className="min-w-0">
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[var(--text-primary)]">
              {returningMode ? 'Load Your Existing Pass' : 'Create Your VIP Loyalty Pass'}
            </h2>
            <p className="mt-1 text-sm text-[var(--text-secondary)]">
              {returningMode
                ? 'Enter your email address or Token ID (e.g. MQ-004192).'
                : `Takes 15 seconds. Earn +${config.pointRules.welcome} Welcome Points right away.`}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {config.id === 'amihan-cove-el-nido' && (
              <button
                type="button"
                disabled={loading}
                onClick={() => onLookupExisting('MQ-004192')}
                className="min-h-[40px] px-3.5 py-1.5 rounded-lg border border-[var(--border-hairline)] text-xs font-semibold text-[#CD7C32] hover:bg-[var(--bg-elevated)] whitespace-nowrap shrink-0 transition-colors"
              >
                Demo Guest
              </button>
            )}
            <button
              type="button"
              onClick={() => setReturningMode((v) => !v)}
              className="min-h-[40px] px-3.5 py-1.5 rounded-lg border border-[var(--border-hairline)] text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] whitespace-nowrap shrink-0 transition-colors"
            >
              {returningMode ? 'New Pass' : 'Returning Guest'}
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-5 min-w-0">
          {returningMode ? (
            <div className="min-w-0">
              <label
                htmlFor="lookup-pass"
                className="block text-xs font-semibold text-[var(--text-secondary)] mb-2"
              >
                Email Address or Token ID
              </label>
              <input
                id="lookup-pass"
                type="text"
                required
                value={lookupQuery}
                onChange={(e) => setLookupQuery(e.target.value)}
                placeholder="marco.v@palawanmail.ph or MQ-004192"
                className="w-full min-w-0 max-w-full min-h-[46px] px-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2"
                style={{ '--tw-ring-color': config.primaryColor } as React.CSSProperties}
              />
            </div>
          ) : (
            <>
              <div className="min-w-0">
                <label
                  htmlFor="mint-fullname"
                  className="block text-xs font-semibold text-[var(--text-secondary)] mb-2"
                >
                  Full Name
                </label>
                <input
                  id="mint-fullname"
                  type="text"
                  required
                  minLength={2}
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Elena Reyes"
                  className="w-full min-w-0 max-w-full min-h-[46px] px-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2"
                  style={{ '--tw-ring-color': config.primaryColor } as React.CSSProperties}
                />
              </div>

              <div className="min-w-0">
                <label
                  htmlFor="mint-email"
                  className="block text-xs font-semibold text-[var(--text-secondary)] mb-2"
                >
                  Email Address
                </label>
                <input
                  id="mint-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="elena@example.com"
                  className="w-full min-w-0 max-w-full min-h-[46px] px-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2"
                  style={{ '--tw-ring-color': config.primaryColor } as React.CSSProperties}
                />
              </div>

              <div className="min-w-0">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 mb-2">
                  <label
                    htmlFor="mint-birthday"
                    className="block text-xs font-semibold text-[var(--text-secondary)]"
                  >
                    Birthday (Month / Day / Year)
                  </label>
                  <span className="text-xs text-[var(--text-muted)] inline-flex items-center gap-1">
                    <Gift className="w-3.5 h-3.5 shrink-0" style={{ color: config.accentColor }} />
                    Unlocks +{config.pointRules.birthdayBonus} birthday perk
                  </span>
                </div>
                <input
                  id="mint-birthday"
                  type="date"
                  required
                  value={birthday}
                  onChange={(e) => setBirthday(e.target.value)}
                  className="w-full min-w-0 max-w-full min-h-[46px] px-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-sm text-[var(--text-primary)] focus:outline-none focus:ring-2"
                  style={{ '--tw-ring-color': config.primaryColor } as React.CSSProperties}
                />
              </div>
            </>
          )}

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
            disabled={loading}
            className="w-full min-h-[48px] px-6 py-3 rounded-xl text-sm font-semibold text-[#F7F2EA] flex items-center justify-center gap-2 transition-transform active:scale-[0.98] disabled:opacity-60 whitespace-nowrap"
            style={{ backgroundColor: config.primaryColor }}
          >
            {loading
              ? 'Generating Pass...'
              : returningMode
              ? 'Restore My VIP Pass'
              : 'Mint My VIP Pass'}
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
};
