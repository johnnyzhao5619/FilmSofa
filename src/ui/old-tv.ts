/** The few functions this app uses that the browsers of 2021–2023 TVs (Chrome 76 to 94) do not have yet. Loaded first. */
if (!('at' in Array.prototype)) Object.defineProperty(Array.prototype, 'at', { configurable: true, writable: true, value(this: unknown[], index: number) { return this[index < 0 ? this.length + index : index]; } });
if (!('replaceChildren' in Element.prototype)) Object.defineProperty(Element.prototype, 'replaceChildren', { configurable: true, writable: true, value(this: Element, ...nodes: (Node | string)[]) { while (this.lastChild) this.removeChild(this.lastChild); this.append(...nodes); } });
// The focus router looks for the attribute, so the attribute is enough here.
if (!('inert' in HTMLElement.prototype)) Object.defineProperty(HTMLElement.prototype, 'inert', { configurable: true, get(this: HTMLElement) { return this.hasAttribute('inert'); }, set(this: HTMLElement, value: boolean) { this.toggleAttribute('inert', value); } });
export {};
