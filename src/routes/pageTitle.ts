// Título da aba do navegador para cada tela.
// A tela inicial mantém o título de SEO do index.html; as demais usam "<tela> · Simu OAB".

export const HOME_TITLE = 'Simulado OAB 1ª Fase Grátis | Questões por Matéria';
const SITE_NAME = 'Simu OAB';

const TITLES: Record<string, string> = {
    '/simulado': 'Simulado',
    '/resultado': 'Resultado',
    '/ineditas': 'Questões inéditas',
    '/entrar': 'Entrar',
    '/cadastro': 'Criar conta',
    '/recuperar-senha': 'Recuperar senha',
    '/redefinir-senha': 'Redefinir senha',
    '/conta': 'Minha conta',
    '/conta/estatisticas': 'Estatísticas',
    '/conta/historico': 'Histórico',
    '/conta/perfil': 'Perfil',
    '/conta/preferencias': 'Preferências',
    '/conta/senha': 'Segurança',
    '/admin': 'Painel administrativo',
    '/privacidade': 'Política de privacidade',
    '/termos': 'Termos de uso',
    '/avisos': 'Avisos por email',
    '/novidades': 'Novidades',
};

/** Título da aba para um caminho (sem query string). Caminho desconhecido = página 404. */
export function pageTitle(pathname: string): string {
    const path = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
    if (path === '/') return HOME_TITLE;
    const session = /^\/ineditas\/sessao\/[^/]+$/.test(path);
    const title = session ? 'Sessão de questões inéditas' : TITLES[path] ?? 'Página não encontrada';
    return `${title} · ${SITE_NAME}`;
}
