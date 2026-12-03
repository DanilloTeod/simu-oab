import { useCallback, useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { DonationButton } from '@/components/Donation/DonationButton';
import { Icon } from '@/components/Icon/Icon';
import { Logo } from '@/components/Logo/Logo';
import { QuestionSearchDialog } from '@/components/QuestionSearch/QuestionSearchDialog';
import { ThemePicker } from '@/components/ThemePicker/ThemePicker';
import { useAuth } from '@/features/auth/AuthContext';
import { initials } from '@/features/auth/session';
import { useHasUnseenNews } from '@/features/novidades/seen';
import { preloadSearchIndex } from '@/features/search/searchIndex';
import styles from './AppLayout.module.css';
import { NAV_ITEMS, type NavItem } from './navigation';
import { OnlineCounter } from './OnlineCounter';

function visible(item: NavItem, user: ReturnType<typeof useAuth>['user']) {
    if (item.requires === 'admin') return Boolean(user?.isAdmin);
    if (item.requires === 'user') return Boolean(user);
    return true;
}

/** O item "Início" fica ativo só em "/" sem o filtro de revisão. */
function useIsActive() {
    const location = useLocation();
    return (item: NavItem) => {
        const [path, query] = item.to.split('?');
        if (query) return location.pathname === path && location.search.includes(query);
        if (path === '/') return location.pathname === '/' && !location.search.includes('modo=revisao');
        return location.pathname.startsWith(path);
    };
}

const isMac = () => typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);

/** Ctrl+K (⌘K no Mac) abre a busca de questões em qualquer tela com o menu. */
function useSearchShortcut(open: () => void) {
    useEffect(() => {
        const onKeyDown = (event: KeyboardEvent) => {
            if ((event.ctrlKey || event.metaKey) && !event.altKey && event.key.toLowerCase() === 'k') {
                event.preventDefault();
                open();
            }
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [open]);
}

export function AppLayout() {
    const { user, logout } = useAuth();
    const isActive = useIsActive();
    const items = NAV_ITEMS.filter(item => visible(item, user));
    const [searchOpen, setSearchOpen] = useState(false);
    const openSearch = useCallback(() => setSearchOpen(true), []);
    useSearchShortcut(openSearch);
    const hasNews = useHasUnseenNews();

    return (
        <div className={styles.shell}>
            <aside className={styles.sidebar} aria-label="Menu principal">
                <Link to="/" className={styles.brand}>
                    <Logo />
                </Link>
                <button
                    type="button"
                    className={styles.searchButton}
                    aria-haspopup="dialog"
                    onClick={openSearch}
                    onMouseEnter={preloadSearchIndex}
                    onFocus={preloadSearchIndex}
                >
                    <Icon name="search" size={18} />
                    <span>Buscar questões</span>
                    <kbd className={styles.shortcut} aria-label={isMac() ? 'Command K' : 'Control K'}>{isMac() ? '⌘K' : 'Ctrl K'}</kbd>
                </button>
                <nav className={styles.nav}>
                    {items.map(item => (
                        <NavLink
                            key={item.to}
                            to={item.to}
                            className={() => `${styles.navLink} ${isActive(item) ? styles.active : ''}`}
                            aria-current={isActive(item) ? 'page' : undefined}
                        >
                            <Icon name={item.icon} />
                            {item.label}
                            {item.to === '/novidades' && hasNews && (
                                <span className={styles.newBadge}>Novo</span>
                            )}
                        </NavLink>
                    ))}
                </nav>
                {!user && (
                    <section className={styles.guestPanel} aria-labelledby="guest-panel-title">
                        <h2 id="guest-panel-title" className={styles.guestTitle}>Com uma conta grátis</h2>
                        <ul className={styles.guestPerks}>
                            <li><Icon name="history" size={16} /> Histórico dos seus simulados</li>
                            <li><Icon name="stats" size={16} /> Acerto por matéria e evolução</li>
                            <li><Icon name="review" size={16} /> Revisão das questões que errou</li>
                        </ul>
                        <Link to="/cadastro" className={styles.loginLink}>Criar conta grátis</Link>
                        <Link to="/entrar" className={styles.guestLogin}>Já tenho conta</Link>
                    </section>
                )}
                <div className={styles.sidebarFooter}>
                    <OnlineCounter />
                    <DonationButton place="menu" />
                    {user ? (
                        <div className={styles.account} role="group" aria-label="Sua conta">
                            <Link to="/conta/perfil" className={styles.accountLink} title={user.name}>
                                <span className={styles.avatar} aria-hidden="true">{initials(user.name)}</span>
                                <span className={styles.accountName}>
                                    <span>{user.name}</span>
                                    <small>Minha conta</small>
                                </span>
                            </Link>
                            <div className={styles.accountActions}>
                                <button
                                    type="button"
                                    className={styles.logoutButton}
                                    aria-label="Sair da conta"
                                    onClick={() => logout('Você saiu da sua conta.')}
                                >
                                    <Icon name="logout" />
                                    Sair
                                </button>
                                <ThemePicker placement="stretch" />
                            </div>
                        </div>
                    ) : (
                        <div className={styles.guest}>
                            <ThemePicker placement="stretch" />
                        </div>
                    )}
                    <a
                        className={styles.github}
                        href="https://github.com/DanilloTeod/simu-oab"
                        target="_blank"
                        rel="noopener noreferrer"
                    >
                        <Icon name="github" size={16} /> Código no GitHub
                    </a>
                </div>
            </aside>

            <header className={styles.mobileHeader}>
                <Link to="/" className={styles.brand}>
                    <Logo />
                </Link>
                <div className={styles.mobileActions}>
                    <button
                        type="button"
                        className={styles.iconButton}
                        aria-label="Buscar questões"
                        aria-haspopup="dialog"
                        onClick={openSearch}
                        onTouchStart={preloadSearchIndex}
                    >
                        <Icon name="search" />
                    </button>
                    {!user && <Link to="/entrar" className={styles.mobileLogin}>Entrar</Link>}
                    <Link
                        to="/novidades"
                        className={styles.iconButton}
                        aria-label={hasNews ? 'Novidades (há novidades)' : 'Novidades'}
                        title="Novidades"
                    >
                        <Icon name="sparkle" />
                        {hasNews && <span className={styles.newDot} aria-hidden="true" />}
                    </Link>
                    {user?.isAdmin && (
                        <Link to="/admin" className={styles.iconButton} aria-label="Admin">
                            <Icon name="admin" />
                        </Link>
                    )}
                    <ThemePicker placement="down" />
                    {user && (
                        <button
                            type="button"
                            className={styles.iconButton}
                            aria-label="Sair da conta"
                            onClick={() => logout('Você saiu da sua conta.')}
                        >
                            <Icon name="logout" />
                        </button>
                    )}
                </div>
            </header>

            <main className={styles.main} id="conteudo">
                <Outlet />
                {/* No celular o menu lateral some: o contador vai para o fim da página. Apoio e GitHub já estão no rodapé. */}
                <div className={styles.mobileMeta}>
                    <OnlineCounter />
                </div>
            </main>

            <nav className={styles.bottomNav} aria-label="Navegação principal">
                {[...items.filter(item => item.requires !== 'admin' && !item.hideOnMobileBar), ...(user ? [{ to: '/conta/perfil', label: 'Conta', icon: 'account' as const }] : [])]
                    .slice(0, 5)
                    .map(item => (
                        <Link
                            key={item.to}
                            to={item.to}
                            className={`${styles.bottomLink} ${isActive(item) ? styles.active : ''}`}
                            aria-current={isActive(item) ? 'page' : undefined}
                        >
                            <Icon name={item.icon} size={20} />
                            <span>{item.short ?? item.label}</span>
                        </Link>
                    ))}
            </nav>

            {searchOpen && <QuestionSearchDialog onClose={() => setSearchOpen(false)} />}
        </div>
    );
}
