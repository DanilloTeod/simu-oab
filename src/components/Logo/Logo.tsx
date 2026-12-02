import styles from './Logo.module.css';

/**
 * Marca do Simu OAB: a balança da Justiça num quadrado arredondado.
 * As cores vêm do tema (fundo = cor de destaque, desenho = contraste), então
 * a marca acompanha todos os temas. O mesmo desenho está em public/favicon.svg.
 */
export function LogoMark({ size = 32, className = '' }: { size?: number; className?: string }) {
    return (
        <svg
            className={`${styles.mark} ${className}`}
            width={size}
            height={size}
            viewBox="0 0 64 64"
            aria-hidden="true"
            focusable="false"
        >
            <rect className={styles.tile} width="64" height="64" rx="16" />
            <rect className={styles.edge} x="1" y="1" width="62" height="62" rx="15" />
            <g className={styles.glyph}>
                <path d="M32 15v31M15 20.5h34M22 48h20" fill="none" strokeWidth="4.5" />
                <path d="M19 21 12.5 33M19 21l6.5 12M45 21l-6.5 12M45 21l6.5 12" fill="none" strokeWidth="2.6" />
                <path d="M10.5 33h17a8.5 8.5 0 0 1-17 0zM36.5 33h17a8.5 8.5 0 0 1-17 0z" stroke="none" />
                <circle cx="32" cy="12.5" r="3.6" stroke="none" />
            </g>
        </svg>
    );
}

/** Marca + nome do site, usada no topo e nas telas de conta. */
export function Logo({ size = 32, className = '' }: { size?: number; className?: string }) {
    return (
        <span className={`${styles.logo} ${className}`}>
            <LogoMark size={size} />
            <span className={styles.name}>Simu OAB</span>
        </span>
    );
}
