// Hearthform page wiring: connects the DOM to the pure logic in store.js.
import { catalogue, imageFor } from "./catalogue.js";
import {
  ALL,
  addToBag,
  bagCount,
  bagLabel,
  bagTotal,
  changeQuantity,
  filterProducts,
  formatPrice,
  sortProducts,
} from "./store.js";

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

// Small element builder: DOM APIs and textContent only, never innerHTML.
function h(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (key === "text") node.textContent = value;
    else if (key === "class") node.className = value;
    else if (key.startsWith("on")) node.addEventListener(key.slice(2), value);
    else node.setAttribute(key, value);
  }
  node.append(...children);
  return node;
}

const byId = new Map(catalogue.map((p) => [p.id, p]));
const busyDelay = () =>
  parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--busy-delay")) || 0;

const state = { category: ALL, term: "", sort: "featured", bag: [], selectedId: null };

/* ---- Menu ---------------------------------------------------------------- */
const menuToggle = $(".menu-toggle");
const siteNav = $("#site-nav");
function setMenu(open) {
  menuToggle.setAttribute("aria-expanded", String(open));
  siteNav.toggleAttribute("data-open", open);
}
menuToggle.addEventListener("click", () => setMenu(menuToggle.getAttribute("aria-expanded") !== "true"));
$$("a", siteNav).forEach((a) => a.addEventListener("click", () => setMenu(false)));
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && menuToggle.getAttribute("aria-expanded") === "true") {
    setMenu(false);
    menuToggle.focus();
  }
});

/* ---- Dialogs ------------------------------------------------------------- */
$$("[data-close]").forEach((b) => b.addEventListener("click", () => b.closest("dialog").close()));
$$("dialog").forEach((dialog) =>
  dialog.addEventListener("click", (e) => {
    if (e.target !== dialog) return;
    const r = dialog.getBoundingClientRect();
    const outside = e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    if (outside) dialog.close();
  }),
);

/* ---- Catalogue ----------------------------------------------------------- */
const list = $("#pieces");
const cards = new Map(
  catalogue.map((p) => [
    p.id,
    h(
      "li",
      { class: "piece" },
      h(
        "button",
        { type: "button", class: "piece__view", "aria-label": `Quick view ${p.name}`, "data-quick": p.id },
        h("span", { class: "arch arch--niche" }, h("img", { src: imageFor(p), alt: "", width: "200", height: "200" })),
        h("span", { class: "piece__hint", "aria-hidden": "true", text: "Quick view" }),
      ),
      h("h3", { class: "piece__name", text: p.name }),
      h("p", { class: "piece__maker", text: p.maker }),
      h(
        "p",
        { class: "piece__meta" },
        h("span", { class: "piece__price", text: formatPrice(p.price) }),
        h("span", { class: "piece__size", text: p.size }),
      ),
    ),
  ]),
);

const search = $("#catalogue-search");
const sortSelect = $("#catalogue-sort");
const chips = $$("[data-category]");

function renderCatalogue() {
  const visible = sortProducts(filterProducts(catalogue, state), state.sort);
  list.replaceChildren(...visible.map((p) => cards.get(p.id)));
  chips.forEach((chip) => chip.setAttribute("aria-pressed", String(chip.dataset.category === state.category)));
  $("#result-count").textContent = `${visible.length} ${visible.length === 1 ? "piece" : "pieces"}`;
  $("#catalogue-empty").hidden = visible.length > 0;
}

search.addEventListener("input", () => {
  state.term = search.value;
  renderCatalogue();
});
sortSelect.addEventListener("change", () => {
  state.sort = sortSelect.value;
  renderCatalogue();
});
chips.forEach((chip) =>
  chip.addEventListener("click", () => {
    state.category = chip.dataset.category;
    renderCatalogue();
  }),
);
$("[data-reset-filters]").addEventListener("click", () => {
  state.category = ALL;
  state.term = search.value = "";
  renderCatalogue();
  search.focus();
});

/* ---- Quick view ---------------------------------------------------------- */
const pieceDialog = $("#piece-dialog");
function openPiece(id) {
  const p = byId.get(id);
  if (!p) return;
  state.selectedId = id;
  $("#piece-image").src = imageFor(p);
  $("#piece-image").alt = p.name;
  $("#piece-maker").textContent = p.maker;
  $("#piece-title").textContent = p.name;
  $("#piece-price").textContent = formatPrice(p.price);
  $("#piece-description").textContent = p.description;
  $("#piece-size").textContent = p.size;
  pieceDialog.showModal();
}
document.addEventListener("click", (e) => {
  const trigger = e.target.closest("[data-quick]");
  if (trigger) openPiece(trigger.dataset.quick);
});

/* ---- Bag ----------------------------------------------------------------- */
const bagButton = $(".bag-button");
const bagDialog = $("#bag-dialog");
const bagLines = $("#bag-lines");
const checkout = $("#checkout");
const checkoutStatus = $("#checkout-status");

function bagLine({ id, quantity }) {
  const p = byId.get(id);
  const adjust = (delta) => () => {
    state.bag = changeQuantity(state.bag, id, delta);
    renderBag({ refocus: { id, delta } });
  };
  return h(
    "li",
    { class: "bag-line", "data-id": id },
    h("span", { class: "arch arch--thumb" }, h("img", { src: imageFor(p), alt: "", width: "200", height: "200" })),
    h(
      "div",
      { class: "bag-line__text" },
      h("p", { class: "bag-line__name", text: p.name }),
      h("p", { class: "bag-line__maker", text: `${p.maker}, ${formatPrice(p.price)} each` }),
      h(
        "div",
        { class: "stepper" },
        h("button", { type: "button", class: "stepper__button", "aria-label": `Decrease ${p.name}`, "data-delta": "-1", text: "−", onclick: adjust(-1) }),
        h("span", { class: "stepper__value", "data-testid": "line-quantity", text: String(quantity) }),
        h("button", { type: "button", class: "stepper__button", "aria-label": `Increase ${p.name}`, "data-delta": "1", text: "+", onclick: adjust(1) }),
      ),
    ),
    h("p", { class: "bag-line__total", text: formatPrice(p.price * quantity) }),
  );
}

function renderBag({ refocus } = {}) {
  const count = bagCount(state.bag);
  $(".bag-button__count").textContent = String(count);
  bagButton.setAttribute("aria-label", bagLabel(count));
  bagButton.toggleAttribute("data-filled", count > 0);
  bagLines.replaceChildren(...state.bag.map(bagLine));
  $("#bag-empty").hidden = state.bag.length > 0;
  $("#bag-total").textContent = formatPrice(bagTotal(state.bag, catalogue));
  checkout.disabled = state.bag.length === 0;
  checkoutStatus.textContent = "";
  if (refocus) {
    // Keep keyboard focus on the stepper the person used; if the line is gone, fall back to the dialog close button.
    const row = $(`[data-id="${refocus.id}"]`, bagLines);
    (row ? $(`[data-delta="${refocus.delta}"]`, row) : $("[data-close]", bagDialog)).focus();
  }
}

$("#add-to-bag").addEventListener("click", () => {
  state.bag = addToBag(state.bag, state.selectedId);
  renderBag();
  pieceDialog.close();
  bagButton.focus();
});
bagButton.addEventListener("click", () => {
  renderBag();
  bagDialog.showModal();
});

// Shared loading state for demo actions: busy button, then a status message.
function runDemoAction(button, busyText, done) {
  const label = button.textContent;
  button.setAttribute("aria-busy", "true");
  button.disabled = true;
  button.textContent = busyText;
  setTimeout(() => {
    button.removeAttribute("aria-busy");
    button.disabled = false;
    button.textContent = label;
    done();
  }, busyDelay());
}

checkout.addEventListener("click", () => {
  checkoutStatus.textContent = "";
  runDemoAction(checkout, "Checking your bag…", () => {
    checkout.disabled = state.bag.length === 0;
    checkoutStatus.textContent = "This is a demo shop. No payment was taken and no order was placed.";
  });
});

/* ---- Letters (demo form) ------------------------------------------------- */
$$("[data-local-form]").forEach((form) =>
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const input = $("input", form);
    const error = $(".field__error", form);
    const status = $("[role=status]", form);
    status.textContent = "";
    if (!input.checkValidity()) {
      input.setAttribute("aria-invalid", "true");
      error.hidden = false;
      error.textContent = input.value.trim()
        ? "Enter an email address in the format name@example.com."
        : "Enter your email address to sign up.";
      input.focus();
      return;
    }
    input.removeAttribute("aria-invalid");
    error.hidden = true;
    runDemoAction($("button[type=submit]", form), "Signing up…", () => {
      status.textContent = "Thanks. This is a demo, so nothing was sent or saved.";
      form.reset();
    });
  }),
);

renderCatalogue();
renderBag();
