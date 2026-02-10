const STORAGE_KEY = "salary-pilot-v1";

const els = {
  salaryInput: document.getElementById("salary"),
  saveSalaryBtn: document.getElementById("saveSalary"),
  clearDataBtn: document.getElementById("clearData"),
  categorySelect: document.getElementById("category"),
  amountInput: document.getElementById("amount"),
  noteInput: document.getElementById("note"),
  addExpenseBtn: document.getElementById("addExpense"),
  salaryStat: document.getElementById("salaryStat"),
  spentStat: document.getElementById("spentStat"),
  leftStat: document.getElementById("leftStat"),
  dailyStat: document.getElementById("dailyStat"),
  expenseList: document.getElementById("expenseList"),
  aiAdvice: document.getElementById("aiAdvice"),
  allocationPlan: document.getElementById("allocationPlan"),
  expenseTemplate: document.getElementById("expenseItemTemplate"),
};

const defaultState = {
  salary: 0,
  expenses: [],
};

let state = loadState();

function loadState() {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return { ...defaultState };

  try {
    const parsed = JSON.parse(raw);
    return {
      salary: Number(parsed.salary) || 0,
      expenses: Array.isArray(parsed.expenses) ? parsed.expenses : [],
    };
  } catch {
    return { ...defaultState };
  }
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function formatRub(value) {
  return new Intl.NumberFormat("ru-RU", {
    style: "currency",
    currency: "RUB",
    maximumFractionDigits: 0,
  }).format(value || 0);
}

function getSpent() {
  return state.expenses.reduce((acc, item) => acc + item.amount, 0);
}

function calculateAllocation(salary) {
  return [
    { label: "Обязательные платежи (ЖКХ, кредиты)", percent: 35, amount: salary * 0.35 },
    { label: "Базовые расходы (еда, транспорт)", percent: 30, amount: salary * 0.3 },
    { label: "Подушка безопасности / накопления", percent: 20, amount: salary * 0.2 },
    { label: "Личные цели и развитие", percent: 10, amount: salary * 0.1 },
    { label: "Гибкий резерв", percent: 5, amount: salary * 0.05 },
  ];
}

function getAdvice() {
  const salary = state.salary;
  const spent = getSpent();
  const left = salary - spent;

  if (!salary) {
    return ["Сначала укажи зарплату, и я соберу персональный план распределения бюджета."];
  }

  const byCategory = state.expenses.reduce((map, expense) => {
    map[expense.category] = (map[expense.category] || 0) + expense.amount;
    return map;
  }, {});

  const tips = [];

  if (left < 0) {
    tips.push("Ты уже вышел(а) за рамки бюджета. Срежь переменные траты (такси/развлечения) минимум на 20% в следующем месяце.");
  } else if (left < salary * 0.15) {
    tips.push("Остаток ниже 15% зарплаты — это зона риска. Ограничь спонтанные покупки и увеличь контроль по категории Еда.");
  } else {
    tips.push("Хороший баланс: у тебя остаётся больше 15% зарплаты. Направь часть остатка в подушку безопасности.");
  }

  if ((byCategory["Кредиты"] || 0) > salary * 0.25) {
    tips.push("Платежи по кредитам выше 25% зарплаты. Рассмотри рефинансирование или досрочное погашение самых дорогих долгов.");
  }

  if ((byCategory["Такси"] || 0) > salary * 0.12) {
    tips.push("Такси съедает заметную долю бюджета. Поставь недельный лимит и чередуй с общественным транспортом.");
  }

  if ((byCategory["Еда"] || 0) > salary * 0.28) {
    tips.push("Траты на еду высокие. План меню на неделю и закупка по списку обычно снижают расходы на 10–15%.");
  }

  tips.push(`Текущий остаток: ${formatRub(left)}. Рекомендуемый неприкосновенный резерв: ${formatRub(salary * 0.2)}.`);

  return tips;
}

function renderExpenseList() {
  els.expenseList.innerHTML = "";

  if (!state.expenses.length) {
    const empty = document.createElement("li");
    empty.className = "ai-tip";
    empty.textContent = "Пока нет расходов. Добавь первые записи, чтобы увидеть аналитику.";
    els.expenseList.appendChild(empty);
    return;
  }

  state.expenses.forEach((expense) => {
    const fragment = els.expenseTemplate.content.cloneNode(true);
    fragment.querySelector(".expense-category").textContent = expense.category;
    fragment.querySelector(".expense-note").textContent = expense.note || "Без комментария";
    fragment.querySelector(".expense-amount").textContent = formatRub(expense.amount);

    fragment.querySelector(".delete-btn").addEventListener("click", () => {
      state.expenses = state.expenses.filter((item) => item.id !== expense.id);
      saveState();
      render();
    });

    els.expenseList.appendChild(fragment);
  });
}

function renderAllocation() {
  const allocation = calculateAllocation(state.salary);
  els.allocationPlan.innerHTML = "";

  allocation.forEach((item) => {
    const li = document.createElement("li");
    li.className = "expense-item";
    li.innerHTML = `<div><strong>${item.label}</strong><p>${item.percent}% от зарплаты</p></div><div class="expense-right"><span>${formatRub(item.amount)}</span></div>`;
    els.allocationPlan.appendChild(li);
  });
}

function renderAdvice() {
  const tips = getAdvice();
  els.aiAdvice.innerHTML = "";
  tips.forEach((tip) => {
    const p = document.createElement("p");
    p.className = "ai-tip";
    p.textContent = tip;
    els.aiAdvice.appendChild(p);
  });
}

function renderStats() {
  const spent = getSpent();
  const left = state.salary - spent;
  const now = new Date();
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const daysLeft = Math.max(daysInMonth - now.getDate() + 1, 1);
  const daily = left / daysLeft;

  els.salaryStat.textContent = formatRub(state.salary);
  els.spentStat.textContent = formatRub(spent);
  els.leftStat.textContent = formatRub(left);
  els.dailyStat.textContent = formatRub(daily);
}

function render() {
  els.salaryInput.value = state.salary || "";
  renderStats();
  renderExpenseList();
  renderAdvice();
  renderAllocation();
}

els.saveSalaryBtn.addEventListener("click", () => {
  const value = Number(els.salaryInput.value);
  if (!value || value < 0) {
    alert("Введите корректную сумму зарплаты.");
    return;
  }

  state.salary = value;
  saveState();
  render();
});

els.addExpenseBtn.addEventListener("click", () => {
  const amount = Number(els.amountInput.value);
  if (!amount || amount <= 0) {
    alert("Введите корректную сумму расхода.");
    return;
  }

  state.expenses.push({
    id: crypto.randomUUID(),
    category: els.categorySelect.value,
    amount,
    note: els.noteInput.value.trim(),
  });

  els.amountInput.value = "";
  els.noteInput.value = "";
  saveState();
  render();
});

els.clearDataBtn.addEventListener("click", () => {
  const isConfirmed = confirm("Удалить все сохранённые данные?");
  if (!isConfirmed) return;

  state = { ...defaultState };
  saveState();
  render();
});

render();
