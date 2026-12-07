import { productImages } from './product-images.js';

const originalProducts = [
  { id: 1, name: 'Wireless over-ear headphones', category: 'Electronics', price: 2499, old: 3999, image: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=600&q=80', tag: 'BESTSELLER' },
  { id: 2, name: 'Everyday sneakers', category: 'Fashion', price: 1899, old: 2999, image: 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=600&q=80', tag: 'TRENDING' },
  { id: 3, name: 'Modern wireless speaker', category: 'Electronics', price: 1699, old: 2499, image: 'https://images.unsplash.com/photo-1608043152269-423dbba4e7e1?auto=format&fit=crop&w=600&q=80', tag: 'GREAT VALUE' },
  { id: 4, name: 'Classic everyday watch', category: 'Fashion', price: 2199, old: 3499, image: 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=600&q=80', tag: 'POPULAR' },
  { id: 5, name: 'Minimal table lamp', category: 'Home', price: 1299, old: 1999, image: 'https://images.unsplash.com/photo-1507473885765-e6ed057f782c?auto=format&fit=crop&w=600&q=80', tag: 'FOR YOUR HOME' },
  { id: 6, name: 'Daily skincare essentials', category: 'Beauty', price: 899, old: 1299, image: 'https://images.unsplash.com/photo-1556229010-6c3f2c9ca5f8?auto=format&fit=crop&w=600&q=80', tag: 'SELF CARE' },
  { id: 7, name: 'Instant camera', category: 'Electronics', price: 3999, old: 5499, image: 'https://images.unsplash.com/photo-1526170375885-4d8ecf77b99f?auto=format&fit=crop&w=600&q=80', tag: 'DISCOVER' },
  { id: 8, name: 'Everyday backpack', category: 'Fashion', price: 1499, old: 2299, image: 'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?auto=format&fit=crop&w=600&q=80', tag: 'ESSENTIAL' },
];

// Shared sample catalogue. Keep existing item IDs and list order stable for saved carts.
const additions = {
  Fashion: [['Cotton crew-neck T-shirt',599],['Slim-fit denim jeans',1399],['Relaxed linen shirt',1199],['Classic cotton polo',899],['Everyday canvas tote',699],['Lightweight zip jacket',1799],['Printed summer dress',1499],['Casual leather belt',799],['Comfort-fit joggers',1099]],
  Mobiles: [['Aurora 5G smartphone 128 GB',14999],['Nova 5G smartphone 256 GB',19999],['Spark smartphone 64 GB',8999],['Metro smartphone 128 GB',11999],['Pixelview 5G smartphone 128 GB',16999],['Orbit smartphone 256 GB',22999],['Vista smartphone 64 GB',9999],['Pulse 5G smartphone 128 GB',13999],['Edge smartphone 256 GB',24999],['Wave smartphone 128 GB',12999],['Lumen 5G smartphone 256 GB',21999],['Lite smartphone 64 GB',7999]],
  Electronics: [['Compact Bluetooth earbuds',1299],['Wireless computer mouse',699],['Mechanical keyboard',2499],['Full HD computer monitor',8999],['Portable power bank',1499],['USB-C charging hub',1199],['Smart fitness band',1999],['Portable external drive',4499],['Wireless charging pad',999]],
  Beauty: [['Gentle face cleanser',399],['Daily moisturizing cream',499],['Vitamin C face serum',699],['Hydrating lip balm',199],['Mineral sunscreen lotion',599],['Nourishing hair oil',349],['Refreshing body wash',449],['Soft makeup brush set',799],['Matte lipstick',399],['Aloe vera face mask',299],['Everyday hand cream',249]],
  Home: [['Cotton cushion cover set',699],['Ceramic flower vase',899],['Soft throw blanket',1299],['Wall photo frame set',799],['Scented candle jar',449],['Woven storage basket',999],['Decorative wall clock',1199],['Cotton bedsheet set',1499],['Indoor planter pot',499],['Kitchen towel set',399],['Tabletop serving tray',699]],
  Appliances: [['Electric kettle',1299],['Two-slice toaster',1799],['Mixer grinder',3499],['Compact air fryer',4999],['Electric rice cooker',2499],['Hand blender',1599],['Steam iron',1299],['Table fan',1999],['Coffee maker',2999],['Induction cooktop',2799],['Hair dryer',999],['Sandwich maker',1499]],
  Toys: [['Wooden building blocks',699],['Soft teddy bear',799],['Colouring activity set',399],['Puzzle pieces set',499],['Miniature toy car',349],['Stacking rings toy',449],['Dinosaur figure set',599],['Kids art easel',1499],['Stuffed bunny toy',699],['Magnetic alphabet set',499],['Toy train set',1299],['Family board game',899]],
  Food: [['Roasted almond pack',499],['Classic green tea',299],['Organic honey jar',399],['Dark chocolate bar',199],['Mixed dried fruit pack',449],['Whole grain oats',249],['Peanut butter jar',349],['Arabica coffee beans',599],['Assorted spice set',499],['Multigrain snack mix',299],['Herbal infusion tea',349],['Fruit preserve jar',299]],
  Sports: [['Yoga exercise mat',899],['Skipping rope',299],['Adjustable hand gripper',399],['Training resistance bands',599],['Football',799],['Cricket tennis ball set',399],['Badminton racket',999],['Reusable sports bottle',499],['Exercise foam roller',799],['Running waist pouch',599],['Lightweight dumbbell pair',1499],['Gym duffel bag',1199]],
  Furniture: [['Wooden bedside table',2999],['Modern study chair',3499],['Compact coffee table',3999],['Floating wall shelf',999],['Foldable laptop desk',1899],['Upholstered footstool',2499],['Three-tier bookshelf',3499],['Round accent table',2799],['Simple shoe rack',1999],['Wooden dining chair',3999],['Storage side cabinet',4999],['Portable folding stool',1199]],
  Books: [['The Art of Everyday Cooking',499],['A Journey Through Nature',399],['Stories for Young Readers',349],['A Guide to Home Gardening',449],['The Mindful Morning',399],['Introduction to Photography',599],['Exploring Indian History',549],['Creative Sketching Basics',449],['Simple Steps to Fitness',399],['The Little Book of Puzzles',299],['A Beginner’s Guide to Coding',599],['Tales from Around the World',499]],
};
let nextId = 9;
export const products = [...originalProducts, ...Object.entries(additions).flatMap(([category, items]) => items.map(([name, price]) => {
  const id = nextId++;
  return { id, name, category, price, old: Math.ceil(price * 1.25 / 10) * 10, image: productImages[id], tag: 'SAMPLE' };
}))];
