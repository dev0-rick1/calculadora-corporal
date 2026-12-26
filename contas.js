// Só as fórmulas ficam aqui. Peso em kg e medidas em cm.

function calcularImc(peso, altura) {
  const metros = altura / 100;
  // Sem arredondar, 40 pode virar 39,9999999 e cair na faixa errada
  return Number((peso / (metros * metros)).toFixed(6));
}

// Cada faixa vale até o limite "ate", sem incluir ele
function faixasImc(idade) {
  if (idade >= 60) {
    return [
      { ate: 22, nome: "baixo peso" },
      { ate: 27, nome: "peso adequado" },
      { ate: Infinity, nome: "sobrepeso" }
    ];
  }
  return [
    { ate: 18.5, nome: "abaixo do peso" },
    { ate: 25, nome: "peso adequado" },
    { ate: 30, nome: "sobrepeso" },
    { ate: 35, nome: "obesidade grau 1" },
    { ate: 40, nome: "obesidade grau 2" },
    { ate: Infinity, nome: "obesidade grau 3" }
  ];
}

// Faixas do American Council on Exercise
function faixasGordura(sexo) {
  const limites = sexo === "M" ? [6, 14, 18, 25] : [14, 21, 25, 32];
  return [
    { ate: limites[0], nome: "Muito baixa" },
    { ate: limites[1], nome: "Baixa" },
    { ate: limites[2], nome: "Boa" },
    { ate: limites[3], nome: "Adequada" },
    { ate: Infinity, nome: "Alta" }
  ];
}

// Massa magra dividida pela altura ao quadrado, que é o "IMC" só da massa magra
function faixasMagra(sexo) {
  const limites = sexo === "M" ? [16.7, 19.8] : [14.6, 16.8];
  return [
    { ate: limites[0], nome: "Pouca" },
    { ate: limites[1], nome: "Adequada" },
    { ate: Infinity, nome: "Boa" }
  ];
}
function acharFaixa(valor, faixas) {
  return faixas.find((faixa) => valor < faixa.ate).nome;
}

// Método da Marinha dos EUA. Devolve null se as medidas não fecham a conta.
function calcularGordura(sexo, altura, pescoco, cintura, quadril) {
  const medida = sexo === "M" ? cintura - pescoco : cintura + quadril - pescoco;
  if (medida <= 0) return null;

  let densidade;
  if (sexo === "M") {
    densidade = 1.0324 - 0.19077 * Math.log10(medida) + 0.15456 * Math.log10(altura);
  } else {
    densidade = 1.29579 - 0.35004 * Math.log10(medida) + 0.221 * Math.log10(altura);
  }

  const gordura = 495 / densidade - 450;
  return gordura >= 2 && gordura <= 70 ? gordura : null;
}

// Mifflin-St Jeor
function calcularRepouso(sexo, peso, altura, idade) {
  const base = 10 * peso + 6.25 * altura - 5 * idade;
  return sexo === "M" ? base + 5 : base - 161;
}

// Menor e maior peso da faixa em que o IMC está.
// Devolve null no lado que não tem limite (a primeira e a última faixa).
function limitesDaFaixa(imc, altura, idade) {
  const faixas = faixasImc(idade);
  const atual = faixas.findIndex((faixa) => imc < faixa.ate);
  const metros = altura / 100;
  const primeiroPeso = (limite) => Math.ceil(limite * metros * metros * 10 - 0.000001);
  // O mínimo entra na faixa e o máximo já é a próxima, por isso o - 1
  return [
    atual === 0 ? null : primeiroPeso(faixas[atual - 1].ate) / 10,
    atual === faixas.length - 1 ? null : (primeiroPeso(faixas[atual].ate) - 1) / 10
  ];
}

function pesoAdequado(altura, idade) {
  return limitesDaFaixa(faixasImc(idade)[0].ate, altura, idade);
}

// Quantos kg faltam para mudar de faixa no IMC, para baixo e para cima.
// Arredonda para cima, para o valor mostrado sempre bastar.
function mudancasDeFaixa(peso, altura, idade) {
  const faixas = faixasImc(idade);
  const imc = calcularImc(peso, altura);
  const atual = faixas.findIndex((faixa) => imc < faixa.ate);
  const metros = altura / 100;
  const pesoNoLimite = (limite) => limite * metros * metros;

  let menos = null;
  let mais = null;
  if (atual > 0) {
    const sobra = peso - pesoNoLimite(faixas[atual - 1].ate);
    menos = { kg: (Math.floor(sobra * 10 + 0.000001) + 1) / 10, nome: faixas[atual - 1].nome };
  }
  if (atual < faixas.length - 1) {
    const falta = pesoNoLimite(faixas[atual].ate) - peso;
    mais = { kg: Math.ceil(falta * 10 - 0.000001) / 10, nome: faixas[atual + 1].nome };
  }
  return { menos, mais };
}

// Déficit leve: comer de 10% a 20% menos do que gasta, sem passar para baixo do gasto em repouso
function calcularDeficit(repouso, rotina) {
  return {
    minimo: Math.max(rotina * 0.8, repouso),
    maximo: rotina * 0.9
  };
}
