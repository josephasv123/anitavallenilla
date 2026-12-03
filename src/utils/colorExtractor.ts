function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((x) => x.toString(16).padStart(2, '0'))
      .join('')
  );
}

function colorChannels(hex: string): [number, number, number] | null {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((part) => part + part).join('') : clean;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) return null;
  const value = Number.parseInt(full, 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

function mixColors(first: string, second: string, weight: number): string {
  const a = colorChannels(first);
  const b = colorChannels(second);
  if (!a || !b) return first;
  return rgbToHex(
    a[0] * (1 - weight) + b[0] * weight,
    a[1] * (1 - weight) + b[1] * weight,
    a[2] * (1 - weight) + b[2] * weight
  );
}

function relativeLuminance(hex: string): number {
  const channels = colorChannels(hex);
  if (!channels) return 0;
  const linear = channels.map((channel) => {
    const value = channel / 255;
    return value <= 0.04045 ? value / 12.92 : Math.pow((value + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
}

function contrastRatio(first: string, second: string): number {
  const luminances = [relativeLuminance(first), relativeLuminance(second)].sort((a, b) => b - a);
  return (luminances[0] + 0.05) / (luminances[1] + 0.05);
}

function accessibleColor(color: string, foreground: string, toward: string): string {
  let result = color;
  for (let step = 0; step < 20 && contrastRatio(result, foreground) < 4.5; step++) {
    result = mixColors(result, toward, 0.08);
  }
  return result;
}

export function getAcademyThemeColors(
  color: string,
  theme: 'light' | 'dark'
): Record<string, string> {
  const base = colorChannels(color) ? color : '#7b1e3a';
  const white = '#ffffff';
  const deepWine = '#3d0d20';
  const accessibleBrand = accessibleColor(base, white, '#000000');
  const foreground = theme === 'dark' ? '#2b0a18' : white;
  const buttonColor = accessibleColor(
    mixColors(base, white, theme === 'dark' ? 0.32 : 0.14),
    foreground,
    theme === 'dark' ? white : '#000000'
  );
  const brand = theme === 'dark'
    ? accessibleColor(mixColors(base, white, 0.48), '#17090f', white)
    : accessibleBrand;
  const wine900 = mixColors(accessibleBrand, '#17090f', 0.65);
  const wine800 = mixColors(accessibleBrand, deepWine, 0.38);
  const wine600 = accessibleColor(mixColors(accessibleBrand, white, 0.12), white, '#000000');
  const rose50 = mixColors(base, white, 0.97);
  const rose100 = mixColors(base, white, 0.92);
  const rose200 = mixColors(base, white, 0.82);
  const rose300 = mixColors(base, white, 0.67);
  const rose400 = mixColors(base, white, 0.49);
  const rose500 = mixColors(base, white, 0.31);

  return {
    '--wine-900': wine900,
    '--wine-800': wine800,
    '--wine-700': accessibleBrand,
    '--wine-600': wine600,
    '--rose-50': rose50,
    '--rose-100': rose100,
    '--rose-200': rose200,
    '--rose-300': rose300,
    '--rose-400': rose400,
    '--rose-500': rose500,
    '--rose-600': buttonColor,
    '--primary': buttonColor,
    '--primary-hover': mixColors(buttonColor, theme === 'dark' ? white : '#000000', 0.1),
    '--on-primary': foreground,
    '--brand': brand,
    '--brand-gradient': `linear-gradient(135deg, ${wine800}, ${wine600} 60%, ${accessibleBrand})`,
    '--brand-primary': buttonColor,
    '--brand-secondary': rose500,
    '--brand-primary-rgb': hexToRgbTuple(buttonColor),
    '--brand-secondary-rgb': hexToRgbTuple(rose500),
    '--brand-on-primary': foreground,
  };
}

export function hexToRgbTuple(hex: string): string {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return '123, 30, 58';
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return `${r}, ${g}, ${b}`;
}

export function getContrastingTextColor(hex: string): string {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return '#ffffff';
  const r = ((num >> 16) & 255) / 255;
  const g = ((num >> 8) & 255) / 255;
  const b = (num & 255) / 255;

  const toLinear = (c: number) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  const luminance = 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
  return luminance > 0.44 ? '#0f172a' : '#ffffff';
}

function rgbToHsl(r: number, g: number, b: number): { h: number; s: number; l: number } {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r:
        h = (g - b) / d + (g < b ? 6 : 0);
        break;
      case g:
        h = (b - r) / d + 2;
        break;
      case b:
        h = (r - g) / d + 4;
        break;
    }
    h /= 6;
  }
  return { h: h * 360, s, l };
}

function colorDistance(a: [number, number, number], b: [number, number, number]): number {
  return Math.sqrt(Math.pow(a[0] - b[0], 2) + Math.pow(a[1] - b[1], 2) + Math.pow(a[2] - b[2], 2));
}

export async function processLogoAndExtractPalette(
  file: File
): Promise<{ dataUrl: string; primaryColor: string; secondaryColor: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('No se pudo leer la imagen del logo.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Formato de imagen inválido.'));
      img.onload = () => {
        const maxDim = 320;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));

        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve({
            dataUrl: String(reader.result),
            primaryColor: '#7b1e3a',
            secondaryColor: '#962848',
          });
          return;
        }

        ctx.drawImage(img, 0, 0, w, h);
        const compressedDataUrl = canvas.toDataURL('image/png', 0.9);

        const sampleCanvas = document.createElement('canvas');
        sampleCanvas.width = 64;
        sampleCanvas.height = 64;
        const sCtx = sampleCanvas.getContext('2d');
        if (!sCtx) {
          resolve({
            dataUrl: compressedDataUrl,
            primaryColor: '#7b1e3a',
            secondaryColor: '#962848',
          });
          return;
        }

        sCtx.drawImage(img, 0, 0, 64, 64);
        const { data } = sCtx.getImageData(0, 0, 64, 64);

        const buckets = new Map<string, { r: number; g: number; b: number; weight: number }>();

        for (let i = 0; i < data.length; i += 4) {
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          const a = data[i + 3];
          if (a < 140) continue;

          const { s, l } = rgbToHsl(r, g, b);
          if (l > 0.9 || l < 0.08) continue;

          const qr = Math.round(r / 24) * 24;
          const qg = Math.round(g / 24) * 24;
          const qb = Math.round(b / 24) * 24;
          const key = `${qr},${qg},${qb}`;

          const saturationBoost = 1 + s * 4;
          const existing = buckets.get(key);
          if (existing) {
            existing.r = (existing.r * existing.weight + r * saturationBoost) / (existing.weight + saturationBoost);
            existing.g = (existing.g * existing.weight + g * saturationBoost) / (existing.weight + saturationBoost);
            existing.b = (existing.b * existing.weight + b * saturationBoost) / (existing.weight + saturationBoost);
            existing.weight += saturationBoost;
          } else {
            buckets.set(key, { r, g, b, weight: saturationBoost });
          }
        }

        const sorted = Array.from(buckets.values()).sort((a, b) => b.weight - a.weight);

        if (sorted.length === 0) {
          resolve({
            dataUrl: compressedDataUrl,
            primaryColor: '#7b1e3a',
            secondaryColor: '#962848',
          });
          return;
        }

        const first = sorted[0];
        const primaryRgb: [number, number, number] = [first.r, first.g, first.b];
        const primaryColor = rgbToHex(first.r, first.g, first.b);

        let secondaryColor = primaryColor;
        for (let i = 1; i < sorted.length; i++) {
          const candidate: [number, number, number] = [sorted[i].r, sorted[i].g, sorted[i].b];
          if (colorDistance(primaryRgb, candidate) >= 65) {
            secondaryColor = rgbToHex(candidate[0], candidate[1], candidate[2]);
            break;
          }
        }

        if (secondaryColor === primaryColor) {
          secondaryColor = rgbToHex(
            Math.max(20, first.r * 0.72),
            Math.max(20, first.g * 0.72),
            Math.min(240, first.b * 1.15 + 25)
          );
        }

        resolve({
          dataUrl: compressedDataUrl,
          primaryColor,
          secondaryColor,
        });
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export const BRAND_PRESETS = [
  { name: 'Vino clásico', primary: '#7b1e3a', secondary: '#962848' },
  { name: 'Rosa antiguo', primary: '#8c3150', secondary: '#c76d8d' },
  { name: 'Ciruela', primary: '#64213b', secondary: '#a94769' },
  { name: 'Malva', primary: '#873d5b', secondary: '#cc7898' },
  { name: 'Granate', primary: '#681b34', secondary: '#b84b6c' },
  { name: 'Rosa suave', primary: '#9b3659', secondary: '#d77c9b' },
];
