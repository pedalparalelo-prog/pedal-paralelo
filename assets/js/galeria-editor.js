const statusGaleria = document.querySelector("#status-galeria");
const areaGaleria = document.querySelector("#area-galeria");
const formAlbum = document.querySelector("#form-album");
const listaAlbuns = document.querySelector("#lista-albuns");
const atualizarAlbuns = document.querySelector("#atualizar-albuns");
const albumAberto = document.querySelector("#album-aberto");
const tituloAlbumAberto = document.querySelector("#titulo-album-aberto");
const formUpload = document.querySelector("#form-upload");
const arquivosFotos = document.querySelector("#arquivos-fotos");
const atualizarFotos = document.querySelector("#atualizar-fotos");
const listaFotos = document.querySelector("#lista-fotos");
const mensagemGaleria = document.querySelector("#mensagem-galeria");

const tituloFormulario = areaGaleria.querySelector("h2");
const botaoSalvarAlbum = formAlbum.querySelector('[type="submit"]');

const bucket = "galeria-pedais";
const limiteFoto = 10 * 1024 * 1024;

const extensoes = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp"
};

const estadosAlbuns = {
  rascunho: "Rascunho",
  publicado: "Publicado",
  arquivado: "Desativado"
};

const camposAlbum =
  "id, titulo, tipo, data_evento, descricao, estado, atualizado_em";

let supabase;
let ocupado = false;
let albumAtual = null;
let albumEmEdicao = null;

const cancelarEdicaoAlbum = document.createElement("button");
cancelarEdicaoAlbum.type = "button";
cancelarEdicaoAlbum.className = "botao-secundario";
cancelarEdicaoAlbum.textContent = "Cancelar edição";
cancelarEdicaoAlbum.hidden = true;
formAlbum.append(cancelarEdicaoAlbum);

function mensagem(texto) {
  mensagemGaleria.textContent = texto;
}

function bloquear(valor) {
  ocupado = valor;
  areaGaleria.setAttribute("aria-busy", String(valor));

  areaGaleria.querySelectorAll("input, select, textarea, button")
    .forEach((controle) => {
      controle.disabled = valor;
    });
}

function limparFormularioAlbum() {
  formAlbum.reset();
  albumEmEdicao = null;
  tituloFormulario.textContent = "Criar álbum";
  botaoSalvarAlbum.textContent = "Criar rascunho";
  cancelarEdicaoAlbum.hidden = true;
}

function fecharFotos() {
  albumAtual = null;
  albumAberto.hidden = true;
  listaFotos.replaceChildren();
  formUpload.reset();
}

function limparAlbumSelecionado(id) {
  if (albumAtual?.id === id) {
    fecharFotos();
  }

  if (albumEmEdicao?.id === id) {
    limparFormularioAlbum();
  }
}

async function consultarAlbum(id, estado = null) {
  let consulta = supabase
    .from("albuns_galeria")
    .select(camposAlbum)
    .eq("id", id);

  if (estado) {
    consulta = consulta.eq("estado", estado);
  }

  const { data, error } = await consulta.single();

  if (error) {
    throw error;
  }

  return data;
}

function adicionarBotao(item, texto, titulo, executar) {
  const botao = document.createElement("button");
  botao.type = "button";
  botao.className = "botao-secundario";
  botao.textContent = texto;
  botao.setAttribute("aria-label", `${texto}: ${titulo}`);
  botao.addEventListener("click", executar);
  item.append(botao);
}

async function carregarAlbuns() {
  const { data, error } = await supabase
    .from("albuns_galeria")
    .select(camposAlbum)
    .order("criado_em", { ascending: false });

  if (error) {
    throw error;
  }

  listaAlbuns.replaceChildren();

  if (data.length === 0) {
    const vazio = document.createElement("li");
    vazio.textContent = "Nenhum álbum cadastrado.";
    listaAlbuns.append(vazio);
    return;
  }

  data.forEach((album) => {
    const item = document.createElement("li");
    item.className = "editor-item";

    const dados = document.createElement("div");
    dados.className = "editor-dados";

    const titulo = document.createElement("strong");
    titulo.className = "editor-email";
    titulo.textContent = album.titulo;

    const estado = document.createElement("span");
    estado.className = "editor-estado";
    estado.textContent =
      `${album.tipo === "viagem" ? "Ciclo viagem" : "Pedal"} · ` +
      `${estadosAlbuns[album.estado] || album.estado}`;

    dados.append(titulo, estado);
    item.append(dados);

if (album.estado === "rascunho") {
  adicionarBotao(item, "Editar", album.titulo, () => {
    abrirEdicaoAlbum(album.id);
  });

  adicionarBotao(item, "Abrir fotos", album.titulo, () => {
    abrirAlbum(album.id);
  });

  adicionarBotao(item, "Publicar", album.titulo, () => {
    publicarAlbum(album.id);
  });
}

if (album.estado === "publicado") {
  adicionarBotao(
    item,
    "Retirar da publicação",
    album.titulo,
    () => {
      mudarEstadoAlbum(album, "rascunho");
    }
  );
}

    if (album.estado === "arquivado") {
      adicionarBotao(item, "Reativar", album.titulo, () => {
        mudarEstadoAlbum(album, "rascunho");
      });
    } else {
      adicionarBotao(item, "Desativar", album.titulo, () => {
        mudarEstadoAlbum(album, "arquivado");
      });
    }

    adicionarBotao(item, "Excluir", album.titulo, () => {
      excluirAlbum(album);
    });

    listaAlbuns.append(item);
  });
}

async function carregarFotos() {
  const { data: fotos, error } = await supabase
    .from("fotos_galeria")
    .select("id, caminho, legenda, capa")
    .eq("album_id", albumAtual.id)
    .order("ordem")
    .order("criado_em");

  if (error) {
    throw error;
  }

  listaFotos.replaceChildren();

  if (fotos.length === 0) {
    const vazio = document.createElement("p");
    vazio.textContent = "Este álbum ainda não tem fotos.";
    listaFotos.append(vazio);
    return;
  }

  const { data: enderecos, error: erroUrls } = await supabase.storage
    .from(bucket)
    .createSignedUrls(
      fotos.map((foto) => foto.caminho),
      120
    );

  if (erroUrls) {
    throw erroUrls;
  }

  fotos.forEach((foto, indice) => {
    const figura = document.createElement("figure");
    figura.className = "galeria-foto";

    const endereco = enderecos.find((item) => item.path === foto.caminho);
    const legendaVisual = document.createElement("figcaption");
    legendaVisual.textContent = foto.legenda || `Foto ${indice + 1}`;

    if (endereco?.signedUrl && !endereco.error) {
      const imagem = document.createElement("img");
      imagem.src = endereco.signedUrl;
      imagem.alt = foto.legenda || `Fotografia do álbum ${albumAtual.titulo}`;

      imagem.addEventListener("error", () => {
        imagem.remove();
        legendaVisual.textContent +=
          " — Não foi possível carregar. Clique em Atualizar fotos.";
      }, { once: true });

      figura.append(imagem);
    } else {
      legendaVisual.textContent +=
        " — Arquivo indisponível ou envio incompleto.";
    }

    figura.append(legendaVisual);

    if (foto.capa) {
      const identificacaoCapa = document.createElement("p");
      identificacaoCapa.className = "etiqueta";
      identificacaoCapa.textContent = "CAPA DO ÁLBUM";
      figura.append(identificacaoCapa);
    }

    const rotulo = document.createElement("label");
    rotulo.htmlFor = `legenda-${foto.id}`;
    rotulo.textContent = "Legenda da fotografia";

    const campoLegenda = document.createElement("textarea");
    campoLegenda.id = `legenda-${foto.id}`;
    campoLegenda.className = "foto-legenda";
    campoLegenda.rows = 3;
    campoLegenda.maxLength = 1000;
    campoLegenda.value = foto.legenda;

    const controles = document.createElement("div");
    controles.className = "foto-controles";

    const salvarLegenda = document.createElement("button");
    salvarLegenda.type = "button";
    salvarLegenda.className = "botao-secundario";
    salvarLegenda.textContent = "Salvar legenda";

    salvarLegenda.addEventListener("click", async () => {
      if (ocupado || !albumAtual) {
        return;
      }

      bloquear(true);
      mensagem("Salvando legenda…");

      try {
        await consultarAlbum(albumAtual.id, "rascunho");

        const texto = campoLegenda.value.trim();

        const { error: erroLegenda } = await supabase
          .from("fotos_galeria")
          .update({ legenda: texto })
          .eq("id", foto.id)
          .eq("album_id", albumAtual.id)
          .select("id")
          .single();

        if (erroLegenda) {
          throw erroLegenda;
        }

        foto.legenda = texto;
        campoLegenda.value = texto;
        legendaVisual.textContent = texto || `Foto ${indice + 1}`;

        const imagem = figura.querySelector("img");

        if (imagem) {
          imagem.alt =
            texto || `Fotografia do álbum ${albumAtual.titulo}`;
        }

        mensagem("Legenda salva.");
      } catch {
        mensagem(
          "Não foi possível salvar a legenda. Confira sua conexão e seu acesso."
        );
      } finally {
        bloquear(false);
      }
    });

    const definirCapa = document.createElement("button");
    definirCapa.type = "button";
    definirCapa.className = "botao-secundario";
    definirCapa.textContent = foto.capa
      ? "Capa selecionada"
      : "Definir como capa";

    definirCapa.addEventListener("click", async () => {
      if (ocupado || foto.capa) {
        return;
      }

      if (!window.confirm(
        "Definir esta foto como capa?\n\n" +
        "A lista de fotos será recarregada. Salve antes as legendas que estiver editando."
      )) {
        return;
      }

      bloquear(true);
      mensagem("Atualizando capa…");

      let alterada = false;

      try {
        const { error: erroCapa } = await supabase.rpc(
          "definir_capa_album",
          { p_foto_id: foto.id }
        );

        if (erroCapa) {
          throw erroCapa;
        }

        alterada = true;
        await carregarFotos();

        mensagem("Capa do álbum atualizada.");
      } catch {
        mensagem(
          alterada
            ? "Capa alterada, mas a lista não atualizou. Clique em Atualizar fotos."
            : "Não foi possível definir a capa. Confira sua conexão e seu acesso."
        );
      } finally {
        bloquear(false);
      }
    });

    const excluirFoto = document.createElement("button");
    excluirFoto.type = "button";
    excluirFoto.className = "botao-secundario";
    excluirFoto.textContent = "Excluir foto";

    excluirFoto.addEventListener("click", async () => {
      if (ocupado || !albumAtual) {
        return;
      }

      const confirmado = window.confirm(
        "Excluir definitivamente esta fotografia?\n\n" +
        "Esta ação não pode ser desfeita. Se ela for a capa, será necessário escolher outra.\n\n" +
        "A lista será recarregada. Salve antes as legendas que estiver editando."
      );

      if (!confirmado) {
        return;
      }

      bloquear(true);
      mensagem("Excluindo fotografia…");

      let arquivoRemovido = false;
      let registroRemovido = false;

      try {
        await consultarAlbum(albumAtual.id, "rascunho");

        const { error: erroArquivo } = await supabase.storage
          .from(bucket)
          .remove([foto.caminho]);

        if (erroArquivo) {
          throw erroArquivo;
        }

        arquivoRemovido = true;

        const { error: erroRegistro } = await supabase.rpc(
          "descartar_registro_foto",
          { p_foto_id: foto.id }
        );

        if (erroRegistro) {
          throw erroRegistro;
        }

        registroRemovido = true;
        await carregarFotos();

        mensagem("Fotografia excluída definitivamente.");
      } catch {
        if (registroRemovido) {
          mensagem(
            "Fotografia excluída. Clique em Atualizar fotos para conferir."
          );
        } else if (arquivoRemovido) {
          mensagem(
            "O arquivo foi removido, mas a limpeza do registro não terminou. Use Excluir foto novamente para concluir."
          );
        } else {
          mensagem(
            "Não foi possível confirmar a exclusão. Atualize as fotos e confira sua conexão e seu acesso."
          );
        }
      } finally {
        bloquear(false);
      }
    });

    controles.append(salvarLegenda, definirCapa, excluirFoto);
    figura.append(rotulo, campoLegenda, controles);
    listaFotos.append(figura);
  });
}

async function abrirAlbum(id) {
  if (ocupado) {
    return;
  }

  bloquear(true);
  fecharFotos();
  mensagem("Abrindo álbum…");

  try {
    albumAtual = await consultarAlbum(id, "rascunho");
    tituloAlbumAberto.textContent = albumAtual.titulo;

    await carregarFotos();

    albumAberto.hidden = false;
    mensagem("Álbum aberto. Você pode enviar fotografias.");
  } catch {
    fecharFotos();
    mensagem("Não foi possível abrir. Confira sua conexão e seu acesso.");
  } finally {
    bloquear(false);
  }
}

async function abrirEdicaoAlbum(id) {
  if (ocupado) {
    return;
  }

  const confirmar = window.confirm(
    "Abrir a edição deste álbum? Dados ainda não salvos no formulário serão substituídos."
  );

  if (!confirmar) {
    return;
  }

  bloquear(true);
  mensagem("Carregando dados do álbum…");

  try {
    const album = await consultarAlbum(id, "rascunho");

    formAlbum.elements.namedItem("titulo").value = album.titulo;
    formAlbum.elements.namedItem("tipo").value = album.tipo;
    formAlbum.elements.namedItem("data_evento").value =
      album.data_evento || "";
    formAlbum.elements.namedItem("descricao").value = album.descricao;

    albumEmEdicao = {
      id: album.id,
      atualizadoEm: album.atualizado_em
    };

    tituloFormulario.textContent = "Editar álbum";
    botaoSalvarAlbum.textContent = "Salvar alterações";
    cancelarEdicaoAlbum.hidden = false;

    mensagem("Edite os dados e clique em Salvar alterações.");
  } catch {
    mensagem("Não foi possível abrir a edição. Atualize a lista.");
  } finally {
    bloquear(false);
  }

  if (albumEmEdicao?.id === id) {
    formAlbum.elements.namedItem("titulo").focus();
  }
}

async function salvarAlbum(evento) {
  evento.preventDefault();

  if (ocupado || !formAlbum.reportValidity()) {
    return;
  }

  const titulo = formAlbum.elements.namedItem("titulo").value.trim();

  if (titulo.length < 3) {
    mensagem("Informe um nome com pelo menos três caracteres.");
    return;
  }

  const valores = {
    titulo,
    tipo: formAlbum.elements.namedItem("tipo").value,
    data_evento:
      formAlbum.elements.namedItem("data_evento").value || null,
    descricao:
      formAlbum.elements.namedItem("descricao").value.trim()
  };

  const editando = albumEmEdicao !== null;
  let salvo = false;

  bloquear(true);
  mensagem("Salvando álbum…");

  try {
    let consulta;

    if (editando) {
      consulta = supabase
        .from("albuns_galeria")
        .update(valores)
        .eq("id", albumEmEdicao.id)
        .eq("estado", "rascunho")
        .eq("atualizado_em", albumEmEdicao.atualizadoEm);
    } else {
      consulta = supabase
        .from("albuns_galeria")
        .insert({
          ...valores,
          estado: "rascunho"
        });
    }

    const { data, error } = await consulta
      .select(camposAlbum)
      .single();

    if (error) {
      throw error;
    }

    salvo = true;
    limparFormularioAlbum();

    if (albumAtual?.id === data.id) {
      albumAtual = data;
      tituloAlbumAberto.textContent = data.titulo;
    }

    await carregarAlbuns();

    mensagem(
      editando
        ? "Alterações salvas. As fotos foram preservadas."
        : "Álbum criado como rascunho. Clique em Abrir fotos para enviar imagens."
    );
  } catch {
    mensagem(
      salvo
        ? "Álbum salvo, mas a lista não atualizou. Clique em Atualizar álbuns."
        : "Não foi possível salvar. Confira seu acesso e sua conexão. Se outro editor alterou o álbum, copie seu texto e reabra a edição."
    );
  } finally {
    bloquear(false);
  }
}

async function mudarEstadoAlbum(album, novoEstado) {
  if (ocupado) {
    return;
  }

  const pergunta = novoEstado === "arquivado"
    ? `Desativar "${album.titulo}"?\n\nAs fotos serão preservadas. Alterações não salvas neste álbum serão descartadas.`
    : `Reativar "${album.titulo}" como rascunho?\n\nIsso não publica o álbum.`;

  if (!window.confirm(pergunta)) {
    return;
  }

  bloquear(true);
  mensagem("Atualizando estado do álbum…");

  let alterado = false;

  try {
    const { error } = await supabase
      .from("albuns_galeria")
      .update({ estado: novoEstado })
      .eq("id", album.id)
      .eq("estado", album.estado)
      .eq("atualizado_em", album.atualizado_em)
      .select("id")
      .single();

    if (error) {
      throw error;
    }

    alterado = true;
    limparAlbumSelecionado(album.id);

    await carregarAlbuns();

    mensagem(
      novoEstado === "arquivado"
        ? "Álbum desativado. As fotos foram preservadas."
        : "Álbum reativado como rascunho."
    );
  } catch {
    mensagem(
      alterado
        ? "Estado alterado, mas a lista não atualizou. Clique em Atualizar álbuns."
        : "Não foi possível alterar. Atualize a lista e confira seu acesso."
    );
  } finally {
    bloquear(false);
  }
}

// Busca todos os registros, inclusive em álbuns com muitas fotos.
async function consultarCaminhosFotos(albumId) {
  const caminhos = [];
  const tamanhoPagina = 500;

  for (let inicio = 0; ; inicio += tamanhoPagina) {
    const { data, error } = await supabase
      .from("fotos_galeria")
      .select("caminho")
      .eq("album_id", albumId)
      .order("id")
      .range(inicio, inicio + tamanhoPagina - 1);

    if (error) {
      throw error;
    }

    caminhos.push(...data.map((foto) => foto.caminho));

    if (data.length < tamanhoPagina) {
      return caminhos;
    }
  }
}

async function excluirAlbum(album) {
  if (ocupado) {
    return;
  }

  const confirmado = window.confirm(
    `Excluir definitivamente "${album.titulo}" e TODAS as suas fotos?\n\n` +
    "Esta ação não pode ser desfeita. Para preservar os arquivos, use Desativar."
  );

  if (!confirmado) {
    return;
  }

  bloquear(true);
  mensagem("Preparando exclusão…");

  let exclusaoConcluida = false;
  let iniciouRemocao = false;

  try {
    // Desativa antes de remover, impedindo novos uploads pelo fluxo normal.
    const { error: erroEstado } = await supabase
      .from("albuns_galeria")
      .update({ estado: "arquivado" })
      .eq("id", album.id)
      .eq("estado", album.estado)
      .eq("atualizado_em", album.atualizado_em)
      .select("id")
      .single();

    if (erroEstado) {
      throw erroEstado;
    }

    limparAlbumSelecionado(album.id);

    const caminhos = await consultarCaminhosFotos(album.id);

    // Os arquivos são removidos pela API, antes dos registros.
    for (let inicio = 0; inicio < caminhos.length; inicio += 50) {
      iniciouRemocao = true;
      mensagem("Removendo arquivos do álbum…");

      const { error } = await supabase.storage
        .from(bucket)
        .remove(caminhos.slice(inicio, inicio + 50));

      if (error) {
        throw error;
      }
    }

    mensagem("Finalizando exclusão do álbum…");

    // O banco confirma que nenhum arquivo permaneceu.
    const { error: erroFinalizacao } = await supabase.rpc(
      "excluir_album_vazio",
      { p_album_id: album.id }
    );

    if (erroFinalizacao) {
      throw erroFinalizacao;
    }

    exclusaoConcluida = true;
    await carregarAlbuns();

    mensagem("Álbum e fotografias excluídos definitivamente.");
  } catch {
    if (exclusaoConcluida) {
      mensagem("Álbum excluído. Atualize a lista para conferir.");
    } else if (iniciouRemocao) {
      mensagem(
        "A exclusão não terminou e algumas fotos podem já ter sido removidas. " +
        "Atualize a lista e use Excluir novamente para concluir. Não reative o álbum enquanto resolve."
      );
    } else {
      mensagem(
        "Não foi possível concluir. O álbum pode ter sido desativado. " +
        "Atualize a lista, confira sua conexão e tente novamente."
      );
    }
  } finally {
    bloquear(false);
  }
}

async function enviarFotos(evento) {
  evento.preventDefault();

  if (ocupado || !albumAtual || !formUpload.reportValidity()) {
    return;
  }

  const arquivos = Array.from(arquivosFotos.files);

  for (const arquivo of arquivos) {
    if (!extensoes[arquivo.type]) {
      mensagem(`Formato não permitido: ${arquivo.name}`);
      return;
    }

    if (arquivo.size === 0 || arquivo.size > limiteFoto) {
      mensagem(`A foto precisa ter até 10 MB e não pode estar vazia: ${arquivo.name}`);
      return;
    }
  }

  bloquear(true);

  let enviadas = 0;
  const falhas = [];

  try {
    await consultarAlbum(albumAtual.id, "rascunho");

    for (const [indice, arquivo] of arquivos.entries()) {
      mensagem(`Enviando foto ${indice + 1} de ${arquivos.length}…`);

      let registro = null;

      try {
        const { data, error: erroRegistro } = await supabase
          .from("fotos_galeria")
          .insert({
            album_id: albumAtual.id,
            extensao: extensoes[arquivo.type],
            tamanho_bytes: arquivo.size
          })
          .select("id, caminho")
          .single();

        if (erroRegistro) {
          throw erroRegistro;
        }

        registro = data;

        const { error: erroUpload } = await supabase.storage
          .from(bucket)
          .upload(registro.caminho, arquivo, {
            contentType: arquivo.type,
            upsert: false,
            cacheControl: "120"
          });

        if (erroUpload) {
          throw erroUpload;
        }

        enviadas += 1;
      } catch {
        let observacao = "";

        if (registro) {
          const { error: erroLimpeza } = await supabase.rpc(
            "descartar_registro_foto",
            { p_foto_id: registro.id }
          );

          if (erroLimpeza) {
            observacao =
              " Confira a miniatura antes de reenviar: o arquivo pode ter chegado.";
          }
        }

        falhas.push(`${arquivo.name}: envio não confirmado.${observacao}`);
      }
    }

    formUpload.reset();

    try {
      await carregarFotos();
    } catch {
      falhas.push("Não foi possível atualizar as miniaturas. Use Atualizar fotos.");
    }

    mensagem([
      `${enviadas} de ${arquivos.length} foto(s) com envio confirmado.`,
      ...falhas,
      "O álbum continua em rascunho."
    ].join("\n"));
  } catch {
    mensagem(
      "Não foi possível iniciar o envio. Confira se o álbum continua em rascunho e sua conta está ativa."
    );
  } finally {
    bloquear(false);
  }
}

async function publicarAlbum(id) {
  if (ocupado) {
    return;
  }

  if (albumEmEdicao?.id === id) {
    mensagem(
      "Salve as alterações ou cancele a edição antes de publicar. A publicação usa os dados salvos no banco."
    );
    return;
  }

  bloquear(true);
  mensagem("Conferindo álbum…");

  let publicado = false;

  try {
    const album = await consultarAlbum(id, "rascunho");

    if (!album.data_evento) {
      mensagem("Edite o álbum e informe a data do evento antes de publicar.");
      return;
    }

    const confirmado = window.confirm(
      `Publicar o álbum "${album.titulo}"?\n\n` +
      "As fotos ficarão disponíveis para consulta pública. " +
      "Continue somente se tiver autorização para divulgar esse material."
    );

    if (!confirmado) {
      mensagem("Publicação cancelada. O álbum continua em rascunho.");
      return;
    }

    const { error } = await supabase
      .from("albuns_galeria")
      .update({ estado: "publicado" })
      .eq("id", album.id)
      .eq("estado", "rascunho")
      .eq("atualizado_em", album.atualizado_em)
      .select("id")
      .single();

    if (error) {
      if (
        error.code === "P0001" ||
        error.code === "23514"
      ) {
        mensagem(
          "Publicação recusada. Confira a data, escolha uma capa e verifique se todas as fotos carregam. " +
          "Reabra o álbum para corrigir eventuais envios incompletos."
        );
        return;
      }

      throw error;
    }

    publicado = true;
    limparAlbumSelecionado(album.id);

    await carregarAlbuns();

    mensagem("Álbum publicado.");
  } catch {
    mensagem(
      publicado
        ? "Álbum publicado, mas a lista não atualizou. Clique em Atualizar álbuns."
        : "Não foi possível publicar. Atualize a lista e confira sua conexão e seu acesso."
    );
  } finally {
    bloquear(false);
  }
}

async function iniciarGaleria() {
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
      statusGaleria.textContent = "Entre primeiro pelo painel de acesso.";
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
      statusGaleria.textContent =
        "Esta área exige uma conta editora ativa.";
      return;
    }

    statusGaleria.textContent = `Conta editora: ${user.email}`;
    areaGaleria.hidden = false;

    formAlbum.addEventListener("submit", salvarAlbum);
    formUpload.addEventListener("submit", enviarFotos);

    cancelarEdicaoAlbum.addEventListener("click", () => {
      if (ocupado) {
        return;
      }

      limparFormularioAlbum();
      mensagem("Edição cancelada. As alterações não salvas foram descartadas.");
    });

    atualizarAlbuns.addEventListener("click", async () => {
      if (ocupado) {
        return;
      }

      bloquear(true);

      try {
        await carregarAlbuns();
        mensagem("Lista de álbuns atualizada.");
      } catch {
        mensagem("Não foi possível atualizar. Confira sua conexão e seu acesso.");
      } finally {
        bloquear(false);
      }
    });

    atualizarFotos.addEventListener("click", async () => {
      if (ocupado || !albumAtual) {
        return;
      }

      bloquear(true);

      try {
        await consultarAlbum(albumAtual.id, "rascunho");
        await carregarFotos();
        mensagem("Fotos atualizadas.");
      } catch {
        fecharFotos();
        mensagem("Não foi possível atualizar. Reabra o álbum e confira seu acesso.");
      } finally {
        bloquear(false);
      }
    });

    bloquear(true);

    try {
      await carregarAlbuns();
      mensagem("Crie um álbum ou utilize os controles dos álbuns existentes.");
    } finally {
      bloquear(false);
    }
  } catch {
    areaGaleria.hidden = true;
    statusGaleria.textContent =
      "Não foi possível carregar o painel. Confira a conexão e recarregue a página.";
  }
}

iniciarGaleria();