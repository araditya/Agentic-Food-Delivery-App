// The restaurant's page: branches and hours, the menu with what is in each dish, and the
// kitchen's notes. It exports App.page, whose getInfo() the assistant's read action uses.
import { RestaurantInfo } from "./js/info.js";

/**
 * The page object: renders the restaurant's facts once.
 */
class RestaurantPage {
  /**
   * Show the facts on the page.
   */
  constructor() {
    this.render(RestaurantInfo.read());
  }

  /**
   * Read the restaurant's facts. Changes nothing.
   *
   * :return: Plain JSON data.
   */
  getInfo() {
    return RestaurantInfo.read();
  }

  /**
   * Make an element with text.
   *
   * :param tag: The tag.
   * :param text: The text.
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
   * Fill the branches, notes and menu.
   *
   * :param info: The restaurant's facts.
   */
  render(info) {
    const branches = info.branches.map((branch) => RestaurantPage.make("li", `${branch.area} (${branch.pincode}) · ${branch.hours}${branch.takingOnlineOrders ? "" : " · online orders paused today"}`));
    document.getElementById("branch-list").replaceChildren(...branches);
    const notes = info.kitchenNotes.map((note) => RestaurantPage.make("li", note));
    document.getElementById("kitchen-notes").replaceChildren(...notes);
    const rows = [];
    for (const dish of info.menu) {
      const row = RestaurantPage.make("li", "", "dish");
      const title = RestaurantPage.make("p", "", "dish-title");
      title.append(RestaurantPage.make("span", dish.veg ? "Veg" : "Non-veg", dish.veg ? "veg-mark" : "nonveg-mark"), RestaurantPage.make("strong", ` ${dish.name}`), RestaurantPage.make("span", ` · ${dish.price}`));
      row.append(title, RestaurantPage.make("p", dish.ingredients, "muted"));
      const allergens = dish.allergens.length ? dish.allergens.join(", ") : "none listed";
      row.append(RestaurantPage.make("p", `Allergens: ${allergens} · Spice: ${dish.spice}${dish.outOfStockToday ? ` · Out of stock today at ${dish.outOfStockToday.join(", ")}` : ""}`, "allergens"));
      rows.push(row);
    }
    document.getElementById("menu-list").replaceChildren(...rows);
    const order = document.getElementById("order-link");
    order.href = info.orderOnline.link;
  }
}

/**
 * The module's export: the one page object.
 */
export class App {
  static page = new RestaurantPage();
}
