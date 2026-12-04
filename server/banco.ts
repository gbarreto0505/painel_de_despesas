/*
 * Banco de dados temporarioo em arquivo JSON.
 */
import { randomUUID } from "node:crypto";
import sql from "mssql";
import type { ConnectionPool, config as ConfiguracaoSql } from "mssql";
import type { DadosDespesa, Despesa, Usuario } from "../src/types.ts";

function criarConfiguracao(): ConfiguracaoSql {
  return {
    server: process.env.DB_SERVER ?? "localhost",
    port: Number(process.env.DB_PORT ?? 1433),
    database: process.env.DB_NAME ?? "PainelDespesas",
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    options: { encrypt: false, trustServerCertificate: true },
  };
}

let conexaoEmAndamento: Promise<ConnectionPool> | null = null;

function obterConexao(): Promise<ConnectionPool> {
  if (!conexaoEmAndamento) {
    conexaoEmAndamento = new sql.ConnectionPool(criarConfiguracao())
      .connect()
      .catch((erro: unknown) => {
        conexaoEmAndamento = null;
        throw erro;
      });
  }

  return conexaoEmAndamento;
}

const COLUNAS_USUARIO: string =
  "Id AS id, NomeCompleto AS nomeCompleto, Email AS email, Telefone AS telefone, " +
  "Cpf AS cpf, SenhaHash AS senhaHash, CriadoEm AS criadoEm";

type LinhaUsuario = Omit<Usuario, "criadoEm"> & { criadoEm: Date };

function paraUsuario(linha: LinhaUsuario): Usuario {
  return { ...linha, criadoEm: linha.criadoEm.toISOString() };
}

async function buscarUsuarioPor(coluna: "Email" | "Cpf" | "Id", valor: string): Promise<Usuario | undefined> {
  const conexao: ConnectionPool = await obterConexao();
  const resultado = await conexao
    .request()
    .input("valor", sql.NVarChar(150), valor)
    .query<LinhaUsuario>(`SELECT ${COLUNAS_USUARIO} FROM Usuarios WHERE ${coluna} = @valor`);

  const linha: LinhaUsuario | undefined = resultado.recordset[0];
  return linha ? paraUsuario(linha) : undefined;
}

export async function buscarUsuarioPorEmail(email: string): Promise<Usuario | undefined> {
  const emailNormalizado: string = email.trim().toLowerCase();
  return buscarUsuarioPor("Email", emailNormalizado);
}

export async function buscarUsuarioPorCpf(cpf: string): Promise<Usuario | undefined> {
  return buscarUsuarioPor("Cpf", cpf);
}

export async function buscarUsuarioPorId(idUsuario: string): Promise<Usuario | undefined> {
  return buscarUsuarioPor("Id", idUsuario);
}

export async function inserirUsuario(dadosUsuario: Omit<Usuario, "id" | "criadoEm">): Promise<Usuario> {
  const novoUsuario: Usuario = {
    ...dadosUsuario,
    id: randomUUID(),
    criadoEm: new Date().toISOString(),
  };

  const conexao: ConnectionPool = await obterConexao();
  await conexao
    .request()
    .input("id", sql.NVarChar(36), novoUsuario.id)
    .input("nomeCompleto", sql.NVarChar(150), novoUsuario.nomeCompleto)
    .input("email", sql.NVarChar(150), novoUsuario.email)
    .input("telefone", sql.NVarChar(20), novoUsuario.telefone)
    .input("cpf", sql.NVarChar(14), novoUsuario.cpf)
    .input("senhaHash", sql.NVarChar(255), novoUsuario.senhaHash)
    .input("criadoEm", sql.DateTime2, new Date(novoUsuario.criadoEm))
    .query(
      `INSERT INTO Usuarios (Id, NomeCompleto, Email, Telefone, Cpf, SenhaHash, CriadoEm)
       VALUES (@id, @nomeCompleto, @email, @telefone, @cpf, @senhaHash, @criadoEm)`,
    );

  return novoUsuario;
}

const COLUNAS_DESPESA: string =
  "Id AS id, UsuarioId AS usuarioId, Titulo AS titulo, Valor AS valor, " +
  "Categoria AS categoria, CONVERT(VARCHAR(10), DataDespesa, 23) AS data";

export async function listarDespesasDoUsuario(idUsuario: string): Promise<Despesa[]> {
  const conexao: ConnectionPool = await obterConexao();
  const resultado = await conexao
    .request()
    .input("usuarioId", sql.NVarChar(36), idUsuario)
    .query<Despesa>(
      `SELECT ${COLUNAS_DESPESA} FROM Despesas
       WHERE UsuarioId = @usuarioId
       ORDER BY DataDespesa DESC`,
    );

  return resultado.recordset;
}

export async function inserirDespesa(idUsuario: string, dadosDespesa: DadosDespesa): Promise<Despesa> {
  const novaDespesa: Despesa = {
    id: randomUUID(),
    usuarioId: idUsuario,
    titulo: dadosDespesa.titulo.trim(),
    valor: dadosDespesa.valor,
    categoria: dadosDespesa.categoria,
    data: dadosDespesa.data,
  };

  const conexao: ConnectionPool = await obterConexao();
  await conexao
    .request()
    .input("id", sql.NVarChar(36), novaDespesa.id)
    .input("usuarioId", sql.NVarChar(36), novaDespesa.usuarioId)
    .input("titulo", sql.NVarChar(255), novaDespesa.titulo)
    .input("valor", sql.Decimal(12, 2), novaDespesa.valor)
    .input("categoria", sql.NVarChar(20), novaDespesa.categoria)
    .input("data", sql.VarChar(10), novaDespesa.data)
    .query(
      `INSERT INTO Despesas (Id, UsuarioId, Titulo, Valor, Categoria, DataDespesa)
       VALUES (@id, @usuarioId, @titulo, @valor, @categoria, CAST(@data AS DATE))`,
    );

  return novaDespesa;
}

export async function atualizarDespesa(
  idUsuario: string,
  idDespesa: string,
  dadosDespesa: DadosDespesa,
): Promise<Despesa | null> {
  const despesaAtualizada: Despesa = {
    id: idDespesa,
    usuarioId: idUsuario,
    titulo: dadosDespesa.titulo.trim(),
    valor: dadosDespesa.valor,
    categoria: dadosDespesa.categoria,
    data: dadosDespesa.data,
  };

  const conexao: ConnectionPool = await obterConexao();
  const resultado = await conexao
    .request()
    .input("id", sql.NVarChar(36), idDespesa)
    .input("usuarioId", sql.NVarChar(36), idUsuario)
    .input("titulo", sql.NVarChar(255), despesaAtualizada.titulo)
    .input("valor", sql.Decimal(12, 2), despesaAtualizada.valor)
    .input("categoria", sql.NVarChar(20), despesaAtualizada.categoria)
    .input("data", sql.VarChar(10), despesaAtualizada.data)
    .query(
      `UPDATE Despesas
       SET Titulo = @titulo, Valor = @valor, Categoria = @categoria, DataDespesa = CAST(@data AS DATE)
       WHERE Id = @id AND UsuarioId = @usuarioId`,
    );

  return resultado.rowsAffected[0] > 0 ? despesaAtualizada : null;
}

export async function removerDespesa(idUsuario: string, idDespesa: string): Promise<boolean> {
  const conexao: ConnectionPool = await obterConexao();
  const resultado = await conexao
    .request()
    .input("id", sql.NVarChar(36), idDespesa)
    .input("usuarioId", sql.NVarChar(36), idUsuario)
    .query(`DELETE FROM Despesas WHERE Id = @id AND UsuarioId = @usuarioId`);

  return resultado.rowsAffected[0] > 0;
}

