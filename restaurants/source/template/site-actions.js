// Registers the restaurant page's one action with the agent runtime: a read of its facts.
// It wraps App.page, the page object restaurant.js exports, imported by the same URL
// index.html loads it from.
import { App } from "./restaurant.js";

/**
 * The page's actions.
 */
class SiteActions {
  /**
   * Register every site action with the runtime.
   *
   * :param actions: The runtime registry facade with a register(definition) method.
   */
  static registerActions(actions) {
    actions.register(SiteActions.readInfoAction());
  }

  /**
   * The read of the restaurant's facts.
   *
   * :return: The action definition.
   */
  static readInfoAction() {
    return {
      name: "get_restaurant_info",
      description: "Read this restaurant's branches and hours, its menu with prices, each dish's ingredients, allergens and spice level, what is out of stock today, kitchen notes, offers, and the link where it takes orders online. Changes nothing. Call it before answering any question about the restaurant.",
      effect: "read",
      inputSchema: { type: "object", properties: {}, additionalProperties: false },
      execute: SiteActions.readInfo,
    };
  }

  /**
   * Read the facts through the page.
   *
   * :return: The facts.
   */
  static readInfo() {
    return App.page.getInfo();
  }
}

export const registerActions = SiteActions.registerActions;
