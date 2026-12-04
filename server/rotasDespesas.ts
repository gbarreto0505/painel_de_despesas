import { Router } from "express";
import type { Request, Response } from "express";
import type { Categoria, DadosDespesa, Despesa, RelatorioDespesas, RespostaErro } from "../src/types.ts";
import { criarTotaisZerados, ehCategoriaValida } from "../src/categorias.ts";
import { validarDadosDespesa } from "../src/validacoes.ts";
import { atualizarDespesa, inserirDespesa, listarDespesasDoUsuario, removerDespesa } from "./banco.ts";
import { exigirAutenticacao } from "./autenticacao.ts";

export const rotasDespesas: Router = Router();

rotasDespesas.use(exigirAutenticacao);

function lerDadosDespesa(corpoRequisicao: unknown): DadosDespesa {
  const corpo = (corpoRequisicao ?? {}) as Record<string, unknown>;

  return {
    titulo: typeof corpo.titulo === "string" ? corpo.titulo : "",
    valor: typeof corpo.valor === "number" ? corpo.valor : Number.NaN,
    categoria: (typeof corpo.categoria === "string" ? corpo.categoria : "") as Categoria,
    data: typeof corpo.data === "string" ? corpo.data : "",
  };
}

function lerParametroTexto(valor: unknown): string {
  return typeof valor === "string" ? valor : "";
}


function responderErroDeBanco<T>(resposta: Response<T | RespostaErro>, erro: unknown): void {
  console.error("[erro de banco]", erro);
  resposta.status(500).json({ mensagem: "Erro ao acessar o banco de dados. Tente novamente." });
}

rotasDespesas.get("/", async (_requisicao: Request, resposta: Response<Despesa[] | RespostaErro>) => {
  try {
    resposta.json(await listarDespesasDoUsuario(resposta.locals.usuarioId));
  } catch (erro) {
    responderErroDeBanco(resposta, erro);
  }
});

rotasDespesas.get("/relatorio", async (requisicao: Request, resposta: Response<RelatorioDespesas | RespostaErro>) => {
  const categoriaFiltro: string = lerParametroTexto(requisicao.query.categoria);
  const dataInicio: string = lerParametroTexto(requisicao.query.dataInicio);
  const dataFim: string = lerParametroTexto(requisicao.query.dataFim);

  try {
    const todasAsDespesas: Despesa[] = await listarDespesasDoUsuario(resposta.locals.usuarioId);

    const despesasFiltradas: Despesa[] = todasAsDespesas.filter((despesa) => {
      if (ehCategoriaValida(categoriaFiltro) && despesa.categoria !== categoriaFiltro) {
        return false;
      }

      if (dataInicio && despesa.data < dataInicio) {
        return false;
      }

      if (dataFim && despesa.data > dataFim) {
        return false;
      }

      return true;
    });

    const totaisPorCategoria: Record<Categoria, number> = criarTotaisZerados();
    let totalGeral = 0;

    for (const despesa of despesasFiltradas) {
      totaisPorCategoria[despesa.categoria] += despesa.valor;
      totalGeral += despesa.valor;
    }

    resposta.json({
      despesas: despesasFiltradas,
      quantidade: despesasFiltradas.length,
      total: totalGeral,
      totaisPorCategoria,
    });
  } catch (erro) {
    responderErroDeBanco(resposta, erro);
  }
});

rotasDespesas.post("/", async (requisicao: Request, resposta: Response<Despesa | RespostaErro>) => {
  const dadosDespesa: DadosDespesa = lerDadosDespesa(requisicao.body);
  const mensagemErro: string | null = validarDadosDespesa(dadosDespesa);

  if (mensagemErro !== null) {
    resposta.status(400).json({ mensagem: mensagemErro });
    return;
  }

  try {
    const despesaCriada: Despesa = await inserirDespesa(resposta.locals.usuarioId, dadosDespesa);
    resposta.status(201).json(despesaCriada);
  } catch (erro) {
    responderErroDeBanco(resposta, erro);
  }
});

rotasDespesas.put("/:id", async (requisicao: Request<{ id: string }>, resposta: Response<Despesa | RespostaErro>) => {
  const dadosDespesa: DadosDespesa = lerDadosDespesa(requisicao.body);
  const mensagemErro: string | null = validarDadosDespesa(dadosDespesa);

  if (mensagemErro !== null) {
    resposta.status(400).json({ mensagem: mensagemErro });
    return;
  }

  try {
    const despesaAtualizada: Despesa | null = await atualizarDespesa(
      resposta.locals.usuarioId,
      requisicao.params.id,
      dadosDespesa,
    );

    if (!despesaAtualizada) {
      resposta.status(404).json({ mensagem: "Despesa não encontrada." });
      return;
    }

    resposta.json(despesaAtualizada);
  } catch (erro) {
    responderErroDeBanco(resposta, erro);
  }
});

rotasDespesas.delete("/:id", async (requisicao: Request<{ id: string }>, resposta: Response<RespostaErro>) => {
  try {
    const foiRemovida: boolean = await removerDespesa(resposta.locals.usuarioId, requisicao.params.id);

    if (!foiRemovida) {
      resposta.status(404).json({ mensagem: "Despesa não encontrada." });
      return;
    }

    resposta.status(204).end();
  } catch (erro) {
    responderErroDeBanco(resposta, erro);
  }
});