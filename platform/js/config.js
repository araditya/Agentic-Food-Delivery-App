// Where Tiffin Relay and the restaurant sites it calls are published.
// Written by tools/build_all.mjs from origins.json: do not edit by hand.

/**
 * The restaurants that publish their own agent site, with the page a visitor can open.
 */
export const PARTNER_SITES = {
  udupi_tiffin_corner: { restaurant: "Udupi Tiffin Corner", page: "http://localhost:8081/" },
  malabar_spice_kitchen: { restaurant: "Malabar Spice Kitchen", page: "http://[::1]:8082/" },
  momo_mountain: { restaurant: "Momo Mountain", page: "http://localhost:8083/" },
};
