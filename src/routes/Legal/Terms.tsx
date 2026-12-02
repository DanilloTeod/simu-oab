import { Link } from 'react-router-dom';
import { LegalPage, Mail } from './LegalPage';

// Termos de uso. Ao mudar regras do serviço, atualize este texto e LEGAL_UPDATED_AT.
export default function Terms() {
    return (
        <LegalPage
            eyebrow="Regras do site"
            title="Termos de uso"
            summary={
                <ul>
                    <li>O Simu OAB é gratuito, pessoal e não tem ligação com a OAB nem com a FGV.</li>
                    <li>As questões vêm de provas anteriores do Exame de Ordem; gabaritos e comentários podem conter erros.</li>
                    <li>Use o site para estudar, sem tentar prejudicá-lo ou prejudicar outros estudantes.</li>
                </ul>
            }
        >
            <h2>1. Aceite</h2>
            <p>
                Ao usar o Simu OAB ou criar uma conta, você concorda com estes Termos e com a{' '}
                <Link to="/privacidade">Política de privacidade</Link>. Se não concordar, não use o site.
            </p>

            <h2>2. O que é o serviço</h2>
            <p>
                O Simu OAB é uma ferramenta gratuita para treinar para a 1ª fase do Exame de Ordem, mantida por Danillo
                Teodoro como projeto pessoal. Você pode fazer simulados como visitante ou criar uma conta para guardar o
                histórico e ver estatísticas.
            </p>
            <p>
                <strong>O site não é oficial</strong> e não tem vínculo, patrocínio ou aprovação da Ordem dos Advogados do Brasil
                (OAB) nem da Fundação Getulio Vargas (FGV). Os nomes são usados só para identificar a prova.
            </p>

            <h2>3. Questões, gabaritos e comentários</h2>
            <ul>
                <li>
                    As questões reproduzem provas já aplicadas do Exame de Ordem Unificado, divulgadas publicamente, com
                    finalidade de estudo. Os créditos das provas são da OAB e da banca organizadora.
                </li>
                <li>
                    Os gabaritos seguem os gabaritos oficiais definitivos, incluindo as anulações. Os comentários são escritos
                    para ajudar no estudo e <strong>podem conter erros ou ficar desatualizados</strong> com mudanças na lei e na
                    jurisprudência.
                </li>
                <li>
                    Encontrou um erro? Use o botão de reportar erro durante a prova ou escreva para <Mail />. Se você é titular de
                    algum direito sobre o conteúdo e quer que algo seja retirado, fale com a gente pelo mesmo email.
                </li>
            </ul>

            <h2>4. Sua conta</h2>
            <ul>
                <li>Informe um nome e um email verdadeiros e mantenha sua senha em segredo.</li>
                <li>A conta é pessoal; você é responsável pelo que for feito com ela.</li>
                <li>
                    Você pode excluir sua conta quando quiser em <Link to="/conta/senha">Minha conta › Segurança</Link>.
                </li>
            </ul>

            <h2>5. O que não é permitido</h2>
            <ul>
                <li>tentar invadir, sobrecarregar ou burlar a segurança e os limites do site;</li>
                <li>usar robôs ou programas para copiar o conteúdo em massa ou criar contas em série;</li>
                <li>usar a conta de outra pessoa ou se passar por alguém;</li>
                <li>enviar ao suporte conteúdo ofensivo, ilegal ou spam;</li>
                <li>revender ou explorar comercialmente o site ou seu conteúdo.</li>
            </ul>
            <p>Quem descumprir estas regras pode ter o acesso suspenso ou a conta excluída.</p>

            <h2>6. Disponibilidade</h2>
            <p>
                O site é oferecido “como está”, de graça. Fazemos o possível para mantê-lo no ar e correto, mas ele pode ficar
                fora do ar, mudar ou deixar de existir, e não garantimos que esteja livre de falhas. Se o serviço for
                encerrado, avisaremos com antecedência sempre que possível para que você possa baixar seus dados.
            </p>

            <h2>7. Responsabilidade</h2>
            <p>
                O Simu OAB é um material de apoio e não substitui seu estudo, os materiais oficiais nem um curso. Não
                garantimos aprovação no Exame de Ordem. Na medida permitida pela lei, não respondemos por decisões tomadas
                apenas com base no conteúdo do site.
            </p>

            <h2>8. Propriedade intelectual</h2>
            <p>
                O nome Simu OAB, a logo, o visual do site e os comentários próprios pertencem ao autor. As provas e os
                gabaritos oficiais pertencem aos seus respectivos titulares.
            </p>

            <h2>9. Mudanças nos Termos</h2>
            <p>
                Podemos atualizar estes Termos. A data no topo mostra a versão atual; mudanças importantes serão avisadas no
                site. Continuar usando o site depois disso significa aceitar a nova versão.
            </p>

            <h2>10. Lei aplicável</h2>
            <p>
                Estes Termos seguem as leis do Brasil, incluindo o Marco Civil da Internet, a LGPD e o Código de Defesa do
                Consumidor. Eventuais conflitos podem ser resolvidos no foro do seu domicílio.
            </p>

            <h2>11. Contato</h2>
            <p>Dúvidas sobre estes Termos: <Mail />.</p>
        </LegalPage>
    );
}
