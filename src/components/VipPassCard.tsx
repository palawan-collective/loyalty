import React, { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Check, Code2, Copy, Download, FileJson, Maximize2, X } from 'lucide-react';
import type { BusinessConfig, MemberPass } from '../shared/types.ts';
import { VenueLogo } from './BrandMark.tsx';

interface VipPassCardProps {
  config: BusinessConfig;
  member: MemberPass;
  onSwitchPass?: () => void;
}

export const VipPassCard: React.FC<VipPassCardProps> = ({ config, member, onSwitchPass }) => {
  const [tilt, setTilt] = useState({ rx: 0, ry: 0 });
  const [showQrModal, setShowQrModal] = useState(false);
  const [showMetadataModal, setShowMetadataModal] = useState(false);
  const [copiedWallet, setCopiedWallet] = useState(false);

  const shortWallet = `${member.walletAddress.slice(0, 6)}...${member.walletAddress.slice(-4)}`;
  const qrPayload = JSON.stringify({
    tokenId: member.tokenId,
    memberId: member.id,
    wallet: member.walletAddress,
    venue: config.id,
  });

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({ rx: -y * 7, ry: x * 9 });
  };

  const handlePointerLeave = () => {
    setTilt({ rx: 0, ry: 0 });
  };

  const handleCopyWallet = async () => {
    try {
      await navigator.clipboard.writeText(member.walletAddress);
      setCopiedWallet(true);
      setTimeout(() => setCopiedWallet(false), 1600);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleDownloadJson = () => {
    const blob = new Blob([JSON.stringify(member.metadataJson, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${member.tokenId.toLowerCase()}-erc721-pass.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadPrintableCard = () => {
    const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="760" height="440" viewBox="0 0 760 440">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#151719"/>
      <stop offset="100%" stop-color="#24292F"/>
    </linearGradient>
    <linearGradient id="accent" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="${config.primaryColor}"/>
      <stop offset="100%" stop-color="${config.accentColor}"/>
    </linearGradient>
  </defs>
  <rect width="760" height="440" rx="28" fill="url(#bg)"/>
  <rect x="0" y="0" width="760" height="8" fill="url(#accent)"/>
  <text x="44" y="64" fill="#E7CCB1" font-family="sans-serif" font-size="14" letter-spacing="2">${config.location.toUpperCase()}</text>
  <text x="44" y="104" fill="#F7F2EA" font-family="sans-serif" font-weight="700" font-size="34">${config.name}</text>
  <text x="44" y="210" fill="#98A0AA" font-family="sans-serif" font-size="14">MEMBER NAME</text>
  <text x="44" y="244" fill="#F7F2EA" font-family="sans-serif" font-weight="700" font-size="28">${member.fullName}</text>
  <text x="44" y="310" fill="#98A0AA" font-family="sans-serif" font-size="14">TOKEN ID</text>
  <text x="44" y="340" fill="#E7CCB1" font-family="monospace" font-weight="700" font-size="22">${member.tokenId}</text>
  <text x="270" y="310" fill="#98A0AA" font-family="sans-serif" font-size="14">POINTS BALANCE</text>
  <text x="270" y="340" fill="#F7F2EA" font-family="sans-serif" font-weight="700" font-size="24">${member.pointsBalance} PTS</text>
  <text x="44" y="396" fill="#98A0AA" font-family="monospace" font-size="13">Wallet: ${member.walletAddress}</text>
</svg>`;
    const blob = new Blob([svg], { type: 'image/svg+xml' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${member.tokenId.toLowerCase()}-vip-card.svg`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <>
      <div className="space-y-4">
        {/* Interactive Tilt-Responsive Digital VIP NFT Pass Card */}
        <div
          onPointerMove={handlePointerMove}
          onPointerLeave={handlePointerLeave}
          className="relative rounded-3xl overflow-hidden border border-[#E7CCB1]/20 bg-[#151719] text-[#F7F2EA] shadow-xl transition-transform duration-200 ease-out"
          style={{
            transform: `perspective(1000px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
          }}
        >
          {/* Top Brand Hairline */}
          <div
            className="h-1.5 w-full"
            style={{
              background: `linear-gradient(90deg, ${config.primaryColor} 0%, ${config.accentColor} 100%)`,
            }}
          />

          <div className="p-4 sm:p-6 md:p-7">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <VenueLogo config={config} size="md" tone="light" />
                <div className="min-w-0">
                  <p className="text-xs text-[#E7CCB1]/80 truncate">
                    {config.location}
                  </p>
                  <h2 className="font-display text-lg sm:text-xl md:text-2xl font-bold tracking-tight text-[#F7F2EA] truncate">
                    {config.name}
                  </h2>
                </div>
              </div>

              <div className="text-right shrink-0">
                <p className="text-xs text-[#98A0AA]">Balance</p>
                <p className="font-display text-2xl sm:text-3xl font-bold tabular-nums text-[#F7F2EA]">
                  {member.pointsBalance} <span className="text-sm sm:text-base font-normal text-[#E7CCB1]">pts</span>
                </p>
              </div>
            </div>

            <div className="mt-5 sm:mt-6 pt-4 sm:pt-5 border-t border-[#E7CCB1]/15 flex items-end justify-between gap-3 sm:gap-4">
              <div className="space-y-3 min-w-0">
                <div>
                  <p className="text-xs text-[#98A0AA]">VIP Pass Holder</p>
                  <p className="text-base sm:text-lg font-semibold text-[#F7F2EA] truncate">{member.fullName}</p>
                </div>

                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-mono-code text-[#E7CCB1]">
                  <span>{member.tokenId}</span>
                  <span aria-hidden="true">·</span>
                  <button
                    type="button"
                    onClick={handleCopyWallet}
                    className="inline-flex items-center gap-1.5 hover:text-white transition-colors"
                    title="Copy deterministic member wallet address"
                  >
                    <span>{shortWallet}</span>
                    {copiedWallet ? (
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                    ) : (
                      <Copy className="w-3.5 h-3.5 opacity-75" />
                    )}
                  </button>
                </div>

                {member.claimedActions.birthdayBonusYear && (
                  <p className="font-editorial text-xs text-[#E7CCB1]">
                    Birthday Month VIP Perk Active
                  </p>
                )}
              </div>

              {/* Personal Member QR for Staff Checkout Scan */}
              <button
                type="button"
                onClick={() => setShowQrModal(true)}
                className="group relative bg-white p-2 rounded-xl shrink-0 transition-transform hover:scale-[1.03]"
                title="Enlarge member QR for staff scanning"
                aria-label="Enlarge member QR code"
              >
                <QRCodeSVG
                  value={qrPayload}
                  size={70}
                  level="M"
                  bgColor="#FFFFFF"
                  fgColor="#151719"
                />
                <span className="mt-1 flex items-center justify-center gap-1 text-[10px] font-semibold text-[#151719]">
                  <Maximize2 className="w-2.5 h-2.5" />
                  Scan
                </span>
              </button>
            </div>
          </div>
        </div>

        {/* Open-Source Pragmatic Pass Export Actions */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleDownloadPrintableCard}
            className="min-h-[44px] px-3.5 sm:px-4 py-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors"
          >
            <Download className="w-4 h-4" />
            Save Printable Pass Card
          </button>

          <button
            type="button"
            onClick={handleDownloadJson}
            className="min-h-[44px] px-3.5 sm:px-4 py-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors"
          >
            <FileJson className="w-4 h-4" />
            Export Pass JSON
          </button>

          <button
            type="button"
            onClick={() => setShowMetadataModal(true)}
            className="min-h-[44px] px-3.5 sm:px-4 py-2 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors"
          >
            <Code2 className="w-4 h-4" />
            Verify ERC-721 Data
          </button>

          {onSwitchPass && (
            <button
              type="button"
              onClick={onSwitchPass}
              className="min-h-[44px] px-3 py-2 text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--text-primary)] whitespace-nowrap shrink-0 sm:ml-auto"
            >
              Switch Pass
            </button>
          )}
        </div>
      </div>

      {/* Staff Checkout Member QR Modal */}
      {showQrModal && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Member QR Code for Staff Scanning"
        >
          <div className="w-full max-w-sm rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-6 text-center space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono-code text-[var(--text-muted)]">
                {member.tokenId}
              </span>
              <button
                type="button"
                onClick={() => setShowQrModal(false)}
                className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]"
                aria-label="Close QR modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <h3 className="font-display text-2xl font-bold text-[var(--text-primary)]">
              {member.fullName}
            </h3>
            <div className="inline-block bg-white p-4 rounded-2xl">
              <QRCodeSVG value={qrPayload} size={210} level="M" bgColor="#FFFFFF" fgColor="#151719" />
            </div>
            <p className="text-xs text-[var(--text-muted)]">
              Show this code to counter staff to earn or redeem points at checkout.
            </p>
          </div>
        </div>
      )}

      {/* Verifiable ERC-721 Metadata Modal */}
      {showMetadataModal && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="ERC-721 Pass Metadata"
        >
          <div className="w-full max-w-lg rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-2xl font-bold text-[var(--text-primary)]">
                Verifiable ERC-721 Pass Metadata
              </h3>
              <button
                type="button"
                onClick={() => setShowMetadataModal(false)}
                className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]"
                aria-label="Close metadata modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <pre className="max-h-80 overflow-auto rounded-2xl bg-[#151719] text-[#E7CCB1] p-4 text-xs font-mono-code leading-relaxed border border-[#E7CCB1]/15">
              {JSON.stringify(member.metadataJson, null, 2)}
            </pre>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={handleDownloadJson}
                className="min-h-[44px] px-5 py-2 rounded-xl text-xs font-semibold text-[#F7F2EA] inline-flex items-center gap-2"
                style={{ backgroundColor: config.primaryColor }}
              >
                <Download className="w-4 h-4" />
                Download JSON
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
