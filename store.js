// Hearthform store logic: pure functions, no DOM. Prices are whole US dollars.

const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

export function formatPrice(amount) {
  return usd.format(amount);
}

export const ALL = "All";

export function filterProducts(products, { category = ALL, term = "" } = {}) {
  const needle = term.trim().toLowerCase();
  return products.filter(
    (p) =>
      (category === ALL || p.category === category) &&
      (needle === "" ||
        p.name.toLowerCase().includes(needle) ||
        p.maker.toLowerCase().includes(needle)),
  );
}

export const SORT_MODES = {
  featured: null,
  "price-asc": (a, b) => a.price - b.price,
  "price-desc": (a, b) => b.price - a.price,
};

export function sortProducts(products, mode) {
  const compare = SORT_MODES[mode];
  const copy = [...products];
  return compare ? copy.sort(compare) : copy;
}

// A bag is an array of { id, quantity } lines. Every operation returns a new bag.
export function addToBag(bag, id) {
  return bag.some((line) => line.id === id)
    ? bag.map((line) => (line.id === id ? { ...line, quantity: line.quantity + 1 } : line))
    : [...bag, { id, quantity: 1 }];
}

export function changeQuantity(bag, id, delta) {
  return bag
    .map((line) => (line.id === id ? { ...line, quantity: line.quantity + delta } : line))
    .filter((line) => line.quantity > 0);
}

export function bagCount(bag) {
  return bag.reduce((sum, line) => sum + line.quantity, 0);
}

export function bagTotal(bag, products) {
  return bag.reduce((sum, line) => {
    const product = products.find((p) => p.id === line.id);
    return product ? sum + product.price * line.quantity : sum;
  }, 0);
}

export function bagLabel(count) {
  return `Bag, ${count} ${count === 1 ? "item" : "items"}`;
}
