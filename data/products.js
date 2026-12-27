/* ==========================================================================
   PRODUCTS  -  everything the shop sells. One block per product, from { to },

   HOW TO CHANGE THIS FILE
   - To change a product: find its block (search for the name) and edit the text
     between the quotes, or the numbers. Save, then refresh the browser.
   - To add a product: copy a whole block, paste it after the last one, and give it
     a new id, slug and sku. Every block except the last ends with  },
   - To remove a product: delete its whole block.
   - To mark a product sold out: set  stock: 0
   - To put a product on sale: set "price" to the new price and "compareAt" to the old one.
   - If your text contains an apostrophe, type it as \'  (for example 'the maker\'s mark').
   (The Admin > Products page can also do all of this and export a new copy of this file.)

   WHAT EACH FIELD MEANS
   id            Unique code, never shown to visitors (p001, p002 ...). Do not reuse one.
   slug          Unique name used in the web address. Lower-case letters and dashes only.
   sku           Your stock code, shown on the product page and on orders.
   name          Product name.
   brand         Maker or brand name. Products with the same brand are grouped in the filters.
   category      Must match a "slug" in data/categories.js.
   price         Selling price as a plain number in your base currency (no symbol).
   compareAt     Old price, shown crossed out. Must be higher than price. Use null when not on sale.
   stock         How many you have. 0 = sold out. 5 or fewer shows a "low stock" note.
   rating        Average star rating, 1 to 5.
   reviewCount   How many reviews that rating is based on.
   sold          How many have been sold (used for the "Bestselling" sort).
   createdAt     Date added, as 'YYYY-MM-DD'. Recent products get a "New" badge.
   featured      true = may appear in the home page "Featured" section.
   tags          Free labels. 'bestseller' and 'eco' show a badge; the rest help search.
   colors        Colour choices: a name and a hex colour code each. Use [] for none.
   options       Other choices, for example sizes. Use [] for none.
   optionPrices  Extra cost for a choice, written as 'Option name:Value': amount.
                 Example: 'Size:Large': 40 adds 40 when Large is picked. Use {} for none.
   shape         Which drawing stands in for a photo. One of: chair, sofa, table, desk, bed,
                 shelf, lamp, pendant, vase, plant, rug, cushion, candle, mirror, clock, basket,
                 mug, bowl, pan, board, stool, bench, frame, throw.
   images        Your real photos. Put the files in assets/products/ and list them here, e.g.
                 images: ['assets/products/oslo-1.jpg', 'assets/products/oslo-2.jpg']
                 The first one is the main picture. Leave as [] to keep the drawing.
   short         One-line summary shown on cards and under the product name.
   description   Longer text. Write \n\n where a new paragraph should start.
   features      Bullet points.
   specs         Details table. Left side is the label, right side is the value.
                 A label with a space in it needs quotes, for example 'Seat height'.
   ========================================================================== */
window.SHOP_DATA = window.SHOP_DATA || {};

window.SHOP_DATA.products = [

  /* ---- Living room ------------------------------------------------------ */
  {
    id: 'p001', slug: 'oslo-lounge-chair', sku: 'NK-0001',
    name: 'Oslo lounge chair', brand: 'Fjord Studio', category: 'living-room',
    price: 249, compareAt: 329,
    stock: 14,
    rating: 4.6, reviewCount: 128, sold: 320,
    createdAt: '2026-06-18', featured: true,
    tags: ['bestseller', 'eco', 'small-space'],
    colors: [{ name: 'Oat', hex: '#d9c9b0' }, { name: 'Moss', hex: '#6f7d5c' }, { name: 'Clay', hex: '#b9765a' }],
    options: [],
    optionPrices: {},
    shape: 'chair',
    images: [],
    short: 'A low, relaxed armchair with a solid oak frame and a wool-blend seat.',
    description: 'The Oslo is the chair people end up sitting in. The seat is set low and tilted back a little, so you settle in without sinking, and the arms are wide enough to rest a cup on.\n\nThe frame is solid oak from managed forests, joined with wooden dowels instead of metal brackets. The cushions are covered in a hard-wearing wool blend, and the covers zip off for cleaning.\n\nIt arrives in two parts and goes together in about ten minutes with the key in the box.',
    features: [
      'Solid oak frame from certified forests',
      'Zip-off cushion covers for easy cleaning',
      'Wool-blend fabric tested for daily use',
      'Felt pads included to protect floors',
      'Goes together in about 10 minutes'
    ],
    specs: { Material: 'Oak, wool blend, foam', Dimensions: '72 x 80 x 76 cm', 'Seat height': '40 cm', Weight: '11 kg', Care: 'Vacuum; dry clean covers', Warranty: '5 years' }
  },
  {
    id: 'p002', slug: 'haven-sofa', sku: 'NK-0002',
    name: 'Haven sofa', brand: 'Hearthline', category: 'living-room',
    price: 1150, compareAt: null,
    stock: 8,
    rating: 4.7, reviewCount: 86, sold: 142,
    createdAt: '2026-07-02', featured: true,
    tags: ['family', 'made-to-last'],
    colors: [{ name: 'Oat', hex: '#d9c9b0' }, { name: 'Slate', hex: '#6b7480' }, { name: 'Rust', hex: '#a8603f' }],
    options: [{ name: 'Size', values: ['2-seater', '3-seater'] }],
    optionPrices: { 'Size:3-seater': 240 },
    shape: 'sofa',
    images: [],
    short: 'A deep, comfortable sofa with feather-wrapped cushions and washable covers.',
    description: 'Haven is built for evenings that run long. The seat is deep enough to tuck your feet up, and the back cushions are soft at the top and firmer at the base so you are supported, not swallowed.\n\nUnderneath is a kiln-dried hardwood frame with sprung seating, the same construction used in sofas that last for decades. Every cover comes off and can go in a cool machine wash.\n\nThe sofa is delivered to the room of your choice with the legs packed inside. They screw on by hand.',
    features: [
      'Kiln-dried hardwood frame with sprung seat',
      'Feather-wrapped foam cushions hold their shape',
      'All covers removable and machine washable',
      'Solid oak legs, screw on by hand',
      'Delivered to the room of your choice',
      'Fits through a standard 76 cm doorway'
    ],
    specs: { Material: 'Hardwood, cotton-linen blend, feather and foam', Dimensions: '2-seater 176 x 96 x 82 cm; 3-seater 216 x 96 x 82 cm', 'Seat depth': '60 cm', Weight: '48 to 58 kg', Care: 'Machine wash covers at 30 C', Warranty: '10 years on the frame' }
  },
  {
    id: 'p003', slug: 'tide-coffee-table', sku: 'NK-0003',
    name: 'Tide coffee table', brand: 'Alder & Ash', category: 'living-room',
    price: 320, compareAt: null,
    stock: 3,
    rating: 4.5, reviewCount: 54, sold: 96,
    createdAt: '2026-07-21', featured: false,
    tags: ['handmade', 'solid-wood'],
    colors: [],
    options: [{ name: 'Material', values: ['Oak', 'Walnut'] }],
    optionPrices: { 'Material:Walnut': 60 },
    shape: 'table',
    images: [],
    short: 'A round solid wood coffee table with a softly curved edge and a lower shelf.',
    description: 'The Tide table has no sharp corners, which makes it easy to walk around and kind to small knees. The top is cut from solid boards, with the edge shaped by hand so it feels smooth under your palm.\n\nA slatted shelf below keeps books, remotes and a basket of toys out of the way. Each table is finished with a clear hard-wax oil that lets the grain show and can be refreshed at home.',
    features: [
      'Solid oak or walnut, no veneer',
      'Rounded edge shaped by hand',
      'Lower shelf for books and baskets',
      'Hard-wax oil finish, easy to refresh',
      'Made in small batches'
    ],
    specs: { Material: 'Solid oak or solid walnut', Dimensions: '90 cm across, 38 cm high', Weight: '19 kg', Care: 'Wipe with a damp cloth; re-oil once a year', Assembly: 'Legs attach with 8 bolts' }
  },
  {
    id: 'p004', slug: 'ridge-wool-rug', sku: 'NK-0004',
    name: 'Ridge wool rug', brand: 'Fieldhouse', category: 'living-room',
    price: 189, compareAt: null,
    stock: 26,
    rating: 4.4, reviewCount: 212, sold: 540,
    createdAt: '2026-06-09', featured: false,
    tags: ['bestseller', 'handmade'],
    colors: [{ name: 'Natural', hex: '#d8cfc0' }, { name: 'Charcoal', hex: '#4a4a4c' }, { name: 'Sage', hex: '#9aa58c' }],
    options: [{ name: 'Size', values: ['120 x 180 cm', '160 x 230 cm', '200 x 300 cm'] }],
    optionPrices: { 'Size:160 x 230 cm': 110, 'Size:200 x 300 cm': 260 },
    shape: 'rug',
    images: [],
    short: 'A thick, hand-woven wool rug with a raised ribbed texture.',
    description: 'Ridge is woven by hand on a flat loom, with thicker rows that give it a gentle ribbed feel underfoot. It is heavy enough to lie flat without curling at the corners.\n\nWool is naturally springy and resists marks, so the rug recovers well from furniture and foot traffic. Like all new wool rugs it will shed a little for the first few weeks; regular vacuuming settles it.',
    features: [
      'Hand-woven from 100% wool',
      'Ribbed texture hides everyday marks',
      'Cotton backing, lies flat',
      'Suitable for underfloor heating',
      'Three sizes'
    ],
    specs: { Material: '100% wool pile, cotton backing', Thickness: '12 mm', Weight: '6 kg (smallest size)', Care: 'Vacuum weekly without a beater bar; blot spills', Origin: 'Woven by hand' }
  },
  {
    id: 'p005', slug: 'linden-bookshelf', sku: 'NK-0005',
    name: 'Linden bookshelf', brand: 'Alder & Ash', category: 'living-room',
    price: 420, compareAt: 495,
    stock: 11,
    rating: 4.3, reviewCount: 37, sold: 74,
    createdAt: '2026-08-05', featured: false,
    tags: ['eco', 'solid-wood'],
    colors: [],
    options: [],
    optionPrices: {},
    shape: 'shelf',
    images: [],
    short: 'A five-shelf open bookcase in solid ash with adjustable shelf heights.',
    description: 'Linden is an open bookcase that works against a wall or as a light room divider. The uprights are solid ash and the shelves sit on brass pins, so you can move them to suit tall books, records or plants.\n\nThe timber comes from certified forests and is finished with a water-based lacquer that is low in odour. A wall fixing kit is included and we recommend using it.',
    features: [
      'Solid ash from certified forests',
      'Four shelves adjust in 3 cm steps',
      'Each shelf holds up to 25 kg',
      'Water-based, low-odour finish',
      'Wall fixing kit included'
    ],
    specs: { Material: 'Solid ash, brass shelf pins', Dimensions: '85 x 32 x 180 cm', Weight: '31 kg', Care: 'Dust with a dry cloth', Assembly: 'About 30 minutes, two people', Warranty: '5 years' }
  },

  /* ---- Bedroom ---------------------------------------------------------- */
  {
    id: 'p006', slug: 'harbor-bed-frame', sku: 'NK-0006',
    name: 'Harbor bed frame', brand: 'Fjord Studio', category: 'bedroom',
    price: 890, compareAt: null,
    stock: 9,
    rating: 4.8, reviewCount: 143, sold: 210,
    createdAt: '2026-06-25', featured: true,
    tags: ['solid-wood', 'made-to-last'],
    colors: [{ name: 'Natural oak', hex: '#cfb083' }, { name: 'Smoked oak', hex: '#6e5843' }],
    options: [{ name: 'Size', values: ['Double', 'Queen', 'King'] }],
    optionPrices: { 'Size:Queen': 120, 'Size:King': 240 },
    shape: 'bed',
    images: [],
    short: 'A solid oak bed with a gently angled headboard and a quiet slatted base.',
    description: 'Harbor is a bed that does not creak. The side rails lock into the legs with steel fittings hidden inside the wood, and the sprung beech slats sit in rubber caps so nothing rubs.\n\nThe headboard leans back a few degrees, which makes reading in bed more comfortable. There is 28 cm of clear space underneath for storage boxes.\n\nThe mattress is not included. The frame takes any standard mattress in the size you choose.',
    features: [
      'Solid oak frame and headboard',
      'Sprung beech slats in rubber caps',
      'Angled headboard for reading',
      '28 cm of storage space underneath',
      'Hidden steel fittings, no visible screws'
    ],
    specs: { Material: 'Solid oak, beech slats, steel fittings', Dimensions: 'Queen 162 x 212 x 98 cm', 'Mattress size': 'Double 137 x 190, Queen 152 x 203, King 193 x 203 cm', Weight: '52 to 64 kg', Assembly: 'About 45 minutes, two people', Warranty: '10 years' }
  },
  {
    id: 'p007', slug: 'wren-bedside-table', sku: 'NK-0007',
    name: 'Wren bedside table', brand: 'Alder & Ash', category: 'bedroom',
    price: 145, compareAt: null,
    stock: 22,
    rating: 4.5, reviewCount: 12, sold: 28,
    createdAt: '2026-11-18', featured: false,
    tags: ['small-space', 'solid-wood'],
    colors: [{ name: 'Oak', hex: '#c9a97a' }, { name: 'Walnut', hex: '#7a5a44' }, { name: 'Soft white', hex: '#eeeae2' }],
    options: [],
    optionPrices: {},
    shape: 'table',
    images: [],
    short: 'A compact bedside table with one soft-close drawer and an open shelf.',
    description: 'Wren is only 40 cm wide, so it fits beside the bed in rooms where space is tight. The drawer runs on wooden rails and closes softly; the open shelf below holds a stack of books or a small basket.\n\nA notch at the back of the top lets a phone cable pass through without trailing over the edge.',
    features: [
      'Narrow 40 cm footprint',
      'Soft-close drawer on wooden runners',
      'Cable notch at the back',
      'Raised lip stops things rolling off',
      'Arrives fully assembled'
    ],
    specs: { Material: 'Solid oak or walnut; painted option in birch', Dimensions: '40 x 35 x 55 cm', Weight: '8 kg', Care: 'Wipe with a damp cloth', Assembly: 'None needed' }
  },
  {
    id: 'p008', slug: 'meadow-linen-throw', sku: 'NK-0008',
    name: 'Meadow linen throw', brand: 'Hearthline', category: 'bedroom',
    price: 79, compareAt: 99,
    stock: 40,
    rating: 4.6, reviewCount: 98, sold: 260,
    createdAt: '2026-09-03', featured: false,
    tags: ['eco', 'gift'],
    colors: [{ name: 'Flax', hex: '#cdbfa6' }, { name: 'Dusk blue', hex: '#7f8fa3' }, { name: 'Rosewood', hex: '#a8716d' }],
    options: [],
    optionPrices: {},
    shape: 'throw',
    images: [],
    short: 'A washed linen throw with a waffle weave that gets softer every wash.',
    description: 'Meadow is woven from pure flax linen in a deep waffle pattern that traps air, so it is warm in winter and cool in summer. It is washed before it leaves the mill, which is why it feels soft from the first day.\n\nUse it at the end of the bed, over the arm of a sofa or around your shoulders. Linen is grown with little water and no irrigation, and the dyes used here are certified low-impact.',
    features: [
      '100% flax linen, pre-washed',
      'Waffle weave, warm but breathable',
      'Low-impact dyes',
      'Hand-knotted fringe on two sides',
      'Machine washable'
    ],
    specs: { Material: '100% linen', Dimensions: '130 x 180 cm', Weight: '0.9 kg', Care: 'Machine wash at 40 C; line dry', Origin: 'Woven in a family-run mill' }
  },
  {
    id: 'p009', slug: 'dune-linen-cushion', sku: 'NK-0009',
    name: 'Dune linen cushion', brand: 'Hearthline', category: 'bedroom',
    price: 38, compareAt: null,
    stock: 64,
    rating: 4.5, reviewCount: 276, sold: 820,
    createdAt: '2026-06-12', featured: false,
    tags: ['bestseller', 'gift'],
    colors: [{ name: 'Oat', hex: '#d9c9b0' }, { name: 'Moss', hex: '#6f7d5c' }, { name: 'Rust', hex: '#a8603f' }, { name: 'Ink', hex: '#2f3b4a' }],
    options: [{ name: 'Pack size', values: ['Single', 'Pair'] }],
    optionPrices: { 'Pack size:Pair': 30 },
    shape: 'cushion',
    images: [],
    short: 'A plump linen cushion with a feather insert and a hidden zip.',
    description: 'Dune is the cushion we use most in our own showrooms. The cover is heavy stonewashed linen with a piped edge, and the feather insert is included, so it arrives ready to use.\n\nThe four colours are chosen to sit well together. Mix two or three on a sofa or bed and they look considered without matching.',
    features: [
      'Stonewashed linen cover',
      'Feather insert included',
      'Hidden zip, piped edge',
      'Cover is machine washable',
      'Save when you buy a pair'
    ],
    specs: { Material: 'Linen cover; duck feather insert', Dimensions: '50 x 50 cm', Weight: '0.8 kg', Care: 'Machine wash cover at 30 C; air the insert' }
  },
  {
    id: 'p010', slug: 'arc-floor-mirror', sku: 'NK-0010',
    name: 'Arc floor mirror', brand: 'Fjord Studio', category: 'bedroom',
    price: 229, compareAt: null,
    stock: 0,
    rating: 4.7, reviewCount: 64, sold: 180,
    createdAt: '2026-07-15', featured: false,
    tags: ['small-space'],
    colors: [{ name: 'Black', hex: '#2b2b2b' }, { name: 'Brass', hex: '#b8975a' }, { name: 'Oak', hex: '#c9a97a' }],
    options: [],
    optionPrices: {},
    shape: 'mirror',
    images: [],
    short: 'A full-length arched mirror that leans against the wall or hangs flat.',
    description: 'Arc is tall enough to see yourself from head to toe and slim enough for a hallway. The arched top softens a room full of straight lines, and the mirror bounces daylight into darker corners.\n\nLean it against the wall on its rubber feet, or hang it with the two brackets fitted to the back. A safety film behind the glass holds it together if it is ever broken.',
    features: [
      'Full-length, 170 cm tall',
      'Lean it or hang it; brackets fitted',
      'Safety film behind the glass',
      'Slim 2 cm frame',
      'Rubber feet protect the floor'
    ],
    specs: { Material: 'Glass, steel or oak frame', Dimensions: '65 x 170 x 3 cm', Weight: '14 kg', Care: 'Glass cleaner and a soft cloth', Assembly: 'None needed' }
  },

  /* ---- Dining ----------------------------------------------------------- */
  {
    id: 'p011', slug: 'farrow-dining-table', sku: 'NK-0011',
    name: 'Farrow dining table', brand: 'Alder & Ash', category: 'dining',
    price: 980, compareAt: null,
    stock: 6,
    rating: 4.8, reviewCount: 71, sold: 88,
    createdAt: '2026-07-08', featured: true,
    tags: ['eco', 'handmade', 'solid-wood'],
    colors: [],
    options: [{ name: 'Size', values: ['Seats 6 (180 cm)', 'Seats 8 (220 cm)'] }],
    optionPrices: { 'Size:Seats 8 (220 cm)': 220 },
    shape: 'table',
    images: [],
    short: 'A solid oak dining table with a thick top and legs set in from the corners.',
    description: 'Farrow is made to be used every day for many years: homework, dinner, a laptop, a jigsaw. The top is 4 cm of solid oak, made from full-length boards chosen so the grain runs evenly from end to end.\n\nThe legs are set in from the corners, which means nobody ends up sitting with a table leg between their knees. Marks and rings can be sanded out and the oil finish renewed, so the table can be made to look new again.\n\nThe oak comes from certified European forests and every table is signed underneath by the person who made it.',
    features: [
      '4 cm solid oak top, full-length boards',
      'Legs set in for easy seating',
      'Oil finish can be sanded and renewed',
      'Oak from certified forests',
      'Signed by its maker',
      'Two sizes, seating 6 or 8'
    ],
    specs: { Material: 'Solid European oak', Dimensions: '180 x 90 x 75 cm or 220 x 95 x 75 cm', Weight: '58 to 71 kg', Care: 'Wipe spills promptly; re-oil once a year', Assembly: 'Legs bolt on, about 20 minutes', Warranty: '10 years' }
  },
  {
    id: 'p012', slug: 'spindle-dining-chair', sku: 'NK-0012',
    name: 'Spindle dining chair', brand: 'Fjord Studio', category: 'dining',
    price: 169, compareAt: 199,
    stock: 48,
    rating: 4.4, reviewCount: 189, sold: 610,
    createdAt: '2026-06-30', featured: false,
    tags: ['bestseller', 'solid-wood'],
    colors: [{ name: 'Natural', hex: '#d8cfc0' }, { name: 'Black', hex: '#2b2b2b' }, { name: 'Sage', hex: '#9aa58c' }],
    options: [{ name: 'Pack size', values: ['Single', 'Set of 2', 'Set of 4'] }],
    optionPrices: { 'Pack size:Set of 2': 150, 'Pack size:Set of 4': 460 },
    shape: 'chair',
    images: [],
    short: 'A light spindle-back dining chair in solid ash with a shaped seat.',
    description: 'A spindle-back chair is one of the oldest designs there is, and for good reason: it is light, strong and comfortable. Ours has a seat scooped out to fit the body and a back that curves slightly around you.\n\nEach chair is made from solid ash and weighs under 5 kg, so it is easy to pull out and move around. Buy singly or save with a set.',
    features: [
      'Solid ash, steam-bent back rail',
      'Scooped seat, comfortable without a pad',
      'Light enough to lift with one hand',
      'Felt glides fitted',
      'Arrives fully assembled'
    ],
    specs: { Material: 'Solid ash, water-based lacquer or paint', Dimensions: '46 x 50 x 82 cm', 'Seat height': '45 cm', Weight: '4.8 kg', Care: 'Wipe with a damp cloth', Warranty: '5 years' }
  },
  {
    id: 'p013', slug: 'trestle-dining-bench', sku: 'NK-0013',
    name: 'Trestle dining bench', brand: 'Alder & Ash', category: 'dining',
    price: 340, compareAt: null,
    stock: 2,
    rating: 4.2, reviewCount: 23, sold: 41,
    createdAt: '2026-09-17', featured: false,
    tags: ['handmade', 'solid-wood'],
    colors: [],
    options: [],
    optionPrices: {},
    shape: 'bench',
    images: [],
    short: 'A solid oak bench that seats three and tucks neatly under the table.',
    description: 'A bench on one side of the table makes room for one more and gives children somewhere to slide along. Trestle is made in the same oak and oil finish as the Farrow table, and slides fully underneath it when not in use.\n\nIt works just as well in a hallway for putting shoes on, or at the end of a bed.',
    features: [
      'Seats three adults',
      'Matches the Farrow dining table',
      'Solid oak with an oil finish',
      'Slides under a standard table',
      'Levelling feet for uneven floors'
    ],
    specs: { Material: 'Solid European oak', Dimensions: '150 x 35 x 45 cm', Weight: '17 kg', Care: 'Wipe clean; re-oil once a year', Assembly: 'Legs bolt on, about 10 minutes' }
  },
  {
    id: 'p014', slug: 'perch-counter-stool', sku: 'NK-0014',
    name: 'Perch counter stool', brand: 'Fieldhouse', category: 'dining',
    price: 129, compareAt: null,
    stock: 30,
    rating: 4.3, reviewCount: 9, sold: 22,
    createdAt: '2026-11-25', featured: false,
    tags: ['small-space'],
    colors: [{ name: 'Black', hex: '#2b2b2b' }, { name: 'Oak', hex: '#c9a97a' }, { name: 'Forest', hex: '#3f5a4a' }],
    options: [],
    optionPrices: {},
    shape: 'stool',
    images: [],
    short: 'A counter-height stool with a curved wooden seat and a steel footrest.',
    description: 'Perch is made for kitchen islands and breakfast bars. The seat is a single piece of moulded wood with a small upturn at the back, enough to keep you in place without the bulk of a full backrest.\n\nThe steel footrest is set at a natural height and has a brushed finish that hides scuffs from shoes. Two stools stack for storage.',
    features: [
      'For counters 88 to 95 cm high',
      'Moulded seat with a low back lip',
      'Brushed steel footrest',
      'Stacks in pairs',
      'Floor protectors fitted'
    ],
    specs: { Material: 'Moulded oak plywood, powder-coated steel', Dimensions: '40 x 42 x 72 cm', 'Seat height': '65 cm', Weight: '6 kg', Care: 'Wipe with a damp cloth', Assembly: 'Four bolts, tool included' }
  },
  {
    id: 'p015', slug: 'speckle-dinner-bowls-set-of-4', sku: 'NK-0015',
    name: 'Speckle dinner bowls, set of 4', brand: 'Clay Room', category: 'dining',
    price: 48, compareAt: 60,
    stock: 35,
    rating: 4.7, reviewCount: 156, sold: 430,
    createdAt: '2026-08-20', featured: false,
    tags: ['handmade', 'gift'],
    colors: [{ name: 'Speckled white', hex: '#ebe6dc' }, { name: 'Sea green', hex: '#8fa89b' }, { name: 'Charcoal', hex: '#4a4a4c' }],
    options: [],
    optionPrices: {},
    shape: 'bowl',
    images: [],
    short: 'Four wide stoneware bowls for pasta, salads and everything in between.',
    description: 'These are the bowls you will use for almost every meal. They are wide and shallow, with enough of a rim to hold a sauce, and they stack neatly in the cupboard.\n\nEach one is glazed by hand, so the speckle and the line where the glaze stops are slightly different on every bowl. They are fired at a high temperature, which makes them tough enough for the dishwasher and the microwave.',
    features: [
      'Set of four stoneware bowls',
      'Hand-glazed, each one slightly different',
      'Dishwasher and microwave safe',
      'Stack neatly',
      'Lead-free glaze'
    ],
    specs: { Material: 'Stoneware', Dimensions: '21 cm across, 6 cm deep', Capacity: '750 ml', Weight: '2.4 kg (set)', Care: 'Dishwasher safe' }
  },

  /* ---- Lighting --------------------------------------------------------- */
  {
    id: 'p016', slug: 'halo-pendant-light', sku: 'NK-0016',
    name: 'Halo pendant light', brand: 'Lumen Works', category: 'lighting',
    price: 159, compareAt: null,
    stock: 18,
    rating: 4.6, reviewCount: 14, sold: 36,
    createdAt: '2026-12-05', featured: true,
    tags: ['dimmable'],
    colors: [{ name: 'Opal white', hex: '#f1ede4' }, { name: 'Smoke', hex: '#7c7f82' }],
    options: [],
    optionPrices: {},
    shape: 'pendant',
    images: [],
    short: 'A hand-blown glass globe pendant that gives a soft, even light.',
    description: 'Halo is a simple glass globe on a fabric cord. The opal glass spreads the light evenly in every direction, so there is no glare when you look up and no hard shadows on the table below.\n\nHang one over a small table, or three in a row over a long one. The cord is 1.8 m and can be shortened when it is fitted. It works with any standard dimmer.',
    features: [
      'Hand-blown glass shade',
      'Soft light with no glare',
      'Adjustable 1.8 m fabric cord',
      'Works with standard dimmers',
      'Ceiling cup and fixings included'
    ],
    specs: { Material: 'Blown glass, brass fitting, fabric cord', Dimensions: '30 cm across; drop up to 180 cm', Bulb: 'E27, up to 60 W equivalent LED (not included)', Weight: '2.1 kg', Care: 'Dust with a dry cloth', Assembly: 'Fit by a qualified electrician' }
  },
  {
    id: 'p017', slug: 'stork-floor-lamp', sku: 'NK-0017',
    name: 'Stork floor lamp', brand: 'Lumen Works', category: 'lighting',
    price: 219, compareAt: 279,
    stock: 16,
    rating: 4.5, reviewCount: 92, sold: 240,
    createdAt: '2026-08-11', featured: true,
    tags: ['reading', 'small-space'],
    colors: [{ name: 'Black', hex: '#2b2b2b' }, { name: 'Brass', hex: '#b8975a' }, { name: 'Putty', hex: '#cfc6b6' }],
    options: [],
    optionPrices: {},
    shape: 'lamp',
    images: [],
    short: 'A slim floor lamp with an adjustable arm for reading.',
    description: 'Stork stands on a small, heavy base and reaches over the arm of a chair, putting light exactly where your book is. The arm and the shade both pivot, and stay where you put them.\n\nThe foot switch is on the cable, so there is no fumbling under the shade. The base is only 25 cm across and slides under most sofas.',
    features: [
      'Arm and shade both adjust',
      'Weighted base, hard to knock over',
      'Foot switch on the cable',
      'Takes a standard E27 bulb',
      '2.5 m braided cable'
    ],
    specs: { Material: 'Powder-coated steel, cast iron base', Dimensions: '25 cm base; 150 cm tall; 60 cm reach', Bulb: 'E27, up to 40 W equivalent LED (not included)', Weight: '6.5 kg', Care: 'Dust with a dry cloth', Warranty: '3 years' }
  },
  {
    id: 'p018', slug: 'pebble-table-lamp', sku: 'NK-0018',
    name: 'Pebble table lamp', brand: 'Lumen Works', category: 'lighting',
    price: 89, compareAt: null,
    stock: 52,
    rating: 4.7, reviewCount: 304, sold: 760,
    createdAt: '2026-06-05', featured: false,
    tags: ['bestseller', 'gift'],
    colors: [{ name: 'Chalk', hex: '#ece7dc' }, { name: 'Terracotta', hex: '#b96a4b' }, { name: 'Sage', hex: '#9aa58c' }],
    options: [],
    optionPrices: {},
    shape: 'lamp',
    images: [],
    short: 'A rounded ceramic table lamp with a linen shade and a warm glow.',
    description: 'Pebble has a matte ceramic base shaped like a smooth river stone and a linen shade that warms the light. It is the right size for a bedside table, a sideboard or a shelf.\n\nThe switch is on the cable within easy reach. The bulb is included, so you can plug it in as soon as it arrives.',
    features: [
      'Matte glazed ceramic base',
      'Natural linen shade',
      'Warm white LED bulb included',
      'Inline switch on a fabric cable',
      'Non-slip cork pad underneath'
    ],
    specs: { Material: 'Ceramic, linen, cork', Dimensions: '28 cm across, 40 cm tall', Bulb: 'E14 LED, 2700 K (included)', Weight: '1.9 kg', Care: 'Dust the shade with a soft brush' }
  },
  {
    id: 'p019', slug: 'orbit-cluster-pendant', sku: 'NK-0019',
    name: 'Orbit cluster pendant', brand: 'Lumen Works', category: 'lighting',
    price: 349, compareAt: null,
    stock: 0,
    rating: 4.4, reviewCount: 31, sold: 58,
    createdAt: '2026-09-24', featured: false,
    tags: ['statement', 'dimmable'],
    colors: [],
    options: [{ name: 'Finish', values: ['Matte black', 'Brass'] }],
    optionPrices: { 'Finish:Brass': 20 },
    shape: 'pendant',
    images: [],
    short: 'Five glass globes hung at different heights from a single ceiling plate.',
    description: 'Orbit gathers five small glass globes at staggered heights, making one generous light for a stairwell, a hallway or the space over a round table.\n\nEach cord can be set to its own length when the light is fitted, so you can make the cluster tight or loose to suit the room. Only one ceiling connection is needed.',
    features: [
      'Five hand-blown glass globes',
      'Each drop adjusts separately',
      'One ceiling connection',
      'Works with standard dimmers',
      'Two metal finishes'
    ],
    specs: { Material: 'Blown glass, steel or brass', Dimensions: '45 cm spread; drops 60 to 150 cm', Bulb: '5 x G9 LED (included)', Weight: '5.2 kg', Care: 'Dust with a dry cloth', Assembly: 'Fit by a qualified electrician' }
  },
  {
    id: 'p020', slug: 'tallow-taper-candles', sku: 'NK-0020',
    name: 'Tallow taper candles', brand: 'Clay Room', category: 'lighting',
    price: 12, compareAt: null,
    stock: 80,
    rating: 4.3, reviewCount: 118, sold: 900,
    createdAt: '2026-07-27', featured: false,
    tags: ['gift', 'table'],
    colors: [{ name: 'Ivory', hex: '#efe8d8' }, { name: 'Sage', hex: '#9aa58c' }, { name: 'Rust', hex: '#a8603f' }, { name: 'Ink', hex: '#2f3b4a' }],
    options: [{ name: 'Pack size', values: ['Pair', 'Box of 6'] }],
    optionPrices: { 'Pack size:Box of 6': 18 },
    shape: 'candle',
    images: [],
    short: 'Slim hand-dipped dinner candles that burn slowly and do not drip.',
    description: 'These tapers are dipped by hand, layer on layer, which gives them their slightly uneven, tapering shape. They are made from plant wax with a cotton wick and no added scent, so they will not compete with dinner.\n\nEach candle burns for about eight hours. They fit any standard candlestick.',
    features: [
      'Hand-dipped plant wax',
      'Unscented, about 8 hours each',
      'Cotton wick, clean burn',
      'Fits standard 2.2 cm holders',
      'Sold as a pair or a box of six'
    ],
    specs: { Material: 'Rapeseed and soy wax, cotton wick', Dimensions: '25 cm tall, 2.2 cm base', 'Burn time': 'About 8 hours each', Care: 'Trim the wick to 5 mm; never leave a flame unattended' }
  },

  /* ---- Decor ------------------------------------------------------------ */
  {
    id: 'p021', slug: 'fold-ceramic-vase', sku: 'NK-0021',
    name: 'Fold ceramic vase', brand: 'Clay Room', category: 'decor',
    price: 58, compareAt: null,
    stock: 4,
    rating: 4.8, reviewCount: 77, sold: 190,
    createdAt: '2026-08-26', featured: true,
    tags: ['handmade', 'gift'],
    colors: [{ name: 'Chalk', hex: '#ece7dc' }, { name: 'Sand', hex: '#d6c3a1' }, { name: 'Ink', hex: '#2f3b4a' }],
    options: [],
    optionPrices: {},
    shape: 'vase',
    images: [],
    short: 'A tall stoneware vase with a soft folded rim, thrown by hand.',
    description: 'Each Fold vase is thrown on a wheel, and the rim is pinched in while the clay is still soft. No two are quite alike.\n\nThe narrow neck holds a few tall stems upright, so a single branch from the garden looks deliberate. It is glazed inside and holds water; the outside is left matte so you can feel the clay.',
    features: [
      'Thrown and finished by hand',
      'Glazed inside, watertight',
      'Matte outer surface',
      'Narrow neck holds stems upright',
      'Felt pad underneath'
    ],
    specs: { Material: 'Stoneware', Dimensions: '14 cm across, 28 cm tall', Weight: '1.3 kg', Care: 'Hand wash; not for the dishwasher', Origin: 'Made in a small pottery studio' }
  },
  {
    id: 'p022', slug: 'grove-faux-olive-tree', sku: 'NK-0022',
    name: 'Grove faux olive tree', brand: 'Fieldhouse', category: 'decor',
    price: 119, compareAt: null,
    stock: 20,
    rating: 4.1, reviewCount: 6, sold: 15,
    createdAt: '2026-12-02', featured: false,
    tags: ['low-maintenance'],
    colors: [],
    options: [{ name: 'Size', values: ['90 cm', '150 cm'] }],
    optionPrices: { 'Size:150 cm': 70 },
    shape: 'plant',
    images: [],
    short: 'A lifelike olive tree for corners where a real plant would struggle.',
    description: 'Some corners are too dark or too far from a tap for a real plant. Grove is made for those. The trunk is real wood, and the leaves are silvery on the underside like the real thing.\n\nIt comes in a plain weighted pot that slips inside a planter or basket of your choice. Bend and spread the branches when it arrives to give it a natural shape.',
    features: [
      'Real wood trunk',
      'Leaves coloured on both sides',
      'Branches can be shaped by hand',
      'Weighted inner pot',
      'No water or light needed'
    ],
    specs: { Material: 'Wood, polyester leaves, weighted plastic pot', Dimensions: '90 or 150 cm tall; pot 16 cm across', Weight: '3 to 5 kg', Care: 'Dust with a soft brush; keep out of strong sun' }
  },
  {
    id: 'p023', slug: 'meridian-wall-clock', sku: 'NK-0023',
    name: 'Meridian wall clock', brand: 'Fjord Studio', category: 'decor',
    price: 68, compareAt: 85,
    stock: 27,
    rating: 4.4, reviewCount: 59, sold: 170,
    createdAt: '2026-07-19', featured: false,
    tags: ['gift'],
    colors: [{ name: 'Oak', hex: '#c9a97a' }, { name: 'Black', hex: '#2b2b2b' }, { name: 'Soft white', hex: '#eeeae2' }],
    options: [],
    optionPrices: {},
    shape: 'clock',
    images: [],
    short: 'A quiet wall clock with a clear face and a silent sweep movement.',
    description: 'Meridian is easy to read from across the room: plain markers, two hands and nothing else. The movement sweeps without ticking, so it is at home in a bedroom or a study.\n\nThe case is turned from a single piece of wood and the face sits behind real glass.',
    features: [
      'Silent sweep movement, no tick',
      'Turned wooden case',
      'Glass front',
      'Runs on one AA battery',
      'Hangs on a single screw'
    ],
    specs: { Material: 'Oak or painted ash, glass', Dimensions: '30 cm across, 4 cm deep', Weight: '0.9 kg', Battery: '1 x AA (not included)', Warranty: '2 years' }
  },
  {
    id: 'p024', slug: 'gallery-oak-frame', sku: 'NK-0024',
    name: 'Gallery oak frame', brand: 'Alder & Ash', category: 'decor',
    price: 34, compareAt: null,
    stock: 58,
    rating: 4.5, reviewCount: 8, sold: 30,
    createdAt: '2026-11-14', featured: false,
    tags: ['gift'],
    colors: [{ name: 'Oak', hex: '#c9a97a' }, { name: 'Black', hex: '#2b2b2b' }, { name: 'White', hex: '#f4f1ea' }],
    options: [{ name: 'Size', values: ['A4', 'A3', '50 x 70 cm'] }],
    optionPrices: { 'Size:A3': 14, 'Size:50 x 70 cm': 30 },
    shape: 'frame',
    images: [],
    short: 'A slim solid oak picture frame with a mount and real glass.',
    description: 'A plain, well-made frame that lets the picture do the talking. The moulding is solid oak with neat mitred corners, and the off-white mount gives prints and photographs room to breathe.\n\nThe back opens with turn clips, so changing the picture takes a minute. It can hang upright or on its side.',
    features: [
      'Solid oak moulding',
      'Real glass, not plastic',
      'Acid-free mount included',
      'Hangs portrait or landscape',
      'Easy turn-clip back'
    ],
    specs: { Material: 'Solid oak, glass, board backing', Dimensions: 'Frame is 2 cm wide and 3 cm deep', Weight: '0.8 to 2.4 kg', Care: 'Dust; clean the glass with a soft cloth' }
  },
  {
    id: 'p025', slug: 'ember-soy-candle', sku: 'NK-0025',
    name: 'Ember soy candle', brand: 'Clay Room', category: 'decor',
    price: 24, compareAt: null,
    stock: 72,
    rating: 4.8, reviewCount: 340, sold: 880,
    createdAt: '2026-06-03', featured: false,
    tags: ['bestseller', 'gift', 'handmade'],
    colors: [],
    options: [{ name: 'Scent', values: ['Cedar and smoke', 'Fig leaf', 'Sea salt'] }],
    optionPrices: {},
    shape: 'candle',
    images: [],
    short: 'A hand-poured soy candle in a reusable stoneware pot.',
    description: 'Ember candles are poured by hand in small batches, using soy wax and a cotton wick. The scent fills a room gently and never smells sweet or heavy.\n\nCedar and smoke is warm and woody. Fig leaf is green and fresh. Sea salt is clean and light. When the candle is finished, wash out the pot and use it for salt, pens or a small plant.',
    features: [
      'Hand-poured soy wax',
      'About 45 hours of burn time',
      'Three scents',
      'Reusable stoneware pot',
      'Comes boxed, ready to give'
    ],
    specs: { Material: 'Soy wax, cotton wick, stoneware pot', Dimensions: '8 cm across, 9 cm tall', 'Burn time': 'About 45 hours', Weight: '0.4 kg', Care: 'Trim the wick to 5 mm before each use' }
  },

  /* ---- Kitchen ---------------------------------------------------------- */
  {
    id: 'p026', slug: 'forge-cast-iron-skillet', sku: 'NK-0026',
    name: 'Forge cast iron skillet', brand: 'Hearthline', category: 'kitchen',
    price: 85, compareAt: null,
    stock: 33,
    rating: 4.9, reviewCount: 228, sold: 590,
    createdAt: '2026-06-21', featured: true,
    tags: ['bestseller', 'gift', 'made-to-last'],
    colors: [],
    options: [{ name: 'Size', values: ['20 cm', '26 cm', '30 cm'] }],
    optionPrices: { 'Size:26 cm': 20, 'Size:30 cm': 35 },
    shape: 'pan',
    images: [],
    short: 'A pre-seasoned cast iron pan that goes from hob to oven to table.',
    description: 'A good cast iron pan gets better the more you cook in it. Forge arrives seasoned with plant oil and ready to use, and with a little care it builds a natural non-stick surface that no coating can match.\n\nIt holds heat evenly, so steaks brown properly and cornbread comes out crisp at the edges. It works on every kind of hob, including induction, and in the oven or over a fire.\n\nThe handle is longer than usual and there is a helper grip on the far side, which makes the larger sizes easier to lift.',
    features: [
      'Pre-seasoned and ready to cook',
      'Works on all hobs, including induction',
      'Oven and campfire safe',
      'Two pouring lips',
      'Long handle plus helper grip',
      'No synthetic coating'
    ],
    specs: { Material: 'Cast iron, seasoned with plant oil', Dimensions: '20, 26 or 30 cm across; 5 cm deep', Weight: '1.8 to 3.4 kg', Care: 'Hand wash, dry at once, wipe with a little oil', Warranty: 'Lifetime' }
  },
  {
    id: 'p027', slug: 'block-chopping-board', sku: 'NK-0027',
    name: 'Block end-grain chopping board', brand: 'Alder & Ash', category: 'kitchen',
    price: 62, compareAt: 78,
    stock: 24,
    rating: 4.6, reviewCount: 81, sold: 230,
    createdAt: '2026-09-09', featured: false,
    tags: ['eco', 'handmade'],
    colors: [],
    options: [],
    optionPrices: {},
    shape: 'board',
    images: [],
    short: 'A thick end-grain oak board that is kind to knives and lasts for years.',
    description: 'On an end-grain board the knife slips between the wood fibres instead of cutting across them. The board marks less and your knives stay sharp for longer.\n\nBlock is made from oak offcuts left over from our furniture workshop, glued with food-safe adhesive and finished with mineral oil. A groove around the edge catches juices, and the plain side works well as a serving board.',
    features: [
      'End-grain oak, gentle on knife edges',
      'Made from workshop offcuts',
      'Juice groove on one side',
      'Finger grips at each end',
      'Food-safe oil finish'
    ],
    specs: { Material: 'Solid oak, food-safe mineral oil', Dimensions: '40 x 28 x 4 cm', Weight: '2.9 kg', Care: 'Hand wash; oil once a month; never soak' }
  },
  {
    id: 'p028', slug: 'morning-stoneware-mug', sku: 'NK-0028',
    name: 'Morning stoneware mug', brand: 'Clay Room', category: 'kitchen',
    price: 16, compareAt: null,
    stock: 76,
    rating: 4.7, reviewCount: 262, sold: 870,
    createdAt: '2026-06-16', featured: false,
    tags: ['bestseller', 'handmade', 'gift'],
    colors: [{ name: 'Speckled white', hex: '#ebe6dc' }, { name: 'Sea green', hex: '#8fa89b' }, { name: 'Clay', hex: '#b9765a' }, { name: 'Ink', hex: '#2f3b4a' }],
    options: [{ name: 'Pack size', values: ['Single', 'Set of 4'] }],
    optionPrices: { 'Pack size:Set of 4': 42 },
    shape: 'mug',
    images: [],
    short: 'A generous handmade mug with a comfortable handle and a satin glaze.',
    description: 'This is a mug that feels right in the hand. The handle takes three fingers, the rim is fine enough to drink from comfortably, and the body is thick enough to keep your tea warm.\n\nEach mug is made and glazed by hand, with the base left unglazed to show the clay. It is safe in the dishwasher and microwave.',
    features: [
      'Made and glazed by hand',
      'Holds 350 ml',
      'Dishwasher and microwave safe',
      'Satin glaze, unglazed base',
      'Save with a set of four'
    ],
    specs: { Material: 'Stoneware', Dimensions: '9 cm across, 9.5 cm tall', Capacity: '350 ml', Weight: '0.35 kg', Care: 'Dishwasher safe' }
  },
  {
    id: 'p029', slug: 'nest-mixing-bowls-set-of-3', sku: 'NK-0029',
    name: 'Nest mixing bowls, set of 3', brand: 'Clay Room', category: 'kitchen',
    price: 54, compareAt: null,
    stock: 1,
    rating: 3.9, reviewCount: 19, sold: 47,
    createdAt: '2026-10-06', featured: false,
    tags: ['handmade'],
    colors: [{ name: 'Speckled white', hex: '#ebe6dc' }, { name: 'Sea green', hex: '#8fa89b' }],
    options: [],
    optionPrices: {},
    shape: 'bowl',
    images: [],
    short: 'Three nesting stoneware bowls for mixing, proving and serving.',
    description: 'A small, a medium and a large bowl that sit one inside the other. The largest is big enough to prove bread dough or toss a salad for six; the smallest is right for whisking a couple of eggs.\n\nThey are heavy enough to stay put while you stir, and good-looking enough to carry straight to the table.',
    features: [
      'Three sizes that nest together',
      'Heavy base stays put when mixing',
      'Pouring lip on each bowl',
      'Dishwasher safe',
      'Oven safe to 220 C'
    ],
    specs: { Material: 'Stoneware', Dimensions: '16, 22 and 28 cm across', Capacity: '0.8, 2 and 4 litres', Weight: '4.1 kg (set)', Care: 'Dishwasher safe; avoid sudden changes of temperature' }
  },
  {
    id: 'p030', slug: 'market-seagrass-basket', sku: 'NK-0030',
    name: 'Market seagrass basket', brand: 'Fieldhouse', category: 'kitchen',
    price: 36, compareAt: null,
    stock: 44,
    rating: 4.4, reviewCount: 11, sold: 26,
    createdAt: '2026-12-09', featured: false,
    tags: ['eco', 'handmade', 'storage'],
    colors: [{ name: 'Natural', hex: '#d8cfc0' }, { name: 'Charcoal', hex: '#4a4a4c' }],
    options: [],
    optionPrices: {},
    shape: 'basket',
    images: [],
    short: 'A hand-woven seagrass basket with handles for pantry and worktop storage.',
    description: 'Seagrass grows quickly without fertiliser and is woven while still green, then dries to a firm, lightly scented basket. This one is a useful middle size: big enough for potatoes and onions, a stack of tea towels or the bread.\n\nTwo handles make it easy to carry from the pantry to the worktop. Because it is woven by hand, sizes vary by a centimetre or two.',
    features: [
      'Hand-woven natural seagrass',
      'Two sturdy handles',
      'Holds its shape when empty',
      'Fast-growing, renewable fibre',
      'Flat base, sits steady on a shelf'
    ],
    specs: { Material: 'Seagrass', Dimensions: '34 cm across, 24 cm tall', Weight: '0.7 kg', Care: 'Keep dry; brush or vacuum to clean' }
  },

  /* ---- Office ----------------------------------------------------------- */
  {
    id: 'p031', slug: 'draft-writing-desk', sku: 'NK-0031',
    name: 'Draft writing desk', brand: 'Fjord Studio', category: 'office',
    price: 540, compareAt: 640,
    stock: 7,
    rating: 4.6, reviewCount: 66, sold: 120,
    createdAt: '2026-08-02', featured: true,
    tags: ['small-space', 'solid-wood'],
    colors: [{ name: 'Oak', hex: '#c9a97a' }, { name: 'Walnut', hex: '#7a5a44' }],
    options: [],
    optionPrices: {},
    shape: 'desk',
    images: [],
    short: 'A compact solid wood desk with two drawers and a hidden cable tray.',
    description: 'Draft is a proper desk in a small footprint. At 120 cm wide it fits in an alcove or a bedroom corner, and still has room for a laptop, a lamp and a notebook side by side.\n\nTwo shallow drawers keep pens and chargers out of sight. Behind them, a tray under the top holds a power strip, and a slot at the back lets cables drop through.\n\nThe legs are slightly splayed for stability, so the desk does not wobble when you type.',
    features: [
      'Solid wood top and legs',
      'Two drawers with soft-close runners',
      'Hidden cable tray and cable slot',
      'Rounded front edge, easy on the wrists',
      'Fits a 120 cm alcove'
    ],
    specs: { Material: 'Solid oak or walnut', Dimensions: '120 x 60 x 75 cm', Weight: '27 kg', Care: 'Wipe with a damp cloth; use a mat under hot cups', Assembly: 'Legs screw on, about 15 minutes', Warranty: '5 years' }
  },
  {
    id: 'p032', slug: 'pivot-task-chair', sku: 'NK-0032',
    name: 'Pivot task chair', brand: 'Fieldhouse', category: 'office',
    price: 289, compareAt: null,
    stock: 19,
    rating: 4.0, reviewCount: 45, sold: 130,
    createdAt: '2026-09-13', featured: false,
    tags: ['ergonomic'],
    colors: [{ name: 'Graphite', hex: '#55585c' }, { name: 'Oat', hex: '#d9c9b0' }, { name: 'Moss', hex: '#6f7d5c' }],
    options: [],
    optionPrices: {},
    shape: 'chair',
    images: [],
    short: 'An adjustable desk chair that supports you without looking like office furniture.',
    description: 'Pivot has the adjustments that matter for a working day, seat height, back tilt and lower back support, in a shape that suits a home. The upholstery is a woven wool blend, not mesh or plastic.\n\nThe wheels are soft-coated and safe for wooden floors. The arms can be left off if you prefer to tuck the chair fully under a desk.',
    features: [
      'Adjustable seat height and back tilt',
      'Built-in lower back support',
      'Soft wheels for hard floors',
      'Arms can be fitted or left off',
      'Wool-blend upholstery'
    ],
    specs: { Material: 'Wool blend, moulded foam, aluminium base', Dimensions: '62 x 62 x 84 to 94 cm', 'Seat height': '43 to 53 cm', Weight: '13 kg', Care: 'Vacuum; sponge marks with mild soap', Warranty: '5 years' }
  },
  {
    id: 'p033', slug: 'ledger-wall-shelf', sku: 'NK-0033',
    name: 'Ledger wall shelf', brand: 'Alder & Ash', category: 'office',
    price: 95, compareAt: null,
    stock: 37,
    rating: 4.5, reviewCount: 52, sold: 160,
    createdAt: '2026-10-14', featured: false,
    tags: ['eco', 'small-space'],
    colors: [],
    options: [{ name: 'Size', values: ['60 cm', '90 cm'] }],
    optionPrices: { 'Size:90 cm': 30 },
    shape: 'shelf',
    images: [],
    short: 'A solid oak floating shelf with a front lip and concealed fixings.',
    description: 'Ledger puts books, files and plants on the wall and gives you the desk back. A raised lip along the front lets you lean pictures and stops pens rolling off.\n\nThe shelf slides onto a steel bracket that is screwed to the wall first, so no fixings show. It is made from shorter lengths of oak that would otherwise go to waste.',
    features: [
      'Solid oak, made from short lengths',
      'No visible fixings',
      'Front lip for leaning pictures',
      'Holds up to 15 kg',
      'Screws and wall plugs included'
    ],
    specs: { Material: 'Solid oak, steel bracket', Dimensions: '60 or 90 cm wide; 18 cm deep; 4 cm thick', Weight: '2.5 to 3.6 kg', Care: 'Dust with a dry cloth', Assembly: 'Drill needed; about 20 minutes' }
  },
  {
    id: 'p034', slug: 'focus-desk-lamp', sku: 'NK-0034',
    name: 'Focus desk lamp', brand: 'Lumen Works', category: 'office',
    price: 74, compareAt: null,
    stock: 28,
    rating: 4.6, reviewCount: 7, sold: 19,
    createdAt: '2026-12-15', featured: false,
    tags: ['dimmable', 'reading'],
    colors: [{ name: 'Black', hex: '#2b2b2b' }, { name: 'Sage', hex: '#9aa58c' }, { name: 'Chalk', hex: '#ece7dc' }],
    options: [],
    optionPrices: {},
    shape: 'lamp',
    images: [],
    short: 'A dimmable LED desk lamp with a swivel head and a small footprint.',
    description: 'Focus gives a clear, even light for working, with no flicker and no glare on your screen. Touch the top of the base to switch it on, and hold to dim.\n\nThe head tilts and swivels and the arm folds flat. The built-in LED uses very little power and is rated to last for many years of daily use.',
    features: [
      'Built-in LED, no bulb to change',
      'Touch to switch, hold to dim',
      'Head tilts and swivels',
      'Flicker-free light',
      'Base is only 14 cm across'
    ],
    specs: { Material: 'Powder-coated aluminium, steel base', Dimensions: '14 cm base; 45 cm tall; 40 cm reach', Bulb: 'Built-in 7 W LED, 3000 K', Weight: '1.4 kg', Warranty: '3 years' }
  },
  {
    id: 'p035', slug: 'tempo-desk-clock', sku: 'NK-0035',
    name: 'Tempo desk clock', brand: 'Fjord Studio', category: 'office',
    price: 42, compareAt: null,
    stock: 46,
    rating: 4.2, reviewCount: 4, sold: 10,
    createdAt: '2026-12-20', featured: false,
    tags: ['gift'],
    colors: [{ name: 'Oak', hex: '#c9a97a' }, { name: 'Soft white', hex: '#eeeae2' }],
    options: [],
    optionPrices: {},
    shape: 'clock',
    images: [],
    short: 'A small wooden desk clock with a silent movement and an optional alarm.',
    description: 'Tempo is a way to check the time without picking up your phone. It sits on a desk or bedside table, tilted back slightly so the face is easy to read.\n\nThe movement is silent. A simple alarm can be set with the dial on the back, and it wakes you with a soft, rising tone.',
    features: [
      'Silent movement',
      'Simple alarm with a gentle tone',
      'Solid wood case',
      'Tilted face, easy to read',
      'Runs on one AA battery'
    ],
    specs: { Material: 'Oak or painted ash, glass', Dimensions: '11 x 5 x 11 cm', Weight: '0.3 kg', Battery: '1 x AA (not included)', Warranty: '2 years' }
  },

  /* ---- Outdoor ---------------------------------------------------------- */
  {
    id: 'p036', slug: 'cove-garden-bench', sku: 'NK-0036',
    name: 'Cove garden bench', brand: 'Fieldhouse', category: 'outdoor',
    price: 460, compareAt: 540,
    stock: 3,
    rating: 4.5, reviewCount: 38, sold: 64,
    createdAt: '2026-06-27', featured: false,
    tags: ['weatherproof', 'solid-wood'],
    colors: [{ name: 'Teak', hex: '#b08a5e' }, { name: 'Weathered grey', hex: '#9c9a92' }],
    options: [],
    optionPrices: {},
    shape: 'bench',
    images: [],
    short: 'A solid teak garden bench for two, made to stay outside all year.',
    description: 'Teak is full of natural oils, which is why it can stand in the rain for decades. Cove is made from thick, plantation-grown teak with brass fittings that will not rust.\n\nThe seat slopes back slightly and the slats are rounded, so it is comfortable without cushions. Left alone, the wood turns a soft silver-grey. If you prefer the honey colour, oil it once a year.',
    features: [
      'Solid plantation-grown teak',
      'Brass fittings will not rust',
      'Can stay outside in all weather',
      'Comfortable without cushions',
      'Seats two with room to spare'
    ],
    specs: { Material: 'Solid teak, brass fittings', Dimensions: '130 x 62 x 86 cm', 'Seat height': '43 cm', Weight: '24 kg', Care: 'Brush clean; oil yearly to keep the colour', Assembly: 'About 20 minutes' }
  },
  {
    id: 'p037', slug: 'terrace-bistro-chair', sku: 'NK-0037',
    name: 'Terrace bistro chair', brand: 'Fieldhouse', category: 'outdoor',
    price: 119, compareAt: null,
    stock: 0,
    rating: 4.3, reviewCount: 104, sold: 350,
    createdAt: '2026-07-05', featured: false,
    tags: ['small-space', 'weatherproof'],
    colors: [{ name: 'Forest', hex: '#3f5a4a' }, { name: 'Black', hex: '#2b2b2b' }, { name: 'Cream', hex: '#ece4d2' }],
    options: [],
    optionPrices: {},
    shape: 'chair',
    images: [],
    short: 'A folding steel and wood chair for balconies, patios and extra guests.',
    description: 'The folding bistro chair has been used on cafe terraces for well over a century because it is light, tough and takes up almost no room when folded. Ours has a galvanised steel frame under the paint, so it will not rust through.\n\nThe curved slats are hardwood, oiled for outdoor use. Folded, the chair is 6 cm deep and hangs on a wall hook.',
    features: [
      'Folds flat to 6 cm',
      'Galvanised, powder-coated steel',
      'Oiled hardwood slats',
      'Suitable for outdoor use all year',
      'Arrives assembled'
    ],
    specs: { Material: 'Galvanised steel, acacia slats', Dimensions: '42 x 46 x 82 cm', 'Seat height': '45 cm', Weight: '4.5 kg', Care: 'Wipe clean; oil the slats once a year' }
  },
  {
    id: 'p038', slug: 'solstice-outdoor-sofa', sku: 'NK-0038',
    name: 'Solstice outdoor sofa', brand: 'Hearthline', category: 'outdoor',
    price: 1390, compareAt: 1590,
    stock: 6,
    rating: 4.7, reviewCount: 27, sold: 39,
    createdAt: '2026-07-12', featured: true,
    tags: ['weatherproof', 'family'],
    colors: [{ name: 'Sand', hex: '#d6c3a1' }, { name: 'Slate', hex: '#6b7480' }],
    options: [],
    optionPrices: {},
    shape: 'sofa',
    images: [],
    short: 'A three-seat garden sofa with a teak frame and quick-dry cushions.',
    description: 'Solstice is as comfortable as an indoor sofa and built to live outside. The frame is solid teak, and the cushions have a quick-dry core that lets rain run straight through, so they are ready to sit on soon after a shower.\n\nThe covers are woven from a solution-dyed fabric that resists fading and can be unzipped and washed. In winter, the frame can stay out; we suggest storing the cushions somewhere dry.',
    features: [
      'Solid teak frame',
      'Quick-dry cushion cores',
      'Fade-resistant, washable covers',
      'Seats three comfortably',
      'Frame can stay outside all year',
      'Delivered and placed for you'
    ],
    specs: { Material: 'Solid teak, solution-dyed acrylic, quick-dry foam', Dimensions: '210 x 88 x 72 cm', 'Seat depth': '62 cm', Weight: '46 kg', Care: 'Machine wash covers at 30 C; brush the frame', Warranty: '5 years' }
  },
  {
    id: 'p039', slug: 'terrace-clay-planter', sku: 'NK-0039',
    name: 'Terrace clay planter', brand: 'Clay Room', category: 'outdoor',
    price: 46, compareAt: null,
    stock: 31,
    rating: 4.6, reviewCount: 10, sold: 33,
    createdAt: '2026-11-21', featured: false,
    tags: ['eco', 'handmade'],
    colors: [{ name: 'Terracotta', hex: '#b96a4b' }, { name: 'Sand', hex: '#d6c3a1' }, { name: 'Charcoal', hex: '#4a4a4c' }],
    options: [{ name: 'Size', values: ['Small', 'Medium', 'Large'] }],
    optionPrices: { 'Size:Medium': 22, 'Size:Large': 48 },
    shape: 'plant',
    images: [],
    short: 'A frost-proof clay planter with a drainage hole and matching saucer.',
    description: 'Clay pots breathe, which keeps roots healthy and stops soil turning sour. These are fired hotter than ordinary terracotta, so they can stay outside through frost without cracking.\n\nEach planter has a drainage hole and comes with a saucer, so it works on a balcony or indoors too. The clay is dug and fired locally to the pottery. The plant is not included.',
    features: [
      'Frost-proof, high-fired clay',
      'Drainage hole and saucer included',
      'Breathable walls for healthy roots',
      'Three sizes',
      'Use indoors or out'
    ],
    specs: { Material: 'High-fired clay', Dimensions: 'Small 20 cm, Medium 30 cm, Large 40 cm across', Weight: '2 to 9 kg', Care: 'Scrub with a stiff brush and water' }
  },
  {
    id: 'p040', slug: 'shoreline-outdoor-rug', sku: 'NK-0040',
    name: 'Shoreline outdoor rug', brand: 'Hearthline', category: 'outdoor',
    price: 110, compareAt: 140,
    stock: 21,
    rating: 3.6, reviewCount: 48, sold: 150,
    createdAt: '2026-08-29', featured: false,
    tags: ['weatherproof', 'eco'],
    colors: [{ name: 'Sand', hex: '#d6c3a1' }, { name: 'Slate', hex: '#6b7480' }],
    options: [],
    optionPrices: {},
    shape: 'rug',
    images: [],
    short: 'A striped flat-weave rug made from recycled bottles, for patios and decks.',
    description: 'Shoreline looks and feels like a cotton rug but is woven from yarn made of recycled plastic bottles. It does not mind rain, dries quickly and can be hosed clean.\n\nIt is thin and light, so it rolls up easily at the end of summer. On a windy balcony it is best held down by furniture. Indoors, it is a practical choice for a hallway or under a dining table.',
    features: [
      'Made from recycled plastic bottles',
      'Rain and fade resistant',
      'Hose clean, dries quickly',
      'Reversible flat weave',
      'Use indoors or out'
    ],
    specs: { Material: '100% recycled polyester', Dimensions: '160 x 230 cm', Thickness: '5 mm', Weight: '3.2 kg', Care: 'Hose down or machine wash cool; hang to dry' }
  }
];
