const JA_UNITS = [
  '',
  '万',
  '億',
  '兆',
  '京',
  '垓',
  '𥝱',
  '穣',
  '溝',
  '澗',
  '正',
  '載',
  '極',
  '恒河沙',
  '阿僧祇',
  '那由他',
  '不可思議',
  '無量大数',
];

export function formatNumber(value: number, decimals = 1): string {
  if (!Number.isFinite(value)) return '∞';
  if (value < 0) return '-' + formatNumber(-value, decimals);
  if (value < 10000) {
    if (value < 10 && value % 1 !== 0) {
      return value.toFixed(decimals);
    }
    return Math.floor(value).toLocaleString('ja-JP');
  }

  let unitIndex = 0;
  let scaled = value;
  while (scaled >= 10000 && unitIndex < JA_UNITS.length - 1) {
    scaled /= 10000;
    unitIndex++;
  }

  const fixed = scaled >= 100 ? scaled.toFixed(1) : scaled.toFixed(2);
  const clean = fixed.replace(/\.0+$/, '').replace(/(\.\d*[1-9])0+$/, '$1');
  return `${clean}${JA_UNITS[unitIndex]}`;
}

export function formatPps(value: number): string {
  if (value < 10) {
    return value.toFixed(1);
  }
  return formatNumber(value, 1);
}
