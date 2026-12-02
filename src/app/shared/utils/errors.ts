import { HttpErrorResponse } from '@angular/common/http';
import { FormGroup } from '@angular/forms';
import { ApiError } from '../../core/models/api.models';
const messages: Record<string, string> = {
  INVALID_CREDENTIALS: 'E-mail ou senha inválidos.',
  UNAUTHORIZED: 'Sua sessão expirou. Entre novamente para continuar.',
  CSRF_INVALID: 'A proteção da sessão foi atualizada. Confira os dados antes de tentar novamente.',
  SESSION_CHANGED: 'Sua conta mudou. Atualize os dados antes de continuar.',
  EMAIL_UNAVAILABLE:
    'Não foi possível cadastrar este e-mail. Confira os dados ou entre na sua conta.',
  ALREADY_PARTICIPATING: 'Você já participa deste grupo. Acesse-o em Meus grupos.',
  NOT_PARTICIPATING: 'Você não participa deste grupo. Entre pelo convite para participar.',
  GROUP_DRAWN:
    'O sorteio já foi realizado. A lista de participantes e as restrições estão fechadas.',
  PARTICIPANT_LIMIT: 'Este grupo chegou ao limite de 200 participantes.',
  DUPLICATE_RESTRICTION: 'Essa restrição já está cadastrada.',
  INSUFFICIENT_PARTICIPANTS: 'Convide pelo menos 3 participantes para realizar o sorteio.',
  IMPOSSIBLE_DRAW:
    'As restrições impedem uma combinação válida. Revise as restrições e tente novamente.',
  GROUP_BUSY: 'Outra operação está em andamento. Atualize os dados antes de tentar novamente.',
  CONFLICT: 'Os dados mudaram. Atualize a página antes de tentar novamente.',
  SELF_RESTRICTION: 'Escolha duas pessoas diferentes. Ninguém tira a si mesmo.',
  NOT_FOUND: 'Este grupo ou item não foi encontrado. Confira o convite ou atualize os dados.',
  FORBIDDEN: 'Este acesso não tem permissão para administrar este grupo.',
  PAYLOAD_TOO_LARGE: 'O texto enviado é muito grande. Reduza os campos e tente novamente.',
  RATE_LIMITED: 'Muitas tentativas de acesso. Aguarde o tempo indicado antes de tentar novamente.',
  INVALID_REQUEST: 'Confira o identificador e os campos informados.',
  VALIDATION_ERROR: 'Verifique os campos destacados e tente novamente.',
};
export function apiError(error: unknown): Partial<ApiError> {
  if (!(error instanceof HttpErrorResponse) || !error.error || typeof error.error !== 'object')
    return {};
  return error.error as Partial<ApiError>;
}
export function errorMessage(error: unknown, form?: FormGroup): string {
  if (!(error instanceof HttpErrorResponse))
    return 'Não foi possível confirmar a operação. Atualize os dados antes de tentar novamente.';
  const data = apiError(error);
  if (form && Array.isArray(data.errors))
    for (const e of data.errors) {
      const control = form.get(e.field);
      control?.setErrors({ ...control.errors, server: e.message });
      control?.markAsTouched();
    }
  if (error.status === 0)
    return 'Não conseguimos conectar ao servidor. Confira sua conexão e tente novamente. Se enviou uma alteração, confira o resultado antes de tentar novamente.';
  if (error.status >= 500)
    return 'O servidor não conseguiu concluir a solicitação. Atualize os dados antes de repetir uma alteração.';
  if (data.code && messages[data.code]) return messages[data.code];
  return 'Não foi possível concluir. Confira os dados e tente novamente.';
}
