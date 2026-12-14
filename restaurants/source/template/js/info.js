// Builds this restaurant's public facts from the shared data: branches and hours, the menu
// with prices, and the kitchen's ingredients, allergens and spice levels. The page, the
// assistant's read action and the action bridge all use it. It reads no page and changes
// nothing.
import { AREAS, RESTAURANTS } from "./data.js";
import { KITCHENS } from "./kitchen.js";
import { PLATFORM_PAGE, RESTAURANT_ID } from "./site-config.js";

/**
 * This restaurant's facts as plain data.
 */
export class RestaurantInfo {
  /**
   * Show "HH:MM" as a 12-hour time, such as "7:30 pm".
   *
   * :param text: The time.
   * :return: The time as text.
   */
  static clock(text) {
    const [hours, minutes] = text.split(":").map(Number);
    const twelve = hours % 12 === 0 ? 12 : hours % 12;
    return `${twelve}:${String(minutes).padStart(2, "0")} ${hours < 12 ? "am" : "pm"}`;
  }

  /**
   * Show a price in rupees.
   *
   * :param rupees: Whole rupees.
   * :return: Such as "₹1,299".
   */
  static rupees(rupees) {
    return `₹${rupees.toLocaleString("en-IN")}`;
  }

  /**
   * Everything a visitor or another site's assistant may read about this restaurant.
   *
   * :return: The restaurant's facts.
   */
  static read() {
    const restaurant = RESTAURANTS.find((candidate) => candidate.id === RESTAURANT_ID);
    const kitchen = KITCHENS[RESTAURANT_ID];
    return {
      restaurant: restaurant.name,
      cuisine: restaurant.cuisine,
      tagline: kitchen.tagline,
      kitchenNotes: kitchen.notes,
      branches: restaurant.branches.map((branch) => ({
        area: AREAS[branch.areaId].name,
        pincode: AREAS[branch.areaId].pincode,
        hours: branch.hours.map(([open, close]) => `${RestaurantInfo.clock(open)}–${RestaurantInfo.clock(close)}`).join(", "),
        takingOnlineOrders: branch.accepting,
      })),
      menu: restaurant.menu.map((item) => {
        const dish = kitchen.dishes[item.id] || {};
        const entry = {
          name: item.name,
          veg: item.veg,
          category: item.category,
          price: item.variants
            ? item.variants.options.map((option) => `${option.name} ${RestaurantInfo.rupees(option.price)}`).join(", ")
            : RestaurantInfo.rupees(item.price),
          ingredients: dish.ingredients || "Not listed.",
          allergens: dish.allergens || [],
          spice: dish.spice || "not listed",
        };
        if (item.addOns) {
          entry.addOns = item.addOns.map((addOn) => `${addOn.name} +${RestaurantInfo.rupees(addOn.price)}`);
        }
        const soldOut = (item.soldOut || []).map((branchId) => AREAS[restaurant.branches.find((branch) => branch.id === branchId).areaId].name);
        if (soldOut.length) {
          entry.outOfStockToday = soldOut;
        }
        return entry;
      }),
      offers: (restaurant.offers || []).map((offer) => offer.title),
      orderOnline: {
        platform: "Tiffin Relay",
        link: PLATFORM_PAGE,
        note: "This site does not take orders. Orders, delivery and live availability are on Tiffin Relay.",
      },
    };
  }
}
