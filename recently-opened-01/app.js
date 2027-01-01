const order = document.querySelector("#order");
const orderLines = document.querySelector("#order-lines");
const emptyMessage = document.querySelector("#order-empty");
const browseButton = document.querySelector("#browse-from-order");
const notes = document.querySelector("#notes");
const notesSection = document.querySelector("#order-notes");
const orderFooter = document.querySelector("#order-footer");
const previewOrder = document.querySelector("#preview-order");
const preview = order.querySelector(".message-preview");
const previewText = preview.querySelector("textarea");
const copyStatus = preview.querySelector(".copy-status");
const quickOrder = document.querySelector(".quick-order");
const status = document.querySelector("#status");
const dishes = [...document.querySelectorAll(".dish")];
const filters = [...document.querySelectorAll("[data-filter]")];
const counts = [...document.querySelectorAll(".count")];
const openButtons = [...document.querySelectorAll("[data-open-order]")];
const names = new Map(dishes.map(dish => [dish.dataset.id, dish.querySelector("h3").textContent]));
const formatCount = new Intl.NumberFormat("ar-SA-u-nu-arab");
const storageKey = "waqed-order-v1";
const maxQuantity = 99;
let quantities = readOrder();

function readOrder() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    return new Map(Object.entries(saved ?? {}).filter(([id, quantity]) =>
      names.has(id) && Number.isInteger(quantity) && quantity > 0 && quantity <= maxQuantity
    ));
  } catch {
    return new Map();
  }
}

function saveOrder() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(Object.fromEntries(quantities)));
  } catch {
    // The live order still works when browser storage is unavailable.
  }
}

function adjust(id, change) {
  const current = quantities.get(id) ?? 0;
  const next = Math.min(maxQuantity, Math.max(0, current + change));
  if (current === next) return false;
  if (next === 0) quantities.delete(id);
  else quantities.set(id, next);
  saveOrder();
  renderOrder();
  status.textContent = next ? `${names.get(id)}، الكمية ${formatCount.format(next)}` : `تم حذف ${names.get(id)}`;
  return true;
}

function quantityButton(id, change, label, symbol, disabled = false) {
  const button = document.createElement("button");
  button.type = "button";
  button.dataset.id = id;
  button.dataset.change = change;
  button.setAttribute("aria-label", `${label} ${names.get(id)}`);
  button.textContent = symbol;
  button.disabled = disabled;
  return button;
}

function renderLine([id, quantity]) {
  const line = document.createElement("li");
  const name = document.createElement("span");
  const controls = document.createElement("div");
  const amount = document.createElement("span");

  name.textContent = names.get(id);
  controls.className = "quantity";
  amount.textContent = formatCount.format(quantity);
  controls.append(
    quantityButton(id, -1, "قلّل كمية", "−"),
    amount,
    quantityButton(id, 1, "زِد كمية", "+", quantity === maxQuantity)
  );
  line.append(name, controls);
  return line;
}

function buildMessage() {
  const items = [...quantities].map(([id, quantity]) => `• ${names.get(id)} × ${formatCount.format(quantity)}`);
  const message = ["السلام عليكم، ودي أطلب من مطعم وَقَد:", "", ...items];
  const orderNotes = notes.value.trim();
  if (orderNotes) message.push("", `ملاحظات: ${orderNotes}`);
  message.push("", "ممكن تأكّدون التوفّر والسعر؟ يعطيكم العافية.");
  return message.join("\n");
}

function renderOrder() {
  const total = [...quantities.values()].reduce((sum, quantity) => sum + quantity, 0);
  const totalText = formatCount.format(total);
  counts.forEach(count => { count.textContent = totalText; });
  openButtons.forEach(button => button.setAttribute("aria-label", `راجع طلبك، عدد الأطباق ${totalText}`));
  orderLines.replaceChildren(...[...quantities].map(renderLine));
  emptyMessage.hidden = total > 0;
  browseButton.hidden = total > 0;
  notesSection.hidden = total === 0;
  orderFooter.hidden = total === 0;
  quickOrder.hidden = total === 0;
  if (total === 0) preview.hidden = true;
  updatePreview();
}

filters.forEach(filter => filter.addEventListener("click", () => {
  const category = filter.dataset.filter;
  filters.forEach(button => button.setAttribute("aria-pressed", String(button === filter)));
  dishes.forEach(dish => { dish.hidden = category !== "all" && dish.dataset.category !== category; });
  const count = dishes.filter(dish => !dish.hidden).length;
  status.textContent = `عدد الأصناف المعروضة ${formatCount.format(count)}`;
}));

const feedbackTimers = new WeakMap();
document.querySelector("#dishes").addEventListener("click", event => {
  const button = event.target.closest("[data-add]");
  if (!button || !adjust(button.dataset.add, 1)) return;
  clearTimeout(feedbackTimers.get(button));
  const originalText = button.firstChild;
  originalText.textContent = "تمت الإضافة ";
  button.classList.add("added");
  feedbackTimers.set(button, setTimeout(() => {
    originalText.textContent = "أضف للطلب ";
    button.classList.remove("added");
  }, 1150));
});

orderLines.addEventListener("click", event => {
  const button = event.target.closest("[data-change]");
  if (!button) return;
  const { id, change } = button.dataset;
  adjust(id, Number(change));
  const replacement = orderLines.querySelector(`[data-id="${id}"][data-change="${change}"]:enabled`);
  const fallback = orderLines.querySelector("button:enabled") ?? browseButton;
  (replacement ?? fallback).focus();
});

openButtons.forEach(button => button.addEventListener("click", () => order.showModal()));
const headerOrder = document.querySelector(".header-order");
order.addEventListener("close", () => {
  if (!headerOrder.contains(document.activeElement) && quickOrder.hidden && document.activeElement === document.body) {
    headerOrder.focus();
  }
});
order.addEventListener("click", event => {
  if (event.target === order) order.close();
});
browseButton.addEventListener("click", () => {
  order.close();
  document.querySelector("#menu").scrollIntoView();
  filters[0].focus({ preventScroll: true });
});
function updatePreview() {
  if (!preview.hidden) previewText.value = buildMessage();
  copyStatus.textContent = "";
}

previewOrder.addEventListener("click", () => {
  preview.hidden = false;
  updatePreview();
  previewText.focus();
});
preview.querySelector(".copy").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(previewText.value);
    copyStatus.textContent = "تم نسخ نص الرسالة.";
  } catch {
    previewText.focus();
    previewText.select();
    copyStatus.textContent = "تم تحديد النص. انسخه باستخدام أمر النسخ في جهازك.";
  }
});
notes.addEventListener("input", updatePreview);
renderOrder();
