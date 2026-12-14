// Kitchen details that only the restaurants' own sites publish: what is in each dish,
// its allergens and how spicy it is. Tiffin Relay's platform does not have these, so its
// assistant asks the restaurant's assistant. The restaurants are made up for the demo.
//
// Allergens use these names: gluten, dairy, tree nuts, peanuts, sesame, mustard, soy, egg,
// fish, shellfish, celery, coconut (coconut is not a major allergen everywhere, but
// visitors ask about it).

/**
 * Per restaurant: a theme colour, kitchen notes, and per menu item id its ingredients,
 * allergens and spice level ("mild", "medium" or "hot").
 */
export const KITCHENS = {
  udupi_tiffin_corner: {
    theme: "#1d6b3a",
    tagline: "Pure vegetarian tiffin since 1998. No onion or garlic on request for Jain diners.",
    notes: [
      "Pure vegetarian kitchen: no meat, fish or egg is cooked here.",
      "Dosas and idlis are made from fermented rice and urad dal batter; the batter itself has no wheat, but rava dishes contain wheat semolina.",
      "Ghee and curd are used in many dishes. Ask for oil instead of ghee on dosas.",
      "Chutneys are made fresh with coconut; the tempering uses mustard seeds.",
      "We share fryers between vadas and other snacks, so there is a cross-contact risk.",
    ],
    dishes: {
      utc_masala_dosa: { ingredients: "Rice and urad dal batter, potato masala (potato, onion, turmeric, curry leaves, mustard seeds), coconut chutney, sambar", allergens: ["mustard", "coconut", "dairy (butter on the dosa)"], spice: "mild" },
      utc_rava_dosa: { ingredients: "Wheat semolina (rava), rice flour, onion, green chilli, cumin, black pepper, cashew", allergens: ["gluten", "tree nuts", "mustard", "coconut"], spice: "medium" },
      utc_idli_vada: { ingredients: "Steamed rice and urad dal idlis, urad dal vada fried in sunflower oil, sambar, coconut chutney", allergens: ["mustard", "coconut"], spice: "mild" },
      utc_pongal: { ingredients: "Rice, moong dal, ghee, black pepper, cumin, cashew, ginger", allergens: ["dairy", "tree nuts"], spice: "mild" },
      utc_meals: { ingredients: "Rice, sambar, rasam, two seasonal vegetables, curd, papad, pickle, payasam", allergens: ["dairy", "mustard", "coconut", "tree nuts"], spice: "medium" },
      utc_bisibele: { ingredients: "Rice, toor dal, vegetables, tamarind, bisibele masala, ghee, cashew, boondi", allergens: ["dairy", "tree nuts", "gluten (boondi is made with gram flour fried with wheat items)"], spice: "medium" },
      utc_filter_coffee: { ingredients: "Coffee and chicory decoction, whole milk, sugar", allergens: ["dairy"], spice: "mild" },
      utc_kesari: { ingredients: "Wheat semolina, ghee, sugar, saffron, cashew, raisins", allergens: ["gluten", "dairy", "tree nuts"], spice: "mild" },
    },
  },
  malabar_spice_kitchen: {
    theme: "#8a3b12",
    tagline: "Home-style Kerala cooking with coconut oil, curry leaves and fresh-caught fish.",
    notes: [
      "Most curries are cooked in coconut oil with coconut milk. Tell us if you need a coconut-free dish: only the beef fry can be made without it.",
      "Fish and seafood are cooked in the same kitchen as vegetarian dishes.",
      "Malabar parotta contains wheat flour, egg and ghee.",
      "Spice levels follow Kerala home cooking: 'medium' here is hotter than most North Indian menus.",
    ],
    dishes: {
      msk_appam_stew: { ingredients: "Rice and coconut appams, vegetable stew of potato, carrot, beans and peas in coconut milk with whole spices", allergens: ["coconut"], spice: "mild" },
      msk_appam_chicken: { ingredients: "Rice and coconut appams, chicken stew in coconut milk with ginger, green chilli and whole spices", allergens: ["coconut"], spice: "mild" },
      msk_beef_fry: { ingredients: "Beef slow-cooked then roasted with coconut slivers, shallots, black pepper, fennel and curry leaves", allergens: ["coconut"], spice: "hot" },
      msk_fish_curry: { ingredients: "Seer fish in a red curry of Kashmiri chilli, kodampuli (gamboge), coconut milk, mustard seeds and fenugreek", allergens: ["fish", "coconut", "mustard"], spice: "hot" },
      msk_parotta_chicken: { ingredients: "Layered Malabar parotta (wheat flour, egg, ghee), chicken curry with coconut, onion, tomato and garam masala", allergens: ["gluten", "egg", "dairy", "coconut"], spice: "medium" },
      msk_kappa: { ingredients: "Boiled tapioca with turmeric, crushed shallot and chilli chutney in coconut oil", allergens: ["coconut"], spice: "medium" },
      msk_lime_soda: { ingredients: "Lime juice, soda, sugar or salt", allergens: [], spice: "mild" },
      msk_payasam: { ingredients: "Rice ada, milk, sugar, cardamom, ghee, cashew", allergens: ["dairy", "gluten (the ada is made in a kitchen that uses wheat)", "tree nuts"], spice: "mild" },
    },
  },
  momo_mountain: {
    theme: "#24456b",
    tagline: "Hand-folded momos and thukpa from a family recipe from Kalimpong.",
    notes: [
      "Momo and thukpa dough is wheat flour; we have no gluten-free wrappers.",
      "The red chutney is tomato, dried red chilli, garlic and sesame. Ask for the mild chutney (tomato and coriander, no sesame) instead.",
      "Fried and pan-fried momos share oil with chicken momos.",
      "Butter tea is made the Himalayan way, with salt, butter and milk.",
    ],
    dishes: {
      mom_veg_steamed: { ingredients: "Wheat wrapper; cabbage, carrot, onion, spring onion, garlic, ginger, soy sauce; red chutney", allergens: ["gluten", "soy", "sesame"], spice: "medium" },
      mom_chicken_steamed: { ingredients: "Wheat wrapper; minced chicken, onion, garlic, ginger, coriander, soy sauce; red chutney", allergens: ["gluten", "soy", "sesame"], spice: "medium" },
      mom_chicken_fried: { ingredients: "Chicken momos deep-fried in sunflower oil; red chutney", allergens: ["gluten", "soy", "sesame"], spice: "medium" },
      mom_paneer_pan: { ingredients: "Wheat wrapper; paneer, spinach, onion, garlic; pan-fried; red chutney", allergens: ["gluten", "dairy", "soy", "sesame"], spice: "medium" },
      mom_thukpa: { ingredients: "Wheat noodles, chicken broth, chicken, cabbage, carrot, tomato, garlic, ginger, soy sauce", allergens: ["gluten", "soy", "celery"], spice: "mild" },
      mom_veg_thukpa: { ingredients: "Wheat noodles, vegetable broth, cabbage, carrot, beans, tomato, garlic, ginger, soy sauce", allergens: ["gluten", "soy", "celery"], spice: "mild" },
      mom_butter_tea: { ingredients: "Black tea, butter, milk, salt", allergens: ["dairy"], spice: "mild" },
    },
  },
};
