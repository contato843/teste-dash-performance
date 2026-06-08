import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";
import type { AdsPlataforma } from "./useAdsAdmin";

// Escrita (admin) das contas de anúncio e da equipe por conta.
// Padrão idêntico ao useAdminMutations.ts: supabase-js direto sob RLS de admin
// (policies *_ins/_upd/_del exigem is_admin()) + record_audit best-effort + invalidação.
// Sem service_role / Edge Function: nenhuma destas operações toca auth.users.

async function audit(
  acao: string,
  target_id: string,
  client_id: string | null,
  metadata: Record<string, unknown> = {},
) {
  // best-effort (igual useUpdateClientUserNome/useOcultarDemanda): se o CHECK de
  // access_logs ainda não tiver o acao novo, não bloqueia a operação.
  try {
    await supabase.rpc("record_audit", {
      p_acao: acao,
      p_target_type: "ads_account",
      p_target_id: target_id,
      p_metadata: metadata,
      p_client_id: client_id,
      p_user_agent: typeof navigator !== "undefined" ? navigator.userAgent : null,
    });
  } catch {
    /* não bloqueia */
  }
}

export interface UpsertAdsAccountInput {
  id?: string; // presente = update; ausente = insert
  client_id: string;
  plataforma: AdsPlataforma;
  external_account_id: string;
  nome: string;
  evento_conversao_principal?: string | null;
  ativo?: boolean;
}

export function useUpsertAdsAccount() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: UpsertAdsAccountInput): Promise<string> => {
      const patch = {
        client_id: input.client_id,
        plataforma: input.plataforma,
        external_account_id: input.external_account_id.trim(),
        nome: input.nome.trim(),
        evento_conversao_principal: input.evento_conversao_principal ?? null,
        ...(input.ativo !== undefined ? { ativo: input.ativo } : {}),
      };
      if (input.id) {
        const { error } = await supabase.from("ads_accounts").update(patch).eq("id", input.id);
        if (error) throw error;
        await audit("ads_account_updated", input.id, input.client_id, { nome: patch.nome });
        return input.id;
      }
      const { data, error } = await supabase
        .from("ads_accounts")
        .insert(patch)
        .select("id")
        .single();
      if (error) throw error;
      await audit("ads_account_created", data.id, input.client_id, {
        plataforma: patch.plataforma,
        external_account_id: patch.external_account_id,
      });
      return data.id as string;
    },
    onSuccess: (_id, { client_id }) => {
      qc.invalidateQueries({ queryKey: ["admin", "ads-accounts", client_id] });
    },
  });
}

export function useDeleteAdsAccount() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { id: string; client_id: string }) => {
      const { error } = await supabase.from("ads_accounts").delete().eq("id", input.id);
      if (error) throw error;
      await audit("ads_account_deleted", input.id, input.client_id);
    },
    onSuccess: (_d, { client_id }) => {
      qc.invalidateQueries({ queryKey: ["admin", "ads-accounts", client_id] });
      qc.invalidateQueries({ queryKey: ["admin", "ads-account-users", client_id] });
    },
  });
}

/**
 * Define o conjunto EXATO de client_users restritos a uma conta (a "equipe").
 * Remove vínculos que saíram e insere os novos. Vazio = ninguém restrito a esta
 * conta (lembrando que a restrição é por usuário: um usuário sem nenhum vínculo
 * vê todas as contas do cliente).
 */
export function useSetAccountTeam() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      account_id: string;
      client_id: string;
      client_user_ids: string[];
    }) => {
      const ids = Array.from(new Set(input.client_user_ids));
      // Remove os que não estão mais na lista
      let del = supabase.from("ads_account_users").delete().eq("account_id", input.account_id);
      if (ids.length > 0) del = del.not("client_user_id", "in", `(${ids.join(",")})`);
      const { error: delErr } = await del;
      if (delErr) throw delErr;
      // Upsert dos atuais
      if (ids.length > 0) {
        const rows = ids.map((cu) => ({
          account_id: input.account_id,
          client_user_id: cu,
          ativo: true,
        }));
        const { error: upErr } = await supabase
          .from("ads_account_users")
          .upsert(rows, { onConflict: "account_id,client_user_id" });
        if (upErr) throw upErr;
      }
      await audit("ads_account_team_set", input.account_id, input.client_id, {
        client_user_ids: ids,
      });
    },
    onSuccess: (_d, { client_id }) => {
      qc.invalidateQueries({ queryKey: ["admin", "ads-account-users", client_id] });
    },
  });
}
