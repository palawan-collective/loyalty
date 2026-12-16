import React, { useEffect, useMemo, useRef, useState } from 'react';
import { QRCodeCanvas, QRCodeSVG } from 'qrcode.react';
import { Check, Copy, Download, Maximize2, Printer, X } from 'lucide-react';
import type { BusinessConfig } from '../shared/types.ts';
import { getTransparentLogoVariants, PALAWAN_LOGO_PATH } from '../lib/brandLogo.ts';
import { VenueLogo } from './BrandMark.tsx';

interface MotionQrDisplayProps {
  config: BusinessConfig;
  tableLabel?: string;
  onTableChange?: (table: string) => void;
  onSimulateScan?: () => void;
}

export const MotionQrDisplay: React.FC<MotionQrDisplayProps> = ({
  config,
  tableLabel = 'Table 04',
  onTableChange,
  onSimulateScan,
}) => {
  const [tentMode, setTentMode] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [qrBadgeUrl, setQrBadgeUrl] = useState<string>(PALAWAN_LOGO_PATH);
  const canvasWrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let mounted = true;
    getTransparentLogoVariants().then((res) => {
      if (mounted) setQrBadgeUrl(res.qrBadgeUrl);
    });
    return () => {
      mounted = false;
    };
  }, []);

  const scanUrl = useMemo(() => {
    const base = typeof window !== 'undefined' ? window.location.origin : 'https://loyalty.merqato.digital';
    const params = new URLSearchParams({
      venue: config.id,
      table: tableLabel,
    });
    return `${base}/?${params.toString()}`;
  }, [config.id, tableLabel]);

  const embeddedLogoSrc = config.logoUrl || qrBadgeUrl;

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(scanUrl);
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 1800);
    } catch {
      // Fallback ignored
    }
  };

  const handleDownloadPng = () => {
    const canvas = canvasWrapRef.current?.querySelector('canvas');
    if (!canvas) return;
    const exportCanvas = document.createElement('canvas');
    const pad = 64;
    const headerH = 110;
    const footerH = 90;
    exportCanvas.width = canvas.width + pad * 2;
    exportCanvas.height = canvas.height + pad + headerH + footerH;
    const ctx = exportCanvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#F7F2EA';
    ctx.fillRect(0, 0, exportCanvas.width, exportCanvas.height);

    ctx.fillStyle = '#151719';
    ctx.font = 'bold 28px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(config.name, exportCanvas.width / 2, 58);

    ctx.fillStyle = config.primaryColor;
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText(`${tableLabel.toUpperCase()}  ·  SCAN FOR VIP PASS`, exportCanvas.width / 2, 92);

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(pad - 16, headerH - 16, canvas.width + 32, canvas.height + 32);
    ctx.drawImage(canvas, pad, headerH);

    ctx.fillStyle = '#464B52';
    ctx.font = '16px sans-serif';
    ctx.fillText(config.ctaHeadline, exportCanvas.width / 2, headerH + canvas.height + 46);

    const link = document.createElement('a');
    link.download = `${config.id}-${tableLabel.toLowerCase().replace(/\s+/g, '-')}-qr.png`;
    link.href = exportCanvas.toDataURL('image/png');
    link.click();
  };

  const handlePrintTent = () => {
    setTentMode(true);
    setTimeout(() => {
      window.print();
    }, 150);
  };

  const qrMatrixFrame = (size: number) => (
    <div className="relative inline-flex items-center justify-center p-3 rounded-3xl">
      {/* Ambient GPU-accelerated pulse aura */}
      <div
        className="mq-qr-aura absolute inset-0 rounded-3xl blur-xl pointer-events-none"
        style={{
          background: `radial-gradient(circle, ${config.primaryColor}55 0%, ${config.accentColor}22 65%, transparent 100%)`,
        }}
        aria-hidden="true"
      />
      {/* Rotating border ring */}
      <div className="absolute inset-0 rounded-3xl overflow-hidden p-[2.5px] pointer-events-none">
        <div
          className="mq-qr-ring absolute -inset-1/2"
          style={{
            background: `conic-gradient(from 0deg, ${config.primaryColor}, ${config.accentColor}, rgba(231,204,177,0.35), ${config.primaryColor})`,
          }}
          aria-hidden="true"
        />
        <div className="relative w-full h-full rounded-[22px] bg-[var(--bg-surface)]" />
      </div>

      {/* Stationary ultra-high-contrast QR matrix (Level H 30% error correction) */}
      <div
        ref={canvasWrapRef}
        className="relative z-10 bg-white p-4 rounded-2xl border border-black/10 shadow-sm"
      >
        <QRCodeCanvas
          value={scanUrl}
          size={size}
          level="H"
          bgColor="#FFFFFF"
          fgColor="#151719"
          marginSize={1}
          imageSettings={{
            src: embeddedLogoSrc,
            height: Math.round(size * 0.22),
            width: Math.round(size * 0.22),
            excavate: true,
          }}
        />
      </div>
    </div>
  );

  return (
    <>
      <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 sm:p-6 md:p-8 min-w-0">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 sm:gap-8">
          <div className="flex flex-col items-center justify-center shrink-0 max-w-full">
            {qrMatrixFrame(200)}
            <p className="mt-3 text-xs text-[var(--text-muted)] tracking-wide text-center">
              Level H (30% ECC) · Static scan core
            </p>
          </div>

          <div className="flex-1 space-y-5 min-w-0">
            <div className="flex items-center gap-3.5 min-w-0">
              <VenueLogo config={config} size="md" />
              <div className="min-w-0">
                <p className="text-xs text-[var(--text-muted)] truncate">
                  {config.stationLabel || 'Table'}-Side QR Tent · {config.location}
                </p>
                <h2 className="font-display text-2xl md:text-3xl font-bold tracking-tight text-[var(--text-primary)] truncate">
                  {config.name}
                </h2>
              </div>
            </div>

            <p className="font-editorial text-base sm:text-lg text-[var(--text-secondary)]">
              “{config.ctaHeadline}”
            </p>

            {onTableChange && (
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-[var(--text-muted)]">
                  Active {config.stationLabel || 'Table / Counter'} Assignment
                </label>
                <div className="flex flex-wrap gap-2">
                  {(
                    config.layout?.tablePresets || [
                      'Table 01',
                      'Table 04',
                      'Table 08',
                      'Beach Cabana 2',
                      'Bar Counter',
                    ]
                  ).map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => onTableChange(preset)}
                      className={`min-h-[40px] px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                        tableLabel === preset
                          ? 'text-[#F7F2EA]'
                          : 'border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                      }`}
                      style={
                        tableLabel === preset ? { backgroundColor: config.primaryColor } : undefined
                      }
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 pt-1">
              <button
                type="button"
                onClick={() => setTentMode(true)}
                className="min-h-[44px] px-4 sm:px-5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold text-[#F7F2EA] inline-flex items-center gap-2 max-w-full transition-transform active:scale-[0.98]"
                style={{ backgroundColor: config.primaryColor }}
              >
                <Maximize2 className="w-4 h-4 shrink-0" />
                <span>Open Table-Side Tent Mode</span>
              </button>

              <button
                type="button"
                onClick={handleDownloadPng}
                className="min-h-[44px] px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold border border-[var(--border-hairline)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors"
              >
                <Download className="w-4 h-4" />
                Download PNG
              </button>

              <button
                type="button"
                onClick={handlePrintTent}
                className="min-h-[44px] px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold border border-[var(--border-hairline)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors"
              >
                <Printer className="w-4 h-4" />
                Print Tent
              </button>

              <button
                type="button"
                onClick={handleCopyUrl}
                className="min-h-[44px] px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold border border-[var(--border-hairline)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors"
              >
                {copiedUrl ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                {copiedUrl ? 'Copied Scan Link' : 'Copy Link'}
              </button>

              {onSimulateScan && (
                <button
                  type="button"
                  onClick={onSimulateScan}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold text-[#CD7C32] hover:underline whitespace-nowrap shrink-0"
                >
                  Preview Guest Scan
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Full-Screen Table-Side Tent Mode */}
      {tentMode && (
        <div
          className="fixed inset-0 z-50 bg-[#151719] text-[#F7F2EA] flex flex-col items-center justify-between p-6 md:p-10 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label="Table-Side Tent Display"
        >
          <div className="w-full max-w-2xl flex items-center justify-between print:hidden">
            <span className="text-xs font-mono-code text-[#E7CCB1]/80">
              {tableLabel} · Table-Side Tent Display
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-[#E7CCB1]/25 text-xs font-semibold text-[#F7F2EA] hover:bg-white/5 inline-flex items-center gap-2 whitespace-nowrap"
              >
                <Printer className="w-4 h-4" />
                Print
              </button>
              <button
                type="button"
                onClick={() => setTentMode(false)}
                className="min-h-[44px] min-w-[44px] rounded-xl border border-[#E7CCB1]/25 flex items-center justify-center text-[#F7F2EA] hover:bg-white/5"
                aria-label="Exit Table-Side Tent Mode"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          <div className="my-auto py-8 flex flex-col items-center text-center max-w-lg">
            <VenueLogo config={config} size="lg" tone="light" />
            <p className="mt-4 text-xs tracking-widest uppercase text-[#E7CCB1]/80">
              {tableLabel} · {config.location}
            </p>
            <h1 className="mt-2 font-display text-4xl md:text-5xl font-bold tracking-tight text-[#F7F2EA]">
              {config.name}
            </h1>
            <p className="mt-3 font-editorial text-xl text-[#E7CCB1]">
              {config.ctaHeadline}
            </p>

            <div className="mt-8 mb-6">
              <div className="relative inline-flex items-center justify-center p-4 rounded-[30px]">
                <div
                  className="mq-qr-aura absolute inset-0 rounded-[30px] blur-2xl pointer-events-none"
                  style={{
                    background: `radial-gradient(circle, ${config.primaryColor}66 0%, ${config.accentColor}30 70%, transparent 100%)`,
                  }}
                />
                <div className="relative z-10 bg-white p-5 rounded-2xl shadow-2xl">
                  <QRCodeSVG
                    value={scanUrl}
                    size={260}
                    level="H"
                    bgColor="#FFFFFF"
                    fgColor="#151719"
                    marginSize={1}
                    imageSettings={{
                      src: embeddedLogoSrc,
                      height: 58,
                      width: 58,
                      excavate: true,
                    }}
                  />
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-sm text-[#D4C8B8]">
              <span>+{config.pointRules.welcome} Welcome Points</span>
              <span aria-hidden="true">·</span>
              <span>Order at Table</span>
              <span aria-hidden="true">·</span>
              <span>No App Required</span>
            </div>
          </div>

          <div className="w-full max-w-2xl text-center text-xs text-[#98A0AA] pt-4 border-t border-[#E7CCB1]/15">
            Powered by MerQato Digital Open-Source Loyalty · Zero Crypto Friction
          </div>
        </div>
      )}
    </>
  );
};
