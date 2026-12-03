import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getNews, type NewsItem } from '@/api/news';
import { formatNewsDate, TIPO_LABEL } from '@/features/novidades/novidades';
import { markSeen, readSeen } from '@/features/novidades/seen';
import styles from './Novidades.module.css';

function groupByDate(items: NewsItem[]) {
    const groups: { data: string; items: NewsItem[] }[] = [];
    for (const item of items) {
        const last = groups[groups.length - 1];
        if (last?.data === item.data) last.items.push(item);
        else groups.push({ data: item.data, items: [item] });
    }
    return groups;
}

type State =
    | { status: 'loading' }
    | { status: 'error' }
    | { status: 'ready'; items: NewsItem[] };

/** Página pública com as atualizações do site, escritas no painel admin. */
export default function Novidades() {
    // Lê o que já tinha sido visto antes de marcar tudo como visto, para destacar o que é novo nesta visita.
    const [seenBefore] = useState(readSeen);
    const [state, setState] = useState<State>({ status: 'loading' });

    useEffect(() => {
        let alive = true;
        getNews()
            .then(data => {
                if (!alive) return;
                const items = Array.isArray(data?.novidades) ? data.novidades : [];
                setState({ status: 'ready', items });
                markSeen(data?.ultima ?? null);
            })
            .catch(() => alive && setState({ status: 'error' }));
        return () => {
            alive = false;
        };
    }, []);

    return (
        <article className={styles.page} aria-labelledby="novidades-title">
            <p className={styles.eyebrow}>Atualizações do site</p>
            <h1 id="novidades-title" className={styles.title}>Novidades</h1>
            <p className={styles.lead}>
                O que mudou no Simu OAB: recursos novos, melhorias e correções nas questões.
            </p>

            {state.status === 'loading' && <p className={styles.status} role="status">Carregando novidades...</p>}
            {state.status === 'error' && (
                <p className={styles.status} role="alert">Não foi possível carregar as novidades agora. Tente de novo em alguns minutos.</p>
            )}
            {state.status === 'ready' && state.items.length === 0 && (
                <p className={styles.status}>Nenhuma novidade publicada ainda.</p>
            )}

            {state.status === 'ready' && state.items.length > 0 && (
                <ol className={styles.timeline}>
                    {groupByDate(state.items).map(group => (
                        <li key={group.data} className={styles.day}>
                            <h2 className={styles.date}>
                                <time dateTime={group.data}>{formatNewsDate(group.data)}</time>
                            </h2>
                            <ul className={styles.entries}>
                                {group.items.map(item => {
                                    const isNew = seenBefore !== null && item.data > seenBefore;
                                    return (
                                        <li key={item.id} className={styles.entry}>
                                            <div className={styles.tags}>
                                                <span className={`${styles.tag} ${styles[item.tipo]}`}>{TIPO_LABEL[item.tipo]}</span>
                                                {isNew && <span className={styles.fresh}>Desde sua última visita</span>}
                                            </div>
                                            <h3 className={styles.entryTitle}>{item.titulo}</h3>
                                            <p className={styles.text}>{item.texto}</p>
                                            {item.itens.length > 0 && (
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
            )}

            <p className={styles.footer}>
                Achou um erro numa questão ou tem uma sugestão? Use "Reportar erro" durante a prova ou "Falar com o suporte" no rodapé da <Link to="/">página inicial</Link>.
            </p>
        </article>
    );
}
