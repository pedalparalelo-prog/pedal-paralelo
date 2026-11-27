const listaAlbunsPublica = document.querySelector("#galeria-publica-lista");
const statusGaleriaPublica = document.querySelector("#galeria-publica-status");
const maisAlbuns = document.querySelector("#mais-albuns");

const bucketPublico = "galeria-pedais";
const tamanhoPagina = 12;
const fotosPorPagina = 24;

let clienteGaleria;
let paginaAlbuns = 0;
let carregandoAlbuns = false;
let albumVisivel = null;
let paginaFotos = 0;
let carregandoFotos = false;
let versaoAlbum = 0;

const dataAlbumPublico = new Intl.DateTimeFormat("pt-BR", {
  dateStyle: "long",
  timeZone: "UTC"
});

function formatarDataAlbum(valor) {
  return valor
    ? dataAlbumPublico.format(new Date(`${valor}T12:00:00Z`))
    : "";
}

function criarDialogo(idTitulo, textoFechar) {
  const janela = document.createElement("dialog");
  janela.className = "galeria-dialogo";
  janela.setAttribute("aria-labelledby", idTitulo);

  const topo = document.createElement("div");
  topo.className = "galeria-dialogo-topo";

  const titulo = document.createElement("h2");
  titulo.id = idTitulo;

  const fechar = document.createElement("button");
  fechar.type = "button";
  fechar.className = "botao";
  fechar.textContent = textoFechar;
  fechar.addEventListener("click", () => janela.close());

  topo.append(titulo, fechar);
  janela.append(topo);
  document.body.append(janela);

  return { janela, titulo };
}

const dialogoAlbum = criarDialogo("titulo-album-publico", "Fechar álbum");
const dialogoFoto = criarDialogo("titulo-foto-publica", "Fechar foto");

const descricaoAlbum = document.createElement("p");
descricaoAlbum.className = "galeria-publica-descricao";

const statusFotos = document.createElement("p");
statusFotos.setAttribute("role", "status");
statusFotos.setAttribute("aria-live", "polite");

const gradeFotos = document.createElement("div");
gradeFotos.className = "galeria-publica-fotos";

const maisFotos = document.createElement("button");
maisFotos.type = "button";
maisFotos.className = "botao";
maisFotos.textContent = "Carregar mais fotos";
maisFotos.hidden = true;

dialogoAlbum.janela.append(
  descricaoAlbum,
  statusFotos,
  gradeFotos,
  maisFotos
);

const imagemAmpliada = document.createElement("img");
imagemAmpliada.className = "galeria-imagem-ampliada";
dialogoFoto.janela.append(imagemAmpliada);

dialogoFoto.janela.addEventListener("close", () => {
  imagemAmpliada.removeAttribute("src");
});

dialogoAlbum.janela.addEventListener("close", () => {
  versaoAlbum += 1;
  albumVisivel = null;
  carregandoFotos = false;
});

function criarFotoPublica(foto, endereco, indice) {
  const figura = document.createElement("figure");
  figura.className = "galeria-publica-foto";

  const legenda = foto.legenda || `Foto ${indice + 1}`;
  const caption = document.createElement("figcaption");
  caption.textContent = legenda;

  if (!endereco?.signedUrl || endereco.error) {
    caption.textContent += " — Fotografia indisponível.";
    figura.append(caption);
    return figura;
  }

  const botao = document.createElement("button");
  botao.type = "button";
  botao.setAttribute("aria-label", `Ampliar: ${legenda}`);

  const imagem = document.createElement("img");
  imagem.src = endereco.signedUrl;
  imagem.alt = legenda;
  imagem.loading = "lazy";
  imagem.decoding = "async";

  imagem.addEventListener("error", () => {
    botao.disabled = true;
    caption.textContent = `${legenda} — Reabra o álbum para tentar novamente.`;
  }, { once: true });

  botao.addEventListener("click", () => {
    dialogoFoto.titulo.textContent = legenda;
    imagemAmpliada.src = endereco.signedUrl;
    imagemAmpliada.alt = legenda;
    dialogoFoto.janela.showModal();
  });

  botao.append(imagem);
  figura.append(botao, caption);

  return figura;
}

async function carregarFotosPublicas() {
  if (!albumVisivel || carregandoFotos) {
    return;
  }

  const versao = versaoAlbum;
  const album = albumVisivel;
  const inicio = paginaFotos * fotosPorPagina;

  carregandoFotos = true;
  maisFotos.disabled = true;
  statusFotos.textContent = "Carregando fotografias…";

  try {
    const { data: fotos, error } = await clienteGaleria
      .from("fotos_galeria")
      .select("id, caminho, legenda")
      .eq("album_id", album.id)
      .order("ordem")
      .order("criado_em")
      .order("id")
      .range(inicio, inicio + fotosPorPagina - 1);

    if (error) {
      throw error;
    }

    if (versao !== versaoAlbum) {
      return;
    }

    if (fotos.length === 0) {
      maisFotos.hidden = true;
      statusFotos.textContent = inicio === 0
        ? "Nenhuma fotografia disponível neste álbum."
        : "Todas as fotografias foram carregadas.";
      return;
    }

    const { data: enderecos, error: erroUrls } = await clienteGaleria.storage
      .from(bucketPublico)
      .createSignedUrls(
        fotos.map((foto) => foto.caminho),
        300
      );

    if (erroUrls) {
      throw erroUrls;
    }

    if (versao !== versaoAlbum) {
      return;
    }

    fotos.forEach((foto, indice) => {
      const endereco = enderecos.find((item) => item.path === foto.caminho);
      gradeFotos.append(criarFotoPublica(foto, endereco, inicio + indice));
    });

    paginaFotos += 1;
    maisFotos.hidden = fotos.length < fotosPorPagina;
    statusFotos.textContent = "Selecione uma fotografia para ampliar.";
  } catch {
    if (versao === versaoAlbum) {
      statusFotos.textContent =
        "Não foi possível carregar as fotos. Feche e abra o álbum para tentar novamente.";
    }
  } finally {
    if (versao === versaoAlbum) {
      carregandoFotos = false;
      maisFotos.disabled = false;
    }
  }
}

async function abrirAlbumPublico(album) {
  versaoAlbum += 1;
  albumVisivel = album;
  paginaFotos = 0;
  carregandoFotos = false;

  gradeFotos.replaceChildren();
  maisFotos.hidden = true;

  dialogoAlbum.titulo.textContent = album.titulo;
  descricaoAlbum.textContent = album.descricao;
  statusFotos.textContent = "Carregando fotografias…";

  dialogoAlbum.janela.showModal();
  await carregarFotosPublicas();
}

function criarCartaoAlbum(album, capaUrl) {
  const cartao = document.createElement("article");
  cartao.className = "album";

  if (capaUrl) {
    const imagem = document.createElement("img");
    imagem.className = "album-capa-publica";
    imagem.src = capaUrl;
    imagem.alt = `Capa do álbum ${album.titulo}`;
    imagem.loading = "lazy";
    imagem.decoding = "async";

    imagem.addEventListener("error", () => imagem.remove(), { once: true });
    cartao.append(imagem);
  }

  const conteudo = document.createElement("div");
  conteudo.className = "album-conteudo";

  const categoria = document.createElement("p");
  categoria.className = "album-categoria";
  categoria.textContent = album.tipo === "viagem" ? "CICLO VIAGEM" : "PEDAL";

  const titulo = document.createElement("h3");
  titulo.textContent = album.titulo;

  const data = document.createElement("p");
  data.textContent = formatarDataAlbum(album.data_evento);

  const abrir = document.createElement("button");
  abrir.type = "button";
  abrir.className = "botao";
  abrir.textContent = "Ver fotografias";
  abrir.setAttribute("aria-label", `Ver fotografias de ${album.titulo}`);
  abrir.addEventListener("click", () => abrirAlbumPublico(album));

  conteudo.append(categoria, titulo, data, abrir);
  cartao.append(conteudo);

  return cartao;
}

async function carregarAlbunsPublicos() {
  if (carregandoAlbuns) {
    return;
  }

  carregandoAlbuns = true;
  maisAlbuns.disabled = true;
  listaAlbunsPublica.setAttribute("aria-busy", "true");

  const inicio = paginaAlbuns * tamanhoPagina;

  try {
    const { data: albuns, error } = await clienteGaleria
      .from("albuns_galeria")
      .select("id, titulo, tipo, data_evento, descricao")
      .eq("estado", "publicado")
      .order("data_evento", { ascending: false })
      .order("id")
      .range(inicio, inicio + tamanhoPagina - 1);

    if (error) {
      throw error;
    }

    if (albuns.length === 0) {
      maisAlbuns.hidden = true;
      statusGaleriaPublica.textContent = inicio === 0
        ? "Nossos álbuns serão divulgados aqui em breve."
        : "Todos os álbuns foram carregados.";
      return;
    }

    const { data: capas, error: erroCapas } = await clienteGaleria
      .from("fotos_galeria")
      .select("album_id, caminho")
      .in("album_id", albuns.map((album) => album.id))
      .eq("capa", true);

    if (erroCapas) {
      throw erroCapas;
    }

    let urls = [];

    if (capas.length > 0) {
      const { data, error: erroUrls } = await clienteGaleria.storage
        .from(bucketPublico)
        .createSignedUrls(
          capas.map((capa) => capa.caminho),
          300
        );

      if (erroUrls) {
        throw erroUrls;
      }

      urls = data;
    }

    albuns.forEach((album) => {
      const capa = capas.find((foto) => foto.album_id === album.id);
      const endereco = urls.find((item) => item.path === capa?.caminho);

      listaAlbunsPublica.append(
        criarCartaoAlbum(
          album,
          endereco?.error ? null : endereco?.signedUrl
        )
      );
    });

    paginaAlbuns += 1;
    maisAlbuns.hidden = albuns.length < tamanhoPagina;
    statusGaleriaPublica.textContent =
      "Escolha um álbum para conhecer nossas histórias.";
  } catch {
    statusGaleriaPublica.textContent =
      "Não foi possível carregar os álbuns. Atualize a página para tentar novamente.";
  } finally {
    carregandoAlbuns = false;
    maisAlbuns.disabled = false;
    listaAlbunsPublica.setAttribute("aria-busy", "false");
  }
}

async function iniciarGaleriaPublica() {
  if (!listaAlbunsPublica || !statusGaleriaPublica || !maisAlbuns) {
    return;
  }

  try {
    const cliente = await import("./supabase-client.js");
    clienteGaleria = cliente.supabase;

    maisAlbuns.addEventListener("click", carregarAlbunsPublicos);
    maisFotos.addEventListener("click", carregarFotosPublicas);

    await carregarAlbunsPublicos();
  } catch {
    statusGaleriaPublica.textContent =
      "Não foi possível conectar à galeria. Tente novamente mais tarde.";
    listaAlbunsPublica.setAttribute("aria-busy", "false");
  }
}

iniciarGaleriaPublica();