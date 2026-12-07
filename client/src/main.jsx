import { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './style.css';
import { CART_KEY, MAX_QUANTITY, readCart, changeQuantity } from './cart.js';
import { Checkout, Orders } from './Orders.jsx';
import { handleProductImageError } from './product-image.js';
import { products as sampleProducts } from './catalog.js';

async function request(path, body, signal) {
  
  const response = await fetch('/api/' + path, body === undefined ? { signal } : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  if (response.status === 204) return null;
  const data = await response.json();
  if (!response.ok) throw Error(data.message ?? 'Request failed.');
  return data;

}
const categories = [['For You','✦'],['Fashion','♧'],['Mobiles','▯'],['Electronics','⌘'],['Beauty','✿'],['Home','⌂'],['Appliances','▣'],['Toys','♙'],['Food','♧'],['Sports','⚽'],['Furniture','▤'],['Books','▥']];
const banners = [
  { category: 'ELECTRONICS', title: 'Sound for', accent: 'every moment.', description: 'Find headphones and speakers for your everyday soundtrack.', image: sampleProducts[0].image, alt: 'Wireless headphones' },
  { category: 'FASHION', title: 'Step into', accent: 'your style.', description: 'Discover everyday fashion made for wherever you go.', image: sampleProducts[1].image, alt: 'Red sneakers' },
  { category: 'HOME', title: 'Make room', accent: 'for comfort.', description: 'Bring a little more warmth to the spaces you love.', image: sampleProducts[4].image, alt: 'Table lamp' },
  { category: 'BEAUTY', title: 'A little time', accent: 'just for you.', description: 'Explore skincare essentials for your daily routine.', image: sampleProducts[5].image, alt: 'Skincare essentials' },
  { category: 'ACCESSORIES', title: 'The details', accent: 'make the day.', description: 'Find the finishing touches for your everyday look.', image: sampleProducts[3].image, alt: 'Everyday watch' },
];
const money = n => '₹' + n.toLocaleString('en-IN');

function App() {
  const [products, setProducts] = useState(sampleProducts);
  const [orderView, setOrderView] = useState(null);
  const [placedOrder, setPlacedOrder] = useState(null);
  useEffect(() => { request('products').then(data => setProducts(data.products)).catch(() => {}); }, []);
  const [mode, setMode] = useState(null);
  const [user, setUser] = useState(null);
  const [guest, setGuest] = useState(() => sessionStorage.getItem('guest') === 'true');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [category, setCategory] = useState('For You');
  const [query, setQuery] = useState('');
  const [cart, setCart] = useState(() => {
    try { return readCart(window.localStorage, products); } catch { return []; }
  });
  const [cartNotice, setCartNotice] = useState('');
  const [cartStorageError, setCartStorageError] = useState(false);
  const [showCart, setShowCart] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [profileOpen, setProfileOpen] = useState(false);
  const profileRef = useRef(null);

  useEffect(() => {

    if (!profileOpen) return;
    const closeOutside = event => { if (!profileRef.current?.contains(event.target)) setProfileOpen(false); };
    const closeOnEscape = event => { if (event.key === 'Escape') setProfileOpen(false); };
    document.addEventListener('pointerdown', closeOutside);
    document.addEventListener('keydown', closeOnEscape);
    return () => { document.removeEventListener('pointerdown', closeOutside); document.removeEventListener('keydown', closeOnEscape); };
  }, [profileOpen]);

  const [bannerIndex, setBannerIndex] = useState(0);
  useEffect(() => {
    try { localStorage.setItem(CART_KEY, JSON.stringify(cart)); }
    catch { setCartStorageError(true); }
  }, [cart]);
  useEffect(() => {
    const syncCart = event => { if (event.key === CART_KEY || event.key === null) setCart(readCart(localStorage, products)); };
    window.addEventListener('storage', syncCart);
    return () => window.removeEventListener('storage', syncCart);
  }, [products]);

  useEffect(() => { const timer = setInterval(() => setBannerIndex(index => (index + 1) % banners.length), 5000); return () => clearInterval(timer); }, []);
  useEffect(() => { const controller = new AbortController(); request('auth/me', undefined, controller.signal).then(data => setUser(data.user)).catch(e => { if (!controller.signal.aborted) setError(e.message === 'Failed to fetch' ? 'Unable to check your account. Please check that the server is running.' : e.message); }); return () => controller.abort(); }, []);

  function switchMode(next) { setMode(next); setError(''); setMessage(''); setProfileOpen(false); }

  function setGuestMode(enabled) { if (enabled) sessionStorage.setItem('guest', 'true'); else sessionStorage.removeItem('guest'); setGuest(enabled); }

  async function perform(action) { setError(''); setMessage(''); setBusy(true); try { await action(); } catch (e) { setError(e.message === 'Failed to fetch' ? 'Unable to connect. Please check that the server is running.' : e.message); } finally { setBusy(false); } }

  function submit(event) {
  
    event.preventDefault(); const form = event.currentTarget; const fields = Object.fromEntries(new FormData(form));
    void perform(async () => { const result = await request('auth/' + mode, fields); if (result.user) { setUser(result.user); setGuestMode(false); switchMode(null); } else { form.reset(); if (mode === 'change-password') { setUser(null); setGuestMode(false); switchMode('login'); } setMessage(result.message); } });
  }
  
  const titles = { login: 'Welcome back', signup: 'Create your account', 'change-password': 'Change password' };
  const filtered = products.filter(p => (category === 'For You' || p.category === category) && (p.name + ' ' + p.category).toLowerCase().includes(query.trim().toLowerCase()));
  const cartItems = cart.map(item => ({ ...products.find(product => product.id === item.id), quantity: item.quantity }));
  const cartCount = cart.reduce((count, item) => count + item.quantity, 0);

  function addToCart(product) {

    const existing = cart.find(item => item.id === product.id);
    if (existing?.quantity >= MAX_QUANTITY) { setCartNotice('Maximum quantity reached for ' + product.name + '.'); return; }
    setCart(current => changeQuantity(current, product.id, 1));
    setCartNotice(product.name + ' added to cart.');

  }

  return <div className={'app' + (cartCount > 0 && !orderView ? ' has-cart-bar' : '')}>
    <header className="site-header"><div className="topbar">
      <button className="brand" onClick={() => { setCategory('For You'); setQuery(''); setShowCart(false); setSelectedProduct(null); setOrderView(null); }} aria-label="ShopNow home"><span className="brand-mark">S<span>.</span></span><span className="brand-name">ShopNow<small>GOOD FINDS, EVERY DAY</small></span></button>
      <label className="search"><span aria-hidden="true">⌕</span><input value={query} onChange={e => { setQuery(e.target.value); setShowCart(false); setSelectedProduct(null); setOrderView(null); }} placeholder="Search for products, brands and more" aria-label="Search products" /><kbd> / </kbd></label>
      <div className="header-actions"><button className="header-link" onClick={() => { setOrderView('orders'); setShowCart(false); setProfileOpen(false); }}>Orders</button><div className="profile-wrap" ref={profileRef}><button className="header-link" onClick={() => setProfileOpen(!profileOpen)} aria-expanded={profileOpen}><span className="profile-initial" aria-hidden="true">{user ? user.identifier.charAt(0).toUpperCase() : guest ? 'G' : 'L'}</span><span>{user ? 'Account' : guest ? 'Guest' : 'Login'}</span><svg className="chevron" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg></button>{profileOpen && <div className="profile-menu">{user ? <><p>Signed in as<br /><strong>{user.identifier}</strong></p><button onClick={() => switchMode('change-password')}>Change password</button><button onClick={() => perform(async () => { await request('auth/logout-all', {}); setUser(null); setGuestMode(true); setOrderView(null); setShowCart(false); setSelectedProduct(null); setProfileOpen(false); })} disabled={busy}>Sign out on all devices</button><button onClick={() => perform(async () => { await request('auth/logout', {}); setUser(null); setGuestMode(true); setOrderView(null); setShowCart(false); setSelectedProduct(null); setProfileOpen(false); })} disabled={busy}>Sign out</button></> : <><p>{guest ? 'Browsing as a guest' : 'Welcome to ShopNow'}</p><button onClick={() => switchMode('login')}>Sign in</button><button onClick={() => switchMode('signup')}>Create account</button>{guest && <button onClick={() => { setGuestMode(false); setProfileOpen(false); }}>Exit guest mode</button>}</>}</div>}</div><button className="header-link cart-link" onClick={() => { setShowCart(!showCart); setOrderView(null); setProfileOpen(false); }}><span className="header-icon">♧</span><span>Cart</span><span className="cart-count" aria-label={cartCount + (cartCount === 1 ? " item" : " items")}>{cartCount}</span></button></div>
    </div><nav className="categories" aria-label="Product categories">{categories.map(([name, icon]) => <button key={name} className={'category ' + (category === name && !showCart ? 'active' : '')} onClick={() => { setCategory(name); setShowCart(false); setSelectedProduct(null); setOrderView(null); }}><span className="category-icon">{icon}</span><span>{name}</span></button>)}</nav></header>
    {orderView === 'checkout' ? <Checkout cart={cart} cartItems={cartItems} user={user} onBack={() => { setOrderView(null); setShowCart(true); }} onPlaced={order => { setCart([]); setPlacedOrder(order); setShowCart(false); setOrderView('orders'); }} /> : orderView === 'orders' ? <Orders user={user} initialOrder={placedOrder} onBack={() => { setOrderView(null); setSelectedProduct(null); }} /> : showCart ? <main className="content cart-page"><div className="section-heading"><div><p className="eyebrow">YOUR SELECTION</p><h1>Your cart</h1><p>{cartCount} {cartCount === 1 ? 'item' : 'items'} in your cart</p></div><button className="text-button" onClick={() => setShowCart(false)}>← Continue shopping</button></div>{cart.length === 0 ? <div className="empty"><span>♧</span><h2>Your cart is empty</h2><p>Discover something you love and add it here.</p><button className="primary" onClick={() => setShowCart(false)}>Explore products</button></div> : <div className="cart-items">{cartItems.map(item => <div className="cart-item" key={item.id}><img src={item.image} alt="" onError={event => handleProductImageError(event, item)} /><div className="cart-item-details"><h3>{item.name}</h3><p>{money(item.price)} each</p><div className="quantity-control" aria-label={'Quantity for ' + item.name}><button type="button" aria-label={'Decrease quantity of ' + item.name} onClick={() => setCart(current => changeQuantity(current, item.id, -1))}>−</button><span aria-live="polite">{item.quantity}</span><button type="button" aria-label={'Increase quantity of ' + item.name} disabled={item.quantity >= MAX_QUANTITY} onClick={() => setCart(current => changeQuantity(current, item.id, 1))}>+</button></div></div><div className="cart-item-actions"><strong>{money(item.price * item.quantity)}</strong><button className="text-button" onClick={() => { setCart(current => current.filter(entry => entry.id !== item.id)); setCartNotice(item.name + ' removed from cart.'); }}>Remove<span className="sr-only"> {item.name}</span></button></div></div>)}<div className="cart-total">Subtotal <strong>{money(cartItems.reduce((sum, item) => sum + item.price * item.quantity, 0))}</strong></div><p className="disclaimer">Sample products and prices. Your cart is saved in this browser.</p><button className="primary" onClick={() => { setShowCart(false); setOrderView('checkout'); }}>Proceed to checkout</button></div>}</main> : selectedProduct ? <main className="content detail-page">
      <nav className="detail-breadcrumb" aria-label="Breadcrumb"><button className="text-button" onClick={() => setSelectedProduct(null)}>Home</button><span> / </span><button className="text-button" onClick={() => { setCategory(selectedProduct.category); setSelectedProduct(null); }}>{selectedProduct.category}</button><span> / {selectedProduct.name}</span></nav>
      <div className="detail-layout"><div className="detail-gallery"><div className="detail-image"><img src={selectedProduct.image} alt={selectedProduct.name} onError={event => handleProductImageError(event, selectedProduct)} /></div><button className="primary detail-add" type="button" onClick={() => addToCart(selectedProduct)}>Add to cart</button><button className="detail-view-cart" type="button" onClick={() => setShowCart(true)}>View cart ({cartCount})</button></div>
      <section className="detail-info"><p className="eyebrow">{selectedProduct.category}</p><h1>{selectedProduct.name}</h1><p className="detail-tag">{selectedProduct.tag}</p><p className="detail-price"><strong>{money(selectedProduct.price)}</strong> <del>{money(selectedProduct.old)}</del> <span>{Math.round((1 - selectedProduct.price / selectedProduct.old) * 100)}% off</span></p><p className="detail-disclaimer">Sample product and price for demonstration.</p><div className="detail-divider" /><h2>Product details</h2><dl><div><dt>Product</dt><dd>{selectedProduct.name}</dd></div><div><dt>Category</dt><dd>{selectedProduct.category}</dd></div></dl><p className="detail-disclaimer">Product details shown are for this sample catalogue.</p><button className="text-button detail-back" onClick={() => setSelectedProduct(null)}>← Back to products</button></section></div>
    </main> : <main className="content">
      <section className="hero" aria-label="Featured collections" aria-roledescription="carousel">
        <div className="hero-copy"><p className="hero-kicker"><span>✦</span> FEATURED / {banners[bannerIndex].category}</p><h1>{banners[bannerIndex].title}<br /><em>{banners[bannerIndex].accent}</em></h1><p>{banners[bannerIndex].description}</p><div className="hero-note"><span>✦ ✦ ✦</span> THOUGHTFULLY PICKED FOR YOU</div><div className="hero-dots" aria-label="Choose featured collection">{banners.map((banner, index) => <button key={banner.category} type="button" className={index === bannerIndex ? 'selected' : ''} aria-label={'Show ' + banner.category.toLowerCase() + ' collection'} aria-pressed={index === bannerIndex} onClick={() => setBannerIndex(index)} />)}</div></div>
        <div className="hero-image" role="img" aria-label={banners[bannerIndex].alt} style={{ backgroundImage: 'linear-gradient(90deg, #d7eaff 0%, transparent 28%), url("' + banners[bannerIndex].image + '")' }} />
      </section>
      <div className="perks"><span><b>✧</b> Discover new favourites</span><span><b>♡</b> Something for everyone</span><span><b>✳</b> Fresh finds, every day</span><span className="demo-note">SAMPLE COLLECTION</span></div>
      <section className="product-section" id="products"><div className="section-heading"><div><p className="eyebrow">A LITTLE INSPIRATION</p><h2>{query ? 'Search results' : category === 'For You' ? 'Find your next favourite' : category}</h2><p>{query ? `Results for “${query}”` : 'A few good things, picked just for you.'}</p></div><span className="item-count">{filtered.length} {filtered.length === 1 ? 'ITEM' : 'ITEMS'} <span>↗</span></span></div><p className="disclaimer">Sample products and prices shown for demonstration.</p>{filtered.length ? <div className="product-grid">{filtered.map(p => <article className="product-card" key={p.id}><div className="product-image"><button className="product-open-image" type="button" aria-label={'View details for ' + p.name} onClick={() => setSelectedProduct(p)}><img src={p.image} alt="" onError={event => handleProductImageError(event, p)} /></button><span className="product-tag">{p.tag}</span><button className="add-button" aria-label={'Add ' + p.name + ' to cart'} onClick={() => addToCart(p)}>+</button></div><div className="product-details"><p>{p.category}</p><h3><button className="product-open-name" type="button" onClick={() => setSelectedProduct(p)}>{p.name}</button></h3><div><strong>{money(p.price)}</strong><del>{money(p.old)}</del><span>{Math.round((1-p.price/p.old)*100)}% off</span></div></div></article>)}</div> : <div className="empty"><h3>No products found</h3><p>Try another search or explore a different category.</p><button className="primary" onClick={() => { setQuery(''); setCategory('For You'); }}>View all products</button></div>}</section>
      <footer><span className="footer-brand">ShopNow<span>.</span></span><p>Little things. Big delight.</p><span>YOUR EVERYDAY MARKETPLACE ✳</span></footer>
    </main>}
    {mode && <div className="modal-backdrop" onClick={() => switchMode(null)}><section className="auth-card" role="dialog" aria-modal="true" aria-labelledby="auth-title" onClick={e => e.stopPropagation()}>
      <button className="close" aria-label="Close" onClick={() => switchMode(null)}>×</button><p className="eyebrow">YOUR SHOPNOW ACCOUNT</p><h1 id="auth-title">{titles[mode]}</h1>
      <p className="auth-intro">{mode === 'login' ? 'Sign in with your email address and password.' : mode === 'signup' ? 'Create an account with your email address and password.' : 'Changing your password signs you out on all devices.'}</p>
      <form key={mode} onSubmit={submit}>
        {['login', 'signup'].includes(mode) && <label>Email address<input name="identifier" type="email" autoComplete="username" required maxLength={254} placeholder="name@example.com" /></label>}
        {mode === 'change-password' && <label>Current password<input name="currentPassword" type="password" autoComplete="current-password" required maxLength={128} /></label>}
        <label>{mode === 'change-password' ? 'New password' : 'Password'}<input name="password" type="password" required minLength={mode === 'login' ? undefined : 8} maxLength={128} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} />{mode !== 'login' && <small>Use at least 8 characters.</small>}</label>
        <button className="primary" disabled={busy} type="submit">{mode === 'change-password' ? 'Update password' : mode === 'login' ? 'Sign in' : 'Create account'}</button>
      </form>
      <div className="auth-actions">{mode === 'login' ? <><button disabled={busy} onClick={() => switchMode('signup')}>New here? Create an account</button><button disabled={busy} onClick={() => { setGuestMode(true); switchMode(null); }}>Continue without login</button></> : mode === 'signup' && <button disabled={busy} onClick={() => switchMode('login')}>Back to sign in</button>}</div>
      {error && <p role="alert">{error}</p>}{message && <p role="status">{message}</p>}
    </section></div>}
    {cartCount > 0 && !orderView && <div className="cart-bar"><button type="button" onClick={() => { setShowCart(true); setOrderView(null); }} aria-label="View cart"><span className="cart-bar-label">CART</span><span>{cartCount} {cartCount === 1 ? 'item' : 'items'}</span><span>{money(cartItems.reduce((sum, item) => sum + item.price * item.quantity, 0))}</span></button></div>}
    <p className="sr-only" role="status">{cartNotice}</p>
    {cartStorageError && <p className="global-error" role="alert">Your cart could not be saved in this browser.</p>}
    {!mode && error && <p role="alert" className="global-error">{error}</p>}
  </div>;
}

createRoot(document.getElementById('root')).render(<App />);
