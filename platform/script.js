// Tiffin Relay's page: the delivery address, restaurants, a branch's menu, the cart across
// restaurants, checkout and the latest orders. Every operation goes through App.page, so
// the page's buttons and the assistant's actions (site-actions.js) share one set of rules
// in js/store.js.
import { AREAS, FEES, PAYMENT_METHODS, RESTAURANTS, SAVED_ADDRESSES } from "./js/data.js";
import { Format, OrderStore } from "./js/store.js";
import { PaymentDialog } from "./js/payment-dialog.js";

/**
 * The page object: one OrderStore, and the code that shows it on the page.
 */
class SitePage {
  /**
   * Create the store, connect the page's controls and show the first state.
   */
  constructor() {
    // Tests pin the clock with globalThis.TIFFIN_RELAY_NOW before the page loads.
    this.store = new OrderStore(SitePage.clock);
    this.menuBranchId = null;
    this.el = {};
    for (const id of SitePage.IDS) {
      this.el[id] = document.getElementById(id);
    }
    this.fillControls();
    this.connect();
    this.render();
  }

  /**
   * The ids of the page elements this code uses.
   */
  static IDS = [
    "address-select", "address-area", "address-line", "address-form", "address-new", "address-summary", "address-status",
    "scenario-clock", "scenario-reject",
    "restaurant-search", "restaurant-search-form", "restaurant-list",
    "menu-panel", "menu-title", "menu-branch", "menu-offers", "menu-status", "menu-items",
    "cart-empty", "cart-groups", "cart-issues", "cart-hints", "cart-platform-fee", "cart-total", "payment-method", "pay-button", "cart-status",
    "receipt", "receipt-title", "receipt-summary", "receipt-orders",
  ];

  /**
   * The current time, or the pinned test time.
   *
   * :return: A Date.
   */
  static clock() {
    return globalThis.TIFFIN_RELAY_NOW ? new Date(globalThis.TIFFIN_RELAY_NOW) : new Date();
  }

  // ---- Operations (the assistant's actions call these) -----------------------------

  /**
   * Read the session: clock, address, cart, latest checkout and demo settings.
   *
   * :return: Plain JSON data.
   */
  getState() {
    return structuredClone(this.store.sessionState());
  }

  /**
   * Find restaurants by name or dish. Changes nothing.
   *
   * :param query: A restaurant name or dish.
   * :param branchHint: Optional area words for the branch.
   * :return: The matches and what to do next.
   */
  findRestaurants(query, branchHint) {
    return structuredClone(this.store.findRestaurants(query, branchHint || ""));
  }

  /**
   * Read a branch's menu, and match a dish. Changes nothing.
   *
   * :param branchId: The branch id.
   * :param itemQuery: Optional dish name.
   * :return: The menu, or a refusal.
   */
  getMenu(branchId, itemQuery) {
    return structuredClone(this.store.getMenu(branchId, itemQuery || ""));
  }

  /**
   * Change the delivery address and show it.
   *
   * :param request: {savedAddressId} or {areaId, line}.
   * :return: The new address and cart, or a refusal.
   */
  setAddress(request) {
    const result = this.store.setAddress(request);
    if (result.ok) {
      this.el["address-status"].textContent = "";
      this.render();
    }
    return structuredClone(result);
  }

  /**
   * Add an item to the cart and show the cart.
   *
   * :param request: {branchId, itemId, quantity, variantId?, addOnIds?}.
   * :return: The cart, or a refusal.
   */
  addItem(request) {
    const result = this.store.addItem(request);
    if (result.ok) {
      this.el["cart-status"].textContent = `Added ${result.added}.`;
      this.render();
    }
    return structuredClone(result);
  }

  /**
   * Set exact quantities of cart lines; 0 removes a line.
   *
   * :param changes: [{lineId, quantity}].
   * :return: The cart, or a refusal.
   */
  setQuantities(changes) {
    const result = this.store.setQuantities(changes);
    if (result.ok) {
      this.el["cart-status"].textContent = "Cart updated.";
      this.render();
    }
    return structuredClone(result);
  }

  /**
   * Check that the cart can be paid for as seen. Changes nothing.
   *
   * :param request: {expectedVersion, expectedTotalPaise, paymentMethod}.
   * :return: The check.
   */
  checkOrder(request) {
    return structuredClone(this.store.checkOrder(request));
  }

  /**
   * Place the orders after the visitor approved the payment, and show the receipt.
   *
   * :param request: {expectedVersion, expectedTotalPaise, paymentMethod}.
   * :return: The checkout receipt, or a refusal.
   */
  placeOrder(request) {
    const result = this.store.placeOrder(request);
    if (result.ok) {
      this.el["cart-status"].textContent = "";
      this.render();
      this.renderReceipt(result.checkout);
    }
    return structuredClone(result);
  }

  /**
   * Change a demo scenario.
   *
   * :param name: "clock" or "reject".
   * :param value: The setting.
   * :return: {ok} or a refusal.
   */
  setScenario(name, value) {
    const result = this.store.setScenario(name, value);
    this.render();
    return result;
  }

  // ---- Page controls ---------------------------------------------------------------

  /**
   * Fill the page's selects: saved addresses, areas, demo scenarios and payment methods.
   */
  fillControls() {
    const select = this.el["address-select"];
    for (const address of SAVED_ADDRESSES) {
      select.append(new Option(`${address.label} — ${AREAS[address.areaId].name}`, address.id));
    }
    select.append(new Option("Another address…", "new"));
    for (const [id, area] of Object.entries(AREAS)) {
      this.el["address-area"].append(new Option(`${area.name} (${area.pincode})`, id));
    }
    for (const [value, label] of Object.entries(OrderStore.CLOCK_MODES)) {
      this.el["scenario-clock"].append(new Option(label, value));
    }
    for (const [value, label] of Object.entries(OrderStore.REJECT_MODES)) {
      this.el["scenario-reject"].append(new Option(label, value));
    }
    for (const [value, method] of Object.entries(PAYMENT_METHODS)) {
      this.el["payment-method"].append(new Option(method.label, value));
    }
  }

  /**
   * Connect the page's own controls to the operations.
   */
  connect() {
    this.el["address-select"].addEventListener("change", this.onAddressSelect.bind(this));
    this.el["address-form"].addEventListener("submit", this.onAddressSubmit.bind(this));
    this.el["scenario-clock"].addEventListener("change", this.onScenario.bind(this, "clock"));
    this.el["scenario-reject"].addEventListener("change", this.onScenario.bind(this, "reject"));
    this.el["restaurant-search-form"].addEventListener("submit", this.onSearch.bind(this));
    this.el["pay-button"].addEventListener("click", this.onPay.bind(this));
  }

  /**
   * Use a saved address, or show the fields for another one.
   */
  onAddressSelect() {
    const value = this.el["address-select"].value;
    this.el["address-new"].hidden = value !== "new";
    if (value !== "new") {
      this.setAddress({ savedAddressId: value });
    }
  }

  /**
   * Save another address from the area and street fields.
   *
   * :param event: The submit event.
   */
  onAddressSubmit(event) {
    event.preventDefault();
    const result = this.setAddress({ areaId: this.el["address-area"].value, line: this.el["address-line"].value });
    if (!result.ok) {
      this.el["address-status"].textContent = result.reason;
    }
  }

  /**
   * Change a demo scenario from its select.
   *
   * :param name: "clock" or "reject".
   */
  onScenario(name) {
    this.setScenario(name, this.el[`scenario-${name}`].value);
  }

  /**
   * Show the restaurants that match the search box.
   *
   * :param event: The submit event.
   */
  onSearch(event) {
    event.preventDefault();
    this.renderRestaurants();
  }

  /**
   * Check the cart and open the payment dialog for the page's own Pay button.
   */
  onPay() {
    const cart = this.store.cartState();
    const request = { expectedVersion: cart.version, expectedTotalPaise: cart.grandTotalPaise, paymentMethod: this.el["payment-method"].value };
    const check = this.store.checkOrder(request);
    if (!check.ok) {
      this.el["cart-status"].textContent = check.reason;
      return;
    }
    const content = SitePage.paymentContent(check, request);
    new Promise(PaymentDialog.open.bind(null, content)).then(this.afterPay.bind(this, request));
  }

  /**
   * Place the orders when the visitor approved the payment.
   *
   * :param request: The checked request.
   * :param approved: The dialog's answer.
   */
  afterPay(request, approved) {
    if (!approved) {
      this.el["cart-status"].textContent = "Payment not made. Nothing was ordered.";
      return;
    }
    const result = this.placeOrder(request);
    if (!result.ok) {
      this.el["cart-status"].textContent = result.reason;
    }
  }

  /**
   * What the payment dialog says for a checked cart.
   *
   * :param check: A successful checkOrder() result.
   * :param request: The request it checked.
   * :return: The dialog content.
   */
  static paymentContent(check, request) {
    const count = check.cart.restaurants.length;
    const cod = check.payment.method === "cod";
    return {
      title: cod ? `Place ${count > 1 ? `${count} orders` : "this order"} for ${check.cart.grandTotal}?` : `Pay ${check.cart.grandTotal} and place ${count > 1 ? `${count} orders` : "the order"}?`,
      sentence: "This is a demo: the payment is simulated and no food is cooked or delivered. Each restaurant gets its own order and can still decline it; a declined order is refunded.",
      confirm: cod ? "Place the orders (pay on delivery)" : `Pay ${check.cart.grandTotal} (test)`,
      decline: "Don't pay",
      details: PaymentDialog.details(check),
      needsOtp: check.payment.needsOtp,
      exact: `place_order\n${JSON.stringify(request, null, 2)}`,
    };
  }

  // ---- Rendering --------------------------------------------------------------------

  /**
   * Show the address, restaurants, open menu and cart.
   */
  render() {
    this.renderAddress();
    this.renderRestaurants();
    if (this.menuBranchId) {
      this.renderMenu(this.menuBranchId);
    }
    this.renderCart();
  }

  /**
   * Make an element with text.
   *
   * :param tag: The tag name.
   * :param text: The text, or "".
   * :param className: An optional class.
   * :return: The element.
   */
  static make(tag, text = "", className = "") {
    const element = document.createElement(tag);
    if (text) {
      element.textContent = text;
    }
    if (className) {
      element.className = className;
    }
    return element;
  }

  /**
   * Show the delivery address and whether the zone covers it.
   */
  renderAddress() {
    const address = this.store.addressState();
    const zone = address.inZone ? "inside the delivery zone" : "outside the delivery zone: no restaurant can deliver here";
    this.el["address-summary"].textContent = `Delivering to ${address.label}: ${address.line}, ${address.area} ${address.pincode} (${address.kmFromHsrLayout} km from HSR Layout, ${zone}).`;
    this.el["address-summary"].className = address.inZone ? "address-summary" : "address-summary warning";
    if (address.savedAddressId) {
      this.el["address-select"].value = address.savedAddressId;
      this.el["address-new"].hidden = true;
    }
    this.el["scenario-clock"].value = this.store.scenarios.clock;
    this.el["scenario-reject"].value = this.store.scenarios.reject;
  }

  /**
   * Show the restaurants that match the search box, or all of them.
   */
  renderRestaurants() {
    const query = String(this.el["restaurant-search"].value || "").trim();
    const list = this.el["restaurant-list"];
    let shown = [];
    if (query) {
      shown = this.store.findRestaurants(query).matches;
    } else {
      shown = RESTAURANTS.map((restaurant) => ({
        restaurantId: restaurant.id,
        name: restaurant.name,
        cuisine: restaurant.cuisine,
        rating: restaurant.rating,
        branches: restaurant.branches.map((branch) => this.store.branchState(restaurant, branch)).sort((a, b) => a.distanceKm - b.distanceKm),
      }));
    }
    const cards = [];
    for (const match of shown) {
      const card = SitePage.make("li", "", "restaurant-card");
      card.append(SitePage.make("h3", match.name), SitePage.make("p", `${match.cuisine} · ★ ${match.rating}`, "muted"));
      const branches = SitePage.make("ul", "", "branch-list");
      for (const branch of match.branches) {
        const row = SitePage.make("li", "", branch.canOrder ? "branch open" : "branch closed");
        const status = branch.canOrder ? `${branch.distanceKm} km · about ${branch.etaMinutes} min` : `${branch.distanceKm} km · ${branch.problem}`;
        row.append(SitePage.make("span", branch.area, "branch-area"), SitePage.make("span", status, "branch-status"));
        const button = SitePage.make("button", "Menu", "small");
        button.type = "button";
        button.addEventListener("click", this.showMenu.bind(this, branch.branchId));
        row.append(button);
        branches.append(row);
      }
      card.append(branches);
      cards.push(card);
    }
    if (!cards.length) {
      cards.push(SitePage.make("li", "No restaurant or dish matches that search.", "muted"));
    }
    list.replaceChildren(...cards);
  }

  /**
   * Open a branch's menu in the menu panel.
   *
   * :param branchId: The branch id.
   */
  showMenu(branchId) {
    this.menuBranchId = branchId;
    this.el["menu-status"].textContent = "";
    this.renderMenu(branchId);
    this.el["menu-panel"].hidden = false;
  }

  /**
   * Show a branch's menu with choices, add-ons and Add buttons.
   *
   * :param branchId: The branch id.
   */
  renderMenu(branchId) {
    const menu = this.store.getMenu(branchId);
    const { restaurant } = OrderStore.branch(branchId);
    this.el["menu-title"].textContent = restaurant.name;
    this.el["menu-branch"].textContent = `${menu.branch.area} · ${menu.branch.hours} · ${menu.branch.canOrder ? `delivers in about ${menu.branch.etaMinutes} min` : menu.branch.problem}`;
    this.el["menu-offers"].textContent = menu.offers.length ? `Offers: ${menu.offers.join(" · ")}` : "";
    const rows = [];
    for (const item of menu.items) {
      const row = SitePage.make("li", "", item.inStock ? "menu-item" : "menu-item sold-out");
      const title = SitePage.make("p", "", "menu-item-title");
      title.append(SitePage.make("span", item.veg ? "Veg" : "Non-veg", item.veg ? "veg-mark" : "nonveg-mark"), SitePage.make("strong", ` ${item.name}`), SitePage.make("span", ` · ${item.mustChoose ? `from ${item.price}` : item.price}`));
      row.append(title);
      if (!item.inStock) {
        row.append(SitePage.make("p", "Out of stock at this branch today.", "muted"));
        rows.push(row);
        continue;
      }
      const controls = SitePage.make("div", "", "menu-controls");
      let variant = null;
      if (item.mustChoose) {
        variant = SitePage.make("select");
        variant.setAttribute("aria-label", `${item.name}: ${item.mustChoose.label}`);
        for (const option of item.mustChoose.options) {
          variant.append(new Option(`${option.name} ${option.price}`, option.variantId));
        }
        controls.append(variant);
      }
      const addOnBoxes = [];
      for (const addOn of item.optionalAddOns || []) {
        const label = SitePage.make("label", "", "addon");
        const box = SitePage.make("input");
        box.type = "checkbox";
        box.value = addOn.addOnId;
        label.append(box, SitePage.make("span", ` ${addOn.name} ${addOn.price}`));
        addOnBoxes.push(box);
        controls.append(label);
      }
      const quantity = SitePage.make("input");
      quantity.type = "number";
      quantity.min = "1";
      quantity.max = String(FEES.maxQuantityPerLine);
      quantity.value = "1";
      quantity.setAttribute("aria-label", `${item.name}: quantity`);
      const add = SitePage.make("button", "Add", "small");
      add.type = "button";
      add.addEventListener("click", this.onAdd.bind(this, branchId, item.itemId, variant, addOnBoxes, quantity));
      controls.append(quantity, add);
      row.append(controls);
      rows.push(row);
    }
    this.el["menu-items"].replaceChildren(...rows);
  }

  /**
   * Add a menu item from the page's own controls.
   *
   * :param branchId: The branch id.
   * :param itemId: The item id.
   * :param variant: The choice select, or null.
   * :param addOnBoxes: The add-on checkboxes.
   * :param quantity: The quantity field.
   */
  onAdd(branchId, itemId, variant, addOnBoxes, quantity) {
    const request = {
      branchId: branchId,
      itemId: itemId,
      quantity: Number(quantity.value),
      addOnIds: addOnBoxes.filter((box) => box.checked).map((box) => box.value),
    };
    if (variant) {
      request.variantId = variant.value;
    }
    const result = this.addItem(request);
    this.el["menu-status"].textContent = result.ok ? `Added ${result.added}.` : result.reason;
  }

  /**
   * Show the cart grouped by restaurant, each with its bill, and the total.
   */
  renderCart() {
    const cart = this.store.cartState();
    this.el["cart-empty"].hidden = !cart.empty;
    const groups = [];
    for (const group of cart.restaurants) {
      const box = SitePage.make("li", "", "cart-group");
      box.append(SitePage.make("h3", `${group.restaurant} · ${group.area}`));
      const lines = SitePage.make("ul", "", "cart-lines");
      for (const line of group.lines) {
        const row = SitePage.make("li", "", "cart-line");
        row.append(SitePage.make("span", `${line.quantity} × ${line.name}`), SitePage.make("span", line.lineTotal, "amount"));
        const less = SitePage.make("button", "−", "small");
        less.type = "button";
        less.setAttribute("aria-label", `One less ${line.name}`);
        less.addEventListener("click", this.setQuantities.bind(this, [{ lineId: line.lineId, quantity: line.quantity - 1 }]));
        const more = SitePage.make("button", "+", "small");
        more.type = "button";
        more.setAttribute("aria-label", `One more ${line.name}`);
        more.addEventListener("click", this.setQuantities.bind(this, [{ lineId: line.lineId, quantity: Math.min(line.quantity + 1, FEES.maxQuantityPerLine) }]));
        row.append(less, more);
        lines.append(row);
      }
      box.append(lines);
      const bill = group.bill;
      const parts = [`Items ${bill.itemTotal}`];
      if (bill.offer) {
        parts.push(bill.freeItem ? `Free ${bill.freeItem} (${bill.offer})` : `Offer −${bill.discount} (${bill.offer})`);
      }
      parts.push(`Packaging ${bill.packaging}`, `Delivery ${bill.deliveryFee}`, `GST ${bill.gst}`, `Order total ${bill.total}`);
      box.append(SitePage.make("p", parts.join(" · "), "bill"));
      for (const problem of group.problems) {
        box.append(SitePage.make("p", problem, "warning"));
      }
      groups.push(box);
    }
    this.el["cart-groups"].replaceChildren(...groups);
    this.el["cart-issues"].textContent = cart.issues.length ? "Fix these before paying: remove the items, or ask the assistant for another branch." : "";
    this.el["cart-hints"].textContent = cart.offerHints.join(" ");
    this.el["cart-platform-fee"].textContent = cart.platformFee;
    this.el["cart-total"].textContent = cart.grandTotal;
    this.el["pay-button"].disabled = !cart.readyToPay;
  }

  /**
   * Show the receipt of the latest checkout: each restaurant's order and its status.
   *
   * :param checkout: The checkout record.
   */
  renderReceipt(checkout) {
    this.el["receipt"].hidden = false;
    this.el["receipt-title"].textContent = `Checkout ${checkout.checkoutId}`;
    const money = checkout.payOnDelivery !== Format.rupees(0) ? `Pay ${checkout.payOnDelivery} on delivery.` : `Paid ${checkout.paid} (simulated).`;
    const refund = checkout.refunded !== Format.rupees(0) ? ` Refunded ${checkout.refunded} (simulated).` : "";
    this.el["receipt-summary"].textContent = `${checkout.placedAt} · ${checkout.payment} · ${money}${refund} Deliver to ${checkout.deliverTo}.`;
    const rows = [];
    for (const order of checkout.orders) {
      const status = order.status === "accepted" ? `Accepted · arriving in about ${order.etaMinutes} min` : `Declined · ${order.reason}`;
      const row = SitePage.make("li", "", order.status === "accepted" ? "receipt-order" : "receipt-order declined");
      row.append(SitePage.make("strong", `${order.orderId} · ${order.restaurant} (${order.area})`), SitePage.make("p", `${order.items.join(", ")} · ${order.total}`), SitePage.make("p", status));
      rows.push(row);
    }
    this.el["receipt-orders"].replaceChildren(...rows);
  }
}

/**
 * The module's export: the one page object, created when the page loads.
 */
export class App {
  static page = new SitePage();
}
