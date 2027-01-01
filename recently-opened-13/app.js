const form = document.querySelector(".request form");
const list = form.querySelector(".selection");
const empty = form.querySelector(".empty");
const submit = form.querySelector(".send");
const quick = document.querySelector(".quick");
const status = document.querySelector(".sr-only[role=status]");
const choiceButtons = [...document.querySelectorAll("[data-pick]")];
const itemNames = choiceButtons.map(button => button.closest(".item").querySelector("h3").textContent);
const kind = form.dataset.kind;
const numbers = new Intl.NumberFormat("ar-SA-u-nu-arab", { maximumFractionDigits: 0 });
const choices = new Map();

function update(id, delta) {
  const previous = choices.get(id) ?? 0;
  const count = Math.min(99, Math.max(0, previous + delta));
  if (previous === count) return;
  if (count === 0) choices.delete(id);
  else {
    if (kind !== "food") choices.clear();
    choices.set(id, count);
  }
  refresh();
  status.textContent = count ? `تم اختيار ${itemNames[id]}` : `تمت إزالة ${itemNames[id]}`;
}

function stepper(id, delta, symbol, label, disabled = false) {
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = symbol;
  button.dataset.id = id;
  button.dataset.delta = delta;
  button.disabled = disabled;
  button.setAttribute("aria-label", `${label} ${itemNames[id]}`);
  return button;
}

function refresh() {
  list.replaceChildren();
  for (const [id, count] of choices) {
    const line = document.createElement("li");
    const name = document.createElement("span");
    name.textContent = itemNames[id];
    const controls = document.createElement("div");
    if (kind === "food") {
      const amount = document.createElement("span");
      amount.textContent = numbers.format(count);
      controls.append(stepper(id, -1, "−", "قلّل كمية"), amount, stepper(id, 1, "+", "زِد كمية", count === 99));
    } else {
      controls.append(stepper(id, -1, "×", "أزِل"));
    }
    line.append(name, controls);
    list.append(line);
  }
  choiceButtons.forEach((button, id) => {
    const count = choices.get(id) ?? 0;
    button.setAttribute("aria-pressed", String(Boolean(count)));
    button.lastElementChild.textContent = count && kind !== "food" ? "✓" : "+";
  });
  const hasChoice = choices.size > 0;
  empty.hidden = hasChoice;
  quick.hidden = !hasChoice;
  submit.disabled = !hasChoice;
  const total = [...choices.values()].reduce((sum, count) => sum + count, 0);
  quick.querySelector(".quick-count").textContent = numbers.format(total);
  if (!hasChoice) {
    preview.hidden = true;
  } else if (!preview.hidden) {
    previewText.value = message();
  }
  copyStatus.textContent = "";
}

choiceButtons.forEach((button, id) => button.addEventListener("click", () => {
  update(id, kind !== "food" && choices.has(id) ? -1 : 1);
}));

list.addEventListener("click", event => {
  const button = event.target.closest("[data-delta]");
  if (!button) return;
  const { id, delta } = button.dataset;
  update(Number(id), Number(delta));
  const next = list.querySelector(`[data-id="${id}"][data-delta="${delta}"]:enabled`);
  (next ?? list.querySelector("button:enabled") ?? choiceButtons[Number(id)]).focus({ preventScroll: true });
});

function message() {
  const lead = {
    food: "أبغى أطلب الأصناف التالية:",
    salon: "أبغى أستفسر عن موعد للخدمة التالية:",
    flowers: "أبغى أستفسر عن تنسيق هدية:",
    retail: "أبغى أستفسر عن القطعة التالية:",
    gym: "أبغى أستفسر عن:",
    furniture: "أبغى أستفسر عن الخيارات والأسعار:"
  }[kind];
  const lines = [`السلام عليكم ${form.dataset.name}، ${lead}`, ""];
  for (const [id, count] of choices) {
    const amount = kind === "food" ? ` × ${numbers.format(count)}` : "";
    lines.push(`• ${itemNames[id]}${amount}`);
  }
  for (const field of form.querySelectorAll("[data-label]")) {
    const value = field.value.trim();
    if (value) lines.push(`${field.dataset.label}: ${value}`);
  }
  return lines.join("\n");
}

const preview = form.querySelector(".message-preview");
const previewText = preview.querySelector("textarea");
const copyStatus = preview.querySelector(".copy-status");

form.addEventListener("submit", event => {
  event.preventDefault();
  if (!choices.size) return;
  previewText.value = message();
  copyStatus.textContent = "";
  preview.hidden = false;
  previewText.focus();
});
form.addEventListener("input", () => {
  if (!preview.hidden) {
    previewText.value = message();
    copyStatus.textContent = "";
  }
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
if (kind === "salon") {
  const day = new Date();
  const localDate = new Date(day - day.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  form.elements.date.min = localDate;
}
refresh();

if ("IntersectionObserver" in window) {
  const observer = new IntersectionObserver(([entry]) => {
    quick.classList.toggle("is-near-request", entry.isIntersecting);
  }, { threshold: 0.2 });
  observer.observe(document.querySelector("#request"));
}
