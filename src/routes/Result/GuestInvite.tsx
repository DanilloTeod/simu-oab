import { Link } from 'react-router-dom';
import { Icon } from '@/components/Icon/Icon';
import styles from './Result.module.css';

const NEXT = encodeURIComponent('/resultado');

/** Convite para criar a conta, logo depois de ver o resultado sem login. */
export function GuestInvite({ errors }: { errors: number }) {
    const title = errors > 0
        ? `Salve seu desempenho e revise ${errors === 1 ? 'a questão que você errou' : `as ${errors} questões que você errou`}`
        : 'Salve seu desempenho';
    return (
        <section className={styles.invite} aria-labelledby="invite-title">
            <span className={styles.inviteIcon} aria-hidden="true"><Icon name="user-plus" /></span>
            <div className={styles.inviteText}>
                <h2 id="invite-title" className={styles.inviteTitle}>{title}</h2>
                <p className={styles.muted}>
                    Crie sua conta grátis: este simulado entra no seu histórico, as questões erradas vão para a revisão
                    de erros e você acompanha seu acerto por matéria.
                </p>
            </div>
            <div className={styles.inviteActions}>
                <Link className={styles.primaryLink} to={`/cadastro?next=${NEXT}`}>Criar conta grátis</Link>
                <Link className={styles.secondaryLink} to={`/entrar?next=${NEXT}`}>Já tenho conta</Link>
            </div>
        </section>
    );
}
