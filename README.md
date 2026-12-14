# Tiffin Relay

An agentic food delivery demo for the [Open Agentic Web challenge](https://github.com/araditya/agentic-web-hackathon).
You type one request, for example *"2 Hyderabadi chicken biryani from Nawab's and 3 masala dosa from Udupi Tiffin Corner, deliver home"*.
The assistant finds the restaurants near your address, picks the branch, fills the cart, adds anything the menu needs (a size, an add-on, a drink or offer worth mentioning) and opens the bill.
You approve the payment. That is two clicks: **Send**, then **Approve and place the order**.

The assistant stops and asks only when:

- a restaurant or dish name matches more than one place or item;
- more than one branch of the same restaurant delivers to you;
- a restaurant cannot take the order: the dish is sold out, the branch is closed or past its last-order time, it is paused, or your address is outside its delivery radius.
  It tells you why in the chat, and you choose what to do next.

One checkout can hold dishes from up to four restaurants. Each restaurant gets its own order and can still decline it. A declined order is refunded and its items stay in your cart.

## This is a demo, not a real service

- **Made-up restaurants in real localities.** The 24 restaurants, menus, prices, stock and hours are invented. They sit in real areas within about 5 miles (8 km) of HSR Layout, Bengaluru 560102: Koramangala, BTM Layout, Bellandur, Agara, Sarjapur Road and others. Real restaurant names were not used: invented menus, prices and stock-outs under a real business's name would misrepresent it.
- **Payments are simulated.** The payment dialog accepts only the test OTP `123456`. Never type a real OTP, card CVC or UPI PIN here. The OTP is checked on the page; the AI model never sees it.
- **No food is cooked or delivered.** Orders live in your browser's memory and are gone when you reload.

### Why not Swiggy

The brief was to test this on Swiggy. Swiggy has an official MCP server, but its README says third-party apps are not permitted for now, sign-in returns only to whitelisted clients (Claude, ChatGPT, VS Code, Postman, localhost), and orders are cash on delivery and cannot be cancelled.
A public website calling it was not possible, and a test order would be a real, non-cancellable order.
So the demo invents its own platform and uses no Swiggy name or branding.
The site actions in `platform/site-actions.js` are the seam where a real delivery API would plug in.

## What is in the repository

| Folder | Site | What it does |
|---|---|---|
| `platform/` | Tiffin Relay | The delivery platform. Two agents: `relay_concierge` finds restaurants, reads menus and fills the cart; `relay_checkout` places the order after your approval. It can ask the three restaurant sites about ingredients, allergens and spice, after a consent card. |
| `restaurants/udupi_tiffin_corner/` | Udupi Tiffin Corner | A restaurant's own site, on its own origin: menu with ingredients and allergens, branches and hours, and an assistant that answers questions about them. |
| `restaurants/malabar_spice_kitchen/` | Malabar Spice Kitchen | Same, for a Kerala restaurant. |
| `restaurants/momo_mountain/` | Momo Mountain | Same, for a Tibetan and Nepali restaurant. |
| `restaurants/source/` | | The template and kitchen notes the three restaurant sites are generated from. Edit here, not in the generated folders. |
| `tools/agentify/` | | The agentify-website skill's scripts and runtime (Apache 2.0, see its LICENSE). |
| `tools/build_all.mjs` | | Builds all four sites for an environment from `origins.json`. |

Every site also shares read actions with other sites through its bridge (`bridge/bridge-actions.js`): the platform shares `find_restaurants` and `get_menu`, and each restaurant shares `get_restaurant_info`.

### Open Agentic Web checklist

- Public `agent-manifest.json`, `<network>.network.json` (built from HOCON) and `links.json` on every site, with CORS headers in `_headers`.
- Two or more agents on the platform; every answer about restaurants, menus and bills comes from site actions (grounded), not from the model.
- Calls networks on three other origins, each after a consent card; `peer_policy` is closed and lists exactly those origins.
- Irreversible action (`place_order`) runs only after the payment dialog is approved; the dialog shows each restaurant's bill, the address and the payment method.
- Bring your own key: the visitor's AI key stays in their browser.

## Run it on your computer

You need Node.js 20 or later. No install step: there are no dependencies.

```sh
node tools/build_all.mjs --env local
node tools/agentify/scripts/serve_site.mjs platform --port 8080 --open-as 127.0.0.1
node tools/agentify/scripts/serve_site.mjs restaurants/udupi_tiffin_corner --port 8081 --open-as localhost
node tools/agentify/scripts/serve_site.mjs restaurants/malabar_spice_kitchen --host ::1 --port 8082
node tools/agentify/scripts/serve_site.mjs restaurants/momo_mountain --port 8083 --open-as localhost
```

Run each server in its own terminal, then open http://127.0.0.1:8080/.
In **AI model settings** on the page, select **Connect with OpenRouter** or paste a key from any provider listed there.

If your machine has no IPv6 (the Malabar server fails with `EAFNOSUPPORT`), build with `--env local_ipv4` and start Malabar with `--port 8082 --open-as localhost` instead.

### Things to try

- *"2 plates of chicken biryani from Nawab's, deliver to my office"*: a dish match and an address change in one request.
- *"Masala dosa from Udupi"*: two restaurants match "Udupi", so it asks which one.
- *"Is the beef fry at Malabar coconut-free?"*: asks Malabar Spice Kitchen's own site, after a consent card.
- **Demo settings** at the bottom of the page: set the clock to 3:30 am to see closed restaurants, or make restaurants decline orders to see the refund flow.

### Tests

```sh
node --test platform/tests/*.test.mjs restaurants/*/tests/*.test.mjs
```

45 tests: the bill rules with hand-computed totals, matching and branch choice, refusals, the payment dialog (a wrong OTP places nothing), and each site's agents and bridge run against a scripted model.

To check that a partner site can be called, with all four servers running:

```sh
node tools/agentify/scripts/check_partner.mjs http://localhost:8081/udupi_tiffin_corner --origin http://127.0.0.1:8080
```

## Deploy

Each site is a folder of static files. They must be on four different origins, because the challenge asks for calls to a network on another origin.
Any static host that serves a `_headers` file works; these steps use Cloudflare Pages.

1. Create four Pages projects and note each one's address, for example `https://tiffin-relay.pages.dev`.
2. Put those addresses in the `production` block of `origins.json`.
3. Build: `node tools/build_all.mjs --env production`. This writes the partner URLs into the platform's network and `allowed_peers`, points each restaurant at the platform, and writes every `_headers` file.
4. Upload each folder as its own project, for example with Wrangler:

   ```sh
   npx wrangler pages deploy platform --project-name tiffin-relay
   npx wrangler pages deploy restaurants/udupi_tiffin_corner --project-name udupi-tiffin-corner
   npx wrangler pages deploy restaurants/malabar_spice_kitchen --project-name malabar-spice-kitchen
   npx wrangler pages deploy restaurants/momo_mountain --project-name momo-mountain
   ```

5. Check each partner from the platform's address:

   ```sh
   node tools/agentify/scripts/check_partner.mjs https://udupi-tiffin-corner.pages.dev/udupi_tiffin_corner --origin https://tiffin-relay.pages.dev
   ```

6. Rebuild with `--env local` before you work locally again.

### Optional: pay for visitors' model calls

By default each visitor brings their own AI key. To let visitors try the demo without one, put a small Cloudflare Worker in front of OpenRouter that holds your key as a Worker secret, accepts requests only from your platform's origin, caps the request size and model, and rate-limits per visitor. Then point the manifest's router at the Worker's address.
Never put the key in any file under `platform/`: everything there is public.

### List it on the challenge

After deploying, add a row to `docs/agentic_websites.md` in the challenge repository:

```
|https://tiffin-relay.pages.dev/|Tiffin Relay| Order from several restaurants in one message: the assistant finds the restaurants and branches that deliver to you, fills the cart, adds required choices and offers, and asks only when a name is ambiguous or a restaurant cannot take the order. You approve one simulated payment. Made-up restaurants around HSR Layout, Bengaluru; asks three restaurant sites on other origins about ingredients and allergens after a consent card. Callable by peers: its bridge shares restaurant search and menus.| <your DevPost team> | [Link](https://tiffin-relay.pages.dev/tiffin_relay.network.json) |
```

## Limits

- The cart and orders are kept in memory; a reload clears them.
- Distances are straight-line, not road distance.
- One branch per restaurant in a checkout; at most 4 restaurants, 20 of a dish and 60 items.
- The assistant's quality depends on the model you choose; small free models sometimes need a second message.
