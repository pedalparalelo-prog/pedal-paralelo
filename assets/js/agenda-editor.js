const statusAgenda = document.querySelector("#status-agenda");
const areaAgenda = document.querySelector("#area-agenda");
const formulario = document.querySelector("#form-agenda");
const mensagemAgenda = document.querySelector("#mensagem-agenda");
const listaAgenda = document.querySelector("#lista-agenda");
const recarregarAgenda = document.querySelector("#recarregar-agenda");
const salvarAgenda = document.querySelector("#salvar-agenda");
const tituloFormulario = areaAgenda.querySelector("h2");

let supabase;
let ocupado = false;
let eventoEmEdicao = null;

const estados = {
  rascunho: "Rascunho",
  publicado: "Publicado",
  arquivado: "Arquivado"
};

const formatoData = new Intl.DateTimeFormat("pt-BR", {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: "America/Sao_Paulo"
});

// O botão é criado aqui para não precisar alterar o HTML.
const cancelarEdicao = document.createElement("button");
cancelarEdicao.type = "button";
cancelarEdicao.className = "botao-secundario";
cancelarEdicao.textContent = "Cancelar edição";
cancelarEdicao.hidden = true;
formulario.append(cancelarEdicao);

function definirOcupado(valor) {
  ocupado = valor;
  areaAgenda.setAttribute("aria-busy", String(valor));

  areaAgenda.querySelectorAll("input, textarea, select, button")
    .forEach((controle) => {
      controle.disabled = valor;
    });
}

function campoTexto(nome) {
  return formulario.elements.namedItem(nome).value.trim();
}

function campoNumero(nome) {
  const valor = campoTexto(nome);
  return valor === "" ? null : Number(valor);
}

function preencherCampo(nome, valor) {
  formulario.elements.namedItem(nome).value = valor ?? "";
}

// Converte o instante salvo para o horário local do computador.
function dataParaFormulario(valor) {
  if (!valor) {
    return "";
  }

  const data = new Date(valor);
  const completar = (numero) => String(numero).padStart(2, "0");

  return [
    data.getFullYear(),
    "-",
    completar(data.getMonth() + 1),
    "-",
    completar(data.getDate()),
    "T",
    completar(data.getHours()),
    ":",
    completar(data.getMinutes())
  ].join("");
}

function limparFormulario() {
  formulario.reset();
  eventoEmEdicao = null;
  tituloFormulario.textContent = "Novo pedal";
  salvarAgenda.textContent = "Salvar rascunho";
  cancelarEdicao.hidden = true;
}

function criarItemEvento(evento) {
  const item = document.createElement("li");
  item.className = "editor-item";

  const conteudo = document.createElement("div");
  conteudo.className = "editor-dados";

  const titulo = document.createElement("strong");
  titulo.className = "editor-email";
  titulo.textContent = evento.titulo;

  const detalhes = document.createElement("p");
  const data = evento.saida_em
    ? `${formatoData.format(new Date(evento.saida_em))} — Brasília`
    : "Data a definir";

  detalhes.textContent =
    `${estados[evento.estado] || evento.estado} · ${data}`;

  conteudo.append(titulo, detalhes);
  item.append(conteudo);

  function adicionarBotao(texto, executar) {
    const botao = document.createElement("button");
    botao.type = "button";
    botao.className = "botao-secundario";
    botao.textContent = texto;
    botao.setAttribute("aria-label", `${texto}: ${evento.titulo}`);
    botao.addEventListener("click", executar);
    item.append(botao);
  }

  async function mudarEstado(novoEstado) {
    if (ocupado) {
      return;
    }

    const editandoEsteEvento = eventoEmEdicao?.id === evento.id;

    // Impede publicar uma versão diferente da que está no formulário.
    if (novoEstado === "publicado" && editandoEsteEvento) {
      mensagemAgenda.textContent =
        "Salve as alterações ou cancele a edição antes de publicar. A publicação usa os dados salvos no banco.";
      return;
    }

    const perguntas = {
      publicado:
        `Publicar "${evento.titulo}"?\n\n` +
        "Os dados salvos ficarão disponíveis para consulta pública. " +
        "Continue somente se o conteúdo estiver aprovado pela administração.",

      rascunho: evento.estado === "publicado"
        ? `Retirar "${evento.titulo}" da publicação?\n\n` +
          "O evento voltará a ser um rascunho, preservando seus dados."
        : `Restaurar "${evento.titulo}" como rascunho?`,

      arquivado:
        `Arquivar "${evento.titulo}"?\n\n` +
        "O registro será preservado e deixará de ficar disponível para consulta pública."
    };

    let pergunta = perguntas[novoEstado];

    if (editandoEsteEvento) {
      pergunta +=
        "\n\nAs alterações ainda não salvas no formulário serão descartadas.";
    }

    if (!window.confirm(pergunta)) {
      return;
    }

    definirOcupado(true);
    mensagemAgenda.textContent = "Atualizando o estado do evento…";

    let alterado = false;

    try {
      // Confere a versão atual antes de alterar o estado.
      const { data: atual, error: erroConsulta } = await supabase
        .from("agenda_pedais")
        .select("atualizado_em")
        .eq("id", evento.id)
        .eq("estado", evento.estado)
        .single();

      if (erroConsulta) {
        throw erroConsulta;
      }

      const { error } = await supabase
        .from("agenda_pedais")
        .update({ estado: novoEstado })
        .eq("id", evento.id)
        .eq("estado", evento.estado)
        .eq("atualizado_em", atual.atualizado_em)
        .select("id")
        .single();

      if (error) {
        throw error;
      }

      alterado = true;

      if (editandoEsteEvento) {
        limparFormulario();
      }

      await carregarEventos();

      const mensagens = {
        publicado: "Evento publicado.",
        rascunho: "Evento salvo como rascunho, sem publicação.",
        arquivado: "Evento arquivado. O registro foi preservado."
      };

      mensagemAgenda.textContent = mensagens[novoEstado];
    } catch (erro) {
      if (alterado) {
        mensagemAgenda.textContent =
          "Estado alterado, mas a lista não atualizou. Clique em Atualizar lista.";
      } else if (
        novoEstado === "publicado" &&
        erro.code === "23514"
      ) {
        mensagemAgenda.textContent =
          "Publicação recusada. Confira título, data, horário, local de saída, destino, distância, altimetria e dificuldade. Salve os dados antes de tentar novamente.";
      } else {
        mensagemAgenda.textContent =
          "Não foi possível alterar. Atualize a lista e confira sua conexão e seu acesso.";
      }
    } finally {
      definirOcupado(false);
    }
  }

    if (evento.estado === "rascunho") {
    adicionarBotao("Editar", () => abrirRascunho(evento.id));
    adicionarBotao("Publicar", () => mudarEstado("publicado"));
    adicionarBotao("Arquivar", () => mudarEstado("arquivado"));

    adicionarBotao("Excluir rascunho", async () => {
        if (ocupado) {
        return;
        }

        const confirmado = window.confirm(
        `Excluir definitivamente "${evento.titulo}"?\n\n` +
        "Esta ação não pode ser desfeita. " +
        "Se deseja preservar o registro, use Arquivar."
        );

        if (!confirmado) {
        return;
        }

        definirOcupado(true);
        mensagemAgenda.textContent = "Excluindo rascunho…";

        let excluido = false;

        try {
        const { data: atual, error: erroConsulta } = await supabase
            .from("agenda_pedais")
            .select("atualizado_em")
            .eq("id", evento.id)
            .eq("estado", "rascunho")
            .single();

        if (erroConsulta) {
            throw erroConsulta;
        }

        const { error } = await supabase
            .from("agenda_pedais")
            .delete()
            .eq("id", evento.id)
            .eq("estado", "rascunho")
            .eq("atualizado_em", atual.atualizado_em)
            .select("id")
            .single();

        if (error) {
            throw error;
        }

        excluido = true;

        if (eventoEmEdicao?.id === evento.id) {
            limparFormulario();
        }

        await carregarEventos();

        mensagemAgenda.textContent =
            "Rascunho excluído definitivamente.";
        } catch {
        mensagemAgenda.textContent = excluido
            ? "Rascunho excluído, mas a lista não atualizou. Clique em Atualizar lista."
            : "Não foi possível excluir. Atualize a lista e confira sua conexão e seu acesso.";
        } finally {
        definirOcupado(false);
        }
    });
    }

  if (evento.estado === "publicado") {
    adicionarBotao(
      "Retirar da publicação",
      () => mudarEstado("rascunho")
    );

    adicionarBotao("Arquivar", () => mudarEstado("arquivado"));
  }

  if (evento.estado === "arquivado") {
    adicionarBotao(
      "Restaurar como rascunho",
      () => mudarEstado("rascunho")
    );
  }

  
  return item;
}

async function carregarEventos() {
  const { data, error } = await supabase
    .from("agenda_pedais")
    .select("id, titulo, saida_em, estado")
    .order("criado_em", { ascending: false });

  if (error) {
    throw error;
  }

  listaAgenda.replaceChildren();

  if (data.length === 0) {
    const item = document.createElement("li");
    item.textContent = "Nenhum evento cadastrado.";
    listaAgenda.append(item);
    return;
  }

  data.forEach((evento) => {
    listaAgenda.append(criarItemEvento(evento));
  });
}

async function atualizarEventos() {
  if (ocupado) {
    return;
  }

  definirOcupado(true);
  mensagemAgenda.textContent = "Atualizando eventos…";

  try {
    await carregarEventos();
    mensagemAgenda.textContent = "Lista atualizada.";
  } catch {
    mensagemAgenda.textContent =
      "Não foi possível carregar os eventos. Confira sua conexão e seu acesso.";
  } finally {
    definirOcupado(false);
  }
}

async function abrirRascunho(id) {
  if (ocupado) {
    return;
  }

  if (
    !window.confirm(
      "Abrir este rascunho? Alterações ainda não salvas no formulário serão descartadas."
    )
  ) {
    return;
  }

  definirOcupado(true);
  mensagemAgenda.textContent = "Carregando rascunho…";

  try {
    const { data, error } = await supabase
      .from("agenda_pedais")
      .select(`
        id, titulo, descricao, saida_em, local_saida, destino,
        distancia_km, altimetria_m, dificuldade, atualizado_em
      `)
      .eq("id", id)
      .eq("estado", "rascunho")
      .single();

    if (error) {
      throw error;
    }

    preencherCampo("titulo", data.titulo);
    preencherCampo("descricao", data.descricao);
    preencherCampo("saida_em", dataParaFormulario(data.saida_em));
    preencherCampo("local_saida", data.local_saida);
    preencherCampo("destino", data.destino);
    preencherCampo("distancia_km", data.distancia_km);
    preencherCampo("altimetria_m", data.altimetria_m);
    preencherCampo("dificuldade", data.dificuldade);

    eventoEmEdicao = {
      id: data.id,
      atualizadoEm: data.atualizado_em
    };

    tituloFormulario.textContent = "Editar rascunho";
    salvarAgenda.textContent = "Salvar alterações";
    cancelarEdicao.hidden = false;

    mensagemAgenda.textContent =
      "Rascunho aberto. As alterações só serão salvas ao clicar em Salvar alterações.";
  } catch {
    mensagemAgenda.textContent =
      "Não foi possível abrir o rascunho. Atualize a lista e confira seu acesso.";
  } finally {
    definirOcupado(false);
  }

  if (eventoEmEdicao?.id === id) {
    formulario.elements.namedItem("titulo").focus();
  }
}

async function salvarRascunho(evento) {
  evento.preventDefault();

  if (ocupado || !formulario.reportValidity()) {
    return;
  }

  const titulo = campoTexto("titulo");

  if (titulo.length < 3) {
    mensagemAgenda.textContent =
      "O nome precisa ter pelo menos três caracteres, sem contar espaços nas extremidades.";
    return;
  }

  const dataInformada = campoTexto("saida_em");
  const dataSaida = dataInformada ? new Date(dataInformada) : null;

  if (dataSaida && Number.isNaN(dataSaida.getTime())) {
    mensagemAgenda.textContent = "Confira a data e o horário de saída.";
    return;
  }

  const rascunho = {
    titulo,
    descricao: campoTexto("descricao"),
    saida_em: dataSaida ? dataSaida.toISOString() : null,
    local_saida: campoTexto("local_saida") || null,
    destino: campoTexto("destino") || null,
    distancia_km: campoNumero("distancia_km"),
    altimetria_m: campoNumero("altimetria_m"),
    dificuldade: campoTexto("dificuldade") || null,
    estado: "rascunho"
  };

  const editando = eventoEmEdicao !== null;
  let salvo = false;

  definirOcupado(true);
  mensagemAgenda.textContent = "Salvando rascunho…";

  try {
    let resultado;

    if (editando) {
      // Evita sobrescrever uma versão alterada por outro editor.
      resultado = await supabase
        .from("agenda_pedais")
        .update(rascunho)
        .eq("id", eventoEmEdicao.id)
        .eq("estado", "rascunho")
        .eq("atualizado_em", eventoEmEdicao.atualizadoEm)
        .select("id")
        .single();
    } else {
      resultado = await supabase
        .from("agenda_pedais")
        .insert(rascunho)
        .select("id")
        .single();
    }

    if (resultado.error) {
      throw resultado.error;
    }

    salvo = true;
    limparFormulario();

    await carregarEventos();

    mensagemAgenda.textContent = editando
      ? "Alterações salvas no mesmo rascunho. Nada foi publicado."
      : "Rascunho cadastrado. Nada foi publicado.";
  } catch {
    if (salvo) {
      mensagemAgenda.textContent =
        "Rascunho salvo, mas a lista não atualizou. Clique em Atualizar lista.";
    } else {
      mensagemAgenda.textContent = editando
        ? "Não foi possível salvar. Confira sua conexão e seu acesso. Se outro editor alterou este evento, copie seu texto e reabra o rascunho antes de tentar novamente."
        : "Não foi possível cadastrar. Confira os campos, sua conexão e seu acesso. Atualize a lista antes de repetir, para evitar duplicação.";
    }
  } finally {
    definirOcupado(false);
  }
}

async function iniciarAgenda() {
  try {
    const cliente = await import("./supabase-client.js");
    supabase = cliente.supabase;

    const {
      data: { session },
      error: erroSessao
    } = await supabase.auth.getSession();

    if (erroSessao) {
      throw erroSessao;
    }

    if (!session) {
      statusAgenda.textContent = "Entre primeiro pelo painel de acesso.";
      return;
    }

    const {
      data: { user },
      error: erroUsuario
    } = await supabase.auth.getUser();

    if (erroUsuario || !user?.email) {
      throw erroUsuario || new Error("Conta não identificada.");
    }

    const { data: acesso, error: erroAcesso } = await supabase
      .from("acessos_painel")
      .select("perfil")
      .eq("email", user.email.toLowerCase())
      .eq("ativo", true)
      .maybeSingle();

    if (erroAcesso) {
      throw erroAcesso;
    }

    if (acesso?.perfil !== "editor") {
      statusAgenda.textContent =
        "Esta área exige uma conta editora ativa. A conta gestora não edita publicações.";
      return;
    }

    statusAgenda.textContent = `Conta editora: ${user.email}`;
    areaAgenda.hidden = false;

    formulario.addEventListener("submit", salvarRascunho);
    recarregarAgenda.addEventListener("click", atualizarEventos);

    cancelarEdicao.addEventListener("click", () => {
      if (ocupado) {
        return;
      }

      limparFormulario();
      mensagemAgenda.textContent =
        "Edição cancelada. As alterações não salvas foram descartadas.";
    });

    await atualizarEventos();
  } catch {
    areaAgenda.hidden = true;
    statusAgenda.textContent =
      "Não foi possível verificar o acesso. Confira a conexão e recarregue a página.";
  }
}

iniciarAgenda();