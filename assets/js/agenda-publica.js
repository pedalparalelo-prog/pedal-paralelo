const listaPublica = document.querySelector("#agenda-publica-lista");
const statusPublico = document.querySelector("#agenda-publica-status");

const dataPublica = new Intl.DateTimeFormat("pt-BR", {
  dateStyle: "full",
  timeStyle: "short",
  timeZone: "America/Sao_Paulo"
});

const numeroPublico = new Intl.NumberFormat("pt-BR", {
  maximumFractionDigits: 2
});

const dificuldadesPublicas = {
  leve: "Leve",
  moderada: "Moderada",
  dificil: "Difícil"
};

function adicionarInformacao(lista, rotulo, valor) {
  const grupo = document.createElement("div");
  const termo = document.createElement("dt");
  const definicao = document.createElement("dd");

  termo.textContent = rotulo;
  definicao.textContent = valor;

  grupo.append(termo, definicao);
  lista.append(grupo);
}

function criarCartaoPublico(evento) {
  const cartao = document.createElement("article");
  cartao.className = "cartao";

  const selo = document.createElement("span");
  selo.className = "selo";
  selo.textContent = "Próximo pedal";

  const titulo = document.createElement("h3");
  titulo.textContent = evento.titulo;

  const detalhes = document.createElement("dl");
  detalhes.className = "agenda-detalhes";

  adicionarInformacao(
    detalhes,
    "Data e horário",
    `${dataPublica.format(new Date(evento.saida_em))} — Brasília`
  );

  adicionarInformacao(detalhes, "Local de saída", evento.local_saida);
  adicionarInformacao(detalhes, "Destino", evento.destino);

  adicionarInformacao(
    detalhes,
    "Distância",
    `${numeroPublico.format(evento.distancia_km)} km`
  );

  adicionarInformacao(
    detalhes,
    "Altimetria acumulada",
    `${numeroPublico.format(evento.altimetria_m)} m`
  );

  adicionarInformacao(
    detalhes,
    "Dificuldade",
    dificuldadesPublicas[evento.dificuldade] || "Consulte a organização"
  );

  cartao.append(selo, titulo, detalhes);

  if (evento.descricao.trim()) {
    const descricao = document.createElement("p");
    descricao.textContent = evento.descricao;
    descricao.style.whiteSpace = "pre-wrap";
    cartao.append(descricao);
  }

  return cartao;
}

async function carregarAgendaPublica() {
  try {
    const { supabase } = await import("./supabase-client.js");

    // Seleciona apenas os campos necessários para a divulgação.
    const { data, error } = await supabase
      .from("agenda_pedais")
      .select(`
        id, titulo, descricao, saida_em, local_saida,
        destino, distancia_km, altimetria_m, dificuldade
      `)
      .eq("estado", "publicado")
      .gte("saida_em", new Date().toISOString())
      .order("saida_em", { ascending: true })
      .limit(20);

    if (error) {
      throw error;
    }

    listaPublica.replaceChildren();

    if (data.length === 0) {
      statusPublico.textContent =
        "Nenhum pedal agendado no momento. Acompanhe os próximos anúncios do grupo.";
      return;
    }

    data.forEach((evento) => {
      listaPublica.append(criarCartaoPublico(evento));
    });

    statusPublico.textContent =
      "Horários apresentados no fuso de Brasília. Confira as informações antes de participar.";
  } catch {
    statusPublico.textContent =
      "Não foi possível carregar a agenda agora. Tente novamente mais tarde.";
  } finally {
    listaPublica.setAttribute("aria-busy", "false");
  }
}

if (listaPublica && statusPublico) {
  carregarAgendaPublica();
}