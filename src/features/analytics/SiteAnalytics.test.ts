import { expect, it } from 'vitest';
import { stripQuery } from './SiteAnalytics';

it('tira query string e hash antes de enviar', () => {
    const event = stripQuery({ type: 'pageview', url: 'https://simu-oab.vercel.app/redefinir-senha?token=segredo#x' });
    expect(event.url).toBe('https://simu-oab.vercel.app/redefinir-senha');
});
