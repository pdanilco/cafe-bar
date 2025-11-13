// ===== ГЛОБАЛЬНОЕ СОСТОЯНИЕ =====

let currentUser = null;
let lastRoleScreenId = null;

// категории и меню
const categories = [
  { id: "food", name: "Блюда", to: "kitchen" },
  { id: "salads", name: "Салаты", to: "kitchen" },
  { id: "coffee", name: "Кофе", to: "bar" },
  { id: "bar", name: "Бар", to: "bar" }
];

let menu = [
  { id: "m1", name: "Бургер классический", price: 420, cat: "food", to: "kitchen" },
  { id: "m2", name: "Стейк", price: 990, cat: "food", to: "kitchen" },
  { id: "m3", name: "Салат Цезарь", price: 370, cat: "salads", to: "kitchen" },
  { id: "m4", name: "Латте", price: 220, cat: "coffee", to: "bar" },
  { id: "m5", name: "Эспрессо", price: 160, cat: "coffee", to: "bar" },
  { id: "m6", name: "Мохито", price: 380, cat: "bar", to: "bar" }
];

// 10 столов
let tables = Array.from({ length: 10 }).map((_, i) => ({
  id: i + 1,
  seats: (i % 3 === 0) ? 6 : 4,
  status: "free",        // free | occupied | bill
  waiter: null,
  orderId: null
}));

// заказы и тикеты
let orders = {};   // id -> {id, table, items, total, state}
let tickets = [];  // {id, orderId, dest, items, status, createdAt}

// корзина гостя
let guestCart = [];

// фильтры для меню
let guestCategoryFilter = "all";
let waiterCategoryFilter = "all";

// access codes
const STAFF_CODES = {
  waiter: "WAITER-2025",
  bartender: "BARMAN-2025",
  kitchen: "KITCHEN-2025",
  admin: "ADMIN-2025",
  director: "DIR-2025"
};

// ===== СМЕНА ЭКРАНА И ПОЛЬЗОВАТЕЛЬ =====

function showScreen(id) {
  document.querySelectorAll(".screen").forEach(s => s.classList.remove("active"));
  const el = document.getElementById(id);
  if (el) el.classList.add("active");
}

function updateCurrentUserInfo() {
  const div = document.getElementById("currentUserInfo");
  if (!currentUser) {
    div.textContent = "Не вошли";
  } else {
    div.textContent = `${currentUser.name} (${currentUser.role})`;
  }
}

function logout() {
  currentUser = null;
  updateCurrentUserInfo();
  showScreen("screen-landing");
}

function showPreviousRoleScreen() {
  if (lastRoleScreenId) showScreen(lastRoleScreenId);
}

// ===== РЕГИСТРАЦИЯ ГОСТЯ И ПЕРСОНАЛА =====

function registerGuest() {
  const name = document.getElementById("guestNameInput").value.trim();
  if (!name) {
    alert("Введите имя гостя");
    return;
  }
  currentUser = { id: "guest-" + Date.now(), name, role: "guest" };
  lastRoleScreenId = "screen-guest-menu";
  updateCurrentUserInfo();
  showScreen("screen-guest-menu");
  initGuestScreen();
}

function registerStaff() {
  const name = document.getElementById("staffNameInput").value.trim();
  const role = document.getElementById("staffRoleSelect").value;
  const code = document.getElementById("staffCodeInput").value.trim();

  if (!name) {
    alert("Введите имя");
    return;
  }
  if (code !== STAFF_CODES[role]) {
    alert("Неверный код доступа для этой роли");
    return;
  }

  currentUser = { id: "staff-" + Date.now(), name, role };
  updateCurrentUserInfo();

  if (role === "waiter") {
    lastRoleScreenId = "screen-waiter";
    showScreen("screen-waiter");
    initWaiterScreen();
  } else if (role === "bartender") {
    lastRoleScreenId = "screen-bartender";
    showScreen("screen-bartender");
    renderBarTickets();
  } else if (role === "kitchen") {
    lastRoleScreenId = "screen-kitchen";
    showScreen("screen-kitchen");
    renderKitchenTickets();
  } else if (role === "admin" || role === "director") {
    lastRoleScreenId = "screen-admin";
    showScreen("screen-admin");
    initAdminScreen();
  }
}

// ===== ВСПОМОГАТЕЛЬНОЕ: CHIP =====

function createChip(label, active, onClick) {
  const span = document.createElement("span");
  span.className = "chip" + (active ? " active" : "");
  span.textContent = label;
  span.onclick = onClick;
  return span;
}

// ===== ГОСТЬ: МЕНЮ + КОРЗИНА =====

function initGuestScreen() {
  renderGuestCategoryFilters();
  renderGuestMenu();
  renderGuestCart();
}

function renderGuestCategoryFilters() {
  const container = document.getElementById("guestCategoryFilters");
  container.innerHTML = "";

  const allChip = createChip("Все", guestCategoryFilter === "all", () => {
    guestCategoryFilter = "all";
    renderGuestCategoryFilters();
    renderGuestMenu();
  });
  container.appendChild(allChip);

  categories.forEach(cat => {
    const chip = createChip(cat.name, guestCategoryFilter === cat.id, () => {
      guestCategoryFilter = cat.id;
      renderGuestCategoryFilters();
      renderGuestMenu();
    });
    container.appendChild(chip);
  });
}

function renderGuestMenu() {
  const term = document.getElementById("guestSearchInput").value.toLowerCase();
  const list = document.getElementById("guestMenuList");
  list.innerHTML = "";

  menu
    .filter(item =>
      (guestCategoryFilter === "all" || item.cat === guestCategoryFilter) &&
      item.name.toLowerCase().includes(term)
    )
    .forEach(item => {
      const card = document.createElement("div");
      card.className = "card";

      const header = document.createElement("div");
      header.className = "card-header";
      header.innerHTML = `<strong>${item.name}</strong><span>${item.price} ₽</span>`;

      const dest = document.createElement("div");
      dest.textContent = item.to === "bar" ? "Бар" : "Кухня";

      const btn = document.createElement("button");
      btn.textContent = "В корзину";
      btn.onclick = () => {
        const existing = guestCart.find(x => x.id === item.id);
        if (existing) {
          existing.qty += 1;
        } else {
          guestCart.push({ id: item.id, name: item.name, price: item.price, qty: 1 });
        }
        renderGuestCart();
      };

      card.appendChild(header);
      card.appendChild(dest);
      card.appendChild(btn);
      list.appendChild(card);
    });
}

function renderGuestCart() {
  const div = document.getElementById("guestCart");
  const totalDiv = document.getElementById("guestCartTotal");
  div.innerHTML = "";
  let total = 0;

  if (guestCart.length === 0) {
    div.textContent = "Корзина пуста";
    totalDiv.textContent = "Итого: 0 ₽";
    return;
  }

  guestCart.forEach((item, index) => {
    const row = document.createElement("div");
    row.style.display = "flex";
    row.style.justifyContent = "space-between";
    row.style.alignItems = "center";
    row.style.marginBottom = "4px";

    const info = document.createElement("span");
    info.textContent = `${item.name} × ${item.qty} = ${item.qty * item.price} ₽`;

    const controls = document.createElement("div");

    // убрать 1 шт
    const btnMinus = document.createElement("button");
    btnMinus.textContent = "−";
    btnMinus.style.padding = "2px 6px";
    btnMinus.onclick = () => {
      item.qty -= 1;
      if (item.qty <= 0) {
        guestCart.splice(index, 1);
      }
      renderGuestCart();
    };

    // убрать всё блюдо
    const btnRemove = document.createElement("button");
    btnRemove.textContent = "Убрать";
    btnRemove.style.padding = "2px 6px";
    btnRemove.onclick = () => {
      guestCart.splice(index, 1);
      renderGuestCart();
    };

    controls.appendChild(btnMinus);
    controls.appendChild(btnRemove);

    row.appendChild(info);
    row.appendChild(controls);

    total += item.qty * item.price;
    div.appendChild(row);
  });

  totalDiv.textContent = `Итого: ${total} ₽`;
}

function guestCheckout() {
  alert("Модуль онлайн-оплаты пока не реализован. ");
}

// ===== ОФИЦИАНТ: ПЛАН ЗАЛА + ЗАКАЗ =====

let selectedTableId = null;

function initWaiterScreen() {
  waiterCategoryFilter = "all";
  renderHallPlan();
  renderWaiterCategoryFilters();
  renderWaiterMenu();
  renderWaiterOrderPanel();
}

function renderHallPlan() {
  const container = document.getElementById("hallPlan");
  if (!container) return;
  container.innerHTML = "";
  tables.forEach(t => {
    const card = document.createElement("div");
    card.className = "card";
    card.onclick = () => {
      selectedTableId = t.id;
      renderHallPlan();
      renderWaiterOrderPanel();
    };

    const header = document.createElement("div");
    header.className = "card-header";
    header.innerHTML = `<strong>Стол #${t.id}</strong>
      <span class="badge status-${t.status}">
        ${t.status === "free" ? "Свободен" : (t.status === "bill" ? "Счёт" : "Занят")}
      </span>`;

    const info = document.createElement("div");
    info.textContent = `Мест: ${t.seats} · Официант: ${t.waiter || "не назначен"}`;

    if (t.id === selectedTableId) {
      card.style.borderColor = "#0077cc";
    }

    card.appendChild(header);
    card.appendChild(info);
    container.appendChild(card);
  });
}

function renderWaiterCategoryFilters() {
  const container = document.getElementById("waiterCategoryFilters");
  if (!container) return;
  container.innerHTML = "";
  const allChip = createChip("Все", waiterCategoryFilter === "all", () => {
    waiterCategoryFilter = "all";
    renderWaiterCategoryFilters();
    renderWaiterMenu();
  });
  container.appendChild(allChip);

  categories.forEach(cat => {
    const chip = createChip(cat.name, waiterCategoryFilter === cat.id, () => {
      waiterCategoryFilter = cat.id;
      renderWaiterCategoryFilters();
      renderWaiterMenu();
    });
    container.appendChild(chip);
  });
}

function renderWaiterMenu() {
  const list = document.getElementById("waiterMenuList");
  if (!list) return;
  const term = document.getElementById("waiterSearchInput").value.toLowerCase();
  list.innerHTML = "";

  menu
    .filter(item =>
      (waiterCategoryFilter === "all" || item.cat === waiterCategoryFilter) &&
      item.name.toLowerCase().includes(term)
    )
    .forEach(item => {
      const card = document.createElement("div");
      card.className = "card";
      const header = document.createElement("div");
      header.className = "card-header";
      header.innerHTML = `<strong>${item.name}</strong><span>${item.price} ₽</span>`;
      const dest = document.createElement("div");
      dest.textContent = item.to === "bar" ? "Бар" : "Кухня";
      const btn = document.createElement("button");
      btn.textContent = "В заказ";
      btn.onclick = () => waiterAddItemToOrder(item);
      card.appendChild(header);
      card.appendChild(dest);
      card.appendChild(btn);
      list.appendChild(card);
    });
}

function waiterGetOrCreateOrder(tableId) {
  const table = tables.find(t => t.id === tableId);
  if (!table.orderId) {
    const id = "o" + Date.now();
    orders[id] = { id, table: tableId, items: [], total: 0, state: "open" };
    table.orderId = id;
    table.status = "occupied";
  }
  return orders[table.orderId];
}

function waiterAddItemToOrder(item) {
  if (!selectedTableId) {
    alert("Сначала выберите стол.");
    return;
  }
  const order = waiterGetOrCreateOrder(selectedTableId);
  order.items.push({
    menuId: item.id,
    name: item.name,
    price: item.price,
    qty: 1,
    to: item.to,
    status: "draft"
  });
  order.total = order.items.reduce((s, i) => s + i.price * i.qty, 0);
  renderHallPlan();
  renderWaiterOrderPanel();
}

function renderWaiterOrderPanel() {
  const div = document.getElementById("waiterOrderPanel");
  if (!div) return;
  div.innerHTML = "";
  if (!selectedTableId) {
    div.textContent = "Выберите стол, чтобы начать заказ.";
    return;
  }
  const table = tables.find(t => t.id === selectedTableId);
  if (!table.orderId) {
    div.textContent = "Пока нет заказа для этого стола.";
    return;
  }
  const order = orders[table.orderId];

  const list = document.createElement("div");
  order.items.forEach(item => {
    const row = document.createElement("div");
    row.textContent = `${item.name} × ${item.qty} (${item.to === "bar" ? "Бар" : "Кухня"}) — ${item.status}`;
    list.appendChild(row);
  });

  const total = document.createElement("div");
  total.className = "total-line";
  total.textContent = `Итого: ${order.total} ₽`;

  const btnKitchen = document.createElement("button");
  btnKitchen.textContent = "Отправить на кухню";
  btnKitchen.onclick = () => sendTickets(order.id, "kitchen");

  const btnBar = document.createElement("button");
  btnBar.textContent = "Отправить в бар";
  btnBar.onclick = () => sendTickets(order.id, "bar");

  const btnBill = document.createElement("button");
  btnBill.textContent = "Закрыть счёт";
  btnBill.onclick = () => closeBill(selectedTableId);

  div.appendChild(list);
  div.appendChild(total);
  div.appendChild(btnKitchen);
  div.appendChild(btnBar);
  div.appendChild(btnBill);
}

function sendTickets(orderId, dest) {
  const order = orders[orderId];
  const pending = order.items.filter(i => i.to === dest && i.status === "draft");
  if (!pending.length) {
    alert("Нет новых позиций для отправки.");
    return;
  }
  pending.forEach(i => i.status = "sent");
  tickets.push({
    id: "t" + Date.now() + "-" + dest,
    orderId,
    dest,
    items: pending.map(p => ({ ...p })),
    status: "queued",
    createdAt: Date.now()
  });
  renderWaiterOrderPanel();
  renderBarTickets();
  renderKitchenTickets();
}

function closeBill(tableId) {
  const table = tables.find(t => t.id === tableId);
  if (!table || !table.orderId) return;
  const order = orders[table.orderId];
  order.state = "closed";
  table.status = "free";
  table.orderId = null;
  selectedTableId = null;
  renderHallPlan();
  renderWaiterOrderPanel();
}

// ===== БАРМЕН И КУХНЯ: ТИКЕТЫ =====

function renderBarTickets() {
  const container = document.getElementById("barTickets");
  if (!container) return;
  container.innerHTML = "";
  const barTickets = tickets.filter(t => t.dest === "bar");
  barTickets.forEach(t => {
    const card = document.createElement("div");
    card.className = "card";
    const header = document.createElement("div");
    header.className = "card-header";
    header.innerHTML = `<strong>Тикет ${t.id}</strong><span class="badge">${t.status === "ready" ? "Готово" : "В очереди"}</span>`;
    const list = document.createElement("div");
    t.items.forEach(i => {
      const line = document.createElement("div");
      line.textContent = `${i.name} × ${i.qty}`;
      list.appendChild(line);
    });
    const btn = document.createElement("button");
    btn.textContent = "Отметить готовность";
    btn.onclick = () => markTicketReady(t.id);
    card.appendChild(header);
    card.appendChild(list);
    if (t.status !== "ready") card.appendChild(btn);
    container.appendChild(card);
  });
}

function renderKitchenTickets() {
  const container = document.getElementById("kitchenTickets");
  if (!container) return;
  container.innerHTML = "";
  const kitchenTickets = tickets.filter(t => t.dest === "kitchen");
  kitchenTickets.forEach(t => {
    const card = document.createElement("div");
    card.className = "card";
    const header = document.createElement("div");
    header.className = "card-header";
    header.innerHTML = `<strong>Тикет ${t.id}</strong><span class="badge">${t.status === "ready" ? "Готово" : "В очереди"}</span>`;
    const list = document.createElement("div");
    t.items.forEach(i => {
      const line = document.createElement("div");
      line.textContent = `${i.name} × ${i.qty}`;
      list.appendChild(line);
    });
    const btn = document.createElement("button");
    btn.textContent = "Отметить готовность";
    btn.onclick = () => markTicketReady(t.id);
    card.appendChild(header);
    card.appendChild(list);
    if (t.status !== "ready") card.appendChild(btn);
    container.appendChild(card);
  });
}

function markTicketReady(id) {
  const t = tickets.find(t => t.id === id);
  if (t) t.status = "ready";
  renderBarTickets();
  renderKitchenTickets();
}

// ===== АДМИНИСТРАТОР / ДИРЕКТОР =====

function initAdminScreen() {
  renderAdminHallPlan();
  renderAdminCategoriesSelect();
  renderAdminMenuList();
  renderAdminReports();
}

function renderAdminHallPlan() {
  const container = document.getElementById("adminHallPlan");
  container.innerHTML = "";

  // список доступных официантов (из ЛР2 можно добавить другие имена)
  const waiters = ["Настя", "Игорь", "нет"];

  tables.forEach(t => {
    const card = document.createElement("div");
    card.className = "card";

    const header = document.createElement("div");
    header.className = "card-header";
    header.innerHTML = `<strong>Стол #${t.id}</strong>`;

    const info = document.createElement("div");
    info.textContent = `Мест: ${t.seats}`;

    const label = document.createElement("div");
    label.className = "waiter-label";
    label.textContent = "Официант:";

    const select = document.createElement("select");
    select.className = "waiter-select";

    const currentWaiter = t.waiter || "нет";

    waiters.forEach(w => {
      const opt = document.createElement("option");
      opt.value = w;
      opt.textContent = w;
      if (w === currentWaiter) opt.selected = true;
      select.appendChild(opt);
    });

    select.onchange = () => {
      const value = select.value;
      t.waiter = value === "нет" ? null : value;
      renderHallPlan(); // обновим план зала у официанта
    };

    card.appendChild(header);
    card.appendChild(info);
    card.appendChild(label);
    card.appendChild(select);
    container.appendChild(card);
  });
}

function renderAdminCategoriesSelect() {
  const sel = document.getElementById("adminItemCat");
  sel.innerHTML = "";
  categories.forEach(cat => {
    const opt = document.createElement("option");
    opt.value = cat.id;
    opt.textContent = cat.name;
    sel.appendChild(opt);
  });
}

function adminAddMenuItem() {
  const name = document.getElementById("adminItemName").value.trim();
  const price = parseInt(document.getElementById("adminItemPrice").value, 10);
  const cat = document.getElementById("adminItemCat").value;
  const to = document.getElementById("adminItemTo").value;
  if (!name || !price) {
    alert("Заполните название и цену.");
    return;
  }
  menu.push({ id: "m" + Date.now(), name, price, cat, to });
  document.getElementById("adminItemName").value = "";
  document.getElementById("adminItemPrice").value = "";
  renderAdminMenuList();
  renderGuestMenu();
  renderWaiterMenu();
}

function renderAdminMenuList() {
  const div = document.getElementById("adminMenuList");
  div.innerHTML = "";

  menu.forEach(item => {
    const row = document.createElement("div");
    row.className = "card";

    const header = document.createElement("div");
    header.className = "card-header";
    header.innerHTML = `<strong>${item.name}</strong><span>${item.price} ₽</span>`;

    const dest = document.createElement("div");
    dest.textContent = item.to === "bar" ? "Бар" : "Кухня";

    const btnDel = document.createElement("button");
    btnDel.textContent = "Удалить";
    btnDel.style.background = "#ffdddd";
    btnDel.style.border = "1px solid #cc0000";
    btnDel.onclick = () => deleteMenuItem(item.id);

    row.appendChild(header);
    row.appendChild(dest);
    row.appendChild(btnDel);

    div.appendChild(row);
  });
}
function deleteMenuItem(id) {
  const item = menu.find(m => m.id === id);
  if (!item) return;

  if (!confirm(`Удалить блюдо "${item.name}"?`)) return;

  // Удаляем из меню
  menu = menu.filter(m => m.id !== id);

  // Обновляем меню у всех ролей
  renderAdminMenuList();
  renderGuestMenu();
  renderWaiterMenu();
}

function renderAdminReports() {
  const div = document.getElementById("adminReports");

  // базовые отчёты (для администратора и директора)
  div.innerHTML = `
    <p><strong>Базовая отчётность:</strong></p>
    <ul>
      <li>Выручка за смену (примерные данные).</li>
      <li>Количество заказов по столам.</li>
      <li>Нагрузка кухни и бара.</li>
    </ul>
  `;

  // дополнительная аналитика — только для директора
  if (currentUser && currentUser.role === "director") {
    div.innerHTML += `
      <hr>
      <p><strong>Дополнительная аналитика директора:</strong></p>
      <ul>
        <li>Средний чек по официантам.</li>
        <li>Топ продаваемых позиций меню.</li>
        <li>Рентабельность смен (концепция для дальнейшей реализации).</li>
      </ul>
    `;
  }
}

// ===== ЧАТ-ПОМОЩНИК (для ЛР4) =====

function toggleChat() {
  const panel = document.getElementById("chatPanel");
  panel.classList.toggle("hidden");
}

// ===== ИНИЦИАЛИЗАЦИЯ =====

window.addEventListener("load", () => {
  showScreen("screen-landing");
  updateCurrentUserInfo();
});
