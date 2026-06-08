import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/lib/supabase";

// Leitura (admin) das contas de anúncio de um cliente e dos vínculos de equipe.
// RLS: admin vê tudo (is_admin); escrita controlada pelas policies *_ins/_upd/_del.
// Convenção igual aos demais hooks de admin (useAdmin.ts).

export type AdsPlataforma = "meta" | "google";

export interface AdsAccountRow {
  id: string;
  client_id: string;
  plataforma: AdsPlataforma;
  external_account_id: string;
  nome: string;
  moeda: string;
  evento_conversao_principal: string | null;
  ativo: boolean;
  last_sync_at: string | null;
  last_sync_status: string | null;
  created_at: string;
}

export function useClientAdsAccounts(clientId: string | undefined) {
  return useQuery({
    queryKey: ["admin", "ads-accounts", clientId],
    enabled: !!clientId,
    staleTime: 30_000,
    queryFn: async (): Promise<AdsAccountRow[]> => {
      const { data, error } = await supabase
        .from("ads_accounts")
        .select(
          "id, client_id, plataforma, external_account_id, nome, moeda, evento_conversao_principal, ativo, last_sync_at, last_sync_status, created_at",
        )
        .eq("client_id", clientId!)
        .order("plataforma", { ascending: true })
        .order("nome", { ascending: true });
      if (error) throw error;
      return (data ?? []) as AdsAccountRow[];
    },
  });
}

export interface AccountUserLink {
  account_id: string;
  client_user_id: string;
  ativo: boolean;
}

/**
 * Todos os vínculos conta↔usuário das contas de UM cliente.
 * A UI usa isso para saber, por conta, quais client_users estão restritos a ela.
 * Lembrete da semântica opt-in: um client_user SEM nenhum vínculo vê TODAS as
 * contas do cliente; COM vínculos, fica restrito às contas vinculadas.
 */
export function useClientAccountUsers(clientId: string | undefined) {
  return useQuery({
    queryKey: ["admin", "ads-account-users", clientId],
    enabled: !!clientId,
    staleTime: 30_000,
    queryFn: async (): Promise<AccountUserLink[]> => {
      // ads_account_users não tem client_id; filtra pelas contas do cliente via join embutido.
      const { data, error } = await supabase
        .from("ads_account_users")
        .select("account_id, client_user_id, ativo, ads_accounts!inner(client_id)")
        .eq("ads_accounts.client_id", clientId!);
      if (error) throw error;
      return (data ?? []).map((r: any) => ({
        account_id: r.account_id,
        client_user_id: r.client_user_id,
        ativo: r.ativo,
      }));
    },
  });
}
