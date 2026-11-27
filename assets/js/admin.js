const status = document.querySelector("#status");
const entrar = document.querySelector("#entrar");
const sair = document.querySelector("#sair");
const areaAutorizada = document.querySelector("#acesso-autorizado");
const gestaoEditores = document.querySelector("#gestao-editores");
const formulario = document.querySelector("#form-editor");
const campoEmail = document.querySelector("#email-editor");
const listaEditores = document.querySelector("#lista-editores");
const mensagemEditores = document.querySelector("#mensagem-editores");
const atualizarEditores = document.querySelector("#atualizar-editores");

let supabase;
let operacaoEmAndamento = false;

function mostrarStatus(mensagem) {
  status.textContent = mensagem;
}

function mostrarMensagemEditores(mensagem) {
  mensagemEditores.textContent = mensagem;
}

function bloquearControles(bloqueado) {
  operacaoEmAndamento = bloqueado;

  gestaoEditores.querySelectorAll("button, input").forEach((controle) => {
    controle.disabled = bloqueado;
  });

  sair.disabled = bloqueado;
}

function criarItemEditor(editor) {
  const item = document.createElement("li");
  item.className = "editor-item";

  const dados = document.createElement("div");
  dados.className = "editor-dados";

  const email = document.createElement("strong");
  email.className = "editor-email";
  email.textContent = editor.email;

  const estado = document.createElement("span");
  estado.className = "editor-estado";
  estado.textContent = editor.ativo ? "Ativo" : "Desativado";

  const botaoEstado = document.createElement("button");
  botaoEstado.type = "button";
  botaoEstado.className = "botao-secundario";
  botaoEstado.textContent = editor.ativo ? "Desativar" : "Ativar";
  botaoEstado.setAttribute(
    "aria-label",
    `${botaoEstado.textContent} acesso de ${editor.email}`
  );

  botaoEstado.addEventListener("click", () => {
    alterarEstadoEditor(editor);
  });

  const botaoRemover = document.createElement("button");
  botaoRemover.type = "button";
  botaoRemover.className = "botao-secundario";
  botaoRemover.textContent = "Remover";
  botaoRemover.setAttribute(
    "aria-label",
    `Remover autorização de ${editor.email}`
  );

  botaoRemover.addEventListener("click", async () => {
    if (operacaoEmAndamento) {
      return;
    }

    const confirmado = window.confirm(
      `Remover a autorização de ${editor.email}?\n\n` +
      "Para recuperar o acesso, será necessário cadastrar este e-mail novamente. " +
      "As publicações serão preservadas."
    );

    if (!confirmado) {
      return;
    }

    bloquearControles(true);
    mostrarMensagemEditores("Removendo autorização…");

    let removido = false;

    try {
      const { error } = await supabase
        .from("acessos_painel")
        .delete()
        .eq("email", editor.email)
        .eq("perfil", "editor")
        .select("email")
        .single();

      if (error) {
        throw error;
      }

      removido = true;
      await carregarEditores();

      mostrarMensagemEditores(
        `Autorização removida: ${editor.email}`
      );
    } catch {
      mostrarMensagemEditores(
        removido
          ? "Autorização removida, mas a lista não atualizou. Clique em Atualizar lista."
          : "Não foi possível remover. Atualize a lista e confira sua conexão e seu acesso."
      );
    } finally {
      bloquearControles(false);
    }
  });

  dados.append(email, estado);
  item.append(dados, botaoEstado, botaoRemover);

  return item;
}

async function carregarEditores() {
  const { data, error } = await supabase
    .from("acessos_painel")
    .select("email, ativo")
    .eq("perfil", "editor")
    .order("email");

  if (error) {
    throw error;
  }

  listaEditores.replaceChildren();

  if (data.length === 0) {
    const vazio = document.createElement("li");
    vazio.textContent = "Nenhum editor cadastrado.";
    listaEditores.append(vazio);
    return;
  }

  data.forEach((editor) => {
    listaEditores.append(criarItemEditor(editor));
  });
}

async function atualizarLista() {
  if (operacaoEmAndamento) {
    return;
  }

  bloquearControles(true);
  mostrarMensagemEditores("Atualizando lista…");

  try {
    await carregarEditores();
    mostrarMensagemEditores("Lista atualizada.");
  } catch {
    listaEditores.replaceChildren();
    mostrarMensagemEditores(
      "Não foi possível consultar os editores. Confira sua sessão."
    );
  } finally {
    bloquearControles(false);
  }
}

async function cadastrarEditor(evento) {
  evento.preventDefault();

  if (operacaoEmAndamento) {
    return;
  }

  const email = campoEmail.value.trim().toLowerCase();
  campoEmail.value = email;

  if (!formulario.reportValidity()) {
    return;
  }

  bloquearControles(true);
  mostrarMensagemEditores("Cadastrando editor…");

  let cadastrado = false;

  try {
    const { error } = await supabase
      .from("acessos_painel")
      .insert({
        email,
        perfil: "editor",
        ativo: true
      });

    if (error) {
      if (error.code === "23505") {
        mostrarMensagemEditores(
          "Esta conta já está cadastrada. Consulte seu estado na lista."
        );
        return;
      }

      throw error;
    }

    cadastrado = true;
    formulario.reset();

    await carregarEditores();

    mostrarMensagemEditores(`Editor cadastrado: ${email}`);
  } catch {
    mostrarMensagemEditores(
      cadastrado
        ? "Editor cadastrado, mas a lista não atualizou. Clique em Atualizar lista."
        : "Não foi possível cadastrar. Confira sua sessão e as permissões."
    );
  } finally {
    bloquearControles(false);
  }
}

async function alterarEstadoEditor(editor) {
  if (operacaoEmAndamento) {
    return;
  }

  bloquearControles(true);
  mostrarMensagemEditores("Atualizando autorização…");

  let alterado = false;

  try {
    const { error } = await supabase
      .from("acessos_painel")
      .update({ ativo: !editor.ativo })
      .eq("email", editor.email)
      .eq("perfil", "editor")
      .eq("ativo", editor.ativo)
      .select("email")
      .single();

    if (error) {
      throw error;
    }

    alterado = true;
    await carregarEditores();

    mostrarMensagemEditores(
      editor.ativo
        ? `Acesso desativado: ${editor.email}`
        : `Acesso ativado: ${editor.email}`
    );
  } catch {
    mostrarMensagemEditores(
      alterado
        ? "Autorização alterada, mas a lista não atualizou. Clique em Atualizar lista."
        : "Não foi possível alterar. Atualize a lista e confira sua sessão."
    );
  } finally {
    bloquearControles(false);
  }
}

async function verificarAcesso() {
  areaAutorizada.hidden = true;
  gestaoEditores.hidden = true;
  entrar.hidden = true;
  sair.hidden = true;
  listaEditores.replaceChildren();

  mostrarStatus("Verificando sua sessão…");

  const {
    data: { session },
    error: erroSessao
  } = await supabase.auth.getSession();

  if (erroSessao) {
    throw erroSessao;
  }

  if (!session) {
    mostrarStatus("Entre com sua conta Google autorizada.");
    entrar.hidden = false;
    return;
  }

  sair.hidden = false;

  const {
    data: { user },
    error: erroUsuario
  } = await supabase.auth.getUser();

  if (erroUsuario) {
    throw erroUsuario;
  }

  if (!user?.email) {
    throw new Error("Conta sem e-mail.");
  }

  const { data: acesso, error: erroAcesso } = await supabase
    .from("acessos_painel")
    .select("email, perfil")
    .eq("email", user.email.toLowerCase())
    .eq("ativo", true)
    .maybeSingle();

  if (erroAcesso) {
    throw erroAcesso;
  }

  if (!acesso) {
    mostrarStatus(
      "Sua conta não possui acesso ativo. Procure a administração do grupo."
    );
    return;
  }

  if (!["gestor", "editor"].includes(acesso.perfil)) {
    throw new Error("Perfil não reconhecido.");
  }

  const gestor = acesso.perfil === "gestor";

  document.querySelector("#abrir-agenda").hidden = gestor;
  document.querySelector("#abrir-galeria").hidden = gestor;

  document.querySelector("#conta").textContent = acesso.email;

  document.querySelector("#perfil").textContent = gestor
    ? "Perfil: gestor de acessos."
    : "Perfil: editor de conteúdo.";

  document.querySelector("#orientacao").textContent = gestor
    ? "Gerencie os editores abaixo. Esta conta não possui função editorial."
    : "As ferramentas de Agenda, Viagens e Galeria serão disponibilizadas nas próximas etapas.";

  areaAutorizada.hidden = false;
  mostrarStatus("Identidade e permissão confirmadas.");

  if (gestor) {
    gestaoEditores.hidden = false;
    await atualizarLista();
  }
}

async function iniciar() {
  try {
    const cliente = await import("./supabase-client.js");
    supabase = cliente.supabase;

    formulario.addEventListener("submit", cadastrarEditor);
    atualizarEditores.addEventListener("click", atualizarLista);

    entrar.addEventListener("click", async () => {
      entrar.disabled = true;
      mostrarStatus("Abrindo o login do Google…");

      try {
        const retorno = new URL("admin.html", window.location.href);

        const { error } = await supabase.auth.signInWithOAuth({
          provider: "google",
          options: {
            redirectTo: retorno.href,
            queryParams: {
              prompt: "select_account"
            }
          }
        });

        if (error) {
          throw error;
        }
      } catch {
        mostrarStatus("Não foi possível iniciar o login. Tente novamente.");
        entrar.disabled = false;
      }
    });

    sair.addEventListener("click", async () => {
      sair.disabled = true;
      areaAutorizada.hidden = true;
      gestaoEditores.hidden = true;

      try {
        const { error } = await supabase.auth.signOut();

        if (error) {
          throw error;
        }

        await verificarAcesso();
      } catch {
        mostrarStatus("Não foi possível concluir a saída. Tente novamente.");
      } finally {
        sair.disabled = false;
      }
    });

    await verificarAcesso();
  } catch {
    areaAutorizada.hidden = true;
    gestaoEditores.hidden = true;
    mostrarStatus(
      "Não foi possível verificar o acesso. Confira a conexão e recarregue a página."
    );
  }
}

iniciar();