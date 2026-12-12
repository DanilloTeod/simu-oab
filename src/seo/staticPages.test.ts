import { buildCatalog, buildStaticFiles, escapeHtml, renderComment, renderHomeSnapshot, slugify, type EditionData } from './staticPages';

const q = (id: number, materia: string, extra: Partial<EditionData['questions'][number]> = {}) => ({
    id,
    materia,
    enunciado: `Enunciado ${id} <b>`,
    alternativas: { a: 'A', b: 'B', c: 'C', d: 'D' },
    correta: 'b',
    gabarito: { resumo: `Comentário ${id}`, explicacao: 'Explicação.', alternativas: { a: 'A.', b: 'Correta: B.', c: 'C.', d: 'D.' } },
    ...extra,
});

const DATA: EditionData[] = [
    { edition: '47', questions: [q(1, 'etica'), q(2, 'processotrabalhista'), q(3, 'penal', { anulada: true, correta: null })] },
    { edition: '46', questions: [q(1, 'etica'), q(2, 'processualtrabalho'), q(3, 'etica')] },
];

describe('páginas estáticas para o Google', () => {
    it('gera slugs sem acento', () => {
        expect(slugify('Ética Profissional')).toBe('etica-profissional');
        expect(slugify('Estatuto da Criança e do Adolescente')).toBe('estatuto-da-crianca-e-do-adolescente');
    });

    it('escapa HTML', () => {
        expect(escapeHtml('<a href="x">&\'')).toBe('&lt;a href=&quot;x&quot;&gt;&amp;&#39;');
    });

    it('agrupa matérias com nomes diferentes entre edições e ordena as edições', () => {
        const catalog = buildCatalog(DATA);
        expect(catalog.editions).toEqual(['46', '47']);
        expect(catalog.totalQuestions).toBe(6);
        const trabalho = catalog.subjects.find(subject => subject.key === 'processualtrabalho');
        expect(trabalho).toMatchObject({
            slug: 'direito-processual-do-trabalho',
            total: 2,
            perEdition: [{ edition: '46', count: 1 }, { edition: '47', count: 1 }],
        });
    });

    it('coloca os links das matérias no texto da tela inicial', () => {
        const html = renderHomeSnapshot(buildCatalog(DATA));
        expect(html).toContain('<h1>Simulado OAB 1ª Fase grátis</h1>');
        expect(html).toContain('href="/materias/etica-profissional"');
        expect(html).toContain('46º ao 47º Exame');
    });

    it('gera página por matéria, índice e sitemap', () => {
        const { files } = buildStaticFiles(DATA);
        expect(Object.keys(files).sort()).toEqual([
            'materias/direito-penal/index.html',
            'materias/direito-processual-do-trabalho/index.html',
            'materias/etica-profissional/index.html',
            'materias/index.html',
            'sitemap.xml',
        ]);
        const etica = files['materias/etica-profissional/index.html'];
        expect(etica).toContain('<link rel="canonical" href="https://simu-oab.vercel.app/materias/etica-profissional">');
        expect(etica).toContain('<h1>Questões de Ética Profissional da OAB</h1>');
        expect(etica).toContain('Enunciado 1 &lt;b&gt;');
        expect(etica).toContain('Gabarito: letra B');
        expect(etica).toContain('href="/?modo=materia&amp;materia=etica"');
        expect(files['materias/direito-penal/index.html']).toContain('Questão anulada pela banca.');
        expect(files['sitemap.xml']).toContain('<loc>https://simu-oab.vercel.app/materias/etica-profissional</loc>');
    });

    it('completa a amostra com edições anteriores quando a última tem poucas questões', () => {
        const { files } = buildStaticFiles(DATA);
        const etica = files['materias/etica-profissional/index.html'];
        expect(etica).toContain('do 46º ao 47º Exame');
        expect(etica.match(/<article>/g)).toHaveLength(3);
    });

    it('gera o gabarito comentado com divergência, fonte e ✓/✗ nas alternativas', () => {
        const html = renderComment(q(9, 'civil', {
            correta: 'b',
            gabarito: {
                resumo: 'Resumo <x>',
                explicacao: 'Explicação.',
                lei: { fonte: 'CC, art. 1º', texto: 'Texto da lei' },
                alternativas: { a: 'Errada.', b: 'Correta: certa.', c: 'C.', d: 'D.' },
                divergencia: { curso: 'a', motivo: 'O curso errou.' },
            },
        }));
        expect(html).toContain('Gabarito oficial FGV: letra B. Curso preparatório: letra A.');
        expect(html).toContain('<strong>Por quê:</strong> O curso errou.');
        expect(html).toContain('Resumo &lt;x&gt;');
        expect(html).toContain('<strong>CC, art. 1º:</strong> “Texto da lei”');
        expect(html).toContain('<li>✓ <strong>B</strong> Certa.</li>');
        expect(html).toContain('<li>✗ <strong>A</strong> Errada. (o curso marcou esta)</li>');
    });

    it('renderiza referências e atualização em blocos distintos, com texto e URLs escapados', () => {
        const question = q(9, 'civil');
        const html = renderComment({
            ...question,
            gabarito: {
                ...question.gabarito,
                referencias: [{ titulo: 'Fonte <original>', localizadores: ['Art. 1º'], url: 'https://example.org/?a=1&b=2' }],
                atualizacao: {
                    texto: 'Atualização <posterior>.',
                    referencias: [{ titulo: 'Outro documento', localizadores: [], url: 'javascript:alert(1)' }],
                },
            },
        });
        const [comment, update] = html.split('<aside');
        expect(comment).toContain('href="https://example.org/?a=1&amp;b=2"');
        expect(comment).toContain('Fonte &lt;original&gt;');
        expect(update).toContain('Atualização &lt;posterior&gt;.');
        expect(update).toContain('Referências da atualização');
        expect(update).toContain('<strong>Outro documento</strong>');
        expect(update).not.toContain('javascript:');
    });
});
