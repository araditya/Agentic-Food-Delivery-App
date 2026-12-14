// Tiffin Relay's ordering rules, with no page code: the clock, the delivery address,
// restaurant and dish search, menus, the cart across restaurants, the bill, the checkout
// check and placing the orders. The page (script.js), the assistant's actions and the
// action bridge all call this one class, so they follow the same rules.
//
// Operations that the visitor gets wrong return {ok: false, reason, field} and change
// nothing. Amounts are kept in paise (integers) and shown in rupees.
import { AREAS, FEES, PAYMENT_METHODS, RESTAURANTS, SAVED_ADDRESSES, ZONE } from "./data.js";
import { PARTNER_SITES } from "./config.js";

/**
 * Formats amounts and distances for people and for the model.
 */
export class Format {
  /**
   * Format an amount in paise as rupees, such as "₹1,234.50", or "₹1,234" when whole.
   *
   * :param paise: The amount in paise.
   * :return: The amount in rupees.
   */
  static rupees(paise) {
    const sign = paise < 0 ? "-" : "";
    const abs = Math.abs(paise);
    const whole = Math.floor(abs / 100);
    const fraction = abs % 100;
    const grouped = whole.toLocaleString("en-IN");
    return fraction ? `${sign}₹${grouped}.${String(fraction).padStart(2, "0")}` : `${sign}₹${grouped}`;
  }

  /**
   * Format kilometres with one decimal, such as "2.4 km".
   *
   * :param km: The distance.
   * :return: The distance as text.
   */
  static km(km) {
    return `${km.toFixed(1)} km`;
  }
}

/**
 * Text matching for restaurant names and dishes, tolerant of case, punctuation and
 * small typos.
 */
export class Matcher {
  /**
   * Words that say nothing about which restaurant or dish is meant.
   */
  static FILLER = new Set(["the", "from", "restaurant", "hotel", "a", "an", "of", "and", "&", "co", "branch", "outlet", "near", "me", "please", "plate", "plates", "pcs", "order"]);

  /**
   * Split text into lowercase words without punctuation or filler words.
   *
   * :param text: Any text.
   * :return: The words.
   */
  static words(text) {
    return String(text || "")
      .toLowerCase()
      .replace(/['’]/g, "")
      .replace(/[^a-z0-9\s]/g, " ")
      .split(/\s+/)
      .filter((word) => word && !Matcher.FILLER.has(word));
  }

  /**
   * Edit distance between two words, for typo tolerance.
   *
   * :param a: One word.
   * :param b: The other word.
   * :return: The number of single-letter edits.
   */
  static distance(a, b) {
    const row = Array.from({ length: b.length + 1 }, (_, index) => index);
    for (let i = 1; i <= a.length; i += 1) {
      let previous = row[0];
      row[0] = i;
      for (let j = 1; j <= b.length; j += 1) {
        const saved = row[j];
        row[j] = Math.min(row[j] + 1, row[j - 1] + 1, previous + (a[i - 1] === b[j - 1] ? 0 : 1));
        previous = saved;
      }
    }
    return row[b.length];
  }

  /**
   * Tell whether a query word matches a word of a name: equal, a plural, or within one
   * typo (two for long words).
   *
   * :param query: The query word.
   * :param word: The name's word.
   * :return: True when they match.
   */
  static wordMatches(query, word) {
    if (query === word || `${query}s` === word || `${word}s` === query) {
      return true;
    }
    if (query.length >= 4 && word.startsWith(query)) {
      return true;
    }
    const allowed = query.length >= 6 ? 2 : query.length >= 4 ? 1 : 0;
    return allowed > 0 && Matcher.distance(query, word) <= allowed;
  }

  /**
   * Score how well a query matches a name, from 0 to 100.
   *
   * :param query: What the visitor typed.
   * :param name: A restaurant or dish name.
   * :return: 100 for the same words, 85 when every query word is in the name, lower for
   *   a partial match, 0 for none.
   */
  static score(query, name) {
    const queryWords = Matcher.words(query);
    const nameWords = Matcher.words(name);
    if (!queryWords.length || !nameWords.length) {
      return 0;
    }
    if (queryWords.join(" ") === nameWords.join(" ")) {
      return 100;
    }
    let found = 0;
    for (const queryWord of queryWords) {
      if (nameWords.some((word) => Matcher.wordMatches(queryWord, word))) {
        found += 1;
      }
    }
    if (found === queryWords.length) {
      // Every query word is in the name. A name with fewer extra words fits better.
      return 85 - Math.min(10, nameWords.length - found);
    }
    return Math.round((60 * found) / queryWords.length);
  }
}

/**
 * The visitor's ordering session: address, cart, checkouts and demo scenarios, with the
 * platform's rules.
 */
export class OrderStore {
  /**
   * The minutes before closing when a branch stops taking orders.
   */
  static LAST_ORDER_MINUTES = 20;

  /**
   * The demo clock settings: real time, or a fixed time of day today.
   */
  static CLOCK_MODES = {
    real: "Real time (India Standard Time)",
    "13:00": "Simulate 1:00 pm",
    "20:30": "Simulate 8:30 pm",
    "03:30": "Simulate 3:30 am",
  };

  /**
   * The demo scenarios for how restaurants answer when an order is placed.
   */
  static REJECT_MODES = {
    none: "Every restaurant accepts",
    first: "The first restaurant in the cart declines",
    all: "Every restaurant declines",
  };

  /**
   * Create a session with the home address, an empty cart and real time.
   *
   * :param clock: A function that returns the current Date. Tests pass a fixed one.
   */
  constructor(clock = () => new Date()) {
    this.clock = clock;
    this.address = { ...SAVED_ADDRESSES[0], savedAddressId: SAVED_ADDRESSES[0].id };
    this.lines = [];
    this.version = 0;
    this.nextLine = 1;
    this.nextCheckout = 1;
    this.checkouts = [];
    this.scenarios = { clock: "real", reject: "none" };
  }

  // ---- Lookups ----------------------------------------------------------------------

  /**
   * Find a restaurant by id.
   *
   * :param restaurantId: The restaurant id.
   * :return: The restaurant, or undefined.
   */
  static restaurant(restaurantId) {
    return RESTAURANTS.find((restaurant) => restaurant.id === restaurantId);
  }

  /**
   * Find a branch and its restaurant by branch id.
   *
   * :param branchId: The branch id.
   * :return: {restaurant, branch}, or null.
   */
  static branch(branchId) {
    for (const restaurant of RESTAURANTS) {
      const branch = restaurant.branches.find((candidate) => candidate.id === branchId);
      if (branch) {
        return { restaurant, branch };
      }
    }
    return null;
  }

  /**
   * Every branch id, for the actions' schemas.
   *
   * :return: The ids.
   */
  static branchIds() {
    return RESTAURANTS.flatMap((restaurant) => restaurant.branches.map((branch) => branch.id));
  }

  /**
   * Every menu item id, for the actions' schemas.
   *
   * :return: The ids.
   */
  static itemIds() {
    return RESTAURANTS.flatMap((restaurant) => restaurant.menu.map((item) => item.id));
  }

  /**
   * The name of a branch, such as "Nawab's Dum Biryani, HSR Layout Sector 2".
   *
   * :param restaurant: The restaurant.
   * :param branch: The branch.
   * :return: The name.
   */
  static branchName(restaurant, branch) {
    return `${restaurant.name}, ${AREAS[branch.areaId].name}`;
  }

  // ---- Clock ------------------------------------------------------------------------

  /**
   * Read the clock in India Standard Time, or the simulated time of day.
   *
   * :return: {date: "YYYY-MM-DD", dateText, minutes since midnight, time "HH:MM", simulated}.
   */
  now() {
    const ist = new Date(this.clock().getTime() + 330 * 60000);
    const date = ist.toISOString().slice(0, 10);
    const weekday = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][ist.getUTCDay()];
    const month = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][ist.getUTCMonth()];
    let minutes = ist.getUTCHours() * 60 + ist.getUTCMinutes();
    const simulated = this.scenarios.clock !== "real";
    if (simulated) {
      minutes = OrderStore.toMinutes(this.scenarios.clock);
    }
    return {
      date: date,
      dateText: `${weekday}, ${ist.getUTCDate()} ${month} ${ist.getUTCFullYear()}`,
      minutes: minutes,
      time: OrderStore.clockText(minutes),
      simulated: simulated,
    };
  }

  /**
   * Turn "HH:MM" into minutes since midnight. "00:00" as a closing time means midnight.
   *
   * :param text: The time.
   * :return: The minutes.
   */
  static toMinutes(text) {
    const [hours, minutes] = text.split(":").map(Number);
    return hours * 60 + minutes;
  }

  /**
   * Show minutes since midnight as a 12-hour time, such as "8:30 pm".
   *
   * :param minutes: Minutes since midnight (may be 1440 or more).
   * :return: The time.
   */
  static clockText(minutes) {
    const inDay = ((minutes % 1440) + 1440) % 1440;
    const hours = Math.floor(inDay / 60);
    const mins = inDay % 60;
    const suffix = hours < 12 ? "am" : "pm";
    const twelve = hours % 12 === 0 ? 12 : hours % 12;
    return `${twelve}:${String(mins).padStart(2, "0")} ${suffix}`;
  }

  /**
   * Describe a branch's hours, such as "11:30 am–3:30 pm, 7:00 pm–10:30 pm".
   *
   * :param branch: The branch.
   * :return: The hours as text.
   */
  static hoursText(branch) {
    return branch.hours
      .map(([open, close]) => `${OrderStore.clockText(OrderStore.toMinutes(open))}–${OrderStore.clockText(OrderStore.toMinutes(close))}`)
      .join(", ");
  }

  /**
   * Tell whether a branch is open at a time, when it closes and when it next opens.
   *
   * :param branch: The branch.
   * :param minutes: Minutes since midnight.
   * :return: {open, closesAt (minutes, may pass 1440), opensAt (minutes or null), opensTomorrow}.
   */
  static openState(branch, minutes) {
    let nextOpen = null;
    for (const [openText, closeText] of branch.hours) {
      const open = OrderStore.toMinutes(openText);
      let close = OrderStore.toMinutes(closeText);
      if (close <= open) {
        close += 1440;
      }
      // A range that runs past midnight also covers the early hours of the next day.
      for (const shift of [0, -1440]) {
        if (minutes >= open + shift && minutes < close + shift) {
          return { open: true, closesAt: close + shift, opensAt: null, opensTomorrow: false };
        }
      }
      if (open > minutes && (nextOpen === null || open < nextOpen)) {
        nextOpen = open;
      }
    }
    if (nextOpen === null) {
      const first = Math.min(...branch.hours.map(([openText]) => OrderStore.toMinutes(openText)));
      return { open: false, closesAt: null, opensAt: first, opensTomorrow: true };
    }
    return { open: false, closesAt: null, opensAt: nextOpen, opensTomorrow: false };
  }

  // ---- Address and distance -----------------------------------------------------------

  /**
   * Great-circle distance between two points.
   *
   * :param a: {lat, lng}.
   * :param b: {lat, lng}.
   * :return: The distance in km.
   */
  static distanceKm(a, b) {
    const rad = Math.PI / 180;
    const dLat = (b.lat - a.lat) * rad;
    const dLng = (b.lng - a.lng) * rad;
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
    return 2 * 6371 * Math.asin(Math.sqrt(h));
  }

  /**
   * Describe the delivery address and whether it is in the zone.
   *
   * :return: The address as plain data.
   */
  addressState() {
    const area = AREAS[this.address.areaId];
    const fromCenter = OrderStore.distanceKm(ZONE.center, area);
    return {
      savedAddressId: this.address.savedAddressId || null,
      label: this.address.label,
      line: this.address.line,
      area: area.name,
      areaId: this.address.areaId,
      pincode: area.pincode,
      inZone: fromCenter <= ZONE.radiusKm,
      kmFromHsrLayout: Number(fromCenter.toFixed(1)),
    };
  }

  /**
   * Change the delivery address to a saved one, or to an area and street line.
   *
   * :param request: {savedAddressId} or {areaId, line}.
   * :return: {ok: true, address, cart} or a refusal.
   */
  setAddress(request) {
    const { savedAddressId, areaId } = request;
    const line = typeof request.line === "string" ? request.line.trim() : "";
    let next = null;
    if (savedAddressId) {
      const saved = SAVED_ADDRESSES.find((address) => address.id === savedAddressId);
      if (!saved) {
        return { ok: false, reason: `There is no saved address "${savedAddressId}".`, field: "savedAddressId" };
      }
      next = { ...saved, savedAddressId: saved.id };
    } else {
      if (!areaId || !AREAS[areaId]) {
        return { ok: false, reason: "Choose a saved address, or an area from the list.", field: "areaId" };
      }
      if (line.length < 5) {
        return { ok: false, reason: "Give the house or flat number and street (at least 5 characters).", field: "line" };
      }
      if (line.length > 200) {
        return { ok: false, reason: "Keep the street line to 200 characters.", field: "line" };
      }
      next = { label: "New address", name: "Demo Visitor", areaId: areaId, line: line, savedAddressId: null };
    }
    this.address = next;
    this.version += 1;
    return { ok: true, address: this.addressState(), cart: this.cartState() };
  }

  // ---- Branches ---------------------------------------------------------------------

  /**
   * Describe whether a branch can take an order to the current address now.
   *
   * :param restaurant: The restaurant.
   * :param branch: The branch.
   * :return: The branch's distance, hours, delivery and whether it can take an order,
   *   with the reason when it cannot.
   */
  branchState(restaurant, branch) {
    const address = this.addressState();
    const area = AREAS[branch.areaId];
    const km = OrderStore.distanceKm(area, AREAS[this.address.areaId]);
    const now = this.now();
    const hours = OrderStore.openState(branch, now.minutes);
    let problem = null;
    if (!address.inZone) {
      problem = `Tiffin Relay does not deliver to ${address.area} yet: it is outside the ${ZONE.radiusLabel} zone around HSR Layout.`;
    } else if (km > branch.radiusKm) {
      problem = `This branch delivers up to ${branch.radiusKm} km, and ${address.area} is ${Format.km(km)} away.`;
    } else if (!branch.accepting) {
      problem = branch.pausedReason || "This branch is not taking orders right now.";
    } else if (!hours.open) {
      problem = `Closed now. Opens at ${OrderStore.clockText(hours.opensAt)}${hours.opensTomorrow ? " tomorrow" : ""}.`;
    } else if (hours.closesAt - now.minutes <= OrderStore.LAST_ORDER_MINUTES) {
      problem = `Closing at ${OrderStore.clockText(hours.closesAt)}; it stops taking orders ${OrderStore.LAST_ORDER_MINUTES} minutes before.`;
    }
    return {
      branchId: branch.id,
      restaurant: restaurant.name,
      area: area.name,
      distanceKm: Number(km.toFixed(1)),
      hours: OrderStore.hoursText(branch),
      openNow: hours.open,
      canOrder: problem === null,
      problem: problem,
      etaMinutes: problem === null ? OrderStore.eta(branch, km) : null,
    };
  }

  /**
   * Estimate delivery time: kitchen time, about 4 minutes a km, and 8 minutes for pickup.
   *
   * :param branch: The branch.
   * :param km: The distance.
   * :return: Minutes.
   */
  static eta(branch, km) {
    return branch.prepMinutes + Math.ceil(km * 4) + 8;
  }

  // ---- Search -----------------------------------------------------------------------

  /**
   * Find restaurants by name, or by a dish they serve, and say what to do next.
   *
   * :param query: A restaurant name or a dish, as the visitor said it.
   * :param branchHint: Optional words for the branch the visitor named, such as "HSR"
   *   or "Koramangala".
   * :return: {query, decision, matches}: decision.status is one of one_branch,
   *   choose_branch, choose_restaurant, dish_at_restaurants, no_branch_can_order or
   *   no_match, with what to do.
   */
  findRestaurants(query, branchHint = "") {
    const matches = [];
    for (const restaurant of RESTAURANTS) {
      const nameScore = Matcher.score(query, restaurant.name);
      // A dish matches on its name, or on its menu section and the restaurant's cuisine,
      // so "pizza" finds the pizzeria's Margherita.
      const dishes = restaurant.menu
        .filter((item) => Matcher.score(query, item.name) >= 75 || Matcher.score(query, `${item.category} ${restaurant.cuisine}`) >= 75)
        .map((item) => item.name);
      if (nameScore < 50 && !dishes.length) {
        continue;
      }
      let branches = restaurant.branches.map((branch) => this.branchState(restaurant, branch));
      const hint = Matcher.words(branchHint);
      let hintMatched = true;
      if (hint.length) {
        const hinted = branches.filter((branch) => Matcher.score(branchHint, branch.area) >= 50);
        hintMatched = hinted.length > 0;
        if (hintMatched) {
          branches = hinted;
        }
      }
      branches.sort((a, b) => a.distanceKm - b.distanceKm);
      matches.push({
        restaurantId: restaurant.id,
        name: restaurant.name,
        cuisine: restaurant.cuisine,
        rating: restaurant.rating,
        nameScore: nameScore,
        matchingDishes: dishes,
        branchHintMatched: hint.length ? hintMatched : null,
        branches: branches,
      });
    }
    matches.sort((a, b) => b.nameScore - a.nameScore || b.rating - a.rating);
    return {
      query: query,
      branchHint: branchHint || null,
      decision: OrderStore.decide(matches),
      matches: matches.slice(0, 8),
    };
  }

  /**
   * Decide what the assistant does with search matches: go on with one branch, or ask
   * the visitor to choose.
   *
   * :param matches: The matches, best first.
   * :return: {status, branchId?, message}.
   */
  static decide(matches) {
    if (!matches.length) {
      return { status: "no_match", message: "No restaurant or dish in the zone matches. Ask the visitor to check the name." };
    }
    const byName = matches.filter((match) => match.nameScore >= 70);
    if (byName.length > 1 && byName[0].nameScore < 100) {
      return { status: "choose_restaurant", message: `${byName.length} restaurants match that name: ask the visitor which one they mean.` };
    }
    if (!byName.length) {
      return { status: "dish_at_restaurants", message: "No restaurant has that name, but these serve a matching dish. Ask the visitor which restaurant they want." };
    }
    const chosen = byName[0];
    const orderable = chosen.branches.filter((branch) => branch.canOrder);
    if (!orderable.length) {
      return { status: "no_branch_can_order", message: `No branch of ${chosen.name} can take an order to this address now. Tell the visitor each branch's problem and let them decide.` };
    }
    if (orderable.length > 1) {
      return { status: "choose_branch", message: `${orderable.length} branches of ${chosen.name} deliver to this address. Ask the visitor which branch.` };
    }
    return { status: "one_branch", branchId: orderable[0].branchId, message: `Use ${chosen.name}, ${orderable[0].area}.` };
  }

  // ---- Menu -------------------------------------------------------------------------

  /**
   * Describe one menu item at a branch: price, choices, add-ons and stock.
   *
   * :param item: The menu item.
   * :param branch: The branch.
   * :return: The item as plain data.
   */
  static itemState(item, branch) {
    const soldOut = (item.soldOut || []).includes(branch.id);
    const entry = {
      itemId: item.id,
      name: item.name,
      veg: item.veg,
      category: item.category,
      price: Format.rupees(item.price * 100),
      inStock: !soldOut,
    };
    if (item.variants) {
      entry.mustChoose = {
        label: item.variants.label,
        options: item.variants.options.map((option) => ({ variantId: option.id, name: option.name, price: Format.rupees(option.price * 100) })),
      };
    }
    if (item.addOns) {
      entry.optionalAddOns = item.addOns.map((addOn) => ({ addOnId: addOn.id, name: addOn.name, price: `+${Format.rupees(addOn.price * 100)}` }));
    }
    return entry;
  }

  /**
   * Read a branch's menu and offers, and match a dish the visitor named.
   *
   * :param branchId: The branch id.
   * :param itemQuery: Optional dish name to match.
   * :return: {branch, offers, items, itemDecision?}, or a refusal for an unknown branch.
   */
  getMenu(branchId, itemQuery = "") {
    const found = OrderStore.branch(branchId);
    if (!found) {
      return { ok: false, reason: `There is no branch "${branchId}". Search for the restaurant first.`, field: "branchId" };
    }
    const { restaurant, branch } = found;
    const items = restaurant.menu.map((item) => OrderStore.itemState(item, branch));
    const result = {
      ok: true,
      branch: this.branchState(restaurant, branch),
      offers: (restaurant.offers || []).map((offer) => offer.title),
      items: items,
    };
    if (itemQuery) {
      result.itemDecision = OrderStore.decideItem(restaurant, branch, itemQuery);
    }
    return result;
  }

  /**
   * Match a dish name against one restaurant's menu, and say what to do next.
   *
   * :param restaurant: The restaurant.
   * :param branch: The branch.
   * :param itemQuery: The dish as the visitor said it.
   * :return: {status, itemId?, candidates, message}: status is one_item, choose_item,
   *   sold_out or no_match.
   */
  static decideItem(restaurant, branch, itemQuery) {
    const scored = restaurant.menu
      .map((item) => ({ item: item, score: Matcher.score(itemQuery, item.name) }))
      .filter((entry) => entry.score >= 60)
      .sort((a, b) => b.score - a.score);
    const candidates = scored.map((entry) => entry.item.name);
    if (!scored.length) {
      return { status: "no_match", candidates: [], message: `${restaurant.name} has no dish like "${itemQuery}". Tell the visitor and offer the menu.` };
    }
    // Every dish that has all the visitor's words is a candidate, unless one has exactly
    // those words: "biryani" matches four dishes and needs the visitor's choice.
    const best = scored[0].score === 100 ? [scored[0]] : scored.filter((entry) => entry.score >= 75);
    if (best.length !== 1) {
      return { status: "choose_item", candidates: candidates, message: "Several dishes match: ask the visitor which one." };
    }
    const item = best[0].item;
    if ((item.soldOut || []).includes(branch.id)) {
      return { status: "sold_out", itemId: item.id, candidates: candidates, message: `${item.name} is out of stock at this branch today. Tell the visitor and let them choose.` };
    }
    return { status: "one_item", itemId: item.id, candidates: candidates, message: `Use ${item.name}.` };
  }

  // ---- Cart -------------------------------------------------------------------------

  /**
   * Check one cart line: the branch can order, the item is on its menu and in stock, the
   * choice and add-ons are valid.
   *
   * :param line: {branchId, itemId, variantId?, addOnIds?}.
   * :return: {ok: true, restaurant, branch, item, variant, addOns, unitPaise} or a refusal.
   */
  checkLine(line) {
    const found = OrderStore.branch(line.branchId);
    if (!found) {
      return { ok: false, reason: `There is no branch "${line.branchId}".`, field: "branchId" };
    }
    const { restaurant, branch } = found;
    const item = restaurant.menu.find((candidate) => candidate.id === line.itemId);
    if (!item) {
      return { ok: false, reason: `${restaurant.name} has no item "${line.itemId}". Read its menu for item ids.`, field: "itemId" };
    }
    const state = this.branchState(restaurant, branch);
    if (!state.canOrder) {
      return { ok: false, reason: `${OrderStore.branchName(restaurant, branch)} cannot take this order: ${state.problem}`, field: "branchId" };
    }
    if ((item.soldOut || []).includes(branch.id)) {
      const elsewhere = restaurant.branches
        .filter((other) => other.id !== branch.id && !(item.soldOut || []).includes(other.id) && this.branchState(restaurant, other).canOrder)
        .map((other) => AREAS[other.areaId].name);
      const hint = elsewhere.length ? ` The ${elsewhere.join(" and ")} ${elsewhere.length > 1 ? "branches have" : "branch has"} it and ${elsewhere.length > 1 ? "deliver" : "delivers"} here.` : "";
      return { ok: false, reason: `${item.name} is out of stock at ${OrderStore.branchName(restaurant, branch)} today.${hint}`, field: "itemId" };
    }
    let unit = item.price;
    let variant = null;
    if (item.variants) {
      variant = item.variants.options.find((option) => option.id === line.variantId);
      if (!variant) {
        const options = item.variants.options.map((option) => `${option.name} (${Format.rupees(option.price * 100)}, variantId "${option.id}")`).join(" or ");
        return { ok: false, reason: `${item.name} needs a choice of ${item.variants.label}: ${options}. Ask the visitor which one.`, field: "variantId" };
      }
      unit = variant.price;
    } else if (line.variantId) {
      return { ok: false, reason: `${item.name} has no choices; leave variantId out.`, field: "variantId" };
    }
    const addOnIds = line.addOnIds || [];
    if (new Set(addOnIds).size !== addOnIds.length) {
      return { ok: false, reason: "List each add-on once.", field: "addOnIds" };
    }
    const addOns = [];
    for (const addOnId of addOnIds) {
      const addOn = (item.addOns || []).find((candidate) => candidate.id === addOnId);
      if (!addOn) {
        const offered = (item.addOns || []).map((candidate) => `"${candidate.id}" (${candidate.name})`).join(", ");
        return { ok: false, reason: `${item.name} has no add-on "${addOnId}".${offered ? ` It offers ${offered}.` : " It has no add-ons."}`, field: "addOnIds" };
      }
      addOns.push(addOn);
      unit += addOn.price;
    }
    return { ok: true, restaurant, branch, item, variant, addOns, unitPaise: unit * 100 };
  }

  /**
   * A key that is the same for two lines that differ only in quantity.
   *
   * :param line: A cart line.
   * :return: The key.
   */
  static lineKey(line) {
    return [line.branchId, line.itemId, line.variantId || "", [...(line.addOnIds || [])].sort().join("+")].join("|");
  }

  /**
   * Add a quantity of one item from one branch to the cart, keeping the rest.
   *
   * :param request: {branchId, itemId, quantity, variantId?, addOnIds?}.
   * :return: {ok: true, added, cart, suggestions} or a refusal.
   */
  addItem(request) {
    const quantity = request.quantity;
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > FEES.maxQuantityPerLine) {
      return { ok: false, reason: `Quantity must be a whole number from 1 to ${FEES.maxQuantityPerLine}.`, field: "quantity" };
    }
    const line = {
      branchId: request.branchId,
      itemId: request.itemId,
      variantId: request.variantId || null,
      addOnIds: [...(request.addOnIds || [])].sort(),
    };
    const check = this.checkLine(line);
    if (!check.ok) {
      return check;
    }
    const otherBranch = this.lines.find((existing) => {
      const found = OrderStore.branch(existing.branchId);
      return found.restaurant.id === check.restaurant.id && existing.branchId !== line.branchId;
    });
    if (otherBranch) {
      const area = AREAS[OrderStore.branch(otherBranch.branchId).branch.areaId].name;
      return { ok: false, reason: `The cart already has ${check.restaurant.name} from its ${area} branch. One checkout takes one branch per restaurant: add it from that branch, or remove those items first.`, field: "branchId" };
    }
    const branchIds = new Set(this.lines.map((existing) => existing.branchId));
    if (!branchIds.has(line.branchId) && branchIds.size >= FEES.maxRestaurantsPerCheckout) {
      return { ok: false, reason: `One checkout can have up to ${FEES.maxRestaurantsPerCheckout} restaurants.`, field: "branchId" };
    }
    const key = OrderStore.lineKey(line);
    const existing = this.lines.find((candidate) => OrderStore.lineKey(candidate) === key);
    const newQuantity = (existing ? existing.quantity : 0) + quantity;
    if (newQuantity > FEES.maxQuantityPerLine) {
      return { ok: false, reason: `One line can have up to ${FEES.maxQuantityPerLine}; the cart already has ${existing.quantity}.`, field: "quantity" };
    }
    const itemCount = this.lines.reduce((sum, candidate) => sum + candidate.quantity, 0) + quantity;
    if (itemCount > FEES.maxItemsPerCheckout) {
      return { ok: false, reason: `One checkout can have up to ${FEES.maxItemsPerCheckout} items.`, field: "quantity" };
    }
    if (existing) {
      existing.quantity = newQuantity;
    } else {
      this.lines.push({ lineId: `L${this.nextLine}`, ...line, quantity: quantity });
      this.nextLine += 1;
    }
    this.version += 1;
    return {
      ok: true,
      added: `${quantity} × ${OrderStore.describeLine(check)} from ${OrderStore.branchName(check.restaurant, check.branch)}`,
      cart: this.cartState(),
      suggestions: this.suggestions(check.restaurant, check.branch),
    };
  }

  /**
   * A line's readable name with its choice and add-ons.
   *
   * :param check: A successful checkLine() result.
   * :return: Such as "Chicken Dum Biryani (Full) + Extra cheese".
   */
  static describeLine(check) {
    let text = check.item.name;
    if (check.variant) {
      text += ` (${check.variant.name})`;
    }
    for (const addOn of check.addOns) {
      text += ` + ${addOn.name}`;
    }
    return text;
  }

  /**
   * Drinks and desserts from the same branch that are in stock and not in the cart yet.
   *
   * :param restaurant: The restaurant.
   * :param branch: The branch.
   * :return: Up to three {itemId, name, price}.
   */
  suggestions(restaurant, branch) {
    const inCart = new Set(this.lines.filter((line) => line.branchId === branch.id).map((line) => line.itemId));
    return restaurant.menu
      .filter((item) => (item.tags || []).length && !inCart.has(item.id) && !(item.soldOut || []).includes(branch.id) && !item.variants)
      .slice(0, 3)
      .map((item) => ({ itemId: item.id, name: item.name, price: Format.rupees(item.price * 100) }));
  }

  /**
   * Set exact quantities of cart lines; 0 removes a line. Checks every change first.
   *
   * :param changes: [{lineId, quantity}].
   * :return: {ok: true, cart} or a refusal.
   */
  setQuantities(changes) {
    const seen = new Set();
    let itemCount = this.lines.reduce((sum, line) => sum + line.quantity, 0);
    for (const change of changes) {
      const line = this.lines.find((candidate) => candidate.lineId === change.lineId);
      if (!line) {
        return { ok: false, reason: `The cart has no line "${change.lineId}". Read the cart for line ids.`, field: "lineId" };
      }
      if (seen.has(change.lineId)) {
        return { ok: false, reason: `Line ${change.lineId} is listed twice.`, field: "lineId" };
      }
      seen.add(change.lineId);
      if (!Number.isInteger(change.quantity) || change.quantity < 0 || change.quantity > FEES.maxQuantityPerLine) {
        return { ok: false, reason: `Quantity must be a whole number from 0 to ${FEES.maxQuantityPerLine}.`, field: "quantity" };
      }
      itemCount += change.quantity - line.quantity;
    }
    if (itemCount > FEES.maxItemsPerCheckout) {
      return { ok: false, reason: `One checkout can have up to ${FEES.maxItemsPerCheckout} items.`, field: "quantity" };
    }
    for (const change of changes) {
      const line = this.lines.find((candidate) => candidate.lineId === change.lineId);
      line.quantity = change.quantity;
    }
    this.lines = this.lines.filter((line) => line.quantity > 0);
    this.version += 1;
    return { ok: true, cart: this.cartState() };
  }

  // ---- Bill -------------------------------------------------------------------------

  /**
   * The delivery fee for a distance.
   *
   * :param km: The distance.
   * :return: The fee in paise.
   */
  static deliveryFeePaise(km) {
    const extraKm = Math.max(0, Math.ceil(km - FEES.deliveryBaseKm));
    return (FEES.deliveryBaseRupees + extraKm * FEES.deliveryPerExtraKmRupees) * 100;
  }

  /**
   * Pick the offer worth most for an item total, and the next offer within reach.
   *
   * :param restaurant: The restaurant.
   * :param itemPaise: The item total in paise.
   * :return: {applied: {title, discountPaise, freeItem?} or null, hints: [text]}.
   */
  static bestOffer(restaurant, itemPaise) {
    let applied = null;
    const hints = [];
    for (const offer of restaurant.offers || []) {
      if (itemPaise < offer.min * 100) {
        hints.push(`Add ${Format.rupees(offer.min * 100 - itemPaise)} more from ${restaurant.name} for: ${offer.title}.`);
        continue;
      }
      let value = 0;
      let entry = null;
      if (offer.type === "percent") {
        value = Math.min(Math.round((itemPaise * offer.percent) / 100), offer.max * 100);
        entry = { title: offer.title, discountPaise: value };
      } else if (offer.type === "flat") {
        value = offer.amount * 100;
        entry = { title: offer.title, discountPaise: value };
      } else if (offer.type === "free_item") {
        const item = restaurant.menu.find((candidate) => candidate.id === offer.itemId);
        value = item.price * 100;
        entry = { title: offer.title, discountPaise: 0, freeItem: item.name };
      }
      if (entry && (!applied || value > applied.value)) {
        applied = { ...entry, value: value };
      }
    }
    if (applied) {
      delete applied.value;
    }
    return { applied, hints };
  }

  /**
   * The cart grouped by branch, with each group's bill, problems and offers, and the
   * grand total. Each branch is one order to one restaurant.
   *
   * :return: The cart as plain data.
   */
  cartState() {
    const groups = [];
    for (const line of this.lines) {
      let group = groups.find((candidate) => candidate.branchId === line.branchId);
      const { restaurant, branch } = OrderStore.branch(line.branchId);
      if (!group) {
        group = { branchId: branch.id, restaurant: restaurant.name, area: AREAS[branch.areaId].name, lines: [], itemPaise: 0, packPaise: 0, problems: [] };
        groups.push(group);
      }
      const item = restaurant.menu.find((candidate) => candidate.id === line.itemId);
      let unit = item.price;
      let name = item.name;
      if (line.variantId) {
        const variant = item.variants.options.find((option) => option.id === line.variantId);
        unit = variant.price;
        name += ` (${variant.name})`;
      }
      for (const addOnId of line.addOnIds) {
        const addOn = item.addOns.find((candidate) => candidate.id === addOnId);
        unit += addOn.price;
        name += ` + ${addOn.name}`;
      }
      if ((item.soldOut || []).includes(branch.id)) {
        group.problems.push(`${item.name} is out of stock.`);
      }
      group.lines.push({ lineId: line.lineId, name: name, quantity: line.quantity, unitPrice: Format.rupees(unit * 100), lineTotal: Format.rupees(unit * 100 * line.quantity) });
      group.itemPaise += unit * 100 * line.quantity;
      group.packPaise += item.pack * 100 * line.quantity;
    }
    let grandPaise = 0;
    const issues = [];
    const offerHints = [];
    const view = groups.map((group) => {
      const { restaurant, branch } = OrderStore.branch(group.branchId);
      const state = this.branchState(restaurant, branch);
      if (!state.canOrder) {
        group.problems.unshift(state.problem);
      }
      const offer = OrderStore.bestOffer(restaurant, group.itemPaise);
      offerHints.push(...offer.hints);
      const discount = offer.applied ? offer.applied.discountPaise : 0;
      const taxable = group.itemPaise - discount;
      const gst = Math.round((taxable * FEES.gstPercent) / 100);
      const delivery = OrderStore.deliveryFeePaise(state.distanceKm);
      const total = taxable + gst + group.packPaise + delivery;
      grandPaise += total;
      for (const problem of group.problems) {
        issues.push(`${group.restaurant} (${group.area}): ${problem}`);
      }
      return {
        branchId: group.branchId,
        restaurant: group.restaurant,
        area: group.area,
        etaMinutes: state.etaMinutes,
        lines: group.lines,
        bill: {
          itemTotal: Format.rupees(group.itemPaise),
          offer: offer.applied ? offer.applied.title : null,
          freeItem: offer.applied && offer.applied.freeItem ? offer.applied.freeItem : null,
          discount: Format.rupees(discount),
          packaging: Format.rupees(group.packPaise),
          deliveryFee: Format.rupees(delivery),
          gst: Format.rupees(gst),
          total: Format.rupees(total),
          totalPaise: total,
        },
        problems: group.problems,
      };
    });
    const platformPaise = groups.length ? FEES.platformFeeRupees * 100 : 0;
    grandPaise += platformPaise;
    return {
      version: this.version,
      empty: groups.length === 0,
      restaurants: view,
      platformFee: Format.rupees(platformPaise),
      grandTotal: Format.rupees(grandPaise),
      grandTotalPaise: grandPaise,
      readyToPay: groups.length > 0 && issues.length === 0,
      issues: issues,
      offerHints: offerHints,
    };
  }

  // ---- Checkout ---------------------------------------------------------------------

  /**
   * Check, without changing anything, that the cart can be paid for and ordered as the
   * visitor saw it.
   *
   * :param request: {expectedVersion, expectedTotalPaise, paymentMethod}.
   * :return: {ok: true, cart, address, payment} or a refusal.
   */
  checkOrder(request) {
    const cart = this.cartState();
    if (cart.empty) {
      return { ok: false, reason: "The cart is empty. Add items first.", field: "cart" };
    }
    if (request.expectedVersion !== this.version) {
      return { ok: false, reason: `The cart or address changed since it was read (version ${request.expectedVersion}, now ${this.version}). Read the cart again.`, field: "expectedVersion" };
    }
    const address = this.addressState();
    if (!address.inZone) {
      return { ok: false, reason: `Tiffin Relay does not deliver to ${address.area}: it is outside the ${ZONE.radiusLabel} zone. Choose another address.`, field: "address" };
    }
    if (cart.issues.length) {
      return { ok: false, reason: `These need the visitor's decision before paying: ${cart.issues.join(" ")}`, field: "cart" };
    }
    if (!Object.hasOwn(PAYMENT_METHODS, request.paymentMethod)) {
      return { ok: false, reason: "Choose UPI, card or cash on delivery.", field: "paymentMethod" };
    }
    if (request.expectedTotalPaise !== cart.grandTotalPaise) {
      return { ok: false, reason: `The total is now ${cart.grandTotal}, not ${Format.rupees(request.expectedTotalPaise)}. Tell the visitor the new total.`, field: "expectedTotalPaise" };
    }
    return {
      ok: true,
      cart: cart,
      address: address,
      payment: { method: request.paymentMethod, label: PAYMENT_METHODS[request.paymentMethod].label, needsOtp: PAYMENT_METHODS[request.paymentMethod].needsOtp },
    };
  }

  /**
   * Pay for the cart and send one order to each restaurant in it. A restaurant can still
   * decline (the demo scenario); its items stay in the cart and its share is refunded.
   * Call it only after the visitor approved the payment.
   *
   * :param request: {expectedVersion, expectedTotalPaise, paymentMethod}.
   * :return: {ok: true, checkout, cart} or a refusal.
   */
  placeOrder(request) {
    const check = this.checkOrder(request);
    if (!check.ok) {
      return check;
    }
    const now = this.now();
    const checkoutId = `TR-${now.date.replaceAll("-", "")}-${String(this.nextCheckout).padStart(3, "0")}`;
    this.nextCheckout += 1;
    const orders = [];
    let chargedPaise = 0;
    let refundedPaise = 0;
    check.cart.restaurants.forEach((group, index) => {
      const declines = this.scenarios.reject === "all" || (this.scenarios.reject === "first" && index === 0);
      const order = {
        orderId: `${checkoutId}-${index + 1}`,
        restaurant: group.restaurant,
        area: group.area,
        items: group.lines.map((line) => `${line.quantity} × ${line.name}`),
        total: group.bill.total,
      };
      if (declines) {
        order.status = "declined";
        order.reason = "The restaurant declined the order: its kitchen is too busy right now.";
        refundedPaise += group.bill.totalPaise;
      } else {
        order.status = "accepted";
        order.etaMinutes = group.etaMinutes;
        chargedPaise += group.bill.totalPaise;
      }
      orders.push(order);
    });
    const anyAccepted = orders.some((order) => order.status === "accepted");
    const platformPaise = FEES.platformFeeRupees * 100;
    if (anyAccepted) {
      chargedPaise += platformPaise;
    } else {
      refundedPaise += platformPaise;
    }
    const online = check.payment.method !== "cod";
    const checkout = {
      checkoutId: checkoutId,
      placedAt: `${now.dateText}, ${now.time}`,
      deliverTo: `${check.address.line}, ${check.address.area} ${check.address.pincode}`,
      payment: check.payment.label,
      paid: online ? Format.rupees(chargedPaise) : Format.rupees(0),
      payOnDelivery: online ? Format.rupees(0) : Format.rupees(chargedPaise),
      refunded: online ? Format.rupees(refundedPaise) : Format.rupees(0),
      orders: orders,
      simulated: true,
    };
    const accepted = new Set(check.cart.restaurants.filter((group, index) => orders[index].status === "accepted").map((group) => group.branchId));
    this.lines = this.lines.filter((line) => !accepted.has(line.branchId));
    this.checkouts.unshift(checkout);
    this.version += 1;
    return { ok: true, checkout: checkout, cart: this.cartState() };
  }

  // ---- Demo scenarios ---------------------------------------------------------------

  /**
   * Change a demo scenario: the simulated clock or how restaurants answer.
   *
   * :param name: "clock" or "reject".
   * :param value: A key of CLOCK_MODES or REJECT_MODES.
   * :return: {ok: true} or a refusal.
   */
  setScenario(name, value) {
    const modes = name === "clock" ? OrderStore.CLOCK_MODES : name === "reject" ? OrderStore.REJECT_MODES : null;
    if (!modes || !Object.hasOwn(modes, value)) {
      return { ok: false, reason: `Unknown scenario ${name}=${value}.`, field: name };
    }
    this.scenarios[name] = value;
    this.version += 1;
    return { ok: true };
  }

  /**
   * Everything the assistant needs to start: clock, zone, address, saved addresses,
   * payment methods, the cart, the latest checkout and the demo scenarios.
   *
   * :return: The session as plain data.
   */
  sessionState() {
    const now = this.now();
    return {
      now: { date: now.date, dateText: now.dateText, time: now.time, simulated: now.simulated },
      zone: `${ZONE.radiusLabel} around ${ZONE.name}`,
      deliveryAddress: this.addressState(),
      savedAddresses: SAVED_ADDRESSES.map((address) => ({ savedAddressId: address.id, label: address.label, area: AREAS[address.areaId].name })),
      paymentMethods: Object.fromEntries(Object.entries(PAYMENT_METHODS).map(([key, method]) => [key, method.label])),
      defaultPaymentMethod: "upi",
      cart: this.cartState(),
      latestCheckout: this.checkouts[0] || null,
      restaurantSites: Object.values(PARTNER_SITES).map((site) => ({ restaurant: site.restaurant, link: site.page, answers: "ingredients, allergens and spice levels" })),
      notOffered: "Live rider tracking, changing or cancelling a placed order, table bookings, orders for a later time, coupon codes (offers apply by themselves) and delivery outside the zone.",
      demoScenarios: {
        clock: OrderStore.CLOCK_MODES[this.scenarios.clock],
        restaurantsAnswer: OrderStore.REJECT_MODES[this.scenarios.reject],
      },
    };
  }
}
