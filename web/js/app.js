const STORAGE_KEY = "bem-lembrado.v1";
const emptyState = { pacientes: [], cuidadores: [], medicamentos: [], registros: [] };
let state = loadState();
let activeForm = "";
let toastTimer;

const labels = {
  inicio: "Visão geral",
  pacientes: "Pacientes",
  cuidadores: "Cuidadores",
  medicamentos: "Medicamentos",
  registros: "Registros de doses"
};

function loadState() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) return structuredClone(emptyState);
    const parsed = JSON.parse(saved);
    return {
      pacientes: Array.isArray(parsed.pacientes) ? parsed.pacientes : [],
      cuidadores: Array.isArray(parsed.cuidadores) ? parsed.cuidadores : [],
      medicamentos: Array.isArray(parsed.medicamentos) ? parsed.medicamentos : [],
      registros: Array.isArray(parsed.registros) ? parsed.registros : []
    };
  } catch (error) {
    console.error("Não foi possível carregar os cadastros salvos.", error);
    window.addEventListener("DOMContentLoaded", () => showToast("Não foi possível carregar os dados salvos neste navegador."));
    return structuredClone(emptyState);
  }
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch (error) {
    console.error("Não foi possível salvar os cadastros.", error);
    showToast("Não foi possível salvar. Verifique o espaço disponível no navegador.");
    return false;
  }
}

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, character => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[character]);
}

function setToday() {
  const now = new Date();
  document.getElementById("today-label").textContent = new Intl.DateTimeFormat("pt-BR", {
    weekday: "short", day: "numeric", month: "short", year: "numeric"
  }).format(now);
}

function showToast(message) {
  const toast = document.getElementById("toast");
  if (!toast) return;
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 3200);
}

function switchView(name) {
  document.querySelectorAll(".view").forEach(view => view.classList.toggle("active", view.id === `view-${name}`));
  document.querySelectorAll(".nav-link").forEach(link => link.classList.toggle("active", link.dataset.view === name));
  document.getElementById("breadcrumb-current").textContent = labels[name] || labels.inicio;
  document.getElementById("sidebar").classList.remove("open");
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function emptyMarkup(title, detail, icon = "♡") {
  return `<div class="empty-state"><div class="empty-state-icon">${icon}</div><strong>${title}</strong><span>${detail}</span></div>`;
}

function statusClass(status) {
  if (status === "Realizada") return "status-realizada";
  if (status === "Pendente") return "status-pendente";
  return "status-nao-realizada";
}

function displayDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return escapeHTML(value);
  return new Intl.DateTimeFormat("pt-BR").format(date);
}

function displayDateTime(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(date);
}

function renderDashboard() {
  document.getElementById("stat-pacientes").textContent = state.pacientes.length;
  document.getElementById("stat-cuidadores").textContent = state.cuidadores.length;
  document.getElementById("stat-medicamentos").textContent = state.medicamentos.length;
  document.getElementById("stat-realizadas").textContent = state.registros.filter(record => record.status === "Realizada").length;

  const schedule = state.medicamentos.flatMap(med => (med.horarios || []).map(time => ({ med, time })))
    .sort((a, b) => a.time.localeCompare(b.time));
  document.getElementById("schedule-list").innerHTML = schedule.length
    ? schedule.slice(0, 6).map(({ med, time }) => `
      <div class="schedule-item">
        <span class="schedule-time">${escapeHTML(time)}</span><span class="med-dot">▤</span>
        <span class="schedule-name">${escapeHTML(med.nome)}<small class="schedule-dose">${escapeHTML(med.dose)}</small></span>
        <span class="schedule-stock ${Number(med.estoque) <= 5 ? "low" : ""}">${Number(med.estoque)} un.</span>
      </div>`).join("")
    : emptyMarkup("Nenhum horário cadastrado", "Cadastre um medicamento para ver a rotina de doses.", "◷");

  const lowStock = state.medicamentos.filter(med => Number(med.estoque) <= 5);
  document.getElementById("low-stock-count").textContent = lowStock.length;
  document.getElementById("low-stock-list").innerHTML = lowStock.length
    ? lowStock.slice(0, 4).map(med => `
      <div class="stock-item"><span class="stock-bottle">▤</span>
        <span class="stock-item-info"><strong>${escapeHTML(med.nome)}</strong><small>${escapeHTML(med.dose)} · Estoque baixo</small></span>
        <span class="stock-quantity">${Number(med.estoque)} un.</span>
      </div>`).join("")
    : emptyMarkup("Tudo em ordem", "Medicamentos com 5 unidades ou menos aparecem aqui.", "✓");

  const recent = [...state.registros].sort((a, b) => new Date(b.data_hora) - new Date(a.data_hora)).slice(0, 4);
  document.getElementById("recent-list").innerHTML = recent.length
    ? recent.map(recordMarkup).join("")
    : emptyMarkup("Ainda não há registros", "Quando uma dose for registrada, ela aparecerá aqui.", "◷");
}

function personCard(person, type) {
  const isPatient = type === "pacientes";
  const title = isPatient ? "Paciente" : "Cuidador";
  const secondLabel = isPatient ? "Contato de emergência" : "Especialidade";
  const secondValue = isPatient ? person.contato_de_emergencia : person.especialidade;
  const linkedCaregiver = isPatient
    ? state.cuidadores.find(caregiver => caregiver.id === person.cuidador_id)
    : null;
  const linkedPatients = isPatient
    ? []
    : state.pacientes.filter(patient => patient.cuidador_id === person.id).map(patient => patient.nome);
  return `<article class="entity-card">
    <div class="entity-card-top"><span class="entity-avatar">${isPatient ? "♡" : "♧"}</span><div><h3>${escapeHTML(person.nome)}</h3><p>${title}</p></div></div>
    <div class="entity-details">
      <div class="detail-line"><span>Idade</span><strong>${escapeHTML(person.idade)} anos</strong></div>
      <div class="detail-line"><span>Telefone</span><strong>${escapeHTML(person.telefone)}</strong></div>
      <div class="detail-line"><span>${secondLabel}</span><strong>${escapeHTML(secondValue)}</strong></div>
      <div class="detail-line"><span>${isPatient ? "Cuidador responsável" : "Pacientes vinculados"}</span><strong>${escapeHTML(isPatient ? linkedCaregiver?.nome || "Não associado" : linkedPatients.join(", ") || "Nenhum")}</strong></div>
    </div>
  </article>`;
}

function medicationCard(med) {
  const stock = Number(med.estoque) || 0;
  const meterWidth = Math.min(100, stock * 5);
  const schedule = (med.horarios || []).join(", ") || "Sem horários";
  return `<article class="entity-card med-card">
    <div class="entity-card-top"><span class="entity-avatar">▤</span><div><h3>${escapeHTML(med.nome)}</h3><p>${escapeHTML(med.dose)}</p></div></div>
    <div class="entity-details">
      <div class="detail-line"><span>Horários</span><strong>${escapeHTML(schedule)}</strong></div>
      <div class="detail-line"><span>Período</span><strong>${displayDate(med.data_inicio)}${med.data_fim ? ` – ${displayDate(med.data_fim)}` : " – contínuo"}</strong></div>
      <div class="stock-meter"><span class="${stock <= 5 ? "low" : ""}" style="width:${meterWidth}%"></span></div>
      <div class="stock-meta"><span>Estoque${stock <= 5 ? " · baixo" : ""}</span><strong>${stock} unidades</strong></div>
    </div>
  </article>`;
}

function recordMarkup(record) {
  return `<div class="record-row">
    <div class="record-med">${escapeHTML(record.medicamento_nome)}<small>${escapeHTML(record.dose || "")}</small></div>
    <div class="record-caregiver">${escapeHTML(record.cuidador_nome)}<small>Cuidador</small></div>
    <div class="record-date">${displayDateTime(record.data_hora)}</div>
    <span class="status ${statusClass(record.status)}">${escapeHTML(record.status)}</span>
  </div>${record.observacao ? `<div class="record-observation">Observação: ${escapeHTML(record.observacao)}</div>` : ""}`;
}

function renderList(type) {
  const query = document.getElementById(`search-${type}`).value.trim().toLocaleLowerCase("pt-BR");
  const collection = state[type];
  const items = collection.filter(item => {
    if (type === "registros") return `${item.medicamento_nome} ${item.cuidador_nome} ${item.status} ${item.observacao || ""}`.toLocaleLowerCase("pt-BR").includes(query);
    const fields = type === "medicamentos"
      ? [item.nome, item.dose, ...(item.horarios || [])]
      : [item.nome, item.telefone, item.contato_de_emergencia || item.especialidade];
    return fields.join(" ").toLocaleLowerCase("pt-BR").includes(query);
  });
  document.getElementById(`count-${type}`).textContent = `${items.length} ${items.length === 1 ? "item" : "itens"}`;
  const target = document.getElementById(`list-${type}`);
  if (!items.length) {
    target.innerHTML = collection.length
      ? emptyMarkup("Nenhum resultado encontrado", "Tente buscar por outro termo.", "⌕")
      : emptyMarkup(`Nenhum ${type === "pacientes" ? "paciente" : type === "cuidadores" ? "cuidador" : type === "medicamentos" ? "medicamento" : "registro"} cadastrado`, "Use o botão acima para adicionar o primeiro.", "＋");
    return;
  }
  if (type === "registros") {
    target.innerHTML = [...items].sort((a, b) => new Date(b.data_hora) - new Date(a.data_hora)).map(recordMarkup).join("");
  } else if (type === "medicamentos") {
    target.innerHTML = items.map(medicationCard).join("");
  } else {
    target.innerHTML = items.map(item => personCard(item, type)).join("");
  }
}

function renderAll() {
  renderDashboard();
  ["pacientes", "cuidadores", "medicamentos", "registros"].forEach(renderList);
}

function field(name, label, options = {}) {
  const { type = "text", required = true, placeholder = "", min, max, step, full = false, hint = "", choices = [] } = options;
  const id = `field-${name}`;
  let control;
  if (type === "select") {
    control = `<select id="${id}" name="${name}" ${required ? "required" : ""}><option value="">Selecione...</option>${choices.map(choice => `<option value="${escapeHTML(choice.value)}">${escapeHTML(choice.label)}</option>`).join("")}</select>`;
  } else if (type === "textarea") {
    control = `<textarea id="${id}" name="${name}" placeholder="${escapeHTML(placeholder)}" ${required ? "required" : ""}></textarea>`;
  } else {
    control = `<input id="${id}" name="${name}" type="${type}" placeholder="${escapeHTML(placeholder)}" ${required ? "required" : ""}${min !== undefined ? ` min="${min}"` : ""}${max !== undefined ? ` max="${max}"` : ""}${step ? ` step="${step}"` : ""}>`;
  }
  return `<div class="form-field ${full ? "full" : ""}"><label for="${id}">${label}${required ? " *" : ""}</label>${control}${hint ? `<small class="form-hint">${hint}</small>` : ""}</div>`;
}

function formMarkup(type) {
  if (type === "paciente") return {
    title: "Cadastrar paciente",
    submit: "Salvar paciente",
    fields: field("nome", "Nome", { full: true, placeholder: "Nome completo" }) +
      field("idade", "Idade", { type: "number", min: 0, max: 120, step: 1, placeholder: "Ex.: 72" }) +
      field("telefone", "Telefone", { type: "tel", placeholder: "(00) 00000-0000" }) +
      field("contato_de_emergencia", "Contato de emergência", { full: true, type: "tel", placeholder: "Nome e telefone de contato" }) +
      field("cuidador_id", "Cuidador responsável", { type: "select", full: true, choices: state.cuidadores.map(caregiver => ({ value: caregiver.id, label: caregiver.nome })) })
  };
  if (type === "cuidador") return {
    title: "Cadastrar cuidador",
    submit: "Salvar cuidador",
    fields: field("nome", "Nome", { full: true, placeholder: "Nome completo" }) +
      field("idade", "Idade", { type: "number", min: 0, max: 120, step: 1, placeholder: "Ex.: 35" }) +
      field("telefone", "Telefone", { type: "tel", placeholder: "(00) 00000-0000" }) +
      field("especialidade", "Especialidade", { full: true, placeholder: "Ex.: Enfermagem" })
  };
  if (type === "medicamento") return {
    title: "Cadastrar medicamento",
    submit: "Salvar medicamento",
    fields: field("nome", "Nome do medicamento", { full: true, placeholder: "Ex.: Paracetamol" }) +
      field("dose", "Dose", { placeholder: "Ex.: 500 mg" }) +
      field("estoque", "Estoque (unidades)", { type: "number", min: 0, step: 1, placeholder: "Ex.: 30" }) +
      field("horarios", "Horários", { full: true, placeholder: "08:00, 12:00, 20:00", hint: "Separe os horários por vírgula." }) +
      field("data_inicio", "Data de início", { type: "date" }) +
      field("data_fim", "Data de fim", { type: "date", required: false, hint: "Opcional. Deixe em branco para tratamento contínuo." })
  };
  return {
    title: "Registrar administração de dose",
    submit: "Salvar registro",
    fields: field("medicamento_id", "Medicamento", { type: "select", full: true, choices: state.medicamentos.map(med => ({ value: med.id, label: `${med.nome} — ${med.dose} (${med.estoque} un.)` })) }) +
      field("cuidador_id", "Cuidador responsável", { type: "select", full: true, choices: state.cuidadores.map(person => ({ value: person.id, label: person.nome })) }) +
      field("status", "Status da dose", { type: "select", full: true, choices: ["Realizada", "Não realizada", "Pendente"].map(status => ({ value: status, label: status })) }) +
      field("observacao", "Observação", { type: "textarea", required: false, full: true, placeholder: "Adicione uma observação se necessário." })
  };
}

function openForm(type) {
  if (type === "paciente" && !state.cuidadores.length) {
    showToast("Cadastre um cuidador antes de cadastrar um paciente.");
    switchView("cuidadores");
    return;
  }
  if (type === "registro" && !state.medicamentos.length) {
    showToast("Cadastre um medicamento antes de registrar uma dose.");
    switchView("medicamentos");
    return;
  }
  if (type === "registro" && !state.cuidadores.length) {
    showToast("Cadastre um cuidador antes de registrar uma dose.");
    switchView("cuidadores");
    return;
  }
  activeForm = type;
  const config = formMarkup(type);
  document.getElementById("dialog-title").textContent = config.title;
  document.getElementById("submit-form").textContent = config.submit;
  document.getElementById("form-fields").innerHTML = config.fields;
  document.getElementById("form-error").textContent = "";
  document.getElementById("form-dialog").showModal();
  document.querySelector("#form-fields input, #form-fields select")?.focus();
}

function formValues(form) {
  return Object.fromEntries(new FormData(form).entries());
}

function saveForm(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const error = document.getElementById("form-error");
  error.textContent = "";
  if (!form.reportValidity()) return;

  const values = formValues(form);
  const id = crypto.randomUUID();
  if (activeForm === "paciente" || activeForm === "cuidador") {
    const age = Number(values.idade);
    if (!Number.isInteger(age) || age < 0 || age > 120) {
      error.textContent = "A idade deve ser um número inteiro entre 0 e 120.";
      return;
    }
    if (activeForm === "paciente") {
      const caregiver = state.cuidadores.find(item => item.id === values.cuidador_id);
      if (!caregiver) {
        error.textContent = "Selecione um cuidador válido para vincular ao paciente.";
        return;
      }
      state.pacientes.push({ ...values, idade: age, cuidador_id: caregiver.id, id });
    } else {
      state.cuidadores.push({ ...values, idade: age, id });
    }
  } else if (activeForm === "medicamento") {
    const stock = Number(values.estoque);
    if (!Number.isInteger(stock) || stock < 0) {
      error.textContent = "O estoque deve ser um número inteiro igual ou maior que zero.";
      return;
    }
    const horarios = values.horarios.split(",").map(time => time.trim()).filter(Boolean);
    if (!horarios.length || horarios.some(time => !/^([01]\d|2[0-3]):[0-5]\d$/.test(time))) {
      error.textContent = "Informe horários válidos no formato HH:MM, separados por vírgula.";
      return;
    }
    if (values.data_fim && values.data_fim < values.data_inicio) {
      error.textContent = "A data de fim não pode ser anterior à data de início.";
      return;
    }
    state.medicamentos.push({ ...values, horarios, estoque: stock, data_fim: values.data_fim || null, id });
  } else if (activeForm === "registro") {
    const medication = state.medicamentos.find(item => item.id === values.medicamento_id);
    const caregiver = state.cuidadores.find(item => item.id === values.cuidador_id);
    if (!medication || !caregiver) {
      error.textContent = "Selecione um medicamento e um cuidador válidos.";
      return;
    }
    const record = {
      id,
      medicamento_id: medication.id,
      medicamento_nome: medication.nome,
      dose: medication.dose,
      cuidador_id: caregiver.id,
      cuidador_nome: caregiver.nome,
      data_hora: new Date().toISOString(),
      status: values.status,
      observacao: values.observacao.trim()
    };
    if (record.status === "Realizada") medication.estoque = Math.max(0, medication.estoque - 1);
    state.registros.push(record);
  }

  if (!saveState()) return;
  document.getElementById("form-dialog").close();
  form.reset();
  renderAll();
  if (activeForm === "registro") {
    const record = state.registros[state.registros.length - 1];
    showToast(record.status === "Realizada"
      ? `Dose registrada. Estoque de ${record.medicamento_nome} atualizado.`
      : "Registro de administração salvo.");
    switchView("registros");
  } else {
    const name = activeForm === "paciente" ? "Paciente" : activeForm === "cuidador" ? "Cuidador" : "Medicamento";
    showToast(`${name} cadastrado com sucesso.`);
    switchView(activeForm === "paciente" ? "pacientes" : activeForm === "cuidador" ? "cuidadores" : "medicamentos");
  }
}

document.querySelectorAll(".nav-link").forEach(button => button.addEventListener("click", () => switchView(button.dataset.view)));
document.querySelectorAll("[data-navigate]").forEach(button => button.addEventListener("click", () => switchView(button.dataset.navigate)));
document.querySelectorAll("[data-open-form]").forEach(button => button.addEventListener("click", () => openForm(button.dataset.openForm)));
["pacientes", "cuidadores", "medicamentos", "registros"].forEach(type => {
  document.getElementById(`search-${type}`).addEventListener("input", () => renderList(type));
});
document.getElementById("entity-form").addEventListener("submit", saveForm);
document.getElementById("close-dialog").addEventListener("click", () => document.getElementById("form-dialog").close());
document.getElementById("cancel-dialog").addEventListener("click", () => document.getElementById("form-dialog").close());
document.getElementById("mobile-menu").addEventListener("click", () => document.getElementById("sidebar").classList.toggle("open"));
document.getElementById("form-dialog").addEventListener("click", event => {
  if (event.target === event.currentTarget) event.currentTarget.close();
});

setToday();
renderAll();
