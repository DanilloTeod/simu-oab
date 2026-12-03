import { createContext, useContext } from 'react';
import type { AdminRole } from '@/api/admin';
import type { AdminAccess, AdminArea } from '@/api/types';

/** Backend antigo (sem `access`): o painel continua mostrando tudo. */
export const FULL_ACCESS: AdminAccess = {
    owner: true,
    areas: ['visao_geral', 'alunos', 'excluir_contas', 'nova_conta', 'excluidas', 'apoio', 'apoiadores', 'emails', 'novidades'],
};

export interface AdminAccessValue extends AdminAccess {
    /** Cargos criados pelos owners (vazio para quem não é owner). */
    roles: AdminRole[];
}

export const AdminAccessContext = createContext<AdminAccessValue>({ ...FULL_ACCESS, roles: [] });

export function useAdminAccess(): AdminAccessValue {
    return useContext(AdminAccessContext);
}

export function can(access: AdminAccess, area: AdminArea): boolean {
    return access.areas.includes(area);
}
