import '@testing-library/jest-dom/vitest';

// jsdom has no layout, so it does not provide media queries.
// Scripts in the page run in jsdom's own window, not in Vitest's copy of it.
const pageWindow = globalThis.jsdom?.window;
if (pageWindow) {
  pageWindow.matchMedia = () => ({ matches: false, addEventListener() {} });
}
