// App.jsx — SPA mínima "meia meia meia" (React + axios)
// Entregas: 4 (login), 5 (principal), 6 (cadastro materiais), 7 (gestão de estoque)
import { useEffect, useMemo, useState } from "react";
import axios from "axios";
import "./App.css";

const API = axios.create({
  baseURL: "http://localhost:3000",
  timeout: 8000,
});

// util
const notEmpty = (v) => String(v ?? "").trim().length > 0;
const toInt = (v, def = 0) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : def;
};

export default function App() {
  // -------------------------------
  // estado global simples
  // -------------------------------
  const [view, setView] = useState("login"); // 'login' | 'home' | 'materiais' | 'estoque'
  const [user, setUser] = useState(null); // {id, nome, email}

  // -------------------------------
  // login (4)
  // -------------------------------
  const [loginEmail, setLoginEmail] = useState("");
  const [loginSenha, setLoginSenha] = useState("");
  const doLogin = async (e) => {
    e?.preventDefault();
    if (!notEmpty(loginEmail) || !notEmpty(loginSenha)) {
      alert("Informe email e senha.");
      return;
    }
    try {
      const { data } = await API.post("/auth/login", {
        email: loginEmail,
        senha: loginSenha,
      });
      setUser(data);
      setView("home");
      setLoginEmail("");
      setLoginSenha("");
    } catch (err) {
      alert(err?.response?.data?.error || "Falha no login");
    }
  };

  const logout = () => {
    setUser(null);
    setView("login");
  };

  // -------------------------------
  // materiais (6) + uso em estoque (7)
  // -------------------------------
  const [materiais, setMateriais] = useState([]);
  const [loadingMateriais, setLoadingMateriais] = useState(false);
  const [q, setQ] = useState(""); // busca

  // form materiais
  const emptymateriais = { id: null, nome: "", quantidade: 0, estoque_minimo: 0 };
  const [materiaisForm, setmateriaisForm] = useState(emptymateriais);
  const [editandoId, setEditandoId] = useState(null);

  const carregarMateriais = async (term = q) => {
    setLoadingMateriais(true);
    try {
      const url = notEmpty(term) ? `/materiais?q=${encodeURIComponent(term)}` : "/materiais";
      const { data } = await API.get(url);
      setMateriais(Array.isArray(data) ? data : []);
    } catch (e) {
      alert("Erro ao carregar materiais");
    } finally {
      setLoadingMateriais(false);
    }
  };

  useEffect(() => {
    if (view === "materiais" || view === "estoque") carregarMateriais();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view]);

  const materiaisOrdenados = useMemo(() => {
    // 7.1.1 — ordem alfabética no FRONT (não confiar na ordenação do backend)
    return [...materiais].sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR", { sensitivity: "base" }));
  }, [materiais]);

  const limparmateriaisForm = () => {
    setmateriaisForm(emptymateriais);
    setEditandoId(null);
  };

  const validarmateriaisForm = () => {
    const { nome, quantidade, estoque_minimo } = materiaisForm;
    if (!notEmpty(nome)) return "Informe o nome do materiais.";
    if (toInt(quantidade) < 0) return "Quantidade não pode ser negativa.";
    if (toInt(estoque_minimo) < 0) return "Estoque mínimo não pode ser negativo.";
    return null;
    // 6.1.6 — validações mínimas
  };

  const criarmateriais = async () => {
    const msg = validarmateriaisForm();
    if (msg) return alert(msg);
    try {
      await API.post("/materiais", {
        nome: materiaisForm.nome.trim(),
        quantidade: toInt(materiaisForm.quantidade),
        estoque_minimo: toInt(materiaisForm.estoque_minimo),
      });
      await carregarMateriais();
      limparmateriaisForm();
    } catch (e) {
      alert(e?.response?.data?.error || "Erro ao criar materiais");
    }
  };

  const iniciarEdicao = (p) => {
    setEditandoId(p.id);
    setmateriaisForm({
      id: p.id,
      nome: p.nome,
      quantidade: p.quantidade,
      estoque_minimo: p.estoque_minimo,
    });
  };

  const salvarmateriais = async () => {
    if (!editandoId) return;
    const msg = validarmateriaisForm();
    if (msg) return alert(msg);
    try {
      await API.put(`/materiais/${editandoId}`, {
        nome: materiaisForm.nome.trim(),
        quantidade: toInt(materiaisForm.quantidade),
        estoque_minimo: toInt(materiaisForm.estoque_minimo),
      });
      await carregarMateriais();
      limparmateriaisForm();
    } catch (e) {
      alert(e?.response?.data?.error || "Erro ao salvar materiais");
    }
  };

  const excluirmateriais = async (id) => {
    if (!window.confirm("Excluir este materiais?")) return;
    try {
      await API.delete(`/materiais/${id}`);
      await carregarMateriais();
      // 6.1.5 — excluir
    } catch (e) {
      alert(e?.response?.data?.error || "Erro ao excluir materiais");
    }
  };

  const buscar = async (e) => {
    e?.preventDefault();
    await carregarMateriais(q);
    // 6.1.2 — busca atualiza a listagem
  };

  // -------------------------------
  // gestão de estoque (7)
  // -------------------------------
  const [movmateriaisId, setMovmateriaisId] = useState("");
  const [movTipo, setMovTipo] = useState("entrada"); // entrada|saida
  const [movQuantidade, setMovQuantidade] = useState("");
  const [movData, setMovData] = useState(""); // date (yyyy-mm-dd)
  const [movObs, setMovObs] = useState("");

  const enviarMovimentacao = async () => {
    if (!user) return alert("Faça login.");
    if (!movmateriaisId) return alert("Selecione um materiais.");
    if (!["entrada", "saida"].includes(movTipo)) return alert("Tipo inválido.");
    const qtd = toInt(movQuantidade);
    if (!(qtd > 0)) return alert("Informe uma quantidade > 0.");

    try {
      const payload = {
        materiais_id: Number(movmateriaisId),
        usuario_id: user.id,
        tipo: movTipo,
        quantidade: qtd,
        data_movimentacao: notEmpty(movData) ? new Date(movData).toISOString() : null, // 7.1.3
        observacao: notEmpty(movObs) ? movObs.trim() : null,
      };
      const { data } = await API.post("/movimentacoes", payload);
      // data.materiais.abaxo_do_minimo (do backend)
      alert("Movimentação registrada com sucesso.");
      if (data?.materiais?.abaixo_do_minimo) {
        alert("⚠️ Estoque abaixo do mínimo para este materiais!");
      }
      // atualizar listagem para refletir novo saldo
      await carregarMateriais();
      // limpar form
      setMovQuantidade("");
      setMovObs("");
      // manter materiais/tipo/data para facilitar uso contínuo
    } catch (e) {
      alert(e?.response?.data?.error || "Erro ao registrar movimentação");
    }
  };

  // -------------------------------
  // Render
  // -------------------------------
  return (
    <div className="app-container">
      <h1>Gestão de Estoque Academia</h1>

      {/* LOGIN (4) */}
      {view === "login" && (
        <section className="form" aria-label="login">
          <h2>Login</h2>
          <div className="input-container">
            <label>Email</label>
            <input
              type="email"
              value={loginEmail}
              onChange={(e) => setLoginEmail(e.target.value)}
              placeholder="ana@example.com"
              required
            />
          </div>
          <div className="input-container">
            <label>Senha</label>
            <input
              type="password"
              value={loginSenha}
              onChange={(e) => setLoginSenha(e.target.value)}
              placeholder="•••••••"
              required
            />
          </div>
          <button onClick={doLogin}>Entrar</button>
        </section>
      )}

      {/* HOME (5) */}
      {view === "home" && (
        <section className="form" aria-label="home">
          <h2>Olá, {user?.nome}</h2>
          <div style={{ display: "flex", gap: 10 }}>
            <button onClick={() => setView("materiais")}>Cadastro de materiais</button>
            <button onClick={() => setView("estoque")}>Gestão de Estoque</button>
            <button onClick={logout}>Sair</button>
          </div>
        </section>
      )}

      {/* CADASTRO DE materiais (6) */}
      {view === "materiais" && (
        <section className="form" aria-label="materiais">
          <h2>Cadastro de materiais</h2>

          {/* busca (6.1.2) */}
          <form onSubmit={buscar} style={{ width: "100%", display: "flex", gap: 8 }}>
            <input
              type="text"
              placeholder="Buscar por nome (ex.: arrastão)"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
            <button type="submit">Buscar</button>
            <button type="button" onClick={() => { setQ(""); carregarMateriais(""); }}>
              Limpar
            </button>
          </form>

          {/* form criar/editar (6.1.3–6.1.4–6.1.6) */}
          <div style={{ width: "100%", display: "grid", gap: 8 }}>
            <div className="input-container">
              <label>Nome</label>
              <input
                type="text"
                value={materiaisForm.nome}
                onChange={(e) => setmateriaisForm((s) => ({ ...s, nome: e.target.value }))}
                placeholder='ex.: "meia meia meia arrastão"'
                required
              />
            </div>
            <div className="input-container">
              <label>Quantidade</label>
              <input
                type="number"
                value={materiaisForm.quantidade}
                onChange={(e) => setmateriaisForm((s) => ({ ...s, quantidade: e.target.value }))}
                min={0}
              />
            </div>
            <div className="input-container">
              <label>Estoque mínimo</label>
              <input
                type="number"
                value={materiaisForm.estoque_minimo}
                onChange={(e) => setmateriaisForm((s) => ({ ...s, estoque_minimo: e.target.value }))}
                min={0}
              />
            </div>

            <div style={{ display: "flex", gap: 8 }}>
              {editandoId ? (
                <>
                  <button type="button" onClick={salvarmateriais}>Salvar alterações</button>
                  <button type="button" onClick={limparmateriaisForm}>Cancelar</button>
                </>
              ) : (
                <button type="button" onClick={criarmateriais}>Cadastrar materiais</button>
              )}
              <button type="button" onClick={() => setView("home")}>Voltar</button>
            </div>
          </div>

          {/* listagem (6.1.1) — em tabela; (6.1.5) excluir; editar */}
          <div style={{ width: "100%", marginTop: 10 }}>
            {loadingMateriais && <p>Carregando...</p>}
            {!loadingMateriais && (
              <table style={{ width: "100%", borderCollapse: "collapse" }}>
                <thead>
                  <tr>
                    <th style={{ textAlign: "left" }}>Nome</th>
                    <th>Qtd</th>
                    <th>Mín</th>
                    <th>Alerta</th>
                    <th>Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {materiaisOrdenados.map((p) => (
                    <tr key={p.id}>
                      <td>{p.nome}</td>
                      <td style={{ textAlign: "center" }}>{p.quantidade}</td>
                      <td style={{ textAlign: "center" }}>{p.estoque_minimo}</td>
                      <td style={{ textAlign: "center" }}>
                        {p.quantidade < p.estoque_minimo ? "⚠️" : "—"}
                      </td>
                      <td style={{ display: "flex", gap: 6, justifyContent: "center" }}>
                        <button type="button" onClick={() => iniciarEdicao(p)}>Editar</button>
                        <button type="button" onClick={() => excluirmateriais(p.id)}>Excluir</button>
                      </td>
                    </tr>
                  ))}
                  {materiaisOrdenados.length === 0 && (
                    <tr><td colSpan={5}>Nenhum materiais.</td></tr>
                  )}
                </tbody>
              </table>
            )}
          </div>
        </section>
      )}

      {/* GESTÃO DE ESTOQUE (7) */}
      {view === "estoque" && (
        <section className="form" aria-label="estoque">
          <h2>Gestão de Estoque</h2>

          {/* listagem alfabética (7.1.1) */}
          <div style={{ width: "100%" }}>
            <h3>materiais (ordem alfabética)</h3>
            <ul style={{ listStyle: "none", paddingLeft: 0 }}>
              {materiaisOrdenados.map((p) => (
                <li key={p.id} style={{ display: "flex", gap: 8, alignItems: "center" }}>
                  <span style={{ width: "50%" }}>{p.nome}</span>
                  <span>Qtd: <b>{p.quantidade}</b></span>
                  <span>Mín: <b>{p.estoque_minimo}</b></span>
                  <span>{p.quantidade < p.estoque_minimo ? "⚠️ Baixo" : ""}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* formulário de movimentação (7.1.2–7.1.3–7.1.4) */}
          <div style={{ width: "100%", marginTop: 10 }}>
            <h3>Registrar movimentação</h3>
            <div className="input-container">
              <label>materiais</label>
              <select
                value={movmateriaisId}
                onChange={(e) => setMovmateriaisId(e.target.value)}
                style={{ width: "100%", padding: 10, borderRadius: 5, border: "1px solid #ccc" }}
              >
                <option value="">Selecione...</option>
                {materiaisOrdenados.map((p) => (
                  <option key={p.id} value={p.id}>{p.nome}</option>
                ))}
              </select>
            </div>

            <div className="input-container">
              <label>Tipo</label>
              <div style={{ display: "flex", gap: 10 }}>
                <label><input type="radio" name="tipo" value="entrada" checked={movTipo === "entrada"} onChange={(e) => setMovTipo(e.target.value)} /> Entrada</label>
                <label><input type="radio" name="tipo" value="saida" checked={movTipo === "saida"} onChange={(e) => setMovTipo(e.target.value)} /> Saída</label>
              </div>
            </div>

            <div className="input-container">
              <label>Quantidade</label>
              <input
                type="number"
                min={1}
                value={movQuantidade}
                onChange={(e) => setMovQuantidade(e.target.value)}
                placeholder="Ex.: 5"
              />
            </div>

            <div className="input-container">
              <label>Data da movimentação</label>
              <input
                type="date"
                value={movData}
                onChange={(e) => setMovData(e.target.value)}
              />
            </div>

            <div className="input-container">
              <label>Observação (opcional)</label>
              <input
                type="text"
                value={movObs}
                onChange={(e) => setMovObs(e.target.value)}
                placeholder="Ex.: retirada para feira"
              />
            </div>

            <div style={{ display: "flex", gap: 8 }}>
              <button type="button" onClick={enviarMovimentacao}>Registrar</button>
              <button type="button" onClick={() => setView("home")}>Voltar</button>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
