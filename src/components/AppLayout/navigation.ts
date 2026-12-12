import type { IconName } from '@/components/Icon/Icon';

export interface NavItem {
    to: string;
    label: string;
    icon: IconName;
    /** Só aparece para quem está logado / é admin. */
    requires?: 'user' | 'admin';
    /** Rótulo curto da barra inferior no celular. */
    short?: string;
    /** Fica fora da barra inferior do celular (lá aparece como ícone no topo). */
    hideOnMobileBar?: boolean;
}

export const NAV_ITEMS: NavItem[] = [
    { to: '/', label: 'Início', icon: 'home' },
    { to: '/ineditas', label: 'Questões inéditas', icon: 'pencil', hideOnMobileBar: true },
    { to: '/?modo=revisao', label: 'Revisar erros', icon: 'review', short: 'Revisar' },
    { to: '/conta/estatisticas', label: 'Estatísticas', icon: 'stats', requires: 'user' },
    { to: '/conta/historico', label: 'Histórico', icon: 'history', requires: 'user' },
    { to: '/novidades', label: 'Novidades', icon: 'sparkle', hideOnMobileBar: true },
    { to: '/admin', label: 'Admin', icon: 'admin', requires: 'admin' },
];
