export type Categoria =
  | "Alimentos"
  | "Transporte"
  | "Lazer"
  | "Saude"
  | "Cartao"
  | "Outros";

/* ---------- Despesas  */

export type Despesa = {
  id: string;
  usuarioId: string;
  titulo: string;
  valor: number;
  categoria: Categoria;
  data: string;
};

export type DadosDespesa = {
  titulo: string;
  valor: number;
  categoria: Categoria;
  data: string;
};

export type FiltroRelatorio = {
  categoria: Categoria | "";
  dataInicio: string;
  dataFim: string;
};

export type RelatorioDespesas = {
  despesas: Despesa[];
  quantidade: number;
  total: number;
  totaisPorCategoria: Record<Categoria, number>;
};

/* ------- Usuarios e autenticação ---------- */

export type Usuario = {
  id: string;
  nomeCompleto: string;
  email: string;
  telefone: string; 
  cpf: string; 
  senhaHash: string;
  criadoEm: string;
};

export type UsuarioPublico = Omit<Usuario, "senhaHash">;

export type DadosCadastro = {
  nomeCompleto: string;
  email: string;
  telefone: string;
  cpf: string;
  senha: string;
};

export type DadosLogin = {
  email: string;
  senha: string;
};

export type RespostaLogin = {
  token: string;
  usuario: UsuarioPublico;
};

export type ConteudoToken = {
  usuarioId: string;
  email: string;
};

export type RespostaErro = {
  mensagem: string;
};

/* ---- Banco JSON temporaario ---------- */

export type BancoDeDados = {
  usuarios: Usuario[];
  despesas: Despesa[];
};
