/**
 * Structured specs and long-form details per product (demo content). The assistant answers product questions
 * from these: a spec when one matches, otherwise a sentence from the details, otherwise store policy.
 * Some products deliberately have no warranty spec: the answer then comes from a details sentence or the policy.
 */
export const SPEC_KEYS = ['warranty', 'material', 'dimensions', 'weight', 'battery', 'water', 'care', 'inBox', 'sizes', 'compatibility', 'capacity'] as const;
export type SpecKey = (typeof SPEC_KEYS)[number];
export type Specs = Partial<Record<SpecKey, string>>;

export const SPEC_LABELS: Record<SpecKey, string> = {
  warranty: 'Warranty', material: 'Material', dimensions: 'Dimensions', weight: 'Weight', battery: 'Battery',
  water: 'Water resistance', care: 'Care', inBox: 'In the box', sizes: 'Sizes & fit', compatibility: 'Compatibility', capacity: 'Capacity',
};

/** Store-wide warranty by category, used when a product says nothing itself. */
export const WARRANTY_POLICY: Record<string, string> = {
  electronics: 'electronics carry a 1-year warranty against manufacturing defects',
  home: 'home goods carry a 1-year warranty against manufacturing defects',
  shoes: 'shoes are covered for 6 months against manufacturing defects',
  clothing: 'clothing is covered for 6 months against manufacturing defects',
  sports: 'sports gear is covered for 1 year against manufacturing defects',
  accessories: 'accessories are covered for 6 months against manufacturing defects',
};

export const PRODUCT_INFO: Record<string, { specs: Specs; details: string }> = {
  // shoes
  'AeroRun Road Running Shoes': {
    specs: { material: 'Engineered mesh upper, EVA foam midsole, rubber outsole', weight: '250 g (US 9)', sizes: 'US 6–13, true to size', care: 'Hand wash with mild soap, air dry' },
    details: 'The AeroRun is built for daily training runs of 5 to 20 km. A responsive foam midsole softens every landing without feeling mushy. The breathable mesh upper keeps feet cool on warm days. Reflective details on the heel make you visible on early morning runs. They are not waterproof, so expect wet feet in heavy rain.',
  },
  'TrailBlazer Hiking Boots': {
    specs: { warranty: '1 year against manufacturing defects', material: 'Full-grain leather, waterproof membrane, Vibram rubber sole', weight: '620 g per boot', water: 'Fully waterproof membrane', sizes: 'US 6–14, wide fit available', care: 'Brush off mud, treat leather with wax twice a season' },
    details: 'The TrailBlazer is made for multi-day hikes on rocky and muddy ground. A waterproof membrane keeps your feet dry while letting sweat escape. The padded ankle collar gives support on uneven trails. The lugged sole grips well on wet rock. Break them in on a few short walks before a long trip.',
  },
  'CloudStep Everyday Sneakers': {
    specs: { material: 'Synthetic leather upper, rubber cupsole', weight: '340 g', sizes: 'US 5–13, runs half a size large', care: 'Wipe clean with a damp cloth' },
    details: 'CloudStep sneakers are designed for all-day wear in the city. The cushioned insole is removable, so you can use your own orthotics. The minimalist white design goes with jeans, chinos or dresses. They run slightly large, so most people order half a size down.',
  },
  'Urban Canvas Low Tops': {
    specs: { material: 'Cotton canvas upper, vulcanized rubber sole', weight: '300 g', sizes: 'US 5–13, true to size', care: 'Machine washable on a cold gentle cycle' },
    details: 'A classic low-top silhouette with a flat, grippy sole that skaters love. The canvas upper softens quickly and needs no break-in. You can throw them in the washing machine on a cold cycle, then let them air dry.',
  },
  'Oxford Leather Dress Shoes': {
    specs: { warranty: '1 year against manufacturing defects', material: 'Calf leather upper, leather lining, Goodyear-welted leather sole', weight: '480 g per shoe', sizes: 'US 7–13, true to size', care: 'Polish regularly; use shoe trees' },
    details: 'These oxfords are hand-finished by craftsmen in Portugal. The Goodyear-welted construction means the soles can be replaced, so a pair can last for many years. The leather lining breathes and moulds to your foot over time. They suit business wear, weddings and formal events.',
  },
  'FlexFit Training Shoes': {
    specs: { material: 'Knit upper, dual-density foam, rubber outsole', weight: '290 g', sizes: 'US 6–13, true to size', care: 'Hand wash, air dry' },
    details: 'FlexFit shoes have a flat, stable base for lifting and a flexible forefoot for jumps and sprints. The reinforced sides stand up to rope climbs. They are good for gym classes and cross training but are not meant for long-distance running.',
  },
  'Sunset Slide Sandals': {
    specs: { material: 'Molded EVA foam', weight: '180 g', water: 'Fully waterproof, quick to dry', sizes: 'US 5–13, between sizes go up', care: 'Rinse with water' },
    details: 'One-piece foam slides that float and dry in minutes. The contoured footbed has a textured surface so they do not slip at the pool. They are made from recyclable foam.',
  },
  'Winter Snow Boots': {
    specs: { warranty: '1 year against manufacturing defects', material: 'Waterproof nylon, suede trim, 200 g insulation, rubber shell', weight: '720 g per boot', water: 'Waterproof up to the ankle shell', sizes: 'US 6–13, true to size', care: 'Wipe clean and dry at room temperature' },
    details: 'These boots stay warm down to -25°C thanks to synthetic insulation and a removable felt liner. The rubber shell is waterproof, and the deep lugs grip on packed snow. A drawstring collar keeps snow out.',
  },
  'Pace Pro Racing Flats': {
    specs: { material: 'Mono-mesh upper, carbon fibre plate, PEBA foam', weight: '190 g (US 9)', sizes: 'US 6–13, snug fit', care: 'Air dry away from heat' },
    details: 'The Pace Pro is our fastest shoe, made for race day from 5 km to the marathon. A full-length carbon plate and springy PEBA foam return energy on every stride. The foam is less durable than training shoes and lasts about 400 km. The fit is snug for a locked-in feel.',
  },
  // clothing
  'Essential Cotton T-Shirt': {
    specs: { material: '100% organic cotton, 180 gsm', sizes: 'XS–XXL, regular fit', care: 'Machine wash at 30°C, tumble dry low' },
    details: 'A soft everyday tee made from organic cotton. It is pre-shrunk, so it keeps its size after washing. The ribbed neckline keeps its shape.',
  },
  'Graphic Print Tee': {
    specs: { material: '100% cotton, 220 gsm', sizes: 'S–XXL, relaxed fit', care: 'Machine wash cold inside out, do not tumble dry' },
    details: 'A heavyweight tee with a screen-printed graphic. Wash it inside out to keep the print sharp. The relaxed fit is roomy, so size down for a closer fit.',
  },
  'Cozy Fleece Hoodie': {
    specs: { material: '80% cotton, 20% polyester brushed fleece', sizes: 'XS–XXL, regular fit', care: 'Machine wash at 30°C, tumble dry low' },
    details: 'A 400 gsm brushed fleece hoodie that is soft inside and keeps its shape. It has a lined hood with flat drawcords and a kangaroo pocket. It is warm enough to wear as a light jacket in autumn.',
  },
  'Slim Fit Dark Jeans': {
    specs: { material: '98% cotton, 2% elastane stretch denim', sizes: 'Waist 28–40, inseam 30/32/34', care: 'Machine wash cold inside out' },
    details: 'Slim through the thigh with a tapered leg. A little stretch gives you room to move. The dark indigo dye may transfer to light fabrics for the first few washes.',
  },
  'Relaxed Fit Chinos': {
    specs: { material: '97% cotton, 3% elastane twill', sizes: 'Waist 28–40, inseam 30/32/34', care: 'Machine wash at 30°C' },
    details: 'Relaxed chinos that work at the office and on weekends. The garment-dyed twill softens with every wash. They have side pockets, back welt pockets and a hidden coin pocket.',
  },
  'StormShield Rain Jacket': {
    specs: { warranty: '2 years against manufacturing defects', material: '2.5-layer recycled nylon shell', weight: '310 g', water: 'Waterproof to 10,000 mm with fully taped seams', sizes: 'XS–XXL, room for a layer underneath', care: 'Machine wash cold, re-apply DWR coating yearly' },
    details: 'StormShield keeps you dry in all-day rain thanks to fully taped seams and a waterproof membrane. It packs into its own pocket. Pit zips let heat out on hikes. The hood adjusts with one hand and fits over a cap.',
  },
  'Puffer Winter Jacket': {
    specs: { warranty: '2 years against manufacturing defects', material: 'Nylon shell, 700-fill responsibly sourced down', weight: '650 g', water: 'Water-repellent, not waterproof', sizes: 'XS–XXL, regular fit', care: 'Machine wash gently with down detergent, tumble dry with tennis balls' },
    details: 'A down puffer for temperatures well below freezing. The water-repellent shell handles light snow, but it is not made for heavy rain. It has a fleece-lined collar and two zip hand pockets.',
  },
  'Floral Summer Dress': {
    specs: { material: '100% viscose', sizes: 'XS–XL, true to size', care: 'Hand wash cold or dry clean' },
    details: 'A flowy midi dress with a floral print, puffed sleeves and a tie waist. It is fully lined, so it is not see-through. The viscose drapes beautifully and keeps you cool on hot days.',
  },
  'Little Black Dress': {
    specs: { material: '95% polyester, 5% elastane crepe', sizes: 'XS–XL, fitted', care: 'Dry clean recommended' },
    details: 'A fitted knee-length dress with a square neckline and an invisible back zip. The crepe fabric resists wrinkles, so it travels well. If you are between sizes, choose the larger one.',
  },
  'Merino Wool Sweater': {
    specs: { material: '100% extra-fine merino wool', sizes: 'S–XXL, regular fit', care: 'Hand wash cold or machine wash on wool cycle, dry flat' },
    details: 'Fine-gauge merino that is warm yet light enough to layer. Merino controls odour naturally and does not itch like regular wool. Dry it flat so it keeps its shape.',
  },
  'Performance Running Shorts': {
    specs: { material: '88% recycled polyester, 12% elastane', sizes: 'XS–XXL, 5" inseam', care: 'Machine wash cold, do not use fabric softener' },
    details: 'Lightweight shorts with a built-in liner and a zip pocket that fits a phone. The fabric dries quickly and wicks sweat. Reflective logos help you stay visible at dusk.',
  },
  'Linen Button-Up Shirt': {
    specs: { material: '100% European linen', sizes: 'S–XXL, regular fit', care: 'Machine wash at 30°C, iron while damp' },
    details: 'A breathable linen shirt for hot weather. Linen wrinkles easily, which is part of its relaxed look. It becomes softer after every wash.',
  },
  'Thermal Base Layer Top': {
    specs: { material: 'Polyester-merino blend, 200 gsm', sizes: 'XS–XXL, close fit', care: 'Machine wash cold' },
    details: 'A close-fitting base layer for skiing and winter training. The fabric moves sweat away from your skin and dries quickly. The flat seams will not rub under a backpack.',
  },
  // electronics
  'Studio Wireless Headphones': {
    specs: { battery: 'Up to 40 hours with noise cancelling on; 5 minutes of charging gives 3 hours of play', weight: '250 g', compatibility: 'Bluetooth 5.3 with any phone, tablet or laptop; 3.5 mm cable included', inBox: 'Headphones, carrying case, USB-C cable, 3.5 mm audio cable' },
    details: 'Studio headphones use adaptive noise cancelling that adjusts to your surroundings. The memory-foam ear cushions stay comfortable for long flights. They connect to two devices at once. Covered by a 2-year limited warranty from Sonic. They are not water resistant, so avoid using them in the rain or at the gym.',
  },
  'Pocket Earbuds': {
    specs: { battery: '6 hours per charge, 24 hours with the case', water: 'IPX4 sweat and splash resistant', compatibility: 'Bluetooth 5.2, works with iOS and Android', inBox: 'Earbuds, charging case, three sizes of ear tips, USB-C cable' },
    details: 'Compact earbuds with a pocket-sized charging case. They are sweat resistant, so they are fine for workouts. Touch controls let you skip tracks and take calls. They do not have active noise cancelling.',
  },
  'BoomBox Bluetooth Speaker': {
    specs: { warranty: '1 year', battery: 'Up to 20 hours of playback', water: 'IP67: waterproof and dustproof, it floats', weight: '540 g', compatibility: 'Bluetooth 5.0; pair two speakers for stereo' },
    details: 'A rugged speaker that survives a drop in the pool and still sounds great. Its passive radiators give deep bass for its size. A built-in strap clips onto a bag or bike.',
  },
  'UltraBook 14 Laptop': {
    specs: { warranty: '2 years, including accidental damage in the first year', battery: 'Up to 14 hours of video playback', weight: '1.2 kg', dimensions: '31.2 × 22.1 × 1.5 cm', inBox: 'Laptop, 65 W USB-C charger' },
    details: 'A 14-inch laptop with 16 GB of RAM, a 512 GB SSD and a sharp 2.8K display. It runs fanless for silent work. It has two USB-C ports, a headphone jack and a microSD reader. The aluminium chassis is light enough to carry every day.',
  },
  'GameStation 16 Gaming Laptop': {
    specs: { warranty: '1 year', battery: 'Around 5 hours of light use, 1.5 hours while gaming', weight: '2.4 kg', dimensions: '36 × 26.5 × 2.4 cm', inBox: 'Laptop, 240 W power adapter' },
    details: 'A 16-inch 240 Hz display and a dedicated graphics card run modern games at high settings. 32 GB of RAM and a 1 TB SSD leave plenty of room. The RAM and SSD are user-upgradeable. Fans get loud under full load.',
  },
  'Nova X Smartphone': {
    specs: { warranty: '1 year', battery: '5000 mAh, all-day use; 65 W fast charging', water: 'IP68: survives 30 minutes at 1.5 m', dimensions: '15.8 × 7.4 × 0.8 cm', weight: '195 g', inBox: 'Phone, USB-C cable, SIM tool (charger sold separately)' },
    details: 'Nova X has a 6.7-inch 120 Hz display and a triple camera with a 50 MP main sensor. It supports 5G and dual SIM. It gets five years of software updates. The charger is not included in the box.',
  },
  'FitTrack Smartwatch': {
    specs: { battery: 'Up to 7 days, 20 hours with GPS on', water: '5 ATM: safe for swimming', compatibility: 'iOS 15+ and Android 9+', inBox: 'Watch, magnetic charging cable' },
    details: 'FitTrack tracks heart rate, sleep, blood oxygen and over 100 sports. Built-in GPS records runs without your phone. You can swim with it in a pool or the sea. It shows phone notifications but cannot answer calls.',
  },
  'Tab S Tablet 10"': {
    specs: { warranty: '1 year', battery: 'Up to 12 hours of video', weight: '480 g', dimensions: '24.8 × 16.2 × 0.7 cm', inBox: 'Tablet, stylus, USB-C cable' },
    details: 'A 10-inch tablet for reading, streaming and sketching. The stylus is included and attaches magnetically to the side. Storage can be expanded with a microSD card.',
  },
  'PowerBank 20000mAh': {
    specs: { capacity: '20,000 mAh, charges a phone about 4 times', compatibility: 'USB-C PD 20 W and USB-A; works with phones, tablets and the Nintendo Switch', weight: '350 g', inBox: 'Power bank, USB-C cable' },
    details: 'Charges two devices at once through USB-C and USB-A. It is allowed in airplane cabin baggage. It cannot charge most laptops, because its output is 20 W.',
  },
  'MechKey Mechanical Keyboard': {
    specs: { warranty: '2 years', compatibility: 'Windows, macOS and Linux; wired USB-C or Bluetooth', dimensions: '32 × 12 cm, 75% layout', battery: 'Up to 80 hours with backlight off' },
    details: 'Hot-swappable switches let you change the feel without soldering. It ships with tactile brown switches. Per-key RGB lighting can be set without any software. Keycaps are durable PBT plastic.',
  },
  'PrecisionMouse Wireless Mouse': {
    specs: { battery: 'One AA battery, lasts up to 18 months', compatibility: 'USB receiver or Bluetooth; Windows, macOS, ChromeOS', weight: '95 g' },
    details: 'An ergonomic right-handed shape supports your wrist during long workdays. Silent clicks are about 90% quieter than standard mice. It pairs with up to three devices and switches with one button.',
  },
  'ActionCam 4K': {
    specs: { warranty: '1 year', battery: 'About 90 minutes of 4K recording; swappable battery', water: 'Waterproof to 10 m without a case, 40 m with the dive case', inBox: 'Camera, battery, dive case, helmet mount, USB-C cable' },
    details: 'Records 4K at 60 fps with electronic stabilisation that keeps footage smooth. The front screen helps you frame selfies. Voice commands start recording hands-free.',
  },
  'SmartHome Hub Speaker': {
    specs: { compatibility: 'Works with Zigbee, Matter and Wi-Fi devices; voice assistant built in', dimensions: '10 cm diameter, 14 cm tall', inBox: 'Speaker, power adapter' },
    details: 'Control lights, plugs and thermostats by voice. It has a physical microphone mute switch for privacy. It needs to stay plugged in, as it has no battery.',
  },
  // home
  'Ceramic Coffee Mug Set': {
    specs: { material: 'Stoneware ceramic', capacity: '350 ml per mug, set of 4', care: 'Dishwasher and microwave safe' },
    details: 'A set of four matte stoneware mugs with a glazed interior. They are dishwasher and microwave safe. The thick walls keep coffee warm a little longer.',
  },
  'Pour-Over Coffee Maker': {
    specs: { material: 'Borosilicate glass, stainless steel filter', capacity: '600 ml, up to 4 cups', care: 'Dishwasher safe; rinse the filter after each use' },
    details: 'The reusable stainless steel filter means no paper filters are needed. The heat-resistant glass can go on a gas or electric stove to keep coffee warm. A wooden collar protects your hand.',
  },
  'Cozy Knit Throw Blanket': {
    specs: { material: '100% acrylic chunky knit', dimensions: '130 × 170 cm', care: 'Hand wash cold, dry flat' },
    details: 'A chunky knit throw for the sofa or the end of the bed. It is soft, does not shed and is hypoallergenic. Do not put it in a tumble dryer.',
  },
  'Arc Floor Lamp': {
    specs: { warranty: '2 years', dimensions: '190 cm tall, 140 cm reach', material: 'Steel arm, marble base', compatibility: 'E27 bulb (LED bulb included)' },
    details: 'A sweeping arc lamp that lights a reading chair or dining table. A foot dimmer adjusts the brightness. The heavy marble base keeps it stable. Some assembly is required and takes about 15 minutes.',
  },
  'Desk Lamp with Wireless Charger': {
    specs: { compatibility: 'Qi wireless charging for iPhone 8 and newer and most Android phones', dimensions: '42 cm tall', inBox: 'Lamp, power adapter' },
    details: 'An LED desk lamp with three colour temperatures and five brightness levels. The base charges your phone wirelessly at up to 10 W. The LEDs are rated for 25,000 hours, and the lamp head tilts and rotates.',
  },
  'Egyptian Cotton Bed Sheets': {
    specs: { material: '100% Egyptian cotton sateen, 400 thread count', sizes: 'Queen and King; fitted sheet fits mattresses up to 40 cm deep', care: 'Machine wash at 40°C, tumble dry low' },
    details: 'The set includes a fitted sheet, a flat sheet and two pillowcases. The sateen weave feels smooth and has a soft sheen. They get softer with every wash.',
  },
  'Nonstick Cookware Set': {
    specs: { warranty: '5 years on the nonstick coating', material: 'Hard-anodised aluminium, PFOA-free ceramic coating', compatibility: 'Gas, electric and induction hobs; oven safe to 200°C', care: 'Hand wash recommended', inBox: '2 frying pans, 3 saucepans with lids, 1 sauté pan with lid' },
    details: 'A 10-piece set that covers everyday cooking. The ceramic nonstick coating is free from PFOA. Glass lids let you watch your food. Use wooden or silicone utensils to protect the coating.',
  },
  'Scented Soy Candle': {
    specs: { material: '100% soy wax, cotton wick', capacity: '220 g, about 45 hours of burn time' },
    details: 'A hand-poured candle with notes of vanilla, cedar and amber. Soy wax burns cleaner than paraffin. Trim the wick to 5 mm before each use.',
  },
  'Robot Vacuum Cleaner': {
    specs: { warranty: '1 year; 2 years on the battery', battery: 'Up to 150 minutes per charge', capacity: '2.5 L self-emptying base, empties for up to 60 days', compatibility: 'App for iOS and Android, works with voice assistants', inBox: 'Robot, self-emptying base, 2 dust bags, side brush' },
    details: 'Laser navigation maps every room, so you can set no-go zones in the app. It cleans carpets and hard floors and climbs thresholds up to 2 cm. The base empties the robot automatically after each run.',
  },
  'Indoor Plant Pot Trio': {
    specs: { material: 'Glazed ceramic with bamboo saucers', dimensions: 'Diameters 10, 13 and 16 cm' },
    details: 'Three planters in graduated sizes with drainage holes and bamboo saucers. They are made for indoor use. Plants are not included.',
  },
  'Memory Foam Pillow': {
    specs: { material: 'Memory foam core, bamboo viscose cover', dimensions: '60 × 40 × 12 cm', care: 'Cover is machine washable; spot clean the foam' },
    details: 'A contoured pillow that supports your neck for back and side sleepers. The removable cover stays cool. The foam may have a mild smell for the first 48 hours.',
  },
  // sports
  'Non-Slip Yoga Mat': {
    specs: { material: 'TPE foam, latex-free', dimensions: '183 × 61 cm, 6 mm thick', weight: '900 g', care: 'Wipe with a damp cloth and mild soap' },
    details: 'An extra-thick mat that cushions your knees and joints. The textured surface grips on both sides, even in hot yoga. It is latex-free and comes with a carrying strap.',
  },
  'Adjustable Dumbbell Set': {
    specs: { warranty: '2 years', weight: 'Adjusts from 2 to 24 kg per dumbbell', dimensions: '40 × 20 × 23 cm each', inBox: 'Two dumbbells with storage trays' },
    details: 'Turn the dial to change the weight in seconds. One pair replaces fifteen sets of dumbbells. They are for indoor use and should not be dropped.',
  },
  'Insulated Steel Water Bottle': {
    specs: { material: 'Double-wall 18/8 stainless steel, BPA-free lid', capacity: '750 ml', care: 'Hand wash; the lid is dishwasher safe' },
    details: 'Vacuum insulation keeps drinks cold for 24 hours or hot for 12. The leak-proof lid fits in a bag. It is not dishwasher safe, because heat damages the insulation.',
  },
  'Resistance Bands Set': {
    specs: { material: 'Natural latex', inBox: 'Five bands from 5 to 25 kg, door anchor, handles, ankle straps, carry bag' },
    details: 'Five colour-coded resistance levels that can be stacked for up to 75 kg. They are good for travel workouts and physio. Not suitable for people with a latex allergy.',
  },
  'Road Bike Helmet': {
    specs: { material: 'In-mould EPS foam, polycarbonate shell', weight: '260 g', sizes: 'S (51–55 cm), M (55–59 cm), L (59–63 cm)' },
    details: 'A light, ventilated helmet with MIPS protection. It meets EN 1078 and CPSC safety standards. Replace it after any crash, even if no damage is visible.',
  },
  'Carbon Road Bike': {
    specs: { warranty: 'Lifetime on the frame, 2 years on components', material: 'Carbon fibre frame and fork', weight: '8.1 kg', sizes: 'Frame sizes 50, 54, 56 and 58 cm' },
    details: 'A race-ready road bike with a 2 × 11 groupset and hydraulic disc brakes. It arrives 90% assembled, and a free tune-up is included in the first month. Pedals are not included.',
  },
  'Pro Soccer Ball': {
    specs: { material: 'Thermally bonded PU panels', sizes: 'Size 5 (official match size)' },
    details: 'A match-quality ball with a consistent flight and touch. It is approved for official matches on grass and artificial turf. Inflate it to 0.8–1.0 bar.',
  },
  'Basketball Indoor/Outdoor': {
    specs: { material: 'Composite leather', sizes: 'Size 7 (official men\'s size)' },
    details: 'A durable composite ball for gym floors and outdoor courts. Deep channels make it easy to grip. It is shipped deflated, so you will need a pump.',
  },
  'Camping Tent 4-Person': {
    specs: { capacity: 'Sleeps 4', water: 'Waterproof to 3000 mm, taped seams', weight: '5.2 kg', dimensions: '240 × 220 × 150 cm when pitched', inBox: 'Tent, rainfly, poles, pegs, carry bag' },
    details: 'Colour-coded poles let two people pitch it in about 10 minutes. Two doors and a vestibule leave room for gear. It is built for three-season camping, not winter storms.',
  },
  'Foam Roller': {
    specs: { material: 'High-density EVA foam', dimensions: '33 × 14 cm' },
    details: 'A firm roller for releasing tight muscles after training. It holds its shape and will not flatten over time.',
  },
  'Swim Goggles Anti-Fog': {
    specs: { material: 'Silicone gasket and strap, polycarbonate lenses', water: 'Made for swimming' },
    details: 'Anti-fog lenses with UV protection for outdoor pools and open water. The split strap and adjustable nose bridge fit most adult faces.',
  },
  // accessories
  'Leather Bifold Wallet': {
    specs: { material: 'Full-grain leather', dimensions: '11 × 9 cm', capacity: '6 cards and notes' },
    details: 'A slim bifold with six card slots and a full-length note compartment. RFID-blocking lining protects contactless cards. Full-grain leather develops a patina over time.',
  },
  'Aviator Sunglasses': {
    specs: { warranty: '1 year', material: 'Metal frame, polarized lenses', inBox: 'Sunglasses, hard case, cleaning cloth' },
    details: 'Classic aviators with polarized lenses that cut glare from water and roads. UV400 lenses block 100% of UVA and UVB rays. Adjustable nose pads give a comfortable fit.',
  },
  'Commuter Backpack 25L': {
    specs: { capacity: '25 L', compatibility: 'Padded sleeve fits laptops up to 16 inches', water: 'Water-resistant fabric, not fully waterproof', material: 'Recycled polyester' },
    details: 'A clean-lined backpack for the daily commute. A padded sleeve protects a laptop of up to 16 inches. A luggage strap slides over suitcase handles. The water-resistant fabric handles light rain.',
  },
  'Weekender Duffel Bag': {
    specs: { capacity: '45 L, meets most carry-on limits', material: 'Waxed canvas with leather handles', dimensions: '55 × 30 × 28 cm' },
    details: 'A roomy duffel with a separate shoe compartment. It fits in most airline overhead bins. The waxed canvas resists light rain.',
  },
  'Classic Leather Belt': {
    specs: { material: 'Full-grain leather, brushed steel buckle', sizes: 'Waist 76–106 cm, order your trouser size' },
    details: 'A 3.5 cm wide belt that suits both jeans and suits. The full-grain leather will not crack or peel.',
  },
  'Wool Beanie': {
    specs: { material: '100% merino wool', sizes: 'One size', care: 'Hand wash cold, dry flat' },
    details: 'A soft rib-knit beanie that is warm without itching. It can be worn slouchy or cuffed.',
  },
  'Silk Scarf': {
    specs: { material: '100% mulberry silk', dimensions: '90 × 90 cm', care: 'Dry clean only' },
    details: 'A hand-printed square scarf with hand-rolled edges. It comes in a gift box.',
  },
  'Minimalist Analog Watch': {
    specs: { warranty: '2 years', material: 'Stainless steel case, sapphire crystal, leather strap', water: '5 ATM: splash and swim safe, not for diving', dimensions: '38 mm case', battery: 'Japanese quartz movement, battery lasts about 3 years' },
    details: 'A slim 38 mm watch with a scratch-resistant sapphire crystal. The leather strap has quick-release pins, so you can change it without tools.',
  },
  'Baseball Cap': {
    specs: { material: '100% cotton twill', sizes: 'One size, adjustable strap', care: 'Hand wash' },
    details: 'A six-panel cap with a curved brim and an adjustable back strap. The cotton softens and fades nicely with wear.',
  },
};
