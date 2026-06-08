import { useMemo, useState } from "react";
import { Plus, Pencil, Trash2, Users, X, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import {
  useClientAdsAccounts,
  useClientAccountUsers,
  type AdsAccountRow,
  type AdsPlataforma,
} from "@/hooks/useAdsAdmin";
import {
  useUpsertAdsAccount,
  useDeleteAdsAccount,
  useSetAccountTeam,
} from "@/hooks/useAdsAdminMutations";

// Aba "Contas de anúncio" para /admin/clients/$clientId.
// CRUD de ads_accounts do cliente + gestão de "equipe por conta" (ads_account_users).
// `client` vem do route loader (useAdminClient) e traz client_users aninhados.

interface ClientUser {
  id: string;
  email: string;
  nome: string;
  ativo: boolean;
}
interface ClientLike {
  id: string;
  nome: string;
  client_users: ClientUser[];
}

function PlataformaBadge({ p }: { p: AdsPlataforma }) {
  const meta = p === "meta";
  return (
    <span
      className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
        meta ? "bg-primary-soft text-primary" : "bg-warning-soft text-warning"
      }`}
    >
      {meta ? "Meta" : "Google"}
    </span>
  );
}

export function AdsAccountsTab({ client }: { client: ClientLike }) {
  const accountsQ = useClientAdsAccounts(client.id);
  const linksQ = useClientAccountUsers(client.id);
  const del = useDeleteAdsAccount();

  const [editing, setEditing] = useState<AdsAccountRow | null>(null);
  const [creating, setCreating] = useState(false);
  const [teamFor, setTeamFor] = useState<AdsAccountRow | null>(null);

  const activeUsers = useMemo(
    () => client.client_users.filter((u) => u.ativo),
    [client.client_users],
  );

  const usersByAccount = useMemo(() => {
    const m = new Map<string, Set<string>>();
    for (const l of linksQ.data ?? []) {
      if (!m.has(l.account_id)) m.set(l.account_id, new Set());
      m.get(l.account_id)!.add(l.client_user_id);
    }
    return m;
  }, [linksQ.data]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs text-foreground-soft">
          Contas de Meta/Google vinculadas a <strong>{client.nome}</strong>. A “equipe” de
          uma conta restringe quais usuários do cliente a enxergam — usuário sem nenhuma
          equipe vê todas as contas.
        </p>
        <button
          type="button"
          onClick={() => setCreating(true)}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground transition hover:brightness-110"
        >
          <Plus className="h-3.5 w-3.5" /> Adicionar conta
        </button>
      </div>

      {accountsQ.isLoading ? (
        <div className="rounded-xl border border-card-line bg-card p-8 text-center text-sm text-foreground-soft">
          Carregando…
        </div>
      ) : (accountsQ.data ?? []).length === 0 ? (
        <div className="rounded-xl border border-dashed border-card-line bg-card p-8 text-center text-sm text-foreground-soft">
          Nenhuma conta de anúncio cadastrada para este cliente.
        </div>
      ) : (
        <div className="space-y-2">
          {(accountsQ.data ?? []).map((a) => {
            const team = usersByAccount.get(a.id);
            return (
              <div
                key={a.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-card-line bg-card p-4"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <PlataformaBadge p={a.plataforma} />
                    <span className="truncate font-semibold">{a.nome}</span>
                    {!a.ativo && (
                      <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-bold uppercase text-foreground-soft">
                        Inativa
                      </span>
                    )}
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-foreground-soft">
                    <code className="font-mono">{a.external_account_id}</code>
                    {a.last_sync_at && (
                      <span className="inline-flex items-center gap-1">
                        <RefreshCw className="h-3 w-3" />
                        {new Date(a.last_sync_at).toLocaleDateString("pt-BR")}
                      </span>
                    )}
                    <span>
                      Equipe:{" "}
                      {team && team.size > 0 ? `${team.size} usuário(s)` : "todos veem"}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setTeamFor(a)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-card-line px-3 py-1.5 text-xs font-semibold transition hover:bg-card-soft"
                  >
                    <Users className="h-3.5 w-3.5" /> Equipe
                  </button>
                  <button
                    onClick={() => setEditing(a)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-card-line px-3 py-1.5 text-xs font-semibold transition hover:bg-card-soft"
                  >
                    <Pencil className="h-3.5 w-3.5" /> Editar
                  </button>
                  <button
                    onClick={async () => {
                      if (!confirm(`Remover a conta "${a.nome}"? As métricas dela serão apagadas.`)) return;
                      try {
                        await del.mutateAsync({ id: a.id, client_id: client.id });
                        toast.success("Conta removida");
                      } catch (err) {
                        toast.error("Erro ao remover", {
                          description: err instanceof Error ? err.message : "",
                        });
                      }
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-destructive/30 bg-destructive-soft px-3 py-1.5 text-xs font-semibold text-destructive transition hover:bg-destructive/20"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Remover
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {(creating || editing) && (
        <AccountDialog
          clientId={client.id}
          account={editing}
          onClose={() => {
            setCreating(false);
            setEditing(null);
          }}
        />
      )}
      {teamFor && (
        <TeamDialog
          clientId={client.id}
          account={teamFor}
          users={activeUsers}
          current={usersByAccount.get(teamFor.id) ?? new Set()}
          onClose={() => setTeamFor(null)}
        />
      )}
    </div>
  );
}

function AccountDialog({
  clientId,
  account,
  onClose,
}: {
  clientId: string;
  account: AdsAccountRow | null;
  onClose: () => void;
}) {
  const upsert = useUpsertAdsAccount();
  const [form, setForm] = useState({
    plataforma: (account?.plataforma ?? "meta") as AdsPlataforma,
    external_account_id: account?.external_account_id ?? "",
    nome: account?.nome ?? "",
    evento_conversao_principal: account?.evento_conversao_principal ?? "",
    ativo: account?.ativo ?? true,
  });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.external_account_id.trim() || !form.nome.trim()) {
      toast.error("Preencha o ID da conta e o nome");
      return;
    }
    try {
      await upsert.mutateAsync({
        id: account?.id,
        client_id: clientId,
        plataforma: form.plataforma,
        external_account_id: form.external_account_id,
        nome: form.nome,
        evento_conversao_principal: form.evento_conversao_principal.trim() || null,
        ativo: form.ativo,
      });
      toast.success(account ? "Conta atualizada" : "Conta adicionada");
      onClose();
    } catch (err) {
      toast.error("Erro ao salvar", { description: err instanceof Error ? err.message : "" });
    }
  };

  return (
    <Modal title={account ? "Editar conta de anúncio" : "Nova conta de anúncio"} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <Field label="Plataforma">
          <select
            value={form.plataforma}
            onChange={(e) => setForm({ ...form, plataforma: e.target.value as AdsPlataforma })}
            className="input"
          >
            <option value="meta">Meta</option>
            <option value="google">Google</option>
          </select>
        </Field>
        <Field
          label="ID externo da conta"
          hint="Meta: act_XXXXXXXXX · Google: customer_id (10 dígitos, sem hífens)"
        >
          <input
            value={form.external_account_id}
            onChange={(e) => setForm({ ...form, external_account_id: e.target.value })}
            className="input"
            placeholder={form.plataforma === "meta" ? "act_123456789" : "1234567890"}
          />
        </Field>
        <Field label="Nome de exibição">
          <input
            value={form.nome}
            onChange={(e) => setForm({ ...form, nome: e.target.value })}
            className="input"
            placeholder="Ex: Cometa — São Miguel"
          />
        </Field>
        <Field label="Evento de conversão principal (opcional)" hint="Ex: lead, purchase, conversions">
          <input
            value={form.evento_conversao_principal}
            onChange={(e) => setForm({ ...form, evento_conversao_principal: e.target.value })}
            className="input"
          />
        </Field>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={form.ativo}
            onChange={(e) => setForm({ ...form, ativo: e.target.checked })}
            className="h-4 w-4"
          />
          Conta ativa
        </label>
        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-card-line px-4 py-2 text-sm font-semibold transition hover:bg-card-soft"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={upsert.isPending}
            className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition hover:brightness-110 disabled:opacity-60"
          >
            {upsert.isPending ? "Salvando…" : "Salvar"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

function TeamDialog({
  clientId,
  account,
  users,
  current,
  onClose,
}: {
  clientId: string;
  account: AdsAccountRow;
  users: { id: string; email: string; nome: string }[];
  current: Set<string>;
  onClose: () => void;
}) {
  const setTeam = useSetAccountTeam();
  const [sel, setSel] = useState<Set<string>>(new Set(current));

  const toggle = (id: string) =>
    setSel((prev) => {
      const n = new Set(prev);
      n.has(id) ? n.delete(id) : n.add(id);
      return n;
    });

  const submit = async () => {
    try {
      await setTeam.mutateAsync({
        account_id: account.id,
        client_id: clientId,
        client_user_ids: Array.from(sel),
      });
      toast.success("Equipe da conta atualizada");
      onClose();
    } catch (err) {
      toast.error("Erro ao salvar equipe", { description: err instanceof Error ? err.message : "" });
    }
  };

  return (
    <Modal title={`Equipe — ${account.nome}`} onClose={onClose}>
      <p className="mb-3 text-xs text-foreground-soft">
        Marque os usuários do cliente que devem ficar <strong>restritos</strong> a esta conta.
        Usuário sem nenhuma equipe (em qualquer conta) continua vendo <strong>todas</strong> as contas.
      </p>
      {users.length === 0 ? (
        <div className="rounded-lg border border-dashed border-card-line p-4 text-center text-sm text-foreground-soft">
          Este cliente ainda não tem usuários ativos (aba “Acesso”).
        </div>
      ) : (
        <div className="space-y-1.5">
          {users.map((u) => (
            <label
              key={u.id}
              className="flex cursor-pointer items-center gap-3 rounded-md border border-card-line bg-card-soft p-2.5 transition hover:bg-card"
            >
              <input
                type="checkbox"
                checked={sel.has(u.id)}
                onChange={() => toggle(u.id)}
                className="h-4 w-4"
              />
              <div className="min-w-0">
                <div className="text-sm font-medium">{u.nome}</div>
                <div className="truncate text-xs text-foreground-soft">{u.email}</div>
              </div>
            </label>
          ))}
        </div>
      )}
      <div className="mt-4 flex justify-end gap-2">
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg border border-card-line px-4 py-2 text-sm font-semibold transition hover:bg-card-soft"
        >
          Cancelar
        </button>
        <button
          type="button"
          onClick={submit}
          disabled={setTeam.isPending}
          className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition hover:brightness-110 disabled:opacity-60"
        >
          {setTeam.isPending ? "Salvando…" : "Salvar equipe"}
        </button>
      </div>
    </Modal>
  );
}

function Modal({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={onClose}>
      <div
        className="w-full max-w-md rounded-xl border border-card-line bg-card p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between gap-3">
          <h3 className="font-display text-base font-bold">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-foreground-soft transition hover:bg-card-soft hover:text-foreground"
            aria-label="Fechar"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label className="mb-1 block text-xs font-semibold">{label}</label>
      {children}
      {hint && <div className="mt-1 text-xs text-foreground-soft">{hint}</div>}
    </div>
  );
}
