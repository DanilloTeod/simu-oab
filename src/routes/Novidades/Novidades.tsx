import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { NOVIDADES, TIPO_LABEL, type Novidade } from '@/features/novidades/novidades';
import { markSeen, readSeen } from '@/features/novidades/seen';
import styles from './Novidades.module.css';

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

/** "2026-12-03" → "3 de dezembro de 2026" (sem depender do fuso do navegador). */
export function formatDate(iso: string) {
    const [ano, mes, dia] = iso.split('-').map(Number);
    return `${dia} de ${MESES[mes - 1]} de ${ano}`;
}

function groupByDate(items: Novidade[]) {
    const groups: { data: string; items: Novidade[] }[] = [];
    for (const item of items) {
        const last = groups[groups.length - 1];
        if (last?.data === item.data) last.items.push(item);
        else groups.push({ data: item.data, items: [item] });
    }
    return groups;
}

/** Página pública com as atualizações do site, da mais recente para a mais antiga. */
export default function Novidades() {
    // Lê o que já tinha sido visto antes de marcar tudo como visto, para destacar o que é novo nesta visita.
    const [seenBefore] = useState(readSeen);
    useEffect(() => {
        markSeen();
    }, []);

    return (
        <article className={styles.page} aria-labelledby="novidades-title">
            <p className={styles.eyebrow}>Atualizações do site</p>
            <h1 id="novidades-title" className={styles.title}>Novidades</h1>
            <p className={styles.lead}>
                O que mudou no Simu OAB: recursos novos, melhorias e correções nas questões.
            </p>

            <ol className={styles.timeline}>
                {groupByDate(NOVIDADES).map(group => (
                    <li key={group.data} className={styles.day}>
                        <h2 className={styles.date}>
                            <time dateTime={group.data}>{formatDate(group.data)}</time>
                        </h2>
                        <ul className={styles.entries}>
                            {group.items.map(item => {
                                const isNew = seenBefore !== null && item.data > seenBefore;
                                return (
                                    <li key={item.titulo} className={styles.entry}>
                                        <div className={styles.tags}>
                                            <span className={`${styles.tag} ${styles[item.tipo]}`}>{TIPO_LABEL[item.tipo]}</span>
                                            {isNew && <span className={styles.fresh}>Desde sua última visita</span>}
                                        </div>
                                        <h3 className={styles.entryTitle}>{item.titulo}</h3>
                                        <p>{item.texto}</p>
                                        {item.itens && (
                                            <ul className={styles.details}>
                                                {item.itens.map(text => <li key={text}>{text}</li>)}
                                            </ul>
                                        )}
                                        {item.link && (
                                            <Link className={styles.link} to={item.link.to}>{item.link.label}</Link>
                                        )}
                                    </li>
                                );
                            })}
                        </ul>
                    </li>
                ))}
            </ol>

            <p className={styles.footer}>
                Achou um erro numa questão ou tem uma sugestão? Use "Reportar erro" durante a prova ou "Falar com o suporte" no rodapé da <Link to="/">página inicial</Link>.
            </p>
        </article>
    );
}
