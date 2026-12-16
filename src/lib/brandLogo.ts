export const PALAWAN_LOGO_PATH = '/assets/aistudio/2_8e1c94cf.png';

export interface TransparentLogoVariants {
  darkInkUrl: string;
  lightInkUrl: string;
  qrBadgeUrl: string;
}

let cachedPromise: Promise<TransparentLogoVariants> | null = null;

/**
 * Loads /assets/aistudio/2_8e1c94cf.png, crops uneven outer whitespace,
 * fills the canvas backdrop white before drawing so padding never turns black,
 * converts white pixels into smooth anti-aliased RGBA transparency, and returns
 * crisp dark-ink, light-ink, and square QR-badge variants.
 */
export function getTransparentLogoVariants(): Promise<TransparentLogoVariants> {
  if (cachedPromise) return cachedPromise;

  cachedPromise = new Promise<TransparentLogoVariants>((resolve) => {
    if (typeof window === 'undefined') {
      resolve({
        darkInkUrl: PALAWAN_LOGO_PATH,
        lightInkUrl: PALAWAN_LOGO_PATH,
        qrBadgeUrl: PALAWAN_LOGO_PATH,
      });
      return;
    }

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const srcW = img.naturalWidth || img.width;
        const srcH = img.naturalHeight || img.height;
        const srcCanvas = document.createElement('canvas');
        srcCanvas.width = srcW;
        srcCanvas.height = srcH;
        const srcCtx = srcCanvas.getContext('2d', { willReadFrequently: true });
        if (!srcCtx) throw new Error('No 2D context');

        srcCtx.fillStyle = '#FFFFFF';
        srcCtx.fillRect(0, 0, srcW, srcH);
        srcCtx.drawImage(img, 0, 0);
        const { data } = srcCtx.getImageData(0, 0, srcW, srcH);

        // Scan tight bounding box of non-white ink pixels
        let minX = srcW;
        let minY = srcH;
        let maxX = 0;
        let maxY = 0;
        for (let y = 0; y < srcH; y++) {
          for (let x = 0; x < srcW; x++) {
            const idx = (y * srcW + x) * 4;
            if (data[idx] < 240 || data[idx + 1] < 240 || data[idx + 2] < 240) {
              if (x < minX) minX = x;
              if (x > maxX) maxX = x;
              if (y < minY) minY = y;
              if (y > maxY) maxY = y;
            }
          }
        }

        if (maxX <= minX || maxY <= minY) {
          minX = 0;
          minY = 0;
          maxX = srcW - 1;
          maxY = srcH - 1;
        }

        const contentW = maxX - minX + 1;
        const contentH = maxY - minY + 1;
        const pad = Math.round(Math.max(contentW, contentH) * 0.02);

        const targetW = 640;
        const scale = targetW / (contentW + pad * 2);
        const targetH = Math.max(1, Math.round((contentH + pad * 2) * scale));

        const buildColoredVariant = (rVal: number, gVal: number, bVal: number): string => {
          const outCanvas = document.createElement('canvas');
          outCanvas.width = targetW;
          outCanvas.height = targetH;
          const outCtx = outCanvas.getContext('2d', { willReadFrequently: true });
          if (!outCtx) return PALAWAN_LOGO_PATH;

          // CRITICAL: Fill canvas white BEFORE drawing so outer padding has lum=255 -> alpha=0
          outCtx.fillStyle = '#FFFFFF';
          outCtx.fillRect(0, 0, targetW, targetH);
          outCtx.imageSmoothingEnabled = true;
          outCtx.imageSmoothingQuality = 'high';

          outCtx.drawImage(
            srcCanvas,
            minX,
            minY,
            contentW,
            contentH,
            pad * scale,
            pad * scale,
            contentW * scale,
            contentH * scale
          );

          const outData = outCtx.getImageData(0, 0, targetW, targetH);
          const px = outData.data;
          for (let i = 0; i < px.length; i += 4) {
            const lum = 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2];
            const alpha =
              lum >= 242 ? 0 : lum <= 95 ? 255 : Math.round(((242 - lum) / 147) * 255);
            px[i] = rVal;
            px[i + 1] = gVal;
            px[i + 2] = bVal;
            px[i + 3] = alpha;
          }
          outCtx.putImageData(outData, 0, 0);
          return outCanvas.toDataURL('image/png');
        };

        const darkInkUrl = buildColoredVariant(21, 23, 25); // #151719
        const lightInkUrl = buildColoredVariant(247, 242, 234); // #F7F2EA

        const qrCanvas = document.createElement('canvas');
        const qrSize = 256;
        qrCanvas.width = qrSize;
        qrCanvas.height = qrSize;
        const qrCtx = qrCanvas.getContext('2d');
        if (qrCtx) {
          qrCtx.fillStyle = '#FFFFFF';
          qrCtx.beginPath();
          qrCtx.roundRect(0, 0, qrSize, qrSize, 36);
          qrCtx.fill();

          const darkImg = new Image();
          darkImg.onload = () => {
            const innerW = qrSize * 0.84;
            const innerH = innerW * (targetH / targetW);
            qrCtx.drawImage(
              darkImg,
              (qrSize - innerW) / 2,
              (qrSize - innerH) / 2,
              innerW,
              innerH
            );
            resolve({ darkInkUrl, lightInkUrl, qrBadgeUrl: qrCanvas.toDataURL('image/png') });
          };
          darkImg.onerror = () => resolve({ darkInkUrl, lightInkUrl, qrBadgeUrl: darkInkUrl });
          darkImg.src = darkInkUrl;
          return;
        }

        resolve({ darkInkUrl, lightInkUrl, qrBadgeUrl: darkInkUrl });
      } catch {
        resolve({
          darkInkUrl: PALAWAN_LOGO_PATH,
          lightInkUrl: PALAWAN_LOGO_PATH,
          qrBadgeUrl: PALAWAN_LOGO_PATH,
        });
      }
    };
    img.onerror = () => {
      resolve({
        darkInkUrl: PALAWAN_LOGO_PATH,
        lightInkUrl: PALAWAN_LOGO_PATH,
        qrBadgeUrl: PALAWAN_LOGO_PATH,
      });
    };
    img.src = PALAWAN_LOGO_PATH;
  });

  return cachedPromise;
}

if (typeof window !== 'undefined') {
  void getTransparentLogoVariants();
}
