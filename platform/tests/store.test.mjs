// Checks Tiffin Relay's ordering rules in js/store.js with amounts worked out by hand.
// Run: node --test "platform/tests/*.test.mjs"
import assert from "node:assert/strict";
import test from "node:test";
import { OrderStore } from "../js/store.js";

/**
 * A store whose clock reads a fixed time in India.
 *
 * :param ist: The time in India, such as "2026-12-14T13:30".
 * :return: The store, delivering to the home address in HSR Layout Sector 2.
 */
function storeAt(ist) {
  const utc = new Date(`${ist}:00+05:30`);
  return new OrderStore(() => utc);
}

const LUNCH = "2026-12-14T13:30";

test("search resolves a named branch, asks for a choice when several deliver, and says why none can", () => {
  const store = storeAt(LUNCH);
  assert.equal(store.findRestaurants("Nawab's").decision.status, "choose_branch");
  assert.deepEqual(store.findRestaurants("nawabs dum biryani", "HSR").decision, {
    status: "one_branch",
    branchId: "ndb_hsr2",
    message: "Use Nawab's Dum Biryani, HSR Layout Sector 2.",
  });
  // A typo still finds it.
  assert.equal(store.findRestaurants("Nawaab biriyani", "Koramangala").decision.branchId, "ndb_kor5");
  // Two restaurants share the word "Udupi".
  assert.equal(store.findRestaurants("Udupi").decision.status, "choose_restaurant");
  // A dish with no restaurant lists the restaurants that serve it.
  const pizza = store.findRestaurants("pizza");
  assert.equal(pizza.decision.status, "dish_at_restaurants");
  assert.equal(pizza.matches[0].name, "Pizzeria Forno Rosso");
  // One branch is paused, so the other is used without asking.
  assert.equal(store.findRestaurants("Coastal Catch").decision.branchId, "cc_bell");
  // Too far: Indiranagar is 6.8 km from home, and the branch delivers up to 6 km.
  const sushi = store.findRestaurants("Sushi Ronin");
  assert.equal(sushi.decision.status, "no_branch_can_order");
  assert.equal(sushi.matches[0].branches[0].problem, "This branch delivers up to 6 km, and HSR Layout Sector 2 is 6.8 km away.");
  assert.equal(store.findRestaurants("Totally Unknown Eatery").decision.status, "no_match");
});

test("menu matching asks which dish when several match, and reports a dish out of stock", () => {
  const store = storeAt(LUNCH);
  assert.equal(store.getMenu("ndb_hsr2", "biryani").itemDecision.status, "choose_item");
  assert.equal(store.getMenu("ndb_hsr2", "chicken biryani").itemDecision.itemId, "ndb_chicken_dum");
  assert.equal(store.getMenu("ndb_bom", "mutton biryani").itemDecision.status, "sold_out");
  assert.equal(store.getMenu("ndb_hsr2", "sushi").itemDecision.status, "no_match");
  assert.equal(store.getMenu("nope").ok, false);
});

test("opening hours: split shifts, past midnight, and last orders 20 minutes before closing", () => {
  const guntur = OrderStore.branch("gmm_bom").branch;
  assert.deepEqual(OrderStore.openState(guntur, 16 * 60), { open: false, closesAt: null, opensAt: 19 * 60, opensTomorrow: false });
  const nawab = OrderStore.branch("ndb_hsr2").branch;
  assert.equal(OrderStore.openState(nawab, 15).open, true);
  assert.equal(OrderStore.openState(nawab, 45).open, false);
  assert.equal(OrderStore.openState(nawab, 45).opensAt, 11 * 60);
  // 12:15 am: open, but closing at 12:30 am, so no more orders.
  const late = storeAt("2026-12-15T00:15");
  const state = late.branchState(OrderStore.branch("ndb_hsr2").restaurant, nawab);
  assert.equal(state.openNow, true);
  assert.equal(state.problem, "Closing at 12:30 am; it stops taking orders 20 minutes before.");
  // 8:00 pm: Guntur's evening shift is open.
  const evening = storeAt("2026-12-14T20:00");
  assert.equal(evening.branchState(OrderStore.branch("gmm_bom").restaurant, guntur).canOrder, true);
  // The simulated clock overrides the real one.
  const store = storeAt(LUNCH);
  store.setScenario("clock", "03:30");
  assert.equal(store.findRestaurants("Udupi Tiffin Corner").matches[0].branches[0].problem, "Closed now. Opens at 7:00 am.");
});

test("adding to the cart needs the required choice, refuses stock-outs and keeps one branch per restaurant", () => {
  const store = storeAt(LUNCH);
  const missing = store.addItem({ branchId: "ndb_hsr2", itemId: "ndb_chicken_dum", quantity: 2 });
  assert.equal(missing.ok, false);
  assert.equal(missing.field, "variantId");
  assert.equal(store.version, 0);
  const soldOut = store.addItem({ branchId: "utc_hsr1", itemId: "utc_pongal", quantity: 1 });
  assert.equal(soldOut.reason, "Ven Pongal is out of stock at Udupi Tiffin Corner, HSR Layout Sector 1 today. The Koramangala 6th Block and BTM Layout 2nd Stage branches have it and deliver here.");
  assert.equal(store.addItem({ branchId: "utc_hsr1", itemId: "utc_masala_dosa", quantity: 1, addOnIds: ["no_such"] }).field, "addOnIds");
  assert.equal(store.addItem({ branchId: "utc_hsr1", itemId: "ndb_chicken_dum", quantity: 1 }).field, "itemId");
  assert.equal(store.addItem({ branchId: "ndb_hsr2", itemId: "ndb_chicken_dum", quantity: 21, variantId: "full" }).field, "quantity");
  assert.equal(store.addItem({ branchId: "ndb_hsr2", itemId: "ndb_chicken_dum", quantity: 2, variantId: "full" }).ok, true);
  // The same line again adds to its quantity, with add-ons in any order.
  store.addItem({ branchId: "utc_hsr1", itemId: "utc_masala_dosa", quantity: 1, addOnIds: ["ghee", "extra_chutney"] });
  store.addItem({ branchId: "utc_hsr1", itemId: "utc_masala_dosa", quantity: 1, addOnIds: ["extra_chutney", "ghee"] });
  assert.equal(store.cartState().restaurants[1].lines[0].quantity, 2);
  const otherBranch = store.addItem({ branchId: "ndb_kor5", itemId: "ndb_veg_dum", quantity: 1, variantId: "half" });
  assert.equal(otherBranch.ok, false);
  assert.match(otherBranch.reason, /already has Nawab's Dum Biryani from its HSR Layout Sector 2 branch/);
  // Up to four restaurants in one checkout.
  store.addItem({ branchId: "kcc_hsr2", itemId: "kcc_masala_chai", quantity: 2 });
  store.addItem({ branchId: "fp_hsr2", itemId: "fp_mosambi", quantity: 1 });
  const fifth = store.addItem({ branchId: "gbs_hsr1", itemId: "gbs_greek", quantity: 1 });
  assert.equal(fifth.reason, "One checkout can have up to 4 restaurants.");
});

test("each restaurant's bill: best offer, packaging, delivery by distance and 5% GST", () => {
  const store = storeAt(LUNCH);
  store.addItem({ branchId: "ndb_hsr2", itemId: "ndb_chicken_dum", quantity: 2, variantId: "full" });
  store.addItem({ branchId: "utc_hsr1", itemId: "utc_masala_dosa", quantity: 3, addOnIds: ["extra_chutney"] });
  const cart = store.cartState();
  // Nawab's: 2 × ₹349 = ₹698. 20% is ₹139.60, capped at ₹100, which beats a free ₹45 cola.
  // GST 5% of ₹598 = ₹29.90; packaging 2 × ₹20; 0.2 km, so delivery ₹25.
  assert.deepEqual(cart.restaurants[0].bill, {
    itemTotal: "₹698", offer: "20% off up to ₹100 on orders above ₹349", freeItem: null, discount: "₹100",
    packaging: "₹40", deliveryFee: "₹25", gst: "₹29.90", total: "₹692.90", totalPaise: 69290,
  });
  // Udupi: 3 × (₹90 + ₹15) = ₹315, ₹40 off, GST 5% of ₹275 = ₹13.75, packaging ₹30,
  // 1.0 km, delivery ₹25.
  assert.equal(cart.restaurants[1].bill.total, "₹343.75");
  // ₹692.90 + ₹343.75 + ₹6 platform fee.
  assert.equal(cart.grandTotal, "₹1,042.65");
  assert.equal(cart.grandTotalPaise, 104265);
  assert.equal(cart.readyToPay, true);
});

test("delivery fee: ₹25 up to 3 km, then ₹7 for each started km", () => {
  assert.equal(OrderStore.deliveryFeePaise(0), 2500);
  assert.equal(OrderStore.deliveryFeePaise(3), 2500);
  assert.equal(OrderStore.deliveryFeePaise(3.01), 3200);
  assert.equal(OrderStore.deliveryFeePaise(4), 3200);
  assert.equal(OrderStore.deliveryFeePaise(4.01), 3900);
});

test("a free item offer and the hints for offers within reach", () => {
  const store = storeAt(LUNCH);
  store.addItem({ branchId: "fr_bell", itemId: "fr_margherita", quantity: 1, variantId: "large" });
  store.addItem({ branchId: "fr_bell", itemId: "fr_pepperoni", quantity: 1, variantId: "regular" });
  const bill = store.cartState().restaurants[0].bill;
  // ₹499 + ₹399 = ₹898, over ₹799: a free garlic bread, no discount.
  assert.equal(bill.freeItem, "Garlic Bread");
  assert.equal(bill.discount, "₹0");
  const small = storeAt(LUNCH);
  small.addItem({ branchId: "ndb_hsr2", itemId: "ndb_chicken_dum", quantity: 1, variantId: "half" });
  assert.deepEqual(small.cartState().offerHints, [
    "Add ₹400 more from Nawab's Dum Biryani for: Free cola on orders above ₹599.",
    "Add ₹150 more from Nawab's Dum Biryani for: 20% off up to ₹100 on orders above ₹349.",
  ]);
});

test("checkout refuses a changed cart or total, an address outside the zone and a closed kitchen", () => {
  const store = storeAt(LUNCH);
  assert.equal(store.checkOrder({ expectedVersion: 0, expectedTotalPaise: 0, paymentMethod: "upi" }).field, "cart");
  store.addItem({ branchId: "utc_hsr1", itemId: "utc_idli_vada", quantity: 2 });
  const cart = store.cartState();
  const ok = { expectedVersion: cart.version, expectedTotalPaise: cart.grandTotalPaise, paymentMethod: "upi" };
  assert.equal(store.checkOrder(ok).ok, true);
  assert.equal(store.checkOrder({ ...ok, expectedVersion: cart.version - 1 }).field, "expectedVersion");
  assert.equal(store.checkOrder({ ...ok, expectedTotalPaise: 1 }).field, "expectedTotalPaise");
  assert.equal(store.checkOrder({ ...ok, paymentMethod: "bitcoin" }).field, "paymentMethod");
  store.setAddress({ savedAddressId: "friend" });
  const away = store.checkOrder({ ...ok, expectedVersion: store.version });
  assert.equal(away.field, "address");
  store.setAddress({ savedAddressId: "home" });
  store.setScenario("clock", "03:30");
  const closed = store.checkOrder({ ...ok, expectedVersion: store.version });
  assert.equal(closed.field, "cart");
  assert.match(closed.reason, /Closed now/);
});

test("a declined order is refunded and its items stay in the cart; cash on delivery charges nothing now", () => {
  const store = storeAt(LUNCH);
  store.addItem({ branchId: "ndb_hsr2", itemId: "ndb_chicken_dum", quantity: 2, variantId: "full" });
  store.addItem({ branchId: "utc_hsr1", itemId: "utc_masala_dosa", quantity: 3, addOnIds: ["extra_chutney"] });
  store.setScenario("reject", "first");
  const cart = store.cartState();
  const result = store.placeOrder({ expectedVersion: store.version, expectedTotalPaise: cart.grandTotalPaise, paymentMethod: "upi" });
  assert.equal(result.ok, true);
  const checkout = result.checkout;
  assert.equal(checkout.checkoutId, "TR-20261214-001");
  assert.deepEqual(checkout.orders.map((order) => order.status), ["declined", "accepted"]);
  // Charged: Udupi ₹343.75 + platform ₹6. Refunded: Nawab's ₹692.90.
  assert.equal(checkout.paid, "₹349.75");
  assert.equal(checkout.refunded, "₹692.90");
  assert.equal(checkout.orders[1].etaMinutes, 29);
  // Nawab's items stay in the cart for the visitor to decide.
  assert.deepEqual(result.cart.restaurants.map((group) => group.branchId), ["ndb_hsr2"]);

  store.setScenario("reject", "none");
  const next = store.cartState();
  const cod = store.placeOrder({ expectedVersion: store.version, expectedTotalPaise: next.grandTotalPaise, paymentMethod: "cod" });
  assert.equal(cod.checkout.checkoutId, "TR-20261214-002");
  assert.equal(cod.checkout.paid, "₹0");
  // ₹692.90 + ₹6 platform fee, paid in cash.
  assert.equal(cod.checkout.payOnDelivery, "₹698.90");
  assert.equal(cod.cart.empty, true);

  const all = storeAt(LUNCH);
  all.addItem({ branchId: "utc_hsr1", itemId: "utc_idli_vada", quantity: 1 });
  all.setScenario("reject", "all");
  const total = all.cartState().grandTotalPaise;
  const declined = all.placeOrder({ expectedVersion: all.version, expectedTotalPaise: total, paymentMethod: "card" }).checkout;
  assert.equal(declined.paid, "₹0");
  assert.equal(declined.refunded, all.cartState().grandTotal);
});

test("a new address must name an area and a street line", () => {
  const store = storeAt(LUNCH);
  assert.equal(store.setAddress({ areaId: "kor_5", line: "No" }).field, "line");
  assert.equal(store.setAddress({ areaId: "mars", line: "Crater 1" }).field, "areaId");
  assert.equal(store.setAddress({ savedAddressId: "nope" }).field, "savedAddressId");
  const moved = store.setAddress({ areaId: "kor_5", line: "  12, 80 Feet Road  " });
  assert.equal(moved.address.line, "12, 80 Feet Road");
  assert.equal(moved.address.inZone, true);
});
