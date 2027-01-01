import { useId } from 'react';
import type { ProductRef } from './types';

/**
 * Ilustrasi kemasan yang digambar dari data produk, karena aplikasi ini tidak menyimpan foto.
 * Satuan menentukan bentuk; SKU menentukan warna dan motif. Produk yang sama selalu tampil sama.
 */
const COLORS = [
  { field: '#f6d3c8', pack: '#e0452b', label: '#fff4ea', ink: '#3a0d05', pop: '#ffc629' },
  { field: '#cfe0f6', pack: '#1d4ed0', label: '#ffffff', ink: '#0b1d55', pop: '#ffc629' },
  { field: '#d3e6d5', pack: '#12604a', label: '#f4f6dc', ink: '#0a3226', pop: '#f08a2c' },
  { field: '#fbe3a8', pack: '#f0a010', label: '#2a1906', ink: '#ffe9b8', pop: '#e0452b' },
  { field: '#e2d6f4', pack: '#6538bd', label: '#fbeeff', ink: '#2b1160', pop: '#ffc629' },
  { field: '#e4ddd2', pack: '#2b221e', label: '#eccda6', ink: '#2b221e', pop: '#e0452b' },
  { field: '#c9e7e6', pack: '#0c8385', label: '#ffffff', ink: '#06393a', pop: '#f7cf45' },
  { field: '#f5cfde', pack: '#cf3473', label: '#fff1f6', ink: '#4d0a27', pop: '#2b221e' },
] as const;

type Shape = 'pouch' | 'bottle' | 'carton' | 'cups';
const SHAPES: Record<string, Shape> = { pak: 'pouch', botol: 'bottle', kotak: 'carton', slof: 'cups' };

/** Ruang label pada tiap bentuk: x, y, lebar, tinggi. */
const LABELS: Record<Shape, readonly [number, number, number, number]> = {
  pouch: [46, 92, 108, 104], bottle: [56, 128, 88, 88], carton: [40, 84, 100, 112], cups: [57, 146, 86, 78],
};

function seed(text: string): number {
  let hash = 7;
  for (const char of text) hash = (Math.imul(hash, 141) + char.charCodeAt(0)) >>> 0;
  return (hash ^ (hash >>> 15)) >>> 0;
}

const look = (sku: string) => COLORS[seed(sku) % COLORS.length]!;
export const fieldColor = (sku: string) => look(sku).field;

export function Pack({ product, className }: { product: Pick<ProductRef, 'sku' | 'name' | 'unit'>; className?: string }) {
  const id = useId();
  const color = look(product.sku);
  const shape = SHAPES[product.unit.toLowerCase()] ?? 'carton';
  const [x, y, width, height] = LABELS[shape];
  const words = product.name.split(/\s+/).slice(0, 2);
  const textX = x + (shape === 'cups' ? 11 : 7);
  const size = Math.min(25, (width - (shape === 'cups' ? 22 : 14)) / (Math.max(...words.map((word) => word.length), 1) * 0.66));

  return (
    <svg className={`pack ${className ?? ''}`} viewBox="0 0 200 262" aria-hidden="true">
      <ellipse cx="102" cy="250" rx="74" ry="7" fill="#000" opacity=".16" />
      <Body shape={shape} color={color.pack} />
      <clipPath id={id}>{shape === 'cups' ? <path d="M57 146h86l-9 78H66z" /> : <rect x={x} y={y} width={width} height={height} />}</clipPath>
      <g clipPath={`url(#${id})`}>
        <rect x={x} y={y} width={width} height={height} fill={color.label} />
        <Motif kind={(seed(product.sku) >>> 5) % 4} x={x} y={y} width={width} height={height} color={color.pack} pop={color.pop} />
      </g>
      <Light shape={shape} />
      <text y={y + size + 4} fontSize={size} fill={color.ink} className="pack-text">
        {words.map((word, index) => <tspan key={index} x={textX} dy={index === 0 ? 0 : size * 0.95}>{word}</tspan>)}
      </text>
    </svg>
  );
}

function Body({ shape, color }: { shape: Shape; color: string }) {
  switch (shape) {
    case 'pouch':
      return (
        <g fill={color}>
          <path d="M34 30h132v18c6 62 5 128 1 190-44 13-90 13-134 0-4-62-5-128 1-190z" />
          <path d="M34 30h132v18H34z" fill="#000" opacity=".22" />
          <path d="M34 53h132" stroke="#000" strokeOpacity=".25" strokeDasharray="3 4" />
        </g>
      );
    case 'bottle':
      return (
        <g fill={color}>
          <path d="M86 34h28v30c2 16 30 22 30 54v114c0 10-7 17-17 17H73c-10 0-17-7-17-17V118c0-32 28-38 30-54z" />
          <rect x="82" y="10" width="36" height="27" rx="4" fill="#161616" />
        </g>
      );
    case 'carton':
      return (
        <g fill={color}>
          <path d="M40 44h100v204H40z" />
          <path d="M140 44l28-16v202l-28 18z" /><path d="M140 44l28-16v202l-28 18z" fill="#000" opacity=".28" />
          <path d="M40 44l28-16h100l-28 16z" /><path d="M40 44l28-16h100l-28 16z" fill="#fff" opacity=".25" />
        </g>
      );
    case 'cups':
      return (
        <g fill={color}>
          <path d="M56 132h88l-13 110c-20 8-42 8-62 0z" />
          {[0, 1, 2, 3, 4, 5, 6].map((index) => (
            <g key={index}>
              <path d={`M56 ${36 + index * 14}h88l-2 14H58z`} />
              <path d={`M58 ${44 + index * 14}h84l-1 6H59z`} fill="#000" opacity=".28" />
              <rect x="51" y={32 + index * 14} width="98" height="8" rx="4" />
              <rect x="51" y={32 + index * 14} width="98" height="8" rx="4" fill="#fff" opacity=".3" />
            </g>
          ))}
          <rect x="51" y="130" width="98" height="8" rx="4" /><rect x="51" y="130" width="98" height="8" rx="4" fill="#fff" opacity=".3" />
        </g>
      );
  }
}

/** Kilau dan bayangan agar kemasan tidak tampak datar. */
function Light({ shape }: { shape: Shape }) {
  switch (shape) {
    case 'pouch':
      return <><path d="M146 48h20c6 62 5 128 1 190l-24 5c6-64 7-130 3-195z" fill="#000" opacity=".13" /><path d="M40 56h7c-4 60-3 118 0 180l-8-2c-4-60-3-120 1-178z" fill="#fff" opacity=".28" /></>;
    case 'bottle':
      return <><path d="M128 92c9 7 16 15 16 30v110c0 10-7 17-17 17h-9c8-50 10-106 10-157z" fill="#000" opacity=".16" /><path d="M64 112c2-8 6-12 10-16v140h-6c-3-2-4-5-4-9z" fill="#fff" opacity=".3" /></>;
    case 'carton':
      return <path d="M40 44h12v204H40z" fill="#fff" opacity=".14" />;
    case 'cups':
      return <><path d="M126 138h17l-12 104-14 4z" fill="#000" opacity=".14" /><path d="M62 138h9l9 106-8-2z" fill="#fff" opacity=".22" /></>;
  }
}

interface MotifProps { kind: number; x: number; y: number; width: number; height: number; color: string; pop: string }

function Motif({ kind, x, y, width, height, color, pop }: MotifProps) {
  const right = x + width;
  const bottom = y + height;
  if (kind === 0) return <><circle cx={right - 26} cy={bottom - 20} r="34" fill={pop} /><circle cx={right - 62} cy={bottom + 4} r="24" fill={color} /></>;
  if (kind === 1) {
    const cell = width / 4;
    return <>{[0, 1, 2, 3].map((index) => <path key={index} d={`M${x + index * cell} ${bottom}a${cell / 2} ${cell / 2} 0 0 1 ${cell} 0zM${x + index * cell} ${bottom - cell / 2}a${cell / 2} ${cell / 2} 0 0 1 ${cell} 0z`} fill={index % 2 ? pop : color} />)}</>;
  }
  if (kind === 2) return <><path d={`M${x} ${bottom}L${right} ${bottom - 46}V${bottom}z`} fill={color} /><circle cx={x + 20} cy={bottom - 26} r="11" fill={pop} /></>;
  return <><path d={`M${x} ${bottom - 26}q${width / 8}-16 ${width / 4} 0t${width / 4} 0t${width / 4} 0t${width / 4} 0V${bottom}H${x}z`} fill={pop} /><path d={`M${x} ${bottom - 11}q${width / 8}-16 ${width / 4} 0t${width / 4} 0t${width / 4} 0t${width / 4} 0V${bottom}H${x}z`} fill={color} /></>;
}

/** Gambar kecil untuk baris daftar. */
export const Thumb = ({ product }: { product: Pick<ProductRef, 'sku' | 'name' | 'unit'> }) => (
  <span className="thumb" style={{ background: fieldColor(product.sku) }}><Pack product={product} /></span>
);
