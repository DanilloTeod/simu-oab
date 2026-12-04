import { useCallback, useState } from 'react';
import { useToast } from '@/components/Toast/ToastProvider';

export type FormErrorTarget = 'form' | 'senhaAtual' | 'email' | 'senha' | 'nome' | 'codigo';
export type FieldErrors = Partial<Record<FormErrorTarget | 'confirmacao', string>>;

const DEFAULT_MESSAGE = 'Confira os dados informados e tente novamente.';

/**
 * Para onde vai uma mensagem de erro do servidor, com as mesmas regras da versão
 * antiga (mostrarErroDeFormulario): credenciais no topo do formulário, o resto no
 * campo que a mensagem cita; sem campo, vira notificação (null).
 */
export function formErrorTarget(message: string): FormErrorTarget | null {
    if (/email ou senha|credenciais/i.test(message)) return 'form';
    if (/senha atual/i.test(message)) return 'senhaAtual';
    if (/^código/i.test(message)) return 'codigo';
    if (/email/i.test(message)) return 'email';
    if (/senha/i.test(message)) return 'senha';
    if (/nome/i.test(message)) return 'nome';
    return null;
}

/** Erros por campo de um formulário, mais `showError` que distribui a mensagem do servidor. */
export function useFormErrors(available: FormErrorTarget[]) {
    const notify = useToast();
    const [errors, setErrors] = useState<FieldErrors>({});

    const showError = useCallback((error: unknown, fallback = DEFAULT_MESSAGE) => {
        const message = error instanceof Error && error.message ? error.message : fallback;
        const target = formErrorTarget(message);
        if (target && (target === 'form' || available.includes(target))) setErrors({ [target]: message });
        else notify(message, 'error');
    }, [available, notify]);

    return { errors, setErrors, showError, clearErrors: useCallback(() => setErrors({}), []) };
}

/** Só caminhos internos: evita mandar o aluno para outro site depois do login. */
export function safeNext(next: string | null): string {
    return next && next.startsWith('/') && !next.startsWith('//') ? next : '/';
}
