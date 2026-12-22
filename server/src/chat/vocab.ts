/** Shared vocabulary: the entity linker matches message spans against these phrases. */

export const COLORS = [
  'red', 'blue', 'black', 'white', 'green', 'gray', 'brown', 'beige', 'pink', 'purple', 'orange', 'yellow', 'silver',
] as const;

export const COLOR_ALIASES: Record<string, string> = {
  grey: 'gray', charcoal: 'gray', navy: 'blue', 'navy blue': 'blue', 'sky blue': 'blue', teal: 'blue', turquoise: 'blue',
  crimson: 'red', maroon: 'red', burgundy: 'red', scarlet: 'red', tan: 'beige', cream: 'beige', khaki: 'beige',
  ivory: 'white', 'off white': 'white', violet: 'purple', lilac: 'purple', lavender: 'purple', gold: 'yellow',
  golden: 'yellow', mustard: 'yellow', olive: 'green', 'dark green': 'green', mint: 'green', rose: 'pink',
  magenta: 'pink', coral: 'orange', chocolate: 'brown', 'dark brown': 'brown', jet: 'black',
};

/** Department words: set the category filter only. */
export const DEPARTMENT_TERMS: Record<string, string[]> = {
  shoes: ['shoes', 'footwear'],
  clothing: ['clothes', 'clothing', 'apparel', 'outfits', 'garments', 'fashion'],
  electronics: ['electronics', 'gadgets', 'tech', 'devices', 'electronic devices'],
  home: ['home goods', 'household', 'homeware', 'kitchen', 'kitchenware', 'home decor', 'decor'],
  sports: ['sports', 'fitness', 'gym gear', 'outdoor gear', 'sporting goods', 'sports equipment', 'workout gear'],
  accessories: ['accessories'],
};

/**
 * Product nouns: canonical keyword (used as the search term) -> category, plus synonyms users type.
 * The canonical keyword must appear in product names or tags so keyword search finds it.
 */
export const PRODUCT_NOUNS: Record<string, { category: string; synonyms: string[] }> = {
  sneakers: { category: 'shoes', synonyms: ['trainers', 'kicks', 'tennis shoes', 'sneaker'] },
  'running shoes': { category: 'shoes', synonyms: ['runners', 'jogging shoes'] },
  boots: { category: 'shoes', synonyms: ['hiking boots', 'snow boots', 'winter boots'] },
  sandals: { category: 'shoes', synonyms: ['flip flops', 'slides', 'flipflops'] },
  'dress shoes': { category: 'shoes', synonyms: ['oxfords', 'formal shoes', 'leather shoes'] },
  canvas: { category: 'shoes', synonyms: ['low tops', 'high tops', 'canvas shoes'] },
  tshirt: { category: 'clothing', synonyms: ['t-shirt', 't-shirts', 'tee', 'tees', 't shirt', 'tshirts'] },
  hoodie: { category: 'clothing', synonyms: ['hoodies', 'hoody', 'sweatshirt', 'hooded sweatshirt'] },
  jeans: { category: 'clothing', synonyms: ['denim', 'denims'] },
  chinos: { category: 'clothing', synonyms: ['pants', 'trousers', 'slacks', 'khakis'] },
  jacket: { category: 'clothing', synonyms: ['jackets', 'coat', 'coats', 'parka', 'puffer', 'raincoat', 'rain jacket', 'windbreaker'] },
  dress: { category: 'clothing', synonyms: ['dresses', 'gown', 'sundress'] },
  sweater: { category: 'clothing', synonyms: ['sweaters', 'jumper', 'pullover', 'cardigan', 'knitwear'] },
  shorts: { category: 'clothing', synonyms: ['short pants'] },
  shirt: { category: 'clothing', synonyms: ['shirts', 'button up', 'button down', 'blouse'] },
  thermal: { category: 'clothing', synonyms: ['base layer', 'thermals', 'long johns'] },
  headphones: { category: 'electronics', synonyms: ['headphone', 'headset', 'headsets', 'cans', 'over ear headphones'] },
  earbuds: { category: 'electronics', synonyms: ['earphones', 'airpods', 'in ear headphones', 'earpods'] },
  speaker: { category: 'electronics', synonyms: ['speakers', 'bluetooth speaker', 'boombox', 'soundbar'] },
  laptop: { category: 'electronics', synonyms: ['laptops', 'notebook', 'notebooks', 'computer', 'computers', 'pc', 'macbook', 'ultrabook', 'gaming laptop'] },
  phone: { category: 'electronics', synonyms: ['phones', 'smartphone', 'smartphones', 'cellphone', 'cell phone', 'mobile phone', 'mobile', 'iphone', 'android phone'] },
  smartwatch: { category: 'electronics', synonyms: ['smartwatches', 'smart watch', 'fitness tracker', 'fitness watch'] },
  tablet: { category: 'electronics', synonyms: ['tablets', 'ipad'] },
  powerbank: { category: 'electronics', synonyms: ['power bank', 'portable charger', 'battery pack', 'charger'] },
  keyboard: { category: 'electronics', synonyms: ['keyboards', 'mechanical keyboard'] },
  mouse: { category: 'electronics', synonyms: ['mice', 'computer mouse'] },
  camera: { category: 'electronics', synonyms: ['cameras', 'action camera', 'gopro', 'actioncam'] },
  mug: { category: 'home', synonyms: ['mugs', 'cup', 'cups', 'coffee mug'] },
  coffee: { category: 'home', synonyms: ['coffee maker', 'coffee machine', 'pour over', 'brewer'] },
  blanket: { category: 'home', synonyms: ['blankets', 'throw blanket'] },
  lamp: { category: 'home', synonyms: ['lamps', 'lighting', 'floor lamp', 'desk lamp', 'reading light'] },
  sheets: { category: 'home', synonyms: ['bed sheets', 'bedding', 'bed linen'] },
  cookware: { category: 'home', synonyms: ['pots', 'pans', 'pots and pans', 'frying pan', 'cooking set'] },
  candle: { category: 'home', synonyms: ['candles', 'scented candle'] },
  vacuum: { category: 'home', synonyms: ['vacuums', 'vacuum cleaner', 'hoover', 'robot vacuum'] },
  planter: { category: 'home', synonyms: ['plant pot', 'plant pots', 'pots for plants', 'planters', 'flower pot'] },
  pillow: { category: 'home', synonyms: ['pillows', 'cushion'] },
  'yoga mat': { category: 'sports', synonyms: ['yoga mats', 'exercise mat', 'mat', 'pilates mat'] },
  dumbbell: { category: 'sports', synonyms: ['dumbbells', 'weights', 'free weights', 'kettlebell'] },
  bottle: { category: 'sports', synonyms: ['water bottle', 'water bottles', 'bottles', 'flask', 'thermos'] },
  bands: { category: 'sports', synonyms: ['resistance bands', 'exercise bands'] },
  helmet: { category: 'sports', synonyms: ['helmets', 'bike helmet', 'cycling helmet'] },
  bike: { category: 'sports', synonyms: ['bikes', 'bicycle', 'bicycles', 'road bike'] },
  'soccer ball': { category: 'sports', synonyms: ['football', 'soccer balls'] },
  basketball: { category: 'sports', synonyms: ['basketballs'] },
  tent: { category: 'sports', synonyms: ['tents', 'camping tent'] },
  'foam roller': { category: 'sports', synonyms: ['foam rollers', 'massage roller'] },
  goggles: { category: 'sports', synonyms: ['swim goggles', 'swimming goggles'] },
  wallet: { category: 'accessories', synonyms: ['wallets', 'purse', 'billfold', 'card holder'] },
  sunglasses: { category: 'accessories', synonyms: ['shades', 'sunnies', 'sun glasses'] },
  backpack: { category: 'accessories', synonyms: ['backpacks', 'rucksack', 'knapsack', 'school bag', 'laptop bag'] },
  duffel: { category: 'accessories', synonyms: ['duffel bag', 'duffle', 'travel bag', 'gym bag', 'weekender'] },
  belt: { category: 'accessories', synonyms: ['belts'] },
  beanie: { category: 'accessories', synonyms: ['beanies', 'winter hat', 'toque', 'wool hat'] },
  scarf: { category: 'accessories', synonyms: ['scarves', 'shawl'] },
  watch: { category: 'accessories', synonyms: ['watches', 'wristwatch', 'analog watch'] },
  cap: { category: 'accessories', synonyms: ['caps', 'baseball cap', 'hat', 'hats'] },
};

export const SORTS: Record<string, string[]> = {
  price_asc: ['cheapest', 'lowest price', 'price low to high', 'least expensive', 'most affordable', 'cheapest first', 'cheap', 'affordable', 'inexpensive'],
  price_desc: ['most expensive', 'highest price', 'price high to low', 'priciest', 'premium first', 'expensive', 'luxury', 'premium'],
  rating: ['best rated', 'top rated', 'highest rated', 'best reviewed', 'most popular', 'best sellers', 'best', 'popular', 'favorite', 'favourite'],
  newest: ['newest', 'latest', 'newest first', 'most recent', 'just arrived', 'trending'],
};

export const SALE_WORDS = ['on sale', 'sale', 'discount', 'discounts', 'discounted', 'deal', 'deals', 'offer', 'offers', 'clearance', 'reduced', 'markdown', 'markdowns', 'bargain', 'bargains', 'promotion', 'promotions'];

export const USE_CASES = [
  'running', 'hiking', 'the gym', 'work', 'the office', 'a wedding', 'summer', 'winter', 'travel', 'camping', 'yoga',
  'gaming', 'the beach', 'cycling', 'swimming', 'everyday wear', 'a gift', 'my commute', 'rainy weather', 'sleeping',
];

/** Function words that are never search keywords or entity candidates. */
export const STOP = new Set(
  `a an the some any me my i we you to for of in on at with and or but please pls plz show find search looking look want need
  get give buy can could would should do does did have has is are am be it its this that these those thanks thank hey hi ok okay so
  um uh what whats which how many much like see let us just only items item products product stuff things thing something
  anything everything all one ones by make instead actually now then else other others rather prefer maybe how same
  kind version type option options result results choice tell info details detail information describe open wanna gonna gotta sorted sort order filter filters rated rating stars star up add cart basket
  bag remove delete take put into out there here your our them they their very really also too more less no not than
  cost costs price priced prices budget max maximum min minimum under below over above between around about dollars dollar bucks
  usd eur euros most least go got new gonna can't cannot don't won't`.split(/\s+/),
);
