// Where Tiffin Relay and the restaurant sites it calls are published. tools/set_origins.mjs
// rewrites these URLs (and the same URLs in the .hocon files and manifests) for local
// testing or for production, from origins.json at the project root.

/**
 * The restaurants that publish their own agent site, with the page a visitor can open.
 */
export const PARTNER_SITES = {
  udupi_tiffin_corner: { restaurant: "Udupi Tiffin Corner", page: "http://localhost:8081/" },
  malabar_spice_kitchen: { restaurant: "Malabar Spice Kitchen", page: "http://[::1]:8082/" },
  momo_mountain: { restaurant: "Momo Mountain", page: "http://localhost:8083/" },
};
