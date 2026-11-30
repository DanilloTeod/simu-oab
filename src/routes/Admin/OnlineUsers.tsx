import type { AdminDashboard } from '@/api/types';
import { formatDate } from '@/routes/Account/format';
import styles from './Admin.module.css';

export function OnlineUsers({ users }: { users: AdminDashboard['online_users'] }) {
    return (
        <section className={styles.section} aria-labelledby="admin-online-title">
            <div className={styles.sectionHeading}>
                <h2 id="admin-online-title" className={styles.sectionTitle}>Contas online</h2>
                <span className={styles.muted}>Atividade recente</span>
            </div>
            {users.length === 0 ? (
                <p className={styles.muted}>Nenhuma conta com atividade recente.</p>
            ) : (
                <ul className={styles.onlineList}>
                    {users.map(user => (
                        <li key={user.id}>
                            <span className={styles.onlineDot} aria-hidden="true" />
                            <strong>{user.name}</strong>
                            <span className={styles.muted}>{user.email}</span>
                            <time dateTime={user.last_activity}>Ativo em {formatDate(user.last_activity)}</time>
                        </li>
                    ))}
                </ul>
            )}
        </section>
    );
}
