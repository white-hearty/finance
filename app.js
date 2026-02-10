const STORAGE_KEY = "salary-pilot-v2";
const CATEGORIES = ["ЖКХ", "Еда", "Такси", "Кредиты", "Здоровье", "Развлечения", "Прочее"];

const defaultState = {
  salary: 0,
  payday: 5,
  budgets: {
    "ЖКХ": 12000,
    "Еда": 25000,
    "Такси": 8000,
    "Кредиты": 30000,
    "Здоровье": 6000,
    "Развлечения": 9000,
    "Прочее": 10000,
  },
  expenses: [],
};

const els = {
  salaryInput: document.getElementById("salary"),
  paydayInput: document.getElementById("payday"),
  saveSalaryBtn: document.getElementById("saveSalary"),
  clearDataBtn: document.getElementById("clearData"),
  addDemoDataBtn: document.getElementById("addDemoData"),
  rolloverBtn: document.getElementById("rolloverBtn"),
  categorySelect: document.getElementById("category"),
  filterCategory: document.getElementById("filterCategory"),
  amountInput: document.getElementById("amount"),
  noteInput: document.getElementById("note"),
  isRecurringInput: document.getElementById("isRecurring"),
  addExpenseBtn: document.getElementById("addExpense"),
  salaryStat: document.getElementById("salaryStat"),
  spentStat: document.getElementById("spentStat"),
  leftStat: document.getElementById("leftStat"),
  dailyStat: document.getElementById("dailyStat"),
  toSalaryStat: document.getElementById("toSalaryStat"),
  expenseList: document.getElementById("expenseList"),
  budgetSettings: document.getElementById("budgetSettings"),
  categoryProgress: document.getElementById("categoryProgress"),
  aiAdvice: document.getElementById("aiAdvice"),
  allocationPlan: document.getElementById("allocationPlan"),
  expenseTemplate: document.getElementById("expenseItemTemplate"),
};

let state = loadState();

function loadState() {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return structuredClone(defaultState);

  try {
    const parsed = JSON.parse(raw);
    return {
      salary: Number(parsed.salary) || 0,
      payday: Math.min(Math.max(Number(parsed.payday) || 5, 1), 31),
      budgets: { ...defaultState.budgets, ...(parsed.budgets || {}) },
      expenses: Array.isArray(parsed.expenses) ? parsed.expenses : [],
    };
  } catch {
    return structuredClone(defaultState);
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

function daysToSalary(payday) {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth();

  const thisMonthSalaryDate = new Date(year, month, Math.min(payday, new Date(year, month + 1, 0).getDate()));

  if (now <= thisMonthSalaryDate) {
    return Math.max(Math.ceil((thisMonthSalaryDate - now) / (1000 * 60 * 60 * 24)), 0);
  }

  const nextMonthSalaryDate = new Date(
    year,
    month + 1,
    Math.min(payday, new Date(year, month + 2, 0).getDate()),
  );

  return Math.max(Math.ceil((nextMonthSalaryDate - now) / (1000 * 60 * 60 * 24)), 0);
}

function getSpent() {
  return state.expenses.reduce((acc, item) => acc + item.amount, 0);
}

function spentByCategory() {
  return state.expenses.reduce((map, expense) => {
    map[expense.category] = (map[expense.category] || 0) + expense.amount;
    return map;
  }, {});
}

function calculateAllocation(salary) {
  return [
    { label: "Обязательные платежи", percent: 35, amount: salary * 0.35 },
    { label: "Базовые расходы", percent: 30, amount: salary * 0.3 },
    { label: "Подушка безопасности", percent: 20, amount: salary * 0.2 },
    { label: "Цели и развитие", percent: 10, amount: salary * 0.1 },
    { label: "Гибкий резерв", percent: 5, amount: salary * 0.05 },
  ];
}

function getAdvice() {
  if (!state.salary) {
    return ["Укажи зарплату и день выплаты — после этого советы станут персональными."];
  }

  const spent = getSpent();
  const left = state.salary - spent;
  const byCategory = spentByCategory();
  const recurring = state.expenses.filter((item) => item.isRecurring).reduce((acc, item) => acc + item.amount, 0);
  const daysLeft = Math.max(daysToSalary(state.payday), 1);
  const safeDaily = left / daysLeft;

  const tips = [];

  if (left < 0) {
    tips.push("Бюджет ушёл в минус. Переведи часть категорий в жёсткие лимиты и сократи переменные расходы минимум на 15–20%.");
  } else if (left < state.salary * 0.1) {
    tips.push("Остаток ниже 10% — высокая нагрузка. В следующем цикле увеличь долю накоплений и заранее ограничь Такси/Развлечения.");
  } else {
    tips.push("Баланс устойчивый. Часть остатка направь в подушку безопасности и отдельный фонд годовых платежей.");
  }

  CATEGORIES.forEach((category) => {
    const spentInCategory = byCategory[category] || 0;
    const budget = Number(state.budgets[category]) || 0;
    if (budget > 0 && spentInCategory > budget) {
      tips.push(`Категория «${category}» превысила лимит на ${formatRub(spentInCategory - budget)}.`);
    }
  });

  if ((byCategory["Кредиты"] || 0) > state.salary * 0.3) {
    tips.push("Долговая нагрузка выше 30% зарплаты — приоритет: реструктуризация, рефинансирование, ускоренное закрытие дорогих кредитов.");
  }

  tips.push(`Регулярные обязательства: ${formatRub(recurring)}. Безопасный дневной лимит до зарплаты: ${formatRub(safeDaily)}.`);
  return tips;
}

function renderCategoryOptions() {
  els.categorySelect.innerHTML = CATEGORIES.map((category) => `<option value="${category}">${category}</option>`).join("");
  els.filterCategory.innerHTML = ["Все", ...CATEGORIES]
    .map((category) => `<option value="${category}">${category}</option>`)
    .join("");
}

function renderExpenseList() {
  const selectedFilter = els.filterCategory.value || "Все";
  const expenses = selectedFilter === "Все"
    ? state.expenses
    : state.expenses.filter((item) => item.category === selectedFilter);

  els.expenseList.innerHTML = "";

  if (!expenses.length) {
    const empty = document.createElement("li");
    empty.className = "ai-tip";
    empty.textContent = "Нет записей по выбранному фильтру.";
    els.expenseList.appendChild(empty);
    return;
  }

  expenses
    .slice()
    .sort((a, b) => b.createdAt - a.createdAt)
    .forEach((expense) => {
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

function renderBudgetSettings() {
  els.budgetSettings.innerHTML = "";
  CATEGORIES.forEach((category) => {
    const row = document.createElement("div");
    row.className = "budget-row";
    row.innerHTML = `
      <label for="budget-${category}">${category}</label>
      <input id="budget-${category}" type="number" min="0" step="100" value="${Number(state.budgets[category]) || 0}" />
    `;

    row.querySelector("input").addEventListener("change", (event) => {
      state.budgets[category] = Math.max(Number(event.target.value) || 0, 0);
      saveState();
      renderCategoryProgress();
      renderAdvice();
    });

    els.budgetSettings.appendChild(row);
  });
}

function renderCategoryProgress() {
  const byCategory = spentByCategory();
  els.categoryProgress.innerHTML = "";

  CATEGORIES.forEach((category) => {
    const spent = byCategory[category] || 0;
    const budget = Number(state.budgets[category]) || 0;
    const percent = budget ? Math.round((spent / budget) * 100) : 0;
    const clampedPercent = Math.min(percent, 100);
    const tone = percent > 100 ? "danger" : percent > 85 ? "warn" : "";

    const item = document.createElement("div");
    item.className = "progress-item";
    item.innerHTML = `
      <div class="progress-head">
        <strong>${category}</strong>
        <span>${formatRub(spent)} / ${formatRub(budget)}</span>
      </div>
      <div class="progress-track">
        <div class="progress-fill ${tone}" style="width:${clampedPercent}%;"></div>
      </div>
      <p class="hint">${percent}% от лимита</p>
    `;

    els.categoryProgress.appendChild(item);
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
  const daysLeft = Math.max(daysToSalary(state.payday), 1);
  const daily = left / daysLeft;

  els.salaryStat.textContent = formatRub(state.salary);
  els.spentStat.textContent = formatRub(spent);
  els.leftStat.textContent = formatRub(left);
  els.dailyStat.textContent = formatRub(daily);
  els.toSalaryStat.textContent = `${daysLeft} дн`;
}

function render() {
  els.salaryInput.value = state.salary || "";
  els.paydayInput.value = state.payday || 5;
  renderStats();
  renderExpenseList();
  renderCategoryProgress();
  renderBudgetSettings();
  renderAdvice();
  renderAllocation();
}

els.saveSalaryBtn.addEventListener("click", () => {
  const salary = Number(els.salaryInput.value);
  const payday = Number(els.paydayInput.value);

  if (!salary || salary <= 0) {
    alert("Введите корректную зарплату.");
    return;
  }

  if (!payday || payday < 1 || payday > 31) {
    alert("День выплаты должен быть в диапазоне 1..31.");
    return;
  }

  state.salary = salary;
  state.payday = payday;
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
    isRecurring: Boolean(els.isRecurringInput.checked),
    createdAt: Date.now(),
  });

  els.amountInput.value = "";
  els.noteInput.value = "";
  els.isRecurringInput.checked = false;
  saveState();
  render();
});

els.filterCategory.addEventListener("change", renderExpenseList);

els.addDemoDataBtn.addEventListener("click", () => {
  if (!state.salary) {
    state.salary = 180000;
    state.payday = 5;
  }

  const demoItems = [
    ["Кредиты", 34000, "Платёж по кредиту", true],
    ["ЖКХ", 9800, "Коммунальные", true],
    ["Еда", 14500, "Продукты", false],
    ["Такси", 4200, "Поездки", false],
    ["Развлечения", 5800, "Кино и кафе", false],
  ];

  demoItems.forEach(([category, amount, note, isRecurring], index) => {
    state.expenses.push({
      id: crypto.randomUUID(),
      category,
      amount,
      note,
      isRecurring,
      createdAt: Date.now() - index * 5000,
    });
  });

  saveState();
  render();
});

els.rolloverBtn.addEventListener("click", () => {
  const confirmed = confirm("Создать новый месяц? Текущие расходы будут удалены.");
  if (!confirmed) return;

  state.expenses = [];
  saveState();
  render();
});

els.clearDataBtn.addEventListener("click", () => {
  const confirmed = confirm("Полностью очистить все данные (зарплата, лимиты, расходы)?");
  if (!confirmed) return;

  state = structuredClone(defaultState);
  saveState();
  render();
});

renderCategoryOptions();
render();
