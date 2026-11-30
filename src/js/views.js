import { userState, state } from "./state.js";
import {
    loadQuestions,
    loadEditionQuestions,
    enviarSimulado,
    login,
    cadastrar,
    solicitarRecuperacaoSenha,
    redefinirSenha,
    carregarPerfil,
    carregarEstatisticas,
    carregarErrosPendentes,
    enviarRevisao,
    atualizarPerfil,
    historico,
    carregarPainelAdmin,
    atualizarPresenca,
    criarUsuarioAdmin,
    atualizarPermissaoAdmin,
    editarUsuarioAdmin,
    excluirUsuarioAdmin
} from "./api.js";
import {
    clearFieldErrors,
    confirmAction,
    notify,
    setFieldError,
    withButtonLoading,
} from "./notifications.js";
import {
    formatarTempo,
    iniciarCronometro,
    pararCronometro,
    segundosRestantes,
} from "./timer.js";
import {
    PASSING_PERCENTAGE,
    accuracyLevel,
    buildEvolutionChart,
    formatPercentage,
    mergeSubjects,
} from "./stats.js";
import {
    getCorrectOption,
    getExamSubjects,
    getSubjectLabel,
    getTimerOptions,
    isAnswerCorrect,
    isQuestionAnnulled,
} from "./exam.js";
import {
    REVIEW_SIZE_OPTIONS,
    buildReviewQueue,
    groupPendingSubjects,
} from "./review.js";
import { applySavedTheme, canUsePersonalTheme, setSiteTheme } from "./themes.js";
import {
    clearQuizProgress,
    saveQuizProgress,
} from "./quiz-progress.js";

let adminRefreshTimer = null;

function scrollTop() {
    window.scrollTo({
        top: 0,
        behavior: 'smooth'
    });
}

function resetarTentativa() {
    state.currentIndex = 0;
    state.totalQuestions = 0;
    state.correctAnswers = 0;
    state.currentResultIndex = 0;
    state.arrayAnswers = [];
    userState.correctAnswers = 0;
    userState.questionId = [];
    userState.answers = [];
    pararCronometro();
    state.timerDeadline = null;
    state.timerExpired = false;
    state.quizFinalized = false;
    state.selectedAnswer = null;
    state.answerRevealed = false;
    clearQuizProgress();
}

function finalizarSimulado(tempoEsgotado = false) {
    if (state.quizFinalized) return;

    state.quizFinalized = true;
    state.timerExpired = tempoEsgotado;
    pararCronometro();
    clearQuizProgress();
    if (tempoEsgotado) {
        notify('O tempo acabou. Confira as questões que você conseguiu responder.', 'info');
    }

    if (state.simulationMode === 'review') {
        enviarRevisao(state.arrayAnswers);
    } else {
        enviarSimulado(
            state.arrayAnswers,
            state.correctAnswers,
            state.editionSelected,
            state.totalQuestions
        );
    }
    state.screen = 'RESULT';
    render();
}

const COR_ANULADA = '#f59e0b';
const TEXTO_QUESTAO_ANULADA = 'Esta questão foi anulada pela banca. No Exame da OAB, questões anuladas são pontuadas para todos os candidatos, por isso ela conta como acerto qualquer que seja a alternativa marcada.';
// Questão respondida na posição `index`. Na revisão as questões vêm de
// edições diferentes, então o número sozinho não basta para identificá-la.
function questaoRespondida(questoes, index) {
    const id = userState.questionId[index];
    if (state.simulationMode === 'review') {
        const edicao = String(state.arrayAnswers[index]?.edition);
        return questoes.find(q => q.id === id && q.edicao === edicao);
    }
    return questoes.find(q => q.id === id);
}

function edicaoDaQuestao(questao) {
    return questao?.edicao ?? state.editionSelected;
}

function formatarComentario(texto) {
    if (!texto) return "Gabarito não disponível.";
    let formatado = escaparHTML(texto).replace(/(A alternativa [A-D] está)/gi, '<br><br><strong>$1</strong>');
    return formatado;
}

function escaparHTML(valor) {
    return String(valor ?? '').replace(/[&<>"']/g, caractere => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
    })[caractere]);
}

function mostrarErroDeFormulario(form, message) {
    const texto = String(message || 'Confira os dados informados e tente novamente.');
    if (/email ou senha|credenciais/i.test(texto)) {
        form.querySelector('.form-error')?.remove();
        const error = document.createElement('p');
        error.className = 'form-error';
        error.setAttribute('role', 'alert');
        error.textContent = texto;
        form.prepend(error);
        return;
    }

    const campo = /senha atual/i.test(texto)
        ? form.querySelector('#account-current-password, #password-current')
        : /email/i.test(texto)
        ? form.querySelector('[name="email"], #login-email, #account-email')
        : /senha/i.test(texto)
            ? form.querySelector('#password-new, [name="senha"], #login-password, #register-password')
            : /nome/i.test(texto)
                ? form.querySelector('[name="nome"], #register-name, #account-name')
                : null;

    if (campo) {
        setFieldError(campo, texto);
    } else {
        notify(texto, 'error');
    }
}

function formatarDataHistorico(data) {
    if (!data) return 'Data indisponível';

    const dataConvertida = new Date(data);
    if (Number.isNaN(dataConvertida.getTime())) return 'Data indisponível';

    return dataConvertida.toLocaleString('pt-BR', {
        dateStyle: 'long',
        timeStyle: 'short'
    });
}

function formatarUltimoAcesso(data) {
    return data ? formatarDataHistorico(data) : 'Nunca acessou';
}

function formatarMateria(materia) {
    return getSubjectLabel(materia);
}

function renderQuestaoHistorico(resposta, questoes, numeroQuestao, edicao) {
    const questao = questoes.find(item =>
        Number(item.id) === Number(resposta.question_id) &&
        (!resposta.subject || item.materia === resposta.subject)
    );
    const alternativaMarcada = String(resposta.selected_option || '').toLowerCase();
    const anulada = Boolean(questao) && isQuestionAnnulled(questao);
    const gabarito = getCorrectOption(questao);
    const acertou = gabarito
        ? alternativaMarcada === gabarito
        : Boolean(resposta.is_correct);
    let status = 'history-status-unknown';
    let textoStatus = 'Gabarito indisponível';
    if (anulada) {
        status = 'history-status-annulled';
        textoStatus = 'Anulada';
    } else if (gabarito) {
        status = acertou ? 'history-status-correct' : 'history-status-incorrect';
        textoStatus = acertou ? 'Acertou' : 'Errou';
    }

    let alternativasHTML = '';
    if (questao?.alternativas) {
        alternativasHTML = Object.entries(questao.alternativas).map(([letra, texto]) => {
            const classes = ['history-option'];
            if (letra === gabarito) classes.push('history-option-correct');
            if (letra === alternativaMarcada) classes.push('history-option-selected');

            return `
                <div class="${classes.join(' ')}">
                    <strong>${escaparHTML(letra.toUpperCase())}.</strong>
                    ${escaparHTML(texto)}
                    ${letra === alternativaMarcada ? '<span>Sua resposta</span>' : ''}
                    ${letra === gabarito ? '<span>Gabarito</span>' : ''}
                </div>
            `;
        }).join('');
    }

    return `
        <details class="history-question">
            <summary>
                <span>Questão ${numeroQuestao}</span>
                <span class="history-question-status ${status}">${textoStatus}</span>
            </summary>
            <div class="history-question-content">
                ${questao
                    ? `<p class="history-question-id">${escaparHTML(edicao)}º Exame OAB · Questão original ${escaparHTML(questao.id)} <span>(questão ${numeroQuestao} deste simulado)</span></p>
                       <p class="history-enunciado">${escaparHTML(questao.enunciado)}</p>
                       <div class="history-options">${alternativasHTML}</div>
                       <div class="history-answer-line">
                           <span>Sua resposta: <strong>${escaparHTML(alternativaMarcada.toUpperCase() || '—')}</strong></span>
                           <span>Gabarito: <strong>${escaparHTML(gabarito.toUpperCase() || '—')}</strong></span>
                       </div>
                       <div class="history-comment">
                           <strong>Comentário</strong>
                           <p>${formatarComentario(questao.comentario)}</p>
                       </div>`
                    : `<p class="history-question-id">Questão original ${escaparHTML(resposta.question_id)} <span>(questão ${numeroQuestao} deste simulado)</span></p>
                       <p class="history-unavailable">Não foi possível carregar o enunciado e o gabarito desta questão.</p>
                       <div class="history-answer-line">
                           <span>Sua resposta: <strong>${escaparHTML(alternativaMarcada.toUpperCase() || '—')}</strong></span>
                       </div>`
                }
            </div>
        </details>
    `;
}

function renderSimuladoHistorico(simulado, questoes) {
    const respostas = Array.isArray(simulado.answers) ? simulado.answers : [];
    const edicao = simulado.edition ?? simulado.edicao;
    const acertos = simulado.score ?? simulado.questoes_corretas;
    const total = simulado.total_questions ?? simulado.questoes_totais;
    const materias = [...new Set(respostas.map(resposta => resposta.subject).filter(Boolean))];
    const materiasTexto = materias.length
        ? materias.map(formatarMateria).join(' · ')
        : 'Matéria não identificada';

    return `
        <details class="history-run">
            <summary class="history-run-summary">
                <span class="history-run-summary-main">
                    <span class="history-run-label">Simulado ${escaparHTML(simulado.id)}</span>
                    <span class="history-run-title">${escaparHTML(edicao)}º Exame de Ordem</span>
                    <span class="history-run-subject">${escaparHTML(materiasTexto)}</span>
                    <span class="history-run-date">${escaparHTML(formatarDataHistorico(simulado.submitted_at ?? simulado.data_envio))}</span>
                </span>
                <span class="history-run-summary-meta">
                    <span class="history-score">
                    <strong>${escaparHTML(acertos)} / ${escaparHTML(total)}</strong>
                    <span>acertos</span>
                    </span>
                    <span class="history-run-toggle">
                        <span class="history-run-open-label">Ver questões</span>
                        <span class="history-run-close-label">Ocultar questões</span>
                    </span>
                </span>
            </summary>
            <div class="history-run-content">
                <div class="history-questions">
                    ${respostas.length
                        ? respostas.map((resposta, index) =>
                            renderQuestaoHistorico(resposta, questoes, index + 1, edicao)
                        ).join('')
                        : '<p class="history-unavailable">Este simulado não possui respostas registradas.</p>'
                    }
                </div>
            </div>
        </details>
    `;
}

function contaSecaoAtiva(container, secao) {
    return state.screen === 'ACCOUNT'
        && state.accountSection === secao
        && container.isConnected;
}

async function renderSecaoHistorico(container, pagina = 1) {
    container.innerHTML = '<p class="history-loading" role="status">Carregando seu histórico...</p>';

    try {
        const { items: simulados, pagination } = await historico(pagina);
        if (!contaSecaoAtiva(container, 'history')) return;

        const edicoes = [...new Set(simulados.map(simulado => String(simulado.edition)))];
        const bancos = await Promise.all(edicoes.map(async edicao => {
            try {
                return [edicao, await loadEditionQuestions(edicao)];
            } catch (erro) {
                console.error(`Erro ao carregar as questões do Exame ${edicao}:`, erro);
                return [edicao, []];
            }
        }));
        if (!contaSecaoAtiva(container, 'history')) return;
        const questoesPorEdicao = new Map(bancos);

        container.innerHTML = `
            <div class="account-panel-heading">
                <div>
                    <h2>Histórico de simulados</h2>
                    <p class="card-subtitle">Seus resultados e a revisão das questões respondidas.</p>
                </div>
                <span class="history-count">${pagination.total} ${pagination.total === 1 ? 'simulado' : 'simulados'}</span>
            </div>
            ${simulados.length
                ? `<div class="history-runs">
                       ${simulados.map(simulado => renderSimuladoHistorico(
                           simulado,
                           questoesPorEdicao.get(String(simulado.edition)) || []
                       )).join('')}
                   </div>`
                : '<div class="history-empty"><strong>Nenhum simulado salvo ainda.</strong><p>Quando você concluir um simulado conectado à sua conta, ele aparecerá aqui.</p></div>'
            }
            ${pagination.totalPages > 1
                ? `<nav class="history-pagination" aria-label="Paginação do histórico">
                       <button class="btn-nav-outline" data-history-page="${pagina - 1}" ${pagina <= 1 ? 'disabled' : ''}>← Anterior</button>
                       <span>Página ${pagination.page} de ${pagination.totalPages}</span>
                       <button class="btn-nav-outline" data-history-page="${pagina + 1}" ${pagina >= pagination.totalPages ? 'disabled' : ''}>Próxima →</button>
                   </nav>`
                : ''
            }
        `;
        container.querySelectorAll('[data-history-page]').forEach(botao => {
            botao.addEventListener('click', () => {
                renderSecaoHistorico(container, Number(botao.dataset.historyPage));
                container.scrollIntoView({ behavior: 'smooth', block: 'start' });
            });
        });
    } catch (erro) {
        if (!contaSecaoAtiva(container, 'history')) return;
        renderErroSecaoConta(container, erro, () => renderSecaoHistorico(container, pagina));
    }
}

function renderErroSecaoConta(container, erro, tentarNovamente) {
    if (!localStorage.getItem('token_oab')) {
        state.screen = 'LOGIN';
        render();
        return;
    }

    console.error('Erro ao carregar a seção da conta:', erro);
    container.innerHTML = `
        <div class="history-error">
            <h2>Não foi possível carregar esta seção</h2>
            <p role="alert">${escaparHTML(erro.message || 'Tente novamente em alguns instantes.')}</p>
            <button type="button" class="btn-primary" data-retry>Tentar novamente</button>
        </div>
    `;
    container.querySelector('[data-retry]').addEventListener('click', tentarNovamente);
}

async function renderSecaoEstatisticas(container) {
    container.innerHTML = '<p class="history-loading" role="status">Calculando suas estatísticas...</p>';

    try {
        const dados = await carregarEstatisticas();
        if (!contaSecaoAtiva(container, 'stats')) return;

        const materias = mergeSubjects(dados.subjects);
        const pontos = (Array.isArray(dados.evolution) ? dados.evolution : []).map((item, indice) => ({
            percentage: Number(item.percentage) || 0,
            label: `Simulado ${indice + 1} · ${item.edition}º Exame · ${formatarDataHistorico(item.submitted_at)}`,
        }));
        const numero = valor => Number(valor || 0).toLocaleString('pt-BR');
        const vazio = !dados.completed_simulations;
        const confiaveis = materias.filter(item => item.answered >= 3);
        const melhor = confiaveis[0];
        const pior = confiaveis[confiaveis.length - 1];

        container.innerHTML = `
            <div class="account-panel-heading">
                <div>
                    <h2>Suas estatísticas</h2>
                    <p class="card-subtitle">Acompanhe seu volume de estudo, seus pontos fortes e sua evolução.</p>
                </div>
                ${dados.questions_answered > dados.correct_answers
                    ? '<button type="button" class="btn-primary btn-review-errors" id="btn-stats-review">Revisar erros</button>'
                    : ''}
            </div>
            <div class="stats-summary">
                <div class="stat-tile">
                    <span class="stat-value">${numero(dados.completed_simulations)}</span>
                    <span class="stat-label">${dados.completed_simulations === 1 ? 'simulado concluído' : 'simulados concluídos'}</span>
                </div>
                <div class="stat-tile">
                    <span class="stat-value">${numero(dados.questions_answered)}</span>
                    <span class="stat-label">${dados.questions_answered === 1 ? 'questão resolvida' : 'questões resolvidas'}</span>
                </div>
                <div class="stat-tile stat-tile-accent">
                    <span class="stat-value">${escaparHTML(formatPercentage(dados.overall_accuracy))}</span>
                    <span class="stat-label">taxa de acerto geral</span>
                </div>
            </div>
            ${vazio
                ? '<div class="history-empty"><strong>Você ainda não concluiu nenhum simulado.</strong><p>Faça um simulado logado na sua conta e suas estatísticas aparecem aqui.</p></div>'
                : `
                ${dados.questions_answered >= 10
                    ? `<p class="stats-motivation">Você já resolveu ${numero(dados.questions_answered)} questões — continue assim!</p>`
                    : ''}
                <section class="stats-block" aria-labelledby="stats-subjects-title">
                    <h3 id="stats-subjects-title">Taxa de acerto por disciplina</h3>
                    ${melhor && pior && melhor.key !== pior.key
                        ? `<p class="stats-insight">Ponto forte: <strong>${escaparHTML(melhor.label)}</strong> (${escaparHTML(formatPercentage(melhor.accuracy))}). A reforçar: <strong>${escaparHTML(pior.label)}</strong> (${escaparHTML(formatPercentage(pior.accuracy))}).</p>`
                        : ''}
                    <ul class="subject-bars">
                        ${materias.map(item => `
                            <li>
                                <div class="subject-bar-header">
                                    <span>${escaparHTML(item.label)}</span>
                                    <strong>${escaparHTML(formatPercentage(item.accuracy))} <small>(${item.correct}/${item.answered})</small></strong>
                                </div>
                                <div class="subject-bar" role="img" aria-label="${escaparHTML(item.label)}: ${escaparHTML(formatPercentage(item.accuracy))} de acertos">
                                    <span class="subject-bar-fill level-${accuracyLevel(item.accuracy)}" data-width="${item.accuracy}"></span>
                                </div>
                            </li>
                        `).join('')}
                    </ul>
                </section>
                <section class="stats-block" aria-labelledby="stats-evolution-title">
                    <h3 id="stats-evolution-title">Evolução nos últimos simulados</h3>
                    ${pontos.length
                        ? `${buildEvolutionChart(pontos)}
                           <p class="chart-legend"><span class="legend-line"></span> % de acertos <span class="legend-pass"></span> aprovação (${PASSING_PERCENTAGE}%) · eixo horizontal: ordem dos simulados</p>`
                        : '<p class="history-unavailable">Sem dados suficientes.</p>'}
                </section>`
            }
        `;
        container.querySelectorAll('[data-width]').forEach(barra => {
            barra.style.width = `${Math.min(100, Math.max(0, Number(barra.dataset.width) || 0))}%`;
        });
        container.querySelector('#btn-stats-review')?.addEventListener('click', () => {
            state.simulationMode = 'review';
            state.subject = null;
            state.screen = 'HOME';
            render();
        });
    } catch (erro) {
        if (!contaSecaoAtiva(container, 'stats')) return;
        renderErroSecaoConta(container, erro, () => renderSecaoEstatisticas(container));
    }
}

function formatarResumoMaterias(respostas) {
    const materias = [...new Set(
        (Array.isArray(respostas) ? respostas : [])
            .map(resposta => resposta.subject)
            .filter(Boolean)
    )];
    return materias.length
        ? materias.map(formatarMateria).join(' · ')
        : 'Matéria não identificada';
}

function renderSimuladoAdmin(simulado, questoes) {
    const respostas = Array.isArray(simulado.answers) ? simulado.answers : [];
    return `
        <details class="admin-simulation">
            <summary>
                <span>${escaparHTML(simulado.edition)}º Exame · ${escaparHTML(formatarDataHistorico(simulado.submitted_at))}</span>
                <strong>${escaparHTML(simulado.score)} / ${escaparHTML(simulado.total_questions)}</strong>
            </summary>
            <div class="admin-simulation-content">
                <p>${escaparHTML(formatarResumoMaterias(respostas))}</p>
                <div class="admin-question-list">
                    ${respostas.map((resposta, index) =>
                        renderQuestaoHistorico(resposta, questoes, index + 1, simulado.edition)
                    ).join('') || '<p class="history-unavailable">Sem respostas registradas.</p>'}
                </div>
            </div>
        </details>
    `;
}

function renderUsuariosOnline(usuarios) {
    if (!usuarios.length) {
        return '<p class="history-unavailable">Nenhuma conta com atividade recente.</p>';
    }

    return `<ul class="admin-online-list">
        ${usuarios.map(usuario => `
            <li>
                <strong>${escaparHTML(usuario.name)}</strong>
                <span>${escaparHTML(usuario.email)}</span>
                <time datetime="${escaparHTML(usuario.last_activity)}">Ativo em ${escaparHTML(formatarDataHistorico(usuario.last_activity))}</time>
            </li>
        `).join('')}
    </ul>`;
}

function atualizarResumoPainelAdmin(app, painel) {
    const resumo = painel.summary;
    const valores = {
        students: resumo.total_students,
        simulations: resumo.total_simulations,
        onlineTotal: resumo.online_total,
        onlineStudents: resumo.online_students,
        onlineAnonymous: resumo.online_anonymous,
    };

    for (const [chave, valor] of Object.entries(valores)) {
        const elemento = app.querySelector(`[data-admin-stat="${chave}"]`);
        if (elemento) elemento.textContent = String(valor);
    }

    const notaOnline = app.querySelector('[data-admin-online-note]');
    if (notaOnline) {
        notaOnline.textContent =
            `Online = atividade nos últimos ${Math.round(resumo.online_window_seconds / 60)} minutos. Contagens atualizadas automaticamente.`;
    }

    const listaOnline = app.querySelector('[data-admin-online-users]');
    if (listaOnline) listaOnline.innerHTML = renderUsuariosOnline(painel.online_users);

    for (const estudante of painel.students) {
        const item = app.querySelector(`[data-admin-user="${estudante.id}"]`);
        if (!item) continue;
        const status = item.querySelector('[data-admin-user-status]');
        if (status) status.textContent = estudante.online ? 'Online' : 'Offline';
        const role = item.querySelector('[data-admin-user-role]');
        if (role) role.textContent = estudante.is_admin ? 'Administrador' : 'Estudante';
        const lastAccess = item.querySelector('[data-admin-user-last-access]');
        if (lastAccess) {
            lastAccess.textContent = `Último acesso: ${formatarUltimoAcesso(estudante.last_access)}`;
        }
        const roleButton = item.querySelector('[data-user-action="role"]');
        if (roleButton) {
            roleButton.dataset.userAdmin = String(estudante.is_admin);
            roleButton.textContent = estudante.is_admin
                ? 'Remover administrador'
                : 'Tornar administrador';
        }
    }
}

function agendarAtualizacaoResumoAdmin(app) {
    adminRefreshTimer = window.setTimeout(async () => {
        if (state.screen !== 'ADMIN' || !app.isConnected) return;

        try {
            const painel = await carregarPainelAdmin();
            if (state.screen === 'ADMIN' && app.isConnected) {
                atualizarResumoPainelAdmin(app, painel);
            }
        } catch (erro) {
            console.error('Erro ao atualizar os indicadores do painel administrativo:', erro);
        } finally {
            if (state.screen === 'ADMIN' && app.isConnected) {
                agendarAtualizacaoResumoAdmin(app);
            }
        }
    }, 30_000);
}

async function renderTelaAdmin(app, headerHTML) {
    app.innerHTML = `
        ${headerHTML}
        <section class="card card-result admin-card">
            <div class="history-heading">
                <div>
                    <h1>Painel administrativo</h1>
                    <p class="card-subtitle">Acompanhamento de alunos, simulados e atividade recente.</p>
                </div>
                <button id="btn-admin-home" class="btn-nav-outline">← Início</button>
            </div>
            <p class="history-loading" role="status">Carregando dados administrativos...</p>
        </section>
    `;
    bindHeaderEvents(app);

    try {
        const painel = await carregarPainelAdmin();
        if (state.screen !== 'ADMIN') return;

        const edicoes = [...new Set(
            painel.students.flatMap(estudante =>
                estudante.simulations.map(simulado => String(simulado.edition))
            )
        )];
        const bancos = await Promise.all(edicoes.map(async edicao => {
            try {
                return [edicao, await loadEditionQuestions(edicao)];
            } catch (erro) {
                console.error(`Erro ao carregar as questões do Exame ${edicao}:`, erro);
                return [edicao, []];
            }
        }));
        const questoesPorEdicao = new Map(bancos);
        if (state.screen !== 'ADMIN') return;

        const resumo = painel.summary;
        app.innerHTML = `
            ${headerHTML}
            <section class="card card-result admin-card">
                <div class="history-heading">
                    <div>
                        <h1>Painel administrativo</h1>
                        <p class="card-subtitle">Acompanhamento de alunos, simulados e atividade recente.</p>
                    </div>
                    <div class="history-heading-actions">
                        <button id="btn-admin-home" class="btn-nav-outline">← Início</button>
                        <button id="btn-admin-refresh" class="btn-nav-outline">Atualizar</button>
                    </div>
                </div>
                <p class="admin-online-note" data-admin-online-note>Online = atividade nos últimos ${Math.round(resumo.online_window_seconds / 60)} minutos. Contagens atualizadas automaticamente.</p>
                <div class="admin-stats">
                    <article class="admin-stat"><span>Alunos cadastrados</span><strong data-admin-stat="students">${escaparHTML(resumo.total_students)}</strong></article>
                    <article class="admin-stat"><span>Simulados realizados</span><strong data-admin-stat="simulations">${escaparHTML(resumo.total_simulations)}</strong></article>
                    <article class="admin-stat admin-stat-online-total"><span>Total online</span><strong data-admin-stat="onlineTotal">${escaparHTML(resumo.online_total)}</strong></article>
                    <article class="admin-stat admin-stat-online"><span>Alunos logados online</span><strong data-admin-stat="onlineStudents">${escaparHTML(resumo.online_students)}</strong></article>
                    <article class="admin-stat admin-stat-anonymous"><span>Anônimos online</span><strong data-admin-stat="onlineAnonymous">${escaparHTML(resumo.online_anonymous)}</strong></article>
                </div>
                <section class="admin-online-users" aria-labelledby="admin-online-title">
                    <div class="admin-students-heading">
                        <h2 id="admin-online-title">Contas online</h2>
                        <span>Atividade recente</span>
                    </div>
                    <div data-admin-online-users>${renderUsuariosOnline(painel.online_users)}</div>
                </section>
                <section class="admin-user-create" aria-labelledby="admin-create-title">
                    <h2 id="admin-create-title">Criar conta</h2>
                    <form id="admin-create-user" class="admin-user-form">
                        <label>Nome
                            <input name="nome" type="text" maxlength="120" autocomplete="name" required>
                        </label>
                        <label>Email
                            <input name="email" type="email" maxlength="150" autocomplete="email" required>
                        </label>
                        <label>Senha inicial
                            <input name="senha" type="password" minlength="8" autocomplete="new-password" required>
                        </label>
                        <label class="admin-checkbox-label">
                            <input name="is_admin" type="checkbox">
                            Criar como administrador
                        </label>
                        <button class="btn-primary" type="submit">Criar conta</button>
                    </form>
                    <p class="admin-online-note">A senha inicial deve ser compartilhada com segurança com a pessoa cadastrada.</p>
                </section>
                <div class="admin-students-heading">
                    <h2>Alunos</h2>
                    <span>${painel.students.length} cadastrados</span>
                </div>
                ${painel.students.length
                    ? `<div class="admin-student-list">
                           ${painel.students.map(estudante => `
                               <details class="admin-student" data-admin-user="${estudante.id}">
                                   <summary>
                                       <span class="admin-student-identity">
                                           <strong>${escaparHTML(estudante.name)}</strong>
                                           <span>${escaparHTML(estudante.email)}</span>
                                           <span class="admin-user-badges">
                                               <span data-admin-user-status>${estudante.online ? 'Online' : 'Offline'}</span>
                                               <span data-admin-user-role>${estudante.is_admin ? 'Administrador' : 'Estudante'}</span>
                                           </span>
                                           <span class="admin-user-last-access" data-admin-user-last-access>
                                               Último acesso: ${escaparHTML(formatarUltimoAcesso(estudante.last_access))}
                                           </span>
                                       </span>
                                       <span class="admin-student-count">${estudante.simulations.length} simulados</span>
                                   </summary>
                                   <div class="admin-student-content">
                                       <div class="admin-user-actions">
                                           <button class="btn-nav-outline" type="button" data-user-action="role" data-user-id="${estudante.id}" data-user-admin="${estudante.is_admin}">
                                               ${estudante.is_admin ? 'Remover administrador' : 'Tornar administrador'}
                                           </button>
                                           <button class="btn-nav-outline admin-delete-user" type="button" data-user-action="delete" data-user-id="${estudante.id}" data-user-name="${escaparHTML(estudante.name)}">
                                               Excluir conta
                                           </button>
                                           <details class="admin-user-edit">
                                               <summary>Editar conta</summary>
                                               <form class="admin-user-edit-form" data-user-id="${estudante.id}">
                                                   <label>Nome
                                                       <input name="nome" type="text" maxlength="120" value="${escaparHTML(estudante.name)}" required>
                                                   </label>
                                                   <label>Email
                                                       <input name="email" type="email" maxlength="150" value="${escaparHTML(estudante.email)}" required>
                                                   </label>
                                                   <label>Nova senha (opcional)
                                                       <input name="senha" type="password" minlength="8" autocomplete="new-password">
                                                   </label>
                                                   <button class="btn-nav-outline" type="submit">Salvar alterações</button>
                                               </form>
                                           </details>
                                       </div>
                                       ${estudante.simulations.map(simulado =>
                                           renderSimuladoAdmin(
                                               simulado,
                                               questoesPorEdicao.get(String(simulado.edition)) || []
                                           )
                                       ).join('') ||
                                           '<p class="history-unavailable">Este aluno ainda não realizou simulados.</p>'}
                                   </div>
                               </details>
                           `).join('')}
                       </div>`
                    : '<div class="history-empty">Nenhum aluno cadastrado.</div>'
                }
            </section>
        `;
        bindHeaderEvents(app);
        app.querySelector('#btn-admin-refresh').addEventListener('click', render);
        app.querySelector('#admin-create-user').addEventListener('submit', async event => {
            event.preventDefault();
            const form = event.currentTarget;
            clearFieldErrors(form);
            const dados = new FormData(form);
            const button = form.querySelector('[type="submit"]');
            await withButtonLoading(button, async () => {
                try {
                    await criarUsuarioAdmin({
                        nome: dados.get('nome'),
                        email: dados.get('email'),
                        senha: dados.get('senha'),
                        is_admin: dados.get('is_admin') === 'on',
                    });
                    notify('Conta criada com sucesso.', 'success');
                    render();
                } catch (erro) {
                    mostrarErroDeFormulario(form, erro.message || 'Não foi possível criar a conta.');
                }
            }, 'Criando...');
        });
        app.querySelector('.admin-student-list')?.addEventListener('click', async event => {
            const botao = event.target.closest('[data-user-action]');
            if (!botao) return;

            const id = Number(botao.dataset.userId);
            if (botao.dataset.userAction === 'delete') {
                const confirmou = await confirmAction({
                    title: `Excluir a conta de ${botao.dataset.userName}?`,
                    message: 'Os dados pessoais serão removidos. Os simulados serão mantidos anonimizados, e a conta não poderá mais entrar.',
                    confirmLabel: 'Excluir conta',
                    danger: true,
                });
                if (!confirmou) return;
            }

            await withButtonLoading(botao, async () => {
                try {
                    if (botao.dataset.userAction === 'role') {
                        const isAdmin = botao.dataset.userAdmin !== 'true';
                        await atualizarPermissaoAdmin(id, isAdmin);
                        notify(
                            isAdmin
                                ? 'Permissão de administrador concedida.'
                                : 'Permissão de administrador removida.',
                            'success'
                        );
                    } else if (botao.dataset.userAction === 'delete') {
                        await excluirUsuarioAdmin(id);
                        notify('Conta excluída e dados pessoais anonimizados.', 'success');
                    }
                    render();
                } catch (erro) {
                    notify(erro.message || 'Não foi possível atualizar a conta.', 'error');
                }
            }, botao.dataset.userAction === 'delete' ? 'Excluindo...' : 'Salvando...');
        });
        app.querySelector('.admin-student-list')?.addEventListener('submit', async event => {
            const form = event.target.closest('.admin-user-edit-form');
            if (!form) return;
            event.preventDefault();
            clearFieldErrors(form);

            const dados = new FormData(form);
            const usuario = {
                nome: dados.get('nome'),
                email: dados.get('email'),
            };
            const senha = dados.get('senha');
            if (senha) usuario.senha = senha;

            const button = form.querySelector('[type="submit"]');
            await withButtonLoading(button, async () => {
                try {
                    await editarUsuarioAdmin(Number(form.dataset.userId), usuario);
                    notify('Dados da conta atualizados.', 'success');
                    render();
                } catch (erro) {
                    mostrarErroDeFormulario(form, erro.message || 'Não foi possível atualizar os dados da conta.');
                }
            }, 'Salvando...');
        });
        agendarAtualizacaoResumoAdmin(app);
    } catch (erro) {
        if (state.screen !== 'ADMIN') return;
        console.error('Erro ao carregar painel administrativo:', erro);
        app.innerHTML = `
            ${headerHTML}
            <section class="card admin-card history-error">
                <div class="history-heading">
                    <h1>Painel administrativo indisponível</h1>
                    <button id="btn-admin-home" class="btn-nav-outline">← Início</button>
                </div>
                <p>${escaparHTML(erro.message || 'Não foi possível carregar os dados.')}</p>
                <button id="btn-admin-retry" class="btn-primary">Tentar novamente</button>
            </section>
        `;
        bindHeaderEvents(app);
        app.querySelector('#btn-admin-retry').addEventListener('click', render);
    }
}

// --- FUNÇÃO AUXILIAR: Gera a Navbar discreta no topo direito ---
function getHeaderUsuarioHTML() {
    const estaLogado = Boolean(localStorage.getItem('token_oab'));
    const nomeUsuario = estaLogado
        ? (localStorage.getItem('user_name') || 'Estudante')
        : 'Anônimo';
    const temaAtual = document.documentElement.dataset.theme || 'paper';
    const temas = [
        ['paper', 'Papel', '#fafafa', '#171717'],
        ['mist', 'Névoa', '#f4f4f5', '#52525b'],
        ['ocean', 'Oceano', '#eff6ff', '#2563eb'],
        ['forest', 'Floresta', '#f0fdf4', '#15803d'],
        ['plum', 'Ameixa', '#faf5ff', '#7e22ce'],
        ['sunset', 'Pôr do sol', '#fff7ed', '#c2410c'],
        ['paper-dark', 'Papel escuro', '#171717', '#d4d4d4'],
        ['mist-dark', 'Névoa escura', '#18191e', '#a1a1aa'],
        ['ocean-dark', 'Oceano noturno', '#07111f', '#60a5fa'],
        ['forest-dark', 'Floresta noturna', '#0b1b12', '#4ade80'],
        ['sunset-dark', 'Pôr do sol noturno', '#1d100b', '#fb923c'],
        ...(canUsePersonalTheme() ? [['personal', 'Roxo personalizado', '#120d1b', '#9632ed']] : []),
    ];

    return `
        <header class="top-navbar">
            <div class="navbar-content">
                <div class="settings-menu">
                    <button id="btn-settings" class="btn-theme-toggle" type="button" aria-label="Configurações" aria-expanded="false" aria-controls="settings-panel">
                        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 8.25a3.75 3.75 0 1 0 0 7.5 3.75 3.75 0 0 0 0-7.5Zm8.1 4.98 1.22.95-1.5 2.6-1.46-.52a7.4 7.4 0 0 1-1.47.85l-.24 1.53h-3l-.24-1.53a7.4 7.4 0 0 1-1.47-.85l-1.46.52-1.5-2.6 1.22-.95a7.6 7.6 0 0 1 0-1.7l-1.22-.95 1.5-2.6 1.46.52a7.4 7.4 0 0 1 1.47-.85l.24-1.53h3l.24 1.53c.53.2 1.03.49 1.47.85l1.46-.52 1.5 2.6-1.22.95a7.6 7.6 0 0 1 0 1.7Z"/></svg>
                    </button>
                </div>
                <span class="user-badge"><strong>${escaparHTML(nomeUsuario)}</strong></span>
                <div class="auth-buttons-header">
                    ${estaLogado ? `
                        <button id="btn-account-nav" class="btn-nav-outline ${state.screen === 'ACCOUNT' ? 'is-active' : ''}" ${state.screen === 'ACCOUNT' ? 'aria-current="page"' : ''}>Minha conta</button>
                        ${localStorage.getItem('is_admin') === 'true'
                            ? `<button id="btn-admin-nav" class="btn-nav-outline ${state.screen === 'ADMIN' ? 'is-active' : ''}" ${state.screen === 'ADMIN' ? 'aria-current="page"' : ''}>Admin</button>`
                            : ''
                        }
                        <button id="btn-logout" class="btn-logout-small" title="Sair da conta">Sair</button>
                    ` : `
                        <button id="btn-login-nav" class="btn-nav-outline">Login</button>
                        <button id="btn-register-nav" class="btn-nav-filled">Cadastrar</button>
                    `}
                </div>
            </div>
        </header>
        <button id="settings-backdrop" class="settings-backdrop" type="button" aria-label="Fechar configurações" hidden></button>
        <section id="settings-panel" class="settings-panel" role="dialog" aria-modal="true" aria-label="Configurações" hidden>
            <h2>Tema</h2>
            <div class="theme-options" role="group" aria-label="Escolha um tema">
                ${temas.map(([id, nome, canvas, accent]) => `
                    <button class="theme-option" type="button" data-theme-choice="${id}" aria-pressed="${temaAtual === id}">
                        <span class="theme-swatch" style="--swatch-canvas:${canvas};--swatch-accent:${accent}" aria-hidden="true"></span>
                        <span>${nome}</span>
                    </button>
                `).join('')}
            </div>
        </section>
    `;
}

// --- FUNÇÃO AUXILIAR: Gerencia os cliques da Navbar (Login, Cadastrar, Sair) ---
function bindHeaderEvents(container) {
    const btnSettings = container.querySelector('#btn-settings');
    const settingsPanel = container.querySelector('#settings-panel');
    const settingsBackdrop = container.querySelector('#settings-backdrop');
    const btnLogout = container.querySelector('#btn-logout');
    const btnLogin = container.querySelector('#btn-login-nav');
    const btnRegister = container.querySelector('#btn-register-nav');
    const btnAccount = container.querySelector('#btn-account-nav');
    const btnAccountHome = container.querySelector('#btn-account-home');
    const btnAdmin = container.querySelector('#btn-admin-nav');
    const btnAdminHome = container.querySelector('#btn-admin-home');

    if (btnSettings && settingsPanel && settingsBackdrop) {
        btnSettings.addEventListener('click', () => {
            const abrir = settingsPanel.hidden;
            settingsPanel.hidden = !abrir;
            settingsBackdrop.hidden = !abrir;
            btnSettings.setAttribute('aria-expanded', String(abrir));
        });

        settingsBackdrop.addEventListener('click', () => {
            settingsPanel.hidden = true;
            settingsBackdrop.hidden = true;
            btnSettings.setAttribute('aria-expanded', 'false');
            btnSettings.focus();
        });

        settingsPanel.querySelectorAll('[data-theme-choice]').forEach(button => {
            button.addEventListener('click', () => {
                const tema = button.dataset.themeChoice;
                if (!setSiteTheme(tema)) return;
                settingsPanel.querySelectorAll('[data-theme-choice]').forEach(opcao => {
                    opcao.setAttribute('aria-pressed', String(opcao === button));
                });
            });
        });
    }

    if (btnLogout) {
        btnLogout.addEventListener('click', () => {
            localStorage.removeItem('token_oab');
            localStorage.removeItem('user_name');
            localStorage.removeItem('is_admin');
            localStorage.removeItem('can_use_personal_theme');
            localStorage.removeItem('account_last_activity_at');
            atualizarPresenca().catch(erro => {
                console.error('Erro ao atualizar presença após sair:', erro);
            });
            notify('Você saiu da sua conta.', 'info');
            render();
        });
    }

    if (btnAccount) {
        btnAccount.addEventListener('click', () => {
            state.screen = 'ACCOUNT';
            state.accountSection = 'stats';
            render();
        });
    }

    if (btnAccountHome) {
        btnAccountHome.addEventListener('click', () => {
            state.screen = 'HOME';
            render();
        });
    }

    if (btnAdmin) {
        btnAdmin.addEventListener('click', () => {
            state.screen = 'ADMIN';
            render();
        });
    }

    if (btnAdminHome) {
        btnAdminHome.addEventListener('click', () => {
            state.screen = 'HOME';
            render();
        });
    }

    if (btnLogin) {
        btnLogin.addEventListener('click', () => {
            state.screen = 'LOGIN';
            render();
        });
    }

    if (btnRegister) {
        btnRegister.addEventListener('click', () => {
            state.screen = 'REGISTER';
            render();
        });
    }
}

const SECOES_CONTA = [
    ['stats', 'Estatísticas', 'Desempenho e evolução'],
    ['history', 'Histórico', 'Simulados e revisão das questões'],
    ['profile', 'Dados da conta', 'Nome e e-mail'],
    ['password', 'Alterar senha', 'Troque sua senha de acesso'],
];

function alternarVisibilidadeSenhas(form) {
    const alternador = form.querySelector('[data-toggle-passwords]');
    if (!alternador) return;
    alternador.addEventListener('change', () => {
        form.querySelectorAll('input[data-secret]').forEach(campo => {
            campo.type = alternador.checked ? 'text' : 'password';
        });
    });
}

async function renderSecaoPerfil(container) {
    container.innerHTML = '<p role="status">Carregando seus dados...</p>';

    try {
        const perfil = await carregarPerfil();
        if (!contaSecaoAtiva(container, 'profile')) return;
        const estudante = perfil.estudante || perfil;

        container.innerHTML = `
            <div class="account-panel-heading">
                <div>
                    <h2>Dados da conta</h2>
                    <p class="card-subtitle">Para salvar alterações, confirme sua senha atual.</p>
                </div>
            </div>
            <form id="account-form" class="auth-form account-form">
                <div class="form-group">
                    <label for="account-name">Nome</label>
                    <input type="text" id="account-name" class="input-edicao" maxlength="120" autocomplete="name" value="${escaparHTML(estudante.nome)}" required>
                </div>
                <div class="form-group">
                    <label for="account-email">E-mail</label>
                    <input type="email" id="account-email" class="input-edicao" maxlength="150" autocomplete="email" value="${escaparHTML(estudante.email)}" required>
                </div>
                <div class="form-group">
                    <label for="account-current-password">Senha atual</label>
                    <input type="password" id="account-current-password" class="input-edicao" autocomplete="current-password" data-secret required>
                </div>
                <label class="show-password"><input type="checkbox" data-toggle-passwords> Mostrar senha</label>
                <button class="btn-primary btn-full" type="submit">Salvar alterações</button>
            </form>
        `;

        const form = container.querySelector('#account-form');
        alternarVisibilidadeSenhas(form);
        form.addEventListener('input', () => clearFieldErrors(form));
        form.addEventListener('submit', async event => {
            event.preventDefault();
            const payload = {
                nome: form.querySelector('#account-name').value.trim(),
                email: form.querySelector('#account-email').value.trim(),
                senha_atual: form.querySelector('#account-current-password').value,
            };

            await withButtonLoading(form.querySelector('[type="submit"]'), async () => {
                try {
                    await atualizarPerfil(payload);
                    notify('Seus dados foram atualizados.', 'success');
                    render();
                } catch (erro) {
                    mostrarErroDeFormulario(form, erro.message || 'Não foi possível atualizar sua conta.');
                }
            }, 'Salvando...');
        });
    } catch (erro) {
        if (!contaSecaoAtiva(container, 'profile')) return;
        renderErroSecaoConta(container, erro, () => renderSecaoPerfil(container));
    }
}

function renderSecaoSenha(container) {
    container.innerHTML = `
        <div class="account-panel-heading">
            <div>
                <h2>Alterar senha</h2>
                <p class="card-subtitle">Use pelo menos 8 caracteres e evite senhas óbvias. Ao trocar, os outros dispositivos precisarão entrar novamente.</p>
            </div>
        </div>
        <form id="password-form" class="auth-form account-form">
            <div class="form-group">
                <label for="password-current">Senha atual</label>
                <input type="password" id="password-current" class="input-edicao" autocomplete="current-password" data-secret required>
            </div>
            <div class="form-group">
                <label for="password-new">Nova senha</label>
                <input type="password" id="password-new" class="input-edicao" minlength="8" maxlength="128" autocomplete="new-password" data-secret required>
            </div>
            <div class="form-group">
                <label for="password-confirm">Confirme a nova senha</label>
                <input type="password" id="password-confirm" class="input-edicao" minlength="8" maxlength="128" autocomplete="new-password" data-secret required>
            </div>
            <label class="show-password"><input type="checkbox" data-toggle-passwords> Mostrar senhas</label>
            <button class="btn-primary btn-full" type="submit">Alterar senha</button>
        </form>
    `;

    const form = container.querySelector('#password-form');
    alternarVisibilidadeSenhas(form);
    form.addEventListener('input', () => clearFieldErrors(form));
    form.addEventListener('submit', async event => {
        event.preventDefault();
        const atual = form.querySelector('#password-current').value;
        const nova = form.querySelector('#password-new').value;
        const confirmacao = form.querySelector('#password-confirm').value;
        if (nova !== confirmacao) {
            mostrarErroDeFormulario(form, 'As novas senhas não conferem.');
            return;
        }
        if (nova === atual) {
            mostrarErroDeFormulario(form, 'A nova senha deve ser diferente da senha atual.');
            return;
        }

        await withButtonLoading(form.querySelector('[type="submit"]'), async () => {
            try {
                await atualizarPerfil({ senha_atual: atual, nova_senha: nova });
                notify('Senha alterada com sucesso.', 'success');
                form.reset();
            } catch (erro) {
                mostrarErroDeFormulario(form, erro.message || 'Não foi possível alterar a senha.');
            }
        }, 'Salvando...');
    });
}

function renderTelaConta(app, headerHTML) {
    if (!SECOES_CONTA.some(([id]) => id === state.accountSection)) {
        state.accountSection = 'stats';
    }

    app.innerHTML = `
        ${headerHTML}
        <section class="card account-card">
            <div class="history-heading">
                <div>
                    <h1>Minha conta</h1>
                    <p class="card-subtitle">Estatísticas, histórico e configurações em um só lugar.</p>
                </div>
                <button id="btn-account-home" class="btn-nav-outline">← Início</button>
            </div>
            <div class="account-layout">
                <nav class="account-nav" aria-label="Seções da conta">
                    ${SECOES_CONTA.map(([id, titulo, descricao]) => `
                        <button type="button" class="account-nav-item" data-account-section="${id}">
                            <strong>${titulo}</strong>
                            <span>${descricao}</span>
                        </button>
                    `).join('')}
                </nav>
                <div id="account-panel" class="account-panel" tabindex="-1"></div>
            </div>
        </section>
    `;
    bindHeaderEvents(app);

    const painel = app.querySelector('#account-panel');
    const botoes = app.querySelectorAll('[data-account-section]');
    const abrirSecao = (secao, moverFoco = false) => {
        state.accountSection = secao;
        botoes.forEach(botao => {
            const ativo = botao.dataset.accountSection === secao;
            botao.classList.toggle('is-active', ativo);
            if (ativo) botao.setAttribute('aria-current', 'page');
            else botao.removeAttribute('aria-current');
        });
        if (secao === 'stats') renderSecaoEstatisticas(painel);
        else if (secao === 'history') renderSecaoHistorico(painel);
        else if (secao === 'profile') renderSecaoPerfil(painel);
        else renderSecaoSenha(painel);
        if (moverFoco) painel.focus({ preventScroll: true });
    };

    botoes.forEach(botao => {
        botao.addEventListener('click', () => abrirSecao(botao.dataset.accountSection, true));
    });
    abrirSecao(state.accountSection);
}

export function render() {
    applySavedTheme();
    if (adminRefreshTimer !== null) {
        window.clearTimeout(adminRefreshTimer);
        adminRefreshTimer = null;
    }
    const app = document.getElementById('app');
    // O antigo histórico agora vive dentro de "Minha conta".
    if (state.screen === 'HISTORY') {
        state.screen = 'ACCOUNT';
        state.accountSection = 'history';
    }
    app.classList.toggle('history-screen', state.screen === 'ACCOUNT' || state.screen === 'ADMIN');
    const headerHTML = getHeaderUsuarioHTML();

    // --- TELA: HOME ---
    if (state.screen === 'HOME') {
        app.innerHTML = `
            ${headerHTML}

            <div class="card">
                <h1>Simulados OAB — 1ª Fase</h1>
                <p><strong>Escolha como deseja praticar</strong></p>

                <div class="simulation-mode-switch" role="group" aria-label="Tipo de simulado">
                    <button class="simulation-mode-option" type="button" data-simulation-mode="full" aria-pressed="${state.simulationMode === 'full'}">
                        Prova completa <span>80 questões</span>
                    </button>
                    <button class="simulation-mode-option" type="button" data-simulation-mode="subject" aria-pressed="${state.simulationMode === 'subject'}">
                        Por matéria <span>Questões da matéria escolhida</span>
                    </button>
                    <button class="simulation-mode-option" type="button" data-simulation-mode="review" aria-pressed="${state.simulationMode === 'review'}">
                        Revisar erros <span>Refaça as questões que você errou</span>
                    </button>
                </div>
                <p id="simulation-mode-help" class="simulation-mode-help"></p>

                <div class="edicao-container" id="edition-selection">
                    <label for="edicao" class="label-edicao">Edição da Prova: </label>
                    <select class="input-edicao" id="edicao" name="edicao">
                        <option value="39">39° Exame de Ordem Unificado</option>
                        <option value="40">40° Exame de Ordem Unificado</option>
                        <option value="41">41° Exame de Ordem Unificado</option>
                        <option value="42">42° Exame de Ordem Unificado</option>
                        <option value="43">43° Exame de Ordem Unificado</option>
                        <option value="44">44° Exame de Ordem Unificado</option>
                        <option value="45">45° Exame de Ordem Unificado</option>
                        <option value="46">46° Exame de Ordem Unificado</option>
                        <option value="47">47° Exame de Ordem Unificado</option>
                    </select>
                </div>
                <div class="subject-selection" id="subject-selection">
                    <label for="subject">Matéria</label>
                    <select class="input-edicao" id="subject" name="subject" disabled>
                        <option value="">Carregando matérias...</option>
                    </select>
                </div>
                <div class="review-selection" id="review-selection" hidden>
                    <p class="review-status" id="review-status" role="status"></p>
                    <label for="review-subject">Matéria</label>
                    <select class="input-edicao" id="review-subject" disabled>
                        <option value="">Carregando seus erros...</option>
                    </select>
                    <label for="review-size">Quantidade de questões</label>
                    <select class="input-edicao" id="review-size">
                        ${REVIEW_SIZE_OPTIONS.map(size => `
                            <option value="${size ?? 'all'}">${size ? `Até ${size} questões` : 'Todas as pendentes'}</option>
                        `).join('')}
                    </select>
                </div>
                <div class="timer-selection" id="timer-selection">
                    <label for="timer-duration">Tempo do simulado</label>
                    <select class="input-edicao" id="timer-duration" aria-describedby="timer-duration-help">
                    </select>
                    <p id="timer-duration-help"></p>
                </div>
                <button id="btn-iniciar" class="btn-primary" disabled>Iniciar simulado</button>
            </div>

            <section class="seo-content" aria-labelledby="sobre-simulado">
                <h2 id="sobre-simulado">Prepare-se para a 1ª fase do Exame de Ordem</h2>
                <p>Pratique para a prova da OAB com questões de exames anteriores. Escolha a prova completa com 80 questões ou um simulado por matéria, e selecione a edição desejada.</p>
                <h3>Como funciona o simulado</h3>
                <p>Responda às questões da edição escolhida, use o cronômetro opcional e confira seu desempenho ao concluir. Na modalidade por matéria, todas as disciplinas disponíveis naquela edição podem ser selecionadas.</p>
            </section>
        `;

        // Ativa os eventos da Navbar
        bindHeaderEvents(app);

        const start = app.querySelector('#btn-iniciar');
        const edition = app.querySelector('#edicao');
        const timerDuration = app.querySelector('#timer-duration');
        const subjectSelection = app.querySelector('#subject-selection');
        const subjectSelect = app.querySelector('#subject');
        const modeHelp = app.querySelector('#simulation-mode-help');
        const timerHelp = app.querySelector('#timer-duration-help');
        const modeOptions = app.querySelectorAll('[data-simulation-mode]');
        const editionSelection = app.querySelector('#edition-selection');
        const timerSelection = app.querySelector('#timer-selection');
        const reviewSelection = app.querySelector('#review-selection');
        const reviewStatus = app.querySelector('#review-status');
        const reviewSubject = app.querySelector('#review-subject');
        const reviewSize = app.querySelector('#review-size');
        let subjectLoadVersion = 0;
        let reviewLoadVersion = 0;
        let pendingQuestions = null;

        reviewSize.value = state.reviewSize === null ? 'all' : String(state.reviewSize);

        edition.value = state.editionSelected;

        const atualizarOpcoesDeTempo = () => {
            const fullExam = state.simulationMode === 'full';
            const selectedValue = state.timerDurationMinutes === null
                ? 'none'
                : String(state.timerDurationMinutes);
            const options = getTimerOptions(state.simulationMode).map(option => [
                option.minutes === null ? 'none' : String(option.minutes),
                option.label,
            ]);

            timerDuration.innerHTML = options.map(([value, label]) =>
                `<option value="${value}">${label}</option>`
            ).join('');
            timerDuration.value = options.some(([value]) => value === selectedValue)
                ? selectedValue
                : (fullExam ? '300' : 'none');
            state.timerDurationMinutes = timerDuration.value === 'none'
                ? null
                : Number(timerDuration.value);
            const review = state.simulationMode === 'review';
            subjectSelection.hidden = fullExam || review;
            editionSelection.hidden = review;
            timerSelection.hidden = review;
            reviewSelection.hidden = !review;
            if (review) state.timerDurationMinutes = null;
            start.textContent = review ? 'Iniciar revisão' : 'Iniciar simulado';
            modeHelp.textContent = review
                ? 'Refaça as questões que você errou nos simulados, começando pelas matérias com menor taxa de acerto. Acertou na revisão? A questão sai da lista.'
                : fullExam
                ? 'Responda às 80 questões da edição escolhida, na ordem original da prova.'
                : 'Escolha uma das matérias disponíveis nesta edição para responder às questões correspondentes.';
            timerHelp.textContent = fullExam
                ? 'A prova oficial tem 80 questões e duração de até 5 horas.'
                : 'A média proporcional é 30 minutos para 8 questões. Você pode acrescentar 5 minutos por opção, até 1 hora.';
        };

        const carregarMaterias = async () => {
            const loadVersion = ++subjectLoadVersion;
            subjectSelect.disabled = true;
            subjectSelect.innerHTML = '<option value="">Carregando matérias...</option>';
            start.disabled = true;

            try {
                const questions = await loadEditionQuestions(state.editionSelected);
                if (loadVersion !== subjectLoadVersion || state.simulationMode === 'review') return;

                const subjects = getExamSubjects(questions);
                subjectSelect.innerHTML = `
                    <option value="">Selecione uma matéria</option>
                    ${subjects.map(subject =>
                        `<option value="${escaparHTML(subject)}">${escaparHTML(getSubjectLabel(subject))}</option>`
                    ).join('')}
                `;
                subjectSelect.disabled = subjects.length === 0;
                state.subject = state.simulationMode === 'subject'
                    && subjects.includes(state.subject)
                    ? state.subject
                    : null;
                subjectSelect.value = state.subject || '';
                start.disabled = subjects.length === 0
                    || (state.simulationMode === 'subject' && !state.subject);
            } catch (erro) {
                if (loadVersion !== subjectLoadVersion) return;
                console.error('Erro ao carregar as matérias do exame:', erro);
                subjectSelect.innerHTML = '<option value="">Não foi possível carregar as matérias</option>';
                notify(erro.message || 'Não foi possível carregar as matérias desta edição.', 'error');
            }
        };

        const carregarRevisao = async () => {
            const loadVersion = ++reviewLoadVersion;
            start.disabled = true;
            reviewSubject.disabled = true;
            pendingQuestions = null;

            if (!localStorage.getItem('token_oab')) {
                reviewStatus.textContent = 'Entre na sua conta para revisar as questões que você errou.';
                reviewSubject.innerHTML = '<option value="">Disponível com login</option>';
                return;
            }

            reviewStatus.textContent = 'Carregando suas questões erradas...';
            try {
                const dados = await carregarErrosPendentes();
                if (loadVersion !== reviewLoadVersion || state.simulationMode !== 'review') return;

                pendingQuestions = Array.isArray(dados.questions) ? dados.questions : [];
                const subjects = groupPendingSubjects(dados.subjects);
                const total = pendingQuestions.length;
                if (!total) {
                    reviewStatus.textContent = dados.total_pending === 0
                        ? 'Nenhuma questão errada pendente. Faça um simulado logado e seus erros aparecem aqui.'
                        : 'Não foi possível montar a revisão.';
                    reviewSubject.innerHTML = '<option value="">Nenhum erro pendente</option>';
                    return;
                }

                reviewStatus.textContent = total === 1
                    ? 'Você tem 1 questão errada para revisar.'
                    : `Você tem ${total.toLocaleString('pt-BR')} questões erradas para revisar.`;
                reviewSubject.innerHTML = `
                    <option value="">Todas as matérias (${total})</option>
                    ${subjects.map(item =>
                        `<option value="${escaparHTML(item.key)}">${escaparHTML(item.label)} (${item.pending})</option>`
                    ).join('')}
                `;
                state.subject = subjects.some(item => item.key === state.subject)
                    ? state.subject
                    : null;
                reviewSubject.value = state.subject || '';
                reviewSubject.disabled = false;
                start.disabled = false;
            } catch (erro) {
                if (loadVersion !== reviewLoadVersion) return;
                console.error('Erro ao carregar as questões erradas:', erro);
                reviewStatus.textContent = erro.message || 'Não foi possível carregar suas questões erradas.';
                reviewSubject.innerHTML = '<option value="">Indisponível</option>';
            }
        };

        reviewSubject.addEventListener('change', event => {
            state.subject = event.target.value || null;
        });

        reviewSize.addEventListener('change', event => {
            state.reviewSize = event.target.value === 'all' ? null : Number(event.target.value);
        });

        atualizarOpcoesDeTempo();
        if (state.simulationMode === 'review') carregarRevisao();
        else carregarMaterias();

        edition.addEventListener('change', event => {
            state.editionSelected = event.target.value;
            state.subject = null;
            carregarMaterias();
        });

        timerDuration.addEventListener('change', event => {
            state.timerDurationMinutes = event.target.value === 'none'
                ? null
                : Number(event.target.value);
        });

        subjectSelect.addEventListener('change', event => {
            state.subject = event.target.value || null;
            if (state.simulationMode === 'subject') {
                start.disabled = !state.subject;
            }
        });

        modeOptions.forEach(button => {
            button.addEventListener('click', () => {
                const newMode = button.dataset.simulationMode;
                if (state.simulationMode === newMode) return;

                const leavingReview = state.simulationMode === 'review';
                state.simulationMode = newMode;
                if (newMode === 'full') {
                    state.subject = null;
                    state.timerDurationMinutes = 300;
                } else {
                    state.timerDurationMinutes = null;
                }
                modeOptions.forEach(option =>
                    option.setAttribute('aria-pressed', String(option === button))
                );
                atualizarOpcoesDeTempo();
                if (newMode === 'review') {
                    state.subject = null;
                    carregarRevisao();
                } else if (leavingReview && newMode === 'subject') {
                    state.subject = null;
                    carregarMaterias();
                } else if (newMode === 'subject' && subjectSelect.disabled) {
                    carregarMaterias();
                } else if (newMode === 'subject' && !subjectSelect.options.length) {
                    carregarMaterias();
                } else if (newMode === 'subject') {
                    state.subject = subjectSelect.value || null;
                    start.disabled = !state.subject;
                } else {
                    start.disabled = false;
                }
            });
        });

        start.addEventListener("click", () => {
            if (state.simulationMode === 'review') {
                const queue = buildReviewQueue(pendingQuestions, state.subject, state.reviewSize);
                if (!queue.length) {
                    notify('Não há questões erradas para revisar nesta matéria.', 'info');
                    return;
                }
                resetarTentativa();
                state.reviewQueue = queue;
                state.timerDeadline = null;
                state.screen = 'QUIZ';
                saveQuizProgress();
                render();
            } else if (state.simulationMode === 'subject' && state.subject === null) {
                notify('Escolha uma matéria para iniciar o simulado.', 'error');
            } else {
                resetarTentativa();
                state.reviewQueue = [];
                state.timerDeadline = state.timerDurationMinutes === null
                    ? null
                    : Date.now() + state.timerDurationMinutes * 60_000;
                state.screen = 'QUIZ';
                saveQuizProgress();
                render();
            }
        });
    }
    
    // --- TELA: LOGIN ---
    else if (state.screen === 'LOGIN') {
        app.innerHTML = `
            ${headerHTML}

            <div class="card">
                <h1><strong>Acessar Conta</strong></h1>
                <p class="card-subtitle">Entre para salvar seus resultados e acompanhar seu progresso.</p>

                <form id="login-form" class="auth-form">
                    <div class="form-group">
                        <label for="login-email">E-mail</label>
                        <input type="email" id="login-email" class="input-edicao" placeholder="seuemail@exemplo.com" required>
                    </div>

                    <div class="form-group">
                        <label for="login-password">Senha</label>
                        <input type="password" id="login-password" class="input-edicao" placeholder="••••••••" autocomplete="current-password" required>
                    </div>

                    <button type="submit" class="btn-primary btn-full">Entrar</button>
                </form>

                <div class="form-footer">
                    <span>Ainda não tem conta?</span> 
                    <button id="go-to-register" class="btn-link">Cadastre-se</button>
                </div>
                
                <div style="text-align: center; margin-top: 12px;">
                    <button id="btn-forgot-password" class="btn-link">Esqueci minha senha</button>
                </div>
                <div style="text-align: center; margin-top: 15px;">
                    <button id="btn-back-home" class="btn-link-secundary">← Voltar ao Início</button>
                </div>
            </div>
        `;

        bindHeaderEvents(app)

        const formLogin = app.querySelector('#login-form');
        const btnGoRegister = app.querySelector('#go-to-register');
        const btnBackHome = app.querySelector('#btn-back-home');
        const btnForgotPassword = app.querySelector('#btn-forgot-password');

        btnGoRegister.addEventListener('click', () => {
            state.screen = 'REGISTER';
            render();
        });

        btnBackHome.addEventListener('click', () => {
            state.screen = 'HOME';
            render();
        });

        btnForgotPassword.addEventListener('click', () => {
            state.screen = 'PASSWORD_RECOVERY';
            render();
        });

        formLogin.addEventListener('input', () => clearFieldErrors(formLogin));
        formLogin.addEventListener('submit', async (e) => {
            e.preventDefault();
            const email = app.querySelector('#login-email').value;
            const senha = app.querySelector('#login-password').value;

            const button = formLogin.querySelector('[type="submit"]');
            await withButtonLoading(button, async () => {
                const resultado = await login(email, senha);
                if (resultado.sucesso) {
                    notify('Bem-vindo de volta!', 'success');
                    state.screen = 'HOME';
                    render();
                } else {
                    mostrarErroDeFormulario(formLogin, resultado.erro);
                }
            }, 'Entrando...');
        });
    }

    // --- TELA: REGISTER (CADASTRO) ---
    else if (state.screen === 'REGISTER') {
        app.innerHTML = `
            ${headerHTML}

            <div class="card">
                <h1><strong>Criar Conta</strong></h1>
                <p class="card-subtitle">Cadastre-se para acompanhar seu desempenho no simulado OAB.</p>

                <form id="register-form" class="auth-form">
                    <div class="form-group">
                        <label for="register-name">Nome Completo</label>
                        <input type="text" id="register-name" class="input-edicao" placeholder="Seu nome" required>
                    </div>

                    <div class="form-group">
                        <label for="register-email">E-mail</label>
                        <input type="email" id="register-email" class="input-edicao" placeholder="seuemail@exemplo.com" required>
                    </div>

                    <div class="form-group">
                        <label for="register-password">Senha</label>
                        <input type="password" id="register-password" class="input-edicao" placeholder="Crie uma senha" minlength="8" autocomplete="new-password" required>
                    </div>

                    <button type="submit" class="btn-primary btn-full">Criar Minha Conta</button>
                </form>

                <div class="form-footer">
                    <span>Já possui uma conta?</span> 
                    <button id="go-to-login" class="btn-link">Fazer Login</button>
                </div>

                <div style="text-align: center; margin-top: 15px;">
                    <button id="btn-back-home-reg" class="btn-link-secundary">← Voltar ao Início</button>
                </div>
            </div>
        `;

        bindHeaderEvents(app)

        const formRegister = app.querySelector('#register-form');
        const btnGoLogin = app.querySelector('#go-to-login');
        const btnBackHome = app.querySelector('#btn-back-home-reg');

        btnGoLogin.addEventListener('click', () => {
            state.screen = 'LOGIN';
            render();
        });

        btnBackHome.addEventListener('click', () => {
            state.screen = 'HOME';
            render();
        });

        formRegister.addEventListener('input', () => clearFieldErrors(formRegister));
        formRegister.addEventListener('submit', async (e) => {
            e.preventDefault();
            const nome = app.querySelector('#register-name').value;
            const email = app.querySelector('#register-email').value;
            const senha = app.querySelector('#register-password').value;

            const button = formRegister.querySelector('[type="submit"]');
            await withButtonLoading(button, async () => {
                const resultado = await cadastrar(nome, email, senha);
                if (resultado.sucesso) {
                    notify('Conta criada. Agora entre com seu email e senha.', 'success');
                    state.screen = 'LOGIN';
                    render();
                } else {
                    mostrarErroDeFormulario(formRegister, resultado.erro);
                }
            }, 'Criando conta...');
        });
    }
    else if (state.screen === 'PASSWORD_RECOVERY') {
        app.innerHTML = `
            ${headerHTML}
            <section class="card">
                <h1>Recuperar senha</h1>
                <p class="card-subtitle">Informe seu e-mail. Se houver uma conta com esse endereço, enviaremos um link para criar uma nova senha.</p>
                <form id="recovery-form" class="auth-form">
                    <div class="form-group">
                        <label for="recovery-email">E-mail</label>
                        <input type="email" id="recovery-email" class="input-edicao" autocomplete="email" required>
                    </div>
                    <button class="btn-primary btn-full" type="submit">Enviar link de recuperação</button>
                </form>
                <div class="form-footer">
                    <button id="recovery-back-login" class="btn-link">Voltar ao login</button>
                </div>
            </section>
        `;
        bindHeaderEvents(app);

        app.querySelector('#recovery-back-login').addEventListener('click', () => {
            state.screen = 'LOGIN';
            render();
        });

        const form = app.querySelector('#recovery-form');
        form.addEventListener('submit', async event => {
            event.preventDefault();
            await withButtonLoading(form.querySelector('[type="submit"]'), async () => {
                try {
                    await solicitarRecuperacaoSenha(app.querySelector('#recovery-email').value.trim());
                    notify('Se o e-mail estiver cadastrado, você receberá instruções para redefinir a senha.', 'success');
                } catch (erro) {
                    notify(erro.message || 'Não foi possível solicitar a recuperação agora.', 'error');
                }
            }, 'Enviando...');
        });
    }
    else if (state.screen === 'RESET_PASSWORD') {
        if (!state.resetToken) {
            state.screen = 'PASSWORD_RECOVERY';
            render();
            return;
        }

        app.innerHTML = `
            ${headerHTML}
            <section class="card">
                <h1>Criar nova senha</h1>
                <p class="card-subtitle">Escolha uma senha com pelo menos 8 caracteres.</p>
                <form id="reset-password-form" class="auth-form">
                    <div class="form-group">
                        <label for="reset-password">Nova senha</label>
                        <input type="password" id="reset-password" class="input-edicao" minlength="8" autocomplete="new-password" required>
                    </div>
                    <div class="form-group">
                        <label for="reset-password-confirm">Confirmar nova senha</label>
                        <input type="password" id="reset-password-confirm" class="input-edicao" minlength="8" autocomplete="new-password" required>
                    </div>
                    <button class="btn-primary btn-full" type="submit">Redefinir senha</button>
                </form>
                <div class="form-footer">
                    <button id="btn-request-another-reset" class="btn-link">Solicitar outro link</button>
                </div>
            </section>
        `;
        bindHeaderEvents(app);

        const form = app.querySelector('#reset-password-form');
        app.querySelector('#btn-request-another-reset').addEventListener('click', () => {
            state.resetToken = null;
            window.history.replaceState({}, '', window.location.pathname);
            state.screen = 'PASSWORD_RECOVERY';
            render();
        });
        form.addEventListener('submit', async event => {
            event.preventDefault();
            const senha = app.querySelector('#reset-password').value;
            const confirmacao = app.querySelector('#reset-password-confirm').value;
            if (senha !== confirmacao) {
                mostrarErroDeFormulario(form, 'As senhas não conferem.');
                return;
            }

            await withButtonLoading(form.querySelector('[type="submit"]'), async () => {
                try {
                    await redefinirSenha(state.resetToken, senha);
                    state.resetToken = null;
                    window.history.replaceState({}, '', window.location.pathname);
                    state.screen = 'LOGIN';
                    notify('Senha redefinida. Entre com sua nova senha.', 'success');
                    render();
                } catch (erro) {
                    notify(erro.message || 'Não foi possível redefinir a senha.', 'error');
                }
            }, 'Redefinindo...');
        });
    }
    else if (state.screen === 'ADMIN') {
        if (localStorage.getItem('is_admin') !== 'true') {
            state.screen = 'HOME';
            render();
            return;
        }
        renderTelaAdmin(app, headerHTML);
    }
    else if (state.screen === 'ACCOUNT') {
        if (!localStorage.getItem('token_oab')) {
            state.screen = 'LOGIN';
            render();
            return;
        }
        renderTelaConta(app, headerHTML);
    }

    // --- TELA: QUIZ ---
    else if (state.screen === 'QUIZ') {
        if (state.timerDeadline) {
            iniciarCronometro(
                state.timerDeadline,
                () => finalizarSimulado(true),
                state.simulationMode === 'full',
            );
        }
        saveQuizProgress();

        loadQuestions(state.editionSelected).then(questoes => {
            if (state.screen !== 'QUIZ' || state.quizFinalized) return;

            state.totalQuestions = questoes.length;
            if (questoes.length === 0){
                app.innerHTML = `
                    ${headerHTML}
                    <div class="card" style="text-align: center;">
                        <p>${state.simulationMode === 'review'
                            ? 'As questões desta revisão não estão mais disponíveis.'
                            : 'Não existem questões cadastradas para esta matéria ainda.'}</p>
                    </div>
                `;
                bindHeaderEvents(app)
                return;
            }

            if (state.currentIndex >= questoes.length){
                finalizarSimulado();
                return;
            };
            
            scrollTop();
            app.innerHTML = `
                ${headerHTML}
                <div class="card" style="text-align: center;">
                    <div class="quiz-heading">
                        <button class="btn-quiz-exit" id="btn-sair-simulado" type="button">Sair do simulado</button>
                        <h1>${state.simulationMode === 'full'
                            ? `Simulado completo — ${state.editionSelected}º Exame`
                            : state.simulationMode === 'review'
                            ? `Revisão de erros${state.subject ? ` — ${escaparHTML(getSubjectLabel(state.subject))}` : ''}`
                            : `Simulado de ${escaparHTML(getSubjectLabel(state.subject))}`
                        }</h1>
                        ${state.timerDeadline
                            ? `<div class="countdown" data-countdown role="timer" aria-label="Tempo restante para o simulado">
                                   <span>Tempo restante</span>
                                   <strong data-timer-display>${formatarTempo(
                                       segundosRestantes(state.timerDeadline),
                                       state.simulationMode === 'full',
                                   )}</strong>
                               </div>`
                            : '<span class="timer-unlimited">Sem limite</span>'
                        }
                    </div>
                    <div class="quiz-session-controls">
                        <span class="quiz-progress">
                            ${state.currentIndex + 1} / ${questoes.length}
                        </span>
                    </div>
                    <div id="container-question">Carregando questões...</div>
                </div>
            `;

            bindHeaderEvents(app);

            app.querySelector('#btn-sair-simulado').addEventListener('click', async () => {
                const confirmou = await confirmAction({
                    title: 'Sair do simulado?',
                    message: 'Seu progresso atual será descartado e você voltará à página inicial.',
                    confirmLabel: 'Sair do simulado',
                    danger: true,
                });
                if (!confirmou) return;

                state.screen = 'HOME';
                state.subject = null;
                resetarTentativa();
                notify('Você saiu do simulado. Seu progresso foi descartado.', 'info');
                render();
            });

            const container = document.getElementById('container-question');
            state.totalQuestions = questoes.length;
            const questao = questoes[state.currentIndex];
            const letters = ['a', 'b', 'c', 'd'];
            const anulada = isQuestionAnnulled(questao);
            const correta = getCorrectOption(questao);
            const alternativaCorreta = questao.alternativas?.[correta];
            const respostaHTML = anulada
                ? `
                <strong>Questão anulada.</strong>
                <p>${escaparHTML(TEXTO_QUESTAO_ANULADA)}</p>
                ${questao.comentario ? `<div>${formatarComentario(questao.comentario)}</div>` : ''}
            `
                : `
                <strong>Resposta correta: ${escaparHTML(correta.toUpperCase())}.</strong>
                ${alternativaCorreta ? `<p>${escaparHTML(alternativaCorreta)}</p>` : ''}
                <div>${formatarComentario(questao.comentario)}</div>
            `;
            let buttonsHTML = '';

            letters.forEach(letter => {
                buttonsHTML += `
                <button class="btn-alternativa ${state.selectedAnswer === letter ? 'ativo' : ''}" data-letra="${letter}">
                    <strong>${letter.toUpperCase()}.</strong> ${questao.alternativas[letter]}
                </button>
                `;
            });

            container.innerHTML = `
            ${anulada ? `<p class="question-annulled-badge" role="note">Questão anulada pela banca: vale ponto para todos.</p>` : ''}
            <p class="enunciado"><strong> Questão ${questao.id} (${edicaoDaQuestao(questao)}º Exame OAB 1ª Fase). </strong>${questao.enunciado}</p>
            <div class="container-alternativas">
                ${buttonsHTML}
            </div>
            <div class="quiz-actions">
                <button class="btn-quiz-reveal" id="btn-ver-resposta" type="button" aria-expanded="${state.answerRevealed}" aria-controls="resposta-correta">
                    ${state.answerRevealed ? 'Ocultar resposta' : 'Ver resposta'}
                </button>
                <button class="btn-primary" id="btn-confirmar" type="button">Confirmar resposta</button>
            </div>
            <section class="quiz-answer" id="resposta-correta" aria-live="polite" ${state.answerRevealed ? '' : 'hidden'}>
                ${state.answerRevealed ? respostaHTML : ''}
            </section>
            `;

            const choiceButton = container.querySelectorAll(".btn-alternativa");
            choiceButton.forEach(botao => {
                botao.addEventListener('click', (e) => {
                    choiceButton.forEach(b => b.classList.remove('ativo'));
                    e.currentTarget.classList.add('ativo');
                    state.selectedAnswer = e.currentTarget.getAttribute('data-letra');
                    saveQuizProgress();
                });
            });

            const confirm = app.querySelector('#btn-confirmar');
            confirm.addEventListener("click", () => {
                if (state.selectedAnswer === null){
                    notify('Escolha uma alternativa para continuar.', 'error');
                    return;
                };

                userState.answers.push(state.selectedAnswer);
                userState.questionId.push(questao.id);
                
                let acertou = false;
                if (isAnswerCorrect(questao, state.selectedAnswer)){
                    state.correctAnswers++;
                    userState.correctAnswers++;
                    acertou = true;
                };

                const resposta = {
                    question_id: questao.id,
                    subject: questao.materia,
                    selected_option: state.selectedAnswer,
                    is_correct: acertou
                };
                if (state.simulationMode === 'review') {
                    resposta.edition = Number(questao.edicao);
                }
                state.arrayAnswers.push(resposta);

                state.currentIndex++;
                state.selectedAnswer = null;
                state.answerRevealed = false;
                saveQuizProgress();
                render();
            });

            const revealButton = app.querySelector('#btn-ver-resposta');
            const answerPanel = app.querySelector('#resposta-correta');
            revealButton.addEventListener('click', () => {
                state.answerRevealed = !state.answerRevealed;
                answerPanel.hidden = !state.answerRevealed;
                revealButton.textContent = state.answerRevealed
                    ? 'Ocultar resposta'
                    : 'Ver resposta';
                revealButton.setAttribute('aria-expanded', String(state.answerRevealed));

                if (state.answerRevealed) {
                    answerPanel.innerHTML = respostaHTML;
                }
                saveQuizProgress();
            });
        }).catch(erro => {
            if (state.screen !== 'QUIZ' || state.quizFinalized) return;
            console.error('Erro ao carregar as questões do simulado:', erro);
            app.innerHTML = `
                ${headerHTML}
                <section class="card history-error">
                    <h1>Não foi possível carregar as questões</h1>
                    <p>${escaparHTML(erro.message || 'Tente novamente em alguns instantes.')}</p>
                    <button class="btn-primary" id="btn-retry-questions">Tentar novamente</button>
                </section>
            `;
            bindHeaderEvents(app);
            app.querySelector('#btn-retry-questions').addEventListener('click', render);
        });
    }

    // --- TELA: RESULT ---
    else if (state.screen == "RESULT"){
        if (state.currentResultIndex == undefined){
            state.currentResultIndex = 0;
        };

        loadQuestions(state.editionSelected).then(questoes => {
            if (state.screen !== 'RESULT') return;

            if (userState.answers.length === 0) {
                app.innerHTML = `
                    ${headerHTML}
                    <section class="card card-result" style="text-align: center;">
                        <h1>${state.timerExpired ? 'Tempo esgotado' : 'Simulado concluído'}</h1>
                        <p>Você não respondeu nenhuma questão${state.timerExpired ? ' antes do fim do tempo' : ''}.</p>
                        <button class="btn-primary" id="btn-reiniciar">Voltar ao início</button>
                    </section>
                `;
                bindHeaderEvents(app);
                app.querySelector('#btn-reiniciar').addEventListener('click', () => {
                    state.screen = 'HOME';
                    state.subject = null;
                    resetarTentativa();
                    render();
                });
                return;
            }

            let gridBotoesHTML = '';
            userState.answers.forEach((answer, index) => {
                const qOriginal = questaoRespondida(questoes, index);

                const anulada = isQuestionAnnulled(qOriginal);
                const acertou = isAnswerCorrect(qOriginal, answer);
                const corBorda = anulada ? COR_ANULADA : (acertou ? '#22c55e' : '#ef4444');
                const classeAtiva = index === state.currentResultIndex ? 'ativo' : '';

                gridBotoesHTML += `
                    <button class="btn-grid-questao ${classeAtiva}" data-index="${index}" style="border-bottom: 3px solid ${corBorda};"${anulada ? ' title="Questão anulada"' : ''}>
                        ${index + 1}
                    </button>
                `;
            }); 
            
            const indexAtual = state.currentResultIndex;
            const qOriginalAtual = questaoRespondida(questoes, indexAtual);
            const respostaUsuario = userState.answers[indexAtual];

            const anuladaAtual = isQuestionAnnulled(qOriginalAtual);
            const corretaAtual = getCorrectOption(qOriginalAtual);
            const acertouAtual = isAnswerCorrect(qOriginalAtual, respostaUsuario);
            const corBordaDetalhe = anuladaAtual ? COR_ANULADA : (acertouAtual ? '#22c55e' : '#ef4444');
            const corFundoDetalhe = anuladaAtual
                ? 'rgba(245, 158, 11, 0.07)'
                : (acertouAtual ? 'rgba(34, 197, 94, 0.05)' : 'rgba(239, 68, 68, 0.07)');

            let alternativasHTML = '';
            ['a', 'b', 'c', 'd'].forEach(letra => {
                alternativasHTML += `
                    <div class="gabarito-alternativas">
                        <strong>${letra.toUpperCase()}.</strong> ${qOriginalAtual.alternativas[letra]}
                    </div>
                `;
            });

            scrollTop();
            app.innerHTML = `
                ${headerHTML}

                <div class="card card-result" style="max-width: 1050px !important;">
                    <div style="text-align: center; margin-bottom: 25px;">
                        <h1 style="margin-bottom: 8px;">${state.simulationMode === 'review' ? 'Revisão concluída!' : 'Simulado Concluído!'}</h1>
                        ${state.timerExpired
                            ? '<p class="countdown-expired">Tempo esgotado. Veja abaixo as questões respondidas.</p>'
                            : ''
                        }
                        <p class="concluido" style="font-size: 1.1rem; margin: 0; opacity: 0.9;">
                            Você acertou <strong style="color: #4ade80; font-size: 1.2rem;">${userState.correctAnswers}</strong> de <strong>${userState.answers.length}</strong> questões.
                        </p>
                    </div>
                    
                    <div class="resultado-container-layout">
                        <div class="sidebar-questoes">
                            <div class="sidebar-titulo">Questões (${userState.answers.length})</div>
                            <div class="grid-botoes">
                                ${gridBotoesHTML}
                            </div>
                        </div>

                        <div class="painel-detalhe" style="border-left: 6px solid ${corBordaDetalhe}; background-color: ${corFundoDetalhe};">
                            <div class="gabarito-enunciado">
                                <strong>Questão ${qOriginalAtual.id} (${edicaoDaQuestao(qOriginalAtual)}º Exame OAB 1ª Fase) (${indexAtual + 1} de ${userState.answers.length}).</strong> ${qOriginalAtual.enunciado}
                            </div>

                            <div style="margin-bottom: 15px;">
                                ${alternativasHTML}
                            </div>

                            <div class="gabarito-rodape">
                                <span>Sua resposta: <strong style="color: ${corBordaDetalhe}; font-size: 1.1rem;">${respostaUsuario.toUpperCase()}</strong></span>
                                ${anuladaAtual
                                    ? `<span class="gabarito-badge">Gabarito: <strong style="color: ${COR_ANULADA}; font-size: 1.1rem;">Anulada</strong></span>`
                                    : `<span class="gabarito-badge">Correta: <strong style="color: #4ade80; font-size: 1.1rem;">${corretaAtual.toUpperCase()}</strong></span>`
                                }
                            </div>

                            ${anuladaAtual ? `<p class="question-annulled-badge" role="note">${escaparHTML(TEXTO_QUESTAO_ANULADA)}</p>` : ''}
                            <div class="gabarito-comentario">
                                <strong>Gabarito Detalhado:</strong>
                                <p>${formatarComentario(qOriginalAtual.comentario)}</p>
                            </div>
                        </div>
                    </div>

                    <div style="display: flex; justify-content: flex-end; width: 100%; margin-top: 20px;">
                        <button class="btn-primary" id="btn-reiniciar" style="margin: 0; width: auto; padding: 10px 20px;">Voltar ao Início</button>
                    </div>
                </div>
            `;

            bindHeaderEvents(app);

            const botoesGrid = app.querySelectorAll('.btn-grid-questao');
            botoesGrid.forEach(botao => {
                botao.addEventListener('click', (e) => {
                    const novoIndex = parseInt(e.currentTarget.getAttribute('data-index'));
                    state.currentResultIndex = novoIndex;
                    render();
                });
            });

            const btnReiniciar = app.querySelector("#btn-reiniciar");
            btnReiniciar.addEventListener('click', () => {
                state.screen = "HOME";
                state.subject = null;
                resetarTentativa();
                render();
            });
        }).catch(erro => {
            if (state.screen !== 'RESULT') return;
            console.error('Erro ao carregar as questões do resultado:', erro);
            app.innerHTML = `
                ${headerHTML}
                <section class="card history-error">
                    <h1>Não foi possível carregar a revisão</h1>
                    <p>${escaparHTML(erro.message || 'Tente novamente em alguns instantes.')}</p>
                    <button class="btn-primary" id="btn-retry-result">Tentar novamente</button>
                </section>
            `;
            bindHeaderEvents(app);
            app.querySelector('#btn-retry-result').addEventListener('click', render);
        });
    }
    else if (state.screen === 'NOT_FOUND') {
        app.innerHTML = `
            ${headerHTML}
            <section class="card not-found-card" aria-labelledby="not-found-title">
                <p class="not-found-code" aria-hidden="true">404</p>
                <h1 id="not-found-title">A página não existe.</h1>
                <p>A página requisitada não existe e/ou foi excluida.</p>
                <button class="btn-primary" id="btn-not-found-home" type="button">Voltar ao início</button>
            </section>
        `;
        bindHeaderEvents(app);
        app.querySelector('#btn-not-found-home').addEventListener('click', () => {
            window.history.replaceState({}, '', '/');
            document.title = 'Simulado OAB 1ª Fase Grátis | Questões por Matéria';
            state.screen = 'HOME';
            render();
        });
    }
}
