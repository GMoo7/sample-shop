/* ==========================================================================
   CONTENT  -  the words around the products: reviews, journal articles, questions
   and answers, showrooms, customer quotes, the team and job openings.
   Everything here is made-up sample text. Replace it with your own.

   HOW TO CHANGE THIS FILE
   - Each list is a row of blocks, from { to },  Edit the text between the quotes.
   - To add an entry: copy a block, paste it, and change the text. To remove one: delete its block.
   - Every block except the last one in a list ends with  },
   - If your text contains an apostrophe, type it as \'  (for example 'it\'s lovely').
   - Dates are written 'YYYY-MM-DD'.

   THE LISTS
   reviews       Starter product reviews. "productId" must match an id in data/products.js.
                 rating is 1 to 5. verified: true shows a "Verified buyer" mark.
                 Reviews that visitors write later are saved separately and added to these.
   posts         Journal (blog) articles. "slug" is the web address name (lower-case, dashes).
                 "shape" and "color" pick the drawing shown with the article (same shape names
                 as products). "body" is the article, one piece per line:
                   'Plain text'                  a paragraph
                   { h: 'Heading' }              a heading
                   { quote: 'Words' }            a highlighted quote
                   { list: ['One', 'Two'] }      a bullet list
   faqs          Questions and answers for the FAQ page. "group" is the section heading;
                 entries with the same group appear together.
                 Amounts and periods are not typed here. A word in curly brackets is filled
                 in from config/store.config.js when the page is shown, so the answers always
                 match your settings:
                   {freeThreshold}   free standard delivery over this amount   (shipping.freeThreshold)
                   {standardPrice}   price of standard delivery                (shipping.methods)
                   {standardEta}     how long standard delivery takes
                   {expressPrice}    price of express delivery
                   {expressEta}      how long express delivery takes
                   {pickupEta}       when a store pickup order is ready
                   {codFee}          extra fee for cash on delivery             (payments)
                   {countries}       the countries you deliver to               (shipping.countries)
                   {returnDays}      days a customer has to return an item      (30)
                   {refundDays}      working days until a refund is paid        (5)
                   {damageDays}      days to report a damaged item              (7)
                                     To change these three numbers, add this line to
                                     config/store.config.js:
                                       returns: { days: 30, refundDays: 5, damageDays: 7 },
                   {storeName}  {email}  {phone}  {hours}   your shop details   (store)
                 Keep the curly brackets and the word inside exactly as written.
                 Still typed by hand, so check them when you change your settings: the payment
                 methods, the discount code WELCOME10 and the answer about tax. If you switch
                 free delivery off (freeThreshold: 0), reword the delivery cost answer.
   stores        Showrooms for the store locator. mapX and mapY place the pin on the drawn
                 map: 0 to 100 from the left edge and 0 to 100 from the top.
   testimonials  Short customer quotes for the home and about pages. rating is 1 to 5.
   team          People shown on the about page.
   jobs          Openings shown on the careers page. Leave the list empty ( [] ) for none.
   ========================================================================== */
window.SHOP_DATA = window.SHOP_DATA || {};

/* ---- Product reviews ---------------------------------------------------- */
window.SHOP_DATA.reviews = [
  // Oslo lounge chair
  { id: 'r001', productId: 'p001', name: 'Sam T.', rating: 5, title: 'The chair everyone fights over', body: 'It looks light but feels very solid. The seat angle is just right for reading and the wool fabric has not bobbled at all.', date: '2026-07-22', verified: true },
  { id: 'r002', productId: 'p001', name: 'Priya K.', rating: 5, title: 'Easy to put together', body: 'Two parts, one key, ten minutes as promised. I chose Moss and the colour is exactly as shown.', date: '2026-08-30', verified: true },
  { id: 'r003', productId: 'p001', name: 'Daniel R.', rating: 4, title: 'Comfortable, sits low', body: 'Lovely chair and well made. It is lower than I expected, which I like, but my father finds it a little hard to get out of.', date: '2026-10-04', verified: true },
  { id: 'r004', productId: 'p001', name: 'Elena M.', rating: 5, title: 'Bought a second one', body: 'We liked the first so much that we ordered another in the sale. The covers came off and washed without any trouble.', date: '2026-11-19', verified: true },

  // Haven sofa
  { id: 'r005', productId: 'p002', name: 'Marcus B.', rating: 5, title: 'Worth waiting for', body: 'Deep, supportive and not too soft. The delivery team carried it up two flights of stairs and fitted the legs for us.', date: '2026-08-14', verified: true },
  { id: 'r006', productId: 'p002', name: 'Aisha N.', rating: 5, title: 'Washable covers are a lifesaver', body: 'Two children and a dog, and the Oat covers still look good after a wash. The cushions plump back up easily.', date: '2026-10-09', verified: true },
  { id: 'r007', productId: 'p002', name: 'Tom H.', rating: 4, title: 'Great sofa, measure first', body: 'Very happy with the comfort and the build. It is a big piece, so check your room. We swapped from the 3-seater to the 2-seater.', date: '2026-11-27', verified: true },

  // Tide coffee table
  { id: 'r008', productId: 'p003', name: 'Grace L.', rating: 5, title: 'Beautiful grain', body: 'The walnut is rich and the edge feels lovely to touch. No sharp corners for our toddler to find.', date: '2026-09-02', verified: true },
  { id: 'r009', productId: 'p003', name: 'Owen P.', rating: 4, title: 'Solid and simple', body: 'Good quality table. Shows water rings if you leave a glass on it overnight, though they wiped out with a little oil.', date: '2026-11-05', verified: true },

  // Ridge wool rug
  { id: 'r010', productId: 'p004', name: 'Hannah S.', rating: 5, title: 'Thick and heavy', body: 'This rug stays exactly where you put it. The ribbed texture feels great under bare feet.', date: '2026-07-11', verified: true },
  { id: 'r011', productId: 'p004', name: 'Luis G.', rating: 4, title: 'Sheds at first, then settles', body: 'As the description says, it shed for about a month. After that it has been perfect and it hides crumbs well.', date: '2026-09-18', verified: true },
  { id: 'r012', productId: 'p004', name: 'Farah A.', rating: 4, title: 'Nice natural colour', body: 'The Natural shade is a warm cream, not white. Good value for a hand-woven wool rug of this size.', date: '2026-12-01', verified: false },

  // Linden bookshelf
  { id: 'r013', productId: 'p005', name: 'Ben W.', rating: 4, title: 'Sturdy once fixed to the wall', body: 'Looks smart and holds a lot of books. Do use the wall fixing, it makes a real difference.', date: '2026-09-21', verified: true },
  { id: 'r014', productId: 'p005', name: 'Mei C.', rating: 5, title: 'Flexible shelves', body: 'I moved two shelves to fit my records and it took a minute. The ash is pale and lovely.', date: '2026-11-12', verified: true },

  // Harbor bed frame
  { id: 'r015', productId: 'p006', name: 'Jonas E.', rating: 5, title: 'Finally, a silent bed', body: 'Not a single creak in two months. The fittings are clever and the whole frame feels like one piece.', date: '2026-08-03', verified: true },
  { id: 'r016', productId: 'p006', name: 'Ruth D.', rating: 5, title: 'Looks even better in person', body: 'The smoked oak is a deep warm brown. The angled headboard really is more comfortable for reading.', date: '2026-09-27', verified: true },
  { id: 'r017', productId: 'p006', name: 'Imran S.', rating: 4, title: 'Two-person job', body: 'Beautiful bed. The instructions are clear, but the side rails are heavy, so do not try to build it alone.', date: '2026-12-10', verified: true },

  // Meadow linen throw
  { id: 'r018', productId: 'p008', name: 'Clara V.', rating: 5, title: 'Soft from day one', body: 'I expected linen to be scratchy at first. This was soft straight out of the parcel and has washed well.', date: '2026-10-01', verified: true },
  { id: 'r019', productId: 'p008', name: 'Nadia F.', rating: 4, title: 'Lovely, a little smaller than hoped', body: 'Perfect for the sofa. For a king bed I would want it a bit wider, but the colour and feel are great.', date: '2026-11-08', verified: true },
  { id: 'r020', productId: 'p008', name: 'Peter J.', rating: 5, title: 'Great gift', body: 'Bought the Dusk blue for my sister and she uses it every evening. Nicely packaged too.', date: '2026-12-14', verified: true },

  // Dune linen cushion
  { id: 'r021', productId: 'p009', name: 'Sofia R.', rating: 5, title: 'Proper feather insert', body: 'Most cushions at this price come with a flat fibre pad. These are plump and heavy and look far more expensive.', date: '2026-07-05', verified: true },
  { id: 'r022', productId: 'p009', name: 'Kwame O.', rating: 5, title: 'Colours work together', body: 'Ordered a pair in Rust and a pair in Oat. They look great mixed on a grey sofa.', date: '2026-09-12', verified: true },
  { id: 'r023', productId: 'p009', name: 'Lena B.', rating: 3, title: 'Nice cover, feathers poke through', body: 'The linen is lovely but a few feathers have worked their way out. A cushion protector inside fixed it.', date: '2026-11-22', verified: true },

  // Farrow dining table
  { id: 'r024', productId: 'p011', name: 'Andrew M.', rating: 5, title: 'A table for life', body: 'The top is seriously thick and the oak is beautiful. Found the signature of the maker underneath, which was a nice touch.', date: '2026-08-25', verified: true },
  { id: 'r025', productId: 'p011', name: 'Yasmin H.', rating: 5, title: 'Seats eight with ease', body: 'We have the larger size and because the legs are set in, nobody is stuck straddling a corner.', date: '2026-10-17', verified: true },
  { id: 'r026', productId: 'p011', name: 'Carl N.', rating: 4, title: 'Needs a little care', body: 'Gorgeous table. It does mark if you leave spills, so we oiled it again after a month and it has been fine since.', date: '2026-12-03', verified: true },

  // Spindle dining chair
  { id: 'r027', productId: 'p012', name: 'Julia P.', rating: 5, title: 'Light and comfortable', body: 'I can lift one with a finger and yet they feel strong. The shaped seat means no cushions needed.', date: '2026-08-08', verified: true },
  { id: 'r028', productId: 'p012', name: 'Hassan Q.', rating: 5, title: 'Set of four, great value', body: 'Arrived assembled and well packed. The Sage colour is soft and not too green.', date: '2026-10-22', verified: true },
  { id: 'r029', productId: 'p012', name: 'Megan T.', rating: 3, title: 'Good chair, one arrived scuffed', body: 'One of the four had a mark on the back rail. Customer care sent a replacement quickly, so no real complaint.', date: '2026-11-30', verified: true },

  // Speckle dinner bowls
  { id: 'r030', productId: 'p015', name: 'Rosa D.', rating: 5, title: 'Our everyday bowls now', body: 'Perfect size for pasta. They have been through the dishwasher daily and still look new.', date: '2026-09-26', verified: true },
  { id: 'r031', productId: 'p015', name: 'Ethan K.', rating: 4, title: 'Handmade, so not identical', body: 'Each bowl is a little different, which I like. One sits slightly higher in the stack than the others.', date: '2026-11-15', verified: true },

  // Halo pendant light
  { id: 'r032', productId: 'p016', name: 'Ingrid A.', rating: 5, title: 'Soft, even light', body: 'Hung three over our dining table. No glare at all and they dim beautifully.', date: '2026-12-16', verified: true },
  { id: 'r033', productId: 'p016', name: 'Rahul V.', rating: 4, title: 'Lovely glass', body: 'The opal glass is thicker than I expected. Our electrician shortened the cord in a few minutes.', date: '2026-12-19', verified: true },

  // Stork floor lamp
  { id: 'r034', productId: 'p017', name: 'Fiona C.', rating: 5, title: 'Ideal reading lamp', body: 'The arm stays where you put it and the base is heavy. It tucks under the sofa just as described.', date: '2026-09-14', verified: true },
  { id: 'r035', productId: 'p017', name: 'David L.', rating: 5, title: 'Slim and smart', body: 'Takes up almost no floor space. The brass finish is warm rather than shiny.', date: '2026-10-28', verified: true },
  { id: 'r036', productId: 'p017', name: 'Zara I.', rating: 3, title: 'Wish it had a dimmer', body: 'Well made, but the foot switch is only on or off. I ended up buying a dimmable bulb separately.', date: '2026-12-06', verified: false },

  // Pebble table lamp
  { id: 'r037', productId: 'p018', name: 'Nora G.', rating: 5, title: 'Warm, cosy glow', body: 'The linen shade gives such a soft light. Bulb included was a welcome surprise.', date: '2026-07-01', verified: true },
  { id: 'r038', productId: 'p018', name: 'Callum F.', rating: 5, title: 'Bought two for the bedroom', body: 'They feel weighty and well finished. Terracotta is a lovely earthy colour.', date: '2026-09-06', verified: true },
  { id: 'r039', productId: 'p018', name: 'Amara U.', rating: 4, title: 'Smaller than I pictured', body: 'Check the size before you buy. It is right for a bedside table but a bit small for our sideboard.', date: '2026-11-25', verified: true },

  // Tallow taper candles
  { id: 'r040', productId: 'p020', name: 'Beth O.', rating: 5, title: 'No drips', body: 'Burned evenly through a long dinner without a single drip on the tablecloth.', date: '2026-09-10', verified: true },
  { id: 'r041', productId: 'p020', name: 'Victor S.', rating: 4, title: 'Nice colours', body: 'The Ink ones look striking. A couple were slightly bent on arrival but straightened in warm hands.', date: '2026-12-12', verified: true },

  // Fold ceramic vase
  { id: 'r042', productId: 'p021', name: 'Lucia E.', rating: 5, title: 'Makes three stems look like a bouquet', body: 'The narrow neck holds flowers upright. You can see it was made by hand, in the best way.', date: '2026-10-03', verified: true },
  { id: 'r043', productId: 'p021', name: 'George W.', rating: 5, title: 'A beautiful present', body: 'Gave this as a housewarming gift. Looks good even when it is empty.', date: '2026-12-08', verified: true },

  // Meridian wall clock
  { id: 'r044', productId: 'p023', name: 'Tessa J.', rating: 5, title: 'Truly silent', body: 'I cannot sleep with a ticking clock. This one makes no sound at all.', date: '2026-08-29', verified: true },
  { id: 'r045', productId: 'p023', name: 'Omar Z.', rating: 4, title: 'Nice looking, lost a few minutes', body: 'Looks great on the wall. Mine ran slow until I changed the battery for a better one.', date: '2026-11-03', verified: true },

  // Ember soy candle
  { id: 'r046', productId: 'p025', name: 'Chloe H.', rating: 5, title: 'Fig leaf is wonderful', body: 'Fresh and green, not sweet. It scents the whole room without being strong.', date: '2026-07-17', verified: true },
  { id: 'r047', productId: 'p025', name: 'Ravi M.', rating: 5, title: 'Burns cleanly to the end', body: 'No tunnelling and no soot. I now keep my keys in the empty pot.', date: '2026-10-11', verified: true },
  { id: 'r048', productId: 'p025', name: 'Kate B.', rating: 4, title: 'Subtle scent', body: 'Cedar and smoke is lovely but quite gentle. Good for a small room, less so for a large open space.', date: '2026-12-17', verified: true },

  // Forge cast iron skillet
  { id: 'r049', productId: 'p026', name: 'Miguel A.', rating: 5, title: 'Best pan I own', body: 'Sears a steak properly and goes straight into the oven. Eggs slide around after a few weeks of use.', date: '2026-07-28', verified: true },
  { id: 'r050', productId: 'p026', name: 'Sarah N.', rating: 5, title: 'The helper handle matters', body: 'I have the 30 cm and it is heavy, but the second grip makes it easy to lift with two hands.', date: '2026-09-04', verified: true },
  { id: 'r051', productId: 'p026', name: 'Jin L.', rating: 5, title: 'Works on induction', body: 'Heats evenly on our induction hob with no hot spots. Cornbread came out perfectly.', date: '2026-10-30', verified: true },
  { id: 'r052', productId: 'p026', name: 'Alice R.', rating: 5, title: 'Will outlast me', body: 'Simple, heavy and honest. Follow the care card and it only gets better.', date: '2026-12-13', verified: true },

  // Block chopping board
  { id: 'r053', productId: 'p027', name: 'Henry D.', rating: 5, title: 'Kind to my knives', body: 'After a month of daily use there are barely any marks. It is heavy and does not slide about.', date: '2026-10-15', verified: true },
  { id: 'r054', productId: 'p027', name: 'Maya S.', rating: 4, title: 'Lovely board, needs oiling', body: 'Looks great on the worktop. It does dry out if you forget to oil it, so keep the bottle nearby.', date: '2026-11-29', verified: true },

  // Morning stoneware mug
  { id: 'r055', productId: 'p028', name: 'Isla P.', rating: 5, title: 'My favourite mug', body: 'Feels just right in the hand and keeps tea hot. I have since bought the set of four.', date: '2026-07-24', verified: true },
  { id: 'r056', productId: 'p028', name: 'Noah F.', rating: 5, title: 'Handmade charm', body: 'Each one is slightly different. The Sea green glaze is beautiful in daylight.', date: '2026-09-23', verified: true },
  { id: 'r057', productId: 'p028', name: 'Dina K.', rating: 4, title: 'Good size', body: 'A proper big mug of coffee. The unglazed base is a little rough, so I use a coaster on wood.', date: '2026-12-02', verified: false },

  // Nest mixing bowls
  { id: 'r058', productId: 'p029', name: 'Paul G.', rating: 5, title: 'Heavy in a good way', body: 'They do not skate around the worktop when I whisk. The big one is great for bread dough.', date: '2026-11-01', verified: true },
  { id: 'r059', productId: 'p029', name: 'Leila T.', rating: 3, title: 'Pretty but weighty', body: 'They look lovely on the shelf. For everyday baking I find the large bowl too heavy to hold in one hand.', date: '2026-12-05', verified: true },

  // Draft writing desk
  { id: 'r060', productId: 'p031', name: 'Simon V.', rating: 5, title: 'No wobble at all', body: 'I type all day and this desk does not move. The cable tray hides everything.', date: '2026-09-08', verified: true },
  { id: 'r061', productId: 'p031', name: 'Anika J.', rating: 5, title: 'Fits our alcove exactly', body: 'Compact but there is room for a laptop and a second screen. The walnut is stunning.', date: '2026-10-26', verified: true },
  { id: 'r062', productId: 'p031', name: 'Felix O.', rating: 4, title: 'Drawers are shallow', body: 'Really well made desk. The drawers are fine for pens and chargers, but too shallow for files.', date: '2026-12-11', verified: true },

  // Pivot task chair
  { id: 'r063', productId: 'p032', name: 'Erin C.', rating: 5, title: 'Does not look like an office chair', body: 'Comfortable for a full working day and it suits our living room. The wheels are kind to the wooden floor.', date: '2026-10-20', verified: true },
  { id: 'r064', productId: 'p032', name: 'Tariq B.', rating: 4, title: 'Good support', body: 'The lower back support is firm, which I like. Assembly took a while but the result is solid.', date: '2026-11-17', verified: true },
  { id: 'r065', productId: 'p032', name: 'Joanna W.', rating: 3, title: 'Arms are not adjustable', body: 'Nice chair overall. I am tall and the arms are too low for me, so I left them off.', date: '2026-12-09', verified: false },

  // Ledger wall shelf
  { id: 'r066', productId: 'p033', name: 'Lars H.', rating: 5, title: 'Clean and simple', body: 'No brackets on show and it feels very secure. The lip is handy for leaning postcards.', date: '2026-11-09', verified: true },
  { id: 'r067', productId: 'p033', name: 'Nina R.', rating: 4, title: 'Needs a level', body: 'Looks great once up. Take your time fixing the bracket straight, because the shelf shows any slope.', date: '2026-12-15', verified: true },

  // Cove garden bench
  { id: 'r068', productId: 'p036', name: 'Edward S.', rating: 5, title: 'Proper teak', body: 'Heavy, smooth and beautifully finished. It has sat out in the rain all summer without a mark.', date: '2026-08-01', verified: true },
  { id: 'r069', productId: 'p036', name: 'Molly A.', rating: 4, title: 'Turning silver already', body: 'A comfortable bench. It went grey faster than I expected, so oil it early if you want to keep the colour.', date: '2026-09-29', verified: true },

  // Solstice outdoor sofa
  { id: 'r070', productId: 'p038', name: 'Patrick L.', rating: 5, title: 'As comfy as our indoor sofa', body: 'The cushions really do dry quickly after rain. We spent most of the summer on it.', date: '2026-08-18', verified: true },
  { id: 'r071', productId: 'p038', name: 'Samira D.', rating: 4, title: 'Excellent quality, big investment', body: 'The teak frame is superb. I would love a matching cover to be included at this price.', date: '2026-10-06', verified: true },

  // Shoreline outdoor rug
  { id: 'r072', productId: 'p040', name: 'Wendy M.', rating: 5, title: 'Hoses clean in a minute', body: 'Muddy paws are no problem. It dried on the fence in an hour.', date: '2026-09-25', verified: true },
  { id: 'r073', productId: 'p040', name: 'Jack T.', rating: 4, title: 'Good for the price', body: 'Looks like cotton and feels fine underfoot. Colours are a little paler than the picture.', date: '2026-10-31', verified: true },
  { id: 'r074', productId: 'p040', name: 'Bianca F.', rating: 2, title: 'Blows around on our balcony', body: 'It is very light and lifts in the wind unless furniture sits on every corner. Not right for an exposed spot.', date: '2026-12-04', verified: false }
];

/* ---- Journal articles --------------------------------------------------- */
window.SHOP_DATA.posts = [
  {
    slug: 'how-to-light-a-room',
    title: 'How to light a room so it feels warm after dark',
    excerpt: 'One ceiling light is rarely enough. Here is the simple three-layer approach we use in every showroom.',
    date: '2026-12-08',
    author: 'Tomas Brandt',
    tags: ['Lighting', 'How to'],
    readMinutes: 5,
    shape: 'lamp',
    color: '#e6d7ac',
    body: [
      'Most rooms are lit by a single light in the middle of the ceiling. It does the job, but it flattens everything: faces look tired, corners disappear and the room never quite feels cosy. The fix is not a brighter bulb. It is more lights, each doing less.',
      { h: 'Think in three layers' },
      'Designers talk about three kinds of light. You do not need to remember the names, only that a comfortable room has some of each.',
      { list: [
        'General light: a pendant or ceiling light that lets you see the whole room.',
        'Task light: a lamp aimed at what you are doing, such as reading, cooking or working.',
        'Mood light: low, soft sources such as a table lamp on a shelf or a candle on the table.'
      ] },
      { h: 'Put light at different heights' },
      'Light that comes only from above casts shadows downwards. Add a floor lamp at shoulder height beside a chair and a small table lamp lower still, and the room starts to glow from the sides. As a rule of thumb, a living room wants at least three light sources besides the ceiling light.',
      { quote: 'If you can see the bulb, the light is in the wrong place or needs a better shade.' },
      { h: 'Choose warm bulbs and add a dimmer' },
      'For living rooms and bedrooms, look for bulbs marked 2700 K, which give a warm white close to candlelight. A dimmer on the main light costs little and changes how a room feels more than almost anything else you can do in an afternoon.',
      'Finally, switch the big light off. In the evening, let the lamps do the work. You will notice the difference the first night.'
    ]
  },
  {
    slug: 'how-to-choose-a-sofa',
    title: 'How to choose a sofa you will still like in ten years',
    excerpt: 'Size, depth, filling and fabric: the four decisions that matter, and how to get each one right.',
    date: '2026-11-28',
    author: 'Mara Ellison',
    tags: ['Buying guide', 'Living room'],
    readMinutes: 6,
    shape: 'sofa',
    color: '#d9cbb3',
    body: [
      'A sofa is the piece of furniture you will use most and replace least. It is worth an hour of thought before you buy. These are the four questions we ask every customer in the showroom.',
      { h: '1. Will it fit, and will it get in?' },
      'Mark the footprint on the floor with tape and live with it for a day. Leave at least 80 cm for walking past. Then measure every doorway, stairwell and corner between the street and the room. More sofas are returned because they would not go through the door than for any other reason.',
      { h: '2. How do you actually sit?' },
      'If you sit upright with your feet on the floor, choose a seat about 55 cm deep. If you curl up or lie down, go for 60 cm or more. Tall people usually want a higher back. Try to sit in a sofa for at least ten minutes before you decide.',
      { h: '3. What is inside?' },
      { list: [
        'Frame: look for kiln-dried hardwood, joined with dowels and screws, not staples.',
        'Seat: springs under the cushions keep their bounce far longer than webbing alone.',
        'Cushions: foam is firm and tidy, feather is soft and needs plumping. Feather-wrapped foam gives you the best of both.'
      ] },
      { h: '4. Which fabric suits your home?' },
      'Be honest about how the sofa will be used. With children or pets, choose a tightly woven fabric in a mid tone and make sure the covers come off for washing. Very pale and very dark colours both show marks more than the shades in between. If you are unsure, order fabric samples and look at them in your own room in daylight and in the evening. Colours shift more than you expect.',
      { quote: 'Buy the frame for twenty years and the covers for ten. A good sofa can always be re-covered.' }
    ]
  },
  {
    slug: 'setting-a-table',
    title: 'How to set a table people want to linger at',
    excerpt: 'You do not need a matching dinner service. A few simple habits make any meal feel like an occasion.',
    date: '2026-11-10',
    author: 'Hannah Weiss',
    tags: ['Dining', 'Hosting'],
    readMinutes: 4,
    shape: 'bowl',
    color: '#dcc3a6',
    body: [
      'The best tables are not the most formal ones. They are the ones where people feel comfortable enough to stay for another hour. Here is how we set ours, whether it is a weeknight supper or a birthday.',
      { h: 'Start with something soft' },
      'A linen runner or a few cloth napkins take the hard edge off a wooden table and soften the sound of the room. They do not need to be ironed. A little crumple looks relaxed.',
      { h: 'Mix, do not match' },
      'Handmade stoneware in two or three related colours looks more inviting than a perfect set. Keep one thing consistent, such as the shape of the bowls or the tone of the glaze, and let the rest vary.',
      { h: 'Keep the middle low' },
      'Guests should be able to see each other. Choose a low vase with a few stems from the garden, and put the tall arrangement on the sideboard instead.',
      { list: [
        'Candles at different heights, lit before anyone arrives.',
        'Water on the table in a jug, so nobody has to ask.',
        'Serving dishes passed around, not plated in the kitchen.',
        'A board of bread and butter to start, so people can help themselves.'
      ] },
      { quote: 'Turn the main light down and light the candles. Everything and everyone looks better.' },
      'Then sit down yourself. The host who stays at the table is the one people remember.'
    ]
  },
  {
    slug: 'caring-for-oak-furniture',
    title: 'Caring for oak: a simple guide to keeping wood beautiful',
    excerpt: 'Oiled oak is forgiving. With five minutes a month and one afternoon a year, it will look better as it ages.',
    date: '2026-10-19',
    author: 'Leo Okafor',
    tags: ['Care', 'Wood'],
    readMinutes: 5,
    shape: 'table',
    color: '#d8c4a0',
    body: [
      'People sometimes worry that solid wood is hard to look after. In the workshop we see the opposite. A table with an oil finish is the easiest furniture to keep looking good, because almost any mark can be repaired at home.',
      { h: 'Day to day' },
      { list: [
        'Wipe with a soft cloth that is damp, not wet, then dry.',
        'Mop up spills straight away, especially wine, coffee and anything oily.',
        'Use mats under hot dishes and coasters under glasses.',
        'Avoid spray polishes and kitchen cleaners. They leave a film and can strip the oil.'
      ] },
      { h: 'Once a year: re-oil' },
      'When water no longer forms beads on the surface, it is time for a fresh coat. Clean the top, let it dry and rub in a thin layer of hard-wax oil with a lint-free cloth, working along the grain. Wipe off the extra after fifteen minutes and leave it overnight.',
      { h: 'Fixing marks' },
      'For a water ring or a light scratch, rub gently along the grain with fine sandpaper, grade 240, until the mark has gone. Wipe away the dust and oil the patch. It will blend in within a few days.',
      { quote: 'A dent or two is not damage. It is the table telling the story of the meals eaten at it.' },
      'Wood moves a little with the seasons. Keep furniture away from radiators and out of strong, direct sun where you can, and it will stay flat and true for decades.'
    ]
  },
  {
    slug: 'small-space-ideas',
    title: 'Nine ideas for making a small room feel bigger',
    excerpt: 'No building work needed. These are the changes that make the most difference in a compact home.',
    date: '2026-09-30',
    author: 'Hannah Weiss',
    tags: ['Small space', 'Ideas'],
    readMinutes: 5,
    shape: 'shelf',
    color: '#b9c6cf',
    body: [
      'A small room does not need small furniture. It needs fewer, better-chosen pieces and a clear floor. These nine ideas come from years of styling compact flats and studio rooms.',
      { h: 'Free the floor' },
      { list: [
        'Choose furniture on legs. Seeing the floor run underneath makes a room feel wider.',
        'Put shelves on the wall instead of adding another cabinet.',
        'Use a wall light or a slim floor lamp in place of a side table and lamp.'
      ] },
      { h: 'Let things do two jobs' },
      { list: [
        'A bench at the table seats more people and slides out of sight.',
        'A narrow desk can double as a dressing table or a console.',
        'A bedside table with a drawer and a shelf replaces a chest of drawers in a tight bedroom.'
      ] },
      { h: 'Use light and height' },
      { list: [
        'Lean a tall mirror opposite or beside a window to bounce daylight around.',
        'Hang curtains above the window frame and let them reach the floor.',
        'Keep to two or three colours, and repeat them around the room.'
      ] },
      { quote: 'One generous sofa makes a small room feel calmer than a sofa and two chairs squeezed in.' },
      'Last of all, edit. Take everything off the surfaces, then put back only half. The room has not grown, but it will feel as if it has.'
    ]
  },
  {
    slug: 'meet-the-maker-clay-room',
    title: 'Meet the maker: a morning at the Clay Room pottery',
    excerpt: 'We visited the small studio behind our mugs, bowls and vases to see how a lump of clay becomes your morning cup.',
    date: '2026-08-22',
    author: 'Mara Ellison',
    tags: ['Makers', 'Behind the scenes'],
    readMinutes: 4,
    shape: 'mug',
    color: '#c7d3c0',
    body: [
      'The Clay Room is a converted dairy at the end of a farm track, with four wheels, two kilns and a radio that is never switched off. Six potters work here, led by founder Ines Halloran, who started the studio at her kitchen table.',
      { h: 'From clay to cup' },
      'Every Morning mug begins as a 450 gram ball of stoneware clay. It is thrown on the wheel in under two minutes, left to firm up overnight, then trimmed and given its handle by hand. After a first firing it is dipped in glaze and fired again at 1,240 degrees.',
      { quote: 'A mug has to pass the Monday test. If you reach for it first on a Monday morning, we got it right.' },
      { h: 'Why no two are the same' },
      'The speckle in the glaze comes from tiny grains of iron in the clay, which melt and bloom in the kiln. Where each piece sits in the kiln changes how it turns out, so the colour shifts a little from one to the next. The team see that as the point, not a flaw.',
      { h: 'Small batches, little waste' },
      { list: [
        'Trimmings and failed pots are soaked down and used again.',
        'Glaze rinse water is settled and recycled.',
        'The kilns are fired only when they are full.',
        'Seconds with small flaws are sold locally, not thrown away.'
      ] },
      'We have worked with the Clay Room since our first year. When you buy one of their pieces, you are supporting six skilled people and a way of making things that is worth keeping.'
    ]
  }
];

/* ---- Questions and answers ---------------------------------------------- */
window.SHOP_DATA.faqs = [
  // Orders
  { group: 'Orders', q: 'How do I track my order?', a: 'Go to the Track your order page and enter your order number and the email address you used at checkout. If you have an account, you can also see every order and its status under My account.' },
  { group: 'Orders', q: 'Can I change or cancel my order?', a: 'Yes, as long as it has not been shipped. You can cancel from the order page in your account, or contact us with your order number and we will change or cancel it for you.' },
  { group: 'Orders', q: 'How do I use a discount code?', a: 'Type the code into the discount box in your cart or at checkout and press Apply. One code can be used per order. New customers can use WELCOME10 for 10% off a first order.' },

  // Delivery
  { group: 'Delivery', q: 'How much does delivery cost?', a: 'Standard delivery is {standardPrice} and is free on orders over {freeThreshold}. Express delivery is {expressPrice}. Collecting from one of our stores is free.' },
  { group: 'Delivery', q: 'How long will delivery take?', a: 'Standard delivery takes {standardEta}. Express delivery takes {expressEta}. Store pickup orders are {pickupEta}.' },
  { group: 'Delivery', q: 'Can I collect my order from a store?', a: 'Yes. Choose Store pickup at checkout. It is free, and your order will be {pickupEta}. We will email you as soon as it can be collected. Please bring your order number.' },
  { group: 'Delivery', q: 'Which countries do you deliver to?', a: 'We deliver to these countries: {countries}. You can choose your country at checkout.' },
  { group: 'Delivery', q: 'How is large furniture delivered?', a: 'Sofas, beds, tables and other large pieces are brought by a two-person team to the room of your choice. We will contact you to agree a delivery day once your order is ready.' },

  // Returns
  { group: 'Returns', q: 'What is your returns policy?', a: 'You can return any item within {returnDays} days of delivery for a refund. Items should be unused and, where possible, in their original packaging.' },
  { group: 'Returns', q: 'How do I return an item?', a: 'Contact us with your order number and tell us what you would like to send back. We will email you a returns label for smaller items or arrange a collection for furniture.' },
  { group: 'Returns', q: 'When will I get my refund?', a: 'We refund you within {refundDays} business days of the item reaching us, using the payment method you paid with. Orders paid by cash on delivery are refunded by bank transfer.' },
  { group: 'Returns', q: 'What if my order arrives damaged or faulty?', a: 'We are sorry if that happens. Contact us within {damageDays} days with your order number and a photo, and we will send a replacement or refund you in full at no cost to you.' },

  // Payment
  { group: 'Payment', q: 'Which payment methods do you accept?', a: 'You can pay by credit or debit card (Visa, Mastercard and Amex), PayPal, cash on delivery or bank transfer.' },
  { group: 'Payment', q: 'Is there a fee for cash on delivery?', a: 'Yes, a small handling fee of {codFee} is added to cash on delivery orders. It is shown at checkout before you place the order.' },
  { group: 'Payment', q: 'How does bank transfer work?', a: 'Choose Bank transfer at checkout and we will email you our bank details and a payment reference. Your order is prepared as soon as the payment arrives.' },
  { group: 'Payment', q: 'Is it safe to pay by card?', a: 'Yes. Your card details are sent securely and we never store your full card number. Only the last four digits are kept, so you can recognise the card on your order.' },
  { group: 'Payment', q: 'Are taxes included in the prices?', a: 'Prices are shown before tax. Tax is worked out at checkout and shown clearly in your order summary before you pay.' },

  // Products
  { group: 'Products', q: 'Is your wooden furniture solid wood?', a: 'Yes, unless the product page says otherwise. The Material line in the details table on each product page tells you exactly what a piece is made from.' },
  { group: 'Products', q: 'How do I look after my furniture?', a: 'Each product page has care advice in its details table, and our Care guide page covers wood, fabric, ceramics and cast iron in more depth.' },
  { group: 'Products', q: 'An item I want is sold out. Will it come back?', a: 'Most items are restocked within a few weeks. Add the item to your wishlist so it is easy to find again, or contact us and we will tell you when we expect more.' },

  // Account
  { group: 'Account', q: 'Do I need an account to place an order?', a: 'No, you can check out as a guest. An account simply makes things quicker next time: it saves your addresses, keeps your order history and stores your wishlist.' },
  { group: 'Account', q: 'I forgot my password. What should I do?', a: 'On the sign-in page, choose Forgot password and enter your email address. We will send you a link to set a new one.' },
  { group: 'Account', q: 'How do I change my details or address?', a: 'Sign in and open My account. You can update your name, email and phone number there, and add, edit or remove delivery addresses.' }
];

/* ---- Showrooms (store locator) ------------------------------------------ */
window.SHOP_DATA.stores = [
  {
    name: 'Demo City flagship',
    address: '12 Sample Street',
    city: 'Demo City',
    country: 'United States',
    phone: '+1 (555) 010-2030',
    hours: 'Mon-Sat 9:00-18:00, Sun closed',
    mapX: 62, mapY: 36
  },
  {
    name: 'Harbor Point showroom',
    address: '48 Quay Lane',
    city: 'Harbor Point',
    country: 'United States',
    phone: '+1 (555) 010-2041',
    hours: 'Mon-Sat 10:00-18:00, Sun 11:00-16:00',
    mapX: 24, mapY: 52
  },
  {
    name: 'Linden Falls workshop store',
    address: '7 Mill Road',
    city: 'Linden Falls',
    country: 'United States',
    phone: '+1 (555) 010-2052',
    hours: 'Tue-Sat 9:00-17:00',
    mapX: 46, mapY: 74
  },
  {
    name: 'Westbrook studio',
    address: '215 Orchard Avenue',
    city: 'Westbrook',
    country: 'United States',
    phone: '+1 (555) 010-2063',
    hours: 'Wed-Sun 10:00-19:00',
    mapX: 81, mapY: 63
  }
];

/* ---- Customer quotes ---------------------------------------------------- */
window.SHOP_DATA.testimonials = [
  { name: 'Marcus B.', role: 'Customer since 2022', quote: 'The delivery team carried our sofa up two flights of stairs, fitted the legs and took the packaging away. You do not get that everywhere.', rating: 5 },
  { name: 'Yasmin H.', role: 'Bought the Farrow dining table', quote: 'Three months of family dinners and homework later, the table looks even better than the day it arrived.', rating: 5 },
  { name: 'Olivia Grant', role: 'Interior stylist', quote: 'I send clients here because the pieces are honest. Solid materials, sensible prices and nothing that shouts.', rating: 5 },
  { name: 'Kwame O.', role: 'First-time buyer', quote: 'I had a question about fabric and got a real answer from a real person within the hour. The samples arrived two days later.', rating: 5 },
  { name: 'Rosa D.', role: 'Customer since 2024', quote: 'One bowl arrived chipped. A replacement was on its way the same afternoon, no forms and no fuss.', rating: 4 },
  { name: 'Peter J.', role: 'Gift shopper', quote: 'Everything comes beautifully packed, so I now do most of my present buying here. The candles never fail.', rating: 5 }
];

/* ---- The team (about page) ---------------------------------------------- */
window.SHOP_DATA.team = [
  { name: 'Mara Ellison', role: 'Founder and creative director', bio: 'Mara opened the first showroom in 2018 after ten years designing furniture for other people. She still signs off every new piece herself.' },
  { name: 'Tomas Brandt', role: 'Head of product and sourcing', bio: 'Tomas finds the workshops and potteries we work with and visits each one every year. He knows more about oak than is strictly reasonable.' },
  { name: 'Leo Okafor', role: 'Workshop and quality manager', bio: 'A cabinetmaker by trade, Leo checks samples, tests every new design to breaking point and writes our care guides.' },
  { name: 'Hannah Weiss', role: 'Stylist and journal editor', bio: 'Hannah styles the showrooms and photo shoots and edits the journal. Her own flat is 38 square metres, which keeps her advice practical.' },
  { name: 'Priya Raman', role: 'Customer care lead', bio: 'Priya and her team answer every email and call. If something goes wrong with an order, she is the one who puts it right.' }
];

/* ---- Job openings (careers page) ---------------------------------------- */
window.SHOP_DATA.jobs = [
  { title: 'Showroom sales advisor', team: 'Retail', location: 'Harbor Point', type: 'Full-time', summary: 'Welcome visitors to our Harbor Point showroom, help them choose pieces that suit their homes and keep the space looking its best.' },
  { title: 'Customer care specialist', team: 'Customer care', location: 'Remote', type: 'Part-time', summary: 'Answer customer questions by email, chat and phone, follow orders through to delivery and sort out problems quickly and kindly.' },
  { title: 'Furniture maker', team: 'Workshop', location: 'Linden Falls', type: 'Full-time', summary: 'Build and finish solid wood tables, benches and shelves in our Linden Falls workshop. Bench joinery experience needed.' },
  { title: 'Online merchandiser', team: 'E-commerce', location: 'Demo City or remote', type: 'Full-time', summary: 'Look after the online shop: add new products, write clear descriptions, plan seasonal collections and keep an eye on what sells.' }
];
