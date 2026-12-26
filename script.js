const CHAVE = "na-medida-historico";
const PASSO = 56; // pixels de cada ponto de IMC na fita
const FITA_INICIO = 5;
const FITA_FIM = 80;
// Até onde dá para arrastar a fita
const ARRASTE_INICIO = 15;
const ARRASTE_FIM = 50;

const $ = (id) => document.getElementById(id);
const formulario = $("formulario");

let ultimo = null;
let naFita = null; // pessoa do último cálculo e o peso que a fita mostra agora
let dado = "peso";
let modoExemplo = false;

const exemploFormulario = {
  idade: "28", peso: "78,4", altura: "176", atividade: "1.55", pescoco: "38", cintura: "86"
};

const exemploHistorico = [
  { data: "2026-07-05", peso: 84.6, imc: 27.31, gordura: 21.6 },
  { data: "2026-08-02", peso: 83.1, imc: 26.83, gordura: 20.7 },
  { data: "2026-09-06", peso: 81.9, imc: 26.44, gordura: 19.7 },
  { data: "2026-10-04", peso: 82.2, imc: 26.54, gordura: 19.4 },
  { data: "2026-11-08", peso: 79.8, imc: 25.76, gordura: 18.3 },
  { data: "2026-12-06", peso: 78.4, imc: 25.31, gordura: 17.5 }
];

const textosGordura = {
  "Muito baixa": "O corpo precisa de um mínimo de gordura para funcionar bem. Vale conversar com um médico ou nutricionista.",
  "Baixa": "É comum em atletas. Não precisa ser meta para todo mundo.",
  "Boa": "Costuma ser a faixa de quem treina com regularidade.",
  "Adequada": "Fica na média dos adultos.",
  "Alta": "Está acima da média. Gordura em excesso aumenta o risco de problemas de saúde."
};

const textosMagra = {
  "Pouca": "Está abaixo do comum para a sua altura. Treino de força e boa alimentação ajudam a ganhar.",
  "Adequada": "Está dentro do comum para a sua altura.",
  "Boa": "Está acima do comum para a sua altura."
};

const faixasDePeso = [
  {
    nome: "Abaixo do peso",
    resumo: "Falta reserva de energia e, muitas vezes, faltam nutrientes.",
    riscos: [
      ["Defesa mais fraca", "Fica mais fácil pegar gripe e outras infecções."],
      ["Ossos frágeis", "Sem cálcio suficiente, aumenta o risco de osteoporose."],
      ["Anemia", "A falta de ferro deixa a pessoa cansada e sem disposição."],
      ["Hormônios", "A menstruação pode parar e a fertilidade pode cair."]
    ]
  },
  {
    nome: "Peso adequado",
    resumo: "É a faixa de menor risco, mas o número sozinho não garante saúde.",
    riscos: [
      ["Gordura na barriga", "Dá para ter peso adequado e gordura demais em volta dos órgãos."],
      ["Pressão e colesterol", "Podem subir em qualquer peso, sem dar sinal. Só o exame mostra."],
      ["Corpo parado", "Ficar sem se mexer faz mal mesmo para quem é magro."]
    ]
  },
  {
    nome: "Sobrepeso",
    resumo: "O risco começa a subir, principalmente com gordura na barriga.",
    riscos: [
      ["Pressão alta", "O coração faz mais força para levar sangue ao corpo todo."],
      ["Diabetes tipo 2", "O corpo passa a responder pior à insulina."],
      ["Colesterol", "Pode subir e entupir as artérias aos poucos."],
      ["Articulações", "Joelhos e quadris carregam mais peso a cada passo."]
    ]
  },
  {
    nome: "Obesidade",
    resumo: "É uma doença crônica e tem tratamento. Não é falta de força de vontade.",
    riscos: [
      ["Coração e AVC", "O risco de infarto e derrame aumenta."],
      ["Apneia do sono", "A respiração para por instantes durante a noite e o sono não descansa."],
      ["Gordura no fígado", "Costuma ser silenciosa e pode inflamar o órgão."],
      ["Alguns tipos de câncer", "O risco sobe em alguns casos, como o de intestino."]
    ]
  }
];

// Quanto a gravidade de cada lugar vale em relação à da Terra
const gravidades = { lua: 0.166, marte: 0.378, terra: 1, jupiter: 2.53 };

// TEXTO E NÚMEROS

function numero(valor, casas = 1) {
  return valor.toLocaleString("pt-BR", {
    minimumFractionDigits: casas,
    maximumFractionDigits: casas
  });
}

function lerCampo(id) {
  const texto = $(id).value.trim().replace(",", ".");
  return texto === "" ? null : Number(texto);
}

function hoje() {
  const d = new Date();
  const mes = String(d.getMonth() + 1).padStart(2, "0");
  const dia = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${mes}-${dia}`;
}

function dataCurta(data) {
  const [ano, mes, dia] = data.split("-");
  return `${dia}/${mes}/${ano.slice(2)}`;
}

// FORMULÁRIO

function sexoEscolhido() {
  return formulario.elements.sexo.value;
}

function trocarSexo() {
  const mulher = sexoEscolhido() === "F";
  $("campo-quadril").hidden = !mulher;
  $("como-medir").textContent = mulher
    ? "Pescoço logo abaixo da laringe, cintura na parte mais fina e quadril na parte mais larga."
    : "Pescoço logo abaixo do pomo de adão (gogó) e cintura na altura do umbigo.";
}

function mostrarErro(texto, campos) {
  $("erro").textContent = texto;
  campos.forEach((id) => $(id).setAttribute("aria-invalid", "true"));
  $(campos[0]).focus();
}

function limparErro() {
  $("erro").textContent = "";
  formulario.querySelectorAll("[aria-invalid]").forEach((campo) => {
    campo.removeAttribute("aria-invalid");
  });
}

// Devolve os dados prontos para a conta, ou null se algo estiver errado
function lerFormulario() {
  limparErro();

  const sexo = sexoEscolhido();
  const idade = lerCampo("idade");
  const peso = lerCampo("peso");
  let altura = lerCampo("altura");
  if (altura !== null && altura < 3) altura = altura * 100; // digitou em metros

  const regras = [
    ["idade", idade, 18, 110, "A idade precisa ser de 18 a 110 anos. As faixas não valem para menores."],
    ["peso", peso, 30, 300, "Confira o peso: use um valor de 30 a 300 kg."],
    ["altura", altura, 120, 230, "Confira a altura: use um valor de 120 a 230 cm."]
  ];
  for (const [id, valor, minimo, maximo, texto] of regras) {
    if (valor === null) {
      mostrarErro(`Preencha o campo ${id}.`, [id]);
      return null;
    }
    if (!(valor >= minimo && valor <= maximo)) {
      mostrarErro(texto, [id]);
      return null;
    }
  }

  const medidas = sexo === "F" ? ["pescoco", "cintura", "quadril"] : ["pescoco", "cintura"];
  const vazias = medidas.filter((id) => lerCampo(id) === null);
  let gordura = null;

  if (vazias.length > 0 && vazias.length < medidas.length) {
    mostrarErro("Preencha todas as medidas da fita ou deixe todas em branco.", vazias);
    return null;
  }

  if (vazias.length === 0) {
    const errada = medidas.find((id) => !(lerCampo(id) >= 20 && lerCampo(id) <= 250));
    if (errada) {
      mostrarErro("Confira as medidas da fita: use valores em centímetros.", [errada]);
      return null;
    }
    gordura = calcularGordura(sexo, altura, lerCampo("pescoco"), lerCampo("cintura"), lerCampo("quadril"));
    if (gordura === null) {
      mostrarErro("Com essas medidas a conta não fecha. Meça de novo o pescoço e a cintura.", medidas);
      return null;
    }
  }

  return { sexo, idade, peso, altura, gordura, atividade: Number($("atividade").value) };
}

// RESULTADO

function mostrarResultado(pessoa) {
  const { sexo, idade, peso, altura, gordura, atividade } = pessoa;
  const imc = calcularImc(peso, altura);
  const repouso = calcularRepouso(sexo, peso, altura, idade);
  const [minimo, maximo] = pesoAdequado(altura, idade);

  ultimo = { peso, imc, gordura };

  naFita = { peso, altura, idade, imc, pesoVisto: peso };
  desenharFita(idade, imc);
  ligarFita(true);
  mostrarMeuPeso();

  $("com-gordura").hidden = gordura === null;
  $("sem-gordura").hidden = gordura !== null;
  if (gordura !== null) {
    const kgGordura = peso * gordura / 100;
    $("gordura").textContent = `${numero(gordura)}%`;

    $("barra-gordura").style.width = `${gordura}%`;
    $("kg-gordura").textContent = `${numero(kgGordura)} kg`;
    $("kg-magra").textContent = `${numero(peso - kgGordura)} kg`;

    const faixaGordura = acharFaixa(gordura, faixasGordura(sexo));
    const faixaMagra = acharFaixa(calcularImc(peso - kgGordura, altura), faixasMagra(sexo));
    $("gordura-faixa").textContent = faixaGordura;
    $("gordura-texto").textContent = textosGordura[faixaGordura];
    $("magra-faixa").textContent = faixaMagra;
    $("magra-texto").textContent = textosMagra[faixaMagra];
  }

  mostrarDeficit(pessoa, repouso, repouso * atividade);

  const posicao = faixasImc(idade).findIndex((faixa) => imc < faixa.ate);
  mostrarFaixa(Math.min(posicao, 3), true);
  mostrarPlanetas(peso);

  $("repouso").textContent = numero(repouso, 0);
  $("rotina").textContent = numero(repouso * atividade, 0);
  $("faixa-peso").textContent = `${numero(minimo)} a ${numero(maximo)}`;

  $("aviso-salvo").textContent = "";
  $("salvar").disabled = false;
  $("area-salvar").hidden = modoExemplo;
  $("resultados").hidden = false;
}

function mostrarDeficit({ sexo, idade, peso, altura, gordura }, repouso, rotina) {
  const faixas = faixasImc(idade);
  const faixa = acharFaixa(calcularImc(peso, altura), faixas);
  const gorduraMinima = gordura !== null && gordura < faixasGordura(sexo)[0].ate;
  const naoIndicado = faixa === faixas[0].nome || gorduraMinima;

  $("deficit-opcoes").hidden = naoIndicado;
  $("deficit-aviso").hidden = naoIndicado || faixa !== "peso adequado";
  if (naoIndicado) {
    $("deficit-resumo").textContent =
      "Seu resultado já está baixo, então perder peso não é indicado. Procure um médico ou nutricionista.";
    return;
  }

  const { minimo, maximo } = calcularDeficit(repouso, rotina);
  const menor = numero(rotina - maximo, 0);
  const maior = numero(rotina - minimo, 0);

  $("deficit-resumo").textContent =
    `Déficit é gastar mais do que come. Seu corpo gasta cerca de ${numero(rotina, 0)} kcal por dia. Para um déficit leve:`;
  $("deficit-comida").textContent =
    `coma de ${numero(minimo, 0)} a ${numero(maximo, 0)} kcal por dia, mantendo a rotina.`;
  $("deficit-exercicio").textContent =
    `coma ${numero(rotina, 0)} kcal e gaste de ${menor} a ${maior} kcal a mais por dia.`;
  $("deficit-aviso").textContent = "Pelo IMC, seu peso já é adequado e você não precisa emagrecer.";
}

function mostrarLeitura(imc, faixa, peso, comparacao) {
  $("imc").textContent = numero(imc);
  $("imc-texto").textContent = `Faixa: ${faixa}`;
  $("peso-na-fita").querySelector("strong").textContent = `${numero(peso)} kg`;
  $("peso-na-fita").querySelector("span").textContent = `(${comparacao})`;
  const area = $("fita-area");
  area.setAttribute("aria-valuenow", peso);
  area.setAttribute("aria-valuetext", `${numero(peso)} kg, ${comparacao}. IMC ${numero(imc)}, ${faixa}`);
}

function mostrarMudancas({ menos, mais }) {
  for (const [id, mudanca, texto] of [["menos", menos, "a menos"], ["mais", mais, "a mais"]]) {
    $(id).hidden = mudanca === null;
    if (mudanca === null) continue;
    $(id).querySelector("strong").textContent = `${numero(mudanca.kg)} kg ${texto}`;
    $(id).querySelector("span").textContent = `muda para ${mudanca.nome}`;
  }
  $("mudancas").hidden = false;
}

// CURIOSIDADES

let faixaDaPessoa = null;

function criarBotoesDeFaixa() {
  $("faixas-botoes").replaceChildren(...faixasDePeso.map((faixa, i) => {
    const botao = document.createElement("button");
    botao.type = "button";
    botao.textContent = faixa.nome;
    botao.addEventListener("click", () => mostrarFaixa(i));
    return botao;
  }));
}

function mostrarFaixa(escolhida, veioDaConta = false) {
  if (veioDaConta) faixaDaPessoa = escolhida;
  const faixa = faixasDePeso[escolhida];

  [...$("faixas-botoes").children].forEach((botao, i) => {
    botao.setAttribute("aria-pressed", i === escolhida);
  });
  $("sua-faixa").textContent = escolhida === faixaDaPessoa ? "Esta é a faixa do seu resultado." : "";
  $("faixa-resumo").textContent = faixa.resumo;
  $("faixa-lista").replaceChildren(...faixa.riscos.map(([titulo, texto]) => {
    const item = document.createElement("li");
    const nome = document.createElement("strong");
    nome.textContent = titulo;
    item.append(nome, texto);
    return item;
  }));
}

function mostrarPlanetas(peso = null) {
  const base = peso ?? 70;
  $("planetas-texto").textContent = peso === null
    ? "Uma pessoa de 70 kg veria estes números na balança:"
    : `Com ${numero(peso)} kg, você veria estes números na balança:`;
  for (const [lugar, gravidade] of Object.entries(gravidades)) {
    $(`peso-${lugar}`).textContent = `${numero(base * gravidade)} kg`;
  }
}

// FITA MÉTRICA
function desenharFita(idade, imcDaPessoa = null) {
  const x = (valor) => (valor - FITA_INICIO) * PASSO;
  const partes = [];

  for (let meio = FITA_INICIO * 2; meio <= FITA_FIM * 2; meio++) {
    const valor = meio / 2;
    const inteiro = meio % 2 === 0;
    partes.push(`<line x1="${x(valor)}" x2="${x(valor)}" y1="0" y2="${inteiro ? 30 : 17}"/>`);
    if (inteiro) partes.push(`<text x="${x(valor)}" y="60">${valor}</text>`);
  }

  // As faixas do IMC, com o nome no meio de cada uma
  let inicio = 12;
  for (const faixa of faixasImc(idade)) {
    const fim = Math.min(faixa.ate, 48);
    partes.push(`<text class="nome" x="${x((inicio + fim) / 2)}" y="94">${faixa.nome}</text>`);
    if (faixa.ate !== Infinity) {
      partes.push(`<line class="limite" x1="${x(fim)}" x2="${x(fim)}" y1="74" y2="112"/>`);
    }
    inicio = fim;
  }

  // Marca que fica no peso da pessoa enquanto a fita é arrastada
  if (imcDaPessoa !== null) {
    const meu = x(Math.min(imcDaPessoa, FITA_FIM));
    partes.push(`<line class="voce" x1="${meu}" x2="${meu}" y1="0" y2="112"/>`);
    partes.push(`<text class="voce-nome" x="${meu + 7}" y="77">você</text>`);
  }

  $("fita").setAttribute("width", x(FITA_FIM) + PASSO);
  $("fita").innerHTML = partes.join("");
}

function moverFita(imc) {
  const valor = Math.min(Math.max(imc, FITA_INICIO), FITA_FIM);
  $("fita").style.transform = `translateX(${-(valor - FITA_INICIO) * PASSO}px)`;
}

// ARRASTAR A FITA

function ligarFita(ligada) {
  const area = $("fita-area");
  area.classList.toggle("arrastavel", ligada);
  $("leitura-numero").hidden = !ligada;
  $("peso-na-fita").hidden = !ligada;
  $("fita-ajuda").hidden = !ligada;

  if (!ligada) {
    naFita = null;
    area.setAttribute("aria-hidden", "true");
    for (const nome of ["role", "tabindex", "aria-label", "aria-valuemin", "aria-valuemax", "aria-valuenow", "aria-valuetext"]) {
      area.removeAttribute(nome);
    }
    return;
  }

  const [minimo, maximo] = limitesDoArraste();
  area.removeAttribute("aria-hidden");
  area.setAttribute("role", "slider");
  area.setAttribute("tabindex", "0");
  area.setAttribute("aria-label", "Ver outros pesos na fita");
  area.setAttribute("aria-valuemin", minimo);
  area.setAttribute("aria-valuemax", maximo);
}

// Em kg. O peso da própria pessoa sempre cabe.
function limitesDoArraste() {
  const metros = naFita.altura / 100;
  const emKg = (imc) => Math.round(imc * metros * metros * 10) / 10;
  return [
    Math.min(emKg(ARRASTE_INICIO), naFita.peso),
    Math.max(emKg(ARRASTE_FIM), naFita.peso)
  ];
}

function mostrarMeuPeso() {
  const { peso, altura, idade, imc } = naFita;
  naFita.pesoVisto = peso;
  $("resultado").setAttribute("aria-live", "polite");
  mostrarLeitura(imc, acharFaixa(imc, faixasImc(idade)), peso, "seu peso agora");
  mostrarMudancas(mudancasDeFaixa(peso, altura, idade));
  moverFita(imc);
  $("fita-dica").hidden = false;
  $("voltar-peso").hidden = true;
}

function verPeso(kg) {
  const [minimo, maximo] = limitesDoArraste();
  const visto = Math.round(Math.min(Math.max(kg, minimo), maximo) * 10) / 10;
  const diferenca = Math.round((visto - naFita.peso) * 10) / 10;
  if (diferenca === 0) {
    mostrarMeuPeso();
    return;
  }

  const { altura, idade } = naFita;
  const faixas = faixasImc(idade);
  const imc = calcularImc(visto, altura);
  const faixa = acharFaixa(imc, faixas);
  // Perto do limite, 24,97 apareceria como 25,0, que já é a outra faixa
  const arredondado = Math.round(imc * 10) / 10;
  const imcMostrado = acharFaixa(arredondado, faixas) === faixa ? arredondado : Math.floor(imc * 10) / 10;

  naFita.pesoVisto = visto;
  // Sem isto o leitor de tela falaria tudo a cada movimento
  $("resultado").setAttribute("aria-live", "off");
  mostrarLeitura(imcMostrado, faixa, visto,
    `${numero(Math.abs(diferenca))} kg a ${diferenca < 0 ? "menos" : "mais"} que agora`);
  mostrarLimites(limitesDaFaixa(imc, altura, idade));
  moverFita(imc);
  $("fita-dica").hidden = true;
  $("voltar-peso").hidden = false;
}

function mostrarLimites([minimo, maximo]) {
  for (const [id, kg, texto] of [["menos", minimo, "menor peso desta faixa"], ["mais", maximo, "maior peso desta faixa"]]) {
    $(id).hidden = kg === null;
    if (kg === null) continue;
    $(id).querySelector("strong").textContent = `${numero(kg)} kg`;
    $(id).querySelector("span").textContent = texto;
  }
}

function prepararArraste() {
  const area = $("fita-area");
  let arraste = null;

  area.addEventListener("pointerdown", (evento) => {
    if (!naFita || arraste || evento.button !== 0) return;
    arraste = { id: evento.pointerId, x: evento.clientX, peso: naFita.pesoVisto, andou: false };
    area.setPointerCapture(evento.pointerId);
  });

  area.addEventListener("pointermove", (evento) => {
    if (!naFita || !arraste || evento.pointerId !== arraste.id) return;
    const distancia = evento.clientX - arraste.x;
    if (!arraste.andou && Math.abs(distancia) < 4) return;
    arraste.andou = true;
    area.classList.add("arrastando");
    const metros = naFita.altura / 100;
    verPeso(arraste.peso - distancia / PASSO * metros * metros);
  });

  const soltar = (evento) => {
    if (!arraste || evento.pointerId !== arraste.id) return;
    arraste = null;
    area.classList.remove("arrastando");
  };
  area.addEventListener("pointerup", soltar);
  area.addEventListener("pointercancel", soltar);

  area.addEventListener("keydown", (evento) => {
    if (!naFita) return;
    const [minimo, maximo] = limitesDoArraste();
    const atual = naFita.pesoVisto;
    const destino = {
      ArrowLeft: atual - 0.5, ArrowDown: atual - 0.5,
      ArrowRight: atual + 0.5, ArrowUp: atual + 0.5,
      PageDown: atual - 5, PageUp: atual + 5,
      Home: minimo, End: maximo, Escape: naFita.peso
    }[evento.key];
    if (destino === undefined) return;
    evento.preventDefault();
    verPeso(destino);
  });

  $("voltar-peso").addEventListener("click", () => {
    mostrarMeuPeso();
    area.focus({ preventScroll: true });
  });
}

// HISTÓRICO

function lerHistorico() {
  if (modoExemplo) return exemploHistorico;
  try {
    const salvo = JSON.parse(localStorage.getItem(CHAVE));
    return Array.isArray(salvo) ? salvo : [];
  } catch {
    return [];
  }
}

function gravarHistorico(lista) {
  try {
    localStorage.setItem(CHAVE, JSON.stringify(lista));
    return true;
  } catch {
    return false;
  }
}

function salvarMedicao() {
  const data = $("data").value;
  if (!data || data > hoje()) {
    $("aviso-salvo").textContent = "Escolha uma data até hoje.";
    return;
  }

  const antes = lerHistorico();
  const lista = antes.filter((item) => item.data !== data);
  const trocou = lista.length < antes.length;
  lista.push({ data, ...ultimo });
  lista.sort((a, b) => a.data.localeCompare(b.data));

  if (!gravarHistorico(lista)) {
    $("aviso-salvo").textContent = "O navegador não deixou salvar. Veja se está em janela anônima.";
    return;
  }
  $("aviso-salvo").textContent = trocou
    ? "Medição dessa data atualizada."
    : "Medição salva.";
  mostrarHistorico();
}

function mostrarHistorico() {
  const lista = lerHistorico();
  const vazio = lista.length === 0;

  $("vazio").hidden = !vazio;
  $("area-tabela").hidden = vazio;
  $("nota-exemplo").hidden = !modoExemplo;
  $("acoes").hidden = modoExemplo;

  $("tabela").replaceChildren(...[...lista].reverse().map(criarLinha));
  desenharGrafico();
}

function criarLinha(item) {
  const linha = document.createElement("tr");
  const textos = [
    dataCurta(item.data),
    `${numero(item.peso)} kg`,
    numero(item.imc),
    item.gordura === null ? "sem medida" : `${numero(item.gordura)}%`
  ];
  for (const texto of textos) {
    linha.insertCell().textContent = texto;
  }

  const ultima = linha.insertCell();
  if (!modoExemplo) {
    const botao = document.createElement("button");
    botao.type = "button";
    botao.textContent = "Apagar";
    botao.setAttribute("aria-label", `Apagar medição de ${dataCurta(item.data)}`);
    botao.addEventListener("click", () => {
      gravarHistorico(lerHistorico().filter((outro) => outro.data !== item.data));
      mostrarHistorico();
    });
    ultima.append(botao);
  }
  return linha;
}

// GRÁFICO

function desenharGrafico() {
  const svg = $("grafico");
  const pontos = lerHistorico().filter((item) => item[dado] !== null);
  svg.toggleAttribute("hidden", pontos.length === 0);
  if (pontos.length === 0) return;

  const largura = svg.clientWidth;
  const altura = svg.clientHeight;
  const borda = { cima: 36, baixo: 34, esquerda: 46, direita: 34 };
  const unidade = { peso: " kg", imc: "", gordura: "%" }[dado];

  const valores = pontos.map((p) => p[dado]);
  const minimo = Math.floor(Math.min(...valores) - 1);
  const maximo = Math.ceil(Math.max(...valores) + 1);
  const tempos = pontos.map((p) => new Date(`${p.data}T12:00`).getTime());
  const inicio = tempos[0];
  const duracao = tempos[tempos.length - 1] - inicio;

  const areaX = largura - borda.esquerda - borda.direita;
  const areaY = altura - borda.cima - borda.baixo;
  const x = (tempo) => borda.esquerda + (duracao ? (tempo - inicio) / duracao : 0.5) * areaX;
  const y = (valor) => borda.cima + (maximo - valor) / (maximo - minimo) * areaY;

  const partes = [];

  for (let i = 0; i <= 3; i++) {
    const valor = minimo + (maximo - minimo) * i / 3;
    partes.push(`<line class="grade" x1="${borda.esquerda}" x2="${largura}" y1="${y(valor)}" y2="${y(valor)}"/>`);
    partes.push(`<text x="0" y="${y(valor) + 5}">${numero(valor)}</text>`);
  }

  const caminho = pontos.map((p, i) => `${x(tempos[i])},${y(p[dado])}`).join(" ");
  partes.push(`<polyline class="linha" points="${caminho}"/>`);
  pontos.forEach((p, i) => {
    partes.push(`<circle cx="${x(tempos[i])}" cy="${y(p[dado])}" r="6"/>`);
  });

  // Só o primeiro e o último ponto levam texto, para não embolar
  const pontas = pontos.length > 1 ? [0, pontos.length - 1] : [0];
  for (const i of pontas) {
    const lado = pontos.length === 1 ? "middle" : i === 0 ? "start" : "end";
    const px = x(tempos[i]) + (lado === "end" ? 10 : lado === "start" ? -6 : 0);
    const vizinho = pontos[i === 0 ? 1 : i - 1];
    const embaixo = vizinho && vizinho[dado] > pontos[i][dado]; // foge da linha
    const py = y(pontos[i][dado]) + (embaixo ? 27 : -15);
    partes.push(`<text class="valor" text-anchor="${lado}" x="${px}" y="${py}">${numero(pontos[i][dado])}${unidade}</text>`);
    partes.push(`<text text-anchor="${lado}" x="${px}" y="${altura - 6}">${dataCurta(pontos[i].data)}</text>`);
  }

  svg.innerHTML = partes.join("");
  const nome = { peso: "Peso", imc: "IMC", gordura: "Gordura" }[dado];
  const fim = pontos[pontos.length - 1];
  svg.setAttribute("aria-label",
    `${nome}: ${numero(pontos[0][dado])}${unidade} em ${dataCurta(pontos[0].data)}, ` +
    `${numero(fim[dado])}${unidade} em ${dataCurta(fim.data)}`);
}

function baixarPlanilha() {
  const linhas = ["Data;Peso (kg);IMC;Gordura (%)"];
  for (const item of lerHistorico()) {
    const gordura = item.gordura === null ? "" : numero(item.gordura);
    linhas.push(`${dataCurta(item.data)};${numero(item.peso)};${numero(item.imc)};${gordura}`);
  }
  // O \uFEFF faz o Excel abrir os acentos certos
  const arquivo = new Blob(["\uFEFF" + linhas.join("\r\n")], { type: "text/csv" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(arquivo);
  link.download = "na-medida.csv";
  link.click();
  URL.revokeObjectURL(link.href);
}

// EXEMPLO

function entrarNoExemplo() {
  modoExemplo = true;
  formulario.elements.sexo.value = "M";
  trocarSexo();
  for (const [id, valor] of Object.entries(exemploFormulario)) {
    $(id).value = valor;
  }
  calcular();
  mostrarHistorico();
}

function sairDoExemplo() {
  modoExemplo = false;
  ultimo = null;
  formulario.reset();
  limparErro();
  trocarSexo();
  $("resultados").hidden = true;
  ligarFita(false);
  $("mudancas").hidden = true;
  faixaDaPessoa = null;
  mostrarFaixa(0);
  mostrarPlanetas();
  $("imc-texto").textContent = "Preencha os dados e a fita mostra onde você está.";
  desenharFita(30);
  moverFita(22);
  mostrarHistorico();
}

function calcular() {
  const pessoa = lerFormulario();
  if (!pessoa) return;
  mostrarResultado(pessoa);
  $("resultado").scrollIntoView({ block: "start" });
}

// EVENTOS

formulario.addEventListener("submit", (evento) => {
  evento.preventDefault();
  if (modoExemplo) {
    modoExemplo = false;
    mostrarHistorico();
  }
  calcular();
});

// Se mudar algum dado depois de calcular, precisa calcular de novo para salvar
formulario.addEventListener("input", () => {
  $("salvar").disabled = true;
  $("aviso-salvo").textContent = "Os dados mudaram. Calcule de novo para salvar.";
});

formulario.elements.sexo.forEach((opcao) => opcao.addEventListener("change", trocarSexo));
$("ver-exemplo").addEventListener("click", entrarNoExemplo);
$("sair-exemplo").addEventListener("click", sairDoExemplo);
$("salvar").addEventListener("click", salvarMedicao);
$("baixar").addEventListener("click", baixarPlanilha);

$("limpar").addEventListener("click", () => {
  if (confirm("Apagar todas as medições salvas? Não dá para desfazer.")) {
    gravarHistorico([]);
    mostrarHistorico();
  }
});

document.querySelectorAll(".abas button").forEach((botao) => {
  botao.addEventListener("click", () => {
    dado = botao.dataset.dado;
    document.querySelectorAll(".abas button").forEach((outro) => {
      outro.setAttribute("aria-pressed", outro === botao);
    });
    desenharGrafico();
  });
});

window.addEventListener("resize", desenharGrafico);

// INÍCIO

$("data").value = hoje();
$("data").max = hoje();
trocarSexo();
desenharFita(30);
moverFita(22);
prepararArraste();
mostrarHistorico();
criarBotoesDeFaixa();
mostrarFaixa(0);
mostrarPlanetas();
