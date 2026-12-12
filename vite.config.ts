/// <reference types="vitest/config" />
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';
import { buildSearchIndex, countSubjects, pickSampleQuestion } from './src/features/exam/catalog';
import { EDITION_FILE_PATTERN, listEditions } from './src/features/exam/editions';
import { buildStaticFiles, renderHomeSnapshot, type EditionData } from './src/seo/staticPages';

const DATA_DIR = fileURLToPath(new URL('./public/data', import.meta.url));
const VIRTUAL_ID = 'virtual:edicoes';
const RESOLVED_ID = '\0' + VIRTUAL_ID;
// Índice da busca de questões: vira um arquivo separado, baixado só quando a busca abre.
const SEARCH_ID = 'virtual:indice-busca';
const RESOLVED_SEARCH_ID = '\0' + SEARCH_ID;

// Gera a lista de edições a partir dos arquivos em public/data, com as matérias
// (quantas questões cada uma tem) e a questão de exemplo da tela inicial.
// Para adicionar uma edição basta colocar o arquivo questoes_oab_<ed>_tipo1.json lá.
function edicoesPlugin(): Plugin {
    return {
        name: 'simu-oab-edicoes',
        resolveId(id) {
            if (id === VIRTUAL_ID) return RESOLVED_ID;
            if (id === SEARCH_ID) return RESOLVED_SEARCH_ID;
        },
        load(id) {
            if (id === RESOLVED_SEARCH_ID) return `export const INDICE = ${JSON.stringify(buildSearchIndex(readEditionData()))};`;
            if (id !== RESOLVED_ID) return;
            const edicoes = listEditions(readdirSync(DATA_DIR));
            if (edicoes.length === 0) {
                throw new Error(`Nenhum arquivo de questões encontrado em ${DATA_DIR}`);
            }
            const data = readEditionData();
            const latest = data.at(-1)!;
            return [
                `export const EDICOES = ${JSON.stringify(edicoes)};`,
                `export const TOTAL_QUESTOES_OFICIAIS = ${data.reduce((total, { questions }) => total + questions.length, 0)};`,
                `export const MATERIAS = ${JSON.stringify(countSubjects(data))};`,
                `export const QUESTAO_EXEMPLO = ${JSON.stringify(pickSampleQuestion(latest.edition, latest.questions))};`,
            ].join('\n');
        },
        configureServer(server) {
            const recarregar = (file: string) => {
                const name = file.split(/[\\/]/).pop() ?? '';
                if (!file.startsWith(DATA_DIR) || !EDITION_FILE_PATTERN.test(name)) return;
                for (const resolved of [RESOLVED_ID, RESOLVED_SEARCH_ID]) {
                    const mod = server.moduleGraph.getModuleById(resolved);
                    if (mod) server.moduleGraph.invalidateModule(mod);
                }
                server.ws.send({ type: 'full-reload' });
            };
            server.watcher.on('add', recarregar);
            server.watcher.on('unlink', recarregar);
            server.watcher.on('change', recarregar);
        },
    };
}

function readEditionData(): EditionData[] {
    return listEditions(readdirSync(DATA_DIR)).map(edition => {
        const file = join(DATA_DIR, `questoes_oab_${edition}_tipo1.json`);
        return { edition, questions: JSON.parse(readFileSync(file, 'utf8')).questoes };
    });
}

// Só no build: põe o texto da tela inicial no index.html e gera /materias/* e o sitemap.xml,
// para o Google ler conteúdo de verdade sem depender do JavaScript (ver src/seo/staticPages.ts).
function seoPlugin(): Plugin {
    let built: ReturnType<typeof buildStaticFiles> | null = null;
    const get = () => (built ??= buildStaticFiles(readEditionData()));
    return {
        name: 'simu-oab-seo',
        apply: 'build',
        transformIndexHtml(html) {
            const marker = '<div id="app"></div>';
            if (!html.includes(marker)) throw new Error('index.html sem <div id="app"></div>');
            return html.replace(marker, `<div id="app">${renderHomeSnapshot(get().catalog)}</div>`);
        },
        generateBundle() {
            for (const [fileName, source] of Object.entries(get().files)) {
                this.emitFile({ type: 'asset', fileName, source });
            }
        },
    };
}

export default defineConfig({
    plugins: [react(), edicoesPlugin(), seoPlugin()],
    resolve: {
        alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
    },
    test: {
        environment: 'jsdom',
        // vmThreads cria o jsdom uma vez por worker, mantendo cada arquivo isolado (~3x mais rápido).
        pool: 'vmThreads',
        globals: true,
        setupFiles: ['./src/test/setup.ts'],
        include: ['src/**/*.test.{ts,tsx}'],
        css: { modules: { classNameStrategy: 'non-scoped' } },
        coverage: {
            provider: 'v8',
            include: ['src/**/*.{ts,tsx}'],
            exclude: ['src/**/*.test.{ts,tsx}', 'src/test/**', 'src/main.tsx', 'src/vite-env.d.ts'],
            reporter: ['text-summary', 'html'],
        },
    },
});
