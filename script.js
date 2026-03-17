let vendas = [];
let saboresLista = ["Leite Ninho", "Pistache", "Tradicional", "Nutella", "Brigadeiro", "Amarula", "Rum"];

try {
    const vendasLS = localStorage.getItem("vendas");
    if (vendasLS) vendas = JSON.parse(vendasLS);
} catch(e) {
    console.warn("Erro ao carregar vendas do localStorage, reiniciando...");
    vendas = [];
}

try {
    const saboresLS = localStorage.getItem("sabores");
    if (saboresLS) saboresLista = JSON.parse(saboresLS);
} catch(e) {
    console.warn("Erro ao carregar sabores do localStorage, usando padrão...");
    saboresLista = ["Leite Ninho", "Pistache", "Tradicional", "Nutella", "Brigadeiro", "Amarula", "Rum"];
}

let grafico;
let charts = {}

function calcularPreco(qtd) {
    let pares = Math.floor(qtd / 2);
    let resto = qtd % 2;
    return (pares * 7) + (resto * 4);
}

document.getElementById("quantidade").addEventListener("input", atualizarTotal);
document.getElementById("desconto").addEventListener("input", atualizarTotal);

function atualizarTotal() {
    let qtd = parseInt(quantidade.value) || 0;
    let desconto = parseFloat(document.getElementById("desconto").value) || 0;

    let totalCalc = calcularPreco(qtd) - desconto;

    if (totalCalc < 0) totalCalc = 0;

    total.innerText = totalCalc.toFixed(2);

    gerarSabores(qtd);
}

function gerarSabores(qtd) {
    sabores.innerHTML = "";
    for (let i = 1; i <= qtd; i++) {
        let select = `<select class="sabor">
        ${saboresLista.map(s => `<option value="${s}">${s}</option>`).join("")}
        </select>`;
        sabores.innerHTML += select;
    }
}

function registrar() {
    let clienteInput = document.getElementById("cliente").value;
    let cliente = normalizarNome(clienteInput);
    let data = document.getElementById("data").value || new Date().toISOString().split("T")[0];
    let qtd = parseInt(document.getElementById("quantidade").value);
    let status = document.getElementById("status").value;

    if (!cliente || !qtd) return alert("Preencha cliente e quantidade.");

    let desconto = parseFloat(document.getElementById("desconto").value) || 0;
    let totalValor = calcularPreco(qtd) - desconto;

    if (totalValor < 0) totalValor = 0;
    let saboresEscolhidos = [...document.querySelectorAll(".sabor")].map(s => s.value);

    vendas.push({ cliente, data, qtd, total: totalValor, status, sabores: saboresEscolhidos, desconto });
    localStorage.setItem("vendas", JSON.stringify(vendas));

    limpar();
    atualizar();
}

function limpar() {
    cliente.value = "";
    data.value = "";
    quantidade.value = "";
    sabores.innerHTML = "";
    total.innerText = "0,00";
    desconto.value = "";
}

function atualizar() {
    Object.values(charts).forEach(c => c.destroy());
    charts = {};

    let listaDiv = document.getElementById("lista");
    listaDiv.innerHTML = "";
    let fat = 0, pago = 0, pend = 0, totalT = 0, descontosTotal = 0;
    let saboresCount = {}, porDia = {}, clientes = {}, porTrufasDia = {}, descontosDia = {};

    vendas.forEach((v, i) => {

        // trufas por dia
        porTrufasDia[v.data] = (porTrufasDia[v.data] || 0) + v.qtd;

        // descontos por dia
        descontosDia[v.data] = (descontosDia[v.data] || 0) + (v.desconto || 0);

        fat += v.total;
        descontosTotal += v.desconto || 0;
        totalT += v.qtd;
        if (v.status === "Pago") pago += v.total;
        else pend += v.total;

        v.sabores.forEach(s => saboresCount[s] = (saboresCount[s] || 0) + 1);
        porDia[v.data] = (porDia[v.data] || 0) + v.total;

        if (!clientes[v.cliente]) clientes[v.cliente] = { total: 0, pago: 0, pend: 0, qtd: 0, sabores: {} };
        clientes[v.cliente].total += v.total;
        clientes[v.cliente].qtd += v.qtd;
        if (v.status === "Pago") clientes[v.cliente].pago += v.total;
        else clientes[v.cliente].pend += v.total;
        v.sabores.forEach(s => clientes[v.cliente].sabores[s] = (clientes[v.cliente].sabores[s] || 0) + 1);

        listaDiv.innerHTML += `
        <div class="venda">
        <strong>${formatarNome(v.cliente)}</strong> ${v.data}<br>
        ${v.qtd} Trufas - R$ ${v.total.toFixed(2)} - ${v.status}
${v.desconto ? `<br>Desconto: R$ ${v.desconto.toFixed(2)}` : ""}
        Sabores: ${v.sabores.join(", ")}
        <br>
        <div class="botoes">
            <button class="botao" onclick="editar(${i})">Editar</button>
            <button class="botao" onclick="excluir(${i})">Excluir</button>
            <button class="botao" onclick="toggleStatus(${i})">Mudar Status</button>
        </div>
        </div>`;
    });

    fatTotal.innerText = "R$ " + fat.toFixed(2);
    totalPago.innerText = "R$ " + pago.toFixed(2);
    totalPendente.innerText = "R$ " + pend.toFixed(2);
    totalTrufas.innerText = totalT;
    document.getElementById("totalDescontos").innerText = "R$ " + descontosTotal.toFixed(2);

    ranking.innerHTML = "";
    Object.entries(saboresCount).sort((a, b) => b[1] - a[1])
        .forEach(([s, q]) => ranking.innerHTML += `<li>${s} - ${q}</li>`);

    analiseCliente.innerHTML = "";
    Object.entries(clientes).forEach(([nome, dados]) => {
        let favorito = Object.entries(dados.sabores).sort((a, b) => b[1] - a[1])[0]?.[0] || "-";
        analiseCliente.innerHTML += `
        <br><p><p style="font-size: 20px; text-transform: uppercase"><strong>${formatarNome(nome)}</strong></p><br>
        Total: R$ ${dados.total.toFixed(2)}<br>
        Pago: R$ ${dados.pago.toFixed(2)}<br>
        Devendo: R$ ${dados.pend.toFixed(2)}<br>
        Trufas: ${dados.qtd}<br>
        Favorito: ${favorito}</p><br><hr>`;
    });

    if (grafico) grafico.destroy();
    grafico = new Chart(document.getElementById("grafico"), {
        type: "bar",
        data: {
            labels: Object.keys(porDia),
            datasets: [{ label: "Faturamento por dia", data: Object.values(porDia) }]
        }
    });

    // FATURAMENTO
    charts.fat = new
        Chart(graficoFaturamento, {
            type: "line",
            data: {
                labels: Object.keys(porDia),
                datasets: [{
                    label: "R$",
                    data: Object.values(porDia)
                }]
            }
        });

    // PAGO vs PENDENTE
    charts.status = new Chart(graficoStatus, {
        type: "doughnut",
        data: {
            labels: ["Pago", "Pendente"],
            datasets: [{
                data: [pago, pend]
            }]
        }
    });

    // SABORES
    function gerarCores(qtd) {
        const cores = [];

        for (let i = 0; i < qtd; i++) {
            const hue = Math.floor((360 / qtd) * i);
            cores.push(`hsl(${hue}, 70%, 55%)`);
        }

        return cores;
    }

    const labelsSabores = Object.keys(saboresCount);
    const coresSabores = gerarCores(labelsSabores.length);

    charts.sabores = new Chart(document.getElementById("graficoSabores"), {
        type: "bar",
        data: {
            labels: labelsSabores,
            datasets: [{
                data: Object.values(saboresCount),
                backgroundColor: coresSabores,
                borderRadius: 8
            }]
        }
    });

    // TRUFAS POR DIA
    charts.trufas = new Chart(graficoTrufas, {
        type: "bar",
        data: {
            labels: Object.keys(porTrufasDia),
            datasets: [{
                data: Object.values(porTrufasDia)
            }]
        }
    });

    // DESCONTOS
    charts.desc = new Chart(graficoDescontos, {
        type: "line",
        data: {
            labels: Object.keys(descontosDia),
            datasets: [{
                data: Object.values(descontosDia)
            }]
        }
    });

    let select = document.getElementById("clienteGrafico");

    if (select) {
        select.innerHTML = "";

        Object.keys(clientes).forEach(c => {
            select.innerHTML += `<option value="${c}">${c}</option>`;
        });
    }

    atualizarFiltroClientes(clientes);

    console.log("dados", porDia, saboresCount)
}

function renderizarLista(lista) {
    let listaDiv = document.getElementById("lista");
    listaDiv.innerHTML = "";

    lista.forEach((v) => {

        let indexReal = vendas.findIndex(orig =>
            orig.cliente === v.cliente &&
            orig.data === v.data &&
            orig.total === v.total
        );

        listaDiv.innerHTML += `
        <div class="venda">
        <strong>${formatarNome(v.cliente)}</strong> ${v.data}<br>
        ${v.qtd} Trufas - R$ ${v.total.toFixed(2)} - ${v.status}
        ${v.desconto ? `<br>Desconto: R$ ${v.desconto.toFixed(2)}` : ""}
        Sabores: ${v.sabores.join(", ")}
        <br>
        <div class="botoes">
            <button class="botao" onclick="editar(${indexReal})">Editar</button>
            <button class="botao" onclick="excluir(${indexReal})">Excluir</button>
            <button class="botao" onclick="toggleStatus(${indexReal})">Mudar Status</button>
        </div>
        </div>`;
    });
}

function graficoClienteUpdate() {

    let cliente = document.getElementById("clienteGrafico").value;

    let dados = vendas.filter(v => v.cliente === cliente);

    let sabores = {};

    dados.forEach(v => {
        v.sabores.forEach(s => {
            sabores[s] = (sabores[s] || 0) + 1;
        });
    });

    if (charts.cliente) charts.cliente.destroy();

    charts.cliente = new Chart(graficoCliente, {
        type: "pie",
        data: {
            labels: Object.keys(sabores),
            datasets: [{
                data: Object.values(sabores)
            }]
        }
    });
}

function atualizarFiltroClientes(clientes) {
    let select = document.getElementById("filtroCliente");
    select.innerHTML = '<option value="Todos">Todos Clientes</option>';
    Object.keys(clientes).forEach(c => {
        select.innerHTML += `<option value="${c}">${c}</option>`;
    });
}

function aplicarFiltros() {
    let status = document.getElementById("filtroStatus").value;
    let cliente = document.getElementById("filtroCliente").value;

    let filtradas = vendas.filter(v => {
        let statusOk = (status === "Todos") || (v.status === status);
        let clienteOk = (cliente === "Todos") || (v.cliente === cliente);
        return statusOk && clienteOk;
    });

    renderizarLista(filtradas);
}

function editar(i) {
    let v = vendas[i];
    cliente.value = v.cliente;
    data.value = v.data;
    quantidade.value = v.qtd;
    status.value = v.status;
    total.innerText = v.total.toFixed(2);
    gerarSabores(v.qtd);
    setTimeout(() => {
        document.querySelectorAll(".sabor").forEach((s, index) => s.value = v.sabores[index]);
    }, 50);
    excluir(i);
}

function excluir(i) {
    vendas.splice(i, 1);
    localStorage.setItem("vendas", JSON.stringify(vendas));
    atualizar();
}

function mostrar(id) {
    document.querySelectorAll(".secao").forEach(s => s.classList.remove("ativa"));
    document.getElementById(id).classList.add("ativa");
}

function adicionarSabor() {
    let novo = document.getElementById("novoSabor").value.trim();

    if (!novo) return alert("Digite um sabor válido.");

    if (saboresLista.includes(novo)) return alert("Sabor já existe.");

    saboresLista.push(novo);
    localStorage.setItem("sabores", JSON.stringify(saboresLista));

    document.getElementById("novoSabor").value = "";

    // Atualiza selects na hora
    let qtd = parseInt(quantidade.value) || 0;
    gerarSabores(qtd);
}

function toggleStatus(i) {
    if (vendas[i].status === "Pago") {
        vendas[i].status = "Pendente";
    } else {
        vendas[i].status = "Pago";
    }

    localStorage.setItem("vendas", JSON.stringify(vendas));
    atualizar();
}

function abrirSabores() {
    document.getElementById("modalSabores").style.display = "flex";
    renderizarSabores();
}

function fecharSabores() {
    document.getElementById("modalSabores").style.display = "none";
}

function renderizarSabores() {
    let div = document.getElementById("listaSabores");
    div.innerHTML = "";

    saboresLista.forEach((s, i) => {
        div.innerHTML += `
        <div class="sabor-item">
            <span>${s}</span>
            <button class="botao" onclick="removerSabor(${i})">X</button>
        </div>`;
    });
}

function removerSabor(i) {
    saboresLista.splice(i, 1);
    localStorage.setItem("sabores", JSON.stringify(saboresLista));
    renderizarSabores();

    let qtd = parseInt(quantidade.value) || 0;
    gerarSabores(qtd);
}

function normalizarNome(nome) {
    return nome
        .trim() // remove espaços antes/depois
        .toLowerCase() // tudo minúsculo
        .replace(/\s+/g, " "); // remove espaços duplicados
}

function formatarNome(nome) {
    return nome.replace(/\b\w/g, l => l.toUpperCase());
}

atualizar();