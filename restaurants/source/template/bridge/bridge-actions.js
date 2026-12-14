// The action this site shares with other agent sites, through its action bridge. The
// bridge frame has no page, so it builds the facts from the shared data, as the page does.
// The read has the name the page's own action has (site-actions.js), so the network's
// instructions fit both.
import { RestaurantInfo } from "../js/info.js";

/**
 * Shares the read of the restaurant's public facts.
 */
class BridgeActions {
  /**
   * Every site may call it: it returns only what the public page shows (menu, prices,
   * ingredients, allergens, hours), and nothing about a visitor.
   */
  static EVERY_SITE = ["*"];

  /**
   * Register the shared read with the bridge's registry.
   *
   * :param actions: The runtime registry facade with a register(definition) method.
   */
  static registerActions(actions) {
    actions.register({
      name: "get_restaurant_info",
      description: "Read this restaurant's branches and hours, its menu with prices, each dish's ingredients, allergens and spice level, what is out of stock today, kitchen notes, offers, and the link where it takes orders online. Changes nothing. Call it before answering any question about the restaurant.",
      effect: "read",
      availability: "bridge",
      callerOrigins: BridgeActions.EVERY_SITE,
      inputSchema: { type: "object", properties: {}, additionalProperties: false },
      execute: RestaurantInfo.read,
    });
  }
}

export const registerActions = BridgeActions.registerActions;
