// Registers Tiffin Relay's operations with the agent runtime.
// agent-manifest.json loads this module through "actions.module". Only the names in
// "actions.agentTools" become model tools, called website_<name>, for the agents whose
// "tools" list them.
//
// Each action wraps a method on App.page, the page object script.js exports, so the
// assistant and the page's own controls share one set of rules (js/store.js). This module
// imports script.js by the same URL index.html loads it from, so both use the same state.
import { App } from "./script.js";
import { AREAS, SAVED_ADDRESSES } from "./js/data.js";
import { OrderStore } from "./js/store.js";

/**
 * Describes the delivery page's operations as actions the agents can call.
 *
 * The runtime checks arguments against inputSchema before execute runs, and asks the
 * visitor to confirm "irreversible" actions first. Operations refuse bad input by
 * returning {ok: false, reason, field} and change nothing then.
 */
class SiteActions {
  /**
   * Register every site action with the runtime.
   *
   * :param actions: The runtime registry facade with a register(definition) method.
   */
  static registerActions(actions) {
    actions.register(SiteActions.getSessionAction());
    actions.register(SiteActions.setAddressAction());
    actions.register(SiteActions.findRestaurantsAction());
    actions.register(SiteActions.getMenuAction());
    actions.register(SiteActions.addToCartAction());
    actions.register(SiteActions.updateCartAction());
    actions.register(SiteActions.placeOrderAction());
  }

  /**
   * The read of the whole session.
   *
   * :return: The action definition.
   */
  static getSessionAction() {
    return {
      name: "get_session",
      description: "Read today's date and time (India), the delivery address and whether the zone covers it, saved addresses, payment methods and the default, the cart grouped by restaurant with each bill, problems, offers, version and grandTotalPaise, the latest checkout with each restaurant's order status, and the demo settings. Changes nothing. Call it at the start of each turn that needs any of these: the visitor can also use the page.",
      effect: "read",
      inputSchema: { type: "object", properties: {}, additionalProperties: false },
      execute: SiteActions.getSession,
    };
  }

  /**
   * Read the session through the page.
   *
   * :return: The session.
   */
  static getSession() {
    return App.page.getState();
  }

  /**
   * The write that changes the delivery address.
   *
   * :return: The action definition.
   */
  static setAddressAction() {
    return {
      name: "set_delivery_address",
      description: "Call it only when the visitor asks to deliver somewhere else. Give savedAddressId for a saved address, or areaId and line for a new one. Returns the address (with inZone) and the cart, whose branches may now be too far: tell the visitor any cart problems.",
      effect: "write",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        properties: {
          savedAddressId: { type: "string", enum: SAVED_ADDRESSES.map((address) => address.id), description: "A saved address from website_get_session." },
          areaId: { type: "string", enum: Object.keys(AREAS), description: "The locality of a new address." },
          line: { type: "string", maxLength: 200, description: "House or flat number and street of a new address, as the visitor gave it." },
        },
      },
      execute: SiteActions.setAddress,
    };
  }

  /**
   * Change the address through the page.
   *
   * :param args: The validated arguments.
   * :return: The new address and cart, or a refusal.
   */
  static setAddress(args) {
    return App.page.setAddress(args);
  }

  /**
   * The read that finds restaurants and branches.
   *
   * :return: The action definition.
   */
  static findRestaurantsAction() {
    return {
      name: "find_restaurants",
      description: "Find a restaurant by the name the visitor used (typos are fine), or restaurants that serve a dish. Returns matches with each branch's distance, hours, ETA, and canOrder or the problem (closed, too far, paused, outside the zone), plus decision.status: one_branch (use decision.branchId), choose_branch, choose_restaurant, dish_at_restaurants, no_branch_can_order or no_match. Follow decision.message. Changes nothing.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["query"],
        properties: {
          query: { type: "string", minLength: 2, maxLength: 80, description: "The restaurant name, or the dish when no restaurant was named." },
          branchHint: { type: "string", maxLength: 60, description: "The area the visitor named for the branch, such as HSR or Koramangala. Leave out if none." },
        },
      },
      execute: SiteActions.findRestaurants,
    };
  }

  /**
   * Search through the page.
   *
   * :param args: The validated arguments.
   * :return: The matches and decision.
   */
  static findRestaurants(args) {
    return App.page.findRestaurants(args.query, args.branchHint);
  }

  /**
   * The read of one branch's menu.
   *
   * :return: The action definition.
   */
  static getMenuAction() {
    return {
      name: "get_menu",
      description: "Read one branch's menu: item ids, prices, veg or not, stock, mustChoose (a required choice such as portion or size, with variantId values), optionalAddOns, and offers. With itemQuery, also returns itemDecision.status: one_item (use itemDecision.itemId), choose_item, sold_out or no_match. Changes nothing.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["branchId"],
        properties: {
          branchId: { type: "string", enum: OrderStore.branchIds(), description: "From website_find_restaurants." },
          itemQuery: { type: "string", maxLength: 80, description: "The dish as the visitor named it. Leave out to read the whole menu." },
        },
      },
      execute: SiteActions.getMenu,
    };
  }

  /**
   * Read the menu through the page.
   *
   * :param args: The validated arguments.
   * :return: The menu, or a refusal.
   */
  static getMenu(args) {
    return App.page.getMenu(args.branchId, args.itemQuery);
  }

  /**
   * The write that adds an item to the cart.
   *
   * :return: The action definition.
   */
  static addToCartAction() {
    return {
      name: "add_to_cart",
      description: "Call it only when the visitor asks for the item, with ids from website_get_menu. Adds a quantity of one item from one branch to the visible cart and keeps the rest; one cart can hold several restaurants. Give variantId when the item has mustChoose. Returns the cart with its new version and suggestions (drinks or desserts from that branch), or ok false with a reason, such as a missing choice or an item out of stock.",
      effect: "write",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["branchId", "itemId", "quantity"],
        properties: {
          branchId: { type: "string", enum: OrderStore.branchIds(), description: "The branch, from website_find_restaurants." },
          // No enum here: about 150 item ids would cost every model call ~2,500 characters.
          // The site refuses an id that is not on the branch's menu, with its reason.
          itemId: { type: "string", maxLength: 40, description: "The item, from website_get_menu." },
          quantity: { type: "integer", minimum: 1, maximum: 20, description: "How many, as the visitor said (\"2 plates\" is 2)." },
          variantId: { type: "string", maxLength: 40, description: "The visitor's choice from the item's mustChoose options." },
          addOnIds: { type: "array", maxItems: 5, items: { type: "string", maxLength: 40 }, description: "Add-ons the visitor asked for, from optionalAddOns." },
        },
      },
      execute: SiteActions.addToCart,
    };
  }

  /**
   * Add through the page.
   *
   * :param args: The validated arguments.
   * :return: The cart, or a refusal.
   */
  static addToCart(args) {
    return App.page.addItem(args);
  }

  /**
   * The write that changes or removes cart lines.
   *
   * :return: The action definition.
   */
  static updateCartAction() {
    return {
      name: "update_cart",
      description: "Call it only when the visitor asks to change or remove items. Sets the exact quantity of each listed cart line (lineId from the cart); 0 removes it, and lines not listed stay. Checks every change before making any. Returns the cart with its new version, or ok false with a reason.",
      effect: "write",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["changes"],
        properties: {
          changes: {
            type: "array",
            minItems: 1,
            maxItems: 30,
            description: "One entry per line to change.",
            items: {
              type: "object",
              additionalProperties: false,
              required: ["lineId", "quantity"],
              properties: {
                lineId: { type: "string", maxLength: 10, description: "The cart line id, such as L3." },
                quantity: { type: "integer", minimum: 0, maximum: 20, description: "The new quantity; 0 removes the line." },
              },
            },
          },
        },
      },
      execute: SiteActions.updateCart,
    };
  }

  /**
   * Change quantities through the page.
   *
   * :param args: The validated arguments.
   * :return: The cart, or a refusal.
   */
  static updateCart(args) {
    return App.page.setQuantities(args.changes);
  }

  /**
   * The irreversible payment and order.
   *
   * :return: The action definition.
   */
  static placeOrderAction() {
    return {
      name: "place_order",
      description: "Pay for the whole cart and send one order to each restaurant in it. Use it when the visitor asked to order and the cart has no problems. In the turn you call it, first call website_get_session and wait for its result: pass its cart.version and cart.grandTotalPaise; results from earlier turns are not kept. Use the visitor's payment method, or defaultPaymentMethod. The browser shows the bill and the visitor approves the payment there; never ask them for an OTP, PIN or card number. Returns the checkout with each order's status: accepted (with ETA) or declined (with reason; its items stay in the cart and its share is refunded). The site refuses a stale version or total.",
      effect: "irreversible",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["expectedVersion", "expectedTotalPaise", "paymentMethod"],
        properties: {
          expectedVersion: { type: "integer", minimum: 0, description: "cart.version from website_get_session in this turn, or from a cart change made after it." },
          expectedTotalPaise: { type: "integer", minimum: 0, description: "cart.grandTotalPaise from the same result." },
          paymentMethod: { type: "string", enum: ["upi", "card", "cod"], description: "upi, card or cod (cash on delivery)." },
        },
      },
      execute: SiteActions.placeOrder,
    };
  }

  /**
   * Place the orders through the same operation the page's Pay button uses.
   *
   * :param args: The validated, visitor-approved arguments.
   * :return: The checkout, or a refusal.
   * :raises Error: Only on an unexpected failure; the runtime then reports "unknown".
   */
  static placeOrder(args) {
    return App.page.placeOrder(args);
  }
}

// The runtime calls the module's registerActions export.
export const registerActions = SiteActions.registerActions;
