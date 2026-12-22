import { db, tx } from './db.js';
import { PRODUCT_INFO } from './productInfo.js';

// name, category, brand, color, price, compare_at (sale), rating, tags, emoji, description
type P = [string, string, string, string, number, number | null, number, string, string, string];

export const CATEGORIES = ['shoes', 'clothing', 'electronics', 'home', 'sports', 'accessories'] as const;

const products: P[] = [
  // shoes
  ['AeroRun Road Running Shoes', 'shoes', 'Stride', 'red', 89, 119, 4.6, 'running,jogging,marathon,lightweight', '👟', 'Lightweight cushioned running shoes with breathable mesh for daily road miles.'],
  ['TrailBlazer Hiking Boots', 'shoes', 'Summit', 'brown', 139, null, 4.7, 'hiking,outdoor,waterproof,trail', '🥾', 'Waterproof leather hiking boots with grippy soles for rough trails.'],
  ['CloudStep Everyday Sneakers', 'shoes', 'Stride', 'white', 64, null, 4.3, 'casual,sneakers,comfortable,everyday', '👟', 'Clean white sneakers that go with everything.'],
  ['Urban Canvas Low Tops', 'shoes', 'Nomad', 'black', 49, null, 4.1, 'canvas,casual,skate,street', '👟', 'Classic canvas low tops for relaxed street style.'],
  ['Oxford Leather Dress Shoes', 'shoes', 'Heritage', 'brown', 159, 189, 4.5, 'formal,office,leather,wedding', '👞', 'Hand-finished leather oxfords for the office or a wedding.'],
  ['FlexFit Training Shoes', 'shoes', 'Stride', 'blue', 95, null, 4.4, 'gym,training,crossfit,workout', '👟', 'Stable, flexible shoes built for gym sessions and cross training.'],
  ['Sunset Slide Sandals', 'shoes', 'Nomad', 'orange', 29, null, 4.0, 'sandals,beach,summer,slides', '🩴', 'Soft foam slides for the beach, pool or home.'],
  ['Winter Snow Boots', 'shoes', 'Summit', 'black', 119, 149, 4.6, 'winter,snow,warm,insulated', '🥾', 'Insulated snow boots rated to -25°C.'],
  ['Pace Pro Racing Flats', 'shoes', 'Stride', 'green', 129, null, 4.8, 'running,racing,fast,carbon', '👟', 'Carbon-plated racing flats for race day.'],
  // clothing
  ['Essential Cotton T-Shirt', 'clothing', 'Basic Co', 'white', 19, null, 4.2, 'tshirt,cotton,basic,casual', '👕', 'Soft 100% cotton crew-neck tee.'],
  ['Graphic Print Tee', 'clothing', 'Nomad', 'black', 25, null, 4.0, 'tshirt,graphic,streetwear', '👕', 'Bold graphic tee in heavyweight cotton.'],
  ['Cozy Fleece Hoodie', 'clothing', 'Basic Co', 'gray', 54, 69, 4.7, 'hoodie,fleece,warm,casual', '🧥', 'Heavyweight fleece hoodie with kangaroo pocket.'],
  ['Slim Fit Dark Jeans', 'clothing', 'Denimworks', 'blue', 69, null, 4.4, 'jeans,denim,slim,casual', '👖', 'Stretch denim jeans with a modern slim cut.'],
  ['Relaxed Fit Chinos', 'clothing', 'Heritage', 'beige', 59, null, 4.2, 'chinos,pants,office,casual', '👖', 'Versatile cotton chinos for work or weekends.'],
  ['StormShield Rain Jacket', 'clothing', 'Summit', 'yellow', 99, 129, 4.5, 'jacket,rain,waterproof,outdoor', '🧥', 'Packable waterproof shell with taped seams.'],
  ['Puffer Winter Jacket', 'clothing', 'Summit', 'black', 189, 229, 4.7, 'jacket,winter,warm,down', '🧥', 'Down-filled puffer jacket for serious cold.'],
  ['Floral Summer Dress', 'clothing', 'Bloom', 'pink', 79, null, 4.5, 'dress,summer,floral,women', '👗', 'Light flowy midi dress with a floral print.'],
  ['Little Black Dress', 'clothing', 'Bloom', 'black', 99, null, 4.6, 'dress,evening,formal,women', '👗', 'A timeless evening dress with a flattering cut.'],
  ['Merino Wool Sweater', 'clothing', 'Heritage', 'green', 89, null, 4.6, 'sweater,wool,warm,knit', '🧶', 'Fine merino knit that stays warm without bulk.'],
  ['Performance Running Shorts', 'clothing', 'Stride', 'blue', 34, null, 4.3, 'shorts,running,gym,lightweight', '🩳', 'Quick-dry shorts with a zip pocket.'],
  ['Linen Button-Up Shirt', 'clothing', 'Heritage', 'white', 64, 79, 4.3, 'shirt,linen,summer,office', '👔', 'Breathable linen shirt for hot days.'],
  ['Thermal Base Layer Top', 'clothing', 'Summit', 'red', 44, null, 4.4, 'thermal,base layer,winter,skiing', '🧥', 'Moisture-wicking base layer for cold-weather training.'],
  // electronics
  ['Studio Wireless Headphones', 'electronics', 'Sonic', 'black', 199, 249, 4.7, 'headphones,wireless,noise cancelling,music', '🎧', 'Over-ear wireless headphones with active noise cancelling and 40-hour battery.'],
  ['Pocket Earbuds', 'electronics', 'Sonic', 'white', 59, null, 4.2, 'earbuds,wireless,bluetooth,music', '🎧', 'Compact true-wireless earbuds with a charging case.'],
  ['BoomBox Bluetooth Speaker', 'electronics', 'Sonic', 'blue', 79, null, 4.5, 'speaker,bluetooth,portable,waterproof', '🔊', 'Waterproof portable speaker with big bass.'],
  ['UltraBook 14 Laptop', 'electronics', 'Nimbus', 'silver', 999, 1199, 4.6, 'laptop,computer,work,ultrabook', '💻', '14-inch lightweight laptop with 16GB RAM and all-day battery.'],
  ['GameStation 16 Gaming Laptop', 'electronics', 'Nimbus', 'black', 1499, null, 4.5, 'laptop,gaming,computer,gpu', '💻', 'High refresh rate gaming laptop with a dedicated GPU.'],
  ['Nova X Smartphone', 'electronics', 'Nimbus', 'blue', 699, 799, 4.5, 'phone,smartphone,camera,5g', '📱', 'Flagship phone with a stunning display and pro camera.'],
  ['FitTrack Smartwatch', 'electronics', 'Pulse', 'black', 149, 199, 4.3, 'smartwatch,fitness,tracker,gps', '⌚', 'Heart rate, GPS and sleep tracking in a slim watch.'],
  ['Tab S Tablet 10"', 'electronics', 'Nimbus', 'gray', 329, null, 4.4, 'tablet,screen,reading,drawing', '📱', '10-inch tablet with stylus support.'],
  ['PowerBank 20000mAh', 'electronics', 'Volt', 'black', 39, null, 4.4, 'powerbank,charger,travel,usb-c', '🔋', 'High-capacity fast-charging power bank.'],
  ['MechKey Mechanical Keyboard', 'electronics', 'Volt', 'white', 109, null, 4.6, 'keyboard,mechanical,typing,gaming', '⌨️', 'Hot-swappable mechanical keyboard with RGB lighting.'],
  ['PrecisionMouse Wireless Mouse', 'electronics', 'Volt', 'black', 45, null, 4.3, 'mouse,wireless,office,ergonomic', '🖱️', 'Ergonomic wireless mouse with silent clicks.'],
  ['ActionCam 4K', 'electronics', 'Pulse', 'orange', 249, 299, 4.4, 'camera,action,4k,waterproof', '📷', 'Rugged 4K action camera for adventures.'],
  ['SmartHome Hub Speaker', 'electronics', 'Nimbus', 'gray', 99, null, 4.1, 'smart home,speaker,voice,assistant', '🔊', 'Voice-controlled speaker that runs your smart home.'],
  // home
  ['Ceramic Coffee Mug Set', 'home', 'Hearth', 'white', 29, null, 4.5, 'mug,coffee,kitchen,ceramic', '☕', 'Set of four minimalist ceramic mugs.'],
  ['Pour-Over Coffee Maker', 'home', 'Hearth', 'black', 45, null, 4.4, 'coffee,kitchen,brew,glass', '☕', 'Glass pour-over brewer for a clean cup.'],
  ['Cozy Knit Throw Blanket', 'home', 'Hearth', 'gray', 49, 59, 4.7, 'blanket,cozy,living room,knit', '🛋️', 'Chunky knit blanket for the sofa.'],
  ['Arc Floor Lamp', 'home', 'Lumen', 'black', 119, null, 4.3, 'lamp,lighting,living room,modern', '💡', 'Modern arc lamp with dimmable warm light.'],
  ['Desk Lamp with Wireless Charger', 'home', 'Lumen', 'white', 59, null, 4.4, 'lamp,desk,office,wireless charging', '💡', 'LED desk lamp that charges your phone.'],
  ['Egyptian Cotton Bed Sheets', 'home', 'Hearth', 'blue', 89, 109, 4.6, 'bedding,sheets,bedroom,cotton', '🛏️', 'Breathable 400-thread-count sheet set.'],
  ['Nonstick Cookware Set', 'home', 'Hearth', 'black', 129, 159, 4.5, 'cookware,kitchen,pots,pans', '🍳', '10-piece nonstick pots and pans set.'],
  ['Scented Soy Candle', 'home', 'Lumen', 'beige', 22, null, 4.6, 'candle,scented,relax,gift', '🕯️', 'Hand-poured soy candle with a vanilla and cedar scent.'],
  ['Robot Vacuum Cleaner', 'home', 'Nimbus', 'white', 249, 329, 4.3, 'vacuum,cleaning,robot,smart home', '🧹', 'Self-emptying robot vacuum with room mapping.'],
  ['Indoor Plant Pot Trio', 'home', 'Bloom', 'green', 35, null, 4.2, 'plants,decor,pots,garden', '🪴', 'Three ceramic planters in graduated sizes.'],
  ['Memory Foam Pillow', 'home', 'Hearth', 'white', 39, null, 4.4, 'pillow,sleep,bedroom,memory foam', '🛏️', 'Contoured memory foam pillow for better sleep.'],
  // sports
  ['Non-Slip Yoga Mat', 'sports', 'Zen', 'purple', 35, null, 4.6, 'yoga,mat,fitness,pilates', '🧘', 'Extra-thick non-slip mat for yoga and pilates.'],
  ['Adjustable Dumbbell Set', 'sports', 'IronCore', 'black', 189, 229, 4.7, 'dumbbell,weights,strength,home gym', '🏋️', 'Adjustable dumbbells from 2 to 24 kg.'],
  ['Insulated Steel Water Bottle', 'sports', 'Summit', 'blue', 27, null, 4.7, 'bottle,water,hiking,gym', '🍶', 'Keeps drinks cold for 24 hours or hot for 12.'],
  ['Resistance Bands Set', 'sports', 'IronCore', 'orange', 24, null, 4.3, 'bands,resistance,fitness,stretching', '💪', 'Five resistance levels with a carry bag.'],
  ['Road Bike Helmet', 'sports', 'Velo', 'white', 69, null, 4.4, 'helmet,cycling,bike,safety', '🚴', 'Lightweight ventilated cycling helmet.'],
  ['Carbon Road Bike', 'sports', 'Velo', 'red', 1899, 2199, 4.8, 'bike,cycling,road,carbon', '🚲', 'Race-ready carbon road bike with 22 speeds.'],
  ['Pro Soccer Ball', 'sports', 'Goal', 'white', 29, null, 4.5, 'soccer,football,ball,team', '⚽', 'Match-quality size 5 soccer ball.'],
  ['Basketball Indoor/Outdoor', 'sports', 'Goal', 'orange', 32, null, 4.4, 'basketball,ball,court,team', '🏀', 'Durable composite basketball.'],
  ['Camping Tent 4-Person', 'sports', 'Summit', 'green', 179, 219, 4.5, 'camping,tent,outdoor,family', '⛺', 'Easy-pitch waterproof family tent.'],
  ['Foam Roller', 'sports', 'Zen', 'gray', 21, null, 4.4, 'recovery,massage,fitness,stretching', '💪', 'Firm foam roller for muscle recovery.'],
  ['Swim Goggles Anti-Fog', 'sports', 'Aqua', 'blue', 16, null, 4.2, 'swimming,goggles,pool', '🏊', 'Anti-fog UV-protective swim goggles.'],
  // accessories
  ['Leather Bifold Wallet', 'accessories', 'Heritage', 'brown', 39, null, 4.5, 'wallet,leather,gift,rfid', '👛', 'Slim RFID-blocking leather wallet.'],
  ['Aviator Sunglasses', 'accessories', 'Solis', 'black', 69, 89, 4.3, 'sunglasses,summer,uv,aviator', '🕶️', 'Polarized aviators with UV400 lenses.'],
  ['Commuter Backpack 25L', 'accessories', 'Nomad', 'gray', 79, null, 4.6, 'backpack,laptop,commute,travel', '🎒', 'Water-resistant backpack with a padded laptop sleeve.'],
  ['Weekender Duffel Bag', 'accessories', 'Nomad', 'green', 89, null, 4.4, 'bag,travel,duffel,gym', '🧳', 'Roomy duffel for weekend trips.'],
  ['Classic Leather Belt', 'accessories', 'Heritage', 'black', 35, null, 4.2, 'belt,leather,formal', '🪢', 'Full-grain leather belt with a brushed buckle.'],
  ['Wool Beanie', 'accessories', 'Summit', 'red', 22, null, 4.5, 'beanie,hat,winter,wool', '🧢', 'Warm merino beanie.'],
  ['Silk Scarf', 'accessories', 'Bloom', 'pink', 45, null, 4.2, 'scarf,silk,gift,women', '🧣', 'Hand-printed silk scarf.'],
  ['Minimalist Analog Watch', 'accessories', 'Heritage', 'silver', 129, 159, 4.4, 'watch,analog,gift,formal', '⌚', 'Slim stainless steel watch with a sapphire crystal.'],
  ['Baseball Cap', 'accessories', 'Nomad', 'blue', 19, null, 4.1, 'cap,hat,casual,summer', '🧢', 'Adjustable cotton baseball cap.'],
];

/** Writes specs and details onto the products by name; runs on every start so content edits reach existing databases. */
export function syncProductInfo() {
  const upd = db.prepare('UPDATE products SET specs = ?, details = ? WHERE name = ?');
  tx(() => {
    for (const [name, info] of Object.entries(PRODUCT_INFO)) upd.run(JSON.stringify(info.specs), info.details, name);
  });
}

export function seedIfEmpty() {
  const n = (db.prepare('SELECT COUNT(*) c FROM products').get() as { c: number }).c;
  if (n > 0) return syncProductInfo();
  const ins = db.prepare(
    `INSERT INTO products (name, description, category, brand, color, price, compare_at_price, rating, stock, tags, emoji, created_at)
     VALUES (?,?,?,?,?,?,?,?,?,?,?, datetime('now', ?))`,
  );
  tx(() => {
    products.forEach((p, i) => {
      const [name, category, brand, color, price, cmp, rating, tags, emoji, desc] = p;
      // spread created_at over the last 60 days so "new arrivals" is meaningful
      ins.run(name, desc, category, brand, color, price, cmp, rating, 10 + ((i * 7) % 40), tags, emoji, `-${(i * 11) % 60} days`);
    });
  });
  console.log(`Seeded ${products.length} products`);
  syncProductInfo();
}
