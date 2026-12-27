/* ==========================================================================
   CATEGORIES  -  the departments of your shop (shown in the menu and on the home page).

   HOW TO CHANGE THIS FILE
   - To rename a category: change its "name" and "description". Leave "slug" alone
     unless you also change it on every product (see below).
   - To add a category: copy one block (from { to },), paste it, and give it a new slug.
   - To remove a category: delete its block. First move or delete the products that use it.

   WHAT EACH FIELD MEANS
   slug         Short id used in web addresses and in data/products.js ("category: 'living-room'").
                Lower-case letters and dashes only, no spaces. Must be unique.
   name         The name visitors see.
   description  One sentence shown under the name.
   shape        Which drawing to show for the category. One of: chair, sofa, table, desk, bed,
                shelf, lamp, pendant, vase, plant, rug, cushion, candle, mirror, clock, basket,
                mug, bowl, pan, board, stool, bench, frame, throw.
   color        Soft background colour behind the drawing (a hex colour code).
   featured     true = show this category on the home page. false = menu and shop page only.

   Note: if your text contains an apostrophe, type it as \'  (for example 'Children\'s room').
   ========================================================================== */
window.SHOP_DATA = window.SHOP_DATA || {};

window.SHOP_DATA.categories = [
  {
    slug: 'living-room',
    name: 'Living room',
    description: 'Sofas, armchairs, coffee tables and rugs for the room where everyone ends up.',
    shape: 'sofa',
    color: '#d9cbb3',
    featured: true
  },
  {
    slug: 'bedroom',
    name: 'Bedroom',
    description: 'Bed frames, bedside tables and soft linen for a calm end to the day.',
    shape: 'bed',
    color: '#c5ccd3',
    featured: true
  },
  {
    slug: 'dining',
    name: 'Dining',
    description: 'Tables, chairs, benches and tableware made for long, unhurried meals.',
    shape: 'table',
    color: '#dcc3a6',
    featured: true
  },
  {
    slug: 'lighting',
    name: 'Lighting',
    description: 'Pendants, lamps and candlelight to make a room feel warm after dark.',
    shape: 'pendant',
    color: '#e6d7ac',
    featured: true
  },
  {
    slug: 'decor',
    name: 'Decor',
    description: 'Vases, frames, clocks and candles, the small things that finish a room.',
    shape: 'vase',
    color: '#d3c0c8',
    featured: true
  },
  {
    slug: 'kitchen',
    name: 'Kitchen',
    description: 'Cookware, boards, mugs and baskets you will reach for every day.',
    shape: 'pan',
    color: '#c2cdb8',
    featured: true
  },
  {
    slug: 'office',
    name: 'Office',
    description: 'Desks, task chairs, shelves and lamps for a tidy place to work at home.',
    shape: 'desk',
    color: '#b9c6cf',
    featured: false
  },
  {
    slug: 'outdoor',
    name: 'Outdoor',
    description: 'Benches, seating, planters and rugs built to live outside all year.',
    shape: 'bench',
    color: '#b5c8b0',
    featured: false
  }
];
