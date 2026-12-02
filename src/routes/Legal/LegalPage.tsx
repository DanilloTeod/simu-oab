import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import styles from './Legal.module.css';

export const SUPPORT_EMAIL = 'simuoabsupport@gmail.com';
export const LEGAL_UPDATED_AT = '2 de dezembro de 2026';

export function Mail() {
    return <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>;
}

/** Moldura comum das páginas legais: título, data, resumo e links entre elas. */
export function LegalPage({ eyebrow, title, summary, children }: { eyebrow: string; title: string; summary: ReactNode; children: ReactNode }) {
    return (
        <article className={styles.page} aria-labelledby="legal-title">
            <p className={styles.eyebrow}>{eyebrow}</p>
            <h1 id="legal-title" className={styles.title}>{title}</h1>
            <p className={styles.updated}>Última atualização: {LEGAL_UPDATED_AT}</p>
            <div className={styles.summary}>
                <p>Em resumo</p>
                {summary}
            </div>
            {children}
            <nav className={styles.footer} aria-label="Documentos">
                <Link to="/privacidade">Política de privacidade</Link>
                <Link to="/termos">Termos de uso</Link>
                <Link to="/">Voltar para o início</Link>
            </nav>
        </article>
    );
}
