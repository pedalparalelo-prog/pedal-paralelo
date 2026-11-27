const formularioPrevia = document.querySelector("#form-agenda");

if (formularioPrevia) {
  const botaoPrevia = document.createElement("button");
  botaoPrevia.type = "button";
  botaoPrevia.className = "botao-secundario";
  botaoPrevia.textContent = "Pré-visualizar";
  formularioPrevia.append(botaoPrevia);

  const janelaPrevia = document.createElement("dialog");
  janelaPrevia.className = "acesso-card";
  janelaPrevia.setAttribute("aria-labelledby", "titulo-previa");

  Object.assign(janelaPrevia.style, {
    color: "var(--texto)",
    maxHeight: "85vh",
    overflowY: "auto"
  });

  const aviso = document.createElement("p");
  aviso.className = "etiqueta";
  aviso.textContent = "PRÉ-VISUALIZAÇÃO · NÃO PUBLICADO";

  const titulo = document.createElement("h2");
  titulo.id = "titulo-previa";

  const descricao = document.createElement("p");
  descricao.style.whiteSpace = "pre-wrap";

  const detalhes = document.createElement("dl");
  detalhes.className = "agenda-detalhes";

  const observacao = document.createElement("p");
  observacao.className = "acesso-nota";
  observacao.textContent =
    "Esta prévia usa os dados atuais do formulário. Abrir ou fechar esta janela não salva nem publica o evento.";

  const fechar = document.createElement("button");
  fechar.type = "button";
  fechar.className = "botao";
  fechar.textContent = "Voltar à edição";

  janelaPrevia.append(
    aviso,
    titulo,
    descricao,
    detalhes,
    observacao,
    fechar
  );

  document.body.append(janelaPrevia);

  const dificuldades = {
    leve: "Leve",
    moderada: "Moderada",
    dificil: "Difícil"
  };

  const formatarData = new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "full",
    timeStyle: "short",
    timeZone: "America/Sao_Paulo"
  });

  const formatarNumero = new Intl.NumberFormat("pt-BR", {
    maximumFractionDigits: 2
  });

  function lerCampo(nome) {
    return formularioPrevia.elements.namedItem(nome).value.trim();
  }

  function adicionarDetalhe(rotulo, valor) {
    const grupo = document.createElement("div");
    const termo = document.createElement("dt");
    const definicao = document.createElement("dd");

    termo.textContent = rotulo;
    definicao.textContent = valor;

    grupo.append(termo, definicao);
    detalhes.append(grupo);
  }

  function numeroComUnidade(nome, unidade) {
    const valor = lerCampo(nome);

    if (valor === "") {
      return "A definir";
    }

    const numero = Number(valor);

    if (!Number.isFinite(numero) || numero < 0) {
      return "Confira o valor informado";
    }

    return `${formatarNumero.format(numero)} ${unidade}`;
  }

  botaoPrevia.addEventListener("click", () => {
    titulo.textContent = lerCampo("titulo") || "Nome do pedal a definir";

    descricao.textContent =
      lerCampo("descricao") || "Descrição e orientações a definir.";

    detalhes.replaceChildren();

    const valorData = lerCampo("saida_em");
    const data = valorData ? new Date(valorData) : null;

    const textoData = data && !Number.isNaN(data.getTime())
      ? `${formatarData.format(data)} — horário de Brasília`
      : "A definir";

    adicionarDetalhe("Saída", textoData);
    adicionarDetalhe("Local de saída", lerCampo("local_saida") || "A definir");
    adicionarDetalhe("Destino", lerCampo("destino") || "A definir");
    adicionarDetalhe("Distância", numeroComUnidade("distancia_km", "km"));
    adicionarDetalhe("Altimetria", numeroComUnidade("altimetria_m", "m"));
    adicionarDetalhe(
      "Dificuldade",
      dificuldades[lerCampo("dificuldade")] || "A definir"
    );

    janelaPrevia.showModal();
    fechar.focus();
  });

  fechar.addEventListener("click", () => {
    janelaPrevia.close();
  });
}