// Páginas estáticas para o Google.
// O app é uma SPA: sem isto, o HTML que o Google baixa chega com um <div id="app"> vazio.
// No build (ver vite.config.ts) estas funções geram:
//   - o texto da tela inicial dentro do <div id="app"> (o React substitui ao carregar);
//   - uma página por matéria em /materias/<slug>, com as questões da edição mais recente;
//   - o índice /materias e o sitemap.xml.
// Sem imports com "@/": o vite.config.ts carrega este arquivo antes do alias existir.
import { getSubjectLabel, normalizeSubject } from '../features/exam/subjects';
import { alternativeText, LETTERS, referenceBibliography, referenceUrl, type CommentReference, type Gabarito } from '../features/exam/comment';

import { SITE_NAME, SITE_URL } from '../config/site';

export { SITE_URL };
const OPTION_KEYS = ['a', 'b', 'c', 'd'] as const;
const MIN_SAMPLE = 5;

export interface SeoQuestion {
    id: number;
    materia: string;
    enunciado: string;
    alternativas: Partial<Record<(typeof OPTION_KEYS)[number], string>>;
    correta: string | null;
    anulada?: boolean;
    gabarito?: Gabarito;
}

export interface EditionData {
    edition: string;
    questions: SeoQuestion[];
}

export interface SubjectEntry {
    key: string;
    label: string;
    slug: string;
    total: number;
    /** Questões por edição, só das edições em que a matéria aparece. */
    perEdition: { edition: string; count: number }[];
}

export interface Catalog {
    editions: string[];
    totalQuestions: number;
    subjects: SubjectEntry[];
}

export function escapeHtml(text: unknown): string {
    return String(text ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

/** "Direito Processual do Trabalho" → "direito-processual-do-trabalho". */
export function slugify(text: string): string {
    return text
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');
}

function isAnnulled(question: SeoQuestion): boolean {
    return Boolean(question.anulada) || !question.correta;
}

/** Edições em ordem crescente, com as matérias agrupadas pelo nome normalizado. */
export function buildCatalog(data: EditionData[]): Catalog {
    const sorted = [...data].sort((a, b) => Number(a.edition) - Number(b.edition));
    const subjects = new Map<string, SubjectEntry>();
    for (const { edition, questions } of sorted) {
        for (const question of questions) {
            const key = normalizeSubject(question.materia);
            if (!key) continue;
            let entry = subjects.get(key);
            if (!entry) {
                const label = getSubjectLabel(key);
                entry = { key, label, slug: slugify(label), total: 0, perEdition: [] };
                subjects.set(key, entry);
            }
            entry.total += 1;
            const last = entry.perEdition.at(-1);
            if (last?.edition === edition) last.count += 1;
            else entry.perEdition.push({ edition, count: 1 });
        }
    }
    return {
        editions: sorted.map(item => item.edition),
        totalQuestions: sorted.reduce((sum, item) => sum + item.questions.length, 0),
        subjects: [...subjects.values()].sort((a, b) => a.label.localeCompare(b.label, 'pt-BR')),
    };
}

function editionRange(editions: string[]): string {
    if (editions.length === 0) return '';
    if (editions.length === 1) return `${editions[0]}º Exame`;
    return `${editions[0]}º ao ${editions.at(-1)}º Exame`;
}

export function subjectPath(subject: SubjectEntry): string {
    return `/materias/${subject.slug}`;
}

// ---------------------------------------------------------------------------
// Tela inicial: conteúdo inicial do <div id="app">

/** Texto da tela inicial no HTML. O React troca tudo isto pela tela de verdade ao carregar. */
export function renderHomeSnapshot(catalog: Catalog): string {
    const range = editionRange(catalog.editions);
    const subjectLinks = catalog.subjects
        .map(subject => `<li><a href="${subjectPath(subject)}">${escapeHtml(subject.label)}</a> <span>(${subject.total} questões)</span></li>`)
        .join('');
    return `<div class="seo-snapshot">
<header>
<p class="seo-brand"><img src="/favicon.svg" width="32" height="32" alt="">${SITE_NAME}</p>
<h1>Simulado OAB 1ª Fase grátis</h1>
<p>Treine para a 1ª fase do Exame de Ordem com provas reais dos últimos exames (${escapeHtml(range)}), com gabarito oficial e comentário em cada questão. São ${catalog.totalQuestions} questões, sem custo.</p>
</header>
<section>
<h2>Três jeitos de praticar</h2>
<ul>
<li><strong>Prova completa:</strong> as 80 questões de uma edição, na ordem original, com o tempo oficial de 5 horas.</li>
<li><strong>Por matéria:</strong> uma disciplina, com questões sorteadas de todas as edições ou de uma só, e tempo proporcional.</li>
<li><strong>Revisar erros:</strong> refaça as questões que você errou até acertar, começando pelas matérias mais fracas.</li>
</ul>
<p>Com uma conta grátis você guarda o histórico, acompanha o acerto por matéria e revisa as questões que errou.</p>
</section>
<section>
<h2>Questões da OAB por matéria</h2>
<ul class="seo-columns">${subjectLinks}</ul>
<p><a href="/materias">Ver todas as matérias</a></p>
</section>
</div>`;
}

// ---------------------------------------------------------------------------
// Páginas estáticas completas (/materias e /materias/<slug>)

const PAGE_STYLE = `
:root{color-scheme:light;--page:#eff6ff;--surface:#fff;--text:#102a43;--muted:#486581;--border:#bfdbfe;--accent:#1d4ed8;--accent-bg:#2563eb;--soft:#dbeafe;--ok:#15803d}
@media (prefers-color-scheme:dark){:root{color-scheme:dark;--page:#0b1220;--surface:#111a2e;--text:#e6edf7;--muted:#a3b3c9;--border:#24324d;--accent:#93b4ff;--accent-bg:#3b6cf0;--soft:#1a2742;--ok:#5fd08a}}
*{box-sizing:border-box}
body{margin:0;background:var(--page);color:var(--text);font:16px/1.6 Inter,system-ui,-apple-system,'Segoe UI',sans-serif}
a{color:var(--accent)}
.top{background:var(--surface);border-bottom:1px solid var(--border)}
.top div{max-width:860px;margin:0 auto;padding:14px 16px;display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap}
.top a.brand{display:inline-flex;align-items:center;gap:10px;font-weight:700;text-decoration:none;color:var(--text)}
main{max-width:860px;margin:0 auto;padding:24px 16px 48px}
h1{font-size:28px;line-height:1.25;margin:8px 0 12px}
h2{font-size:20px;margin:32px 0 12px}
.lead{color:var(--muted);font-size:17px}
.crumbs{font-size:14px;color:var(--muted)}
.cta{display:inline-block;background:var(--accent-bg);color:#fff;text-decoration:none;font-weight:600;padding:10px 18px;border-radius:10px;margin:8px 0}
table{border-collapse:collapse;width:100%;max-width:420px;background:var(--surface);border:1px solid var(--border);border-radius:10px}
th,td{text-align:left;padding:8px 12px;border-bottom:1px solid var(--border)}
.list{list-style:none;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:10px}
.list li{background:var(--surface);border:1px solid var(--border);border-radius:10px;padding:12px 14px}
.list span{display:block;color:var(--muted);font-size:14px}
article{background:var(--surface);border:1px solid var(--border);border-radius:14px;padding:18px;margin:16px 0}
article h3{font-size:15px;margin:0 0 8px;color:var(--muted)}
article ol{list-style:upper-alpha;padding-left:24px}
article li{margin:6px 0}
details{margin-top:10px;background:var(--soft);border-radius:10px;padding:10px 14px}
summary{cursor:pointer;font-weight:600}
.answer{color:var(--ok);font-weight:600}
footer{max-width:860px;margin:0 auto;padding:0 16px 32px;color:var(--muted);font-size:14px}
@media (max-width:600px){h1{font-size:24px}}
`;

interface PageOptions {
    path: string;
    title: string;
    description: string;
    body: string;
    jsonLd?: unknown[];
}

function renderPage({ path, title, description, body, jsonLd = [] }: PageOptions): string {
    const url = `${SITE_URL}${path}`;
    const scripts = jsonLd
        .map(item => `<script type="application/ld+json">${JSON.stringify(item).replace(/</g, '\\u003c')}</script>`)
        .join('\n');
    return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${escapeHtml(title)}</title>
<meta name="description" content="${escapeHtml(description)}">
<meta name="robots" content="index, follow, max-image-preview:large">
<link rel="canonical" href="${url}">
<link rel="icon" type="image/svg+xml" href="/favicon.svg">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="manifest" href="/manifest.webmanifest">
<meta property="og:type" content="website">
<meta property="og:locale" content="pt_BR">
<meta property="og:site_name" content="${SITE_NAME}">
<meta property="og:title" content="${escapeHtml(title)}">
<meta property="og:description" content="${escapeHtml(description)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${SITE_URL}/og-image.jpg">
<meta name="twitter:card" content="summary_large_image">
<style>${PAGE_STYLE}</style>
${scripts}
</head>
<body>
<nav class="top" aria-label="Site"><div><a class="brand" href="/"><img src="/favicon.svg" width="28" height="28" alt="">${SITE_NAME}</a><a href="/">Fazer um simulado grátis</a></div></nav>
<main>
${body}
</main>
<footer><p>${SITE_NAME}: simulados grátis da 1ª fase da OAB com questões de exames anteriores e gabarito comentado.</p></footer>
</body>
</html>
`;
}

function breadcrumbLd(items: { name: string; path: string }[]) {
    return {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: items.map((item, index) => ({
            '@type': 'ListItem',
            position: index + 1,
            name: item.name,
            item: `${SITE_URL}${item.path}`,
        })),
    };
}

export function renderSubjectsIndex(catalog: Catalog): string {
    const range = editionRange(catalog.editions);
    const items = catalog.subjects
        .map(subject => `<li><a href="${subjectPath(subject)}">${escapeHtml(subject.label)}</a><span>${subject.total} questões</span></li>`)
        .join('\n');
    const body = `<p class="crumbs"><a href="/">Início</a> › Matérias</p>
<h1>Questões da OAB por matéria</h1>
<p class="lead">Escolha uma disciplina para ver questões reais da 1ª fase do Exame de Ordem (${escapeHtml(range)}), com gabarito e comentário, e depois treinar com um simulado só daquela matéria.</p>
<a class="cta" href="/?modo=materia">Fazer simulado por matéria</a>
<ul class="list">
${items}
</ul>`;
    return renderPage({
        path: '/materias',
        title: `Questões da OAB por matéria | ${SITE_NAME}`,
        description: `Questões da 1ª fase da OAB separadas por matéria, do ${range}, com gabarito comentado. Treine cada disciplina com simulados grátis.`,
        body,
        jsonLd: [breadcrumbLd([{ name: 'Início', path: '/' }, { name: 'Matérias', path: '/materias' }])],
    });
}

function renderReferences(label: string, references?: CommentReference[]): string {
    if (!references?.length) return '';
    const items = references.map(reference => {
        const title = escapeHtml(reference.titulo);
        const url = referenceUrl(reference.url);
        const name = url ? `<a href="${escapeHtml(url)}">${title}</a>` : `<strong>${title}</strong>`;
        const details = [referenceBibliography(reference), reference.localizadores.join(' · ')]
            .filter(Boolean).map(text => `<p>${escapeHtml(text)}</p>`).join('');
        return `<li>${name}${details}</li>`;
    });
    return `<details><summary>${label} (${items.length})</summary><ul>${items.join('')}</ul></details>`;
}

/**
 * Gabarito comentado em HTML: divergência FGV x curso (quando houver), resumo,
 * explicação, citação legal e uma linha por alternativa.
 */
export function renderComment(question: SeoQuestion): string {
    const gabarito = question.gabarito;
    if (!gabarito) return '';
    const correct = isAnnulled(question) ? '' : String(question.correta ?? '').toLowerCase();
    const curso = gabarito.divergencia?.curso ?? null;
    let html = '';
    if (gabarito.divergencia) {
        const fgv = correct ? `letra ${correct.toUpperCase()}` : 'anulada';
        const course = curso ? `letra ${curso.toUpperCase()}` : 'nenhuma';
        html += `<p class="answer"><strong>Atenção: a FGV e o curso preparatório divergem.</strong> Gabarito oficial FGV: ${fgv}. Curso preparatório: ${course}.</p>`;
        if (gabarito.divergencia.motivo) html += `<p><strong>Por quê:</strong> ${escapeHtml(gabarito.divergencia.motivo)}</p>`;
    }
    html += `<p><strong>${escapeHtml(gabarito.resumo)}</strong></p>`;
    if (gabarito.explicacao) html += `<p>${escapeHtml(gabarito.explicacao)}</p>`;
    if (gabarito.lei) html += `<blockquote><strong>${escapeHtml(gabarito.lei.fonte)}:</strong> “${escapeHtml(gabarito.lei.texto)}”</blockquote>`;
    const items = LETTERS.filter(letter => gabarito.alternativas[letter]).map(letter => {
        const mark = !correct ? '' : letter === correct ? '✓ ' : '✗ ';
        const text = alternativeText(gabarito.alternativas[letter]);
        const tag = curso === letter ? ' (o curso marcou esta)' : '';
        return `<li>${mark}<strong>${letter.toUpperCase()}</strong>${text ? ` ${escapeHtml(text)}` : ''}${tag}</li>`;
    });
    html += `<p><strong>Fundamentação das alternativas</strong></p><ul>${items.join('')}</ul>`;
    html += renderReferences('Referências jurídicas e bibliográficas', gabarito.referencias);
    if (gabarito.atualizacao) {
        html += `<aside aria-label="Atualização posterior à prova"><blockquote><p><strong>Atualização posterior à prova</strong></p><p>${escapeHtml(gabarito.atualizacao.texto)}</p>${renderReferences('Referências da atualização', gabarito.atualizacao.referencias)}</blockquote></aside>`;
    }
    return html;
}

function renderQuestion(question: SeoQuestion, edition: string): string {
    const options = OPTION_KEYS
        .filter(key => question.alternativas[key])
        .map(key => `<li>${escapeHtml(question.alternativas[key])}</li>`)
        .join('');
    const answer = isAnnulled(question)
        ? '<p class="answer">Questão anulada pela banca.</p>'
        : `<p class="answer">Gabarito: letra ${escapeHtml(String(question.correta).toUpperCase())}</p>`;
    const comment = renderComment(question);
    return `<article>
<h3>Questão ${question.id} · ${edition}º Exame de Ordem</h3>
<p>${escapeHtml(question.enunciado)}</p>
<ol>${options}</ol>
<details><summary>Ver gabarito e comentário</summary>${answer}${comment}</details>
</article>`;
}

export function renderSubjectPage(subject: SubjectEntry, catalog: Catalog, data: EditionData[]): string {
    // Questões das edições mais recentes, até juntar pelo menos MIN_SAMPLE (matérias pequenas têm 2 por prova).
    const sample: { edition: string; question: SeoQuestion }[] = [];
    for (const { edition } of [...subject.perEdition].reverse()) {
        if (sample.length >= MIN_SAMPLE) break;
        const questions = data.find(item => item.edition === edition)?.questions ?? [];
        for (const question of questions) {
            if (normalizeSubject(question.materia) === subject.key) sample.push({ edition, question });
        }
    }
    const sampleEditions = [...new Set(sample.map(item => item.edition))];
    const sampleLabel = sampleEditions.length === 1
        ? `do ${sampleEditions[0]}º Exame`
        : `do ${sampleEditions.at(-1)}º ao ${sampleEditions[0]}º Exame`;
    const range = editionRange(subject.perEdition.map(item => item.edition));
    const rows = [...subject.perEdition]
        .reverse()
        .map(item => `<tr><td>${item.edition}º Exame</td><td>${item.count}</td></tr>`)
        .join('');
    const others = catalog.subjects
        .filter(other => other.key !== subject.key)
        .map(other => `<li><a href="${subjectPath(other)}">${escapeHtml(other.label)}</a><span>${other.total} questões</span></li>`)
        .join('\n');
    const label = escapeHtml(subject.label);
    const body = `<p class="crumbs"><a href="/">Início</a> › <a href="/materias">Matérias</a> › ${label}</p>
<h1>Questões de ${label} da OAB</h1>
<p class="lead">${subject.total} questões de ${label} da 1ª fase do Exame de Ordem (${escapeHtml(range)}), com gabarito e comentário. Abaixo estão as questões ${sampleLabel}; no simulado você treina com questões sorteadas de todas as edições.</p>
<a class="cta" href="/?modo=materia&amp;materia=${encodeURIComponent(subject.key)}">Fazer simulado de ${label}</a>
<h2>Quantas questões de ${label} caem na prova</h2>
<table><thead><tr><th>Edição</th><th>Questões</th></tr></thead><tbody>${rows}</tbody></table>
<h2>Questões de ${label} ${sampleLabel}</h2>
${sample.map(item => renderQuestion(item.question, item.edition)).join('\n')}
<p><a class="cta" href="/?modo=materia&amp;materia=${encodeURIComponent(subject.key)}">Treinar ${label} com simulado</a></p>
<h2>Outras matérias</h2>
<ul class="list">
${others}
</ul>`;
    return renderPage({
        path: subjectPath(subject),
        title: `Questões de ${subject.label} OAB 1ª Fase com gabarito | ${SITE_NAME}`,
        description: `${subject.total} questões de ${subject.label} da 1ª fase da OAB (${range}) com gabarito comentado. Veja as questões ${sampleLabel} e faça um simulado grátis da matéria.`,
        body,
        jsonLd: [breadcrumbLd([
            { name: 'Início', path: '/' },
            { name: 'Matérias', path: '/materias' },
            { name: subject.label, path: subjectPath(subject) },
        ])],
    });
}

export function renderSitemap(paths: string[]): string {
    const urls = paths.map(path => `  <url>\n    <loc>${SITE_URL}${path}</loc>\n  </url>`).join('\n');
    return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}

/** Todos os arquivos estáticos gerados no build, por caminho dentro de dist/. */
export function buildStaticFiles(data: EditionData[]): { catalog: Catalog; files: Record<string, string> } {
    const catalog = buildCatalog(data);
    const files: Record<string, string> = {
        'materias/index.html': renderSubjectsIndex(catalog),
    };
    for (const subject of catalog.subjects) {
        files[`materias/${subject.slug}/index.html`] = renderSubjectPage(subject, catalog, data);
    }
    files['sitemap.xml'] = renderSitemap(['/', '/materias', '/privacidade', '/termos', ...catalog.subjects.map(subjectPath)]);
    return { catalog, files };
}
