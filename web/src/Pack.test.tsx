import { render } from '@testing-library/react';
import { expect, it } from 'vitest';
import { Pack } from './Pack';

const draw = (sku: string, unit: string) => render(<Pack product={{ sku, unit, name: 'Kopi Arabika 250 g' }} />).container.innerHTML.replace(/id="[^"]*"|url\([^)]*\)/g, '');

it('menggambar kemasan yang sama untuk SKU yang sama', () => {
  expect(draw('KOPI-1', 'pak')).toBe(draw('KOPI-1', 'pak'));
});

it('membedakan bentuk menurut satuan dan tetap menggambar satuan yang tidak dikenal', () => {
  expect(draw('KOPI-1', 'pak')).not.toBe(draw('KOPI-1', 'botol'));
  expect(draw('KOPI-1', 'karung')).toContain('Kopi');
});
