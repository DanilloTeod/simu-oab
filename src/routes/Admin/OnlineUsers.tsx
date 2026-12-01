import type { AdminDashboard } from '@/api/types';
import { initials } from '@/features/auth/session';
import { formatDate } from '@/routes/Account/format';
import styles from './Admin.module.css';

export function OnlineUsers({ users }: { users: AdminDashboard['online_users'] }) {
    return (
        <section className={styles.card} aria-labelledby="admin-online-title">
            <div className={styles.sectionHeading}>
                <div>
                    <h2 id="admin-online-title" className={styles.sectionTitle}>Contas online</h2>
                    <p className={styles.sectionHint}>Alunos logados com atividade recente.</p>
                </div>
                <span className={styles.pill}>{users.length}</span>
            </div>
            {users.length === 0 ? (
                <p className={styles.empty}>Nenhuma conta com atividade recente.</p>
            ) : (
                <ul className={styles.onlineList}>
                    {users.map(user => (
                        <li key={user.id}>
                            <span className={styles.avatar} aria-hidden="true">
                                {initials(user.name)}
                                <span className={styles.onlineDot} />
                            </span>
                            <span className={styles.identity}>
                                <strong>{user.name}</strong>
                                <span className={styles.muted}>{user.email}</span>
                            </span>
                            <time className={styles.onlineTime} dateTime={user.last_activity}>Ativo em {formatDate(user.last_activity)}</time>
                        </li>
                    ))}
                </ul>
            )}
        </section>
    );
}
