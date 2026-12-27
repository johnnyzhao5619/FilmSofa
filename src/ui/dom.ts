export function el<K extends keyof HTMLElementTagNameMap>(tag: K, className = '', text = ''): HTMLElementTagNameMap[K] { const e = document.createElement(tag); if (className) e.className = className; if (text) e.textContent = text; return e; }
export function button(id: string, label: string, action: () => void): HTMLButtonElement { const b = el('button', '', label); b.type = 'button'; b.dataset.focusId = id; b.onclick = action; return b; }
export function symbol(path: string): SVGElement { const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), line = document.createElementNS(icon.namespaceURI, 'path'); icon.setAttribute('viewBox', '0 0 24 24'); icon.setAttribute('aria-hidden', 'true'); line.setAttribute('d', path); icon.append(line); return icon as SVGElement; }
/** 4530 → 1:15:30. */
export function clockTime(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds)), hours = Math.floor(total / 3600), pad = (n: number) => String(n).padStart(2, '0');
  return hours ? `${hours}:${pad(Math.floor(total % 3600 / 60))}:${pad(total % 60)}` : `${Math.floor(total / 60)}:${pad(total % 60)}`;
}
/** Remote directions for lines of controls from top to bottom; Up and Down keep the place in the line. */
export function wire(rows: readonly (readonly HTMLElement[])[]): void {
  const lines = rows.filter(row => row.length), id = (b: HTMLElement | undefined) => b?.dataset.focusId;
  lines.forEach((row, r) => row.forEach((b, i) => {
    const near = (line: readonly HTMLElement[] | undefined) => id(line?.[Math.min(i, line.length - 1)]) ?? id(b)!;
    b.dataset.left = id(row[i - 1]) ?? id(b)!; b.dataset.right = id(row[i + 1]) ?? id(b)!; b.dataset.up = near(lines[r - 1]); b.dataset.down = near(lines[r + 1]);
  }));
}
