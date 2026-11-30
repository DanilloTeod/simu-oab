import { expect, it } from 'vitest';
import { splitComment } from './comment';

it('separa os parágrafos em cada "A alternativa X está"', () => {
    expect(splitComment('Intro. A alternativa A está correta, pois x. A alternativa B está incorreta.')).toEqual([
        { lead: null, body: 'Intro.' },
        { lead: 'A alternativa A está', body: ' correta, pois x.' },
        { lead: 'A alternativa B está', body: ' incorreta.' },
    ]);
});
