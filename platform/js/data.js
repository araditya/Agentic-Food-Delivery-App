// Tiffin Relay demo data: the delivery zone, its areas, the visitor's saved addresses,
// the fee rules and the restaurants with their branches, menus and offers.
//
// Every restaurant here is made up for this demo. The localities and their coordinates
// are real places around HSR Layout, Bengaluru, rounded to about 100 m. Prices are in
// whole rupees. Times are India Standard Time, as "HH:MM" on a 24-hour clock; a range
// whose end is earlier than its start runs past midnight.
//
// This module holds data only, so the page, the action bridge and the restaurant sites
// can all import it.

/**
 * The delivery zone: 5 miles around HSR Layout (pincode 560102).
 */
export const ZONE = {
  name: "HSR Layout, Bengaluru 560102",
  center: { lat: 12.9121, lng: 77.6446 },
  radiusKm: 8.05,
  radiusLabel: "5 miles (8 km)",
};

/**
 * Localities in and around the zone. Addresses and branches name one of these.
 */
export const AREAS = {
  hsr_s1: { name: "HSR Layout Sector 1", pincode: "560102", lat: 12.9172, lng: 77.6533 },
  hsr_s2: { name: "HSR Layout Sector 2", pincode: "560102", lat: 12.9105, lng: 77.6440 },
  hsr_s4: { name: "HSR Layout Sector 4", pincode: "560102", lat: 12.9140, lng: 77.6390 },
  hsr_s7: { name: "HSR Layout Sector 7", pincode: "560102", lat: 12.9060, lng: 77.6370 },
  agara: { name: "Agara", pincode: "560102", lat: 12.9248, lng: 77.6466 },
  haralur: { name: "Haralur Road", pincode: "560102", lat: 12.9035, lng: 77.6650 },
  kudlu: { name: "Kudlu Gate", pincode: "560068", lat: 12.8910, lng: 77.6420 },
  bommanahalli: { name: "Bommanahalli", pincode: "560068", lat: 12.9081, lng: 77.6239 },
  btm_2: { name: "BTM Layout 2nd Stage", pincode: "560076", lat: 12.9166, lng: 77.6101 },
  madiwala: { name: "Madiwala", pincode: "560068", lat: 12.9221, lng: 77.6177 },
  kor_1: { name: "Koramangala 1st Block", pincode: "560034", lat: 12.9279, lng: 77.6271 },
  kor_5: { name: "Koramangala 5th Block", pincode: "560095", lat: 12.9343, lng: 77.6190 },
  kor_6: { name: "Koramangala 6th Block", pincode: "560095", lat: 12.9390, lng: 77.6230 },
  ejipura: { name: "Ejipura", pincode: "560047", lat: 12.9400, lng: 77.6300 },
  bellandur: { name: "Bellandur", pincode: "560103", lat: 12.9260, lng: 77.6762 },
  indiranagar: { name: "Indiranagar", pincode: "560038", lat: 12.9719, lng: 77.6412 },
  e_city: { name: "Electronic City Phase 1", pincode: "560100", lat: 12.8452, lng: 77.6602 },
  whitefield: { name: "Whitefield", pincode: "560066", lat: 12.9698, lng: 77.7500 },
};

/**
 * The demo visitor's saved addresses. The friend's place is outside the zone, so the
 * demo can show an address the platform does not deliver to.
 */
export const SAVED_ADDRESSES = [
  { id: "home", label: "Home", name: "Demo Visitor", areaId: "hsr_s2", line: "Flat 3B, 14th Cross, 27th Main Road" },
  { id: "office", label: "Office", name: "Demo Visitor", areaId: "bellandur", line: "4th Floor, Tower B, Outer Ring Road" },
  { id: "friend", label: "Friend's place", name: "Demo Visitor", areaId: "whitefield", line: "House 22, 2nd Main, ITPL Road" },
];

/**
 * Fee rules for one checkout. Each restaurant in it is a separate order with its own
 * delivery fee; the platform fee is charged once per checkout.
 */
export const FEES = {
  deliveryBaseRupees: 25,
  deliveryBaseKm: 3,
  deliveryPerExtraKmRupees: 7,
  platformFeeRupees: 6,
  gstPercent: 5,
  maxRestaurantsPerCheckout: 4,
  maxQuantityPerLine: 20,
  maxItemsPerCheckout: 60,
};

/**
 * Payment methods. Every one is simulated: no money moves.
 */
export const PAYMENT_METHODS = {
  upi: { label: "UPI (test handle demo.visitor@testupi)", needsOtp: true },
  card: { label: "Card (test card ending 4242)", needsOtp: true },
  cod: { label: "Cash on delivery", needsOtp: false },
};

/**
 * The one test OTP the simulated payment gateway accepts.
 */
export const TEST_OTP = "123456";

// Helpers that keep the menus below short.
const veg = (id, name, price, category, extra = {}) => ({ id, name, price, category, veg: true, pack: 10, ...extra });
const nonVeg = (id, name, price, category, extra = {}) => ({ id, name, price, category, veg: false, pack: 15, ...extra });
const drink = (id, name, price, extra = {}) => ({ id, name, price, category: "Drinks", veg: true, pack: 5, tags: ["drink"], ...extra });
const dessert = (id, name, price, extra = {}) => ({ id, name, price, category: "Desserts", veg: true, pack: 10, tags: ["dessert"], ...extra });
const portions = (half, full) => ({ label: "Portion", options: [{ id: "half", name: "Half", price: half }, { id: "full", name: "Full", price: full }] });

/**
 * The restaurants. Each has branches; each branch has its own area, hours, delivery
 * radius and whether it accepts orders. An item's soldOut lists the branches where it is
 * out of stock today.
 */
export const RESTAURANTS = [
  {
    id: "udupi_tiffin_corner",
    name: "Udupi Tiffin Corner",
    cuisine: "South Indian, Tiffin",
    rating: 4.5,
    partnerSite: "udupi_tiffin_corner",
    branches: [
      { id: "utc_hsr1", areaId: "hsr_s1", hours: [["07:00", "22:30"]], radiusKm: 5, accepting: true, prepMinutes: 15 },
      { id: "utc_kor6", areaId: "kor_6", hours: [["07:00", "22:30"]], radiusKm: 5, accepting: true, prepMinutes: 15 },
      { id: "utc_btm2", areaId: "btm_2", hours: [["07:00", "22:30"]], radiusKm: 4, accepting: true, prepMinutes: 15 },
    ],
    menu: [
      veg("utc_masala_dosa", "Masala Dosa", 90, "Dosa", { addOns: [{ id: "extra_chutney", name: "Extra coconut chutney", price: 15 }, { id: "ghee", name: "Ghee roast upgrade", price: 30 }] }),
      veg("utc_rava_dosa", "Onion Rava Dosa", 110, "Dosa"),
      veg("utc_idli_vada", "Idli Vada (2 idli, 1 vada)", 75, "Tiffin"),
      veg("utc_pongal", "Ven Pongal", 85, "Tiffin", { soldOut: ["utc_hsr1"] }),
      veg("utc_meals", "South Indian Meals", 160, "Meals", { pack: 20 }),
      veg("utc_bisibele", "Bisi Bele Bath", 95, "Rice"),
      drink("utc_filter_coffee", "Filter Coffee", 40),
      dessert("utc_kesari", "Kesari Bath", 50),
    ],
    offers: [{ id: "utc_flat40", title: "₹40 off on orders above ₹299", type: "flat", amount: 40, min: 299 }],
  },
  {
    id: "udupi_upahara",
    name: "Udupi Upahara Darshini",
    cuisine: "South Indian, Darshini",
    rating: 4.2,
    branches: [
      { id: "uud_agara", areaId: "agara", hours: [["06:30", "22:00"]], radiusKm: 4, accepting: true, prepMinutes: 12 },
    ],
    menu: [
      veg("uud_masala_dosa", "Masala Dosa", 70, "Dosa"),
      veg("uud_set_dosa", "Set Dosa", 65, "Dosa"),
      veg("uud_khara_bath", "Khara Bath", 45, "Tiffin"),
      veg("uud_chow_chow", "Chow Chow Bath", 70, "Tiffin"),
      drink("uud_coffee", "Filter Coffee", 25),
    ],
    offers: [],
  },
  {
    id: "malabar_spice_kitchen",
    name: "Malabar Spice Kitchen",
    cuisine: "Kerala, Seafood",
    rating: 4.4,
    partnerSite: "malabar_spice_kitchen",
    branches: [
      { id: "msk_hsr4", areaId: "hsr_s4", hours: [["11:30", "23:00"]], radiusKm: 5, accepting: true, prepMinutes: 25 },
      { id: "msk_bell", areaId: "bellandur", hours: [["11:30", "23:00"]], radiusKm: 5, accepting: true, prepMinutes: 25 },
    ],
    menu: [
      veg("msk_appam_stew", "Appam with Vegetable Stew", 180, "Mains"),
      nonVeg("msk_appam_chicken", "Appam with Chicken Stew", 240, "Mains"),
      nonVeg("msk_beef_fry", "Kerala Beef Fry", 280, "Mains", { soldOut: ["msk_bell"] }),
      nonVeg("msk_fish_curry", "Meen (Fish) Curry", 300, "Mains"),
      nonVeg("msk_parotta_chicken", "Malabar Parotta with Chicken Curry", 260, "Mains", {
        addOns: [{ id: "extra_parotta", name: "Extra parotta", price: 30 }],
      }),
      veg("msk_kappa", "Kappa (Tapioca) with Chutney", 140, "Sides"),
      drink("msk_lime_soda", "Fresh Lime Soda", 60),
      dessert("msk_payasam", "Palada Payasam", 90),
    ],
    offers: [{ id: "msk_pct15", title: "15% off up to ₹90 on orders above ₹399", type: "percent", percent: 15, max: 90, min: 399 }],
  },
  {
    id: "nawabs_dum_biryani",
    name: "Nawab's Dum Biryani",
    cuisine: "Biryani, Hyderabadi",
    rating: 4.3,
    branches: [
      { id: "ndb_hsr2", areaId: "hsr_s2", hours: [["11:00", "00:30"]], radiusKm: 5, accepting: true, prepMinutes: 20 },
      { id: "ndb_bom", areaId: "bommanahalli", hours: [["11:00", "00:30"]], radiusKm: 5, accepting: true, prepMinutes: 20 },
      { id: "ndb_kor5", areaId: "kor_5", hours: [["11:00", "00:30"]], radiusKm: 5, accepting: true, prepMinutes: 20 },
    ],
    menu: [
      nonVeg("ndb_chicken_dum", "Chicken Dum Biryani", 199, "Biryani", { variants: portions(199, 349), pack: 20 }),
      nonVeg("ndb_mutton_dum", "Mutton Dum Biryani", 299, "Biryani", { variants: portions(299, 499), pack: 20, soldOut: ["ndb_bom"] }),
      veg("ndb_veg_dum", "Veg Dum Biryani", 169, "Biryani", { variants: portions(169, 289), pack: 20 }),
      nonVeg("ndb_egg_biryani", "Egg Biryani", 179, "Biryani", { pack: 20 }),
      nonVeg("ndb_chicken_65", "Chicken 65", 229, "Starters"),
      veg("ndb_mirchi_salan", "Mirchi ka Salan", 80, "Sides"),
      drink("ndb_thums", "Cola (300 ml)", 45),
      dessert("ndb_double_ka_meetha", "Double ka Meetha", 99),
    ],
    offers: [
      { id: "ndb_free_cola", title: "Free cola on orders above ₹599", type: "free_item", itemId: "ndb_thums", min: 599 },
      { id: "ndb_pct20", title: "20% off up to ₹100 on orders above ₹349", type: "percent", percent: 20, max: 100, min: 349 },
    ],
  },
  {
    id: "momo_mountain",
    name: "Momo Mountain",
    cuisine: "Tibetan, Momos",
    rating: 4.4,
    partnerSite: "momo_mountain",
    branches: [
      { id: "mom_kor1", areaId: "kor_1", hours: [["12:00", "23:00"]], radiusKm: 5, accepting: true, prepMinutes: 18 },
      { id: "mom_hsr7", areaId: "hsr_s7", hours: [["12:00", "23:00"]], radiusKm: 5, accepting: true, prepMinutes: 18 },
    ],
    menu: [
      veg("mom_veg_steamed", "Veg Steamed Momos (8 pcs)", 120, "Momos", { addOns: [{ id: "extra_chutney", name: "Extra red chutney", price: 10 }] }),
      nonVeg("mom_chicken_steamed", "Chicken Steamed Momos (8 pcs)", 150, "Momos", { addOns: [{ id: "extra_chutney", name: "Extra red chutney", price: 10 }] }),
      nonVeg("mom_chicken_fried", "Chicken Fried Momos (8 pcs)", 170, "Momos"),
      veg("mom_paneer_pan", "Paneer Pan-fried Momos (8 pcs)", 160, "Momos", { soldOut: ["mom_hsr7"] }),
      nonVeg("mom_thukpa", "Chicken Thukpa", 180, "Soups"),
      veg("mom_veg_thukpa", "Veg Thukpa", 150, "Soups"),
      drink("mom_butter_tea", "Butter Tea", 60),
    ],
    offers: [{ id: "mom_flat50", title: "₹50 off on orders above ₹349", type: "flat", amount: 50, min: 349 }],
  },
  {
    id: "green_bowl_salads",
    name: "Green Bowl Salads",
    cuisine: "Healthy, Salads",
    rating: 4.1,
    branches: [
      { id: "gbs_hsr1", areaId: "hsr_s1", hours: [["08:00", "21:00"]], radiusKm: 5, accepting: true, prepMinutes: 12 },
    ],
    menu: [
      veg("gbs_quinoa", "Quinoa Power Bowl", 249, "Bowls"),
      nonVeg("gbs_chicken_caesar", "Grilled Chicken Caesar", 289, "Salads"),
      veg("gbs_paneer_tikka_bowl", "Paneer Tikka Bowl", 269, "Bowls"),
      veg("gbs_greek", "Greek Salad", 229, "Salads"),
      drink("gbs_cold_press", "Cold-pressed ABC Juice", 120),
    ],
    offers: [],
  },
  {
    id: "kettle_cutting_chai",
    name: "Kettle & Cutting Chai",
    cuisine: "Tea, Snacks",
    rating: 4.2,
    branches: [
      { id: "kcc_hsr2", areaId: "hsr_s2", hours: [["06:30", "23:30"]], radiusKm: 4, accepting: true, prepMinutes: 8 },
      { id: "kcc_agara", areaId: "agara", hours: [["06:30", "23:30"]], radiusKm: 4, accepting: true, prepMinutes: 8 },
    ],
    menu: [
      drink("kcc_masala_chai", "Masala Chai", 30),
      drink("kcc_ginger_chai", "Ginger Lemon Chai", 35),
      veg("kcc_bun_maska", "Bun Maska", 45, "Snacks"),
      veg("kcc_samosa", "Samosa (2 pcs)", 40, "Snacks"),
      veg("kcc_vada_pav", "Vada Pav", 50, "Snacks"),
      nonVeg("kcc_egg_puff", "Egg Puff", 35, "Snacks"),
    ],
    offers: [],
  },
  {
    id: "amritsari_tandoor_house",
    name: "Amritsari Tandoor House",
    cuisine: "North Indian, Punjabi",
    rating: 4.3,
    branches: [
      { id: "ath_btm2", areaId: "btm_2", hours: [["12:00", "23:30"]], radiusKm: 6, accepting: true, prepMinutes: 25 },
      { id: "ath_hsr4", areaId: "hsr_s4", hours: [["12:00", "23:30"]], radiusKm: 6, accepting: true, prepMinutes: 25 },
    ],
    menu: [
      nonVeg("ath_butter_chicken", "Butter Chicken", 320, "Mains", { variants: portions(320, 520) }),
      veg("ath_paneer_butter", "Paneer Butter Masala", 270, "Mains", { variants: portions(270, 440) }),
      veg("ath_dal_makhani", "Dal Makhani", 220, "Mains"),
      veg("ath_amritsari_kulcha", "Amritsari Kulcha with Chole", 180, "Breads"),
      veg("ath_butter_naan", "Butter Naan", 55, "Breads"),
      veg("ath_jeera_rice", "Jeera Rice", 160, "Rice"),
      drink("ath_lassi", "Sweet Lassi", 80),
      dessert("ath_gulab_jamun", "Gulab Jamun (2 pcs)", 70),
    ],
    offers: [{ id: "ath_pct10", title: "10% off up to ₹120 on orders above ₹499", type: "percent", percent: 10, max: 120, min: 499 }],
  },
  {
    id: "forno_rosso",
    name: "Pizzeria Forno Rosso",
    cuisine: "Italian, Pizza",
    rating: 4.4,
    branches: [
      { id: "fr_kor5", areaId: "kor_5", hours: [["12:00", "00:00"]], radiusKm: 6, accepting: true, prepMinutes: 22 },
      { id: "fr_bell", areaId: "bellandur", hours: [["12:00", "00:00"]], radiusKm: 6, accepting: true, prepMinutes: 22 },
    ],
    menu: [
      veg("fr_margherita", "Margherita", 299, "Pizza", {
        variants: { label: "Size", options: [{ id: "regular", name: "Regular 8\"", price: 299 }, { id: "large", name: "Large 12\"", price: 499 }] },
        addOns: [{ id: "extra_cheese", name: "Extra mozzarella", price: 60 }, { id: "jalapeno", name: "Jalapeños", price: 40 }],
      }),
      nonVeg("fr_pepperoni", "Pepperoni", 399, "Pizza", {
        variants: { label: "Size", options: [{ id: "regular", name: "Regular 8\"", price: 399 }, { id: "large", name: "Large 12\"", price: 649 }] },
        addOns: [{ id: "extra_cheese", name: "Extra mozzarella", price: 60 }],
      }),
      veg("fr_funghi", "Funghi", 349, "Pizza", {
        variants: { label: "Size", options: [{ id: "regular", name: "Regular 8\"", price: 349 }, { id: "large", name: "Large 12\"", price: 579 }] },
      }),
      veg("fr_arrabbiata", "Penne Arrabbiata", 279, "Pasta"),
      veg("fr_garlic_bread", "Garlic Bread", 149, "Sides"),
      drink("fr_iced_tea", "Lemon Iced Tea", 99),
      dessert("fr_tiramisu", "Tiramisu", 219),
    ],
    offers: [{ id: "fr_free_bread", title: "Free garlic bread on orders above ₹799", type: "free_item", itemId: "fr_garlic_bread", min: 799 }],
  },
  {
    id: "red_lantern_wok",
    name: "Red Lantern Wok",
    cuisine: "Chinese, Indo-Chinese",
    rating: 4.0,
    branches: [
      { id: "rlw_hsr7", areaId: "hsr_s7", hours: [["12:00", "23:30"]], radiusKm: 5, accepting: true, prepMinutes: 18 },
      { id: "rlw_madi", areaId: "madiwala", hours: [["12:00", "23:30"]], radiusKm: 5, accepting: true, prepMinutes: 18 },
    ],
    menu: [
      veg("rlw_veg_hakka", "Veg Hakka Noodles", 180, "Noodles"),
      nonVeg("rlw_chicken_hakka", "Chicken Hakka Noodles", 210, "Noodles"),
      veg("rlw_gobi_manchurian", "Gobi Manchurian", 190, "Starters", {
        variants: { label: "Style", options: [{ id: "dry", name: "Dry", price: 190 }, { id: "gravy", name: "Gravy", price: 200 }] },
      }),
      nonVeg("rlw_chilli_chicken", "Chilli Chicken", 240, "Starters", {
        variants: { label: "Style", options: [{ id: "dry", name: "Dry", price: 240 }, { id: "gravy", name: "Gravy", price: 250 }] },
      }),
      veg("rlw_veg_fried_rice", "Veg Fried Rice", 170, "Rice"),
      nonVeg("rlw_egg_fried_rice", "Egg Fried Rice", 190, "Rice"),
      drink("rlw_cola", "Cola (300 ml)", 45),
    ],
    offers: [],
  },
  {
    id: "guntur_meals_mess",
    name: "Guntur Meals Mess",
    cuisine: "Andhra, Meals",
    rating: 4.3,
    branches: [
      { id: "gmm_bom", areaId: "bommanahalli", hours: [["11:30", "15:30"], ["19:00", "22:30"]], radiusKm: 5, accepting: true, prepMinutes: 15 },
      { id: "gmm_hsr1", areaId: "hsr_s1", hours: [["11:30", "15:30"], ["19:00", "22:30"]], radiusKm: 5, accepting: true, prepMinutes: 15 },
    ],
    menu: [
      veg("gmm_veg_meals", "Andhra Veg Meals", 170, "Meals", { pack: 20 }),
      nonVeg("gmm_chicken_meals", "Andhra Chicken Meals", 250, "Meals", { pack: 20 }),
      nonVeg("gmm_gongura_mutton", "Gongura Mutton", 320, "Curries"),
      nonVeg("gmm_chicken_fry", "Guntur Chicken Fry", 260, "Starters"),
      veg("gmm_pappu", "Tomato Pappu", 110, "Curries"),
      drink("gmm_buttermilk", "Spiced Buttermilk", 30),
    ],
    offers: [],
  },
  {
    id: "kempu_donne_biryani",
    name: "Kempu Donne Biryani",
    cuisine: "Biryani, Karnataka",
    rating: 4.2,
    branches: [
      { id: "kdb_kudlu", areaId: "kudlu", hours: [["11:00", "22:00"]], radiusKm: 5, accepting: true, prepMinutes: 15 },
      { id: "kdb_haralur", areaId: "haralur", hours: [["11:00", "22:00"]], radiusKm: 5, accepting: true, prepMinutes: 15 },
    ],
    menu: [
      nonVeg("kdb_chicken_donne", "Chicken Donne Biryani", 220, "Biryani", { pack: 15 }),
      nonVeg("kdb_mutton_donne", "Mutton Donne Biryani", 320, "Biryani", { pack: 15 }),
      veg("kdb_veg_pulao", "Veg Pulao", 150, "Rice"),
      nonVeg("kdb_chicken_kabab", "Chicken Kabab (dry)", 200, "Starters"),
      drink("kdb_buttermilk", "Buttermilk", 30),
    ],
    offers: [{ id: "kdb_flat30", title: "₹30 off on orders above ₹249", type: "flat", amount: 30, min: 249 }],
  },
  {
    id: "patty_stack_burgers",
    name: "Patty Stack Burgers",
    cuisine: "Burgers, American",
    rating: 4.1,
    branches: [
      { id: "psb_hsr2", areaId: "hsr_s2", hours: [["11:00", "02:00"]], radiusKm: 5, accepting: true, prepMinutes: 15 },
      { id: "psb_kor6", areaId: "kor_6", hours: [["11:00", "02:00"]], radiusKm: 5, accepting: true, prepMinutes: 15 },
    ],
    menu: [
      veg("psb_classic_veg", "Classic Veg Burger", 159, "Burgers", {
        addOns: [{ id: "cheese_slice", name: "Cheese slice", price: 25 }, { id: "make_meal", name: "Make it a meal (fries + cola)", price: 99 }],
      }),
      nonVeg("psb_crispy_chicken", "Crispy Chicken Burger", 199, "Burgers", {
        addOns: [{ id: "cheese_slice", name: "Cheese slice", price: 25 }, { id: "make_meal", name: "Make it a meal (fries + cola)", price: 99 }],
      }),
      nonVeg("psb_double_smash", "Double Smash Burger", 279, "Burgers", {
        addOns: [{ id: "make_meal", name: "Make it a meal (fries + cola)", price: 99 }],
      }),
      veg("psb_fries", "Peri-peri Fries", 119, "Sides"),
      drink("psb_shake", "Chocolate Shake", 149),
      drink("psb_cola", "Cola (300 ml)", 45),
    ],
    offers: [{ id: "psb_pct25", title: "25% off up to ₹75 on orders above ₹299", type: "percent", percent: 25, max: 75, min: 299 }],
  },
  {
    id: "shawarma_street",
    name: "Shawarma Street Co.",
    cuisine: "Arabian, Rolls",
    rating: 4.0,
    branches: [
      { id: "ssc_eji", areaId: "ejipura", hours: [["16:00", "02:00"]], radiusKm: 5, accepting: true, prepMinutes: 12 },
      { id: "ssc_agara", areaId: "agara", hours: [["16:00", "02:00"]], radiusKm: 5, accepting: true, prepMinutes: 12 },
    ],
    menu: [
      nonVeg("ssc_chicken_roll", "Chicken Shawarma Roll", 140, "Rolls"),
      nonVeg("ssc_plate", "Chicken Shawarma Plate", 220, "Plates"),
      veg("ssc_falafel_roll", "Falafel Roll", 130, "Rolls"),
      veg("ssc_hummus", "Hummus with Pita", 160, "Sides"),
      drink("ssc_mint_lime", "Mint Lime Cooler", 70),
    ],
    offers: [],
  },
  {
    id: "mithai_mahal",
    name: "Mithai Mahal Sweets",
    cuisine: "Sweets, Chaat",
    rating: 4.3,
    branches: [
      { id: "mm_madi", areaId: "madiwala", hours: [["09:00", "22:00"]], radiusKm: 6, accepting: true, prepMinutes: 10 },
    ],
    menu: [
      dessert("mm_kaju_katli", "Kaju Katli (250 g)", 280, { category: "Sweets" }),
      dessert("mm_rasmalai", "Rasmalai (2 pcs)", 110, { category: "Sweets" }),
      dessert("mm_mysore_pak", "Mysore Pak (250 g)", 220, { category: "Sweets" }),
      veg("mm_pani_puri", "Pani Puri", 70, "Chaat"),
      veg("mm_dahi_puri", "Dahi Puri", 90, "Chaat"),
    ],
    offers: [],
  },
  {
    id: "bombay_pav_stop",
    name: "Bombay Pav Stop",
    cuisine: "Street Food, Mumbai",
    rating: 4.1,
    branches: [
      { id: "bps_hsr4", areaId: "hsr_s4", hours: [["16:00", "23:00"]], radiusKm: 4, accepting: true, prepMinutes: 12 },
    ],
    menu: [
      veg("bps_pav_bhaji", "Pav Bhaji", 140, "Mains", { addOns: [{ id: "extra_pav", name: "Extra pav (2)", price: 30 }, { id: "butter", name: "Extra butter", price: 20 }] }),
      veg("bps_vada_pav", "Vada Pav", 50, "Snacks"),
      veg("bps_misal", "Misal Pav", 120, "Mains"),
      veg("bps_bombay_sandwich", "Bombay Masala Sandwich", 110, "Snacks"),
      drink("bps_kokum", "Kokum Sherbet", 50),
    ],
    offers: [],
  },
  {
    id: "sushi_ronin",
    name: "Sushi Ronin Bowl",
    cuisine: "Japanese, Sushi",
    rating: 4.5,
    branches: [
      { id: "srb_indira", areaId: "indiranagar", hours: [["12:00", "23:00"]], radiusKm: 6, accepting: true, prepMinutes: 25 },
    ],
    menu: [
      nonVeg("srb_salmon_roll", "Salmon Avocado Roll (8 pcs)", 549, "Sushi"),
      veg("srb_veg_roll", "Cucumber Avocado Roll (8 pcs)", 399, "Sushi"),
      nonVeg("srb_chicken_katsu", "Chicken Katsu Bowl", 449, "Bowls"),
      veg("srb_ramen", "Miso Veg Ramen", 399, "Ramen"),
    ],
    offers: [],
  },
  {
    id: "coastal_catch",
    name: "Coastal Catch Mangalore",
    cuisine: "Mangalorean, Seafood",
    rating: 4.4,
    branches: [
      { id: "cc_bell", areaId: "bellandur", hours: [["12:00", "23:00"]], radiusKm: 6, accepting: true, prepMinutes: 25 },
      { id: "cc_kor1", areaId: "kor_1", hours: [["12:00", "23:00"]], radiusKm: 6, accepting: false, pausedReason: "The kitchen has paused online orders today.", prepMinutes: 25 },
    ],
    menu: [
      nonVeg("cc_fish_thali", "Fish Thali", 320, "Meals", { pack: 20 }),
      nonVeg("cc_ghee_roast", "Chicken Ghee Roast", 340, "Mains"),
      nonVeg("cc_prawn_fry", "Prawn Rava Fry", 380, "Starters", { soldOut: ["cc_bell"] }),
      nonVeg("cc_kori_rotti", "Kori Rotti", 300, "Mains"),
      veg("cc_neer_dosa", "Neer Dosa (4 pcs)", 90, "Breads"),
      drink("cc_sol_kadhi", "Sol Kadhi", 70),
    ],
    offers: [{ id: "cc_flat75", title: "₹75 off on orders above ₹599", type: "flat", amount: 75, min: 599 }],
  },
  {
    id: "paratha_project",
    name: "The Paratha Project",
    cuisine: "North Indian, Parathas",
    rating: 4.2,
    branches: [
      { id: "pp_hsr7", areaId: "hsr_s7", hours: [["08:00", "23:00"]], radiusKm: 5, accepting: true, prepMinutes: 15 },
      { id: "pp_btm2", areaId: "btm_2", hours: [["08:00", "23:00"]], radiusKm: 5, accepting: true, prepMinutes: 15 },
    ],
    menu: [
      veg("pp_aloo", "Aloo Paratha", 120, "Parathas", { addOns: [{ id: "curd", name: "Curd", price: 25 }, { id: "butter", name: "Extra butter", price: 20 }] }),
      veg("pp_paneer", "Paneer Paratha", 150, "Parathas", { addOns: [{ id: "curd", name: "Curd", price: 25 }] }),
      veg("pp_gobi", "Gobi Paratha", 130, "Parathas"),
      nonVeg("pp_keema", "Chicken Keema Paratha", 180, "Parathas"),
      drink("pp_chaas", "Masala Chaas", 40),
    ],
    offers: [],
  },
  {
    id: "kulfi_and_co",
    name: "Kulfi & Co. Desserts",
    cuisine: "Desserts, Ice Cream",
    rating: 4.6,
    branches: [
      { id: "kul_hsr1", areaId: "hsr_s1", hours: [["12:00", "01:00"]], radiusKm: 5, accepting: true, prepMinutes: 5 },
    ],
    menu: [
      dessert("kul_malai", "Malai Kulfi", 80),
      dessert("kul_pista", "Pista Kulfi", 90),
      dessert("kul_mango", "Mango Kulfi", 90, { soldOut: ["kul_hsr1"] }),
      dessert("kul_falooda", "Royal Falooda", 160),
      dessert("kul_brownie", "Brownie with Ice Cream", 180),
    ],
    offers: [],
  },
  {
    id: "thai_basil_bowl",
    name: "Thai Basil Bowl House",
    cuisine: "Thai, Asian",
    rating: 4.2,
    branches: [
      { id: "tbb_kor5", areaId: "kor_5", hours: [["12:00", "22:30"]], radiusKm: 6, accepting: true, prepMinutes: 20 },
    ],
    menu: [
      veg("tbb_green_curry_veg", "Thai Green Curry with Rice (Veg)", 299, "Curries"),
      nonVeg("tbb_green_curry_chicken", "Thai Green Curry with Rice (Chicken)", 349, "Curries"),
      veg("tbb_pad_thai_veg", "Pad Thai (Veg)", 279, "Noodles"),
      nonVeg("tbb_basil_chicken", "Basil Chicken with Jasmine Rice", 329, "Bowls"),
      drink("tbb_thai_iced_tea", "Thai Iced Tea", 129),
    ],
    offers: [],
  },
  {
    id: "nandi_military_hotel",
    name: "Nandi Military Hotel",
    cuisine: "Karnataka, Non-veg",
    rating: 4.3,
    branches: [
      { id: "nmh_ecity", areaId: "e_city", hours: [["11:00", "16:00"], ["19:00", "23:00"]], radiusKm: 6, accepting: true, prepMinutes: 20 },
      { id: "nmh_bom", areaId: "bommanahalli", hours: [["11:00", "16:00"], ["19:00", "23:00"]], radiusKm: 6, accepting: true, prepMinutes: 20 },
    ],
    menu: [
      nonVeg("nmh_mutton_pulao", "Mutton Pulao", 300, "Rice"),
      nonVeg("nmh_chicken_sukka", "Chicken Sukka", 260, "Starters"),
      nonVeg("nmh_mutton_chops", "Mutton Chops", 340, "Mains"),
      veg("nmh_ragi_mudde", "Ragi Mudde with Saaru", 120, "Meals"),
    ],
    offers: [],
  },
  {
    id: "fresh_press",
    name: "Fresh Press Juice Bar",
    cuisine: "Juices, Smoothies",
    rating: 4.2,
    branches: [
      { id: "fp_hsr2", areaId: "hsr_s2", hours: [["07:00", "22:00"]], radiusKm: 5, accepting: true, prepMinutes: 7 },
    ],
    menu: [
      drink("fp_watermelon", "Watermelon Juice", 90),
      drink("fp_mosambi", "Mosambi Juice", 90),
      drink("fp_banana_smoothie", "Banana Peanut Smoothie", 140),
      drink("fp_tender_coconut", "Tender Coconut Water", 70, { soldOut: ["fp_hsr2"] }),
    ],
    offers: [],
  },
  {
    id: "kebab_kothi",
    name: "Kebab Kothi",
    cuisine: "Mughlai, Kebabs",
    rating: 4.4,
    branches: [
      { id: "kk_haralur", areaId: "haralur", hours: [["17:00", "01:00"]], radiusKm: 6, accepting: true, prepMinutes: 25 },
    ],
    menu: [
      nonVeg("kk_seekh", "Mutton Seekh Kebab", 320, "Kebabs"),
      nonVeg("kk_tangdi", "Tangdi Kebab (2 pcs)", 280, "Kebabs"),
      veg("kk_paneer_tikka", "Paneer Tikka", 250, "Kebabs"),
      veg("kk_rumali", "Rumali Roti", 40, "Breads"),
      dessert("kk_phirni", "Phirni", 90),
    ],
    offers: [{ id: "kk_pct15", title: "15% off up to ₹100 on orders above ₹499", type: "percent", percent: 15, max: 100, min: 499 }],
  },
];
