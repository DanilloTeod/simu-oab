import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { Icon } from '@/components/Icon/Icon';
import { ThemePicker } from '@/components/ThemePicker/ThemePicker';
import { useAuth } from '@/features/auth/AuthContext';
import styles from './AppLayout.module.css';
import { NAV_ITEMS, type NavItem } from './navigation';
import { OnlineCounter } from './OnlineCounter';

function visible(item: NavItem, user: ReturnType<typeof useAuth>['user']) {
    if (item.requires === 'admin') return Boolean(user?.isAdmin);
    if (item.requires === 'user') return Boolean(user);
    return true;
}

function initials(name: string) {
    return name.split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0]?.toUpperCase()).join('') || 'A';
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

export function AppLayout() {
    const { user, logout } = useAuth();
    const isActive = useIsActive();
    const items = NAV_ITEMS.filter(item => visible(item, user));

    return (
        <div className={styles.shell}>
            <aside className={styles.sidebar} aria-label="Menu principal">
                <Link to="/" className={styles.brand}>
                    <span className={styles.logo} aria-hidden="true">S</span>
                    <span>Simu OAB</span>
                </Link>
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
                        </NavLink>
                    ))}
                </nav>
                <div className={styles.sidebarFooter}>
                    <OnlineCounter />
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
                            <Link to="/entrar" className={styles.loginLink}>Entrar ou criar conta</Link>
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
                    <span className={styles.logo} aria-hidden="true">S</span>
                    <span>Simu OAB</span>
                </Link>
                <div className={styles.mobileActions}>
                    {!user && <Link to="/entrar" className={styles.mobileLogin}>Entrar</Link>}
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
                {/* No celular o menu lateral some: contador e link do código vão para o fim da página. */}
                <div className={styles.mobileMeta}>
                    <OnlineCounter />
                    <a href="https://github.com/DanilloTeod/simu-oab" target="_blank" rel="noopener noreferrer">
                        <Icon name="github" size={16} /> Código no GitHub
                    </a>
                </div>
            </main>

            <nav className={styles.bottomNav} aria-label="Navegação principal">
                {[...items.filter(item => item.requires !== 'admin'), ...(user ? [{ to: '/conta/perfil', label: 'Conta', icon: 'account' as const }] : [])]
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
        </div>
    );
}
