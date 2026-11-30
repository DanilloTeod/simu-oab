import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

afterEach(() => {
    cleanup();
    localStorage.clear();
    sessionStorage.clear();
});

// jsdom não implementa a rolagem da página.
window.scrollTo = (() => undefined) as typeof window.scrollTo;
