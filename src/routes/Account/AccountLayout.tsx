import { NavLink, Outlet } from 'react-router-dom';
import styles from './Account.module.css';

const SECTIONS = [
    { to: 'estatisticas', title: 'Estatísticas', description: 'Desempenho e evolução' },
    { to: 'historico', title: 'Histórico', description: 'Simulados e revisão das questões' },
    { to: 'perfil', title: 'Dados da conta', description: 'Nome, e-mail, tema e notificações' },
    { to: 'senha', title: 'Alterar senha', description: 'Troque sua senha de acesso' },
];

export default function AccountLayout() {
    return (
        <div className={styles.page}>
            <header className={styles.header}>
                <h1 className={styles.title}>Minha conta</h1>
                <p className={styles.subtitle}>Estatísticas, histórico e configurações em um só lugar.</p>
            </header>
            <nav className={styles.tabs} aria-label="Seções da conta">
                {SECTIONS.map(section => (
                    <NavLink key={section.to} to={section.to} className={({ isActive }) => `${styles.tab} ${isActive ? styles.tabActive : ''}`}>
                        <strong>{section.title}</strong>
                        <span>{section.description}</span>
                    </NavLink>
                ))}
            </nav>
            <section className={styles.panel}>
                <Outlet />
            </section>
        </div>
    );
}
