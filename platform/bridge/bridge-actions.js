// The actions Tiffin Relay shares with other agent sites, through its action bridge. The
// bridge frame has no page and no visitor session, so each read runs on a fresh store,
// delivering to the default address in HSR Layout Sector 2. The reads have the names and
// input of the page's own actions (site-actions.js), so the network's instructions fit
// both. The cart, the address and ordering stay on Tiffin Relay's own page.
import { OrderStore } from "../js/store.js";

/**
 * Shares the restaurant search and menus with other agent sites.
 */
class BridgeActions {
  /**
   * Every site may call these reads: they return only what the public page shows
   * (restaurants, branches, hours, menus and prices), and nothing about a visitor.
   */
  static EVERY_SITE = ["*"];

  /**
   * Register the shared reads with the bridge's registry.
   *
   * :param actions: The runtime registry facade with a register(definition) method.
   */
  static registerActions(actions) {
    actions.register({
      name: "find_restaurants",
      description: "Find a restaurant near HSR Layout, Bengaluru by name (typos are fine), or restaurants that serve a dish. Returns each branch's distance from HSR Layout Sector 2, hours, ETA and whether it can take an order now, with decision.status and decision.message. Changes nothing.",
      effect: "read",
      availability: "bridge",
      callerOrigins: BridgeActions.EVERY_SITE,
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["query"],
        properties: {
          query: { type: "string", minLength: 2, maxLength: 80, description: "The restaurant name, or the dish when no restaurant was named." },
          branchHint: { type: "string", maxLength: 60, description: "The area named for the branch, such as HSR or Koramangala. Leave out if none." },
        },
      },
      execute: BridgeActions.findRestaurants,
    });
    actions.register({
      name: "get_menu",
      description: "Read one branch's menu: items, prices, veg or not, stock, required choices, add-ons and offers. With itemQuery, also returns itemDecision for that dish. Changes nothing.",
      effect: "read",
      availability: "bridge",
      callerOrigins: BridgeActions.EVERY_SITE,
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["branchId"],
        properties: {
          branchId: { type: "string", enum: OrderStore.branchIds(), description: "From find_restaurants." },
          itemQuery: { type: "string", maxLength: 80, description: "The dish as named. Leave out to read the whole menu." },
        },
      },
      execute: BridgeActions.getMenu,
    });
  }

  /**
   * Search on a fresh store.
   *
   * :param args: The validated arguments.
   * :return: The matches and decision.
   */
  static findRestaurants(args) {
    return new OrderStore().findRestaurants(args.query, args.branchHint || "");
  }

  /**
   * Read a menu on a fresh store.
   *
   * :param args: The validated arguments.
   * :return: The menu, or a refusal.
   */
  static getMenu(args) {
    return new OrderStore().getMenu(args.branchId, args.itemQuery || "");
  }
}

export const registerActions = BridgeActions.registerActions;
