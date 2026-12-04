import { Link } from 'react-router-dom';
import { LegalPage, Mail } from './LegalPage';

// Política de privacidade (LGPD, Lei 13.709/2018).
// Ao mudar o que o site coleta, atualize este texto e LEGAL_UPDATED_AT.
export default function Privacy() {
    return (
        <LegalPage
            eyebrow="LGPD"
            title="Política de privacidade"
            summary={
                <ul>
                    <li>Guardamos só o necessário para o simulado funcionar: nome, email, senha protegida e seu histórico de provas.</li>
                    <li>Não vendemos dados, não mostramos anúncios e não usamos cookies de rastreamento.</li>
                    <li>Você pode baixar seus dados ou excluir sua conta a qualquer momento em <Link to="/conta/senha">Minha conta › Segurança</Link>.</li>
                </ul>
            }
        >
            <h2>1. Quem cuida dos seus dados</h2>
            <p>
                O Simu OAB é um projeto pessoal e gratuito de <strong>Danillo Teodoro</strong>, que é o controlador dos dados
                pessoais tratados no site (simu-oab.vercel.app). Para qualquer assunto sobre privacidade, inclusive como
                canal do encarregado (art. 41 da LGPD), escreva para <Mail />.
            </p>

            <h2>2. Quais dados coletamos</h2>
            <h3>Quando você cria uma conta</h3>
            <ul>
                <li><strong>Nome e email</strong>, informados por você.</li>
                <li><strong>Senha</strong>, guardada apenas como hash (uma versão embaralhada que nem nós conseguimos ler).</li>
                <li><strong>Código de confirmação</strong> enviado ao seu email, que vale 15 minutos e é descartado depois.</li>
                <li>
                    Se usar <strong>Entrar com o Google</strong> (quando disponível): o identificador da sua conta Google, seu nome
                    e seu email, enviados pelo próprio Google. Não recebemos sua senha do Google.
                </li>
            </ul>
            <h3>Enquanto você usa o site</h3>
            <ul>
                <li>
                    <strong>Histórico de estudos</strong> (só com conta): edição da prova, alternativas marcadas, acertos, data de
                    cada simulado e as respostas da revisão de erros. É com isso que montamos suas estatísticas.
                </li>
                <li><strong>Data da última atividade</strong> da conta, para encerrar sessões paradas e mostrar o último acesso.</li>
                <li>
                    <strong>Presença online</strong>: um identificador aleatório do navegador (e a conta, se você estiver logado),
                    usado para mostrar quantos estudantes estão online. É apagado em até um dia.
                </li>
                <li>
                    <strong>Endereço IP</strong>, usado de forma temporária para limitar tentativas (de login, cadastro e envio de
                    mensagens) e proteger o site contra abuso.
                </li>
                <li>
                    <strong>Estatísticas de visitas</strong> pelo Vercel Web Analytics: páginas vistas, país, tipo de aparelho e
                    navegador, de forma agregada e sem cookies. O endereço é enviado sem parâmetros, então nenhum token ou dado
                    seu vai junto.
                </li>
            </ul>
            <h3>Quando você fala com o suporte</h3>
            <ul>
                <li>
                    A mensagem que você escreve, o email de contato, seu nome e id de conta (se estiver logado), os dados da
                    questão reportada e o endereço IP. Tudo chega por email à caixa do suporte.
                </li>
            </ul>
            <h3>Quando você avisa que apoiou o projeto via Pix</h3>
            <ul>
                <li>
                    Se você clicar em &quot;Já fiz meu Pix&quot;: o nome e o email que você digitar, o valor e o recado (se
                    informar), a data do aviso e o id da sua conta (se estiver logado). Isso é opcional e serve só para
                    conferir o Pix no extrato e mandar um email de agradecimento.
                </li>
                <li>
                    O Pix em si é feito no app do seu banco: o site não recebe dados bancários nem confirma pagamentos.
                </li>
            </ul>
            <p>Não pedimos CPF, endereço, telefone, dados de pagamento nem dados sensíveis.</p>

            <h2>3. Para que usamos e com qual base legal</h2>
            <ul>
                <li>
                    <strong>Criar e manter sua conta, salvar simulados e mostrar estatísticas</strong>: execução do serviço que
                    você pediu ao se cadastrar (art. 7º, V, da LGPD).
                </li>
                <li>
                    <strong>Enviar emails de confirmação de cadastro e de recuperação de senha</strong>: execução do serviço
                    (art. 7º, V).
                </li>
                <li>
                    <strong>Segurança, prevenção de abuso, contador de online e estatísticas de visitas</strong>: legítimo
                    interesse em manter o site seguro e entender como ele é usado, sempre com o mínimo de dados (art. 7º, IX).
                </li>
                <li><strong>Responder ao suporte</strong>: atender a um pedido seu (art. 7º, V).</li>
                <li>
                    <strong>Avisos por email</strong> (novidades do site, como edições novas, e mensagens do suporte sobre a
                    sua conta): legítimo interesse em informar quem usa o site (art. 7º, IX). Cada email diz por que você o
                    recebeu e traz o link para parar de receber; você também pode desligar em{' '}
                    <Link to="/conta/preferencias">Minha conta › Preferências</Link>. Emails da conta (código de cadastro e
                    nova senha) continuam chegando. Cada aluno recebe o seu email, sem ver o endereço dos outros, e não
                    usamos rastreamento de abertura.
                </li>
                <li>
                    <strong>Agradecer quem apoiou via Pix</strong>: seu consentimento ao preencher o aviso (art. 7º, I). Não
                    usamos esse email para mais nada, nem para propaganda.
                </li>
            </ul>
            <p>Não usamos seus dados para publicidade, perfilamento comercial ou decisões automatizadas que afetem você.</p>

            <h2>4. O que fica guardado no seu navegador</h2>
            <p>
                O site não usa cookies. Usamos o armazenamento local do navegador (localStorage e sessionStorage), que fica
                só no seu aparelho, para coisas estritamente necessárias:
            </p>
            <ul>
                <li>o token de login (expira em 8 horas) e seu nome, para manter você conectado;</li>
                <li>tema, fonte, modo foco, notificações e preferências das estatísticas;</li>
                <li>o simulado em andamento, para não perder as respostas se a página recarregar;</li>
                <li>o identificador aleatório de presença online.</li>
            </ul>
            <p>Ao sair, o token é removido. Para apagar também preferências e resultados pendentes, limpe os dados do site no navegador.</p>

            <h2>5. Com quem os dados são compartilhados</h2>
            <p>Não vendemos nem alugamos dados. Eles passam apenas pelos serviços que fazem o site funcionar:</p>
            <ul>
                <li><strong>Vercel</strong>: hospeda o site e fornece o Web Analytics.</li>
                <li><strong>PythonAnywhere</strong>: hospeda o servidor e o banco de dados.</li>
                <li><strong>Google</strong>: Gmail, para enviar e receber os emails do site; e Entrar com o Google, se você escolher.</li>
            </ul>
            <p>
                Esses serviços tratam os dados em nosso nome e seguem suas próprias políticas de segurança. Podemos também
                fornecer dados quando a lei ou uma ordem judicial exigir.
            </p>

            <h2>6. Transferência internacional</h2>
            <p>
                Os servidores desses serviços ficam fora do Brasil, principalmente nos Estados Unidos. A transferência é
                necessária para prestar o serviço que você pediu (art. 33, IX, da LGPD) e é feita com empresas que adotam
                práticas de segurança reconhecidas.
            </p>

            <h2>7. Por quanto tempo guardamos</h2>
            <ul>
                <li><strong>Conta e histórico</strong>: enquanto a conta existir.</li>
                <li>
                    <strong>Ao excluir a conta</strong> (por você ou a seu pedido): nome, email e senha saem do sistema na hora e
                    o histórico é apagado. Em exclusões feitas pela administração por outro motivo (por exemplo, uso indevido),
                    os simulados podem ser mantidos sob um identificador interno. Em novas exclusões o nome e o email são removidos.
                    Se a conta foi excluída anteriormente, você pode pedir a eliminação de identificadores antigos pelo suporte.
                </li>
                <li><strong>Cadastro não confirmado</strong>: o código expira em 15 minutos.</li>
                <li><strong>Presença online</strong>: até um dia.</li>
                <li>
                    <strong>Registro dos avisos por email</strong>: o texto enviado e, para cada conta, se o email saiu ou
                    falhou, para não mandar duas vezes e respeitar o limite diário de envio.
                </li>
                <li><strong>Mensagens ao suporte</strong>: pelo tempo necessário para atender, e você pode pedir a exclusão.</li>
                <li>
                    <strong>Avisos de apoio via Pix</strong>: até você pedir a exclusão pelo suporte. Se o aviso estiver ligado à
                    sua conta porque você enviou o aviso com sessão iniciada, ele sai junto quando você exclui a conta e aparece em
                    &quot;Baixar meus dados&quot;. Para avisos enviados como visitante, escreva ao suporte.
                </li>
            </ul>

            <h2>8. Seus direitos</h2>
            <p>Pela LGPD (art. 18), você pode a qualquer momento:</p>
            <ul>
                <li>confirmar se tratamos seus dados e acessá-los;</li>
                <li>corrigir dados incompletos ou errados;</li>
                <li>pedir anonimização, bloqueio ou eliminação de dados desnecessários;</li>
                <li>receber seus dados em formato aberto (portabilidade);</li>
                <li>excluir sua conta e seus dados;</li>
                <li>saber com quem compartilhamos seus dados;</li>
                <li>se opor a um tratamento feito com base no legítimo interesse.</li>
            </ul>
            <p>
                Grande parte disso você faz sozinho: em <Link to="/conta/perfil">Minha conta › Perfil</Link> você corrige nome
                e email, e em <Link to="/conta/senha">Minha conta › Segurança</Link> baixa seus dados ou exclui a conta. Para o
                resto, escreva para <Mail />; respondemos em até 15 dias. Se não ficar satisfeito, você também pode reclamar à
                Autoridade Nacional de Proteção de Dados (<a href="https://www.gov.br/anpd" target="_blank" rel="noreferrer">ANPD</a>).
            </p>

            <h2>9. Segurança</h2>
            <p>
                Toda a comunicação usa HTTPS, as senhas são guardadas só como hash, as sessões expiram sozinhas e há limites de
                tentativas contra ataques. Nenhum sistema é 100% seguro; se acontecer um incidente que possa causar risco ou
                dano relevante, avisaremos você e a ANPD.
            </p>

            <h2>10. Menores de idade</h2>
            <p>
                O site é voltado a quem se prepara para o Exame de Ordem, o que exige curso de Direito. Não buscamos coletar
                dados de crianças ou adolescentes; se souber de algum caso, fale com a gente para removermos.
            </p>

            <h2>11. Mudanças nesta política</h2>
            <p>
                Podemos atualizar esta política quando o site mudar. A data no topo mostra a versão atual; mudanças
                importantes serão avisadas no site.
            </p>

            <h2>12. Contato</h2>
            <p>Dúvidas, pedidos ou reclamações sobre privacidade: <Mail />.</p>
        </LegalPage>
    );
}
