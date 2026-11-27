// Menu de navegação em telas menores.
const botaoMenu = document.querySelector(".menu-botao");
const menu = document.querySelector("#menu");
const telaMenor = window.matchMedia("(max-width: 900px)");

function definirMenu(aberto) {
  botaoMenu.setAttribute("aria-expanded", String(aberto));
  botaoMenu.textContent = aberto ? "Fechar menu" : "Menu";
  menu.hidden = telaMenor.matches && !aberto;
}

function ajustarNavegacao() {
  // Mantém o menu visível em telas grandes.
  botaoMenu.hidden = !telaMenor.matches;
  definirMenu(false);
}

botaoMenu.addEventListener("click", () => {
  const aberto = botaoMenu.getAttribute("aria-expanded") === "true";
  definirMenu(!aberto);
});

menu.addEventListener("click", (evento) => {
  if (telaMenor.matches && evento.target.closest("a")) {
    definirMenu(false);
  }
});

document.addEventListener("keydown", (evento) => {
  if (
    evento.key === "Escape" &&
    telaMenor.matches &&
    botaoMenu.getAttribute("aria-expanded") === "true"
  ) {
    botaoMenu.focus();
    definirMenu(false);
  }
});

telaMenor.addEventListener("change", ajustarNavegacao);
ajustarNavegacao();

// Mantém as âncoras visíveis abaixo do cabeçalho.
const cabecalho = document.querySelector(".cabecalho");

if (cabecalho) {
  const atualizarAlturaCabecalho = () => {
    document.documentElement.style.setProperty(
      "--altura-cabecalho",
      `${Math.ceil(cabecalho.getBoundingClientRect().height) + 16}px`
    );
  };

  const observadorCabecalho = new ResizeObserver(atualizarAlturaCabecalho);
  observadorCabecalho.observe(cabecalho);

  atualizarAlturaCabecalho();
}