import React, { useEffect, useState } from 'react';
import {
  getTransparentLogoVariants,
  PALAWAN_LOGO_PATH,
  type TransparentLogoVariants,
} from '../lib/brandLogo.ts';
import type { BusinessConfig, MenuItem } from '../shared/types.ts';

/**
 * Transparent, cross-device uniform Palawan Collective brand logo.
 * Automatically renders crisp ivory ink on dark surfaces and deep ink on light surfaces,
 * with zero white box background.
 */
export const BrandLogo: React.FC<{
  className?: string;
  tone?: 'auto' | 'light' | 'dark';
  alt?: string;
}> = ({ className = 'h-9 w-auto', tone = 'auto', alt = 'Palawan Collective' }) => {
  const [variants, setVariants] = useState<TransparentLogoVariants | null>(null);

  useEffect(() => {
    let mounted = true;
    getTransparentLogoVariants().then((res) => {
      if (mounted) setVariants(res);
    });
    return () => {
      mounted = false;
    };
  }, []);

  if (!variants) {
    return (
      <span
        className={`${className} aspect-[2.07/1] inline-block shrink-0 select-none`}
        aria-label={alt}
      />
    );
  }

  if (tone === 'light') {
    return (
      <img
        src={variants.lightInkUrl}
        alt={alt}
        className={`${className} object-contain shrink-0 select-none`}
      />
    );
  }

  if (tone === 'dark') {
    return (
      <img
        src={variants.darkInkUrl}
        alt={alt}
        className={`${className} object-contain shrink-0 select-none`}
      />
    );
  }

  return (
    <>
      <img
        src={variants.darkInkUrl}
        alt={alt}
        className={`${className} object-contain shrink-0 select-none dark:hidden`}
      />
      <img
        src={variants.lightInkUrl}
        alt={alt}
        className={`${className} object-contain shrink-0 select-none hidden dark:block`}
      />
    </>
  );
};

/**
 * White-label Business Emblem: renders custom uploaded/URL logo if configured,
 * or the transparent uniform Palawan Collective mark cleanly without background clutter.
 */
export const VenueLogo: React.FC<{
  config: BusinessConfig;
  size?: 'sm' | 'md' | 'lg';
  tone?: 'auto' | 'light' | 'dark';
}> = ({ config, size = 'md', tone = 'auto' }) => {
  const imgHeight =
    size === 'sm' ? 'h-8 w-auto max-w-[96px]' : size === 'lg' ? 'h-14 w-auto max-w-[160px]' : 'h-10 w-auto max-w-[120px]';

  if (config.logoUrl) {
    return (
      <img
        src={config.logoUrl}
        alt={`${config.name} logo`}
        referrerPolicy="no-referrer"
        className={`${imgHeight} object-contain shrink-0 select-none`}
      />
    );
  }

  return <BrandLogo className={imgHeight} tone={tone} alt={config.name} />;
};

/**
 * Hand-crafted ink/sand/crimson line-art editorial illustrations for menu dishes.
 */
export const MenuIllustration: React.FC<{
  kind: MenuItem['illustrationKey'];
  accentColor?: string;
}> = ({ kind, accentColor = '#B60212' }) => {
  return (
    <svg
      viewBox="0 0 96 72"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="w-full h-full"
      aria-hidden="true"
    >
      <rect width="96" height="72" rx="10" fill="currentColor" fillOpacity="0.04" />
      {kind === 'coffee' && (
        <g stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <path d="M32 24H58L55 54H35L32 24Z" />
          <path d="M58 29H64C66.5 29 68 31 68 33.5C68 36 66.5 38 64 38H57" />
          <path d="M30 57H60" />
          <path d="M40 16C40 14 42 13 42 11" stroke={accentColor} />
          <path d="M48 16C48 14 50 13 50 11" stroke={accentColor} />
          <path d="M34 33H56" strokeOpacity="0.45" />
        </g>
      )}
      {kind === 'bowl' && (
        <g stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <path d="M22 36H74C74 49 63 57 48 57C33 57 22 49 22 36Z" />
          <path d="M36 57H60" />
          <path d="M28 36C31 28 38 25 48 25C58 25 65 28 68 36" strokeOpacity="0.55" />
          <circle cx="43" cy="31" r="3" fill={accentColor} stroke="none" />
          <path d="M53 29L63 18" stroke={accentColor} />
          <path d="M57 32L67 21" strokeOpacity="0.65" />
        </g>
      )}
      {kind === 'pastry' && (
        <g stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <path d="M24 44C24 33 34 24 48 24C62 24 72 33 72 44C72 48 66 51 48 51C30 51 24 48 24 44Z" />
          <path d="M37 26L33 49" strokeOpacity="0.5" />
          <path d="M48 24V51" stroke={accentColor} />
          <path d="M59 26L63 49" strokeOpacity="0.5" />
        </g>
      )}
      {kind === 'drink' && (
        <g stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <path d="M34 22H62L52 43V57H44V43L34 22Z" />
          <path d="M38 57H58" />
          <path d="M51 22L60 12" stroke={accentColor} />
          <circle cx="57" cy="24" r="5" stroke={accentColor} />
        </g>
      )}
      {kind === 'plate' && (
        <g stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <ellipse cx="48" cy="40" rx="26" ry="15" />
          <ellipse cx="48" cy="40" rx="17" ry="9" strokeOpacity="0.45" />
          <circle cx="44" cy="39" r="3.5" fill={accentColor} stroke="none" />
          <path d="M51 37C55 37 58 39 58 41" />
        </g>
      )}
    </svg>
  );
};
