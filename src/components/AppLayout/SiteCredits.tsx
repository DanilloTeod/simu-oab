import styles from './AppLayout.module.css';

export function SiteCredits() {
    return (
        <footer className={styles.credits}>
            <p>Projeto em desenvolvimento por <strong>Danillo Teodoro</strong>. Feedbacks e sugestões de melhoria no código são sempre bem-vindos!</p>
            <p>
                Dúvidas ou precisa de suporte?{' '}
                <a href="mailto:simuoabsupport@gmail.com">simuoabsupport@gmail.com</a>
            </p>
        </footer>
    );
}
