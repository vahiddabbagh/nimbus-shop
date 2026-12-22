import { SORTS, USE_CASES } from './vocab.js';

export type IntentName =
  | 'search_products' | 'deals' | 'new_arrivals' | 'best_rated' | 'recommend_similar' | 'product_details'
  | 'add_to_cart' | 'remove_from_cart' | 'view_cart' | 'clear_cart' | 'checkout'
  | 'track_order' | 'view_orders' | 'shipping_info' | 'returns_info' | 'payment_info' | 'contact_support'
  | 'go_home' | 'go_login' | 'go_register'
  | 'greeting' | 'thanks' | 'goodbye' | 'help'
  | 'refine_search' | 'reset' | 'product_question';

/**
 * Intent templates are written in MASKED form: parameter values never appear, only placeholders that the
 * extractor substitutes before classification:
 *   <product> / <products>  a recognised product or category (singular / plural)
 *   <color> <brand>         recognised colour / brand
 *   <price> <rating> <qty> <order>   numbers, by role
 *   <ordinal>               "first" / "second" / "last": a position in the list the bot just showed
 *   <relative>              "cheaper" / "more expensive" / "better rated": relative to the last results
 * `{slot}` fills from the lists below; these are phrasing variety, not parameter values.
 * So the intent index learns sentence shape ("show me <products> under <price>"), not catalog contents.
 */
export const SLOTS: Record<string, string[]> = {
  head: ['', '', '', '', 'hey, ', 'ok ', 'hi, ', 'so ', 'um ', 'please '],
  tail: ['', '', '', '', ' please', ' for me', ' now', ' thanks', ' pls'],
  sort: Object.values(SORTS).flat().filter((s) => s.includes(' ')),
  use: USE_CASES,
  pricecue: [
    'under <price>', 'below <price>', 'less than <price>', 'max <price>', 'max price <price>', 'price under <price>',
    '<price> or less', 'up to <price>', 'no more than <price>', 'over <price>', 'above <price>', 'at least <price>',
    '<price> or more', 'between <price> and <price>', '<price> to <price>', 'around <price>', 'for about <price>',
    'with a budget of <price>', '<price> max', 'cheaper than <price>', 'for <price>', '<price> tops', 'budget <price>',
  ],
  ratingcue: ['rated <rating> stars and up', 'with at least <rating> stars', '<rating> stars or more', 'rated above <rating>', '<rating>+ stars'],
  /** words the extractor may not know; teaches the index that an unrecognised noun can stand where <product> does */
  /** open product questions: things a shopper may ask that no spec field covers */
  feature: [
    'latex free', 'allowed on a plane', 'good for beginners', 'safe for kids', 'easy to assemble', 'noisy', 'comfortable', 'durable',
    'adjustable', 'foldable', 'vegan', 'eco friendly', 'made in italy', 'easy to clean', 'heavy', 'see-through', 'scratch resistant', 'quiet',
  ],
  does: [
    'work on carpet', 'come with pedals', 'fit in overhead bins', 'have a stylus', 'support fast charging', 'need assembly', 'have pockets',
    'have a hood', 'come assembled', 'come in a gift box', 'have noise cancelling', 'track sleep', 'fold up', 'need a pump', 'keep drinks cold',
  ],
  activity: ['swimming', 'running', 'hiking', 'camping', 'on a plane', 'to the gym', 'in the shower', 'skiing', 'to the beach', 'in the snow'],
  unknown: ['kettle', 'umbrella', 'perfume', 'toaster', 'guitar', 'aerorun', 'cloudstep', 'nova x', 'stormshield', 'pace pro'],
};

export const INTENTS: Record<IntentName, { templates: string[]; perTemplate?: number }> = {
  search_products: {
    perTemplate: 4,
    templates: [
      '<products>', '<product>', '<color> <products>', '<brand> <products>', '<brand>', '<color> <brand> <products>',
      '{head}show me <products>{tail}', '{head}show me <color> <products>{tail}', '{head}show me all <products>',
      '{head}show me all the <products>', '{head}show me some <products>', '{head}find <products>{tail}',
      '{head}find me <color> <products>{tail}', '{head}i am looking for <products>', "{head}i'm looking for <color> <products>",
      '{head}i am looking for a <product>', '{head}i want to buy <products>', '{head}i want to buy a <product>',
      '{head}i need <products>{tail}', '{head}i need a <product>{tail}', '{head}i want a <color> <product>',
      '{head}do you have <products>?', '{head}do you have a <product>?', '{head}do you sell <color> <products>?',
      '{head}search for <products>', '{head}search <product>', '{head}browse <products>', '{head}what <products> do you have?',
      '{head}looking for something for {use}', '{head}i need something for {use}', '{head}what do you recommend for {use}?',
      '{head}<products> for {use}', '{head}good <products> for {use}', '{head}a <product> for {use}',
      '<products> {pricecue}', '<product> {pricecue}', '<color> <products> {pricecue}', '{head}show me <products> {pricecue}{tail}',
      '{head}find <color> <products> {pricecue}', '{head}i want <products> {pricecue}', '{head}show me all <products> {pricecue}',
      '{head}any <products> {pricecue}?', '<brand> <products> {pricecue}', '{head}a <product> {pricecue}',
      '{head}i need a <product> {pricecue}', "{head}i can't spend more than <price> on <products>", '{head}i have <price> for a <product>',
      "{head}i won't spend more than <price> on a <product>", '{head}what <products> can i get for <price>?',
      '{head}show me <brand> <products>', '{head}anything from <brand>?', '{head}what does <brand> have?',
      '<products> sorted by {sort}', '{head}show <products>, {sort}', '{head}{sort} <products>', '{head}{sort} <color> <products>',
      '{head}{sort} <products> {pricecue}', '{head}cheapest <products>', '{head}most expensive <products>',
      '<products> {ratingcue}', '{head}<products> {pricecue} {ratingcue}', '{head}show me <products> {ratingcue}',
      '{head}filter by <color>', '{head}only show <color>', '{head}sort by {sort}', '{head}sort by price',
      '{head}i would like to see <color> <products>{tail}', '{head}can you find <products> for me?', '{head}could you show me some <products>?',
      '{head}let me see <products>', '{head}what do you have in <color>?', '{head}<color> stuff {pricecue}',
      '{head}anything {pricecue}?', '{head}show me everything {pricecue}', '{head}show me all products', '{head}show me everything',
      '{head}browse the catalog', '{head}list all products', '{head}what do you sell?', '<products> in <color>', '{head}show <products> in <color>',
      '{head}{unknown}', '{head}show me {unknown}', '{head}do you have {unknown}?', '{head}{unknown} {pricecue}', '{head}i need a {unknown}',
    ],
  },
  deals: {
    templates: [
      '{head}any deals?', '{head}show me deals', '{head}what is on sale?', '{head}show me discounts', '{head}any discounts right now?',
      '{head}sale items', '{head}items on sale', '{head}special offers', '{head}clearance', "{head}what are today's offers?",
      '{head}promotions', '{head}<products> on sale', '{head}discounted <products>', '{head}do you have any sale on <products>?',
      '{head}<color> <products> on sale', '{head}reduced price <products>', '{head}bargains', '{head}what can i get at a discount?',
      '{head}hot deals', '{head}coupons or offers?', '{head}price drops', '{head}markdowns', '{head}deals on <products>',
      '{head}<products> on sale {pricecue}', '{head}any <brand> deals?', '{head}is anything discounted?',
    ],
  },
  new_arrivals: {
    templates: [
      '{head}what is new?', '{head}new arrivals', '{head}show me the latest products', '{head}anything new in store?',
      '{head}newest <products>', '{head}latest <products>', '{head}what just came in?', '{head}recently added items',
      '{head}new in <products>', '{head}fresh arrivals', '{head}just landed', '{head}new products this week', '{head}new <products>{tail}',
      "{head}what's new in <products>?", '{head}latest arrivals {pricecue}', '{head}whats new',
    ],
  },
  best_rated: {
    templates: [
      '{head}show me the best rated products', '{head}top rated <products>', '{head}what are your best sellers?',
      '{head}most popular <products>', '{head}highest rated <products>', '{head}what do customers love?', '{head}best reviewed items',
      '{head}top picks', '{head}your most popular products', '{head}favorite products', '{head}what is trending?', '{head}best <products>',
      '{head}top <products>', '{head}which <products> have the best reviews?', '{head}best <products> {pricecue}',
    ],
  },
  recommend_similar: {
    templates: [
      '{head}show me something similar', '{head}similar products', '{head}more like this', '{head}anything like this one?',
      '{head}show me alternatives', '{head}similar to the <product>', '{head}something like the <product>', '{head}products similar to the <product>',
      '{head}what else is like this?', '{head}other options like this', '{head}recommend something similar to the <product>',
      '{head}i like this, show me more like it', '{head}find alternatives to the <product>', '{head}related products', '{head}you may also like',
      '{head}what goes well with this?', '{head}show me similar items', '{head}similar to the <color> <product>',
      '{head}items like the <brand> <product>', '{head}what is like the <product>', '{head}alternatives to the <product>',
      '{head}things like the <product>', '{head}something similar to the {unknown}', '{head}more like the <product>',
      '{head}similar to the <ordinal> one', '{head}more like the <ordinal> one', '{head}anything like the <ordinal> one?',
      '{head}show me alternatives to the <ordinal> one', '{head}something like that one',
    ],
  },
  product_details: {
    templates: [
      '{head}tell me about the <product>', '{head}tell me more about the <product>', '{head}show me the <product>', '{head}open the <product>',
      '{head}details for the <product>', '{head}more info on the <product>', '{head}i want to see the <product>', '{head}go to the <product> page',
      '{head}what is the <product> like?', '{head}how much is the <product>?', '{head}price of the <product>', '{head}describe the <product>',
      '{head}take me to the <product>', '{head}is the <product> in stock?', '{head}specs of the <product>', '{head}view the <product>',
      '{head}show me the <color> <product>', '{head}tell me about the <brand> <product>', '{head}tell me about the {unknown}',
      '{head}open the {unknown} page', '{head}how much does the <product> cost?', '{head}what does the <product> look like?',
      '{head}tell me about the <ordinal> one', '{head}show me the <ordinal> one', '{head}open the <ordinal> one', '{head}the <ordinal> one',
      '{head}<ordinal> one', '{head}more about the <ordinal> one', '{head}what about the <ordinal> one?', '{head}details of the <ordinal> one',
      '{head}how much is the <ordinal> one?', '{head}let me see the <ordinal> <product>', '{head}open the <ordinal> result', '{head}<ordinal>',
      '{head}tell me more about it', '{head}tell me more about that one', '{head}is it in stock?', '{head}how much is it?', '{head}open it',
    ],
  },
  add_to_cart: {
    templates: [
      '{head}add the <product> to my cart{tail}', '{head}add <qty> <products> to cart', '{head}add a <product> to my cart',
      '{head}put the <product> in my cart', '{head}i want to buy the <product>', '{head}add this to cart', '{head}add it to my basket',
      '{head}add to cart', '{head}buy this', "{head}i'll take the <product>", '{head}add <qty> of the <product> to my cart',
      '{head}put <qty> <products> in the basket', '{head}throw the <product> in my cart', '{head}add this item to my bag',
      '{head}i would like to purchase the <product>', '{head}get me <qty> <products>', '{head}add another <qty>', '{head}add another one',
      '{head}add the <product> to the basket{tail}', '{head}cart this', "{head}i'll buy <qty> <products>", '{head}add <color> <products> to my cart',
      '{head}put the <color> <product> in my cart', 'add <qty> <products>', '{head}drop the <product> in my cart', '{head}toss the <product> into my basket',
      '{head}pop the <product> in my bag', '{head}place the <product> in my cart', '{head}put the <product> into my cart',
      '{head}add <qty> to my cart', '{head}add the {unknown} to my cart', '{head}add <qty> {unknown} to cart', '{head}add the <brand> <product> to my cart',
      '{head}i want <qty> of these', '{head}add <qty>', '{head}drop <products> in my cart', '{head}add those <products> to my cart', '{head}add <qty> of those <products>',
      '{head}add the <ordinal> one to my cart', '{head}add the <ordinal> one', "{head}i'll take the <ordinal> one", '{head}put the <ordinal> one in my cart',
      '{head}add <qty> of the <ordinal> one', '{head}buy the <ordinal> one', '{head}add the <ordinal> <product> to my cart', '{head}i want the <ordinal> one',
      "{head}i'll take it", '{head}add that one', '{head}add that one to my cart', '{head}add <qty> of them', '{head}i want that one',
    ],
  },
  remove_from_cart: {
    templates: [
      '{head}remove the <product> from my cart', '{head}delete the <product> from the cart', '{head}take the <product> out of my basket',
      '{head}remove this from my cart', "{head}i don't want the <product> anymore", '{head}drop the <product> from my cart',
      '{head}get rid of the <product> in my cart', '{head}remove <qty> <products> from cart', '{head}take that out of my cart',
      '{head}cancel the <product> in my basket', '{head}remove the <color> <product> from my cart', '{head}delete <products> from basket',
      '{head}remove it', '{head}take it out of my bag', '{head}take the <product> out', '{head}i changed my mind about the <product>, take it out',
      '{head}pull the <product> out of my cart', '{head}i no longer want the <product>', '{head}remove the {unknown} from my cart',
      '{head}remove <products> from my cart', '{head}remove the <ordinal> one from my cart', '{head}remove the <ordinal> item',
      '{head}take the <ordinal> one out of my cart',
    ],
  },
  view_cart: {
    templates: [
      '{head}show my cart', '{head}what is in my cart?', '{head}open my basket', '{head}view cart', '{head}go to my cart',
      '{head}what did i add so far?', '{head}show me my shopping bag', '{head}check my cart', '{head}cart', '{head}how much is in my cart?',
      "{head}what's my cart total?", '{head}see my basket', '{head}take me to the cart', '{head}review my items', "{head}what's in my basket",
    ],
  },
  clear_cart: {
    templates: [
      '{head}empty my cart', '{head}clear the cart', '{head}remove everything from my basket', '{head}delete all items in my cart',
      '{head}start over with my cart', '{head}clear my basket{tail}', '{head}remove all items', '{head}reset my cart', '{head}empty the bag',
    ],
  },
  checkout: {
    templates: [
      '{head}checkout', '{head}i want to check out', '{head}proceed to checkout', '{head}let me pay', '{head}take me to checkout',
      '{head}complete my order', '{head}place my order', "{head}i'm ready to buy", '{head}finish my purchase', '{head}buy now',
      "{head}i'm done shopping", '{head}go to payment', '{head}confirm my order', '{head}finalize the order', '{head}ready to check out{tail}',
      '{head}ready to pay',
    ],
  },
  track_order: {
    templates: [
      '{head}where is my order?', '{head}track my order', '{head}track order <order>', '{head}status of order <order>', '{head}order status',
      '{head}where is my package?', '{head}has my order shipped?', '{head}check order <order>', '{head}when will my order arrive?',
      '{head}find my order <order>', '{head}what happened to order <order>?', '{head}i want to know where my parcel is', '{head}delivery status',
      '{head}look up order <order>', '{head}is order <order> on the way?', '{head}order number <order>', "{head}my delivery hasn't come",
      '{head}where is order <order>?', '{head}where is my parcel', '{head}track <order>',
    ],
  },
  view_orders: {
    templates: [
      '{head}show my orders', '{head}my order history', '{head}what did i order before?', '{head}past orders', '{head}view my purchases',
      '{head}list my orders', '{head}go to my orders', '{head}previous purchases', '{head}my account orders', '{head}see all my orders',
    ],
  },
  shipping_info: {
    templates: [
      '{head}how long does shipping take?', '{head}shipping costs', '{head}do you ship internationally?', '{head}delivery time',
      '{head}how much is delivery?', '{head}is shipping free?', '{head}when will i get my items?', '{head}shipping policy',
      '{head}do you deliver to my country?', '{head}how fast is delivery?', '{head}free shipping threshold', '{head}express delivery options',
      '{head}how long until it arrives?', '{head}do you ship to canada?',
    ],
  },
  returns_info: {
    templates: [
      '{head}what is your return policy?', '{head}how do i return an item?', '{head}can i get a refund?', '{head}i want to send something back',
      '{head}return policy', '{head}how do refunds work?', '{head}can i exchange my order?', '{head}my item is damaged, what now?',
      '{head}how many days to return?', '{head}money back guarantee', '{head}i need to return my purchase', '{head}exchange policy',
      '{head}can i get my money back?', '{head}can i send this back?',
    ],
  },
  payment_info: {
    templates: [
      '{head}how can i pay?', '{head}what payment methods do you accept?', '{head}do you take credit cards?', '{head}can i pay with paypal?',
      '{head}payment options', '{head}is it safe to pay here?', '{head}do you accept cash on delivery?', '{head}do i pay now?',
      '{head}is payment required?', '{head}how does payment work?',
    ],
  },
  contact_support: {
    templates: [
      '{head}i need to talk to a human', '{head}contact support', '{head}how can i reach customer service?', '{head}i have a complaint',
      '{head}customer support phone number', '{head}email address for help', '{head}talk to an agent', '{head}i need help with my order',
      '{head}speak to someone', '{head}where can i contact you?', '{head}support', '{head}opening hours',
    ],
  },
  go_home: {
    templates: [
      '{head}go home', '{head}take me to the home page', '{head}back to the homepage', '{head}main page', '{head}open the store front',
      '{head}start page', '{head}home', '{head}go back to the start', '{head}show me the front page',
    ],
  },
  go_login: {
    templates: [
      '{head}log me in', '{head}sign in', '{head}login', '{head}i want to log in to my account', '{head}take me to the login page',
      '{head}open sign in', '{head}let me sign into my account', '{head}my account', '{head}go to my profile',
    ],
  },
  go_register: {
    templates: [
      '{head}create an account', '{head}sign me up', '{head}register', '{head}i want to make a new account', '{head}open the registration page',
      '{head}join the store', '{head}new customer signup', '{head}how do i sign up?',
    ],
  },
  greeting: {
    templates: [
      'hi', 'hello', 'hey', 'hey there', 'good morning', 'good evening', 'good afternoon', 'hello there', 'yo', 'hiya', 'greetings',
      'hi there!', 'hello!', "what's up", 'howdy', 'hey bot',
    ],
  },
  thanks: {
    templates: [
      'thanks', 'thank you', 'thanks a lot', 'thank you so much', 'cheers', 'great, thanks', 'perfect thanks', 'awesome, thank you',
      'much appreciated', 'that was helpful', 'nice, thanks!', 'ok thanks', 'ty', 'thx', 'thanx', 'tnx', 'thank u', 'thx a lot',
    ],
  },
  goodbye: {
    templates: [
      'bye', 'goodbye', 'see you', 'see you later', 'that is all', "that's all for now", "i'm done", 'talk later', 'have a nice day',
      'bye bye', 'cya', 'nothing else, bye', 'good night',
    ],
  },
  /** A question about one product's facts, answered from its specs and details (see answers.ts). */
  product_question: {
    perTemplate: 3,
    templates: [
      '{head}does it have a warranty?', '{head}is there a warranty on the <product>?', '{head}does the <product> come with a guarantee?',
      '{head}how long is the warranty?', '{head}is the <product> covered by a warranty?', '{head}what if it breaks?', '{head}is it guaranteed?',
      '{head}is it waterproof?', '{head}is the <product> waterproof?', '{head}can i swim with it?', '{head}can i wear the <product> in the rain?',
      '{head}is it water resistant?', '{head}how long does the battery last?', '{head}what is the battery life of the <product>?',
      '{head}how long does the <product> take to charge?', '{head}does it need batteries?', '{head}what is it made of?',
      '{head}what material is the <product>?', '{head}is the <product> real leather?', '{head}what fabric is it?', '{head}is it made of plastic?',
      '{head}how big is it?', '{head}what are the dimensions of the <product>?', '{head}how tall is the <product>?', '{head}how heavy is the <product>?',
      '{head}how much does it weigh?', '{head}is it lightweight?', '{head}can i wash it?', '{head}is the <product> machine washable?',
      '{head}is it dishwasher safe?', '{head}how do i clean the <product>?', '{head}will it shrink?', "{head}what's in the box?",
      '{head}what comes with the <product>?', '{head}does it include a charger?', '{head}is a case included?', '{head}does it run small?',
      '{head}what sizes does the <product> come in?', '{head}is it true to size?', '{head}what size should i get?', '{head}how does the <product> fit?',
      '{head}does it work with iphone?', '{head}is the <product> compatible with mac?', '{head}can i connect it to my phone?',
      '{head}does it work on induction?', '{head}will my laptop fit in the <product>?', '{head}how much does the <product> hold?',
      '{head}what is the capacity?', '{head}how many people does the <product> sleep?', '{head}does the <product> have noise cancelling?',
      '{head}can it connect to two devices?', '{head}does it have bluetooth?', '{head}is the <product> good for winter?', '{head}is it suitable for kids?',
      '{head}does the <ordinal> one have a warranty?', '{head}is the <ordinal> one waterproof?', '{head}what is the <ordinal> one made of?',
      '{head}does the <brand> <product> have a warranty?', '{head}is the <color> <product> waterproof?', '{head}i have a question about the <product>',
      '{head}does the <product> have a warranty?', '{head}what warranty does the <product> have?', '{head}does the {unknown} have a warranty?',
      '{head}is the {unknown} waterproof?', '{head}can you put it in the dishwasher?', '{head}does it fold?', '{head}is assembly required?',
      '{head}is the <product> {feature}?', '{head}is it {feature}?', '{head}are the <products> {feature}?', '{head}are they {feature}?',
      '{head}does the <product> {does}?', '{head}does it {does}?', '{head}do the <products> {does}?', '{head}do they {does}?',
      '{head}can i take the <product> {activity}?', '{head}can i take it {activity}?', '{head}can i use it {activity}?',
      '{head}can i use the <product> at the <product>?', '{head}can i use them at the <products>?', '{head}is the <product> good for {use}?',
      '{head}does the <product> come with a <product>?', '{head}does it come with a <product>?', '{head}does the {unknown} come with a <product>?',
      '{head}is a <product> included with the <product>?', '{head}will my <product> fit in the <product>?', '{head}does the {unknown} {does}?',
    ],
  },
  /** Follow-ups that change the previous search. The router merges them with the chat's saved filters. */
  refine_search: {
    templates: [
      '{head}what about <color>?', '{head}what about in <color>?', '{head}how about <color>?', '{head}in <color>', '{head}<color> ones',
      '{head}the <color> ones', '{head}only <color> ones', '{head}do you have it in <color>?', '{head}any in <color>?', '{head}do they come in <color>?',
      '{head}what about <brand>?', '{head}only <brand>', '{head}just <brand> ones', '{head}from <brand>', '{head}any from <brand>?',
      '{head}what about <products>?', '{head}how about <products>?', '{head}and <products>?', '{head}what about <products> instead?',
      '{head}{pricecue} instead', '{head}what about {pricecue}?', '{head}only {pricecue}', '{head}make it {pricecue}', '{head}and {pricecue}',
      '{head}now {pricecue}', '{head}actually {pricecue}', '{head}something {pricecue}', '{head}can you go {pricecue}?', '{head}any {pricecue}?',
      '{head}only the ones {pricecue}', '{head}just the ones {pricecue}', '{head}ones {pricecue}',
      '{head}only {ratingcue}', '{head}just the ones {ratingcue}', '{head}{ratingcue}',
      '{head}<relative>', '{head}something <relative>', '{head}any <relative> ones?', '{head}show me <relative> ones', '{head}anything <relative>?',
      '{head}that is <relative>', "{head}that's <relative>", '{head}those are <relative>', '{head}do you have anything <relative>?',
      '{head}i want something <relative>', '{head}<relative> please', '{head}a bit <relative>', '{head}<relative> options',
      '{head}sort them by {sort}', '{head}sort those by {sort}', '{head}{sort} first', '{head}show the {sort} ones', '{head}which is {sort}?',
      '{head}only the ones on sale', '{head}which of them are on sale?', '{head}any of those on sale?', '{head}just the discounted ones',
      '{head}what else?', '{head}any others?', '{head}other options?', '{head}what else do you have?', '{head}more options',
    ],
  },
  reset: {
    templates: [
      'start over', 'forget that', 'never mind', 'nevermind', 'clear the filters', 'reset filters', 'remove all filters', 'new search',
      "let's start again", 'forget what i said', 'scratch that', 'something else entirely', 'start from scratch', 'reset the search',
      'clear my search', 'forget the filters',
    ],
  },
  help: {
    templates: [
      'help', 'what can you do?', 'how can you help me?', 'what are you?', 'who are you?', 'what can i ask you?', 'how does this work?',
      'show me what you can do', 'i need help', 'give me some examples', 'what commands do you understand?', 'are you a robot?',
      'are you human?', 'can you help me shop?', 'how do i use this chat?', 'options',
    ],
  },
};
