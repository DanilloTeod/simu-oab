import { Link } from 'react-router-dom';
import { LogoMark } from '@/components/Logo/Logo';
import styles from './NotFound.module.css';

export default function NotFound() {
    return (
        <section className={styles.page}>
            <LogoMark size={48} />
            <p className={styles.code}>404</p>
            <h1>Página não encontrada</h1>
            <p className={styles.text}>O endereço que você abriu não existe ou foi movido.</p>
            <Link className={styles.link} to="/">Voltar para o início</Link>
        </section>
    );
}
